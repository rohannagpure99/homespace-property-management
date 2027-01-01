import {allowed,belongs} from "./companyPolicy.mjs";
import {validate,today,field} from "./companyRules.mjs";
const verified=Symbol("bank");
function access(data,user,branch){
  validate(!user.readOnly&&!user.demo&&["Admin","Accountant"].includes(user.role)&&allowed(user,"Manage payments")&&
    (user.role==="Admin"||belongs(user,branch))&&data.branches.some(b=>b.id===branch&&b.enabled!==false));
}
export function reconcile(data,user,input,uid){
  if(input.action!=="bankMatch")return false;
  const {branch,id}=input,line=input[verified];
  access(data,user,branch);
  validate(line&&line.ready);
  const row=data.rows.find(r=>r.id===id&&r.branch===branch&&!!r.demo===line.test);
  validate(row&&row.state==="Paid"&&!row.matched&&row.cents===line.amount&&
    (line.credit?row.kind==="Payment":["Expense","Commissions"].includes(row.kind)),"Choose an unmatched item with the same amount and direction.",409);
  const ref=line.reference.toLowerCase();
  validate(!data.rows.some(r=>r.bankId===line.id||(r!==row&&r.reference?.toLowerCase()===ref)||r.transfers?.some(t=>t.reference?.toLowerCase()===ref)||r.settlement?.reference?.toLowerCase()===ref),"Transaction already used.",409);
  validate(!row.reference||row.reference.toLowerCase()===ref,"Existing reference differs.",409);
  Object.assign(row,{matched:today(),bankId:line.id,reference:line.reference,bankDay:line.date});
  data.activity.unshift({id:uid(),branch,actor:user.email,time:new Date().toISOString(),action:"Matched RazorpayX "+line.id,ref:id});
  return true;
}
export async function bank(store,session,body,env=process.env,get=fetch){
  const {org,user,data}=store.auth(session);
  const {branch,month,page=0}=body;
  access(data,user,branch);
  const {HS_BANK_COMPANY,HS_BANK_BRANCH,HS_BANK_ACCOUNT,HS_BANK_KEY,HS_BANK_SECRET}=env;
  if(!/^rzp_(test|live)_[a-zA-Z0-9]+$/.test(HS_BANK_KEY)||org.id!==HS_BANK_COMPANY||branch!==HS_BANK_BRANCH||!HS_BANK_KEY||!HS_BANK_SECRET||!HS_BANK_ACCOUNT)return {configured:false};
  validate(/^\d{4}-(0[1-9]|1[0-2])$/.test(month)&&Number.isInteger(page)&&page>=0&&page<=1000,"Invalid statement period.",400);
  const from=Date.parse(month+"-01T00:00:00+05:30")/1000;
  const to=from+new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate()*86400-1;
  const query=new URLSearchParams({account_number:HS_BANK_ACCOUNT,from,to,count:25,skip:page*25});
  let items;
  try{
    const response=await get("https://api.razorpay.com/v1/transactions?"+query,{method:"GET",redirect:"error",signal:AbortSignal.timeout(12000),headers:{Authorization:"Basic "+Buffer.from(HS_BANK_KEY+":"+HS_BANK_SECRET).toString("base64")}});
    if(response.ok)items=(await response.json()).items;
  }catch{ /* Do not propagate provider or credential details. */ }
  validate(Array.isArray(items)&&items.length<=25,"Bank feed unavailable. Check provider settings and try again.",502);
  const lines=items.map(t=>{
    validate(t.account_number===HS_BANK_ACCOUNT&&t.currency==="INR"&&/^txn_[a-zA-Z0-9]+$/.test(t.id)&&
      Number.isSafeInteger(t.created_at)&&t.created_at>=from&&t.created_at<=to&&[t.credit,t.debit].every(n=>Number.isSafeInteger(n)&&n>=0)&&
      (t.credit>0)!==(t.debit>0),"Unexpected bank statement data.",502);
    const reference=field(t.source?.bank_reference||t.source?.utr||t.id,"reference",80);
    return {id:t.id,test:HS_BANK_KEY.startsWith("rzp_test_"),reference,date:new Date((t.created_at+19800)*1000).toISOString().slice(0,10),credit:t.credit>0,amount:t.credit||t.debit,
      ready:t.credit>0?t.source?.entity==="bank_transfer":t.source?.entity==="payout"&&t.source.status==="processed",
      matched:data.rows.some(r=>r.bankId===t.id)};
  });
  const current=store.auth(session);
  access(current.data,current.user,branch);
  validate(current.org.id===org.id&&current.org.version===org.version,"Workspace changed. Refresh first.",409);
  if(body.transaction){
    const line=lines.find(l=>l.id===body.transaction);
    validate(line&&line.amount===body.amount&&line.reference===body.reference&&line.credit===body.credit&&!line.matched,"Statement changed. Reload the feed.",409);
    return store.mutate(session,{action:"bankMatch",branch,id:body.id,version:body.version,[verified]:line});
  }
  return {configured:true,lines,more:items.length===25,test:HS_BANK_KEY.startsWith("rzp_test_")};
}
