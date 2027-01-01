export const portalPages={
  Customer:["My enquiries","My bookings"],Owner:["My properties","My agreements","Rental income"],
  Tenant:["My agreements","My maintenance"]
};
export function belongs(person,id){
  return person.branch===id || (["Manager","Agent","Team Leader","Telecaller","Accountant"].includes(person.role)&&person.additional?.includes(id)===true);
}
export const controls={
  HR:["Create employee","Review leave","Record attendance","Prepare payroll"],
  Accountant:["Export data"],
  Manager:["Create building","Change unit price","Review leave","Record attendance","Approve bookings","Create employee","Delete property","Financial reports","Manage payments","Export data"],
  Agent:["Add property","Export data"]
};
const defaults={
  HR:["Create employee","Review leave","Record attendance"],
  Manager:["Review leave","Record attendance","Add property","Assign property","Approve bookings","Export data"],
  Accountant:["Financial reports","Manage payments","Export data"]
};
export function allowed(user,key){
  if(user.role==="Admin")return true;
  if(user.readOnly && !["Financial reports"].includes(key))return false;
  if(controls[user.role]?.includes(key) && typeof user.grants?.[key]==="boolean")return user.grants[key];
  return defaults[user.role]?.includes(key) || false;
}
export const financial=["Invoice","Payment","Expense","Commissions","Rent collection"];
export const groups={
  Dashboard:["Overview","Analytics","Notifications"],
  Organization:["Hierarchy","Recruitment","Letters","Appraisals","Payroll","Exits","Branches","People","Roles & permissions","Attendance","Leave"],
  Properties:["Inspections","Possession","Property","Assigned properties","Manage assignments","Assignment requests","Assignment history","Project","Unit","Floor view","Property map","Documents"],
  "Sales & CRM":["Calling campaigns","Leaderboard","Escalations","Daily reports","Calling desk","Teams & targets","Call history","Sales performance","Lead","Sales pipeline","Enquiries","Follow-ups","Visit","Bookings"],
  Clients:[...new Set(Object.values(portalPages).flat()),"Customers","Owners","Tenants","Agreements","Maintenance"],
  Productivity:["Field work","Team room","Service desk","Task","Request","Calendar","Reminders"],
  Finance:["Financial overview","Invoice","Expense","Payment","Accounts","Transactions","Commissions","Rent collection"],
  Marketing:["Campaigns","WhatsApp","Email marketing"],
  Administration:["Approvals","Security","Reports","Activity","Company settings","Support"]
};
export const operations={
  Leave:["Pending","HR review","Approved","Rejected"],
  Attendance:["Present","Absent","On leave"],
  Documents:["Pending","Verified"], Enquiries:["New","Contacted","Closed"],
  Bookings:["Pending","Approved","Rejected","Cancelled"], Agreements:["Active","Ended"],
  Maintenance:["Open","Resolved"], Reminders:["Open","Done"], Commissions:["Due","Paid"],
  Campaigns:["Draft","Active","Completed"],Support:["Open","Resolved"]
};
export function menusFor(user,base){
  const set=new Set([...base,"Overview","Notifications","Calendar","Support"]);
  set.add("Security");
  if(["Admin","Manager"].includes(user.role))for(const menu of ["Inspections","Possession","Service desk"])set.add(menu);
  if(["Customer","Owner","Tenant"].includes(user.role))set.add("Service desk");
  else {set.add("Field work");set.add("Team room");}
  if(allowed(user,"Financial reports"))set.add("Financial overview");
  if(["Admin","Manager","HR"].includes(user.role))set.add("Hierarchy");
  if(user.role==="Admin"||user.role==="HR"&&allowed(user,"Create employee")){set.add("Recruitment");set.add("Letters");}
  if(["Admin","Manager","HR","Accountant","Team Leader","Telecaller","Agent"].includes(user.role)){
    set.add("Payroll");set.add("Appraisals");set.add("Exits");
  }
  if(["Admin","Manager","Team Leader","Telecaller","Agent"].includes(user.role)){
    for(const key of ["Calling campaigns","Leaderboard","Escalations","Daily reports","Calling desk","Call history","Sales performance"])set.add(key);
    if(["Admin","Manager","Team Leader"].includes(user.role))set.add("Teams & targets");
    if(["Team Leader","Telecaller"].includes(user.role)){set.add("Attendance");set.add("Leave");set.add("Task");}
  }
  for(const name of portalPages[user.role]||[])set.add(name);
  if(["Admin","Manager","HR"].includes(user.role))set.add("Approvals");
  if(user.role==="HR")for(const name of ["People","Leave","Attendance"])set.add(name);
  if(["Admin","Manager","Agent","Accountant"].includes(user.role)){
    for(const name of ["Analytics","Reports","Reminders","Leave","Attendance"])set.add(name);
    if(user.role!=="Accountant")for(const name of ["Sales pipeline","Enquiries","Follow-ups","Bookings","Property map","WhatsApp","Email marketing"])set.add(name);
    if(["Admin","Manager"].includes(user.role))for(const name of ["Branches","People","Attendance","Documents","Customers","Owners","Tenants","Agreements","Maintenance","Campaigns"])set.add(name);
    if(user.role==="Admin")for(const name of ["Roles & permissions","Company settings"])set.add(name);
    if(allowed(user,"Financial reports")||allowed(user,"Manage payments"))for(const name of financial)set.add(name);
    if(allowed(user,"Financial reports"))set.add("Accounts");
    if(user.role==="Accountant"&&allowed(user,"Manage payments"))set.add("Bookings");
  }
  if(set.has("Accounts"))set.add("Transactions");
  if(["Admin","Manager","Agent"].includes(user.role)){
    set.add("Assigned properties");set.add("Assignment requests");set.add("Floor view");
    if(user.role!=="Agent"){set.add("Manage assignments");set.add("Assignment history");}
  }
  return [...set];
}


export const workModes = ["Office","Site visit","Client meeting","Field marketing","Work from home"];
export const leaveDefaults = {Casual:12,Sick:10,Earned:15,"Compensatory off":0};
export function leaveDays(r){
  return r.leaveType==="Half day" ? 0.5 : 1+(Date.parse(r.due)-Date.parse(r.start))/86400000;
}
export function hoursWorked(r, now=Date.now()){
  if(!r.checkIn)return "—";
  const end=Date.parse(r.checkOut||r.breakStart)||now;
  const mins=Math.max(0,Math.floor((end-Date.parse(r.checkIn)-(r.breakMs||0))/60000));
  return Math.floor(mins/60)+"h "+mins%60+"m";
}

export function waitingForManager(people,request){
  if(request.kind!=="Leave"||request.state!=="Pending")return false;
  const supervisor=people.find(p=>p.id===request.assignee)?.profile?.manager;
  return !!supervisor&&people.some(p=>p.id===supervisor&&p.role==="Manager"&&p.enabled&&
    belongs(p,request.branch)&&allowed(p,"Review leave"));
}
