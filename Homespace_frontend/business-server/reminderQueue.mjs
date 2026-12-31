import {randomUUID,createHash} from "node:crypto";
import {today,outsiders,validate} from "./companyRules.mjs";

export function reminderQueue(data,branch,day=today()){
  const recipients=new Map(data.people.filter(p=>p.branch===branch&&p.enabled&&!p.demo&&outsiders.includes(p.role)).map(p=>[p.id,p]));
  const queue=[];
  for(const r of data.rows){
    if(r.demo||r.branch!==branch||!r.due)continue;
    const visit=r.kind==="Visit"&&r.state==="Scheduled";
    if(!visit&&!(r.kind==="Invoice"&&r.state==="Due"))continue;
    const days=(Date.parse(r.due)-Date.parse(day))/86400000;
    if(!(visit?[0,1]:[3,0,-7]).includes(days))continue;
    const person=recipients.get(r.client);
    if(!person)continue;
    for(const channel of ["email","whatsapp"]){
      const to=channel==="email"?person.reminders?.email&&person.email:person.reminders?.whatsapp;
      if(!to)continue;
      const key=createHash("sha256").update(JSON.stringify([r.id,r.client,r.due,r.time,channel,day])).digest("hex");
      const subject=visit?"Site visit reminder":"Payment reminder";
      const text=visit?"Your visit is scheduled for "+r.due+" at "+r.time+" IST.":"Invoice due "+r.due+" · ₹"+(r.cents/100).toLocaleString("en-IN")+".";
      queue.push({key,channel,to,subject,text,status:data.reminderLog?.[key]?.status||"Ready"});
    }
  }
  return queue;
}

export async function processReminders(store,session,body,providers){
  const check=()=>{
    const {user,data,org}=store.auth(session);
    validate(user.role==="Admin"&&!user.readOnly&&Math.max(org.trialEnd,org.paidUntil)>Date.now()&&data.branches.some(b=>b.id===body.branch&&b.enabled!==false));
    return {data,org,user};
  };
  const list=()=>{
    const {data}=check();
    return reminderQueue(data,body.branch).map(({key,subject,channel,status})=>({key,subject,channel,status,configured:!!providers[channel]}));
  };
  if(body.send===true){
    validate(Array.isArray(body.keys)&&body.keys.length<=25);
    for(const key of new Set(body.keys)){
      const job=store.tx(()=>{
        const {data,org,user}=check();
        const item=reminderQueue(data,body.branch).find(j=>j.key===key&&j.status==="Ready");
        if(!item||!providers[item.channel])return;
        (data.reminderLog??={})[key]={status:"Processing",branch:body.branch,at:today()};
        data.activity.unshift({id:randomUUID(),branch:body.branch,actor:user.email,time:new Date().toISOString(),action:"Queued "+item.channel+" "+item.subject});
        store.persist(org,data);
        return {...item,text:org.name+" · "+item.text};
      });
      if(!job)continue;
      let status="Submitted";
      try{await providers[job.channel](job);}catch{status="Check provider";}
      store.tx(()=>{
        const org=store.find(store.auth(session).org.id);
        const data=JSON.parse(org.records);
        data.reminderLog[key].status=status;
        store.persist(org,data);
      });
    }
  }
  return {queue:list()};
}
