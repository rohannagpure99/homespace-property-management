import {createRequire} from "node:module";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE||"playwright-core");
const b=await chromium.launch({channel:'chrome'});
import {preview} from 'vite';
import {exerciseRoles} from './business-server/phase7.test.mjs';
const server=await preview({configFile:false,preview:{host:'127.0.0.1',port:4281,strictPort:true}});
try{
const p=await b.newPage();
const errors=[];p.on("pageerror",e=>{console.log("ERROR",p.url(),e.stack?.slice(0,370));errors.push(e.message)});p.setDefaultTimeout(5000);
const {store,sessions}=exerciseRoles();
let data,session,platformReady=false;
await p.addInitScript(()=>{window.print=()=>{};window.open=()=>null;});
await p.route('**/company-api/**',r=>{
if(r.request().url().endsWith('/platform'))return r.fulfill({json:platformReady?store.platform():{}});
if(r.request().url().endsWith('/action')){
return r.fulfill({status:400,json:{message:"Isolated audit"}});
}
return r.fulfill({json:r.request().url().endsWith('workspace')?data:{queue:[],sessions:[],points:[]}})});

const base='http://127.0.0.1:4281';
await p.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());

const assert=(ok,label)=>{if(!ok)throw Error(label)};
const stats={pages:0,dialogs:0,dropdowns:0,invalid:0,buttons:0,changed:0,opened:0};
p.on("dialog",d=>d.message().includes('Discard unsaved')?d.accept():d.dismiss());
const check=async label=>{
  const issue=await p.evaluate(()=>!document.body.innerText.trim()||document.documentElement.scrollWidth>innerWidth+2);
  if(issue)errors.push(label+" blank or overflow");
  stats.pages++;
};
async function controls(root){
  const counts=await root.evaluate(el=>{
    const visible=node=>!!node.getClientRects().length;
    const selects=[...el.querySelectorAll("select:enabled")].filter(s=>visible(s)&&!s.closest(".hs-header"));
    let changed=0;
    for(const select of selects){
      const initial=select.value;
      const other=[...select.options].find(o=>!o.disabled&&o.value!==initial);
      if(!other)continue;
      changed++;
      select.value=other.value;
      select.dispatchEvent(new Event("change",{bubbles:true}));
      select.value=initial;
      select.dispatchEvent(new Event("change",{bubbles:true}));
    }
    return [selects.length,[...el.querySelectorAll("button:enabled")].filter(visible).length,
      [...el.querySelectorAll("form")].filter(visible).filter(f=>!f.checkValidity()).length,changed];
  });
  stats.changed+=counts[3];stats.dropdowns+=counts[0];stats.buttons+=counts[1];stats.invalid+=counts[2];
}
for(const path of ['/','/about','/contact','/properties','/login','/register','/company/login','/company/client','/company/register','/company/status','/company/reset','/company/access','/platform']){
  await p.goto(base+path);
  await p.waitForFunction(()=>document.body.innerText.trim()&&!document.body.innerText.includes('Opening HomeSpace'));
  if(path==='/platform'){
    await p.getByRole('alert').waitFor();
    platformReady=true;
    await p.getByRole('button',{name:'Refresh'}).click();
    await p.locator('.co-metrics').waitFor();
  }
  await check(path);
  await controls(p.locator('body'));
}
session=sessions[0];data=store.view(session);
const branch=data.branches[0].id;
for(let i=0;i<16;i++)data.rows.push({branch,kind:"Property",type:"Apartment",state:"Available",title:"Test "+i,id:"demo"+i,cents:10000000+i});
data.rows.push({branch,kind:"Unit",property:"demo0",state:"Available",purpose:"RENT",cents:1250000,title:"A1",id:"flat"});
await p.goto(base+'/company#Property');
const picks=p.locator('.pb-pick input');
await picks.first().waitFor();
for(let i=0;i<4;i++)await picks.nth(i).check();
assert(await picks.nth(4).isDisabled(),"compare limit");
await p.locator('.pb-search input').fill("Test 14");
await p.locator('.pb-selection .co-primary').click();
const modal=p.locator('.pb-comparison');
await modal.waitFor();
assert(await modal.locator('thead th').count()===5,"selection retained");
assert((await modal.innerText()).includes('12,500'),"rent range");
await modal.locator('input').check();
assert((await modal.innerText()).includes('Available flats'),"availability difference");
for(const width of [360,768,1366]){
  await p.setViewportSize({width,height:780});
  await check("comparison "+width);
  assert(await modal.evaluate(d=>d.offsetWidth<=innerWidth),"dialog overflow");
}
await p.keyboard.press("Escape");
await p.locator('.pb-selection button').first().click();
await p.getByRole('button',{name:'Clear',exact:true}).click();
assert(!await p.locator('.pb-selection').count(),"clear selection");
for(session of sessions){
  data=store.view(session);
  await p.goto(base+'/company#Overview');await p.reload();await p.waitForSelector('.hs-header');
  const role=data.user.role;
  for(const group of await p.locator('.hs-section-toggle').all()){
    if(await group.getAttribute('aria-expanded')==='false')await group.click();
    const children=group.locator('..').locator('button:not(.hs-section-toggle)');
    for(const child of await children.all()){
      const label=role+" "+await child.innerText();
      await child.click();
      await check(label);
      await controls(p.locator('.hs-body'));
      const buttons=p.locator('.hs-body button:visible:enabled').filter({hasText:/^(\+|Add |New |Invite |Create |Report an issue|View details|Apply for leave|Record |Edit |Upload )/i});
      const seen=new Set();
      for(const button of await buttons.all()){
        const name=await button.innerText();
        if(seen.has(name))continue;
        seen.add(name);
        await button.click({timeout:1800});stats.opened++;
        const panel=p.locator('dialog[open]').last();
        if(await panel.count()){
          stats.dialogs++;
          await controls(panel);
          await panel.evaluate(d=>{for(const form of d.querySelectorAll("form"))if(!form.noValidate&&!form.checkValidity())form.requestSubmit();});
          await panel.evaluate(d=>d.dispatchEvent(new Event("cancel",{cancelable:true})));
          if(await panel.count())await p.keyboard.press('Escape');
          if(await panel.count())await panel.locator('button[aria-label="Close"]').first().click();
        }
      }
    }
  }
  console.log(role,stats);
  await p.locator('.hs-circle').first().click();
  await p.getByRole('button',{name:'Logout',exact:true}).click();await p.waitForURL('**/company/login');
}
store.db.close();
assert(!errors.length,errors.join(", "));
}finally{await b.close();server.httpServer.closeAllConnections();server.httpServer.close()}
