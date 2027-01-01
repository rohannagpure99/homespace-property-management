import {createRequire} from "node:module";
import assert from "node:assert/strict";
import {preview} from "vite";
import {setup} from "./business-server/demoCompany.mjs";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE||"playwright-core");
const {store,invite,admin}=setup();
const manager=invite("Manager"),hr=invite("HR"),agent=invite("Agent");
const b=await chromium.launch({channel:"chrome"});
const origin="http://127.0.0.1:4287";
const server=await preview({configFile:false,preview:{host:"127.0.0.1",port:4287,strictPort:true}});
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
    if(url.pathname==="/company-api/action"){
      try{return r.fulfill({json:store.mutate(session,r.request().postDataJSON())||{}});}
      catch(e){console.log(e.message);return r.fulfill({status:400,json:{message:e.message}});}
    }
    if(url.pathname.startsWith("/company-api/"))return r.fulfill({json:{queue:[],sessions:[],points:[]}});
    return r.continue();
  });
  const click=label=>p.locator(".hr-board, .wf-panel, dialog").getByRole("button",{name:label,exact:true}).first().click();
  async function load(s,page,width){
    session=s;
    await p.setViewportSize({width,height:900});
    await p.goto("about:blank");
    await p.goto(origin+"/company#"+encodeURIComponent(page));
    await p.waitForSelector(".hr-board,.hr-tree,.wf-panel");
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),page+" overflow "+width);
  }
  async function form(label,values,submit=label){
    await click(label);
    const d=p.locator("dialog[open]");
    for(const [k,v] of Object.entries(values)){
      const f=d.locator('[name="'+k+'"]');
      if(await f.evaluate(el=>el.tagName==="SELECT"))await f.selectOption(v);
      else await f.fill(v);
    }
    await d.getByRole("button",{name:submit,exact:true}).click();
    await d.waitFor({state:"hidden"});
  }
  await load(hr,"Recruitment",360);
  await form("Add candidate",{name:"Mira",email:"mira@example.invalid",department:"Sales",job:"Agent"});
  const original=Date.now,now=original();
  try{
    Date.now=()=>now-3600000;
    await form("Schedule interview",{when:new Date(now+19800000-600000).toISOString().slice(0,16),interviewer:"Aditi",venue:"Office"});
  }finally{Date.now=original;}
  const application=store.view(hr).hr[0];
  const step=(op,extra={})=>store.mutate(hr,{version:store.view(hr).version,action:"hr",branch:application.branch,id:application.id,op,...extra});
  step("select",{feedback:"Strong interview"});
  await load(hr,"Recruitment",1366);
  await form("Issue offer",{start:"2099-01-05",salary:"32000",terms:"Full time"});
  await form("Record acceptance",{});
  await form("Issue appointment",{});
  await load(hr,"Letters",768);
  async function checkPrint(label,expected){
    const [doc]=await Promise.all([p.waitForEvent("popup"),click(label)]);
    await doc.getByText(expected,{exact:false}).first().waitFor();
    await doc.close();
  }
  await checkPrint("Offer letter · PDF","32,000");
  await checkPrint("Appointment letter · PDF","confirm your appointment");
  await click("Invite hire");
  assert.equal(await p.inputValue("dialog input[name=email]"),application.email);
  await p.getByRole("button",{name:"Cancel",exact:true}).click();
  await load(manager,"Hierarchy",360);
  await load(admin,"Appraisals",1366);
  const employee=store.view(agent).user.id;
  await form("Publish appraisal",{employee,period:"2026-Q1",rating:"4",feedback:"Strong pipeline",goals:"Build referrals"});
  await load(agent,"Appraisals",360);
  await form("Acknowledge",{response:"Understood"});
  await load(admin,"Payroll",1366);
  await form("Issue payslip",{employee,month:"2025-01",base:"30000",allowance:"500"},"Save");
  await load(agent,"Payroll",360);
  await p.getByText("Print / PDF").waitFor();
  await checkPrint("Print / PDF","30,500");
  await load(agent,"Exits",360);
  await form("Submit resignation",{last:"2099-02-01",reason:"Moving"});
  await load(hr,"Exits",768);
  await form("Approve",{decision:"Approved"});
  assert.deepEqual(errors,[]);
  console.log("HR Chrome workflows passed");
}catch(e){console.log((await p.locator("body").innerText()).slice(-680));throw e;}
finally{store.db.close();await b.close();server.httpServer.closeAllConnections();server.httpServer.close();}
