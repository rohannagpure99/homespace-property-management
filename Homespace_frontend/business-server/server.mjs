import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { TOTP, Secret } from "otpauth";
import { createStore, check } from "./store.mjs";
import { connections, integrate } from "./integrations.mjs";

const pending=new Map(), verified=new Map(), attempts=new Map();
const authenticator=(email,secret)=>new TOTP({issuer:"HomeSpace Business",label:email,secret:Secret.fromBase32(secret)});

async function identity(path,auth) {
  check(auth?.startsWith("Bearer "),"Sign in to HomeSpace.",401);
  const response=await fetch((process.env.COMPANY_IDENTITY_ORIGIN || "http://127.0.0.1:8080")+"/api/"+path,{headers:{Authorization:auth},redirect:"error",signal:AbortSignal.timeout(12000)});
  check(response.ok,"Could not verify your HomeSpace session. Check the backend or sign in again.",response.status);
  return response.json();
}
async function read(req) {
  const chunks=[];
  let length=0;
  for await(const chunk of req) {
    length+=chunk.length;
    check(length<=5242880,"Maximum file size is 5 MB.",413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export function workspace(store,publicOrigin) {
  return async function handle(req,res) {
    const send=value=>res.end(JSON.stringify(value));
    res.setHeader("Content-Type","application/json");
    res.setHeader("Cache-Control","no-store");
    try {
      if(publicOrigin){
        check(req.headers.origin===publicOrigin || (req.method==="GET" && !req.headers.origin));
      }else{
        check(["127.0.0.1","::1","::ffff:127.0.0.1"].includes(req.socket.remoteAddress));
        check(["localhost:5173","127.0.0.1:5173"].includes(req.headers.host));
        check(!req.headers.origin || req.headers.origin==="http://"+req.headers.host);
      }
      const auth=req.headers.authorization;
      const profile=await identity("settings/profile",auth);
      const {role,email}=profile;
      check(email && ["SUPER_ADMIN","MANAGER","AGENT"].includes(role));
      const session=createHash("sha256").update(auth).digest("hex");
      const [route,number]=req.url.split("?")[0].split("/").slice(1);
      const id=Number(number);
      const post=req.method==="POST";
      const get=req.method==="GET";
      const raw=get ? null : await read(req);
      const body=raw && route!=="file" ? JSON.parse(raw.toString()) : {};
      const {db}=store;
      const factor=db.prepare("SELECT * FROM factors WHERE email=?").get(email);
      const now=Date.now();
      if(route==="unlock" && post) {
        const state=attempts.get(email);
        if(!state || state.until<now) attempts.set(email,{count:0,until:now+300000});
        check(++attempts.get(email).count<=6,"Wait five minutes before retrying.",429);
        const setup=pending.get(email);
        const secret=factor?.secret || (setup?.until>now && setup.session===session && setup.secret);
        check(secret,"Restart setup.",400);
        const otp=authenticator(email,secret);
        const delta=otp.validate({token:String(body.code),window:1});
        const step=Math.floor(now/30000)+delta;
        check(delta!==null && (!factor || step>factor.lastStep),"Use a fresh authenticator code.",400);
        db.prepare("INSERT OR REPLACE INTO factors VALUES(?,?,?)").run(email,secret,step);
        pending.delete(email);
        verified.set(session,now+1800000);
        return send({ok:true});
      }
      if(factor && !(verified.get(session)>now)) {
        res.statusCode=428;
        return send({message:"Enter your Business authenticator code."});
      }
      if(route==="setup" && post && !factor) {
        const secret=new Secret({size:20}).base32;
        pending.set(email,{secret,session,until:now+300000});
        return send({secret});
      }
      if(route==="team") {
        check(["MANAGER","AGENT"].includes(role));
        if(get) return send({records:store.team(profile),factor:!!factor});
        check(post && id);
        return send(store.progress(id,body,profile));
      }
      check(role==="SUPER_ADMIN");
      if(route==="business") {
        if(get) return send({...store.load(),connections,factor:!!factor});
        check(post && !number || req.method==="PUT" && Number.isSafeInteger(id) && id>0);
        return send(store.save(id||null,body,email,await identity("users",auth)));
      }
      if(route==="pin" && post) {
        const {branch,title,latitude,longitude}=body;
        check(store.get(branch)?.kind==="Branch" && typeof title==="string" && title.trim() && title.length<=100 &&
          Number.isFinite(latitude) && Math.abs(latitude)<=85 && Number.isFinite(longitude) && Math.abs(longitude)<=180,"Check coordinates and property name.",400);
        store.write(()=>{
          db.prepare("INSERT INTO pins(branch,title,latitude,longitude) VALUES(?,?,?,?)").run(branch,title.trim(),latitude,longitude);
          store.event(branch,email,"Property pin added");
        });
        return send({ok:true});
      }
      if(route==="file") {
        check(store.get(id)?.kind==="Document");
        if(get) {
          const file=db.prepare("SELECT * FROM files WHERE recordId=?").get(id);
          check(file,"No attachment.",404);
          res.setHeader("Content-Type","application/octet-stream");
          res.setHeader("X-Content-Type-Options","nosniff");
          res.setHeader("Content-Disposition",'attachment; filename="'+file.filename+'"');
          return res.end(Buffer.from(file.content));
        }
        check(post);
        const ext=raw.subarray(0,5).toString()==="%PDF-"?"pdf":raw.subarray(0,8).toString("hex")==="89504e470d0a1a0a"?"png":raw.subarray(0,3).toString("hex")==="ffd8ff"?"jpg":null;
        check(ext,"Select a PDF, PNG or JPEG.",400);
        store.write(()=>{
          check(!db.prepare("SELECT recordId FROM files WHERE recordId=?").get(id),"Already attached. Create another document for a new version.",409);
          db.prepare("INSERT INTO files VALUES(?,?,?)").run(id,"document-"+id+"."+ext,raw);
          store.event(id,email,"Attachment added");
        });
        return send({message:"Attachment saved."});
      }
      check(post && ["checkout","subscription","verify","email","whatsapp"].includes(route));
      return send(await integrate(route,body,store,email));
    } catch(err) {
      res.statusCode=err.status || 502;
      send({message:err.status ? err.message : "Business service unavailable. Check HomeSpace and provider settings."});
    }
  };
}

export default function businessPlugin() {
  return {name:"homespace-local-business",configureServer(server) {
    const directory=join(homedir(),".homespace-business");
    mkdirSync(directory,{recursive:true,mode:0o700});
    const store=createStore(join(directory,"workspace.sqlite"));
    server.middlewares.use("/workspace-api",workspace(store));
    server.httpServer?.once("close",()=>store.db.close());
  }};
}
