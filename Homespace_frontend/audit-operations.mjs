import {books} from "./business-server/books.mjs";
import {report} from "./business-server/finance.mjs";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import {preview} from "vite";
import {setup} from "./business-server/demoCompany.mjs";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE||"playwright-core");
const {store,invite,admin,save}=setup();
const manager=invite("Manager"),customer=invite("Customer"),agent=invite("Agent");
const b=await chromium.launch({channel:"chrome"});
const origin="http://127.0.0.1:4289";
const server=await preview({configFile:false,preview:{host:"127.0.0.1",port:4289,strictPort:true}});
const p=await b.newPage();
try{
  let session=manager;
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.setDefaultTimeout(4500);
  await p.context().addInitScript(()=>{window.print=()=>{};});
  await p.route("**/*",r=>{
    const url=new URL(r.request().url());
    if(url.origin!==origin)return r.abort();
    if(url.pathname==="/company-api/workspace")return r.fulfill({json:store.view(session)});
    if(url.pathname==="/company-api/books"){const {data,user}=store.auth(session);return r.fulfill({json:books(data,user,r.request().postDataJSON())});}
    if(url.pathname==="/company-api/profit"){const {data,user}=store.auth(session);return r.fulfill({json:report(data,user,r.request().postDataJSON())});}
    if(url.pathname==="/company-api/bank")return r.fulfill({json:{configured:false}});
    if(url.pathname==="/company-api/action"){
      try{return r.fulfill({json:store.mutate(session,r.request().postDataJSON())||{}});}
      catch(e){console.log(e.message);return r.fulfill({status:400,json:{message:e.message}});}
    }
    if(url.pathname.startsWith("/company-api/"))return r.fulfill({json:{queue:[],sessions:[],points:[]}});
    return r.continue();
  });
  const click=label=>p.locator(".ops-board, dialog").getByRole("button",{name:label,exact:true}).first().click();
  async function load(s,page,width){
    session=s;
    await p.setViewportSize({width,height:900});
    await p.goto("about:blank");
    await p.goto(origin+"/company#"+encodeURIComponent(page));
    await p.waitForSelector(".ops-board");
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),page+" overflow "+width);
  }
  async function form(label,values,submit=label){
    await click(label);
    const d=p.locator("dialog[open]");
    for(const [k,v] of Object.entries(values)){
      const f=d.locator('[name="'+k+'"]');
      if(await f.evaluate(el=>el.tagName==="SELECT"))await f.selectOption(v);
      else if(await f.getAttribute("type")==="checkbox")await f.check();
      else await f.fill(v);
    }
    await d.getByRole("button",{name:submit,exact:true}).click();
    await d.waitFor({state:"hidden"});
  }

  await p.context().grantPermissions(["geolocation"],{origin});
  await p.context().setGeolocation({latitude:21.14,longitude:79.08,accuracy:12});
  await load(agent,"Field work",360);
  await form("Plan stop",{title:"Central Park",position:"1"});
  await form("Arrive",{});
  await form("Leave stop",{});
  await form("Claim expenses",{type:"Fuel",title:"Test journey",amount:"540"});
  await load(manager,"Field work",768);
  await form("Approve",{});
  await load(admin,"Field work",1366);
  await form("Record reimbursement",{reference:"TEST-01"});
  await load(admin,"Financial overview",360);
  await form("Set branch budget",{amount:"20000"});
  await p.getByText("₹19,460",{exact:true}).waitFor();
  await click("Profit & loss");
  await p.getByText("Net profit",{exact:true}).waitFor();
  await p.getByLabel("Reporting period").selectOption("year");
  await p.getByText("Net profit",{exact:true}).waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"P&L mobile overflow");
  await click("Books");
  await form("New journal",{reason:"Capital",reference:"UI-1",account0:"Bank",amount0:"500",account1:"Capital",amount1:"500"},"Post journal");
  await p.getByText(/UI-1 · Capital/).waitFor();
  const month=await p.getByLabel("Reporting month").inputValue();
  await form("Close period",{reason:"Checked",confirm:month},"Lock balances");
  await form("Reopen period",{reason:"Test",confirm:month},"Reopen");
  await click("Tax");
  await p.getByLabel("Annual taxable income (₹)").fill("1000000");
  await p.getByText("₹2,51,680",{exact:true}).waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Tax mobile overflow");
  await click("View demo data");
  await click("Cash flow");
  await p.getByText("₹81,000",{exact:true}).waitFor();
  await click("Profit & loss");
  await p.locator(".pl-line").filter({hasText:"Net profit"}).getByText("₹68,000",{exact:true}).waitFor();
  await click("Books");
  await p.getByText(/Brokerage invoice/).waitFor();
  assert.equal(await p.getByRole("button",{name:"New journal",exact:true}).count(),0);
  await click("Tax");
  await p.getByText("₹9,000",{exact:true}).first().waitFor();
  await click("Show actual records");
  await click("Bank feed");
  await click("Load bank statement");
  await p.getByText(/No account connected/).waitFor();
  await load(customer,"Service desk",360);
  await form("Open ticket",{type:"After-sales",title:"Move in",note:"Keys"});
  await load(manager,"Service desk",768);
  await form("Update ticket",{state:"Resolved",response:"Keys issued"});
  await load(customer,"Service desk",360);
  await form("Rate support",{rating:"5",comment:"Resolved"});
  await load(admin,"Team room",360);
  await click("Announcement");
  await form("New announcement",{title:"Test announcement"});
  save(admin,{action:"create",kind:"Property",amount:4000000,title:"Lake",type:"House",city:"Pune",location:"West"});
  const id=store.view(admin).rows[0].id;
  await load(manager,"Inspections",768);
  await form("Submit inspection",{id,structure:true,utilities:true,documents:true,note:"Checked"});
  await load(admin,"Inspections",360);
  await form("Approve",{});
  await load(manager,"Possession",1366);
  await form("Open possession file",{id,client:store.view(customer).user.id,identity:true,address:true,ownership:true,reference:"Review 02",terms:"Draft",due:"2099-01-01"});
  await load(admin,"Possession",360);
  await form("Approve",{});
  await form("Record registration",{reference:"Registration 02"});
  await form("Complete handover",{inspection:true,payment:true,documents:true,keys:true,accepted:true,reference:"Signed"});
  assert.deepEqual(errors,[]);
  console.log("Operations browser checks passed");
}catch(e){console.log((await p.locator("body").innerText()).slice(-680));throw e;}
finally{store.db.close();await b.close();server.httpServer.closeAllConnections();server.httpServer.close();}
