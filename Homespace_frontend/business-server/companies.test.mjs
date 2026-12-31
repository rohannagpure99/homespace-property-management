import {processReminders} from "./reminderQueue.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {companies} from "./companies.mjs";
import {accounts} from "./companyAccounts.mjs";
import {companyApi} from "./companyApi.mjs";
import {today} from "./companyRules.mjs";

import {setup,application} from "./demoCompany.mjs";
test("1–2 registration requires approval, rejection and resubmission are tracked",t=>{
  const s=companies(":memory:");
  t.after(()=>s.db.close());
  const {tracking}=s.register(application);
  const {id}=s.platform().companies[0];
  assert.equal(s.status(tracking).state,"Pending");
  assert.throws(()=>s.review(id,"Invite","","admin"));
  s.review(id,"Rejected","Correct the reference","admin");
  assert.equal(s.status(tracking).reason,"Correct the reference");
  assert.throws(()=>s.register(application));
  s.register({...application,tracking});
  const invitation=s.review(id,"Active","","admin");
  const auth=s.redeem(invitation.token);
  assert.throws(()=>s.redeem(invitation.token));
  assert.equal(s.view(auth).company.current,true);
  s.review(id,"Suspended","Paused","admin");
  assert.throws(()=>s.view(auth));
  s.review(id,"Active","","admin");
  assert.throws(()=>s.view(auth));
});

test("3–5 direct record IDs, branch spoofing, disabled staff and read-only access",t=>{
  const {admin,save,store,invite,apply}=setup(t);
  const second=apply({...application,name:"South",email:"other@example.invalid"});
  const agent=invite("Agent");
  save(admin,{action:"branch",name:"Mumbai"});
  const branch=store.view(admin).branches[1].id;
  const manager=invite("Manager","branchmanager",branch);
  save(admin,{action:"create",kind:"Task",title:"Local",due:today()});
  const task=store.view(admin).rows[0];
  assert.equal(store.view(agent).rows.length,1);
  for(const token of [manager,second.admin]) {
    assert.equal(store.view(token).rows.length,0);
    assert.throws(()=>save(token,{action:"stage",id:task.id,state:"Done"}));
  }
  assert.throws(()=>save(admin,{action:"create",kind:"Task",due:today(),title:"Invalid",branch:second.branch}));
  const id=store.view(agent).user.id;
  save(admin,{action:"access",id,access:"readonly"});
  assert.throws(()=>save(agent,{action:"stage",id:task.id,state:"Done"}));
  save(admin,{action:"access",id,access:"disabled"});
  assert.throws(()=>store.view(agent));
});

test("4 expired accounts are read only and duplicate billing events credit once",t=>{
  const {admin,id,store,save}=setup(t);
  store.db.prepare("UPDATE companies SET trialEnd=1").run();
  assert.throws(()=>save(admin,{action:"branch",name:"West"}));
  for(let i=0;i<2;i++)store.credit(id,"sub","inv",299900,Date.now()+100000);
  assert.equal(store.view(admin).invoices.length,1);
  assert.equal(store.platform().revenue,299900);
  assert.equal(store.view(admin).company.current,true);
});

test("6–7 CRM assigns leads, prevents duplicates, creates tasks and checks appointment conflicts",t=>{
  const {store,invite,admin,save}=setup(t);
  const agent=invite("Agent"),customer=invite("Customer"),other=invite("Customer","other");
  const client=store.view(customer).user.id;
  const lead={action:"create",kind:"Lead",client,title:"Enquiry",source:"Referral",contact:"555-555555",due:today()};
  save(admin,lead);
  assert.throws(()=>save(admin,{...lead,contact:"555555555"}));
  const found=store.view(agent).rows.find(r=>r.kind==="Lead");
  assert.equal(store.view(agent).rows.length,2);
  save(agent,{action:"stage",id:found.id,state:"Won"});
  assert.equal(store.view(agent).rows.find(r=>r.kind==="Task").state,"Done");
  const visit={action:"create",kind:"Visit",client,title:"Flat visit",due:today(),time:"11:30"};
  save(agent,visit);
  assert.throws(()=>save(admin,visit));
  assert.equal(store.view(customer).rows.length,1);
  assert.equal(store.view(other).rows.length,0);
  assert.throws(()=>save(customer,lead));
  save(customer,{action:"create",title:"Need directions",kind:"Request",client:store.view(other).user.id});
  assert.equal(store.view(other).rows.length,0);
});

test("8 unit holds are exclusive and customer, owner and tenant views are scoped",t=>{
  const {store,admin,invite,save}=setup(t);
  const owner=invite("Owner"),customer=invite("Customer"),tenant=invite("Tenant");
  save(admin,{action:"create",kind:"Project",title:"Towers",location:"Pune"});
  const unit={action:"create",kind:"Unit",title:"101",tower:"A",floor:"1",amount:2500000,project:store.view(admin).rows[0].id,owner:store.view(owner).user.id};
  save(admin,unit);
  assert.throws(()=>save(admin,unit));
  const id=store.view(owner).rows[0].id;
  const hold={action:"stage",id,state:"Reserved",client:store.view(customer).user.id};
  save(admin,hold);
  assert.throws(()=>save(admin,hold));
  assert.equal(store.view(customer).rows.length,1);
  assert.equal(store.view(tenant).rows.length,0);
  save(admin,{action:"stage",id,state:"Available"});
  save(admin,{action:"stage",id,state:"Rented",client:store.view(tenant).user.id});
  assert.equal(store.view(customer).rows.length,0);
  assert.equal(store.view(tenant).rows.length,1);
});

test("9 one payment creates one receipt, other contacts cannot access it",t=>{
  const {store,admin,invite,save}=setup(t);
  const accountant=invite("Accountant"),tenant=invite("Tenant"),owner=invite("Owner");
  save(accountant,{action:"create",kind:"Invoice",client:store.view(tenant).user.id,title:"Rent",amount:"3400.50",due:today()});
  const pay={action:"stage",id:store.view(tenant).rows[0].id,state:"Paid"};
  assert.throws(()=>save(tenant,pay));
  save(accountant,pay);
  assert.throws(()=>save(admin,pay));
  assert.equal(store.view(tenant).rows.find(r=>r.kind==="Payment").cents,340050);
  assert.equal(store.view(owner).rows.length,0);
});

test("10 HTTP checks origin, sign-in, private cookie and logout",async t=>{
  const store=companies(":memory:");
  const messages=[];
  const server=createServer(companyApi(store,{deliver:async(to,subject,text)=>messages.push(text),identity:async()=>"mock-admin"}));
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  t.after(()=>{server.close();store.db.close();});
  const origin="http://localhost:5173";
  const {request}=await import("node:http");
  function post(path,body={},cookie="",source=origin) {
    return new Promise((resolve,reject)=>{
      const req=request({port:server.address().port,host:"127.0.0.1",path:"/"+path,method:"POST",
        headers:{cookie,origin:source,host:"localhost:5173","content-type":"application/json"}},res=>{
          let text="";res.on("data",d=>text+=d);
          res.on("end",()=>resolve({status:res.statusCode,body:JSON.parse(text),cookie:res.headers["set-cookie"]?.[0]}));
        });
      req.on("error",reject);req.end(JSON.stringify(body));
    });
  }
  assert.equal((await post("register",application,"","https://untrusted.invalid")).status,403);
  assert.equal((await post("workspace")).status,401);
  const input={...application,cin:"U12345MH2024PTC123456",pan:"AAACA1234Z"};
  assert.equal((await post("register",input)).status,401);
  const {challenge}=(await post("otp",input)).body;
  assert.equal((await post("otp",input)).status,429);
  assert.equal((await post("register",{...input,challenge,code:"000000"})).status,401);
  const code=messages[0].match(/\d{6}/)[0];
  const verified={...input,challenge,code,password:"Test-only123"};
  const registrationResult=await post("register",verified);
  assert.equal(registrationResult.status,200);
  const {cookie}=registrationResult;
  assert.equal((await post("register",verified)).status,401);
  assert.equal(JSON.stringify(store.platform()).includes(input.pan),false);
  const id=(await post("platform")).body.companies[0].id;
  assert.equal((await post("password",verified)).status,200);
  assert.equal(store.find(id).state,"Active");
  assert.match(cookie,/HttpOnly/);
  assert.equal((await post("workspace",{},cookie)).body.user.role,"Admin");
  const view=(await post("workspace",{},cookie)).body;
  const item={title:"Green",city:"Pune",type:"Villa",amount:"100",location:"Road 1"};
  const batch={action:"importProperties",version:view.version,branch:view.branches[0].id,items:[item,item]};
  assert.equal((await post("action",batch,cookie)).status,409);
  assert.equal((await post("workspace",{},cookie)).body.rows.length,0);
  assert.equal((await post("action",{...batch,items:[item]},cookie)).status,200);
  assert.equal((await post("workspace",{},cookie)).body.rows[0].title,"Green");
  for(const [index,ids] of [{},{cin:"",pan:""},{cin:"U12345MH2024PTC123457"},{pan:"AAACB1234Z"}].entries()) {
    const email="optional"+index+"@example.invalid";
    const otp=await post("otp",{email});
    const registration={...application,...ids,email,password:"Test-only123",challenge:otp.body.challenge,code:messages.at(-1).match(/\d{6}/)[0]};
    if(index===0) assert.equal((await post("register",{...registration,cin:"invalid"})).status,400);
    if(index===0) assert.equal((await post("register",{...registration,pan:"invalid"})).status,400);
    assert.equal((await post("register",registration)).status,200);
    const {profile}=store.platform().companies.find(c=>c.email===email);
    assert.equal(profile.emailVerified,true);
    assert.equal(profile.cin,ids.cin || null);
    assert.equal(profile.pan,ids.pan?"******234Z":null);
  }
  await post("logout",{},cookie);
  const signed=await post("password",verified);
  assert.equal(signed.status,200);
  await post("forgot",{email:verified.email});
  const reset={token:messages.at(-1).split("#")[1],password:"AnotherTest-123"};
  assert.equal((await post("reset",reset)).status,200);
  assert.equal((await post("reset",reset)).status,400);
  assert.equal((await post("workspace",{},signed.cookie)).status,401);
  assert.equal((await post("password",verified)).status,401);
  assert.equal((await post("password",{...verified,password:reset.password})).status,200);
  assert.equal((await post("workspace",{},cookie)).status,401);
});

test("company founder creates staff without granting platform rights",t=>{
  const {store,invite,save,admin,branch}=setup(t);
  const second=invite("Admin","Second");
  const manager=invite("Manager");
  const agent=invite("Agent");
  const property={title:"Sunrise",city:"Pune",location:"Park Lane",type:"House",amount:"2350000"};
  save(manager,{action:"importProperties",items:[property]});
  assert.equal(store.view(agent).rows[0].title,"Sunrise");
  assert.throws(()=>save(agent,{action:"importProperties",items:[property]}));
  assert.throws(()=>save(second,{action:"resend",id:store.view(admin).user.id}));
  assert.throws(()=>save(manager,{action:"invite",branch,role:"Admin",email:"a@example.invalid",name:"A"}));
  save(admin,{action:"access",id:store.view(second).user.id,access:"disabled"});
  assert.throws(()=>store.view(second));
});

const villa={action:"create",kind:"Property",title:"Villa",location:"Lanes",city:"Pune",type:"House",amount:20000};
test("branch scoped property permissions, exports and booking approvals",t=>{
  const {save,invite,store,admin}=setup(t);
  const agent=invite("Agent"),manager=invite("Manager");
  const id=store.view(agent).user.id;
  assert.throws(()=>save(agent,villa));
  assert.throws(()=>store.exportRows(agent,[]));
  save(admin,{action:"permissions",id,grants:{"Add property":true,"Export data":true}});
  save(agent,villa);
  const property=store.view(agent).rows[0].id;
  assert.equal(store.exportRows(agent,[property]).length,1);
  assert.throws(()=>save(manager,{action:"removeProperty",id:property}));
  save(agent,{action:"operation",kind:"Bookings",title:"Reserve",property,due:today(),amount:100});
  const approve={action:"transition",id:store.view(agent).rows[0].id,state:"Approved"};
  assert.throws(()=>save(agent,approve));
  save(manager,approve);
  save(admin,{action:"branch",name:"Mumbai"});
  const branch=store.view(admin).branches.find(b=>b.name==="Mumbai").id;
  save(admin,{...villa,branch});
  const other=store.view(admin).rows.find(r=>r.branch===branch).id;
  assert.throws(()=>store.exportRows(agent,[other]));
  assert.throws(()=>save(manager,{action:"listing",id:other,price:10}));
});
test("rent invoices respect the lease term and prevent duplicate months",t=>{
  const {save,invite,store,admin}=setup(t);
  const client=store.view(invite("Tenant")).user.id,owner=store.view(invite("Owner")).user.id;
  save(admin,villa);
  const property=store.view(admin).rows[0].id;
  save(admin,{action:"operation",kind:"Agreements",property,client,owner,amount:8000,deposit:20000,title:"Lease",start:"2027-01-01",due:"2027-12-31"});
  const rent={action:"rent",id:store.view(admin).rows[0].id,due:"2027-01-05"};
  assert.throws(()=>save(admin,{...rent,due:"2028-01-05"}));
  save(admin,rent);
  assert.throws(()=>save(admin,{...rent,due:"2027-01-15"}));
  assert.equal(store.view(admin).rows[0].cents,800000);
});

test("multi-branch access, branch suspension and staff transfers",t=>{
  const {store,admin,save,invite,branch}=setup(t);
  const agent=invite("Agent"), manager=invite("Manager");
  const id=store.view(agent).user.id;
  save(admin,{action:"branch",name:"East",city:"Mumbai"});
  const east=store.view(admin).branches[1].id;
  const grant={action:"membership",id,branch,additional:[east]};
  assert.throws(()=>save(manager,grant));
  save(admin,grant);
  assert.equal(store.view(agent).branches.length,2);
  save(agent,{action:"create",kind:"Task",title:"Call",due:today(),branch:east});
  assert.equal(store.view(agent).rows[0].branch,east);
  assert.throws(()=>save(admin,{...grant,additional:[]}));
  save(admin,{...grant,branch:east,additional:[branch]});
  assert.equal(store.view(agent).user.branch,east);
  save(admin,{action:"branch",id:east,name:"East",enabled:false});
  assert.equal(store.view(agent).rows.length,0);
  assert.throws(()=>save(agent,{action:"create",kind:"Task",branch:east,title:"Call",due:today()}));
  assert.throws(()=>save(admin,{action:"branch",id:branch,name:"Main",enabled:false}));
});

test("clock and leave actions are scoped to the employee and reviewers",t=>{
  const {store,invite,save}=setup(t);
  const manager=invite("Manager"),agent=invite("Agent");
  const clock={action:"clock",direction:"in"};
  save(agent,clock);
  assert.throws(()=>save(agent,clock));
  save(agent,{...clock,direction:"out"});
  assert.ok(store.view(agent).rows[0].checkOut);
  const leave={action:"operation",kind:"Leave",title:"Personal leave",start:"2028-01-01",due:"2028-01-02"};
  save(agent,leave);
  assert.throws(()=>save(agent,leave));
  const approve={action:"transition",id:store.view(agent).rows[0].id,state:"Approved"};
  assert.throws(()=>save(agent,approve));
  save(manager,approve);
  assert.equal(store.view(agent).rows[0].state,"Approved");
});

test("manager can invite only agents in permitted branches and cannot change staff profiles",t=>{
  const {store,save,admin,invite,branch}=setup(t);
  const manager=invite("Manager");
  const id=store.view(manager).user.id;
  const input={action:"invite",role:"Agent",name:"Neha",email:"neha@example.invalid",profile:{department:"Sales",manager:id}};
  assert.throws(()=>save(manager,input));
  save(admin,{action:"permissions",id,grants:{"Create employee":true}});
  save(admin,{action:"branch",name:"Nagpur"});
  const other=store.view(admin).branches[1].id;
  assert.throws(()=>save(manager,{...input,branch:other}));
  assert.throws(()=>save(manager,{...input,role:"Manager"}));
  assert.equal(store.redeem(save(manager,input).token),null);
  const pending=store.view(admin).people.find(p=>p.email===input.email);
  assert.throws(()=>save(manager,{action:"reviewStaff",id:pending.id,decision:"approve"}));
  const agent=store.redeem(save(admin,{action:"reviewStaff",id:pending.id,decision:"approve"}).token);
  const staff=store.view(agent).user;
  assert.equal(staff.branch,branch);
  assert.equal(staff.profile.manager,id);
  assert.equal(staff.profile.department,"Sales");
  assert.throws(()=>save(manager,{action:"profile",id:staff.id,employeeId:"A",commission:1,target:0}));
  assert.throws(()=>save(agent,{...input,email:"another@example.invalid"}));
});

test("staff verification never creates a session and HR approves only branch staff",t=>{
  const {store,admin,invite,save,id}=setup(t);
  const hr=invite("HR");
  const result=save(hr,{action:"invite",role:"Agent",email:"verify@example.invalid",name:"Test"});
  const staff=store.view(admin).people.find(p=>p.email===result.email);
  const review={action:"reviewStaff",id:staff.id,decision:"approve"};
  assert.throws(()=>save(hr,review));
  assert.throws(()=>save(admin,{action:"access",id:staff.id,access:"enabled"}));
  assert.equal(store.redeem(result.token),null);
  assert.throws(()=>store.redeem(result.token));
  assert.equal(store.loginLink(id,result.email),null);
  const access=save(hr,review);
  assert.equal(store.view(store.redeem(access.token)).user.role,"Agent");
  assert.throws(()=>save(hr,review));
});

test("approved assignment reaches the agent with branch history",t=>{
 const {store,save,invite,admin}=setup(t);
 const manager=invite("Manager"),agent=invite("Agent");
 save(admin,villa);
 const id=store.view(agent).rows[0].id;
 save(agent,{action:"requestProperty",id});
 const review={action:"reviewProperty",id:store.view(manager).rows[0].id,state:"Approved"};
 assert.throws(()=>save(agent,review));
 save(manager,review);
 const property=store.view(admin).rows.find(r=>r.id===id);
 assert.equal(property.assignee,store.view(agent).user.id);
 assert.equal(property.assignments[0].by,"Manager");
});

test("Existing staff set individual passwords, sign out and return to their own role",async t=>{
  const {accounts}=await import("./companyAccounts.mjs");
  const {store,invite,admin}=setup(t);
  const account=accounts(store);
  for(const role of ["Manager","Agent","HR","Accountant"]){
    const previous=invite(role);
    const {id,email}=store.view(previous).user;
    let token;
    await account.forgot(email,"http://localhost:5173",async(to,subject,text)=>{
      assert.equal(to,email);
      token=text.split("#")[1];
    });
    assert.ok(token);
    const password="sample-password-"+role;
    await account.reset(token,password);
    assert.throws(()=>store.auth(previous));
    await assert.rejects(account.reset(token,password));
    await assert.rejects(account.login(email,"wrong-test-password"));
    const first=await account.login(email,password);
    assert.equal(store.auth(first).user.id,id);
    store.logout(first);
    assert.throws(()=>store.auth(first));
    const second=await account.login(email.toUpperCase(),password);
    assert.equal(store.auth(second).user.role,role);
    assert.equal(store.auth(admin).user.role,"Admin");
  }
});

test("Employee verification sets a password without granting access before approval",async t=>{
  const {accounts}=await import("./companyAccounts.mjs");
  const {store,save,admin}=setup(t);
  const account=accounts(store);
  const email="newagent@example.invalid";
  const password="new-agent-test";
  const {token}=save(admin,{action:"invite",role:"Agent",name:"Agent",email});
  assert.deepEqual(await account.redeem(token),{setup:true});
  assert.equal((await account.redeem(token,password)).pending,true);
  await assert.rejects(account.redeem(token,password));
  await assert.rejects(account.login(email,password));
  const id=store.view(admin).people.find(p=>p.email===email).id;
  save(admin,{action:"reviewStaff",id,decision:"approve"});
  assert.equal(store.auth(await account.login(email,password)).user.id,id);
});

test("office radius, break sequence and work mode validation",t=>{
  const {save,store,branch,admin,invite}=setup(t);
  const agent=invite("Agent");
  const office={action:"branch",id:branch,name:"Central",opens:"09:00",closes:"18:00",latitude:"21.14",longitude:"79.08",radius:"100"};
  assert.throws(()=>save(admin,{...office,closes:"08:00"}));
  save(admin,office);
  const punch=(direction,details={})=>save(agent,{action:"clock",direction,...details});
  assert.throws(()=>punch("in"));
  assert.throws(()=>punch("in",{latitude:0,longitude:0}));
  assert.throws(()=>punch("in",{mode:"Site visit"}));
  punch("in",{latitude:21.14,longitude:79.08});
  punch("break");
  assert.throws(()=>punch("out"));
  assert.throws(()=>punch("break"));
  punch("resume");
  punch("out");
  const shift=store.view(agent).rows[0];
  assert.ok(shift.checkOut&&shift.breakMs>=0);
  assert.equal(shift.latitude,undefined);
});

test("leave review, HR permissions and annual limits",t=>{
  const {save,store,admin,invite}=setup(t);
  const manager=invite("Manager"),employee=invite("Agent"),hr=invite("HR");
  const request={action:"operation",kind:"Leave",title:"Leave",leaveType:"Casual",start:"2029-03-01",due:"2029-03-02"};
  const policy={action:"leavePolicy",Casual:2,Sick:10,Earned:15,"Compensatory off":0};
  assert.throws(()=>save(manager,policy));
  save(admin,policy);
  save(employee,request);
  const review={action:"transition",id:store.view(employee).rows[0].id,state:"Approved"};
  save(manager,review);
  assert.equal(store.view(hr).rows[0].state,"HR review");
  assert.throws(()=>save(manager,review));
  save(hr,review);
  assert.equal(store.view(employee).company.leaveUsed["2029"].Casual,2);
  save(employee,{...request,start:"2029-03-03",due:"2029-03-03"});
  assert.throws(()=>save(admin,{...review,id:store.view(employee).rows[0].id}),/Insufficient/);
  const id=store.view(hr).user.id;
  save(admin,{action:"permissions",id,grants:{}});
  assert.throws(()=>save(hr,{action:"operation",kind:"Attendance",employee:store.view(employee).user.id,due:today(),title:"Entry"}));
  assert.throws(()=>save(hr,{...review,id:store.view(employee).rows[0].id,state:"Rejected"}));
});

test("custom jobs are administrator controlled and company scoped",t=>{
  const {store,save,admin,apply,invite}=setup(t);
  const job={action:"job",department:"Sales",designation:"Area lead"};
  assert.throws(()=>save(invite("Agent"),job));
  save(admin,job);
  assert.throws(()=>save(admin,job));
  assert.equal(store.view(admin).company.jobs.length,1);
  assert.equal(store.view(apply({...application,email:"other@example.invalid",name:"Other"}).admin).company.jobs.length,0);
});

test("missed punch needs another reviewer and can only be approved once",t=>{
  const {save,store,admin,invite}=setup(t);
  const agent=invite("Agent");
  const correction={action:"correction",due:"2024-01-08",start:"09:00",end:"17:00",reason:"Missed punch"};
  save(agent,correction);
  assert.throws(()=>save(agent,correction));
  const review={action:"reviewCorrection",id:store.view(agent).rows[0].id,state:"Approved"};
  assert.throws(()=>save(agent,review));
  save(admin,review);
  assert.throws(()=>save(admin,review));
  assert.equal(store.view(agent).rows[0].checkIn,"2024-01-08T03:30:00.000Z");
});

test("HR sees pending manager approval until the assigned supervisor reviews leave",t=>{
  const {store,admin,save,invite}=setup(t);
  const hr=invite("HR"),manager=invite("Manager"),agent=invite("Agent");
  const employee=store.view(agent).user;
  save(admin,{action:"profile",id:employee.id,employeeId:"A001",manager:store.view(manager).user.id,target:0,commission:0});
  save(agent,{action:"operation",kind:"Leave",title:"Personal",start:"2030-04-01",due:"2030-04-02"});
  const request=store.view(hr).rows.find(row=>row.kind==="Leave");
  const decision={action:"transition",id:request.id,state:"Approved"};
  assert.equal(request.waitingForManager,true);
  assert.throws(()=>save(hr,decision),/reporting manager/);
  save(manager,decision);
  assert.equal(store.view(hr).rows.find(r=>r.id===request.id).waitingForManager,false);
  save(hr,decision);
  assert.equal(store.view(agent).rows.find(r=>r.id===request.id).state,"Approved");
});

test("Building inventory batches roll back on conflicts and bookings require review",t=>{
  const {store,admin,save,invite}=setup(t);
  const agent=invite("Agent"),manager=invite("Manager"),customer=invite("Customer");
  save(admin,{action:"create",kind:"Project",title:"North",location:"Pune"});
  const project=store.view(admin).rows[0].id;
  const batch={action:"bulkUnits",project,towers:1,floors:10,each:4,start:101,amount:12000,purpose:"RENT"};
  assert.throws(()=>save(agent,batch));
  save(manager,batch);
  const units=()=>store.view(admin).rows.filter(r=>r.kind==="Unit");
  assert.equal(units().length,40);
  assert.throws(()=>save(admin,{...batch,start:100}),/already exists/);
  assert.equal(units().length,40);
  const id=units()[0].id,client=store.view(customer).user.id;
  assert.throws(()=>save(agent,{action:"unitPrice",id,amount:100}));
  save(admin,{action:"unitPrice",id,amount:13000});
  assert.equal(units()[0].cents,1300000);
  save(agent,{action:"requestUnit",id,client});
  const approve={action:"stage",state:"Reserved",id,client};
  assert.throws(()=>save(agent,approve));
  save(manager,approve);
  assert.equal(units()[0].state,"Reserved");
  assert.equal(units()[0].hold,undefined);
});

test("Company roles can sign in again after logout but cannot reuse a revoked session",async t=>{
  const {store,invite}=setup(t);
  const auth=accounts(store);
  for(const role of ["HR","Manager","Agent"])invite(role);
  for(const role of ["Admin","HR","Manager","Agent"]){
    const email=role==="Admin"?application.email:role.toLowerCase()+"@example.invalid";
    const password="Example-only-42-"+role;
    let token;
    await auth.forgot(email,"http://localhost:5173",async(to,subject,text)=>{
      assert.equal(to,email);
      token=text.split("#")[1];
    });
    await auth.reset(token,password);
    const first=await auth.login(email,password,"",true);
    assert.equal(store.view(first).user.role,role);
    store.logout(first);
    assert.throws(()=>store.view(first),{status:401});
    const second=await auth.login(email,password);
    assert.notEqual(first,second);
    assert.equal(store.view(second).user.role,role);
    store.logout(second);
  }
});

test("CRM conversion, viewing and booking advance the same lead only once",t=>{
  const {store,admin,save,invite}=setup(t);
  const agent=invite("Agent"),manager=invite("Manager"),customer=invite("Customer");
  const rows=()=>store.view(admin).rows;
  const due=today();
  save(agent,{action:"operation",kind:"Enquiries",title:"Riya",due,contact:"ri-ya@example.invalid"});
  const enquiry=rows()[0].id;
  const convert={action:"create",kind:"Lead",title:"Riya",source:"Enquiry",due,enquiry,contact:"ri-ya@example.invalid"};
  save(agent,convert);
  const crmLead=rows()[0].id;
  const followUp=today(Date.now()+86400000);
  save(agent,{action:"note",id:crmLead,text:"Call tomorrow",followUp});
  assert.equal(rows().find(r=>r.lead===crmLead).due,followUp);
  assert.equal(rows().find(r=>r.id===enquiry).convertedTo,crmLead);
  assert.throws(()=>save(agent,{...convert,contact:"another@example.invalid"}),/converted/);
  assert.equal(rows().filter(r=>r.lead===crmLead).length,1);
  save(admin,{action:"create",kind:"Property",title:"Park House",location:"Park",city:"Pune",type:"House",amount:2500000});
  const property=rows()[0].id;
  save(agent,{action:"create",kind:"Visit",title:"Tour",due,time:"14:00",client:store.view(customer).user.id,crmLead,property});
  const stage=()=>rows().find(r=>r.id===crmLead).state;
  assert.equal(stage(),"Viewing");
  save(agent,{action:"operation",kind:"Bookings",title:"Riya",amount:2000,due,property,crmLead});
  const approve={action:"transition",id:rows()[0].id,state:"Approved"};
  assert.throws(()=>save(agent,approve));
  save(admin,{action:"stage",id:property,state:"Sold"});
  assert.throws(()=>save(manager,approve),/available/);
  save(admin,{action:"stage",id:property,state:"Available"});
  save(manager,approve);
  assert.equal(stage(),"Booking");
});

test("owner monitors employee time without personal punches or leave",t=>{
  const {store,admin,invite,save}=setup(t);
  const employee=store.view(admin).user.id;
  const entry={action:"operation",kind:"Attendance",title:"Shift",due:today()};
  const leave={action:"operation",kind:"Leave",title:"Leave",start:"2030-05-01",due:"2030-05-02"};
  for(const direction of ["in","out"])assert.throws(()=>save(admin,{action:"clock",direction}),/employees only/);
  assert.throws(()=>save(admin,{action:"correction"}),/employees only/);
  assert.throws(()=>save(admin,leave),/employees only/);
  assert.throws(()=>save(admin,{...entry,employee}));
  const agent=invite("Agent");
  save(admin,{...entry,employee:store.view(agent).user.id});
  save(agent,leave);
  save(admin,{action:"transition",id:store.view(agent).rows[0].id,state:"Approved"});
  assert.equal(store.view(agent).rows[0].state,"Approved");
});

test("staff links stay private and follow branch access",t=>{
  const {admin,invite,save,store}=setup(t);
  const hr=invite("HR"),agent=invite("Agent"),manager=invite("Manager");
  const doc={action:"staffDocument",id:store.view(agent).user.id,title:"Offer",url:"https://example.invalid/offer",expires:"2030-10-02"};
  assert.throws(()=>save(hr,{...doc,url:"http://example.invalid"}));
  assert.throws(()=>save(manager,doc));
  save(hr,doc);
  assert.throws(()=>save(admin,doc));
  assert.equal(store.view(hr).staffDocuments.length,1);
  save(admin,{action:"branch",name:"Mumbai"});
  const other=store.view(admin).branches.find(b=>b.name==="Mumbai");
  const outside=invite("HR","Outside",other.id);
  assert.equal(store.view(outside).staffDocuments.length,0);
  assert.throws(()=>save(outside,{...doc,url:"https://example.invalid/new"}));
  for(const session of [agent,manager])assert.equal(store.view(session).staffDocuments.length,0);
  const remove=store.view(admin).staffDocuments[0].id;
  save(admin,{...doc,remove});
  assert.equal(store.view(hr).staffDocuments.length,0);
});

test("branch holidays are maintained only by owners and authorised local HR",t=>{
  const {save,store,invite,admin}=setup(t);
  const agent=invite("Agent"),hr=invite("HR"),manager=invite("Manager");
  const holiday={action:"holiday",day:"2027-08-15",title:"Independence Day"};
  for(const session of [agent,manager])assert.throws(()=>save(session,holiday));
  assert.throws(()=>save(hr,{...holiday,day:"2027-02-30"}));
  save(hr,holiday);
  assert.throws(()=>save(admin,holiday));
  assert.equal(store.view(agent).branches[0].holidays[0].title,holiday.title);
  save(admin,{action:"branch",name:"Mumbai"});
  const branch=store.view(admin).branches.find(b=>b.name==="Mumbai").id;
  assert.throws(()=>save(hr,{...holiday,branch}));
  save(admin,{...holiday,remove:true});
  assert.equal(store.view(agent).branches[0].holidays.length,0);
});

test("rosters, payroll, PDF privacy and property document access",t=>{
  const {admin,store,save,invite}=setup(t);
  const agent=invite("Agent"),hr=invite("HR"),manager=invite("Manager");
  const employee=store.view(agent).user.id;
  const due=today();
  const shift={action:"roster",employee,due,opens:"09:00",closes:"17:00"};
  assert.throws(()=>save(manager,shift));
  save(hr,shift);
  assert.equal(store.view(agent).roster[0].opens,"09:00");
  const salary={action:"salary",employee,month:due.slice(0,7),base:"10000",bonus:"250.50",deductions:"100"};
  assert.throws(()=>save(hr,salary));
  save(admin,{action:"permissions",id:store.view(hr).user.id,grants:{"Prepare payroll":true,"Record attendance":true}});
  save(hr,salary);
  assert.equal(store.view(agent).slips.length,0);
  const approval={action:"approveSalary",id:store.view(admin).slips[0].id,decision:"approve"};
  assert.throws(()=>save(hr,approval));
  save(admin,approval);
  assert.throws(()=>save(admin,salary));
  assert.equal(store.view(agent).slips[0].net,1015050);
  assert.equal(store.view(hr).slips.length,0);
  const pdf=Buffer.from("%PDF-1.4\n%%EOF").toString("base64");
  save(hr,{action:"staffDocument",id:employee,title:"Letter",pdf});
  const doc=store.view(admin).staffDocuments[0].id;
  assert.equal(store.documentFile(hr,doc).pdf,pdf);
  assert.throws(()=>store.documentFile(manager,doc));
  assert.ok(!JSON.stringify(store.view(agent)).includes(pdf));
  save(admin,{action:"operation",kind:"Documents",title:"Plan",due,pdf});
  const id=store.view(admin).rows[0].id;
  assert.equal(store.documentFile(manager,id).pdf,pdf);
  assert.throws(()=>store.documentFile(agent,id));
});

test("project progress, enquiry duplicates, visit rescheduling and cancellation refunds",t=>{
  const {admin,store,save,invite}=setup(t);
  const agent=invite("Agent"),client=store.view(invite("Customer")).user.id;
  const last=()=>store.view(admin).rows[0];
  const due=today();
  save(admin,{action:"create",kind:"Project",title:"Park",location:"Pune"});
  save(admin,{action:"milestone",id:last().id,title:"Foundation",progress:25,due});
  assert.equal(last().milestones[0].progress,25);
  const enquiry={action:"operation",kind:"Enquiries",title:"Test",due,contact:"9876543210"};
  save(agent,enquiry);
  assert.throws(()=>save(admin,{...enquiry,contact:"98765 43210"}),/already exists/);
  save(agent,{action:"create",kind:"Visit",title:"Tour",client,time:"10:30",due});
  const visit=last().id;
  save(agent,{action:"visitTime",id:visit,due,time:"15:00"});
  assert.equal(last().time,"15:00");
  save(admin,{action:"stage",id:visit,state:"Completed"});
  save(agent,{action:"feedback",id:visit,feedback:"Interested"});
  assert.equal(last().feedback,"Interested");
  save(admin,{action:"create",kind:"Property",title:"Park House",location:"Park",city:"Pune",type:"House",amount:2500000});
  save(agent,{action:"operation",kind:"Bookings",title:"Booking",property:last().id,due,amount:5000});
  const id=last().id;
  save(admin,{action:"transition",id,state:"Approved"});
  const cashier=invite("Accountant");
  assert.ok(store.view(cashier).rows.some(r=>r.id===id));
  assert.throws(()=>save(cashier,{action:"transition",id,state:"Cancelled",reason:"Not allowed"}));
  assert.throws(()=>save(cashier,{action:"operation",kind:"Bookings",title:"Forbidden",due,amount:10,property:last().property}));
  save(cashier,{action:"bookingPayment",id,amount:3000,reference:"TX01"});
  assert.throws(()=>save(admin,{action:"bookingPayment",id,amount:2500,reference:"TX02"}));
  save(admin,{action:"transition",id,state:"Cancelled",reason:"Changed plans"});
  const refund={action:"refund",id,amount:1200,reference:"REF123"};
  assert.throws(()=>save(agent,refund));
  save(admin,refund);
  assert.throws(()=>save(admin,refund));
  assert.throws(()=>save(admin,{...refund,amount:1900,reference:"REF124"}));
  save(admin,{...refund,amount:1800,reference:"REF124"});
});

test("lease occupancy, security deposit, commissions and receipt matching",t=>{
  const {admin,store,save,invite}=setup(t);
  const client=store.view(invite("Tenant")).user.id,owner=store.view(invite("Owner")).user.id;
  const employee=store.view(invite("Agent")).user.id;
  const last=()=>store.view(admin).rows[0];
  const due=today();
  save(admin,{action:"profile",id:employee,employeeId:"E01",commission:5,target:10000});
  save(admin,{action:"create",kind:"Property",title:"Park House",location:"Park",city:"Pune",type:"House",amount:2500000});
  save(admin,{action:"operation",kind:"Agreements",property:last().id,client,owner,amount:8000,deposit:20000,title:"Lease",start:due,due});
  const move={action:"occupancy",id:last().id,due};
  save(admin,move);
  assert.throws(()=>save(admin,{...move,returned:25000}));
  save(admin,{...move,returned:18000});
  assert.equal(last().state,"Ended");
  save(admin,{action:"create",kind:"Invoice",client,title:"Rent",amount:"8000",due});
  save(admin,{action:"stage",id:last().id,state:"Paid"});
  const id=last().id;
  const match={action:"matchPayment",id,reference:"BANK01",amount:8000};
  assert.throws(()=>save(admin,{...match,amount:4000}));
  save(admin,match);
  assert.throws(()=>save(admin,match));
  save(admin,{action:"commission",id,employee});
  assert.equal(last().cents,40000);
  assert.throws(()=>save(admin,{action:"commission",id,employee}));
});

test("overnight rosters repeat weekly and conflicting batches roll back",t=>{
  const {store,save,admin,invite}=setup(t);
  const agent=invite("Agent"),employee=store.view(agent).user.id;
  const roster={action:"roster",employee,due:today(),opens:"21:00",closes:"06:00",weeks:3};
  save(admin,roster);
  assert.equal(store.view(agent).roster.length,3);
  assert.throws(()=>save(admin,{...roster,due:today(Date.now()+86400000),opens:"05:00",closes:"12:00"}));
  assert.equal(store.view(agent).roster.length,3);
  save(agent,{action:"correction",due:"2024-02-01",start:"22:00",end:"06:00",reason:"Clock error"});
  const c=store.view(agent).rows[0].correction;
  assert.equal(Date.parse(c.checkOut)-Date.parse(c.checkIn),8*3600000);
});

test("rent generation is opt-in and idempotent, invoice tax rounds to paise",t=>{
  const {admin,store,save,invite}=setup(t);
  const tenant=invite("Tenant"),client=store.view(tenant).user.id,owner=store.view(invite("Owner")).user.id;
  const due=today(),rows=()=>store.view(admin).rows;
  save(admin,{action:"create",kind:"Property",title:"Lake Home",location:"Park",city:"Pune",type:"House",amount:3000000});
  save(admin,{action:"operation",kind:"Agreements",title:"Lease",property:rows()[0].id,client,owner,amount:12000,deposit:0,start:due,due});
  const id=rows()[0].id;
  store.generateRent(admin);
  assert.equal(rows().length,2);
  save(admin,{action:"autoRent",id,enabled:true});
  store.generateRent(tenant);
  assert.equal(rows().length,2);
  save(tenant,{action:"tenantMaintenance",agreement:id,title:"Tap",details:"Fix leak"});
  store.generateRent(admin);store.generateRent(admin);
  assert.equal(rows().filter(r=>r.kind==="Invoice"&&r.agreement===id).length,1);
  save(admin,{action:"create",kind:"Invoice",title:"Services",amount:"100.55",taxRate:"10",client,due});
  assert.equal(rows()[0].taxCents,1006);
  assert.equal(rows()[0].cents,11061);
});

test("recovery preserves access and restores operational records with a safety copy",t=>{
  const {admin,store,save,invite}=setup(t);
  const agent=invite("Agent");
  const control=(op,more={})=>store.security(admin,{op,...more,version:store.view(admin).version});
  const point=control("snapshot",{label:"Before work"}).points[0];
  assert.deepEqual(store.security(agent).points,[]);
  assert.throws(()=>store.security(agent,{op:"snapshot",version:store.view(agent).version,label:"Denied"}));
  save(admin,{action:"create",kind:"Project",title:"Skyline",location:"Pune"});
  assert.throws(()=>control("restore",{id:point.id,confirm:"Wrong"}));
  const restored=control("restore",{id:point.id,confirm:"North"});
  assert.equal(store.view(agent).rows.length,0);
  assert.ok(restored.points.some(p=>p.label==="Before restore"));
  assert.throws(()=>control("revoke",{id:restored.sessions.find(s=>s.current).id}));
  control("revoke",{id:restored.sessions.find(s=>!s.current).id});
  assert.throws(()=>store.view(agent));
});

test("customer consent, provider deduplication and campaign attribution",async t=>{
  const {store,admin,save,invite,branch}=setup(t);
  const client=invite("Customer");
  const calls=[];
  const providers={email:async job=>calls.push(job.subject)};
  save(admin,{action:"create",kind:"Invoice",title:"Balance",amount:1500,client:store.view(client).user.id,due:today()});
  assert.equal((await processReminders(store,admin,{branch},providers)).queue.length,0);
  save(client,{action:"reminderPreferences",email:true});
  const queue=(await processReminders(store,admin,{branch},providers)).queue;
  const batch={send:true,branch,keys:[queue[0].key]};
  await assert.rejects(processReminders(store,client,batch,providers));
  await processReminders(store,admin,batch,providers);
  await processReminders(store,admin,batch,providers);
  assert.deepEqual(calls,["Payment reminder"]);
  save(client,{action:"reminderPreferences",email:false});
  assert.equal((await processReminders(store,admin,{branch},providers)).queue.length,0);
  save(admin,{action:"operation",kind:"Campaigns",title:"Lake",due:today()});
  const campaign=store.view(admin).rows[0].id;
  save(admin,{action:"transition",id:campaign,state:"Active"});
  save(admin,{action:"create",kind:"Lead",contact:"test@example.invalid",title:"Buyer",source:"Campaign",campaign,due:today()});
  assert.equal(store.view(admin).rows[0].campaign,campaign);
});
