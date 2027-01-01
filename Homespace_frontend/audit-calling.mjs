import {createRequire} from "node:module";
import assert from "node:assert/strict";
import {preview} from "vite";
import {addCallingSamples} from "./business-server/sampleCalling.mjs";
import {setup} from "./business-server/demoCompany.mjs";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE||"playwright-core");
const {store,invite,admin}=setup();
const manager=invite("Manager"),leader=invite("Team Leader","Leader"),caller=invite("Telecaller","Caller"),agent=invite("Agent");
const b=await chromium.launch({channel:"chrome"});
const origin="http://127.0.0.1:4285";
const server=await preview({configFile:false,preview:{host:"127.0.0.1",port:4285,strictPort:true}});
const p=await b.newPage();
try{
  let session=manager;
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.setDefaultTimeout(4500);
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
  const click=label=>p.locator(".dial, dialog").getByRole("button",{name:label,exact:true}).first().click();
  async function load(s,page,width){
    session=s;
    await p.setViewportSize({width,height:900});
    await p.goto("about:blank");
    await p.goto(origin+"/company#"+encodeURIComponent(page));
    await p.waitForSelector(".dial");
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),page+" overflow "+width);
  }
  await load(manager,"Teams & targets",1366);
  await click("+ New team");
  await p.fill('input[name=name]',"North");
  await p.selectOption("select[name=leader]",{label:"Leader"});
  await p.locator("input[name=members]").first().check();
  await click("Save team");
  await p.waitForSelector(".dial-member");
  await click("Calling desk");
  await click("Import CSV");
  await p.setInputFiles("dialog input[type=file]",{name:"leads.csv",mimeType:"text/csv",buffer:Buffer.from("name,phone,priority\nBuyer,9876543210,Hot\nSecond,9876543211,Warm")});
  await click("Import");
  await p.waitForSelector(".dial-row");
  const form=async (label,values)=>{
    await click(label);
    if(label==="Set monthly target")await p.selectOption("dialog select[name=employee]",{label:"Caller"});
    for(const [key,value] of Object.entries(values))await p.fill("dialog [name="+key+"]",value);
    await p.locator("dialog").getByRole("button",{name:label,exact:true}).click();
    await p.waitForSelector("dialog",{state:"hidden"});
  };
  await click("Select up to 100");
  await form("Create calling campaign",{name:"Spring",end:"2099-01-01",script:"Check budget"});
  await load(caller,"Calling campaigns",360);
  await p.getByText("Spring",{exact:true}).waitFor();
  await load(caller,"Overview",360);
  await p.selectOption('[aria-label="Calling campaign"]',{label:"Spring"});
  await click("Call next");
  assert.match(await p.getAttribute(".dial-link","href"),/^tel:\+91\d{10}$/);
  assert.ok(await p.evaluate(()=>{const d=document.querySelector("dialog");return d.scrollWidth<=d.clientWidth+1;}));
  await click("Start timer");await click("Stop timer");
  await p.selectOption("select[name=outcome]","Busy");
  await p.fill("textarea[name=note]","Try tomorrow");
  await p.fill("input[name=callback]",new Date(Date.now()+86400000).toISOString().slice(0,16));
  await click("Save & next");
  await p.waitForFunction(()=>document.querySelector("textarea[name=note]")?.value==="");
  await p.selectOption("select[name=outcome]","Interested");
  await p.fill("textarea[name=note]","Interested in villa");
  await click("Save call");
  await p.waitForSelector("dialog",{state:"hidden"});
  await load(leader,"Call history",768);
  assert.equal(await p.locator(".dial-event").count(),2);
  await p.getByText(/Manual time/).waitFor();
  await click("Summarise notes on device");
  await p.getByText(/AI draft|unavailable|Unable to summarise/).first().waitFor();
  await load(manager,"Leaderboard",1366);
  await form("Set monthly target",{deals:"4",value:"500000"});
  await p.getByText("0 / 4",{exact:false}).waitFor();
  await load(caller,"Daily reports",360);
  await form("Submit report",{work:"Customer follow-up",plan:"Show villa"});
  await load(leader,"Daily reports",768);
  await form("Review report",{review:"Well done"});
  await load(admin,"Sales performance",1366);
  await p.selectOption('[aria-label="Reporting period"]',"7");
  await p.getByText("2 / 280",{exact:false}).waitFor();
  await load(agent,"Calling desk",360);
  assert.equal(await p.locator(".dial-row").count(),0);
  const org=store.db.prepare("SELECT id,records FROM companies").get();
  const data=JSON.parse(org.records);
  addCallingSamples(data);
  store.db.prepare("UPDATE companies SET records=?,version=version+1 WHERE id=?").run(JSON.stringify(data),org.id);
  await load(manager,"Escalations",360);
  await form("Escalate",{note:"Return call"});
  await load(manager,"Teams & targets",1366);
  await p.locator(".dial").getByText(/Residential sales/).waitFor();
  await p.locator(".hs-demo input").uncheck();
  assert.equal(await p.locator(".dial").getByText(/Residential sales/).count(),0);
  await p.locator(".hs-demo input").check();
  await click("Calling desk");
  await p.locator(".dial-row").getByRole("button",{name:"Practice"}).first().click();
  await p.getByText("Demo · dialling off").waitFor();
  assert.equal(await p.locator(".dial-link").count(),0);
  assert.deepEqual(errors,[]);
  console.log("Chrome calling workflows passed");
}catch(e){console.log((await p.locator("body").innerText()).slice(-680));throw e;}
finally{store.db.close();await b.close();server.httpServer.closeAllConnections();server.httpServer.close();}
