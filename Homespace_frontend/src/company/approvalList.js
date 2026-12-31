import {allowed} from "../../business-server/companyPolicy.mjs";
export function approvalList(data,branch,rows,people){
  const {user}=data;
  const list=[];
  const add=(r,title,page)=>list.push({id:r.id,title,name:r.name||r.title,page});
  if(["HR","Admin"].includes(user.role)){
    for(const p of people)if(p.onboarding==="Awaiting approval"&&!(user.role==="HR"&&["HR","Admin"].includes(p.role)))add(p,"Employees","People");
  }
  if(user.role==="Admin")for(const s of data.slips||[])if(s.branch===branch&&s.pending)add(s,"Payroll","Attendance");
  for(const r of rows){
    if(r.branch!==branch)continue;
    if(r.kind==="Leave"&&allowed(user,"Review leave")&&user.id!==r.assignee&&
      (user.role==="Manager"?r.state==="Pending"&&(!r.supervisor||r.supervisor===user.id):
        ["Pending","HR review"].includes(r.state)&&!(user.role==="HR"&&r.waitingForManager)))add(r,"Leave","Leave");
    if(r.kind==="Attendance"&&r.correction?.state==="Pending"&&user.id!==r.employee&&allowed(user,"Record attendance"))add(r,"Attendance","Attendance");
    if(r.kind==="Bookings"&&r.state==="Pending"&&allowed(user,"Approve bookings"))add(r,"Bookings","Bookings");
    if(r.kind==="Assignment requests"&&r.state==="Pending"&&["Manager","Admin"].includes(user.role))add(r,"Assignment requests","Assignment requests");
  }
  return list;
}
