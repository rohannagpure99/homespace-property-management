import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {createStore} from "./store.mjs";
import {workspace} from "./server.mjs";
import { companies } from "./companies.mjs";
import { companyApi } from "./companyApi.mjs";

// Run behind a TLS reverse proxy. Refuse production requests unless the portal
// has an explicit public origin, staff identity service and delivery settings.
const env=process.env;
if(!env.COMPANY_ORIGIN && env.RENDER_EXTERNAL_URL)env.COMPANY_ORIGIN=env.RENDER_EXTERNAL_URL;
if(env.RENDER && !env.HOMESPACE_DATABASE_URL)throw Error("Hosted database required");
const postgres=!!env.HOMESPACE_DATABASE_URL;
const preview=env.COMPANY_LOCAL_CHECK==="1";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"../dist");
const types={html:"text/html; charset=utf-8",js:"text/javascript",css:"text/css",svg:"image/svg+xml",png:"image/png",
  mp4:"video/mp4",gif:"image/gif",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",webmanifest:"application/manifest+json",woff2:"font/woff2"};
if(!existsSync(join(root,"index.html")))throw new Error("Build the frontend before starting the server.");
if(!preview) {
  for(const name of ["COMPANY_ORIGIN",...(postgres?[]:["COMPANY_STORAGE","COMPANY_IDENTITY_ORIGIN","COMPANY_PLATFORM_ADMINS",
    "BUSINESS_SMTP_HOST","BUSINESS_SMTP_USER","BUSINESS_SMTP_PASSWORD"])]) {
    if(!env[name]?.trim())throw new Error("Missing "+name);
  }
  for(const name of ["COMPANY_ORIGIN","COMPANY_IDENTITY_ORIGIN"]) {
    if(!env[name])continue;
    const url=new URL(env[name]);
    if(url.protocol!=="https:" || url.origin!==env[name])throw new Error("Expected an HTTPS origin for "+name);
  }
  if(!postgres){
  const dir=resolve(env.COMPANY_STORAGE);
  if(dir===root || dir.startsWith(root+sep))throw new Error("Keep company data outside the public directory.");
  mkdirSync(dir,{recursive:true,mode:0o700});
  }
}
const store=companies(preview?":memory:":postgres?"postgres:":join(env.COMPANY_STORAGE,"companies.sqlite"));
const business=postgres&&!preview&&env.COMPANY_IDENTITY_ORIGIN?createStore("postgres:"):null;
const handleBusiness=business && workspace(business,env.COMPANY_ORIGIN);
const api=companyApi(store,{production:!preview});
const port=Number(env.PORT||4178);
const server=createServer((req,res)=>{
  const started=Date.now();
  res.once("finish",()=>{
    const elapsed=Date.now()-started;
    if(res.statusCode>=500||elapsed>2500)console.warn(JSON.stringify({event:"request-health",status:res.statusCode,elapsed,at:new Date().toISOString()}));
  });
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("X-Frame-Options","DENY");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("Permissions-Policy","microphone=(), camera=(), geolocation=(self)");
  res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; img-src 'self' data: https:; frame-src https://www.openstreetmap.org; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'");
  if(!preview)res.setHeader("Strict-Transport-Security","max-age=31536000");
  const path=req.url.split("?")[0];
  if(path==="/healthz") {
    try{store.db.prepare("SELECT 1 FROM companies LIMIT 1").get();res.end("ok");}
    catch{res.writeHead(503).end();}
    return;
  }
  if(handleBusiness && path.startsWith("/workspace-api/")){
    req.url=path.slice("/workspace-api".length);
    return handleBusiness(req,res);
  }
  if(path.startsWith("/company-api/")) {
    if(preview) {
      const host="127.0.0.1:"+port;
      if(req.headers.host!==host || req.headers.origin!=="http://"+host){res.writeHead(403).end();return;}
      req.headers.host="localhost:5173";
      req.headers.origin="http://localhost:5173";
    }
    req.url=path.slice("/company-api".length);
    return api(req,res);
  }
  if(!["GET","HEAD"].includes(req.method)){res.writeHead(405).end();return;}
  // Serve the React homepage and support direct visits to public pages.
  const publicPages = ['/', '/about', '/contact', '/customer-support', '/locations',
    '/privacy-policy', '/property-search', '/property-types', '/property-valuation',
    '/terms', '/verified-listings'];
  const route=publicPages.includes(path) || /^\/(company(?:\/(register|access|login|client|reset|status))?|platform|business-demo)$/.test(path);
  const file=route?"index.html":path.slice(1);
  if(!route && !/^(assets\/[\w.-]+|images\/[\w./-]+|homespace-app.svg|favicon.svg|app.webmanifest)$/.test(file)){
    res.writeHead(404).end();return;
  }
  const target=join(root,file);
  const type=types[file.split(".").pop()];
  if(!type || !statSync(target,{throwIfNoEntry:false})?.isFile()){res.writeHead(404).end();return;}
  res.setHeader("Content-Type",type);
  res.setHeader("Cache-Control",route?"no-store":"public,max-age=600");
  createReadStream(target).on("error",()=>res.destroy()).pipe(res);
});
server.listen(port,preview?"127.0.0.1":env.BIND_ADDRESS||"127.0.0.1",()=>console.log("Company portal ready on port",port));
for(const signal of ["SIGINT","SIGTERM"])process.on(signal,()=>server.close(()=>{business?.db.close();store.db.close();process.exit(0);}));
