import {financeDemo} from "./financeDemo.mjs";
import {allowed,belongs} from "./companyPolicy.mjs";
import {validate,field,today} from "./companyRules.mjs";

export const groups={
  Assets:["Bank","Cash","Receivables","Inventory","Fixed assets","Accumulated depreciation","Input CGST","Input SGST","Input IGST","Advance tax","Other assets"],
  Liabilities:["Payables","Customer deposits","Owner payable","Commission payable","Salary payable","Payroll deductions","Output CGST","Output SGST","Output IGST","Unclassified GST","Income tax payable","TDS payable","Loans","Other liabilities"],
  Equity:["Capital","Opening reserves","Adjustment clearing"],
  Income:["Service income","Project income","Management fees","Other income"],
  Expenses:["Sales returns","Direct costs","Commission","Payroll","Operating expenses","Depreciation","Interest expense","Income tax"]
};
const accounts=Object.values(groups).flat();
const monthPattern=/^\d{4}-(0[1-9]|1[0-2])$/;
const normal=k=>groups.Income.includes(k)?-1:1;
export function ledger(data,branch,includeDemo=false){
  const result=[];
  const visible=r=>r.branch===branch&&(includeDemo||!r.demo);
  function add(r,date,suffix,lines,label=r.title){
    const parts=Object.entries(lines).filter(([,v])=>v!==0);
    if(!parts.length)return;
    validate(date&&parts.every(([k,v])=>accounts.includes(k)&&Number.isSafeInteger(v))&&parts.reduce((n,[,v])=>n+v,0)===0,"Invalid posting for "+r.id,409);
    result.push({id:r.id+"-"+suffix,date,label,lines:parts,demo:!!r.demo});
  }
  for(const r of data.rows.filter(visible)){
    const n=r.cents;
    if(r.kind==="Invoice"&&["Paid","Due"].includes(r.state)){
      const tax=r.taxCents||0;
      const gst=r.taxScope==="local"?{"Output CGST":-Math.floor(tax/2),"Output SGST":-Math.ceil(tax/2)}:
        {[r.taxScope==="inter"?"Output IGST":"Unclassified GST"]:-tax};
      const owner=r.owner&&r.agreement;
      add(r,r.created,"invoice",{Receivables:n,[owner?"Owner payable":r.project?"Project income":"Service income"]:tax-n,...gst});
      if(owner&&r.settlement){
        const {day,fee,net=n-fee}=r.settlement;
        validate(net+fee===n,"Review inconsistent rent settlement.",409);
        add(r,day,"settlement",{"Owner payable":net+fee,Bank:-net,"Management fees":-fee});
      }
    }
    if(r.kind==="Payment"&&r.state==="Paid")add(r,r.created,"payment",{Bank:n,Receivables:-n});
    if(r.kind==="Expense"&&r.state==="Paid")add(r,r.created,"expense",{"Operating expenses":n,Bank:-n});
    if(r.kind==="Commissions"&&(r.approvedOn||r.state==="Paid")){
      add(r,r.approvedOn||r.paidOn||r.created,"earned",{Commission:n,"Commission payable":-n});
      if(r.state==="Paid")add(r,r.paidOn||r.created,"paid",{"Commission payable":n,Bank:-n});
    }
    if(r.kind==="Bookings")for(const t of r.transfers||[]){
      const value=t.refund?-t.amount:t.amount;
      add(r,t.day,t.reference,{Bank:value,"Customer deposits":-value});
    }
  }
  const payroll=new Map();
  for(const s of (data.slips||[]).filter(visible))if(!s.pending&&s.issued){
    const line=payroll.get(s.month)||{Payroll:0,"Salary payable":0,"Payroll deductions":0};
    const gross=s.base+(s.allowance||0)+(s.bonus||0);
    line.Payroll+=gross;
    line["Salary payable"]-=s.net??(gross-(s.deductions||0));
    line["Payroll deductions"]-=s.deductions||0;
    payroll.set(s.month,line);
  }
  for(const [date,line] of payroll)add({id:date},date+"-01","salary",line,"Gross payroll");
  for(const r of (data.journal||[]).filter(visible)){
    const value=r.amount*normal(r.category);
    add(r,r.date,"journal",r.lines||{[r.category]:value,"Adjustment clearing":-value});
  }
  return result.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
}

export function books(data,user,{branch,month,demo}){
  validate(allowed(user,"Financial reports")&&data.branches.some(b=>b.id===branch)&&(user.role==="Admin"||belongs(user,branch)));
  validate(typeof month==="string"&&monthPattern.test(month),"Invalid month.",400);
  const balances=Object.fromEntries(accounts.map(k=>[k,0]));
  const movement={...balances},entries=[];
  for(const e of demo===true?ledger(financeDemo(branch,month),branch,true):ledger(data,branch)){
    const m=e.date.slice(0,7);
    if(m>month)continue;
    if(m===month)entries.push(e);
    for(const [k,v] of e.lines){
      balances[k]+=v;
      if(m===month)movement[k]+=v;
      validate(Number.isSafeInteger(balances[k])&&Number.isSafeInteger(movement[k]),"Balance exceeds supported precision.",409);
    }
  }
  const sum=k=>groups[k].reduce((n,a)=>n+balances[a],0);
  const earnings=-sum("Income")-sum("Expenses");
  const assets=sum("Assets"),liabilities=-sum("Liabilities"),equity=-sum("Equity")+earnings;
  validate(assets===liabilities+equity,"Unbalanced books.",409);
  return {entries,balances,movement,groups,assets,liabilities,equity,earnings,closed:demo===true?"":data.closedPeriods?.[branch]||"",history:(demo===true?[]:data.closeLog||[]).filter(r=>r.branch===branch).slice(0,10)};
}

export function guardPeriods(org,data){
  if(!data.closedPeriods&&!org.records.includes('"closedPeriods"'))return;
  const previous=JSON.parse(org.records);
  validate(!previous.closedPeriods||data.closedPeriods,"Missing closing history.",409);
  for(const [branch,month] of Object.entries(previous.closedPeriods||{})){
    if(!month)continue;
    const frozen=d=>JSON.stringify(ledger(d,branch).filter(e=>e.date.slice(0,7)<=month));
    validate(frozen(previous)===frozen(data),"Books locked through "+month+". Post in an open period or ask the administrator to reopen.",409);
  }
}
export function postBook(data,user,input,uid){
  const {branch,action,month,date}=input;
  if(!["closeBooks","reopenBooks","postJournal"].includes(action))return false;
  validate(!user.demo&&!user.readOnly&&["Admin","Accountant"].includes(user.role)&&allowed(user,"Manage payments")&&(user.role==="Admin"||belongs(user,branch))&&data.branches.some(b=>b.id===branch&&b.enabled!==false));
  const reason=field(input.reason,"reason",140);
  const id=uid(),time=new Date().toISOString();
  let label;
  if(action==="postJournal"){
    validate(typeof date==="string"&&/^\d{4}-\d\d-\d\d$/.test(date)&&date<=today()&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().startsWith(date),"Invalid date.",400);
    const reference=field(input.reference,"reference",60);
    const journal=data.journal??=[];
    validate(!journal.some(r=>r.branch===branch&&r.reference.toLowerCase()===reference.toLowerCase()),"Reference already posted.",409);
    validate(Array.isArray(input.lines)&&input.lines.length>=2&&input.lines.length<=30,"Enter 2–30 lines.",400);
    const lines={};
    for(const {account,side,amount} of input.lines){
      validate(accounts.includes(account)&&!(account in lines)&&["Debit","Credit"].includes(side)&&/^\d{1,9}(\.\d{1,2})?$/.test(amount)&&Number(amount)>0,"Use distinct accounts and positive amounts with up to two decimals.",400);
      lines[account]=Math.round(Number(amount)*100)*(side==="Debit"?1:-1);
    }
    validate(Object.values(lines).reduce((n,v)=>n+v,0)===0,"Debits and credits must balance.",400);
    label=reference+" · "+reason;
    journal.push({id,reference,title:label,date,branch,lines,actor:user.id,time});
  }else{
    validate(user.role==="Admin"&&typeof month==="string"&&monthPattern.test(month)&&month<=today().slice(0,7)&&input.confirm===month,"Confirm the period as YYYY-MM.",400);
    const closed=data.closedPeriods??={};
    const prior=closed[branch]||"";
    if(action==="closeBooks"){
      validate(month>prior,"Already closed.",409);
      const result=books(data,user,{branch,month});
      validate(!result.balances["Adjustment clearing"]&&!result.balances["Unclassified GST"],"Clear unclassified tax and adjustment balances before closing.",409);
      closed[branch]=month;
    }else{
      validate(prior===month,"Select the most recent locked month.",409);
      const last=(data.closeLog||[]).find(r=>r.branch===branch&&r.after===prior&&r.action==="closeBooks");
      closed[branch]=last?.prior||"";
    }
    (data.closeLog??=[]).unshift({branch,action,prior,after:closed[branch],reason,time,actor:user.email});
    label=action+" · "+month+" · "+reason;
  }
  data.activity.unshift({id,branch,actor:user.email,time,action:label});
  return true;
}
