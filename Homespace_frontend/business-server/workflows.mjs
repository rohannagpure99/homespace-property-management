import {allowed,belongs} from "./companyPolicy.mjs";
import {canRead,field,outsiders,today,validate} from "./companyRules.mjs";

const actions=new Set(["ownerSettlement","approveCommission","milestoneBill","maintenanceUpdate","approveSalary","bookingPayment","autoRent","roster","salary","milestone","visitTime","feedback","refund","matchPayment","occupancy","commission"]);
const clock=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
function cents(value){
  validate(/^\d{1,9}(\.\d{1,2})?$/.test(String(value)),"Enter a non-negative amount with up to two decimals.",400);
  return Math.round(Number(value)*100);
}
export function work(data,user,input,uid,date){
  const {action,id,branch}=input;
  if(!actions.has(action))return false;
  const owner=user.role==="Admin";
  const manage=owner||user.role==="Manager";
  validate(!user.readOnly&&data.branches.some(b=>b.id===branch&&b.enabled!==false)&&(owner||belongs(user,branch)));
  const row=data.rows.find(r=>r.id===id&&r.branch===branch&&canRead(user,r));
  const day=today();
  const audit=label=>data.activity.unshift({id:uid(),branch,actor:user.email,time:new Date().toISOString(),action:label,ref:id||input.employee,demo:!!row?.demo});
  if(action==="approveSalary"){
    const slip=data.slips?.find(s=>s.id===id&&s.branch===branch);
    validate(owner&&slip?.pending&&["approve","reject"].includes(input.decision));
    if(input.decision==="reject")data.slips=data.slips.filter(s=>s!==slip);
    else {slip.pending=false;slip.issued=day;slip.approvedBy=user.id;}
    audit(input.decision+" payroll "+slip.month);
    return true;
  }
  if(action==="roster"||action==="salary"){
    const employee=input.employee;
    const p=data.people.find(p=>p.id===employee&&p.enabled&&!p.demo&&belongs(p,branch)&&p.role!=="Admin"&&!outsiders.includes(p.role));
    validate(p&&(owner||(user.role==="HR"&&allowed(user,action==="salary"?"Prepare payroll":"Record attendance")&&employee!==user.id)));
    if(action==="roster"){
      const {opens,closes}=input;
      const due=date(input.due);
      const count=Number(input.weeks??1);
      validate(due>=day&&clock(opens)&&clock(closes)&&opens!==closes&&Number.isInteger(count)&&count>=1&&count<=12,"Choose distinct times and 1–12 weeks.",400);
      const start=s=>Date.parse(s.due+"T"+s.opens+":00Z");
      const end=s=>Date.parse(s.due+"T"+s.closes+":00Z")+(s.closes<s.opens?86400000:0);
      const dates=Array.from({length:count},(_,i)=>new Date(Date.parse(due)+i*604800000).toISOString().slice(0,10));
      const existing=data.roster||[];
      const keep=existing.filter(s=>s.employee!==employee||s.branch!==branch||!dates.includes(s.due));
      for(const date of dates){
        const next={branch,employee,due:date,opens,closes,name:p.name};
        validate(!data.rows.some(r=>r.kind==="Attendance"&&r.employee===employee&&r.due===date),"Shift already started.",409);
        if(input.remove===true)continue;
        validate(!keep.some(s=>s.employee===employee&&(s.due===date||(start(next)<end(s)&&end(next)>start(s)))),"Overlapping shift or another branch assignment.",409);
        keep.push(next);
      }
      data.roster=keep;
      audit("Updated shifts from "+due+" · "+count+" week(s)");
    }else{
      const month=input.month;
      validate(/^\d{4}-(0[1-9]|1[0-2])$/.test(month)&&month<=day.slice(0,7),"Select a current or past month.",400);
      const base=cents(input.base),bonus=cents(input.bonus||0),deductions=cents(input.deductions||0);
      const allowance=cents(input.allowance||0);
      const net=base+allowance+bonus-deductions;
      validate(base>0&&net>=0,"Check earnings and deductions.",400);
      const slips=data.slips??=[];
      validate(!slips.some(s=>s.employee===employee&&s.month===month),"Payslip already issued.",409);
      slips.unshift({id:uid(),branch,employee,name:p.name,month,base,allowance,bonus,deductions,net,employeeCode:p.profile?.employeeId,designation:p.profile?.designation,pending:!owner,preparedBy:user.id,issued:owner?day:null});
      audit((owner?"Issued payslip for ":"Submitted payroll for ")+month);
    }
    return true;
  }
  validate(row);
  if(action==="ownerSettlement"){
    validate(allowed(user,"Manage payments")&&row.kind==="Invoice"&&row.state==="Paid"&&row.owner&&row.agreement&&!row.settlement);
    const fee=cents(input.fee);
    validate(fee<row.cents,"Fee must be less than collected rent.",400);
    const reference=field(input.reference,"bank reference",80);
    validate(!data.rows.some(r=>r.settlement?.reference.toLowerCase()===reference.toLowerCase()),"Payout already recorded.",409);
    row.settlement={fee,net:row.cents-fee,reference,day};
  }
  if(action==="approveCommission"){
    validate(owner&&row.kind==="Commissions"&&row.state==="Due"&&!row.approvedBy);
    row.approvedBy=user.id;row.approvedOn=day;
  }
  if(action==="maintenanceUpdate"){
    validate(manage&&row.kind==="Maintenance"&&row.state==="Open");
    row.repair={vendor:field(input.vendor,"provider"),due:date(input.due),note:field(input.note,"service note",500)};
  }
  if(action==="milestoneBill"){
    const m=row.milestones?.[Number(input.index)];
    validate(row.kind==="Project"&&m&&allowed(user,"Manage payments")&&m.progress===100&&!m.invoice&&!row.demo);
    validate(data.people.some(p=>p.id===input.client&&p.role==="Customer"&&p.enabled&&!p.demo&&belongs(p,branch)));
    const value=cents(input.amount);
    validate(value>0);
    m.invoice=uid();
    data.rows.unshift({id:m.invoice,kind:"Invoice",project:id,branch,client:input.client,title:row.title+" · "+m.title,state:"Due",cents:value,due:date(input.due),created:day});
  }
  if(action==="autoRent"){
    validate(row.kind==="Agreements"&&row.state==="Active"&&allowed(user,"Manage payments"));
    row.autoRent=input.enabled===true;
  }
  if(action==="milestone"){
    validate(manage&&row.kind==="Project");
    const progress=Number(input.progress);
    validate(Number.isInteger(progress)&&progress>=0&&progress<=100,"Use a percentage from 0 to 100.",400);
    (row.milestones??=[]).unshift({title:field(input.title,"milestone"),due:date(input.due),progress,created:day});
  }
  if(action==="visitTime"||action==="feedback"){
    validate(row.kind==="Visit"&&(manage||user.role==="Agent"));
    if(action==="feedback"){
      validate(row.state==="Completed");
      row.feedback=field(input.feedback,"feedback",500);
    }else{
      const due=date(input.due),time=input.time;
      validate(row.state==="Scheduled"&&!row.arrived&&clock(time)&&due>=day,"Check visit date and time.",400);
      validate(!data.rows.some(r=>r.kind==="Visit"&&r.id!==id&&r.state==="Scheduled"&&r.time===time&&r.due===due&&(r.client===row.client||(row.assignee&&r.assignee===row.assignee))),"This slot is already booked.",409);
      row.due=due;
      row.time=time;
    }
  }
  if(["refund","bookingPayment","matchPayment"].includes(action)){
    validate(allowed(user,"Manage payments"));
    const reference=field(input.reference,"bank reference",80);
    validate(!data.rows.some(r=>r.reference?.toLowerCase()===reference.toLowerCase()||r.transfers?.some(t=>t.reference?.toLowerCase()===reference.toLowerCase())),"Reference already recorded.",409);
    if(action==="matchPayment"){
      validate(row.kind==="Payment"&&!row.matched&&cents(input.amount)===row.cents,"Amount mismatch or already reconciled.",409);
      row.matched=day;row.reference=reference;
    }else{
      validate(row.kind==="Bookings"&&!row.refunded);
      const refund=action==="refund";
      validate(refund?row.state==="Cancelled":row.state==="Approved");
      const available=refund?(row.paidCents||0)-(row.returnedCents||0):row.cents-(row.paidCents||0);
      const amount=cents(input.amount);
      validate(amount>0&&amount<=available,"Amount exceeds the remaining balance.",409);
      const key=refund?"returnedCents":"paidCents";
      row[key]=(row[key]||0)+amount;
      if(refund&&amount===available)row.refunded=day;
      (row.transfers??=[]).push({reference,amount,day,refund});
    }
  }
  if(action==="occupancy"){
    validate(manage&&row.kind==="Agreements"&&row.state==="Active"&&!row.movedOut);
    const due=date(input.due);
    if(input.meter||input.keys||input.condition){
      validate(input.meter==="on"&&input.keys==="on"&&input.condition==="on");
      row[row.movedIn?"exitChecks":"entryChecks"]={date:due,by:user.name,meter:true,keys:true,condition:true};
    }
    validate(due>=row.start&&due<=day,"Check occupancy date.",400);
    if(row.movedIn){
      const returned=cents(input.returned||0);
      validate(due>=row.movedIn&&returned<=(row.deposit||0),"Check move-out date or deposit return.",400);
      row.returned=returned;row.movedOut=due;row.state="Ended";
    }else{
      validate(due<=row.due&&!data.rows.some(r=>r.kind==="Agreements"&&r.property===row.property&&r.movedIn&&!r.movedOut),"Property already occupied or lease expired.",409);
      row.movedIn=due;
    }
  }
  if(action==="commission"){
    validate(row.kind==="Payment"&&allowed(user,"Manage payments")&&(!row.commissionId||row.allocations));
    const p=data.people.find(p=>p.id===input.employee&&p.enabled&&belongs(p,branch)&&["Manager","Agent","Telecaller","Team Leader"].includes(p.role));
    const rate=p?.profile?.commission;
    validate(rate>0&&rate<=100,"Set a commission percentage on the employee profile first.",400);
    const amount=Math.round(row.cents*rate/100);
    validate(amount>0,"Commission rounds to zero.",400);
    const allocations=row.allocations??=[];
    validate(!allocations.some(a=>a.employee===p.id)&&allocations.reduce((v,a)=>v+a.amount,0)+amount<=row.cents,"Duplicate allocation or receipt limit exceeded.",409);
    row.commissionId=uid();
    allocations.push({id:row.commissionId,employee:p.id,amount,rate});
    data.rows.unshift({kind:"Commissions",id:row.commissionId,employee:p.id,payment:row.id,title:row.title+" · "+p.role+" · "+rate+"%",branch,created:day,due:day,state:"Due",cents:amount,demo:!!row.demo});
  }
  audit(action+" · "+row.title);
  return true;
}
