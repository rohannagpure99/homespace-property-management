import {financeDemo} from "./financeDemo.mjs";
import {ledger,groups} from "./books.mjs";
import {allowed,belongs} from "./companyPolicy.mjs";
import {validate,today,field} from "./companyRules.mjs";

export const categories=["Service income","Project income","Management fees","Sales returns","Direct costs","Commission","Payroll","Operating expenses","Depreciation","Other income","Interest expense","Income tax"];
export function report(data,user,{branch,month,annual,includeDemo,demo}){
  validate(allowed(user,"Financial reports")&&data.branches.some(b=>b.id===branch)&&(user.role==="Admin"||belongs(user,branch)));
  validate(typeof month==="string"&&/^\d{4}-(0[1-9]|1[0-2])$/.test(month),"Invalid month",400);
  const start=Number(month.slice(0,4))-(annual&&month.slice(5)<"04"?1:0);
  const period=annual?start+"-04":month;
  const end=annual?(start+1)+"-03":month;
  const totals=Object.fromEntries(categories.map(k=>[k,0]));
  const entries=[];
  function post(r,date,key,value,label=r.title){
    if(!date||date.slice(0,7)<period||date.slice(0,7)>end||!value)return;
    totals[key]+=value;
    entries.push({id:r.id,date,key,value,label,demo:!!r.demo});
  }
  for(const r of demo===true?ledger(financeDemo(branch,month),branch,true):ledger(data,branch,includeDemo===true)){
    for(const [key,value] of r.lines)if(categories.includes(key))post({...r,title:r.label,id:r.id+key},r.date,key,groups.Income.includes(key)?-value:value);
  }
  const revenue=totals["Service income"]+totals["Project income"]+totals["Management fees"]-totals["Sales returns"];
  const gross=revenue-totals["Direct costs"]-totals.Commission;
  const operating=gross-totals.Payroll-totals["Operating expenses"]-totals.Depreciation;
  const beforeTax=operating+totals["Other income"]-totals["Interest expense"];
  return {period,end,totals,revenue,gross,operating,beforeTax,net:beforeTax-totals["Income tax"],entries:entries.sort((a,b)=>b.date.localeCompare(a.date))};
}
export function adjust(data,user,input,uid){
  if(input.action!=="profitAdjustment")return false;
  const {branch,category,date,amount}=input;
  validate(!user.demo&&!user.readOnly&&["Admin","Accountant"].includes(user.role)&&allowed(user,"Manage payments")&&(user.role==="Admin"||belongs(user,branch))&&data.branches.some(b=>b.id===branch&&b.enabled!==false));
  validate(categories.includes(category)&&/^\d{4}-\d\d-\d\d$/.test(date)&&date<=today()&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().startsWith(date),"Check category and date.",400);
  validate(/^-?\d{1,9}(\.\d{1,2})?$/.test(amount)&&Number(amount)!==0,"Enter a non-zero amount.",400);
  const title=field(input.title,"reason",120),reference=field(input.reference,"journal reference",60);
  const journal=data.journal??=[];
  validate(!journal.some(r=>r.branch===branch&&r.reference.toLowerCase()===reference.toLowerCase()),"Journal reference already posted.",409);
  const id=uid();
  journal.push({id,branch,category,date,amount:Math.round(Number(amount)*100),title:reference+" · "+title,reference,actor:user.id,demo:!!user.demo});
  data.activity.unshift({id:uid(),branch,actor:user.email,time:new Date().toISOString(),action:"P&L adjustment · "+reference,ref:id});
  return true;
}
