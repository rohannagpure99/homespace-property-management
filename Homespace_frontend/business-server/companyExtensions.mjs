import {belongs,allowed,controls,operations,menusFor} from "./companyPolicy.mjs";
import {validate,field,today,canRead,outsiders} from "./companyRules.mjs";

const optional=(s,max=150)=>s?.trim()?field(s,"value",max):"";
const number=(value,min=0,max=999999999)=>{const n=Number(value);validate(Number.isFinite(n)&&n>=min&&n<=max,"Check the number entered.",400);return n;};
function date(value){
  validate(/^\d{4}-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value,"Check date.",400);
  return value;
}
function url(value){
  if(!value)return "";
  const link=field(value,"HTTPS link",1500);
  validate(/^https:\/\/[^\s]+$/i.test(link) && URL.canParse(link),"Use an HTTPS URL.",400);
  return link;
}
export function extension(data,user,input,uid,newStaff=null){
  const {action,id,kind}=input;
  if(!["clock","membership","profile","permissions","settings","operation","transition","rent","note","listing","removeProperty"].includes(action))return false;
  validate(!user.readOnly);
  const admin=user.role==="Admin";
  const manager=admin||user.role==="Manager";
  const row=data.rows.find(r=>r.id===id && canRead(user,r));
  const branch=["clock","operation","membership","profile"].includes(action)?input.branch:row?.branch||input.branch;
  const member=data.people.find(p=>p.id===id);
  const log=(label,ref=id)=>data.activity.unshift({id:uid(),branch,actor:user.email,time:new Date().toISOString(),action:label,ref,demo:!!row?.demo});
  if(action==="membership"){
    validate(admin&&member&&["Manager","Agent","Accountant"].includes(member.role)&&!member.demo);
    validate(Array.isArray(input.additional));
    const ids=new Set([input.branch,...input.additional]);
    for(const key of ids)validate(data.branches.some(b=>b.id===key&&b.enabled!==false),"Choose active branches.",400);
    validate(!data.branches.some(b=>b.manager===id&&!ids.has(b.id))&&!data.people.some(p=>p.profile?.manager===id&&!ids.has(p.branch)),"Reassign the manager's team first.",409);
    validate(!data.rows.some(r=>r.assignee===id&&!ids.has(r.branch)&&["Lead","Task","Visit","Request","Property"].includes(r.kind)&&!["Done","Completed","Cancelled","Won","Lost","Resolved","Sold"].includes(r.state)),"Reassign open work or retain access to the previous branch.",409);
    if(member.branch!==input.branch&&member.profile)member.profile.manager="";
    member.branch=input.branch;
    ids.delete(input.branch);
    member.additional=[...ids];
    log("Updated branch access for "+member.name);return true;
  }
  if(action==="settings"){
    validate(admin);
    data.settings={phone:optional(input.phone),website:url(input.website),address:optional(input.address),target:number(input.target)};
    log("Updated company settings");return true;
  }
  if(action==="profile"||action==="permissions"){
    validate(member && !outsiders.includes(member.role) && (admin||(action==="profile"&&member===newStaff&&(member.role==="Agent"||user.role==="HR")&&allowed(user,"Create employee"))));
    if(action==="permissions"){
      validate(Object.hasOwn(controls,member.role));
      member.grants=Object.fromEntries(controls[member.role].map(k=>[k,input.grants?.[k]===true]));
    }else{
      const employeeId=field(input.employeeId,"employee ID",40);
      validate(!data.people.some(p=>p.id!==id&&p.profile?.employeeId===employeeId),"Employee ID already in use.",409);
      validate(!input.manager||data.people.some(p=>p.id===input.manager&&p.role==="Manager"&&p.id!==id&&p.enabled&&belongs(p,member.branch)));
      member.profile={employeeId,photo:url(input.photo),manager:input.manager||"",joined:input.joined?date(input.joined):"",
        phone:optional(input.phone),designation:optional(input.designation),department:optional(input.department),
        territory:optional(input.territory),target:number(input.target),commission:number(input.commission,0,100)};
    }
    log("Updated "+member.name+" "+action);return true;
  }
  validate(data.branches.some(b=>b.id===branch)&&(admin||belongs(user,branch)));
  validate(data.branches.some(b=>b.id===branch&&b.enabled!==false),"This branch is inactive.",403);
  if(action==="clock"){
    validate(!outsiders.includes(user.role));
    const due=today();
    const shift=data.rows.find(r=>r.kind==="Attendance"&&r.employee===user.id&&r.due===due);
    const time=new Date().toISOString();
    if(input.direction==="in"){
      validate(!shift,"Attendance already exists today.",409);
      data.rows.unshift({id:uid(),branch,kind:"Attendance",title:user.name,created:due,due,employee:user.id,state:"Present",checkIn:time});
    }else{
      validate(input.direction==="out"&&shift?.checkIn&&!shift.checkOut&&shift.branch===branch,"Check your clock-in branch.",409);
      shift.checkOut=time;
    }
    log("Clocked "+input.direction);return true;
  }
  if(action==="note"){
    validate(row?.kind==="Lead");
    (row.notes??=[]).unshift({time:new Date().toISOString(),author:user.name,text:field(input.text,"note",800)});
    log("Added communication note");return true;
  }
  if(action==="listing"||action==="removeProperty"){
    validate(row?.kind==="Property"&&manager);
    if(action==="removeProperty"){
      validate(allowed(user,"Delete property"));
      validate(!data.rows.some(r=>r.property===id),"Linked records exist.",409);
      data.rows.splice(data.rows.indexOf(row),1);log("Removed "+row.title);return true;
    }
    const cents=Math.round(number(input.price,0.01)*100);
    if(cents!==row.cents)(row.history??=[]).unshift({from:row.cents,to:cents,date:today()});
    Object.assign(row,{cents,photos:String(input.photos||"").split("\n").filter(Boolean).slice(0,8).map(url),
      video:url(input.video),tour:url(input.tour),floorPlan:url(input.floorPlan),nearby:optional(input.nearby,500),
      verified:input.verified==="on",lat:input.lat?number(input.lat,-90,90):null,lon:input.lon?number(input.lon,-180,180):null});
    log("Updated listing "+row.title);return true;
  }
  if(action==="rent"){
    validate(allowed(user,"Manage payments")&&row?.kind==="Agreements"&&row.state==="Active"&&row.cents);
    const due=date(input.due);
    validate(due>=row.start&&due<=row.due,"Outside the agreement dates.",400);
    validate(!data.rows.some(r=>r.agreement===id&&r.due.slice(0,7)===due.slice(0,7)),"Rent already generated for this month.",409);
    data.rows.unshift({id:uid(),branch,kind:"Invoice",title:"Rent · "+row.title+" · "+due.slice(0,7),agreement:id,client:row.client,owner:row.owner,cents:row.cents,due,created:today(),state:"Due",demo:row.demo});
    log("Generated rent invoice");return true;
  }
  const type=action==="transition"?row?.kind:kind;
  validate(Object.hasOwn(operations,type)&&menusFor(user,[]).includes(type));
  if(type==="Attendance")validate(manager||user.role==="HR");
  if(type==="Commissions")validate(allowed(user,"Manage payments"));
  if(action==="transition"){
    validate(row && operations[type].includes(input.state));
    if(type==="Bookings")validate(allowed(user,"Approve bookings"));
    if(type==="Leave"){
      validate((manager||user.role==="HR")&&row.assignee!==user.id&&row.state==="Pending"&&input.state!=="Pending");
    }
    if(type==="Support")validate(manager);
    if(type==="Bookings"&&input.state==="Approved")validate(!data.rows.some(r=>r.id!==id&&r.property===row.property&&r.kind===type&&r.state==="Approved"),"Property already booked.",409);
    row.state=input.state;log(type+" → "+row.state);return true;
  }
  const record={id:uid(),branch,kind,title:field(input.title,"title"),state:operations[kind][0],created:today(),assignee:user.id,
    details:optional(input.details,500),due:date(input.due)};
  function person(key,roles){
    const p=data.people.find(p=>p.id===input[key]&&belongs(p,branch)&&roles.includes(p.role)&&p.enabled);
    validate(p,"Select an active branch member.",400);record[key]=p.id;
  }
  if(["Bookings","Agreements","Maintenance"].includes(kind)){
    const property=data.rows.find(r=>r.id===input.property&&r.kind==="Property"&&r.branch===branch);
    validate(property,"Select a property.",400);
    record.property=property.id;record.demo=!!property.demo;
    if(kind==="Bookings")validate(property.state==="Available","Property unavailable.",409);
  }
  if(kind==="Agreements"){
    person("client",["Tenant"]);person("owner",["Owner"]);
    record.start=date(input.start);validate(record.start<=record.due,"Check agreement dates.",400);
    record.deposit=Math.round(number(input.deposit)*100);
  }
  if(kind==="Attendance"||kind==="Commissions")person("employee",["Manager","Agent","Accountant"]);
  if(kind==="Attendance")validate(!data.rows.some(r=>r.kind===kind&&r.employee===record.employee&&r.due===record.due),"Attendance already recorded.",409);
  if(kind==="Leave"){
    record.start=date(input.start);
    record.requesterRole=user.role;
    record.requester=user.name;
    validate(record.start<=record.due,"Check leave dates.",400);
    validate(!data.rows.some(r=>r.kind==="Leave"&&r.assignee===user.id&&r.state!=="Rejected"&&r.start<=record.due&&r.due>=record.start),"Dates overlap an existing request.",409);
  }
  if(kind==="Documents")record.url=url(input.url);
  if(["Commissions","Agreements","Bookings"].includes(kind))record.cents=Math.round(number(input.amount,0.01)*100);
  data.rows.unshift(record);log("Created "+kind,record.id);return true;
}
