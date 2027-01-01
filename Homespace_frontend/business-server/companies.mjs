import {postBook,guardPeriods} from "./books.mjs";
import {reconcile} from "./bank.mjs";
import {adjust} from "./finance.mjs";
import {operate,operationsView} from "./operations.mjs";
import {hrAction,hrView} from "./hr.mjs";
import {callingAction,callingView} from "./calling.mjs";
import {clientRecords} from "./clientRecords.mjs";
import {waitingForManager,allowed,belongs,leaveDays,leaveDefaults} from "./companyPolicy.mjs";
import {extension} from "./companyExtensions.mjs";
import {database} from "./database.mjs";
import {randomUUID,randomBytes,createHash} from "node:crypto";
import {today,applyAction,canRead,emailOf,field,outsiders,plans,roles,validate} from "./companyRules.mjs";

const hash=s=>createHash("sha256").update(s).digest("hex");
const key=()=>randomBytes(32).toString("base64url");
const day=86400000;

export function companies(path) {
  const db=database(path,"hs_company");
  db.exec(`
    PRAGMA busy_timeout=5000;
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS companies (
      id TEXT PRIMARY KEY,name TEXT,email TEXT UNIQUE,profile TEXT,state TEXT,reason TEXT,plan TEXT,
      trialEnd INTEGER,paidUntil INTEGER DEFAULT 0,version INTEGER DEFAULT 0,records TEXT,
      subscription TEXT UNIQUE,submitted INTEGER, tracking TEXT UNIQUE
    );
    CREATE TABLE IF NOT EXISTS links (
      digest TEXT PRIMARY KEY,company TEXT REFERENCES companies(id),member TEXT,expires INTEGER
    );
    CREATE TABLE IF NOT EXISTS member_logins (
      company TEXT REFERENCES companies(id) ON DELETE CASCADE, member TEXT, lastLogin INTEGER,
      PRIMARY KEY(company,member)
    );
    CREATE TABLE IF NOT EXISTS recovery_points (
      id TEXT PRIMARY KEY, company TEXT REFERENCES companies(id), created INTEGER, label TEXT, payload TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
      digest TEXT PRIMARY KEY,company TEXT REFERENCES companies(id),member TEXT,expires INTEGER
    );
    CREATE TABLE IF NOT EXISTS decisions (
      id INTEGER PRIMARY KEY,company TEXT,actor TEXT,action TEXT,at INTEGER
    );
    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,company TEXT REFERENCES companies(id),cents INTEGER,at INTEGER,expires INTEGER
    );
  `);
  function tx(fn) {
    if(db.isTransaction) return fn();
    db.exec("BEGIN IMMEDIATE");
    try {const result=fn();db.exec("COMMIT");return result;}
    catch(error){db.exec("ROLLBACK");throw error;}
  }
  const find=id=>db.prepare("SELECT * FROM companies WHERE id=?").get(id);
  function decision(id,actor,action) {
    db.prepare("INSERT INTO decisions(company,actor,action,at) VALUES(?,?,?,?)").run(id,actor,action,Date.now());
  }
  function register(input) {
    const email=emailOf(input.email);
    const name=field(input.name,"company name");
    const profile={cin:input.cin || null,pan:input.pan || null,emailVerified:input.emailVerified===true};
    if(input.reference) profile.reference=field(input.reference,"reference",250);
    for(const label of ["type","administrator","phone","address","city","state","country","postcode"])
      profile[label]=field(input[label],label,250);
    validate(/^[+()\d -]{8,22}$/.test(profile.phone) && Object.hasOwn(plans,input.plan),"Check phone and plan.",400);
    const tracking=key();
    return tx(()=>{
      const existing=db.prepare("SELECT * FROM companies WHERE email=?").get(email);
      if(profile.cin || profile.pan) {
        const match=db.prepare("SELECT id FROM companies WHERE (json_extract(profile,'$.cin')=? OR json_extract(profile,'$.pan')=?) AND email<>?").get(profile.cin,profile.pan,email);
        validate(!match,"Company CIN or PAN already registered.",409);
      }
      if(existing) {
        validate(existing.state==="Rejected" && input.tracking && hash(input.tracking)===existing.tracking,"This email already has an application. Use its tracking link.",409);
        db.prepare("UPDATE companies SET name=?,profile=?,plan=?,state='Pending',reason='',submitted=? WHERE id=?").run(name,JSON.stringify(profile),input.plan,Date.now(),existing.id);
        decision(existing.id,email,"Resubmitted");
        return {tracking:input.tracking};
      }
      const id=randomUUID();
      db.prepare("INSERT INTO companies(id,name,email,profile,state,plan,submitted,tracking) VALUES(?,?,?,?,'Pending',?,?,?)")
        .run(id,name,email,JSON.stringify(profile),input.plan,Date.now(),hash(tracking));
      decision(id,email,"Submitted");
      return {tracking};
    });
  }
  function status(token) {
    const row=db.prepare("SELECT name,state,reason FROM companies WHERE tracking=?").get(hash(token));
    validate(row,"Application not found.",404);
    return row;
  }
  function link(company,member) {
    const token=key();
    db.prepare("DELETE FROM links WHERE expires<? OR (company=? AND member=?)").run(Date.now(),company,member);
    db.prepare("INSERT INTO links VALUES(?,?,?,?)").run(hash(token),company,member,Date.now()+day);
    return token;
  }
  function issue(companyId,memberId) {
    const org=find(companyId);
    validate(org?.state==="Active");
    const user=JSON.parse(org.records).people.find(p=>p.id===memberId && (p.enabled||p.onboarding==="Verify email"));
    validate(user);
    return {verify:user.onboarding==="Verify email",email:user.email,token:link(companyId,user.id),company:org.name};
  }
  function review(id,action,reason,actor) {
    return tx(()=>{
      const org=find(id);
      validate(org,"No application found.",404);
      const transitions={Pending:["Active","Rejected"],Active:["Suspended","Invite"],Suspended:["Active"]};
      validate(transitions[org.state]?.includes(action),"Application status changed. Refresh.",409);
      let invite;
      if(action==="Active" && !org.records) {
        const profile=JSON.parse(org.profile);
        const data={branches:[{id:randomUUID(),name:profile.city}],people:[{id:randomUUID(),role:"Admin",name:profile.administrator,email:org.email,enabled:true}],rows:[],activity:[]};
        db.prepare("UPDATE companies SET records=?,trialEnd=? WHERE id=?").run(JSON.stringify(data),Date.now()+14*day,id);
      }
      if(action!=="Invite") db.prepare("UPDATE companies SET state=?,reason=? WHERE id=?").run(action,["Rejected","Suspended"].includes(action)?field(reason,"reason",300):"",id);
      if(action==="Suspended") {
        db.prepare("DELETE FROM sessions WHERE company=?").run(id);
        db.prepare("DELETE FROM links WHERE company=?").run(id);
      }
      if(action==="Active" || action==="Invite") invite=issue(id,JSON.parse(find(id).records).people[0].id);
      decision(id,actor,action);
      return invite || {ok:true};
    });
  }
  function redeem(token,remember=false) {
    return tx(()=>{
      const active=db.prepare("SELECT * FROM links WHERE digest=? AND expires>?").get(hash(token),Date.now());
      validate(active,"This link has expired or was already used.",401);
      const org=find(active.company);
      validate(org.state==="Active");
      const data=JSON.parse(org.records);
      const user=data.people.find(p=>p.id===active.member && (p.enabled||p.onboarding==="Verify email"));
      validate(user);
      db.prepare("DELETE FROM links WHERE digest=?").run(active.digest);
      if(user.onboarding==="Verify email"){
        user.onboarding="Awaiting approval";
        user.verifiedAt=Date.now();
        persist(org,data);
        return null;
      }
      validate(user.enabled);
      db.prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
      const session=key();
      db.prepare("INSERT INTO sessions VALUES(?,?,?,?)").run(hash(session),org.id,user.id,Date.now()+(remember?7*day:8*3600000));
      db.prepare(`INSERT INTO member_logins VALUES(?,?,?) ON CONFLICT(company,member)
        DO UPDATE SET lastLogin=excluded.lastLogin`).run(org.id,user.id,Date.now());
      if(!user.joined) {
        user.joined=Date.now();
        persist(org,data);
      }
      return session;
    });
  }
  function loginLink(company,email) {
    const org=find(company);
    if(org?.state!=="Active") return null;
    const member=JSON.parse(org.records).people.find(p=>p.email===email && p.enabled);
    return member ? issue(org.id,member.id) : null;
  }
  function auth(session) {
    const record=db.prepare("SELECT * FROM sessions WHERE digest=? AND expires>?").get(hash(session),Date.now());
    validate(record,"Sign in with a fresh company link.",401);
    const org=find(record.company);
    validate(org.state==="Active","Company access is suspended.");
    const data=JSON.parse(org.records);
    const user=data.people.find(p=>p.id===record.member && p.enabled);
    validate(user);
    return {org,data,user};
  }
  function persist(org,data) {
    guardPeriods(org,data);
    const result=db.prepare("UPDATE companies SET records=?,version=version+1 WHERE id=? AND version=?").run(JSON.stringify(data),org.id,org.version);
    validate(result.changes===1,"Refresh to load recent changes.",409);
  }
  const current=org=>Math.max(org.trialEnd,org.paidUntil)>Date.now();
  function view(session) {
    const {org,user,data}=auth(session);
    const admin=user.role==="Admin";
    const branches=data.branches.filter(b=>admin || (belongs(user,b.id)&&b.enabled!==false));
    validate(branches.length,"No active branches. Contact your administrator.");
    const owners=new Set(data.people.filter(p=>p.role==="Admin").map(p=>p.id));
    const rows=data.rows.filter(row=>
      !(row.kind==="Attendance"&&owners.has(row.employee))&&
      !(row.kind==="Leave"&&owners.has(row.assignee))&&branches.some(b=>b.id===row.branch)&&canRead(user,row));
    if(!allowed(user,"Manage payments")&&!allowed(user,"Financial reports"))for(const row of rows){
      if(["Payment","Bookings"].includes(row.kind)){delete row.reference;delete row.transfers;delete row.allocations;}
    }
    if(!allowed(user,"Manage payments"))for(const row of rows)if(row.kind==="Payment")delete row.allocations;
    if(!allowed(user,"Manage payments"))for(const row of rows)delete row.settlement;
    for(const row of rows)if(row.kind==="Visit"&&!admin&&user.role!=="Manager"&&row.assignee!==user.id)delete row.fieldLocation;
    for(const row of rows)if(row.kind==="Unit"&&row.hold&&!admin&&user.role!=="Manager"&&row.hold.by!==user.id){
      if(user.role==="Agent")row.hold={pending:true};
      else delete row.hold;
    }
    if(user.role==="HR"){
      for(const row of rows)if(row.kind==="Leave")row.waitingForManager=waitingForManager(data.people,row);
    }
    const people=data.people.filter(p=>admin || p.id===user.id ||
      (!outsiders.includes(user.role) && branches.some(b=>belongs(p,b.id)) &&
        ((user.role==="HR"&&!outsiders.includes(p.role)) || user.role==="Manager" || (user.role==="Accountant" && (outsiders.includes(p.role)||["Agent","Manager","Team Leader","Telecaller"].includes(p.role))) ||
          (user.role==="Agent" && p.role==="Customer")))).map(p=>admin ? p : {reportingManager:p.profile?.manager,onboarding:p.onboarding,...(user.role==="HR"?{email:p.email,profile:p.profile}:{}),id:p.id,name:p.name,role:p.role,branch:branches.find(b=>belongs(p,b.id))?.id,additional:branches.filter(b=>belongs(p,b.id)).map(b=>b.id),joined:p.joined,enabled:p.enabled,demo:p.demo});
    const logins=new Map(db.prepare("SELECT member,lastLogin FROM member_logins WHERE company=?").all(org.id).map(r=>[r.member,r.lastLogin]));
    user.lastLogin=logins.get(user.id);
    if(admin || user.role==="HR"){
      const invitations=new Map(db.prepare("SELECT member,expires FROM links WHERE company=?").all(org.id).map(r=>[r.member,r.expires]));
      for(const person of people){
        person.lastLogin=logins.get(person.id);
        person.suspended=data.people.find(p=>p.id===person.id)?.suspended;
        if(person.onboarding==="Verify email")person.invitationExpires=invitations.get(person.id)||0;
      }
    }
    const invoices=admin?db.prepare("SELECT * FROM invoices WHERE company=? ORDER BY at DESC").all(org.id):[];
    // Leave belongs to an employee, even after a branch transfer.
    const leaveUsed={};
    for(const r of data.rows){
      if(admin||r.kind!=="Leave"||r.state!=="Approved"||r.assignee!==user.id||!Object.hasOwn(leaveDefaults,r.leaveType))continue;
      const year=leaveUsed[r.start.slice(0,4)]??={};
      year[r.leaveType]=(year[r.leaveType]||0)+leaveDays(r);
    }
    return {operations:operationsView(data,user),hr:hrView(data,user),calling:callingView(data,user),clientDesk:clientRecords(data,user),company:{id:org.id,name:org.name,leaveUsed,jobs:data.jobs||[],leavePolicy:data.leavePolicy,settings:data.settings||{},plan:org.plan,trialEnd:org.trialEnd,paidUntil:org.paidUntil,current:current(org)},version:org.version,
      roster:(data.roster||[]).filter(s=>branches.some(b=>b.id===s.branch)&&(admin||user.role==="HR"||s.employee===user.id)),
      slips:(data.slips||[]).filter(s=>admin||(s.pending?allowed(user,"Prepare payroll")&&s.preparedBy===user.id&&belongs(user,s.branch):s.employee===user.id)),
      staffDocuments:(data.staffDocuments||[]).filter(d=>admin||(user.role==="HR"&&d.employee!==user.id&&
        branches.some(b=>b.id===d.branch)&&people.some(p=>p.id===d.employee&&belongs(p,d.branch)))),
      user,branches,people,rows:["Telecaller","Team Leader"].includes(user.role)?rows.map(row=>{
        if(row.kind==="Property"){
          const {id,title,kind,branch,state,location,city,cents,type,demo}=row;
          return {id,title,kind,branch,state,location,city,cents,type,demo};
        }
        if(row.kind==="Lead")return {...row,contact:undefined};
        return row;
      }):rows,activity:admin?data.activity.slice(0,100):[],invoices};
  }
  function security(session,input={}){
    return tx(()=>{
      const {org,user,data}=auth(session);
      const admin=user.role==="Admin";
      const active=()=>db.prepare("SELECT member,digest,expires FROM sessions WHERE company=? AND expires>?").all(org.id,Date.now())
        .filter(s=>admin||s.member===user.id);
      const identify=s=>hash(org.id+":"+s.digest);
      const points=()=>admin?db.prepare("SELECT id,label,created FROM recovery_points WHERE company=? ORDER BY created DESC").all(org.id):[];
      const keys=["journal","operations","dailyReports","salesGoals","callCampaigns","salesTeams","calls","rows","attachments","staffDocuments","roster","slips"];
      const capture=label=>{
        const payload=JSON.stringify({format:2,...Object.fromEntries(keys.map(k=>[k,data[k]??(k==="attachments"?{}:[])]))});
        db.prepare("INSERT INTO recovery_points VALUES(?,?,?,?,?)").run(randomUUID(),org.id,Date.now(),label,payload);
        for(const point of points().slice(10))db.prepare("DELETE FROM recovery_points WHERE company=? AND id=?").run(org.id,point.id);
      };
      if(input.op){
        validate(input.version===org.version,"Refresh before making changes.",409);
        let action;
        if(input.op==="revoke"){
          const target=active().find(s=>identify(s)===input.id);
          validate(target&&target.digest!==hash(session));
          db.prepare("DELETE FROM sessions WHERE company=? AND digest=?").run(org.id,target.digest);
          action="Revoked session for "+(data.people.find(p=>p.id===target.member)?.name||"employee");
        }else{
          validate(admin&&current(org)&&!user.readOnly);
          if(input.op==="snapshot"){
            capture(field(input.label,"snapshot name",60));
            action="Created recovery point";
          }else{
            validate(input.op==="restore"&&input.confirm===org.name,"Enter the company name exactly.",400);
            const found=db.prepare("SELECT payload FROM recovery_points WHERE id=? AND company=?").get(input.id,org.id);
            validate(found);
            const snapshot=JSON.parse(found.payload);
            capture("Before restore");
            for(const k of keys){
              if(!(k in snapshot)&&(!snapshot.format||k==="journal"))continue;
              const value=snapshot[k];
              validate(k==="attachments"?value&&typeof value==="object"&&!Array.isArray(value):Array.isArray(value),"Invalid recovery point.",409);
              data[k]=value;
            }
            action="Restored operational records from "+input.id;
          }
        }
        data.activity.unshift({id:randomUUID(),branch:user.branch||data.branches[0].id,actor:user.email,time:new Date().toISOString(),action});
        persist(org,data);
      }
      return {points:points(),sessions:active().map(s=>({id:identify(s),name:data.people.find(p=>p.id===s.member)?.name||"Member",expires:Number(s.expires),current:s.digest===hash(session)}))};
    });
  }
  function generateRent(session){
    const {org,data,user}=auth(session);
    if(!current(org)||!allowed(user,"Manage payments")||user.readOnly)return;
    const now=today(),month=now.slice(0,7);
    let added=false;
    for(const lease of data.rows.filter(r=>r.kind==="Agreements"&&r.autoRent&&r.state==="Active"&&r.start<=now&&now<=r.due&&canRead(user,r))){
      if(!lease.demo&&data.closedPeriods?.[lease.branch]>=month)continue;
      if(!data.branches.some(b=>b.id===lease.branch&&b.enabled!==false))continue;
      const last=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate();
      const due=month+"-"+String(Math.min(last,+lease.start.slice(-2))).padStart(2,"0");
      if(due>now||data.rows.some(r=>r.kind==="Invoice"&&r.agreement===lease.id&&r.due.startsWith(month)))continue;
      extension(data,user,{action:"rent",id:lease.id,branch:lease.branch,due},randomUUID);
      added=true;
    }
    if(added)persist(org,data);
  }
  function documentFile(session,id){
    const {rows,staffDocuments}=view(session);
    validate(staffDocuments.some(d=>d.id===id&&d.attached)||rows.some(r=>r.kind==="Documents"&&r.id===id&&r.attached));
    return {pdf:auth(session).data.attachments[id]};
  }
  function exportRows(session,ids) {
    const {user,rows}=view(session);
    validate(allowed(user,"Export data"));
    validate(Array.isArray(ids),"Select records.",400);
    const selected=new Set(ids);
    const result=rows.filter(r=>selected.has(r.id));
    validate(result.length===selected.size,"Refresh the workspace before exporting.",403);
    return result;
  }
  function mutate(session,input) {
    return tx(()=>{
      const {org,user,data}=auth(session);
      validate(current(org),"Trial or subscription expired. Ask your company administrator to renew.",402);
      validate(input.version===org.version,"Someone updated this workspace. Refresh first.",409);
      const target=data.rows.find(r=>r.id===input.id);
      if(!["branch","membership","access","settings","permissions","profile"].includes(input.action)){
        const key=["create","bulkUnits","invite","operation","importProperties"].includes(input.action)?input.branch||user.branch:target?.branch||data.people.find(p=>p.id===input.id)?.branch||input.branch||user.branch;
        if(key)validate(data.branches.some(b=>b.id===key&&b.enabled!==false),"Choose an active branch.",403);
      }
      let result={ok:true};
      if(input.action==="reviewStaff"){
        const member=data.people.find(p=>p.id===input.id);
        validate(member?.onboarding==="Awaiting approval"&&!user.readOnly&&member.id!==user.id);
        validate(user.role==="Admin"||(user.role==="HR"&&belongs(user,member.branch)&&["Manager","Agent","Accountant","Team Leader","Telecaller"].includes(member.role)));
        validate(["approve","reject"].includes(input.decision));
        member.enabled=input.decision==="approve";
        member.onboarding=member.enabled?"Approved":"Rejected";
        member.reviewedBy=user.id;
        member.reviewedAt=Date.now();
        data.activity.unshift({id:randomUUID(),actor:user.email,branch:member.branch,time:new Date().toISOString(),action:member.onboarding+" "+member.name});
        if(member.enabled)result=input.passwordOnly ? {activated:true,email:member.email,company:org.name} : {...issueAfterReview(member),company:org.name};
        else result.message="Invitation rejected. Access remains disabled.";
        function issueAfterReview(person){return {token:link(org.id,person.id),email:person.email};}
      }else if(postBook(data,user,input,randomUUID)||reconcile(data,user,input,randomUUID)||adjust(data,user,input,randomUUID)||operate(data,user,input,randomUUID)||hrAction(data,user,input,randomUUID,member=>{
        db.prepare("DELETE FROM sessions WHERE company=? AND member=?").run(org.id,member);
        db.prepare("DELETE FROM links WHERE company=? AND member=?").run(org.id,member);
      })||callingAction(data,user,input,randomUUID)||extension(data,user,input,randomUUID)) { /* Saved below in the same transaction. */ }
      else if(input.action==="importProperties") {
        validate(["Admin","Manager"].includes(user.role) && !user.readOnly);
        validate(Array.isArray(input.items) && input.items.length>0 && input.items.length<=250,"Import 1 to 250 properties.",400);
        for(const item of input.items) {
          validate(item && typeof item==="object","Invalid property row.",400);
          applyAction(data,user,{...item,kind:"Property",action:"create",branch:input.branch},randomUUID);
        }
        result.message=input.items.length+" properties imported.";
      } else if(input.action==="invite") {
        validate((user.role==="Admin" || (allowed(user,"Create employee") && (input.role==="Agent"||(user.role==="HR"&&["Manager","Accountant","Team Leader","Telecaller"].includes(input.role))) && belongs(user,input.branch))) && (roles.includes(input.role) || (input.role==="Admin" && user.id===data.people[0].id)) && data.branches.some(b=>b.id===input.branch));
        const email=emailOf(input.email);
        validate(!data.people.some(p=>p.email===email),"Member already exists. Use a fresh invite link.",409);
        if(!outsiders.includes(input.role)) validate(data.people.filter(p=>!p.demo && !outsiders.includes(p.role)).length<plans[org.plan].seats,"Plan seat limit reached.",409);
        const member={id:randomUUID(),branch:input.branch,email,name:field(input.name,"name"),role:input.role,enabled:true,readOnly:false};
        if(!outsiders.includes(member.role)){
          member.enabled=false;
          member.onboarding="Verify email";
        }
        if(input.candidate){
          const candidate=data.hr?.find(r=>r.kind==="candidate"&&r.branch===input.branch&&r.id===input.candidate&&r.state==="Appointed"&&r.email===email);
          validate(candidate&&["Admin","HR"].includes(user.role)&&!outsiders.includes(member.role)&&member.role!=="Admin");
          candidate.state="Invited";
          candidate.history.unshift({time:new Date().toISOString(),by:user.name,state:"Invited"});
        }
        data.people.push(member);
        if(!outsiders.includes(member.role)){
          const profile=input.profile||{};
          extension(data,user,{target:0,commission:0,...profile,action:"profile",branch:member.branch,id:member.id,employeeId:"EMP-"+member.id.slice(0,8).toUpperCase()},randomUUID,member);
        }
        data.activity.unshift({id:randomUUID(),actor:user.email,action:"Invited "+member.name,time:new Date().toISOString()});
        result={verify:!!member.onboarding,token:link(org.id,member.id),email,company:org.name};
      } else if(input.action==="resend") {
        validate(user.role==="HR"&&data.people.some(p=>p.id===input.id&&belongs(user,p.branch)&&p.onboarding==="Verify email"&&["Manager","Agent","Accountant","Team Leader","Telecaller"].includes(p.role)) || user.role==="Admin" && (user.id===data.people[0].id || !data.people.some(p=>p.id===input.id && p.role==="Admin")));
        result=issue(org.id,input.id);
      } else {
        applyAction(data,user,input,randomUUID);
        if(input.action==="access" && ["disabled","suspended"].includes(input.access)) {
          db.prepare("DELETE FROM sessions WHERE company=? AND member=?").run(org.id,input.id);
          db.prepare("DELETE FROM links WHERE company=? AND member=?").run(org.id,input.id);
        }
      }
      persist(org,data);
      return result;
    });
  }
  function maskedProfile(raw) {
    const profile=JSON.parse(raw);
    if(profile.pan) profile.pan="******"+profile.pan.slice(-4);
    return profile;
  }
  const platform=()=>({
    companies:db.prepare("SELECT id,name,email,profile,state,reason,plan,trialEnd,paidUntil,submitted FROM companies ORDER BY submitted DESC").all().map(org=>({...org,profile:maskedProfile(org.profile)})),
    events:db.prepare("SELECT * FROM decisions ORDER BY id DESC LIMIT 100").all(),
    revenue:db.prepare("SELECT COALESCE(sum(cents),0) AS total FROM invoices").get().total
  });
  function credit(id,subscription,invoice,cents,expires) {
    return tx(()=>{
      const org=find(id);
      validate(org && (!org.subscription || org.subscription===subscription));
      const result=db.prepare("INSERT OR IGNORE INTO invoices VALUES(?,?,?,?,?)").run(invoice,id,cents,Date.now(),expires);
      if(result.changes) db.prepare("UPDATE companies SET subscription=?,paidUntil=max(paidUntil,?) WHERE id=?").run(subscription,expires,id);
    });
  }
  return {db,tx,persist,register,status,review,platform,redeem,auth,view,security,generateRent,documentFile,exportRows,mutate,loginLink,credit,find,
    logout:session=>db.prepare("DELETE FROM sessions WHERE digest=?").run(hash(session))};
}