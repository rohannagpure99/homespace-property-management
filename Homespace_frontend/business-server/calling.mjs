import {applyAction,field,openLead,today,validate} from "./companyRules.mjs";
import {belongs} from "./companyPolicy.mjs";

export const outcomes=["Connected","Interested","Call back later","No answer","Busy","Switched off","Site visit requested","Negotiation","Not interested","Wrong number","Do not call","Lost"];
export const ended=outcomes.slice(8);
export const retry=outcomes.slice(2,6);
export const connected=["Connected","Interested","Call back later","Site visit requested","Negotiation","Not interested","Do not call"];
export const rules=["Manual","Round robin","Lowest workload","Checked in","Location","Property"];
export function phone(value){
  const digits=String(value||"").replace(/[\s().-]/g,"");
  if(!/^\+?\d{7,15}$/.test(digits))return "";
  if(/^(?:0|91)?[6-9]\d{9}$/.test(digits))return "+91"+digits.slice(-10);
  return digits;
}
function scope(data,user,branch){
  const manager=["Admin","Manager"].includes(user.role);
  const teams=(data.salesTeams||[]).filter(t=>t.branch===branch&&(manager||t.leader===user.id||t.members.includes(user.id)));
  const ids=new Set([user.id]);
  if(user.role==="Team Leader")for(const team of teams)if(team.leader===user.id)team.members.forEach(id=>ids.add(id));
  const staff=data.people.filter(p=>belongs(p,branch)&&(p.enabled||manager&&p.demo&&p.sampleSet==="calling-v1")&&!p.readOnly&&
    ["Team Leader","Telecaller","Agent","Manager"].includes(p.role)&&(manager||ids.has(p.id)));
  const visible=id=>manager||id===user.id||staff.some(p=>p.id===id);
  const present=new Set(data.rows.filter(r=>r.branch===branch&&r.kind==="Attendance"&&r.checkIn&&!r.checkOut&&!r.breakStart&&r.state==="Present").map(r=>r.employee));
  return {teams,manager,visible,staff,present};
}
const salesRoles=["Admin","Manager","Team Leader","Agent","Telecaller"];
export function callingView(data,user){
  if(!salesRoles.includes(user.role))return [];
  const blocked=new Set(data.stopCalls||[]);
  return data.branches.filter(b=>b.enabled!==false&&(user.role==="Admin"||belongs(user,b.id))).map(({id:branch})=>{
    const {teams,manager,staff,visible,present}=scope(data,user,branch);
    const leads=data.rows.filter(r=>r.branch===branch&&r.kind==="Lead"&&visible(r.assignee));
    const ids=new Set(leads.map(r=>r.id));
    const scoped=rows=>(rows||[]).filter(r=>r.branch===branch&&visible(r.employee));
    const campaigns=(data.callCampaigns||[]).filter(c=>c.branch===branch&&(manager||c.ids.some(id=>ids.has(id))))
      .map(c=>({...c,ids:c.ids.filter(id=>ids.has(id))}));
    return {branch,manager,campaigns,targets:scoped(data.salesGoals),reports:scoped(data.dailyReports),teams:teams.map(t=>manager||t.leader===user.id?t:{id:t.id,name:t.name,target:t.target,members:[user.id]}),
      staff:staff.map(({id,name,role,demo})=>({id,name,role,demo,present:present.has(id)})),
      leads:leads.map(({id,client,visitRequested,title,wonOn,expected,escalation,contact,priority,location,assignee,due,callback,state,cents,property,source,demo,transfers})=>{
        const number=phone(contact),stop=blocked.has(number);
        return {id,wonOn,expected,escalation,linked:!!client,visitRequested,title,priority,location,assignee,due,callback,state,cents,property,source,demo,stop,
          transfers:manager||user.role==="Team Leader"?transfers:undefined,
          number:!stop&&!demo&&openLead({kind:"Lead",state})?number:""};
      }),
      calls:(data.calls||[]).filter(c=>c.branch===branch&&(manager||c.by===user.id||visible(c.by)&&ids.has(c.lead)))};
  });
}
function reassign(data,row,to,user){
  if(row.assignee===to)return;
  (row.transfers??=[]).unshift({from:row.assignee,to,by:user.name,time:new Date().toISOString()});
  row.assignee=to;
  for(const task of data.rows)if(task.kind==="Task"&&task.lead===row.id&&task.state==="Open")task.assignee=to;
}
export function callingAction(data,user,input,uid){
  const {action,branch}=input;
  if(!["saveTeam","routeLeads","importLeads","recordCall","salesWork"].includes(action))return false;
  validate(salesRoles.includes(user.role)&&!user.readOnly&&(user.role==="Admin"||belongs(user,branch))&&data.branches.some(b=>b.id===branch&&b.enabled!==false));
  const {manager,staff:directory,teams:allTeams,visible,present}=scope(data,user,branch);
  const staff=directory.filter(p=>!p.demo);
  const teams=allTeams.filter(t=>!t.demo);
  const team=teams.find(t=>t.id===input.team);
  const log=(action,ref)=>data.activity.unshift({id:uid(),branch,actor:user.email,time:new Date().toISOString(),action,ref});
  if(action==="saveTeam"){
    validate(manager&&(!input.team||team));
    const name=field(input.name,"team name",70),target=Number(input.target);
    validate(Number.isInteger(target)&&target>=1&&target<=1000,"Daily target must be between 1 and 1000 calls per person.",400);
    validate(staff.some(p=>p.id===input.leader&&p.role==="Team Leader"),"Choose an active team leader.",400);
    validate(Array.isArray(input.members)&&input.members.length&&input.members.every(id=>staff.some(p=>p.id===id&&["Telecaller","Agent"].includes(p.role))),"Choose active agents or telecallers.",400);
    const members=[...new Set(input.members)];
    validate(!teams.some(t=>t!==team&&(t.name.toLowerCase()===name.toLowerCase()||t.members.some(id=>members.includes(id)))),"Team name or member already assigned in this branch.",409);
    const entry=team||{id:uid(),branch,cursor:0};
    Object.assign(entry,{name,target,leader:input.leader,members});
    if(!team)(data.salesTeams??=[]).push(entry);
    log("Saved sales team "+name,entry.id);
    return true;
  }
  const leads=data.rows.filter(r=>r.kind==="Lead"&&r.branch===branch&&visible(r.assignee)&&openLead(r));
  const blocked=new Set(data.stopCalls||[]);
  if(action==="salesWork"){
    const {op,id,employee,month}=input;
    const supervisor=manager||user.role==="Team Leader";
    const text=k=>field(String(input[k]||"").replace(/[\r\n]+/g," "),k,800);
    const reports=data.dailyReports??=[];
    const campaigns=data.callCampaigns??=[];
    if(op==="campaign"){
      validate(supervisor&&Array.isArray(input.ids)&&input.ids.length>0&&input.ids.length<=100);
      const ids=[...new Set(input.ids)];
      const valid=v=>typeof v==="string"&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
      validate(valid(input.start)&&valid(input.end)&&input.start<=input.end&&input.end>=today(),"Check campaign dates.",400);
      const selected=ids.map(key=>leads.find(r=>r.id===key));
      validate(selected.every(r=>r&&!r.demo&&phone(r.contact)&&!blocked.has(phone(r.contact))),"Select open, callable leads only.",400);
      validate(!campaigns.some(c=>!c.closed&&c.branch===branch&&c.start<=input.end&&c.end>=input.start&&ids.some(k=>c.ids.includes(k))),"A lead is already in an overlapping campaign.",409);
      campaigns.unshift({id:uid(),name:field(input.name,"campaign",80),branch,ids,start:input.start,end:input.end,script:text("script"),by:user.id});
    }else if(op==="close"){
      const c=campaigns.find(c=>c.id===id&&c.branch===branch);
      validate(c&&!c.closed&&(manager||supervisor&&c.by===user.id));
      c.closed=true;
    }else if(op==="goal"){
      validate(manager&&staff.some(p=>p.id===employee)&&typeof month==="string"&&/^\d{4}-(0[1-9]|1[0-2])$/.test(month)&&month>=today().slice(0,7));
      const deals=Number(input.deals),value=Number(input.value);
      validate(Number.isInteger(deals)&&deals>0&&deals<=10000&&Number.isInteger(value)&&value>=0&&value<=1e12,"Enter a valid deal count and rupee value.",400);
      const goals=data.salesGoals??=[];
      const old=goals.find(r=>r.employee===employee&&r.branch===branch&&r.month===month);
      if(old)Object.assign(old,{deals,cents:value*100});
      else goals.push({id:uid(),branch,employee,month,deals,cents:value*100});
    }else if(op==="report"){
      validate(user.role!=="Admin"&&input.day<=today()&&input.day>=today(Date.now()-6*86400000)&&/^\d{4}-\d\d-\d\d$/.test(input.day)&&new Date(input.day).toISOString().startsWith(input.day),"Choose one of the last seven days.",400);
      validate(!reports.some(r=>r.branch===branch&&r.employee===user.id&&r.day===input.day),"Report already submitted for this day.",409);
      const calls=(data.calls||[]).filter(c=>!c.demo&&c.branch===branch&&c.by===user.id&&today(Date.parse(c.time))===input.day);
      reports.unshift({id:uid(),branch,employee:user.id,name:user.name,day:input.day,work:text("work"),plan:text("plan"),blockers:input.blockers?text("blockers"):"",calls:calls.length,connected:calls.filter(c=>connected.includes(c.outcome)).length});
    }else if(op==="review"){
      const report=reports.find(r=>r.id===id&&r.branch===branch);
      validate(supervisor&&report&&!report.review&&report.employee!==user.id&&visible(report.employee));
      report.review=text("review");
      report.reviewer=user.name;
    }else if(op==="escalate"){
      const lead=leads.find(l=>l.id===id);
      validate(supervisor&&lead?.callback&&Date.parse(lead.callback+":00+05:30")<=Date.now()&&!blocked.has(phone(lead.contact)));
      lead.escalation={note:text("note"),by:user.name,when:new Date().toISOString()};
    }else validate(false);
    log("Sales · "+op,id||employee||user.id);
    return true;
  }
  if(action==="recordCall"){
    const lead=leads.find(r=>r.id===input.id);
    validate(lead);
    const number=phone(lead.contact),outcome=input.outcome;
    validate((number||lead.demo)&&!blocked.has(number)&&outcomes.includes(outcome),"Check phone number and call outcome.",400);
    const note=field(String(input.note||"").replace(/[\r\n]+/g," "),"call notes",800);
    const priority=input.priority||lead.priority||"Warm";
    validate(["Hot","Warm","Cold"].includes(priority));
    const closed=ended.includes(outcome);
    const callback=closed?"":input.callback||"";
    if(callback||retry.includes(outcome)){
      const stamp=Date.parse(callback+":00+05:30");
      validate(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(callback)&&stamp>Date.now()&&new Date(stamp+19800000).toISOString().slice(0,16)===callback,"Choose a future callback in India time.",400);
    }
    if(input.property){
      validate(data.rows.some(r=>r.kind==="Property"&&r.id===input.property&&r.branch===branch&&!r.demo===!lead.demo),"Select a property from this branch.",400);
      lead.property=input.property;
    }
    if(input.agent){
      validate(!lead.demo);
      validate(staff.some(p=>p.id===input.agent&&p.role==="Agent")&&(manager||user.role==="Team Leader"));
      reassign(data,lead,input.agent,user);
    }
    if(outcome==="Site visit requested"&&!input.visit)lead.visitRequested=true;
    if(outcome==="Site visit requested"&&input.visit){
      validate(manager||user.role==="Team Leader"||user.role==="Agent");
      validate(lead.property&&lead.client,"Link a property and customer account before scheduling a visit.",400);
      const agent=data.people.find(p=>p.id===lead.assignee&&p.enabled&&p.role==="Agent"&&belongs(p,branch)&&!p.readOnly);
      validate(agent&&input.visit&&Date.parse(input.visit+":00+05:30")>Date.now(),"Assign an agent and choose a future visit.",400);
      lead.visitRequested=false;
      const before=data.activity.length;
      applyAction(data,agent,{action:"create",kind:"Visit",branch,title:"Viewing · "+lead.title.slice(0,100),client:lead.client,property:lead.property,crmLead:lead.id,due:input.visit.slice(0,10),time:input.visit.slice(11)},uid);
      for(const entry of data.activity.slice(0,data.activity.length-before))entry.actor=user.email;
    }
    if(outcome==="Do not call"||outcome==="Wrong number"){
      if(!lead.demo){blocked.add(number);data.stopCalls=[...blocked];}
    }
    if(closed){lead.visitRequested=false;lead.state="Lost";lead.reason=outcome+" · "+note;}
    else if(outcome==="Connected"&&lead.state==="New")lead.state="Contacted";
    else if(outcome==="Interested"&&["New","Contacted"].includes(lead.state))lead.state="Interested";
    else if(outcome==="Negotiation"&&!["Booking","Agreement"].includes(lead.state))lead.state="Negotiation";
    lead.priority=priority;
    const hadCallback=!!lead.callback;
    delete lead.escalation;
    lead.callback=callback;
    if(callback)lead.due=callback.slice(0,10);
    const tasks=data.rows.filter(r=>r.kind==="Task"&&r.lead===lead.id&&r.state==="Open");
    if(closed||callback||hadCallback||outcome==="Site visit requested")for(const task of tasks)task.state="Done";
    if(callback)data.rows.unshift({id:uid(),branch,kind:"Task",title:"Call · "+lead.title,lead:lead.id,assignee:lead.assignee,due:lead.due,time:callback.slice(11),created:today(),state:"Open",demo:!!lead.demo});
    const time=new Date().toISOString();
    const seconds=input.seconds==null?undefined:Number(input.seconds);
    validate(seconds===undefined||Number.isInteger(seconds)&&seconds>=0&&seconds<=86400,"Check elapsed time.",400);
    const campaign=data.callCampaigns?.find(c=>!c.closed&&c.branch===branch&&c.start<=today()&&c.end>=today()&&c.ids.includes(lead.id));
    (data.calls??=[]).unshift({id:uid(),seconds,campaign:campaign?.id,branch,lead:lead.id,title:lead.title,by:user.id,author:user.name,time,outcome,priority,note,callback,property:lead.property,demo:!!lead.demo});
    (lead.notes??=[]).unshift({author:user.name,time,text:outcome+" · "+note});
    log("Logged call · "+outcome,lead.id);
    return true;
  }
  validate(team&&(manager||user.role==="Team Leader"&&team.leader===user.id)&&rules.includes(input.rule));
  const pool=team.members.map(id=>staff.find(p=>p.id===id)).filter(p=>p&&(input.rule!=="Checked in"||present.has(p.id)));
  validate(pool.length,"No eligible team members.",409);
  const load=new Map(pool.map(p=>[p.id,leads.filter(r=>r.assignee===p.id).length]));
  const items=action==="importLeads"?input.items:input.ids;
  validate(Array.isArray(items)&&items.length>0&&items.length<=100,"Choose 1–100 leads.",400);
  const seen=new Set(data.rows.filter(openLead).map(r=>phone(r.contact)));
  for(const item of items){
    let row;
    if(action==="importLeads"){
      validate(manager);
      const contact=phone(item?.phone);
      validate(contact&&!seen.has(contact)&&!blocked.has(contact),"Invalid, duplicate or blocked phone for "+String(item?.name||"lead").slice(0,70),400);
      seen.add(contact);
      applyAction(data,user,{action:"create",kind:"Lead",title:item.name,contact,location:item.location,source:"CSV",due:today(),branch,priority:item.priority,amount:item.budget,assignee:pool[0].id},uid);
      row=data.rows[0];
    }else row=leads.find(r=>r.id===item);
    validate(row&&!row.demo&&!blocked.has(phone(row.contact)),"Select an eligible open lead.",400);
    let to;
    switch(input.rule){
      case "Manual":to=pool.find(p=>p.id===input.assignee);break;
      case "Lowest workload":to=pool.reduce((a,b)=>load.get(a.id)<=load.get(b.id)?a:b);break;
      case "Location":to=pool.find(p=>p.profile?.territory?.split(",").some(v=>v.trim()&&row.location?.toLowerCase().includes(v.trim().toLowerCase())));break;
      case "Property":to=pool.find(p=>data.rows.some(r=>r.kind==="Property"&&r.branch===branch&&r.id===row.property&&r.assignee===p.id));break;
      default:to=pool[team.cursor++%pool.length];
    }
    validate(to,"No matching team member for "+row.title+". Try manual assignment.",400);
    if(action==="routeLeads"&&load.has(row.assignee))load.set(row.assignee,load.get(row.assignee)-1);
    load.set(to.id,load.get(to.id)+1);
    reassign(data,row,to.id,user);
  }
  log(input.rule+" · "+items.length+" leads · "+team.name,team.id);
  return true;
}
