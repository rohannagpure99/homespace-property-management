import test from "node:test";
import assert from "node:assert/strict";
import {setup} from "./demoCompany.mjs";
import {books,ledger} from "./books.mjs";
import {report} from "./finance.mjs";
import {today} from "./companyRules.mjs";
import {companyTax,invoiceTax,propertyTds} from "./indianTax.mjs";

const month=today().slice(0,7);
function office(t){
  const base=setup(t);
  const {store,branch,admin,invite}=base;
  const accountant=invite("Accountant"),agent=invite("Agent");
  const read=(session=admin,m=month)=>{
    const {data,user}=store.auth(session);
    return books(data,user,{month:m,branch});
  };
  const voucher={action:"postJournal",reference:"A-1",date:today(),reason:"Opening balance",lines:[
    {account:"Bank",amount:"1000",side:"Debit"},{account:"Cash",amount:"200",side:"Debit"},{account:"Capital",amount:"1200",side:"Credit"}]};
  const close={action:"closeBooks",month,confirm:month,reason:"Reviewed"};
  return {...base,accountant,agent,read,voucher,close};
}
test("Balanced opening, profit, duplicate and invalid journals, RBAC",t=>{
  const {save,store,read,admin,accountant,agent,voucher,branch}=office(t);
  assert.throws(()=>read(agent));
  assert.throws(()=>save(agent,voucher));
  assert.throws(()=>save(accountant,{...voucher,lines:voucher.lines.slice(1)}));
  assert.throws(()=>save(accountant,{...voucher,lines:[...voucher.lines,voucher.lines[0]]}));
  save(accountant,voucher);
  assert.throws(()=>save(admin,voucher));
  save(admin,{action:"postJournal",reference:"A-2",reason:"Interest received",date:today(),lines:[
    {account:"Bank",amount:"12.03",side:"Debit"},{account:"Other income",amount:"12.03",side:"Credit"}]});
  const b=read(accountant);
  assert.equal(b.assets,121203);
  assert.equal(b.equity,b.assets);
  const {data,user}=store.auth(admin);
  assert.equal(report(data,user,{month,branch}).net,1203);
});
test("Closing blocks backdated vouchers, expenses and snapshot restoration. Reopen is audited",t=>{
  const {store,read,admin,save,accountant,close,voucher}=office(t);
  const security=input=>store.security(admin,{version:store.view(admin).version,...input});
  security({op:"snapshot",label:"Before posting"});
  save(admin,voucher);
  assert.throws(()=>save(accountant,close));
  assert.throws(()=>save(admin,{...close,confirm:"invalid"}));
  save(admin,close);
  assert.throws(()=>save(admin,{...voucher,reference:"A-2"}),/locked/);
  assert.throws(()=>save(admin,{action:"create",kind:"Expense",title:"Fuel",amount:12,due:today()}),/locked/);
  assert.throws(()=>security({op:"restore",id:security({}).points[0].id,confirm:store.view(admin).company.name}),/locked/);
  assert.equal(read().assets,120000);
  assert.throws(()=>save(accountant,{...close,action:"reopenBooks"}));
  save(admin,{...close,action:"reopenBooks"});
  save(admin,{...voucher,reference:"A-2"});
  assert.equal(read().history.length,2);
});
test("A receipt in an open month settles a locked invoice without new income",t=>{
  const {save,store,admin,invite,close,read}=office(t);
  const client=store.auth(invite("Customer")).user.id;
  save(admin,{action:"create",kind:"Invoice",client,title:"Service",amount:1000,taxRate:"18",taxScope:"local",due:today()});
  const {org,data}=store.auth(admin);
  const invoice=data.rows[0];
  invoice.created="2024-03-12";
  store.persist(org,data);
  save(admin,{...close,month:"2024-03",confirm:"2024-03"});
  save(admin,{action:"stage",id:invoice.id,state:"Paid"});
  const b=read();
  assert.equal(b.balances.Receivables,0);
  assert.equal(b.assets,118000);
  assert.equal(b.balances["Output CGST"],-9000);
  assert.equal(b.balances["Output SGST"],-9000);
  assert.equal(b.earnings,100000);
  assert.equal(read(admin,"2024-03").balances.Receivables,118000);
});
test("Owner payouts, deposits, salary and commission accruals balance",()=>{
  const branch="a",day="2025-01-11",base={branch,created:day,cents:10000,state:"Paid"};
  const rows=[{...base,kind:"Invoice",owner:"o",agreement:"a",settlement:{day,net:9500,fee:500}},
    {...base,kind:"Payment"},{...base,kind:"Bookings",transfers:[{day,amount:1000},{day,amount:200,refund:true}]},
    {...base,kind:"Commissions",approvedOn:day,paidOn:day}];
  const data={branches:[{id:branch}],rows,slips:[{branch,month:"2025-01",issued:day,base:20000,net:17000,deductions:3000}]};
  for(const e of ledger(data,branch))assert.equal(e.lines.reduce((n,[,v])=>n+v,0),0);
  const b=books(data,{role:"Admin"},{branch,month:"2025-01"});
  assert.equal(b.liabilities,20800);
  assert.equal(b.earnings,-29500);
  assert.equal(b.balances["Commission payable"],0);
});
test("GST and 115BAA ordinary income use paise and round final total to ten rupees",()=>{
  assert.equal(invoiceTax(10000,18,"local"),1800);
  assert.equal(invoiceTax(10000,18,"inter"),1800);
  assert.equal(companyTax("-1"),null);
  assert.equal(companyTax("1000004.99").total,25168000);
  assert.equal(companyTax("1000005").taxable,100001000);
  assert.equal(companyTax("0").total,0);
});

test("Property TDS uses higher aggregate at threshold and excludes incomplete inputs",()=>{
  assert.equal(propertyTds("4999999","4999999"),0);
  assert.equal(propertyTds("4900000","5000000"),5000000);
  assert.equal(propertyTds("6500000","5000000"),6500000);
  assert.equal(propertyTds("","5000000"),null);
});
test("Unclassified tax blocks close until a balanced reclassification",t=>{
  const {read,save,store,admin,invite,close}=office(t);
  const client=store.auth(invite("Customer")).user.id;
  save(admin,{action:"create",kind:"Invoice",client,title:"Service",amount:1000,taxRate:"18",due:today()});
  assert.throws(()=>save(admin,{...close,demo:true}),/unclassified/);
  save(admin,{action:"postJournal",reason:"Inter-state",reference:"GST-1",date:today(),lines:[
    {account:"Unclassified GST",amount:"180",side:"Debit"},{account:"Output IGST",amount:"180",side:"Credit"}]});
  save(admin,close);
  assert.equal(read().balances["Output IGST"],-18000);
});

test("Finance demo uses separate records and preserves actual reports",t=>{
  const {store,admin,agent,branch}=office(t);
  const {data,user}=store.auth(admin);
  const demo=books(data,user,{branch,month,demo:true});
  assert.equal(demo.assets,32820000);
  assert.equal(demo.assets,demo.liabilities+demo.equity);
  assert.equal(demo.movement["Output CGST"],-900000);
  assert.equal(report(data,user,{branch,month,demo:true}).net,6800000);
  const actual=books(data,user,{branch,month});
  assert.equal(actual.assets,0);
  assert.equal(actual.entries.length,0);
  assert.throws(()=>books(data,store.auth(agent).user,{branch,month,demo:true}));
});
