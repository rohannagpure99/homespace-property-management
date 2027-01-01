import {allowed,belongs} from "./companyPolicy.mjs";
import {emailOf,field,outsiders,today,validate} from "./companyRules.mjs";

const internal=p=>p&&!outsiders.includes(p.role)&&p.role!=="Admin"&&!p.demo;
const recruiter=u=>u.role==="Admin"||u.role==="HR"&&allowed(u,"Create employee");
export function hrView(data,user){
  if(outsiders.includes(user.role))return [];
  return (data.hr||[]).filter(r=>user.role==="Admin"||belongs(user,r.branch)&&(
    r.kind==="candidate"?recruiter(user):
    r.employee===user.id||user.role==="HR"||
    r.kind==="review"&&user.role==="Manager"&&data.people.some(p=>p.id===r.employee&&p.profile?.manager===user.id)
  ));
}
function day(value){
  validate(/^\d{4}-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value,"Choose a valid date.",400);
  return value;
}
export function hrAction(data,user,input,uid,revoke){
  if(input.action!=="hr")return false;
  const {branch,op,id}=input;
  const admin=user.role==="Admin",hr=user.role==="HR";
  validate(!user.readOnly&&!outsiders.includes(user.role)&&(admin||belongs(user,branch))&&data.branches.some(b=>b.id===branch&&b.enabled!==false));
  const records=data.hr??=[];
  const current=records.find(r=>r.id===id&&r.branch===branch);
  const find=key=>data.people.find(p=>p.id===key&&p.enabled&&internal(p)&&belongs(p,branch));
  const employee=find(current?.employee||input.employee);
  const text=k=>field(typeof input[k]==="string"?input[k].replace(/\r?\n/g," "):"",k,600);
  const create=(kind,fields)=>{
    const row={kind,branch,id:uid(),created:today(),...fields};
    records.unshift(row);
    return row;
  };
  let row=current;
  if(op==="apply"){
    validate(recruiter(user));
    const email=emailOf(input.email);
    validate(!records.some(r=>r.email===email&&r.kind==="candidate"&&!["Rejected","Declined","Invited"].includes(r.state))&&!data.people.some(p=>p.email===email),"This email already has an application or account.",409);
    row=create("candidate",{name:field(input.name,"name"),job:field(input.job,"position"),department:field(input.department,"department"),email,state:"Applied"});
  }else if(op==="review"){
    validate(employee&&employee.id!==user.id&&(admin||hr||user.role==="Manager"&&employee.profile?.manager===user.id));
    const period=field(input.period,"quarter",7);
    validate(/^\d{4}-Q[1-4]$/.test(period)&&Number.isInteger(+input.rating)&&+input.rating>=1&&+input.rating<=5,"Choose a quarter and rating.",400);
    validate(!records.some(r=>r.employee===employee.id&&r.period===period),"This quarter has already been reviewed.",409);
    row=create("review",{employee:employee.id,name:employee.name,period,rating:+input.rating,feedback:text("feedback"),goals:text("goals"),reviewer:user.name,state:"Published"});
  }else if(op==="resign"){
    validate(internal(user)&&user.branch===branch);
    validate(day(input.last)>=today()&&!records.some(r=>r.employee===user.id&&r.kind==="exit"&&!["Withdrawn","Rejected","Completed"].includes(r.state)),"Check your last day or existing request.",409);
    row=create("exit",{employee:user.id,name:user.name,last:input.last,reason:text("reason"),state:"Submitted"});
  }else{
    validate(current);
    if(row.kind==="candidate"){
      validate(recruiter(user));
      const state=row.state;
      if(op==="interview"&&["Applied","Interview"].includes(state)){
        validate(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(input.when)&&day(input.when.slice(0,10))&&Date.parse(input.when+":00+05:30")>Date.now(),"Choose a future interview time in IST.",400);
        Object.assign(row,{when:input.when,interviewer:field(input.interviewer,"interviewer"),venue:text("venue"),state:"Interview"});
      }else if(op==="select"&&state==="Interview"){
        validate(Date.parse(row.when+":00+05:30")<=Date.now(),"Wait until the interview time.",409);
        Object.assign(row,{feedback:text("feedback"),state:"Selected"});
      }else if(op==="offer"&&state==="Selected"){
        validate(day(input.start)>=today()&&/^\d{1,9}$/.test(input.salary)&&+input.salary>0,"Check joining date and monthly salary.",400);
        Object.assign(row,{salary:+input.salary,start:input.start,terms:text("terms"),offered:today(),issuer:user.name,state:"Offered"});
      }else if(op==="accept"&&state==="Offered")row.state="Accepted";
      else if(op==="appoint"&&state==="Accepted")Object.assign(row,{appointed:today(),signer:user.name,state:"Appointed"});
      else if(op==="decline"&&state==="Offered")row.state="Declined";
      else if(op==="reject"&&["Applied","Interview","Selected"].includes(state))Object.assign(row,{reason:text("reason"),state:"Rejected"});
      else validate(false);
    }else if(row.kind==="review"){
      validate(op==="acknowledge"&&row.employee===user.id&&row.state==="Published");
      row.state="Acknowledged";
      row.response=text("response");
    }else{
      validate(row.kind==="exit"&&employee);
      if(op==="withdraw"&&row.state==="Submitted"&&user.id===row.employee)row.state="Withdrawn";
      else{
        validate((admin||hr)&&row.employee!==user.id);
        if(row.state==="Submitted"&&["approve","reject"].includes(op)){
          row.decision=text("decision");
          row.state=op==="approve"?"Approved":"Rejected";
        }else if(op==="clear"&&row.state==="Approved"){
          validate(["handover","assets","settlement"].every(k=>input[k]==="on"),"Complete all clearance checks.",400);
          row.clearance=text("clearance");
          row.state="Cleared";
        }else if(admin&&op==="finish"&&row.state==="Cleared"){
          validate(today()>=row.last,"Wait until the last working day.",409);
          validate(!data.branches.some(b=>b.manager===employee.id)&&!data.people.some(p=>p.enabled&&p.profile?.manager===employee.id)&&
            !data.salesTeams?.some(t=>t.leader===employee.id||t.members.includes(employee.id)),"Transfer reporting lines and sales teams before exit.",409);
          employee.enabled=false;
          revoke(employee.id);
          row.state="Completed";
        }else validate(false);
      }
    }
  }
  const time=new Date().toISOString();
  (row.history??=[]).unshift({time,by:user.name,state:row.state});
  data.activity.unshift({id:uid(),branch,actor:user.email,time,action:"HR · "+row.kind+" · "+row.state,ref:row.id});
  return true;
}
