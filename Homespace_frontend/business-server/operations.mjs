import {allowed,belongs} from "./companyPolicy.mjs";
import {canRead,field,outsiders,today,validate} from "./companyRules.mjs";

export const fieldModes=["Site visit","Client meeting","Field marketing"];
export function gps(input){
  const {latitude,longitude,accuracy}=input;
  validate(Number.isFinite(latitude)&&Number.isFinite(longitude)&&Math.abs(latitude)<=90&&Math.abs(longitude)<=180&&Number.isFinite(accuracy)&&accuracy>0&&accuracy<=500,"Share a location accurate to within 500 metres.",400);
  return {lat:Math.round(latitude*1000)/1000,lon:Math.round(longitude*1000)/1000,accuracy:Math.ceil(accuracy)};
}
const manages=u=>["Admin","Manager"].includes(u.role);
const staff=u=>!outsiders.includes(u.role);
export function operationsView(data,user){
  const records=(data.operations||[]).filter(r=>{
    if(user.role==="Admin")return true;
    if(!belongs(user,r.branch)||!data.branches.some(b=>b.id===r.branch&&b.enabled!==false))return false;
    switch(r.kind){
      case "Route":return manages(user)||r.employee===user.id;
      case "Travel":return manages(user)||user.role==="Accountant"||r.employee===user.id;
      case "Office":return staff(user)&&(!r.department||r.department===user.profile?.department);
      case "Service":return manages(user)||r.employee===user.id;
      case "Budget":return allowed(user,"Financial reports");
      case "Legal":case "Inspection":return manages(user);
      default:return false;
    }
  });
  return records.map(r=>r.kind==="Service"&&!manages(user)?{...r,internal:undefined}:r);
}
function date(v){
  validate(typeof v==="string"&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v,"Choose a valid date.",400);
  return v;
}
function amount(v){
  validate(/^\d{1,9}(\.\d{1,2})?$/.test(String(v))&&Number(v)>0,"Enter a positive amount.",400);
  return Math.round(Number(v)*100);
}
export function operate(data,user,input,uid){
  if(input.action!=="operations")return false;
  const {op,id,branch}=input;
  const admin=user.role==="Admin",manager=manages(user),money=allowed(user,"Manage payments");
  validate(!user.readOnly&&(admin||belongs(user,branch))&&data.branches.some(b=>b.id===branch&&b.enabled!==false));
  const rows=data.operations??=[];
  const now=new Date().toISOString(),day=today();
  const text=k=>field(typeof input[k]==="string"?input[k].replace(/[\r\n]+/g," "):"",k,600);
  const row=rows.find(r=>r.id===id&&r.branch===branch);
  const source=(kind,key=id)=>{
    const record=data.rows.find(r=>r.id===key&&r.branch===branch&&r.kind===kind&&canRead(user,r));
    validate(record,"Select an accessible "+kind+".",400);
    return record;
  };
  const check=(...keys)=>validate(keys.every(k=>input[k]==="on"),"Complete all checklist items.",400);
  const create=(kind,details)=>rows.unshift({id:uid(),branch,kind,employee:user.id,name:user.name,time:now,created:day,...details});
  const rating=()=>{validate(/^[1-5]$/.test(input.rating));return Number(input.rating);};
  if(op==="route"){
    validate(staff(user));
    const due=date(input.due);
    validate(due>=day&&Number.isInteger(+input.position)&&+input.position>0&&+input.position<=99);
    validate(!rows.some(r=>r.kind==="Route"&&r.employee===user.id&&r.due===due&&r.position===+input.position),"Stop number already scheduled.",409);
    create("Route",{title:text("title"),due,position:+input.position,state:"Planned"});
  }else if(op==="arrival"||op==="departure"){
    validate(row?.kind==="Route"&&row.employee===user.id&&(op==="departure"||row.due===day));
    validate(row.state===(op==="arrival"?"Planned":"On site"));
    row[op]={...gps(input),time:now};
    row.state=op==="arrival"?"On site":"Completed";
  }else if(op==="visitIn"||op==="visitOut"){
    const visit=source("Visit");
    validate(staff(user)&&visit.assignee===user.id&&visit.state==="Scheduled");
    if(op==="visitIn"){
      validate(!visit.arrived&&visit.due===day);
      visit.arrived=now;
      visit.fieldLocation=gps(input);
    }else{
      validate(visit.arrived&&!visit.departed);
      visit.departed=now;
      visit.state="Completed";
      visit.feedback=text("feedback");
    }
  }else if(op==="travel"){
    validate(staff(user)&&user.role!=="Admin"&&date(input.due)<=day&&["Travel","Fuel"].includes(input.type));
    create("Travel",{title:text("title"),type:input.type,cents:amount(input.amount),due:input.due,state:"Pending"});
  }else if(op==="expenseReview"){
    validate(row?.kind==="Travel"&&row.employee!==user.id);
    if(row.state==="Pending"){
      validate(manager&&["Approved","Rejected"].includes(input.state));
      row.state=input.state;row.reviewer=user.name;
    }else{
      validate(row.state==="Approved"&&money&&input.state==="Paid");
      row.state="Paid";row.reference=text("reference");
      data.rows.unshift({id:uid(),branch,title:row.type+" · "+row.name,kind:"Expense",state:"Paid",created:day,due:day,cents:row.cents,claim:row.id,reference:row.reference});
    }
  }else if(op==="inspect"){
    validate(manager);
    const p=source("Property");
    check("structure","utilities","documents");
    validate(!rows.some(r=>r.property===p.id&&r.kind==="Inspection"&&r.state==="Pending"),"Inspection already pending.",409);
    create("Inspection",{property:p.id,title:p.title,state:"Pending",note:text("note"),demo:!!p.demo});
  }else if(op==="verify"){
    validate(admin&&row?.kind==="Inspection"&&row.state==="Pending"&&["Approved","Rejected"].includes(input.state));
    const p=source("Property",row.property);
    p.verified=input.state==="Approved";p.reviewedBy=user.name;p.reviewedOn=day;
    row.state=input.state;row.reviewer=user.name;
  }else if(op==="legal"){
    validate(manager);
    const p=source("Property");
    const client=data.people.find(person=>person.id===input.client&&person.role==="Customer"&&person.enabled&&belongs(person,branch));
    validate(client&&!p.demo&&!!p.verified,"Choose a verified live property and an active customer.",400);
    validate(!rows.some(r=>r.kind==="Legal"&&r.property===id&&r.state!=="Rejected"),"Existing possession file.",409);
    check("identity","address","ownership");
    create("Legal",{property:id,client:client.id,customer:client.name,title:p.title,state:"Pending",terms:text("terms"),due:date(input.due),kyc:text("reference")});
  }else if(op==="legalReview"){
    validate(admin&&row?.kind==="Legal"&&row.state==="Pending"&&["Approved","Rejected"].includes(input.state));
    row.state=input.state;row.reviewer=user.name;
  }else if(op==="register"){
    validate(manager&&row?.kind==="Legal"&&row.state==="Approved"&&date(input.due)<=day);
    row.registration=text("reference");row.registered=input.due;row.state="Registered";
  }else if(op==="handover"){
    validate(manager&&row?.kind==="Legal"&&row.state==="Registered");
    check("inspection","payment","documents","keys","accepted");
    row.possession=day;row.receipt=text("reference");row.state="Handed over";
  }else if(op==="budget"){
    validate(money&&/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month));
    const budget=rows.find(r=>r.kind==="Budget"&&r.branch===branch&&r.month===input.month);
    if(budget)budget.cents=amount(input.amount);
    else create("Budget",{month:input.month,cents:amount(input.amount)});
  }else if(op==="service"){
    validate(!staff(user));
    create("Service",{state:"Open",title:text("title"),note:text("note"),type:input.type==="After-sales"?"After-sales":"Complaint"});
  }else if(op==="respond"){
    validate(manager&&row?.kind==="Service"&&["Open","In progress"].includes(row.state)&&["In progress","Resolved"].includes(input.state));
    row.response=text("response");row.state=input.state;row.reviewer=user.name;
  }else if(op==="rate"){
    validate(row?.kind==="Service"&&row.employee===user.id&&row.state==="Resolved"&&!row.rating);
    row.rating=rating();row.comment=text("comment");
  }else if(op==="office"){
    validate(staff(user)&&["Chat","Meeting","Announcement","Circular"].includes(input.type));
    validate(input.type==="Chat"||manager||user.role==="HR");
    const department=input.type==="Chat"?user.profile?.department:input.department||"";
    validate(input.type!=="Chat"||department,"Set your department before posting.",400);
    validate(!department||department===user.profile?.department||admin);
    const meeting=input.type==="Meeting";
    if(meeting)validate(date(input.due)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(input.hour)&&Date.parse(input.due+"T"+input.hour+":00+05:30")>Date.now(),"Choose a future time in IST.",400);
    create("Office",{type:input.type,department,title:text("title"),due:meeting?input.due:null,hour:meeting?input.hour:null});
  }else validate(false);
  data.activity.unshift({id:uid(),branch,actor:user.email,time:now,action:"Workplace · "+op,ref:id||user.id});
  return true;
}
