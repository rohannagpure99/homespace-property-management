import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { companies } from "./companies.mjs";
import { companyApi } from "./companyApi.mjs";

// Run behind a TLS reverse proxy. Refuse production requests unless the portal
// has an explicit public origin, staff identity service and delivery settings.
const env=process.env;
const preview=env.COMPANY_LOCAL_CHECK==="1";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"../dist");
const types={html:"text/html; charset=utf-8",js:"text/javascript",css:"text/css",svg:"image/svg+xml",png:"image/png",
  jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",webmanifest:"application/manifest+json",woff2:"font/woff2"};
if(!existsSync(join(root,"index.html")))throw new Error("Build the frontend before starting the server.");
if(!preview) {
  for(const name of ["COMPANY_ORIGIN","COMPANY_IDENTITY_ORIGIN","COMPANY_PLATFORM_ADMINS","COMPANY_STORAGE",
    "BUSINESS_SMTP_HOST","BUSINESS_SMTP_USER","BUSINESS_SMTP_PASSWORD"]) {
    if(!env[name]?.trim())throw new Error("Missing "+name);
  }
  for(const name of ["COMPANY_ORIGIN","COMPANY_IDENTITY_ORIGIN"]) {
    const url=new URL(env[name]);
    if(url.protocol!=="https:" || url.origin!==env[name])throw new Error("Expected an HTTPS origin for "+name);
  }
  const dir=resolve(env.COMPANY_STORAGE);
  if(dir===root || dir.startsWith(root+sep))throw new Error("Keep company data outside the public directory.");
  mkdirSync(dir,{recursive:true,mode:0o700});
}
const store=companies(preview?":memory:":join(env.COMPANY_STORAGE,"companies.sqlite"));
const api=companyApi(store,{production:!preview});
const port=Number(env.PORT||4178);
const server=createServer((req,res)=>{
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("X-Frame-Options","DENY");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("Permissions-Policy","microphone=(), camera=(), geolocation=()");
  res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; img-src 'self' data: https:; frame-src https://www.openstreetmap.org; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'");
  if(!preview)res.setHeader("Strict-Transport-Security","max-age=31536000");
  const path=req.url.split("?")[0];
  if(path==="/healthz") {res.end("ok");return;}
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
  if(path==="/"){res.writeHead(302,{Location:"/company/login"}).end();return;}
  const route=/^\/(company(?:\/(register|access|login|reset|status))?|platform|business-demo)$/.test(path);
  const file=route?"index.html":path.slice(1);
  if(!route && !/^(assets\/[\w.-]+|images\/company\/property-[0-3]\.jpg|images\/logo.png|homespace-app.svg|favicon.svg|app.webmanifest)$/.test(file)){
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
for(const signal of ["SIGINT","SIGTERM"])process.on(signal,()=>server.close(()=>{store.db.close();process.exit(0);}));
