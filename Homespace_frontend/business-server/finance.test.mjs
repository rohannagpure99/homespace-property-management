import test from "node:test";
import assert from "node:assert/strict";
import {setup} from "./demoCompany.mjs";
import {report} from "./finance.mjs";
import {bank} from "./bank.mjs";
import {today} from "./companyRules.mjs";

test("April to March excludes payments, pass-through rent, indirect tax and pending payroll",()=>{
  const branch="a",created="2026-04-01",state="Paid",base={branch,created,state,cents:10000};
  const rows=[{...base,kind:"Invoice",taxCents:1000},{...base,kind:"Payment"},{...base,kind:"Invoice",agreement:"a",owner:"b",settlement:{fee:500,day:created}},
    {...base,kind:"Expense",cents:1000},{...base,kind:"Expense",branch:"b"},{...base,kind:"Expense",demo:true},
    {...base,kind:"Commissions",approvedOn:"2027-03-31",cents:300},{...base,kind:"Invoice",created:"2027-04-01"}];
  const slip={branch,month:"2026-04",issued:created,base:2000,bonus:200,allowance:100};
  const data={branches:[{id:branch}],rows,slips:[slip,{...slip,pending:true}]};
  const user={role:"Accountant",branch},params={branch,month:"2027-02",annual:true};
  const r=report(data,user,params);
  assert.deepEqual([r.revenue,r.gross,r.net],[9500,9200,5900]);
  assert.equal(report(data,user,{...params,annual:false}).net,0);
  assert.throws(()=>report(data,{...user,branch:"b"},params));
  assert.throws(()=>report(data,{role:"Agent",branch},params));
});
test("Signed adjustments persist once and require accounting access",t=>{
  const {store,save,invite,admin,branch}=setup(t);
  const agent=invite("Agent"),accountant=invite("Accountant");
  const a={action:"profitAdjustment",category:"Depreciation",date:today(),reference:"dep-1",title:"Vehicle",amount:"120.25"};
  assert.throws(()=>save(agent,a));
  save(accountant,a);
  assert.throws(()=>save(admin,a));
  const {data,user}=store.auth(admin);
  assert.equal(report(data,user,{branch,month:today().slice(0,7)}).totals.Depreciation,12025);
});
test("Bank statement is scoped, redacted and rechecked before matching",async t=>{
  const {store,save,invite,admin,branch,id}=setup(t);
  const agent=invite("Agent");
  save(admin,{action:"create",kind:"Expense",title:"Fuel",amount:100,due:today()});
  const row=store.view(admin).rows[0];
  const env={HS_BANK_ACCOUNT:"1234",HS_BANK_BRANCH:branch,HS_BANK_COMPANY:id,HS_BANK_KEY:"rzp_live_mock",HS_BANK_SECRET:"mock"};
  const item={account_number:"1234",currency:"INR",credit:0,debit:10000,created_at:Date.parse("2026-04-12")/1000,id:"txn_123",source:{entity:"payout",status:"processed",utr:"AB12",notes:"private"}};
  const get=async(url,opts)=>{
    assert.equal(opts.method,"GET");assert.ok(url.startsWith("https://api.razorpay.com/v1/transactions?"));
    return {ok:true,json:async()=>({items:[item]})};
  };
  const req={branch,month:"2026-04",version:store.view(admin).version};
  await assert.rejects(bank(store,agent,req,env,get));
  assert.equal((await bank(store,admin,req,{...env,HS_BANK_COMPANY:"other"},get)).configured,false);
  const result=await bank(store,admin,req,env,get);
  assert.ok(!JSON.stringify(result).includes("private"));
  const match={...req,transaction:item.id,id:row.id,reference:"AB12",credit:false,amount:10000};
  assert.throws(()=>save(admin,{...match,action:"bankMatch"}));
  await assert.rejects(bank(store,admin,{...match,amount:12},env,get));
  await assert.rejects(bank(store,admin,match,{...env,HS_BANK_KEY:"rzp_test_mock"},get));
  await bank(store,admin,match,env,get);
  assert.equal(store.view(admin).rows[0].bankId,item.id);
  await assert.rejects(bank(store,admin,match,env,get));
});
