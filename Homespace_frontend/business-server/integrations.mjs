import Stripe from "stripe";
import nodemailer from "nodemailer";
import { check } from "./store.mjs";

const env=process.env;
const stripe=env.BUSINESS_STRIPE_KEY?.startsWith("sk_test_") ? new Stripe(env.BUSINESS_STRIPE_KEY) : null;
export const connections = {
  checkout:!!stripe,
  email:!!(env.BUSINESS_SMTP_HOST && env.BUSINESS_SMTP_USER && env.BUSINESS_SMTP_PASSWORD),
  whatsapp:!!(env.BUSINESS_WA_PHONE_ID && env.BUSINESS_WA_TOKEN && env.BUSINESS_WA_VERSION && env.BUSINESS_WA_TEMPLATE),
  plans:!!(stripe && env.BUSINESS_MONTHLY_PRICE)
};

export async function integrate(route,body,store,email) {
  const {db,get,write,event}=store;
  const row=get(body.id);
  check(row,"Record missing.",404);
  if(route==="checkout" || route==="subscription") {
    const recurring=route==="subscription";
    check(recurring?connections.plans:stripe,"Connect a Stripe test account first.",503);
    check(recurring ? row.kind==="Company" : ["Invoice","Rent"].includes(row.kind) && ["Due","Issued"].includes(row.status));
    const existing=db.prepare("SELECT id FROM checkout WHERE recordId=? AND state IN ('open','paid')").get(row.id);
    if(existing) return {id:existing.id};
    const item=recurring ? {price:env.BUSINESS_MONTHLY_PRICE,quantity:1} :
      {price_data:{currency:"inr",unit_amount:Math.round(row.amount*100),product_data:{name:row.kind+" #"+row.id}},quantity:1};
    const origin="http://localhost:5173/superadmin";
    const session=await stripe.checkout.sessions.create({
      mode:recurring?"subscription":"payment",line_items:[item],success_url:origin,cancel_url:origin,
      ...(recurring?{}:{payment_intent_data:{receipt_email:email}})
    },{idempotencyKey:"hs-"+route+"-"+row.id+"-"+row.revision});
    check(get(row.id)?.revision===row.revision,"Record changed, refresh.",409);
    db.prepare("INSERT OR IGNORE INTO checkout VALUES(?,?,?,?,?)").run(session.id,row.id,row.revision,session.amount_total,"open");
    return {id:session.id,url:session.url};
  }
  if(route==="verify") {
    check(stripe,"Connect a test account.",503);
    const saved=db.prepare("SELECT * FROM checkout WHERE recordId=? ORDER BY rowid DESC LIMIT 1").get(row.id);
    check(saved,"Start a checkout first.",400);
    const session=await stripe.checkout.sessions.retrieve(saved.id);
    if(session.payment_status==="paid" && saved.state==="open") write(()=>{
      check(get(row.id).revision===saved.revision && session.amount_total===saved.amount,"Review this payment manually.",409);
      db.prepare("UPDATE checkout SET state='paid' WHERE id=?").run(saved.id);
      if(row.kind!=="Company") db.prepare("UPDATE records SET status='Paid',revision=revision+1 WHERE id=?").run(row.id);
      event(row.id,email,row.kind==="Company"?"Subscription checkout confirmed":"Test payment confirmed");
    });
    if(session.status==="expired" && saved.state==="open") write(()=>{
      db.prepare("UPDATE checkout SET state='expired' WHERE id=?").run(saved.id);
      db.prepare("UPDATE records SET revision=revision+1 WHERE id=?").run(row.id);
    });
    return {message:session.status+" · "+session.payment_status,url:session.url};
  }
  check(body.consent===true && row.dueDate && ["Task","Ticket","Lead","Invoice","Rent"].includes(row.kind));
  const to=String(body.to||"").trim();
  if(route==="email") {
    check(connections.email,"SMTP is not configured.",503);
    check(/^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(to),"Check email.",400);
    const smtp=nodemailer.createTransport({host:env.BUSINESS_SMTP_HOST,port:465,secure:true,auth:{user:env.BUSINESS_SMTP_USER,pass:env.BUSINESS_SMTP_PASSWORD}});
    await smtp.sendMail({from:env.BUSINESS_SMTP_USER,to,subject:"HomeSpace reminder",text:"A reminder for your "+row.kind.toLowerCase()+" on "+row.dueDate+". Contact your property team for details."});
  } else {
    check(route==="whatsapp" && connections.whatsapp,"WhatsApp templates are not configured.",503);
    check(/^\d{8,15}$/.test(to),"Include country code and digits only.",400);
    const result=await fetch("https://graph.facebook.com/"+env.BUSINESS_WA_VERSION+"/"+env.BUSINESS_WA_PHONE_ID+"/messages",{
      method:"POST",headers:{Authorization:"Bearer "+env.BUSINESS_WA_TOKEN,"Content-Type":"application/json"},
      body:JSON.stringify({messaging_product:"whatsapp",to,type:"template",template:{name:env.BUSINESS_WA_TEMPLATE,language:{code:env.BUSINESS_WA_LANGUAGE||"en_US"},components:[{type:"body",parameters:[{type:"text",text:row.dueDate}]}]}})});
    check(result.ok,"WhatsApp rejected this request.",502);
  }
  event(row.id,email,"Reminder submitted · "+route);
  return {message:"Reminder submitted."};
}
