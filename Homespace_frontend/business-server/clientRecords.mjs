import {field,today,validate} from "./companyRules.mjs";
import {belongs} from "./companyPolicy.mjs";

export function clientRecords(data,user){
  if(!["Customer","Owner","Tenant"].includes(user.role))return [];
  const rows=data.rows.filter(r=>r.branch===user.branch);
  const owner=user.role==="Owner";
  const leases=rows.filter(r=>r.kind==="Agreements"&&(owner?r.owner:r.client)===user.id);
  const properties=new Map(rows.filter(r=>r.kind==="Property").map(r=>[r.id,r]));
  return rows.flatMap(r=>{
    let page;
    if(user.role==="Customer"&&r.client===user.id)
      page=({Enquiries:"My enquiries",Bookings:"My bookings"})[r.kind];
    if(user.role==="Tenant"&&r.client===user.id&&r.kind==="Maintenance")page="My maintenance";
    if(user.role!=="Customer"&&leases.includes(r))page="My agreements";
    if(owner&&r.kind==="Property"&&(r.owner===user.id||leases.some(l=>l.property===r.id&&l.state==="Active")))page="My properties";
    if(owner&&r.kind==="Invoice"&&r.owner===user.id&&leases.some(l=>l.id===r.agreement))page="Rental income";
    if(!page)return [];
    const property=properties.get(r.property);
    return [{page,settlement:page==="Rental income"?r.settlement:undefined,id:r.id,title:r.kind==="Enquiries"?r.details:r.kind==="Bookings"?property?.title||"Booking":r.title,
      repair:r.kind==="Maintenance"&&r.repair?{due:r.repair.due,note:r.repair.note}:undefined,location:r.kind==="Property"?r.location:r.kind==="Bookings"?null:property?.title,
      state:r.state,start:r.start,due:r.due,cents:r.cents,paid:r.paidCents,returned:r.returnedCents,
      demo:!!(r.demo||property?.demo)}];
  });
}

export function submitClient(data,user,input,uid){
  const repair=input.action==="tenantMaintenance";
  const branch=user.branch;
  validate(!user.readOnly&&user.role===(repair?"Tenant":"Customer")&&branch===input.branch&&
    data.branches.some(b=>b.id===branch&&b.enabled!==false));
  const agent=data.people.find(p=>p.enabled&&p.role==="Agent"&&belongs(p,branch));
  const row={id:uid(),branch,client:user.id,kind:repair?"Maintenance":"Enquiries",
    state:repair?"Open":"New",created:today(),due:today(),details:field(typeof input.details==="string"?input.details.replace(/[\r\n]+/g," "):null,"description",500),
    title:repair?field(input.title,"issue",100):user.name,demo:!!user.demo};
  if(repair){
    const lease=data.rows.find(r=>r.kind==="Agreements"&&r.branch===branch&&r.id===input.agreement&&r.client===user.id&&r.state==="Active");
    validate(lease,"Select your active agreement.",400);
    Object.assign(row,{agreement:lease.id,property:lease.property,demo:!!(lease.demo||row.demo)});
  }else Object.assign(row,{source:"Portal",contact:user.email,assignee:agent?.id});
  validate(!data.rows.some(r=>r.branch===branch&&r.client===user.id&&r.kind===row.kind&&r.state===row.state&&
    r.details===row.details&&r.agreement===row.agreement&&r.title===row.title),"Already submitted.",409);
  data.rows.unshift(row);
  data.activity.unshift({id:uid(),branch,actor:user.email,time:new Date().toISOString(),action:"Submitted "+row.kind});
  return true;
}
