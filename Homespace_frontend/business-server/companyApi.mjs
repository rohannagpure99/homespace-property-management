import {books} from "./books.mjs";
import {bank} from "./bank.mjs";
import {report} from "./finance.mjs";
import {processReminders} from "./reminderQueue.mjs";
import {createHash} from "node:crypto";
import {accounts} from "./companyAccounts.mjs";
import {companyMessage} from "./companyMessage.mjs";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { companies } from "./companies.mjs";
import { validate,emailOf,plans,outsiders } from "./companyRules.mjs";
import Stripe from "stripe";
import nodemailer from "nodemailer";

import {verification} from "./verification.mjs";
const env=process.env;
async function deliverMail(to,subject,text) {
  validate(mail,"Configure Gmail before requesting a code.",503);
  await mail.sendMail(companyMessage(env.BUSINESS_SMTP_USER,to,subject,text));
}
const mail=env.BUSINESS_SMTP_USER && env.BUSINESS_SMTP_PASSWORD ?
  nodemailer.createTransport({host:env.BUSINESS_SMTP_HOST || "smtp.gmail.com",connectionTimeout:10000,socketTimeout:15000,port:465,secure:true,auth:{user:env.BUSINESS_SMTP_USER,pass:env.BUSINESS_SMTP_PASSWORD}}) : null;
const stripe=env.COMPANY_STRIPE_KEY?.startsWith("sk_test_") && env.COMPANY_WEBHOOK_SECRET ? new Stripe(env.COMPANY_STRIPE_KEY) : null;

async function platformUser(req,production) {
  validate(!production || env.COMPANY_IDENTITY_ORIGIN,"Platform sign-in is not configured.",503);
  const auth=req.headers.authorization;
  validate(auth?.startsWith("Bearer "),"Sign in as a platform administrator.",401);
  const url=new URL("/api/settings/profile",env.COMPANY_IDENTITY_ORIGIN || "http://127.0.0.1:8080");
  validate(url.protocol==="https:" || ["127.0.0.1","localhost"].includes(url.hostname));
  const response=await fetch(url,{headers:{Authorization:auth},redirect:"error",signal:AbortSignal.timeout(10000)});
  validate(response.ok,"Your platform session expired. Sign in again.",401);
  const profile=await response.json();
  const allowed=(env.COMPANY_PLATFORM_ADMINS||"").toLowerCase().split(",").map(s=>s.trim());
  validate(profile.role==="SUPER_ADMIN" && profile.email && ((!production && !env.COMPANY_PLATFORM_ADMINS) || allowed.includes(profile.email.toLowerCase())));
  return profile.email;
}

async function invitation(result,origin,delivery,production,deliver) {
  if(!result.token) return result;
  const url=origin+"/company/access#"+(result.verify?"setup.":"")+result.token;
  if(delivery==="email" && deliver) {
    try {
      await deliver(result.email,result.verify?"Welcome to HomeSpace – Create your password":"HomeSpace company access",
        result.verify?result.welcome+"\nCreate your password to verify your email. HR or your administrator must approve access. This link expires in 24 hours.\n"+url:
        "Open this private link to access "+result.company+". It expires after one use or 24 hours.\n"+url);
      return {message:"Invitation submitted for delivery."};
    } catch {return {failed:true,message:"Saved. Email failed. Correct the mail settings and issue a new invitation."};}
  }
  validate(!production,"Email delivery is required.",503);
  return {url,email:result.email,message:"Private invitation for "+result.email+". Share only with the verified recipient. Expires in 24 hours."};
}

async function bill(store,session,origin) {
  const {org,user}=store.auth(session);
  validate(user.role==="Admin");
  validate(stripe,"Stripe test billing is not configured.",503);
  if(org.subscription) {
    const subscription=await stripe.subscriptions.retrieve(org.subscription);
    return stripe.billingPortal.sessions.create({customer:subscription.customer,return_url:origin+"/company"});
  }
  const start={metadata:{companyId:org.id}};
  if(org.trialEnd>Date.now()+3*day) start.trial_end=Math.ceil(org.trialEnd/1000);
  else validate(org.trialEnd<=Date.now(),"Your trial is still active. Return on the final day to avoid an early charge.",409);
  return stripe.checkout.sessions.create({mode:"subscription",customer_email:org.email,
    success_url:origin+"/company",cancel_url:origin+"/company",subscription_data:start,
    line_items:[{quantity:1,price_data:{currency:"inr",unit_amount:plans[org.plan].price*100,
      recurring:{interval:"month"},product_data:{name:"HomeSpace "+org.plan}}}]},
    {idempotencyKey:"company-"+org.id+"-"+Math.floor(Date.now()/day)});
}
const day=86400000;
async function webhook(req,raw,store) {
  validate(stripe,"Billing disconnected.",503);
  let event;
  try {event=stripe.webhooks.constructEvent(raw,req.headers["stripe-signature"],env.COMPANY_WEBHOOK_SECRET);}
  catch {validate(false,"Invalid event signature.",400);}
  if(event.type==="invoice.paid") {
    const invoice=event.data.object;
    const details=invoice.parent?.subscription_details;
    const id=details?.metadata?.companyId;
    if(!id || !invoice.amount_paid) return;
    const org=store.find(id);
    validate(org && invoice.currency==="inr" && invoice.amount_paid===plans[org.plan].price*100,"Check invoice.",400);
    const end=invoice.lines.data[0]?.period?.end;
    validate(Number.isSafeInteger(end) && typeof details.subscription==="string");
    store.credit(id,details.subscription,invoice.id,invoice.amount_paid,end*1000);
  }
}

export function companyApi(store,{production=false,identity=platformUser,deliver=mail?deliverMail:null}={}) {
  if(production && !deliver && env.RESEND_API_KEY && env.HOMESPACE_MAIL_FROM){
    deliver=async(to,subject,text)=>{
      const message=companyMessage(env.HOMESPACE_MAIL_FROM,to,subject,text);
      const result=await fetch("https://api.resend.com/emails",{
        method:"POST",headers:{Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json"},
        body:JSON.stringify(message),signal:AbortSignal.timeout(15000)
      });
      validate(result.ok,"Email delivery failed.",503);
    };
  }
  const account=accounts(store);
  const otp=verification(deliver || deliverMail);
  const counters=new Map();
  return async (req,res)=>{
    res.setHeader("Cache-Control","no-store");
    res.setHeader("Content-Type","application/json");
    res.setHeader("X-Content-Type-Options","nosniff");
    const send=(value)=>res.end(JSON.stringify(value));
    try {
      const route=req.url.split("?")[0];
      validate(req.method==="POST","POST required.",405);
      const origin=production?env.COMPANY_ORIGIN:"http://"+req.headers.host;
      if(!production) validate(["localhost:5173","127.0.0.1:5173"].includes(req.headers.host));
      if(route!=="/webhook") {
        validate(origin && req.headers.origin===origin && req.headers["content-type"]?.startsWith("application/json"));
        const remote=req.socket.remoteAddress;
        const bucket=remote+":["+route.slice(0,40)+"]";
        const now=Date.now();
        if(counters.size>1000) for(const [k,v] of counters) if(v.until<now)counters.delete(k);
        if(!counters.has(bucket)||counters.get(bucket).until<now)counters.set(bucket,{until:now+60000,n:0});
        validate(++counters.get(bucket).n<=(["/password","/forgot","/reset","/otp","/register","/login","/redeem","/change-password","/send-setup"].includes(route)?12:180),"Try again in a minute.",429);
      }
      let bytes=0;
      const parts=[];
      for await(const chunk of req) {
        bytes+=chunk.length;
        validate(bytes<=(route==="/webhook"?524288:["/action","/export"].includes(route)?2900000:32000),"Request too large.",413);
        parts.push(chunk);
      }
      const raw=Buffer.concat(parts);
      if(route==="/webhook") {await webhook(req,raw,store);return send({ok:true});}
      let body;
      try {body=JSON.parse(raw.toString());} catch {validate(false,"Invalid input.",400);}
      validate(body && typeof body==="object","Invalid request.",400);
      const session=req.headers.cookie?.match(/(?:^|;\s*)hs_company=([\w-]+)/)?.[1]||"";
      const cookie=(value,remember=false)=>res.setHeader("Set-Cookie","hs_company="+value+"; HttpOnly; SameSite=Strict; Path=/company-api; Max-Age="+(value?(remember?604800:28800):0)+(production?"; Secure":""));
      const delivery=production || deliver?"email":body.delivery;
      if(route==="/password") {
        const remember=body.remember===true;
        cookie(await account.login(body.email,body.password,String(body.company||"").trim(),remember),remember);
        return send({ok:true});
      }
      if(route==="/change-password"){
        await account.change(session,body.currentPassword,body.password);
        return send({message:"Password changed. Other sessions have been signed out."});
      }
      if(route==="/send-setup"){
        validate(deliver,"Email delivery unavailable.",503);
        await account.sendSetup(session,body.id,origin,deliver);
        return send({message:"Password setup email sent. The link expires in 15 minutes."});
      }
      if(route==="/forgot") {
        validate(deliver,"Email delivery unavailable.",503);
        await account.forgot(body.email,origin,deliver,String(body.company||"").trim());
        return send({message:"If this email belongs to an active account, check your inbox for a password link. It expires in 15 minutes."});
      }
      if(route==="/reset") {
        await account.reset(body.token,body.password);
        return send({message:"Password saved. Sign in with your new password."});
      }
      if(route==="/otp") {validate(!production || deliver,"Email delivery is not configured.",503);return send(await otp.issue(body));}
      if(route==="/register") {
        const cin=String(body.cin||"").trim().toUpperCase();
        const pan=String(body.pan||"").trim().toUpperCase();
        if(cin) validate(/^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/.test(cin),"Check the 21-character CIN.",400);
        if(pan) validate(/^[A-Z]{3}C[A-Z]\d{4}[A-Z]$/.test(pan),"Check the company PAN.",400);
        otp.check(body);
        const result=await account.register({...body,cin,pan,reference:cin,emailVerified:true,plan:"Professional"},body.password);
        cookie(result.session);
        return send({active:true});
      }
      if(route==="/status") return send(store.status(String(body.tracking)));
      if(route==="/redeem") {
        const result=await account.redeem(String(body.token),body.password);
        if(!result.session)return send(result);
        cookie(result.session);
        return send({ok:true});
      }
      if(route==="/logout") {store.logout(session);cookie("");return send({ok:true});}
      if(route==="/login") {
        validate(deliver,"Email is not configured. Ask your administrator for a fresh private invitation.",503);
        const id=String(body.company),email=emailOf(body.email);
        const org=store.find(id);
        const client=org?.records && JSON.parse(org.records).people.some(p=>p.email===email && outsiders.includes(p.role));
        const next=client && store.loginLink(id,email);
        if(next) await invitation(next,origin,"email",production,deliver);
        return send({message:"If the account is active, check your email for a one-use link."});
      }
      if(route==="/platform" || route==="/review") {
        const actor=await identity(req,production);
        if(route==="/platform")return send({...store.platform(),mail:!!deliver});
        if(delivery==="email") validate(deliver,"Configure email first.",503);
        return send(await invitation(store.review(body.id,body.action,body.reason,actor),origin,delivery,production,deliver));
      }
      if(route==="/reminders"){
        const providers={};
        if(deliver)providers.email=job=>deliver(job.to,job.subject,job.text);
        if(env.HOMESPACE_WHATSAPP_WEBHOOK?.startsWith("https://")&&env.HOMESPACE_WHATSAPP_TOKEN){
          providers.whatsapp=async job=>{
            const response=await fetch(env.HOMESPACE_WHATSAPP_WEBHOOK,{method:"POST",redirect:"error",signal:AbortSignal.timeout(12000),
              headers:{"Content-Type":"application/json",Authorization:"Bearer "+env.HOMESPACE_WHATSAPP_TOKEN},
              body:JSON.stringify({to:job.to,text:job.text,idempotencyKey:job.key})});
            validate(response.ok);
          };
        }
        return send(await processReminders(store,session,body,providers));
      }
      if(route==="/bank")return send(await bank(store,session,body));
      if(route==="/books"){
        const {data,user}=store.auth(session);
        return send(books(data,user,body));
      }
      if(route==="/profit"){
        const {data,user}=store.auth(session);
        return send(report(data,user,body));
      }
      if(route==="/security")return send(store.security(session,body));
      if(route==="/document")return send(store.documentFile(session,body.id));
      if(route==="/export")return send({rows:store.exportRows(session,body.ids)});
      if(route==="/workspace")store.generateRent(session);
      if(route==="/workspace")return send({...account.workspace(session),mail:!!deliver,billing:!!stripe});
      if(route==="/action") {
        if(["invite","resend"].includes(body.action) && delivery==="email")validate(deliver,"Configure email first.",503);
        const result=store.mutate(session,{...body,passwordOnly:true});
        if(result.activated){
          if(!deliver)return send({message:"Account activated. The employee can sign in with their password."});
          try {
            await deliver(result.email,"Your HomeSpace account is active",
              "Your account at "+result.company+" is approved. Sign in with your work email and password.\n"+origin+"/company/login");
            return send({message:"Access approved. Activation email sent."});
          }catch{return send({message:"Access approved, but the activation email could not be delivered."});}
        }
        if(result.verify){
          const {data}=store.auth(session);
          const member=data.people.find(p=>p.email===result.email);
          const profile=member.profile||{};
          const details={"Employee ID":profile.employeeId,Company:result.company,Department:profile.department,
            Designation:profile.designation||member.role,Branch:data.branches.find(b=>b.id===member.branch)?.name,
            "Login email":member.email};
          result.welcome=["Welcome, "+member.name+"!",...Object.entries(details).filter(([,v])=>v).map(([k,v])=>k+": "+v)].join("\n");
        }
        const response=await invitation(result,origin,delivery,production,deliver);
        if(result.verify && response.failed){
          // Invalidate only the failed attempt, never a newer resend.
          store.db.prepare("DELETE FROM links WHERE digest=?").run(createHash("sha256").update(result.token).digest("hex"));
        }
        return send(response);
      }
      if(route==="/billing")return send({url:(await bill(store,session,origin)).url});
      validate(false,"Unknown service.",404);
    } catch(err) {
      res.statusCode=err.status || 500;
      send({message:err.status ? err.message : "Company service unavailable. Check server configuration."});
    }
  };
}

export default function companyPlugin(localMail) {
  return {name:"homespace-companies",configureServer(server) {
    const dir=join(homedir(),".homespace-companies");
    mkdirSync(dir,{recursive:true,mode:0o700});
    const store=companies(join(dir,"companies.sqlite"));
    const local=localMail?.();
    let deliver;
    if(local?.user && local?.password) {
      const transport=nodemailer.createTransport({host:"smtp.gmail.com",port:465,secure:true,
        connectionTimeout:10000,socketTimeout:15000,auth:{user:local.user,pass:local.password}});
      deliver=(to,subject,text)=>transport.sendMail(companyMessage(local.user,to,subject,text));
    }
    server.middlewares.use("/company-api",companyApi(store,{deliver}));
    server.httpServer?.once("close",()=>store.db.close());
  }};
}
