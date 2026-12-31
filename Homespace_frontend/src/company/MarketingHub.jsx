import {useState,useEffect} from "react";
import {request,rupees} from "./api";
import {useText} from "./language";

export function Preferences({user,save}){
  const t=useText();
  const prefs=user.reminders||{};
  return <details className="co-card"><summary>{t("Reminder preferences")}</summary>
    <form className="co-stack" onSubmit={e=>{
      e.preventDefault();
      const values=new FormData(e.currentTarget);
      save({action:"reminderPreferences",email:values.has("email"),whatsapp:values.get("whatsapp").trim()});
    }}>
      <small>{t("Choose how to receive visit and payment reminders. Clear both options to opt out.")}</small>
      <label className="hs-demo"><input name="email" type="checkbox" defaultChecked={prefs.email}/>{t("Email")} · {user.email}</label>
      <label>{t("My WhatsApp number (optional)")}<input type="tel" name="whatsapp" placeholder="+91…" pattern="\\+[1-9][0-9]{7,14}" defaultValue={prefs.whatsapp}/></label>
      <button>{t("Save preferences")}</button>
    </form>
  </details>;
}

export function ReminderDesk({branch,page,refresh}){
  const t=useText();
  const [queue,set]=useState([]);
  const [automatic,enable]=useState(false);
  const [error,report]=useState("");
  const [busy,wait]=useState(false);
  useEffect(()=>{
    let active=true;
    request("reminders",{branch}).then(result=>{if(active)set(result.queue);}).catch(e=>{if(active)report(e.message);});
    return ()=>{active=false;};
  },[branch]);
  const channel=page==="WhatsApp"?"whatsapp":"email";
  const jobs=queue.filter(j=>j.channel===channel);
  const ready=jobs.filter(j=>j.configured&&j.status==="Ready").slice(0,25);
  useEffect(()=>{
    if(!automatic)return;
    let active=true;
    let timer;
    async function run(){
      try{
        const {queue}=await request("reminders",{branch});
        if(!active)return;
        const keys=queue.filter(j=>j.channel===channel&&j.configured&&j.status==="Ready").slice(0,25).map(j=>j.key);
        const result=keys.length?await request("reminders",{branch,send:true,keys}):{queue};
        if(!active)return;
        set(result.queue);
        if(keys.length)await refresh();
        if(active)timer=setTimeout(run,60000);
      }catch(e){if(active){report(e.message);enable(false);}}
    }
    run();
    return ()=>{active=false;clearTimeout(timer);};
  },[automatic,branch,channel,refresh]);
  async function deliver(){
    if(!window.confirm(t("Send reminders to opted-in recipients?")+" ("+ready.length+")"))return;
    wait(true);
    try{set((await request("reminders",{branch,keys:ready.map(r=>r.key),send:true})).queue);}
    catch(e){report(e.message);}
    finally{await refresh();wait(false);}
  }
  return <section className="co-card"><h3>{t("Reminder queue")} · {jobs.length}</h3>
    <small>{t("Visits today and tomorrow. Invoices due in three days, today or seven days overdue.")}</small>
    {jobs.map(j=><div key={j.key} className="wf-line"><span>{t(j.subject)}</span>{t(j.configured?j.status:"Provider not configured")}</div>)}
    {error&&<p role="alert">{error}</p>}
    <label className="hs-demo"><input type="checkbox" checked={automatic} disabled={busy}
      onChange={e=>{if(!e.target.checked||window.confirm(t("Automatically send eligible reminders while this page stays open?")))enable(e.target.checked);}}/>
      {t("Auto-send while open")}</label>
    <button disabled={automatic||!ready.length||busy} onClick={deliver}>{t("Send queued reminders")} ({ready.length})</button>
  </section>;
}

export function CampaignSummary({rows}){
  const t=useText();
  const campaigns=rows.filter(r=>r.kind==="Campaigns");
  if(!campaigns.length)return null;
  return <section className="co-card staff-report"><h3>{t("Campaign performance")}</h3>
    <div><table><thead><tr>{["Campaign","Leads","Won","Conversion","Won value"].map(label=><th key={label}>{t(label)}</th>)}</tr></thead>
    <tbody>{campaigns.map(c=>{
      const leads=rows.filter(r=>r.kind==="Lead"&&r.campaign===c.id);
      const won=leads.filter(r=>r.state==="Won");
      return <tr key={c.id}><td>{c.title}</td><td>{leads.length}</td><td>{won.length}</td>
        <td>{leads.length?Math.round(100*won.length/leads.length)+"%":"—"}</td>
        <td>{rupees(won.reduce((total,r)=>total+(r.expected||r.cents||0),0))}</td></tr>;
    })}</tbody></table></div>
  </section>;
}
