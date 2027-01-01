import {invoiceTax} from "./indianTax.mjs";
import {allowed,financial,belongs} from "./companyPolicy.mjs";
export const plans = {
  Starter: {price:999, seats:5}, Professional:{price:2999,seats:20}, Business:{price:5999,seats:50}
};
export const roles=["Team Leader","Telecaller","HR","Manager","Agent","Accountant","Customer","Owner","Tenant"];
export const outsiders=["Customer","Owner","Tenant"];
export const stages={
  Lead:["New","Contacted","Interested","Viewing","Negotiation","Booking","Agreement","Won","Lost"],
  Task:["Open","Done"], Visit:["Scheduled","Completed","Cancelled"],
  Property:["Available","Sold","Rented"], Project:["Planned","Building","Ready"], Unit:["Available","Reserved","Sold","Rented"],
  Request:["Open","Resolved"], Invoice:["Due","Paid"], Expense:["Paid"], Payment:["Paid"]
};
export const titles={Lead:"Leads",Task:"Tasks",Visit:"Site visits",Property:"Properties",Project:"Projects",Unit:"Units",
  Request:"Requests",Invoice:"Invoices",Expense:"Expenses",Payment:"Receipts"};
export const abilities={
  Admin:Object.keys(stages).filter(k=>k!=="Payment"),
  Manager:["Property","Lead","Task","Visit","Project","Unit","Request"],
  Agent:["Lead","Task","Visit","Request"], Accountant:["Invoice","Expense"],
  "Team Leader":[],Telecaller:[],Customer:["Request"],Owner:["Request"],Tenant:["Request"]
};
export function validate(value,message="Access denied.",status=403) {
  if(!value) throw Object.assign(new Error(message),{status});
}
export function field(value,label,max=120) {
  validate(typeof value==="string" && value.trim() && value.length<=max && !/[\u0000-\u001f]/.test(value),"Check "+label+".",400);
  return value.trim();
}
export function contactKey(value){
  const v=String(value||"").trim().toLowerCase();
  if(v.includes("@"))return v;
  const number=v.replace(/[ ().-]/g,"");
  return /^(?:0|\+?91)?[6-9]\d{9}$/.test(number)?"+91"+number.slice(-10):number;
}
export function emailOf(value) {
  const email=field(value,"email",200).toLowerCase();
  validate(/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email),"Use a valid email address.",400);
  return email;
}
export function today(now=Date.now()) {
  return new Date(now+19800000).toISOString().slice(0,10);
}
export function canRead(user,row) {
  if(user.role==="Admin") return true;
  if(!belongs(user,row.branch)) return false;
  if(["Team Leader","Telecaller"].includes(user.role)&&!["Leave","Attendance","Support"].includes(row.kind))return row.kind==="Property"||(["Lead","Task","Visit"].includes(row.kind)&&row.assignee===user.id);
  if(user.role==="HR")return ["Attendance","Leave"].includes(row.kind)||(row.kind==="Support"&&row.assignee===user.id);
  if(row.kind==="Attendance")return row.employee===user.id||user.role==="Manager";
  if(row.kind==="Leave")return row.assignee===user.id||(user.role==="Manager"&&(row.supervisor?row.supervisor===user.id:["Agent","Team Leader","Telecaller"].includes(row.requesterRole)));
  if(row.kind==="Support")return user.role==="Manager"||row.assignee===user.id;
  if(outsiders.includes(user.role)) {
    return ["Request","Visit","Unit","Invoice","Payment"].includes(row.kind) &&
      (row.client===user.id || (row.kind==="Unit" && row.owner===user.id));
  }
  if(user.role==="Accountant"&&row.kind==="Bookings")return allowed(user,"Manage payments")&&["Approved","Cancelled"].includes(row.state);
  if(financial.includes(row.kind))return allowed(user,"Financial reports")||allowed(user,"Manage payments");
  if(user.role==="Accountant") return row.kind==="Agreements" || (row.kind==="Reminders"&&row.assignee===user.id);
  return user.role==="Manager" || row.assignee===user.id || ["Unit","Project","Property"].includes(row.kind);
}
export function generateUnits(input){
  const [towers,floors,each,start]=["towers","floors","each","start"].map(k=>Number(input[k]));
  validate([towers,floors,each,start].every(n=>Number.isSafeInteger(n)&&n>0)&&towers<=26&&each<=99&&start<=9999&&towers*floors*each<=250,"Use up to 26 towers, 99 units per floor and 250 units per batch.",400);
  return Array.from({length:towers*floors*each},(_,i)=>{
    const tower=String.fromCharCode(65+Math.floor(i/(floors*each)));
    const floor=Math.floor(i/each)%floors+1;
    return {tower,floor:String(floor),title:tower+"-"+(start+(floor-1)*100+i%each)};
  });
}
export function canCreate(user,kind){
  if(kind==="Project")return allowed(user,"Create building");
  if(financial.includes(kind))return ["Invoice","Expense"].includes(kind)&&allowed(user,"Manage payments");
  if(kind==="Property")return allowed(user,"Add property");
  return abilities[user.role]?.includes(kind);
}
export function canAssign(user,row) {
  if(user.readOnly || !["Admin","Manager"].includes(user.role) || !canRead(user,row))return false;
  if(["Project","Property"].includes(row.kind))return allowed(user,"Assign property");
  return ["Lead","Task","Visit","Request"].includes(row.kind)&&canChange(user,row);
}
export function canChange(user,row) {
  return canRead(user,row) && (row.kind==="Project"?["Admin","Manager"].includes(user.role):canCreate(user,row.kind)) && !(row.kind==="Property"&&user.role==="Agent") &&
    !outsiders.includes(user.role) && (user.role==="Admin" || !user.readOnly);
}
export const openLead=row=>row.kind==="Lead" && !["Lost","Won"].includes(row.state);

export function linkSalesLead(rows,actor,record,leadId){
  if(!leadId)return;
  const lead=rows.find(r=>r.id===leadId&&r.branch===record.branch&&openLead(r)&&canRead(actor,r));
  validate(lead,"Choose an open lead in this branch.",400);
  if(record.kind==="Visit"&&lead.client)validate(lead.client===record.client,"Customer does not match lead.",400);
  record.crmLead=lead.id;
  record.demo=!!(record.demo||lead.demo);
}

function positiveMoney(amount) {
  validate(/^\d{1,10}(\.\d{1,2})?$/.test(String(amount)) && Number(amount)>0,"Use a positive amount with at most two decimal places.",400);
  return Math.round(Number(amount)*100);
}

export function applyAction(data,actor,input,uid) {
  const {rows,people,branches}=data;
  const person=id=>people.find(p=>p.id===id && p.enabled);
  const log=(action,ref)=>data.activity.unshift({id:uid(),time:new Date().toISOString(),actor:actor.email,action,ref});
  const active=rows.find(row=>row.id===input.id);
  const admin=actor.role==="Admin";
  if(input.action==="branch") {
    validate(admin);
    const name=field(input.name,"branch");
    const current=branches.find(b=>b.id===input.id);
    validate(!input.id||current);
    validate(!branches.some(b=>b!==current&&b.name.toLowerCase()===name.toLowerCase()),"This branch already exists.",409);
    const id=current?.id||uid();
    const manager=person(input.manager);
    validate(!input.manager||(manager?.role==="Manager"&&belongs(manager,id)),"Select a manager from this branch.",400);
    const enabled=input.enabled!==false;
    validate(enabled||branches.some(b=>b.id!==id&&b.enabled!==false),"Keep one branch active.",409);
    const info={id,name,enabled,code:current?.code||"BR-"+id.slice(0,6).toUpperCase(),manager:manager?.id||"",email:input.email?emailOf(input.email):""};
    for(const key of ["state","city","address","phone"])info[key]=input[key]?field(input[key],key,240):"";
    for(const key of ["locality","postcode","opens","closes","weeklyOff","target","latitude","longitude","radius"])
      info[key]=String(input[key]??current?.[key]??"").trim().slice(0,80);
    validate(!info.postcode||/^\d{6}$/.test(info.postcode),"Enter a six-digit PIN.",400);
    validate(["opens","closes"].every(k=>!info[k]||/^([01]\d|2[0-3]):[0-5]\d$/.test(info[k]))&&
      (!info.opens&&!info.closes||info.opens&&info.closes&&info.opens<info.closes),"Check office hours.",400);
    validate(!info.target||Number.isFinite(+info.target)&&+info.target>=0,"Check sales target.",400);
    if(info.latitude||info.longitude||info.radius)validate(info.latitude&&info.longitude&&Math.abs(+info.latitude)<=90&&Math.abs(+info.longitude)<=180&&+info.radius>=10&&+info.radius<=5000,"Enter coordinates and a radius of 10–5000 metres.",400);
    if(current)Object.assign(current,info);
    else branches.push(info);
    log((current?"Updated":"Added")+" branch "+name,id);
    return;
  }
  if(input.action==="access") {
    const target=people.find(p=>p.id===input.id);
    validate(admin && target && !["Verify email","Awaiting approval","Rejected"].includes(target.onboarding) && !target.demo && (target.role!=="Admin" || (actor.id===people[0].id && target.id!==actor.id && input.access!=="readonly")) && ["enabled","readonly","disabled","suspended"].includes(input.access));
    target.suspended=input.access==="suspended";
    target.enabled=!target.suspended && input.access!=="disabled";
    target.readOnly=input.access==="readonly";
    log("Changed access to "+input.access,target.id);
    return;
  }
  if(input.action==="bulkUnits"){
    validate(canCreate(actor,"Unit")&&!actor.readOnly);
    for(const unit of generateUnits(input))applyAction(data,actor,{...input,...unit,action:"create",kind:"Unit"},uid);
    return;
  }
  if(["unitPrice","requestUnit","declineUnit"].includes(input.action)){
    validate(active?.kind==="Unit"&&canRead(actor,active)&&!actor.readOnly);
    if(input.action==="unitPrice"){
      validate(allowed(actor,"Change unit price")&&active.state==="Available");
      const price=positiveMoney(input.amount);
      log("Price ₹"+active.cents/100+" → ₹"+price/100,active.id);
      active.cents=price;
    }else if(input.action==="requestUnit"){
      validate(["Admin","Manager","Agent"].includes(actor.role)&&active.state==="Available"&&!active.hold,"Unit unavailable or pending review.",409);
      const customer=person(input.client);
      validate(customer?.role==="Customer"&&customer.branch===active.branch,"Choose a branch customer.",400);
      active.hold={client:customer.id,by:actor.id};
      log("Booking requested",active.id);
    }else{
      validate(active.hold&&allowed(actor,"Approve bookings"));
      delete active.hold;
      log("Booking declined",active.id);
    }
    return;
  }
  if(input.action==="stage") {
    validate(active && canChange(actor,active));
    const {kind}=active;
    const next=input.state;
    if(kind==="Visit"&&active.arrived&&!active.departed)validate(false,"Check out of this site visit first.",409);
    if(kind==="Visit"&&next==="Scheduled")validate(!rows.some(r=>r.kind==="Visit"&&r.state==="Scheduled"&&r.due===active.due&&r.time===active.time&&(r.client===active.client||(active.assignee&&r.assignee===active.assignee))),"This appointment conflicts with another visit.",409);
    validate(stages[kind].includes(next) && next!==active.state,"Choose another status.",400);
    if(kind==="Invoice") {
      validate(active.state==="Due" && next==="Paid","Already recorded.",409);
      rows.unshift({...active,kind:"Payment",id:uid(),title:"Receipt · "+active.title,invoice:active.id,created:today(),state:"Paid",due:today()});
    }
    if(kind==="Unit") {
      validate(allowed(actor,"Approve bookings"));
      if(active.hold)validate(next==="Reserved"&&input.client===active.hold.client,"Review the pending booking first.",409);
      delete active.hold;
      const transitions={Available:["Reserved","Rented"],Reserved:["Available","Sold"],Rented:["Available"],Sold:[]};
      validate(transitions[active.state].includes(next),"That unit is no longer available for this action.",409);
      if(next==="Available") active.client="";
      if(next==="Reserved" || next==="Rented") {
        const client=person(input.client);
        validate(client?.branch===active.branch && client.role===(next==="Rented"?"Tenant":"Customer"),"Select a matching customer or tenant.",400);
        active.client=client.id;
      }
    }
    if(kind==="Lead") {
      if(next==="Won")active.wonOn=active.wonOn||today();
      else delete active.wonOn;
      if(["Lost","Won"].includes(next)){delete active.escalation;active.callback="";active.visitRequested=false;}
      if(next==="Lost") active.reason=field(input.reason,"loss reason",300);
      else delete active.reason;
      for(const task of rows.filter(r=>r.lead===active.id && r.state==="Open")) {
        if(["Lost","Won"].includes(next)) task.state="Done";
      }
    }
    active.state=next;
    log(kind+" → "+next,active.id);
    return;
  }
  if(input.action==="requestProperty"){
    validate(actor.role==="Agent"&&!actor.readOnly&&active?.kind==="Property"&&canRead(actor,active)&&active.assignee!==actor.id);
    validate(!rows.some(r=>r.kind==="Assignment requests"&&r.property===active.id&&r.assignee===actor.id&&r.state==="Pending"),"Request already pending.",409);
    rows.unshift({id:uid(),kind:"Assignment requests",branch:active.branch,title:active.title,property:active.id,assignee:actor.id,created:today(),state:"Pending",demo:active.demo});
    log("Requested "+active.title,active.id);return;
  }
  if(input.action==="reviewProperty"){
    validate(allowed(actor,"Assign property"));
    validate(active?.kind==="Assignment requests"&&active.state==="Pending"&&canRead(actor,active)&&!actor.readOnly&&["Admin","Manager"].includes(actor.role));
    validate(["Approved","Rejected"].includes(input.state));
    if(input.state==="Approved")applyAction(data,actor,{action:"assign",id:active.property,assignee:active.assignee},uid);
    active.state=input.state;log(input.state+" request for "+active.title,active.property);return;
  }
  if(input.action==="assign") {
    validate(active && canAssign(actor,active));
    const worker=person(input.assignee);
    validate(worker && belongs(worker,active.branch) && (active.kind==="Lead"?["Agent","Manager","Team Leader","Telecaller"]:["Agent","Manager"]).includes(worker.role),"Choose branch staff.",400);
    if(["Project","Property"].includes(active.kind)){
      (active.assignments??=[]).unshift({time:new Date().toISOString(),by:actor.name,to:worker.name});
      for(const r of rows.filter(r=>r.kind==="Assignment requests"&&r.property===active.id&&r.state==="Pending"))r.state=r.assignee===worker.id?"Approved":"Declined";
    }
    if(active.kind==="Visit"&&active.state==="Scheduled")validate(!rows.some(r=>r.id!==active.id&&r.kind==="Visit"&&r.state==="Scheduled"&&r.assignee===worker.id&&r.time===active.time&&r.due===active.due),"Staff member has another visit at this time.",409);
    if(active.kind==="Lead"&&active.assignee!==worker.id)
      (active.transfers??=[]).unshift({from:active.assignee,to:worker.id,by:actor.name,time:new Date().toISOString()});
    active.assignee=worker.id;
    rows.filter(r=>r.lead===active.id).forEach(r=>{r.assignee=worker.id;});
    log("Assigned to "+worker.name,active.id);
    return;
  }
  const {kind}=input;
  validate(input.action==="create" && canCreate(actor,kind) && !actor.readOnly);
  const branch=input.branch||actor.branch;
  validate(admin||belongs(actor,branch));
  validate(branches.some(b=>b.id===branch),"Select a branch.",400);
  const row={id:uid(),kind,branch,title:field(input.title,"title"),state:stages[kind][0],created:today()};
  if(kind==="Property") {
    row.location=field(input.location,"address");
    row.city=field(input.city,"city");
    if(input.region?.trim())row.region=field(input.region,"state",100);
    row.type=field(input.type,"property type");
    row.cents=positiveMoney(input.amount);
    if(input.status) {
      validate(stages.Property.includes(input.status),"Use Available, Sold or Rented.",400);
      row.state=input.status;
    }
    const address=r=>[r.title,r.location,r.city].join("|").toLowerCase();
    validate(!rows.some(r=>r.kind===kind && r.branch===branch && address(r)===address(row)),"Duplicate property: "+row.title,409);
  }
  if(["Lead","Task","Visit","Invoice","Expense"].includes(kind)) {
    const date=String(input.due||"");
    validate(/^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10)===date,"Choose a valid date.",400);
    row.due=date;
  }
  if(["Invoice","Expense","Unit"].includes(kind) || (kind==="Lead" && input.amount)) row.cents=positiveMoney(input.amount);
  if(kind==="Invoice"&&input.taxRate){
    validate(/^\d{1,3}(\.\d{1,2})?$/.test(input.taxRate)&&+input.taxRate<=100,"Enter a tax rate from 0 to 100.",400);
    row.taxRate=Number(input.taxRate);
    validate(!input.taxScope||["local","inter","unknown"].includes(input.taxScope),"Choose a valid tax jurisdiction.",400);
    row.taxScope=input.taxScope||"unknown";
    row.taxCents=invoiceTax(row.cents,row.taxRate,row.taxScope);
    row.cents+=row.taxCents;
  }
  if(["Request","Visit","Invoice","Lead"].includes(kind)) {
    row.client=outsiders.includes(actor.role)?actor.id:input.client||"";
    if(row.client || ["Invoice","Visit"].includes(kind)) {
      const client=person(row.client);
      validate(client && outsiders.includes(client.role) && client.branch===branch,"Select a branch contact.",400);
    }
  }
  if(["Lead","Task","Visit","Request"].includes(kind)) {
    const agents=people.filter(p=>p.enabled && belongs(p,branch) && p.role==="Agent" && !p.readOnly);
    const workload=id=>rows.filter(r=>r.assignee===id && openLead(r)).length;
    agents.sort((a,b)=>workload(a.id)-workload(b.id));
    row.assignee=actor.role==="Agent"?actor.id:outsiders.includes(actor.role)?"":input.assignee || agents[0]?.id || "";
    if(row.assignee) {
      const worker=person(row.assignee);
      validate(worker && (kind==="Lead"?["Manager","Agent","Team Leader","Telecaller"]:["Manager","Agent"]).includes(worker.role) && belongs(worker,branch),"Select active branch staff.",400);
    }
  }
  if(kind==="Lead") {
    const contact=field(input.contact,"phone or email").toLowerCase();
    row.contact=contact.includes("@")?contact:contact.replace(/[ ()-]/g,"");
    if(input.enquiry){
      const source=rows.find(r=>r.kind==="Enquiries"&&r.id===input.enquiry&&r.branch===branch&&canRead(actor,r));
      validate(source&&!source.convertedTo&&source.state!=="Closed","Enquiry is closed or already converted.",409);
      if(source.client)row.client=source.client;
      source.convertedTo=row.id;
      source.state="Closed";
      row.enquiry=source.id;
      if(source.property)row.property=source.property;
      if(source.details)row.details=source.details;
      row.demo=!!source.demo;
      log("Converted enquiry to lead",source.id);
    }
    validate(row.contact.length>=6 && !rows.some(r=>openLead(r) && contactKey(r.contact)===contactKey(row.contact)),"Invalid or duplicate active lead.",409);
    row.source=field(input.source,"source");
    if(input.campaign){
      validate(["Admin","Manager"].includes(actor.role)&&rows.some(r=>r.kind==="Campaigns"&&r.branch===branch&&r.id===input.campaign&&r.state==="Active"),"Choose an active campaign.",400);
      row.campaign=input.campaign;row.source="Campaign";
    }
    row.location=input.location?field(input.location,"preferred location"):"";
    if(input.expected)row.expected=positiveMoney(input.expected);
    row.priority=["Hot","Warm","Cold"].includes(input.priority)?input.priority:"Warm";
    rows.unshift({kind:"Task",branch,id:uid(),assignee:row.assignee,title:"Follow up · "+row.title,due:row.due,state:"Open",lead:row.id,demo:!!row.demo});
  }
  if(kind==="Visit") {
    if(input.property){
      const property=rows.find(r=>r.kind==="Property"&&r.branch===branch&&r.id===input.property);
      validate(property&&!outsiders.includes(actor.role),"Choose a branch property.",400);
      row.property=property.id;
      row.demo=!!property.demo;
    }
    linkSalesLead(rows,actor,row,input.crmLead);
    row.time=field(input.time,"visit time",5);
    validate(/^([01]\d|2[0-3]):[0-5]\d$/.test(row.time),"Choose a valid visit time.",400);
    validate(!rows.some(r=>r.kind==="Visit" && r.state==="Scheduled" && r.due===row.due && r.time===row.time &&
      (r.client===row.client || (row.assignee && r.assignee===row.assignee))),"A viewing is already scheduled at that time.",409);
  }
  if(kind==="Visit"&&row.crmLead){
    const lead=rows.find(r=>r.id===row.crmLead);
    if(!row.demo||lead.demo){
      lead.visitRequested=false;
      if(["New","Contacted","Interested"].includes(lead.state)){
        lead.state="Viewing";
        log("Lead → Site visit",lead.id);
      }
    }
  }
  if(kind==="Invoice"&&input.unit){
    const unit=rows.find(r=>r.kind==="Unit"&&r.id===input.unit&&r.branch===branch);
    validate(unit,"Select a unit in this branch.",400);
    row.unit=unit.id;
    row.demo=!!unit.demo;
  }
  if(kind==="Project"){
    row.location=field(input.location,"project location");
    if(input.property){
      const property=rows.find(r=>r.kind==="Property"&&r.id===input.property&&r.branch===branch);
      validate(property&&!rows.some(r=>r.kind==="Project"&&r.property===property.id),"Choose an unlinked property in this branch.",400);
      row.property=property.id;
      row.demo=!!property.demo;
    }
  }
  if(kind==="Unit") {
    const project=rows.find(r=>r.id===input.project && r.kind==="Project" && r.branch===branch);
    validate(project,"Choose a project in the selected branch.",400);
    row.project=project.id;
    row.demo=!!project.demo;
    if(input.purpose){
      validate(["SALE","RENT"].includes(input.purpose),"Choose sale or rent.",400);
      row.purpose=input.purpose;
    }
    if(input.bhk)row.bhk=field(input.bhk,"configuration",30);
    if(input.area){
      validate(Number(input.area)>0&&Number(input.area)<=1000000,"Check carpet area.",400);
      row.area=Number(input.area);
    }
    row.tower=field(input.tower,"tower");row.floor=field(input.floor,"floor");
    if(input.owner) {
      const owner=person(input.owner);
      validate(owner?.role==="Owner" && owner.branch===branch);
      row.owner=owner.id;
    }
    const key=r=>JSON.stringify([r.tower,r.title]).toLowerCase();
    validate(!rows.some(r=>r.kind==="Unit" && r.project===row.project && key(r)===key(row)),"Unit already exists.",409);
  }
  rows.unshift(row);
  log("Created "+kind,row.id);
}