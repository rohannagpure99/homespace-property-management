import {createRequire} from "node:module";
import {preview} from "vite";
import {exerciseRoles} from "./business-server/phase7.test.mjs";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE||"playwright-core");
const b=await chromium.launch({channel:"chrome"});
const server=await preview({configFile:false,preview:{host:"127.0.0.1",port:4284,strictPort:true}});
const base="http://127.0.0.1:4284";
const {store,sessions}=exerciseRoles();
const errors=[];
const stats={clicked:0,forms:0,disabled:0,skipped:0};
async function scan(session){
 const data=session&&store.view(session);
 const context=await b.newContext({acceptDownloads:false,serviceWorkers:"block"});
 await context.route('**/*',r=>{
   const url=new URL(r.request().url());
   if(url.origin!==base)return r.abort();
   if(url.pathname==='/company-api/workspace')return r.fulfill({json:data});
   if(url.pathname==='/company-api/export')return r.fulfill({json:{rows:store.exportRows(session,r.request().postDataJSON().ids)}});
   if(url.pathname==='/company-api/platform')return r.fulfill({json:store.platform()});
   if(url.pathname.startsWith('/company-api/'))return r.fulfill({json:{queue:[],sessions:[],points:[],message:'Test'}});
   return r.request().method()==='GET'?r.continue():r.abort();
 });
 const p=await context.newPage();
 p.on('pageerror',e=>errors.push([p.url(),e.message]));
 p.on('dialog',d=>d.dismiss());
 await p.addInitScript(()=>{
   window.open=()=>null;
   window.print=()=>{};
   window.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault();},true);
 });
 p.setDefaultTimeout(4000);
 let pages=['/','/login','/register','/company/register','/company/login','/company/status','/company/client','/company/reset','/platform','/contact','/about','/properties'];
 if(session){
   await p.goto(base+'/company');
   await p.waitForSelector('.hs-header');
   pages=[];
   for(const group of await p.locator('.hs-section-toggle').all()){
     if(await group.getAttribute('aria-expanded')==='false')await group.click();
     for(const child of await group.locator('..').locator('button:not(.hs-section-toggle)').all()){
       await child.click();
       pages.push(p.url().slice(base.length));
     }
   }
 }
 for(const path of pages){
   await p.goto(base+path);
   if(session)await p.waitForSelector('.hs-header');
   else await p.waitForFunction(()=>document.body.innerText.trim()&&!document.body.innerText.includes('Opening HomeSpace'));
   await p.waitForTimeout(70);
   const result=await p.evaluate(async scoped=>{
     const target=scoped?document.querySelector('.hs-body'):document.body;
     const visible=e=>!!e.getClientRects().length;
     const buttons=()=>[...target.querySelectorAll('button')].filter(e=>visible(e)&&!e.closest('.hs-header,dialog,.chatbot-container'));
     const elements=buttons().reverse();
     const count={clicked:0,disabled:0,skipped:0,forms:0};
     const delay=()=>new Promise(r=>setTimeout(r,28));
     const original=location.href;
     for(let button of elements){
       if(button.matches(':disabled')){count.disabled++;continue;}
       if(!button.isConnected||!visible(button)){
         const old=button;
         button=buttons().find(e=>e.textContent===old.textContent&&e.getAttribute('aria-label')===old.getAttribute('aria-label'));
       }
       if(!button||button.matches(':disabled')||location.href!==original){count.skipped++;continue;}
       button.click();
       count.clicked++;
       await delay();
       for(const d of document.querySelectorAll('dialog[open]')){
         for(const f of d.querySelectorAll('form')){
           f.checkValidity();count.forms++;
         }
         if(d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close();
       }
       await delay();if(location.hash&&location.href!==original&&location.pathname===new URL(original).pathname){
          location.hash=new URL(original).hash;await delay();
       }
     }
     return count;
   },!!session).catch(e=>{errors.push([path,e.message]);return {}});
   for(const [key,n] of Object.entries(result))stats[key]+=n;
 }
 console.log(data?.user.role||'public',stats);
 await context.close();
}
try{
 const tasks=[null,...sessions];
 await Promise.all(Array.from({length:3},async()=>{while(tasks.length)await scan(tasks.shift());}));
 console.log(stats,errors);
 if(errors.length)process.exitCode=1;
}finally{store.db.close();await b.close();server.httpServer.closeAllConnections();server.httpServer.close();}
