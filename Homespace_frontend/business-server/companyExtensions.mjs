import {contactKey} from "./companyRules.mjs";
import {fieldModes,gps} from "./operations.mjs";
import {submitClient} from "./clientRecords.mjs";
import {work} from "./workflows.mjs";
import {waitingForManager,leaveDefaults,leaveDays,workModes,belongs,allowed,controls,operations,menusFor} from "./companyPolicy.mjs";
import {validate,field,today,canRead,outsiders,linkSalesLead,openLead} from "./companyRules.mjs";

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
function earlyExit(shift,office){
  const end=Date.parse(shift.due+"T"+office.closes+":00+05:30")+(office.closes<office.opens?86400000:0);
  return Date.parse(shift.checkOut)<end;
}
function attach(data,record,pdf){
  if(!pdf)return;
  validate(typeof pdf==="string"&&pdf.length<=2800000&&/^JVBERi0[A-Za-z0-9+/]*={0,2}$/.test(pdf)&&Buffer.from(pdf,"base64").subarray(-1024).includes("%%EOF"),"Select a valid PDF up to 2 MB.",400);
  const files=data.attachments??={};
  validate(Object.values(files).reduce((n,f)=>n+f.length,pdf.length)<=12000000,"Company file limit reached. Use a restricted link.",409);
  files[record.id]=pdf;
  record.attached=true;
}
function portrait(value){
  if(!value?.startsWith?.("data:"))return url(value);
  validate(value.length<=40000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value),"Use a small JPEG portrait.",400);
  return value;
}
export function extension(data,user,input,uid,newStaff=null){
  if(["clientEnquiry","tenantMaintenance"].includes(input.action))return submitClient(data,user,input,uid);
  if(input.action==="reminderPreferences"){
    validate(outsiders.includes(user.role)&&!user.readOnly);
    const phone=input.whatsapp||"";
    validate(!phone||/^\+[1-9]\d{7,14}$/.test(phone),"Use an international number starting with +.",400);
    user.reminders={email:input.email===true,whatsapp:phone,updated:today()};
    data.activity.unshift({id:uid(),branch:user.branch,actor:user.email,time:new Date().toISOString(),action:"Changed reminder consent"});
    return true;
  }
  if(work(data,user,input,uid,date))return true;
  const {action,id,kind}=input;
  if(!["holiday","staffDocument","correction","reviewCorrection","job","leavePolicy","clock","membership","profile","permissions","settings","operation","transition","rent","note","listing","removeProperty"].includes(action))return false;
  validate(!user.readOnly);
  const admin=user.role==="Admin";
  if(admin&&(action==="clock"||action==="correction"||(action==="operation"&&kind==="Leave")))
    validate(false,"Personal attendance and leave are for employees only.",403);
  const manager=admin||user.role==="Manager";
  const row=data.rows.find(r=>r.id===id && canRead(user,r));
  const branch=["clock","operation","membership","profile"].includes(action)?input.branch:row?.branch||input.branch;
  const member=data.people.find(p=>p.id===id);
  const log=(label,ref=id)=>data.activity.unshift({id:uid(),branch,actor:user.email,time:new Date().toISOString(),action:label,ref,demo:!!row?.demo});
  if(action==="holiday"){
    const office=data.branches.find(b=>b.id===input.branch&&b.enabled!==false);
    validate(office&&(admin||(user.role==="HR"&&belongs(user,office.id)&&allowed(user,"Record attendance"))));
    const day=date(input.day);
    const holidays=office.holidays??=[];
    const index=holidays.findIndex(h=>h.day===day);
    if(input.remove===true){
      validate(index>=0,"Holiday not found.",404);
      holidays.splice(index,1);
      log("Removed branch holiday "+day,office.id);
    }else{
      validate(index<0,"This date is already a holiday.",409);
      holidays.push({day,title:field(input.title,"holiday name",80)});
      holidays.sort((a,b)=>a.day.localeCompare(b.day));
      log("Added branch holiday "+day,office.id);
    }
    return true;
  }
  if(action==="staffDocument"){
    validate(member&&!member.demo&&!outsiders.includes(member.role)&&member.role!=="Admin"&&
      (admin||(user.role==="HR"&&member.id!==user.id&&belongs(user,branch)))&&belongs(member,branch)&&
      data.branches.some(b=>b.id===branch&&b.enabled!==false));
    const documents=data.staffDocuments??=[];
    if(input.remove){
      const index=documents.findIndex(d=>d.id===input.remove&&d.employee===id&&d.branch===branch);
      validate(index>=0,"Document not found.",404);
      if(data.attachments)delete data.attachments[documents[index].id];
      documents.splice(index,1);
      log("Removed employee document link");
    }else{
      const link=url(input.url);
      validate(input.pdf&&!link||link&&!input.pdf&&!new URL(link).username&&!new URL(link).password,"Use a private HTTPS document link.",400);
      validate(!link||!documents.some(d=>d.employee===id&&d.branch===branch&&d.url===link),"Document already linked.",409);
      documents.push({id:uid(),employee:id,branch,title:field(input.title,"document name",80),url:link,expires:input.expires?date(input.expires):""});
      attach(data,documents.at(-1),input.pdf);
      log("Linked employee document");
    }
    return true;
  }
  if(action==="job"){
    validate(admin);
    const department=field(input.department,"department",70), designation=field(input.designation,"designation",80);
    data.jobs??=[];
    validate(!data.jobs.some(j=>j.department.toLowerCase()===department.toLowerCase()&&j.designation.toLowerCase()===designation.toLowerCase()),"Designation already exists.",409);
    data.jobs.push({department,designation});
    log("Added "+department+" · "+designation);return true;
  }
  if(action==="leavePolicy"){
    validate(admin);
    data.leavePolicy=Object.fromEntries(Object.keys(leaveDefaults).map(k=>[k,number(input[k],0,366)]));
    log("Updated annual leave policy");return true;
  }
  if(action==="membership"){
    validate(admin&&member&&["Manager","Agent","Accountant","Team Leader","Telecaller"].includes(member.role)&&!member.demo);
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
      member.profile={employeeId,photo:portrait(input.photo),manager:input.manager||"",joined:input.joined?date(input.joined):"",
        phone:optional(input.phone),designation:optional(input.designation),department:optional(input.department),
        territory:optional(input.territory),target:number(input.target),commission:number(input.commission,0,100)};
    }
    log("Updated "+member.name+" "+action);return true;
  }
  validate(data.branches.some(b=>b.id===branch)&&(admin||belongs(user,branch)));
  validate(data.branches.some(b=>b.id===branch&&b.enabled!==false),"This branch is inactive.",403);
  if(action==="correction"){
    validate(!outsiders.includes(user.role));
    const due=date(input.due);
    validate(due<=today()&&[input.start,input.end].every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t))&&input.start!==input.end,"Check shift date and times.",400);
    const checkIn=new Date(due+"T"+input.start+":00+05:30").toISOString();
    const checkOut=new Date(Date.parse(due+"T"+input.end+":00+05:30")+(input.end<input.start?86400000:0)).toISOString();
    validate(Date.parse(checkOut)<=Date.now(),"The shift must have ended.",400);
    const existing=data.rows.find(r=>r.kind==="Attendance"&&r.employee===user.id&&r.due===due);
    validate(!existing||existing.branch===branch&&existing.correction?.state!=="Pending","Check the branch or pending request.",409);
    const entry=existing||{id:uid(),kind:"Attendance",branch,created:today(),due,employee:user.id,title:user.name,state:"Unrecorded"};
    entry.correction={checkIn,checkOut,reason:field(input.reason,"reason",300),state:"Pending"};
    if(!existing)data.rows.unshift(entry);
    log("Requested attendance correction",entry.id);return true;
  }
  if(action==="reviewCorrection"){
    validate(row?.kind==="Attendance"&&row.correction?.state==="Pending"&&row.employee!==user.id&&allowed(user,"Record attendance"));
    validate(["Approved","Rejected"].includes(input.state));
    const request=row.correction;
    if(input.state==="Approved"){
      validate(!data.rows.some(r=>r.kind==="Leave"&&r.state==="Approved"&&r.assignee===row.employee&&r.start<=row.due&&r.due>=row.due&&r.leaveType!=="Half day"),"Already on leave.",409);
      request.previous={checkIn:row.checkIn,checkOut:row.checkOut,state:row.state};
      row.checkIn=request.checkIn;row.checkOut=request.checkOut;row.state="Present";
      delete row.breakStart;
      const office=data.roster?.find(s=>s.employee===row.employee&&s.due===row.due&&s.branch===branch)||data.branches.find(b=>b.id===branch);
      const local=t=>new Date(Date.parse(t)+19800000).toISOString().slice(11,16);
      row.late=!!office.opens&&local(row.checkIn)>office.opens;
      row.early=!!office.closes&&earlyExit(row,office);
    }
    request.state=input.state;request.by=user.name;
    log(input.state+" attendance correction");return true;
  }
  if(action==="clock"){
    validate(!outsiders.includes(user.role));
    const active=data.rows.find(r=>r.kind==="Attendance"&&r.employee===user.id&&r.checkIn&&!r.checkOut);
    const due=active?.due||today();
    const shift=data.rows.find(r=>r.kind==="Attendance"&&r.employee===user.id&&r.due===due);
    const time=new Date().toISOString();
    const roster=data.roster?.find(s=>s.employee===user.id&&s.due===due);
    validate(!roster||roster.branch===branch,"Check in at your scheduled branch.",409);
    const office={...data.branches.find(b=>b.id===branch),...roster};
    const local=new Date(Date.now()+19800000).toISOString().slice(11,16);
    if(input.direction==="in"){
      validate(!data.rows.some(r=>r.kind==="Leave"&&r.state==="Approved"&&r.assignee===user.id&&r.leaveType!=="Half day"&&r.start<=due&&r.due>=due),"You are on approved leave.",409);
      const mode=input.mode||"Office";
      validate(workModes.includes(mode),"Choose a work mode.",400);
      if(mode==="Office"&&office.radius){
        const lat=number(input.latitude,-90,90),lon=number(input.longitude,-180,180);
        validate(Number.isFinite(input.latitude)&&Number.isFinite(input.longitude),"Share your location to check in.",400);
        const rad=Math.PI/180;
        const a=Math.sin((lat-office.latitude)*rad/2)**2+Math.cos(lat*rad)*Math.cos(office.latitude*rad)*Math.sin((lon-office.longitude)*rad/2)**2;
        validate(12742000*Math.asin(Math.sqrt(a))<=+office.radius,"Outside the office radius.",403);
      }
      const visit=mode==="Site visit"?data.rows.find(r=>r.kind==="Visit"&&r.id===input.visit&&r.branch===branch&&r.due===due&&canRead(user,r)&&!["Cancelled","Completed"].includes(r.state)):null;
      validate(mode!=="Site visit"||visit,"Select a scheduled visit for today.",400);
      validate(!shift,"Attendance already exists today.",409);
      data.rows.unshift({id:uid(),branch,kind:"Attendance",title:user.name,created:due,due,employee:user.id,state:"Present",checkIn:time,mode,fieldLocation:fieldModes.includes(mode)?gps(input):undefined,visit:visit?.id,late:!!office.opens&&local>office.opens});
    }else{
      validate(shift?.checkIn&&!shift.checkOut&&shift.branch===branch,"Check your clock-in branch.",409);
      if(input.direction==="break"&&!shift.breakStart)shift.breakStart=time;
      else if(input.direction==="resume"&&shift.breakStart){
        shift.breakMs=(shift.breakMs||0)+Date.now()-Date.parse(shift.breakStart);
        delete shift.breakStart;
      }else{
        validate(input.direction==="out"&&!shift.breakStart,"Resume your shift before checking out.",409);
        shift.checkOut=time;
        shift.early=!!office.closes&&earlyExit(shift,office);
      }
    }
    log("Clocked "+input.direction);return true;
  }
  if(action==="note"){
    validate(row?.kind==="Lead");
    (row.notes??=[]).unshift({time:new Date().toISOString(),author:user.name,text:field(input.text,"note",800)});
    if(input.followUp){
      const due=date(input.followUp);
      validate(due>=today()&&openLead(row),"Use a current or future date for an open lead.",400);
      row.due=due;
      const task=data.rows.find(r=>r.kind==="Task"&&r.lead===row.id&&r.state==="Open");
      if(task)task.due=due;
      else data.rows.unshift({id:uid(),kind:"Task",lead:row.id,branch,title:"Follow up · "+row.title,assignee:row.assignee,due,state:"Open",created:today(),demo:!!row.demo});
    }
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
    if(admin&&(input.verified==="on")!==!!row.verified){
      row.reviewedBy=user.name;
      row.reviewedOn=today();
    }
    if(cents!==row.cents)(row.history??=[]).unshift({from:row.cents,to:cents,date:today()});
    Object.assign(row,{cents,photos:String(input.photos||"").split("\n").filter(Boolean).slice(0,8).map(url),
      video:url(input.video),tour:url(input.tour),floorPlan:url(input.floorPlan),nearby:optional(input.nearby,500),
      verified:admin?input.verified==="on":!!row.verified,lat:input.lat?number(input.lat,-90,90):null,lon:input.lon?number(input.lon,-180,180):null});
    log("Updated listing "+row.title);return true;
  }
  if(action==="rent"){
    validate(allowed(user,"Manage payments")&&row?.kind==="Agreements"&&row.state==="Active"&&row.cents);
    const due=date(input.due);
    validate(due>=row.start&&due<=row.due,"Outside the agreement dates.",400);
    validate(!data.rows.some(r=>r.kind==="Invoice"&&r.agreement===id&&r.due.slice(0,7)===due.slice(0,7)),"Rent already generated for this month.",409);
    data.rows.unshift({id:uid(),branch,kind:"Invoice",title:"Rent · "+row.title+" · "+due.slice(0,7),agreement:id,client:row.client,owner:row.owner,cents:row.cents,due,created:today(),state:"Due",demo:row.demo});
    log("Generated rent invoice");return true;
  }
  const type=action==="transition"?row?.kind:kind;
  validate(Object.hasOwn(operations,type)&&menusFor(user,[]).includes(type));
  if(type==="Bookings")validate(user.role!=="Accountant");
  if(type==="Attendance")validate(action==="operation"&&allowed(user,"Record attendance"));
  if(type==="Commissions")validate(allowed(user,"Manage payments"));
  if(action==="transition"){
    validate(row && operations[type].includes(input.state));
    if(type==="Commissions"){
      validate(row.state==="Due"&&input.state==="Paid"&&row.approvedBy,"Obtain commission approval before payment.",409);
      row.paidOn=today();
    }
    if(type==="Enquiries")validate(!row.convertedTo,"Already converted to a lead.",409);
    if(type==="Agreements")validate(!row.movedIn,"Use the move-out form to end an occupied lease.",409);
    if(type==="Bookings"){
      validate(row.state!=="Cancelled"&&(row.state!=="Approved"||input.state==="Cancelled"),"Only cancellation is available after approval.",409);
      if(input.state==="Cancelled"){
        row.wasApproved=row.state==="Approved";
        row.cancelReason=field(input.reason,"cancellation reason",300);
      }
      validate(allowed(user,"Approve bookings"));
      if(input.state==="Approved"){
        if(!row.property&&input.property)row.property=input.property;
        const listing=data.rows.find(r=>r.id===row.property&&r.branch===row.branch&&r.kind==="Property");
        validate(listing?.state==="Available","Link an available property before approval.",409);
      }
    }
    if(type==="Leave"){
      validate(allowed(user,"Review leave")&&row.assignee!==user.id&&["Pending","HR review"].includes(row.state)&&["Approved","Rejected"].includes(input.state));
      const employee=data.people.find(p=>p.id===row.assignee);
      const supervisor=employee?.profile?.manager;
      if(user.role==="Manager")validate(row.state==="Pending"&&(!supervisor||supervisor===user.id));
      const hr=data.people.some(p=>p.role==="HR"&&p.enabled&&p.id!==row.assignee&&belongs(p,branch)&&allowed(p,"Review leave"));
      const supervisorActive=waitingForManager(data.people,row);
      validate(user.role!=="HR"||!supervisorActive||row.state==="HR review"||input.state==="Rejected","Waiting for the reporting manager.",409);
      const next=user.role==="Manager"&&hr&&input.state==="Approved"?"HR review":input.state;
      if(next==="Approved"){
        const policy=data.leavePolicy||leaveDefaults;
        if(Object.hasOwn(policy,row.leaveType)){
          const used=data.rows.filter(r=>r.kind==="Leave"&&r.assignee===row.assignee&&r.state==="Approved"&&r.start.slice(0,4)===row.start.slice(0,4)&&r.leaveType===row.leaveType).reduce((n,r)=>n+leaveDays(r),0);
          validate(used+leaveDays(row)<=policy[row.leaveType],"Insufficient leave balance.",409);
        }
        validate(row.leaveType==="Half day"||!data.rows.some(r=>r.kind==="Attendance"&&r.employee===row.assignee&&r.due>=row.start&&r.due<=row.due&&r.state==="Present"),"Attendance conflicts with leave.",409);
      }
      (row.reviews??=[]).push({by:user.name,state:next,comment:optional(input.comment,300),at:today()});
      row.state=next;log("Leave → "+next);return true;
    }
    if(type==="Support")validate(manager);
    if(type==="Bookings"&&input.state==="Approved")validate(!data.rows.some(r=>r.id!==id&&r.property===row.property&&r.kind===type&&r.state==="Approved"),"Property already booked.",409);
    if(type==="Bookings"&&input.state==="Approved"&&row.crmLead){
      const lead=data.rows.find(r=>r.id===row.crmLead&&r.branch===branch&&openLead(r)&&canRead(user,r));
      if(lead&&(!row.demo||lead.demo)&&!["Agreement","Booking"].includes(lead.state)){
        row.priorStage=lead.state;
        lead.state="Booking";
        log("Lead → Booking",lead.id);
      }
    }
    if(type==="Bookings"&&input.state==="Cancelled"&&row.wasApproved&&row.crmLead){
      const lead=data.rows.find(r=>r.id===row.crmLead&&r.kind==="Lead"&&r.branch===branch&&canRead(user,r));
      if(lead?.state==="Booking"&&!data.rows.some(r=>r.id!==row.id&&r.kind==="Bookings"&&r.crmLead===lead.id&&r.state==="Approved")){
        lead.state=row.priorStage||"Negotiation";
        log("Restored lead after cancellation",lead.id);
      }
    }
    row.state=input.state;log(type+" → "+row.state);return true;
  }
  const record={id:uid(),branch,kind,title:field(input.title,"title"),state:operations[kind][0],created:today(),assignee:user.id,
    details:optional(input.details,500),due:date(input.due)};
  function person(key,roles,value=input[key]){
    const p=data.people.find(p=>p.id===value&&belongs(p,branch)&&roles.includes(p.role)&&p.enabled);
    validate(p,"Select an active branch member.",400);record[key]=p.id;
  }
  if(kind==="Enquiries"){
    record.contact=field(input.contact,"phone or email");
    validate(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.contact)||/^\+?\d{7,15}$/.test(record.contact.replace(/[ ()-]/g,"")),"Enter a valid phone number or email.",400);
    const normalize=contactKey;
    validate(!data.rows.some(r=>r.branch===branch&&r.kind==="Enquiries"&&r.state!=="Closed"&&normalize(r.contact)===normalize(record.contact)),"An open enquiry already exists for this contact.",409);
    if(input.source)record.source=field(input.source,"source");
    if(input.property){
      validate(data.rows.some(r=>r.id===input.property&&r.kind==="Property"&&r.branch===branch),"Select a branch property.",400);
      record.property=input.property;
    }
  }
  if(["Bookings","Agreements","Maintenance"].includes(kind)||(kind==="Documents"&&input.property)){
    const property=data.rows.find(r=>r.id===input.property&&r.kind==="Property"&&r.branch===branch);
    validate(property,"Select a property.",400);
    record.property=property.id;record.demo=!!property.demo;
    if(kind==="Bookings")validate(property.state==="Available"&&!data.rows.some(r=>r.kind==="Bookings"&&r.property===property.id&&r.state==="Approved"),"Property unavailable or already booked.",409);
  }
  if(kind==="Agreements"){
    person("client",["Tenant"]);person("owner",["Owner"]);
    record.start=date(input.start);validate(record.start<=record.due,"Check agreement dates.",400);
    record.deposit=Math.round(number(input.deposit)*100);
  }
  if(kind==="Attendance")person("employee",["Manager","Agent","Accountant","HR","Team Leader","Telecaller"]);
  if(kind==="Commissions")person("employee",["Manager","Agent","Accountant","Telecaller","Team Leader"]);
  if(kind==="Attendance"){
    validate(record.due<=today()&&(!input.state||["Present","Absent"].includes(input.state)),"Use today or a previous day.",400);
    record.state=input.state||"Present";
    validate(!data.rows.some(r=>r.kind==="Leave"&&r.assignee===record.employee&&r.state==="Approved"&&r.start<=record.due&&r.due>=record.due&&r.leaveType!=="Half day"),"Already on leave.",409);
  }
  if(kind==="Attendance")validate(!data.rows.some(r=>r.kind===kind&&r.employee===record.employee&&r.due===record.due),"Attendance already recorded.",409);
  if(kind==="Leave"){
    record.start=date(input.start);
    record.leaveType=input.leaveType||"Unpaid";
    validate([...Object.keys(leaveDefaults),"Half day","Unpaid"].includes(record.leaveType)&&record.start.slice(0,4)===record.due.slice(0,4)&&(record.leaveType!=="Half day"||record.start===record.due),"Check leave type and use dates in one calendar year.",400);
    record.supervisor=user.profile?.manager||"";
    record.requesterRole=user.role;
    record.requester=user.name;
    validate(record.start<=record.due,"Check leave dates.",400);
    validate(!data.rows.some(r=>r.kind==="Leave"&&r.assignee===user.id&&r.state!=="Rejected"&&r.start<=record.due&&r.due>=record.start),"Dates overlap an existing request.",409);
  }
  if(kind==="Bookings"){
    linkSalesLead(data.rows,user,record,input.crmLead);
    const linked=record.crmLead&&data.rows.find(r=>r.id===record.crmLead)?.client;
    validate(!linked||!input.client||linked===input.client,"Customer does not match lead.",400);
    if(linked||input.client)person("client",["Customer"],linked||input.client);
  }
  if(kind==="Documents"){
    record.url=url(input.url);
    validate(!!record.url!==!!input.pdf,"Provide one link or PDF.",400);
    attach(data,record,input.pdf);
    if(input.unit){
      const unit=data.rows.find(u=>u.kind==="Unit"&&u.id===input.unit&&u.branch===branch);
      validate(unit,"Choose a flat in this branch.",400);
      const property=unit.property||data.rows.find(p=>p.id===unit.project)?.property;
      validate(!record.property||property===record.property,"Flat and property do not match.",400);
      record.unit=unit.id;
      record.demo=!!unit.demo;
    }
  }
  if(["Commissions","Agreements","Bookings"].includes(kind))record.cents=Math.round(number(input.amount,0.01)*100);
  data.rows.unshift(record);log("Created "+kind,record.id);return true;
}
