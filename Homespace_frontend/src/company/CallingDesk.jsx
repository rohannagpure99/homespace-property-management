import LocalBrief from "./LocalBrief";
import {Timer,CallTools} from "./CallTools";
import SalesWork,{CampaignButton} from "./SalesWork";
import {useState,useEffect} from "react";
import {Phone,PhoneCall,Users,History,ChartColumn,Clock3,Target,ArrowRight} from "lucide-react";
import Papa from "papaparse";
import {outcomes,ended,retry,connected,rules} from "../../business-server/calling.mjs";
import {today} from "../../business-server/companyRules.mjs";
import {FormDialog} from "./Organization";
import {rupees} from "./api";
import {useText} from "./language";
import Paged from "./Paged";
import "./calling.css";

const india=()=>new Date(Date.now()+19800000).toISOString().slice(0,16);
const stamp=value=>new Date(value).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"});
const dateTime=v=>v?.replace("T"," ");
const mask=n=>n?"•••• "+n.slice(-4):"";
const tabs=[["Calling desk",PhoneCall],["Teams & targets",Users],["Call history",History],["Sales performance",ChartColumn]];
const agents=p=>["Agent","Telecaller"].includes(p.role);
function Options({items}){
  return items.map(p=><option key={p.id} value={p.id}>{p.name||p.title}</option>);
}
function Setup({team,staff}){
  return <>
    <div className="co-fields">
      <label>Team name<input required name="name" maxLength={70} defaultValue={team?.name}/></label>
      <label>Daily calls per person<input type="number" required name="target" min="1" max="1000" defaultValue={team?.target||40}/></label>
      <label>Team leader<select name="leader" required defaultValue={team?.leader||""}><option value="">Select leader</option><Options items={staff.filter(p=>p.role==="Team Leader")}/></select></label>
    </div>
    <strong>Agents and telecallers</strong>
    {staff.filter(agents).map(p=><label className="dial-check" key={p.id}><input type="checkbox" name="members" value={p.id} defaultChecked={team?.members.includes(p.id)}/>{p.name} · {p.role}</label>)}
    <small>Invite and approve employees under Organization first. Each member can join one team per branch.</small>
  </>;
}
function Routing({teams,staff,importing,parsed,setParsed}){
  const [key,team]=useState(teams[0]?.id);
  const [method,setMethod]=useState("Round robin");
  const [error,report]=useState("");
  async function read(file){
    setParsed([]);report("");
    if(!file)return;
    if(file.size>256000)return report("Use a CSV under 250 KB.");
    const result=Papa.parse(await file.text(),{header:true,skipEmptyLines:"greedy",transformHeader:k=>k.trim().toLowerCase()});
    if(result.errors.length||result.data.length>100||!result.data.length||result.data.some(r=>!r.name||!r.phone))return report("Use 1–100 rows with name and phone columns.");
    setParsed(result.data.map(({name,phone,budget,location,priority})=>({name,phone,budget,location,priority})));
  }
  return <>
    <label>Team<select name="team" value={key} onChange={e=>team(e.target.value)} required><Options items={teams}/></select></label>
    <label>Distribution<select name="rule" value={method} onChange={e=>setMethod(e.target.value)}>{rules.filter(r=>!importing||r!=="Property").map(r=><option key={r}>{r}</option>)}</select></label>
    {method==="Manual"&&<label>Assign to<select name="assignee" required><Options items={staff.filter(p=>teams.find(t=>t.id===key)?.members.includes(p.id))}/></select></label>}
    {method==="Location"&&<small>Matches the lead location with cities and areas in employee profiles.</small>}
    {method==="Checked in"&&<small>Only staff checked in at this branch and off break are eligible.</small>}
    {importing&&<>
      <label>CSV file<input type="file" accept=".csv" required onChange={e=>read(e.target.files[0])}/></label>
      <small>Columns: name, phone, location, budget, priority. Only import contacts you have permission to call.</small>
      {error&&<p role="alert">{error}</p>}
      {!!parsed.length&&<strong>{parsed.length} leads ready for validation</strong>}
      {parsed.slice(0,5).map((r,i)=><span key={i}>{r.name} · {mask(r.phone)}</span>)}
    </>}
    <small>If validation fails, no assignments are saved.</small>
  </>;
}
function CallForm({lead,staff,properties,calls,manage,user}){
  const [outcome,change]=useState("");
  const [agent,assign]=useState("");
  const [appointment,book]=useState(false);
  const [notes,note]=useState("");
  const visit=outcome==="Site visit requested";
  const canSchedule=lead.linked&&(agent||staff.some(p=>p.role==="Agent"&&p.id===lead.assignee))&&user.role!=="Telecaller";
  const matches=properties.filter(p=>!!p.demo===!!lead.demo).map(p=>({...p,score:
    Number(!!lead.location&&[p.city,p.location].some(v=>v&&lead.location.toLowerCase().includes(v.toLowerCase())))+
    Number(!!lead.cents&&p.cents>0&&p.cents<=lead.cents)})).sort((a,b)=>b.score-a.score);
  const candidates=matches.filter(p=>p.state==="Available").slice(0,5).map(p=>({title:p.title,city:p.city,area:p.location,price:rupees(p.cents)}));
  const last=calls.filter(c=>c.lead===lead.id).slice(0,3);
  return <>
    <div className="dial-profile"><div><strong>{lead.priority} · {lead.location||"Location pending"}</strong>
      <small>{lead.cents?rupees(lead.cents):"Budget pending"} · {lead.state}</small></div>
      {lead.number?<a className="dial-link" href={"tel:"+lead.number}><Phone size={16}/> Call {mask(lead.number)}</a>:<b>Demo · dialling off</b>}</div>
    <details><summary>Sales assistant · local AI</summary>
      <LocalBrief label="Suggest next steps" task="Suggest a follow-up question for this real estate lead." facts={{stage:lead.state,priority:lead.priority,last:last.map(c=>c.outcome)}}/>
      {!!candidates.length&&<LocalBrief label="Recommend properties" task="Recommend up to two suitable available properties. Explain any budget or location gaps." facts={{budget:lead.cents?rupees(lead.cents):null,location:lead.location,candidates}}/>}
    </details>
    <Timer/>
    {lead.escalation&&<p className="co-notice">{lead.escalation.by} · {lead.escalation.note}</p>}
    <small>Use your device dialler. Record the outcome manually after the call. Times are in IST.</small>
    <div className="co-fields">
      <label>Call outcome<select name="outcome" required value={outcome} onChange={e=>{change(e.target.value);book(false);}}><option value="">Select outcome</option>{outcomes.map(o=><option key={o}>{o}</option>)}</select></label>
      <label>Priority<select name="priority" defaultValue={lead.priority}>{["Hot","Warm","Cold"].map(o=><option key={o}>{o}</option>)}</select></label>
      {!ended.includes(outcome)&&<>
        <label>Property interest<select name="property" defaultValue={lead.property||""}><option value="">No change</option>{matches.map(p=><option key={p.id} value={p.id}>{p.title} · {rupees(p.cents)}{p.score===2?" · Budget & area match":""}</option>)}</select></label>
        <label>Callback (IST)<input type="datetime-local" name="callback" required={retry.includes(outcome)} min={india()} defaultValue={lead.callback>india()?lead.callback:""}/></label>
        {manage&&!lead.demo&&<label>Hand off to agent<select name="agent" value={agent} onChange={e=>{assign(e.target.value);book(false);}}><option value="">Keep assigned staff</option><Options items={staff.filter(p=>p.role==="Agent")}/></select></label>}
      </>}
    </div>
    {visit&&(canSchedule?<><label className="dial-check"><input type="checkbox" checked={appointment} onChange={e=>book(e.target.checked)}/>Schedule confirmed visit</label>
      {appointment&&<label>Visit time (IST)<input required type="datetime-local" name="visit" min={india()}/></label>}</>:<small>Saved as a visit request. An agent needs a linked customer account to schedule it.</small>)}
    {ended.includes(outcome)&&<strong>This closes the lead as lost.{["Do not call","Wrong number"].includes(outcome)&&" This phone number will be blocked across the company calling desk."}</strong>}
    <label>{ended.includes(outcome)?"Reason":"Call notes"}<textarea required name="note" rows={3} maxLength={800} value={notes} onChange={e=>note(e.target.value)} placeholder="Requirements, objections and agreed next steps"/></label>
    {outcome&&<small>Suggested next step · {retry.includes(outcome)?"Agree a callback time or schedule a retry.":ended.includes(outcome)?"Document the reason and end follow-up.":visit?"Confirm the property and visit time with the agent.":"Confirm location, budget and preferred viewing date."}</small>}
    {!!lead.transfers?.length&&<details><summary>Assignment history</summary>{lead.transfers.map((r,i)=><p key={i}>{stamp(r.time)} · {r.by} → {staff.find(p=>p.id===r.to)?.name||"Former staff"}</p>)}</details>}
    {!!last.length&&<details><summary>Recent calls ({last.length})</summary>{last.map(c=><p key={c.id}>{stamp(c.time)} · {c.outcome} · {c.note}</p>)}</details>}
  </>;
}

export default function CallingDesk({data,...props}){
  if(!data)return <p>Choose an active sales branch.</p>;
  return <Desk {...props} data={data}/>;
}

function Desk({page,branch,user,data,save,hideDemo,rows,go}){
  const t=useText();
  const [campaignId,setCampaign]=useState("");
  const campaigns=data.campaigns.filter(c=>!c.closed&&c.start<=today()&&c.end>=today());
  const campaign=campaigns.find(c=>c.id===campaignId);
  const [query,search]=useState("");
  const [filter,filterBy]=useState("");
  const [person,select]=useState("");
  const [picked,pick]=useState([]);
  const [dialog,show]=useState(null);
  const [error,report]=useState("");
  const [busy,wait]=useState(false);
  const [parsed,setParsed]=useState([]);
  const [period,range]=useState("1");
  const [now,tick]=useState(india);
  useEffect(()=>{const id=setInterval(()=>tick(india()),30000);return ()=>clearInterval(id);},[]);
  const manage=data.manager||user.role==="Team Leader";
  const editable=!user.readOnly;
  const visible=r=>!hideDemo||!r.demo;
  const calls=data.calls.filter(visible);
  const staff=data.staff.filter(visible);
  const teams=data.teams.filter(visible);
  const liveTeams=teams.filter(t=>!t.demo);
  const name=id=>staff.find(p=>p.id===id)?.name||"Unassigned";
  const properties=rows.filter(r=>r.branch===branch&&r.kind==="Property");
  const daily=calls.filter(c=>today(Date.parse(c.time))===now.slice(0,10));
  const leads=data.leads.filter(r=>visible(r)&&!["Lost","Won"].includes(r.state)&&!r.stop);
  const due=r=>r.callback&&r.callback<=now;
  const eligible=r=>!!(r.demo||r.number);
  const matches=(...words)=>words.join(" ").toLowerCase().includes(query.trim().toLowerCase());
  const queue=leads.filter(r=>(!campaign||campaign.ids.includes(r.id))&&(!person||r.assignee===person)&&matches(r.title,r.location,name(r.assignee),r.number)&&
    (!filter||(filter==="Due"?due(r):filter==="Callbacks"?r.callback:filter==="Visits"?r.visitRequested:r.priority===filter)))
    .sort((a,b)=>Number(!!due(b))-Number(!!due(a))||String(a.callback||a.due).localeCompare(String(b.callback||b.due)));
  const attempted=new Set(daily.map(c=>c.lead));
  const next=queue.filter(r=>eligible(r)&&(due(r)||!r.callback&&!attempted.has(r.id))).sort((a,b)=>Number(!!a.demo)-Number(!!b.demo));
  const history=calls.filter(c=>(!person||c.by===person)&&matches(c.title,c.author,c.note,c.outcome));
  const since=today(Date.parse(now+":00+05:30")-(Number(period)-1)*86400000);
  const periodCalls=calls.filter(c=>today(Date.parse(c.time))>=since);
  const close=()=>{show(null);report("");setParsed([]);};
  const launch=(action,item)=>{report("");show({action,item});};
  const active=dialog?.item;
  const action=dialog?.action;
  const call=action==="recordCall";
  const importing=action==="importLeads";
  const setup=action==="saveTeam";
  async function submit(e){
    e.preventDefault();
    if(busy)return;
    const form=new FormData(e.currentTarget);
    const again=e.nativeEvent.submitter?.value==="next";
    const upcoming=next.find(r=>r.id!==active?.id);
    const input={...Object.fromEntries(form),action,branch};
    if(setup){input.team=active?.id;input.members=form.getAll("members");}
    else if(call)input.id=active.id;
    else if(importing)input.items=parsed;
    else input.ids=picked;
    wait(true);
    try{
      if(await save(input,report)){
        close();pick([]);
        if(again&&upcoming)launch("recordCall",upcoming);
      }
    }finally{wait(false);}
  }
  const desk=["Overview","Calling desk"].includes(page);
  const historyPage=page==="Call history";
  return <section className="dial">
    <div className="dial-tabs">{tabs.filter(([title])=>manage||title!=="Teams & targets").map(([title,Icon])=>
      <button key={title} aria-pressed={page===title||desk&&title==="Calling desk"} onClick={()=>go(title)}><Icon size={16}/>{t(title)}</button>)}</div>
    {!hideDemo&&(teams.some(t=>t.demo)||leads.some(r=>r.demo)||calls.some(c=>c.demo))&&<aside className="co-notice">Includes demo activity. Practice calls never dial. Turn off “Show demo records” for live totals.</aside>}
    <div className="dial-stats">{[["Open leads",leads.length],["Calls today",daily.length],["Connected",daily.filter(c=>connected.includes(c.outcome)).length],["Callbacks due",leads.filter(due).length]].map(([k,v])=><article key={k}><small>{t(k)}</small><strong>{v}</strong></article>)}</div>
    {desk&&teams.filter(team=>team.members.includes(user.id)).map(team=><div key={team.id} className="dial-tools"><Target size={18}/><strong>{team.name}</strong> · Daily target <progress max={team.target} value={daily.length}/> {daily.length} / {team.target}</div>)}
    <SalesWork {...{data,user,page,branch,staff,manage,save,go,leads,calls,due,launch,editable,name,now,hideDemo}}/>
    {page==="Teams & targets"&&<>
      <div className="dial-tools"><h3>Branch teams · {teams.length}</h3>{data.manager&&editable&&<button className="co-primary" onClick={()=>launch("saveTeam")}>+ New team</button>}</div>
      {!liveTeams.length&&<p className="co-card">Invite a Team Leader and at least one Telecaller or Agent, then create a team.</p>}
      <div className="co-grid">{teams.map(team=><article className="co-card" key={team.id}>
        <h3>{team.name}{team.demo&&" · Demo"}</h3><p>Leader · {name(team.leader)}</p><strong><Target size={16}/> {team.target} calls per person daily</strong>
        {team.members.map(id=><div className="dial-member" key={id}><span>{name(id)}</span><small>{staff.find(p=>p.id===id)?.present?"Checked in":"Off shift"} · {daily.filter(c=>c.by===id).length} calls</small></div>)}
        {!team.demo&&data.manager&&editable&&<button onClick={()=>launch("saveTeam",team)}>Edit team</button>}
      </article>)}</div>
    </>}
    {page==="Sales performance"&&<>
      <div className="dial-tools"><h3>Call performance</h3><select aria-label="Reporting period" value={period} onChange={e=>range(e.target.value)}><option value="1">Today</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select></div>
      <small>Self-reported calls · targets use calendar days. Connection rate includes calls answered by the customer.</small>
      <div className="dial-table"><table><thead><tr>{["Employee","Calls","Connected","Rate","Interested","Visit requests","Target progress"].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{[...staff,...(user.role==="Admin"?[user]:[])].map(p=>({p,list:periodCalls.filter(c=>c.by===p.id)})).sort((a,b)=>b.list.length-a.list.length).map(({p,list})=>{
          const goal=teams.find(team=>team.members.includes(p.id))?.target*Number(period);
          const answered=list.filter(c=>connected.includes(c.outcome)).length;
          return <tr key={p.id}><td>{p.name}{p.demo&&" · Demo"}</td><td>{list.length}</td><td>{answered}</td><td>{list.length?Math.round(100*answered/list.length)+"%":"—"}</td><td>{list.filter(c=>c.outcome==="Interested").length}</td><td>{list.filter(c=>c.outcome==="Site visit requested").length}</td><td>{goal?<>{list.length} / {goal} <progress max={goal} value={list.length}/></>:"—"}</td></tr>;
        })}</tbody></table></div>
    </>}
    {(desk||historyPage)&&<>
      <div className="dial-tools">
        <input type="search" aria-label="Search calls" value={query} onChange={e=>search(e.target.value)} placeholder="Search customer or staff"/>
        {manage&&<select aria-label="Employee" value={person} onChange={e=>select(e.target.value)}><option value="">All staff</option><Options items={staff}/></select>}
        {desk&&<select aria-label="Call queue" value={filter} onChange={e=>filterBy(e.target.value)}><option value="">All open leads</option><option value="Due">Callbacks due</option><option value="Callbacks">All callbacks</option><option value="Visits">Visit requests</option>{["Hot","Warm","Cold"].map(p=><option key={p}>{p}</option>)}</select>}
        {desk&&!!campaigns.length&&<select aria-label="Calling campaign" value={campaign?.id||""} onChange={e=>{setCampaign(e.target.value);pick([]);}}><option value="">All campaigns</option><Options items={campaigns}/></select>}
        {desk&&editable&&<button className="co-primary" disabled={!next.length} onClick={()=>launch("recordCall",next[0])}><Phone size={16}/> Call next</button>}
      </div>
      {desk&&campaign&&<p className="co-notice">{campaign.name} · {campaign.script}</p>}
      {desk&&manage&&editable&&<div className="dial-tools">
        {!!picked.length&&<CampaignButton branch={branch} picked={picked} save={async (...args)=>{const ok=await save(...args);if(ok)pick([]);return ok;}}/>}
        <button onClick={()=>go("Calling campaigns")}>Campaigns</button>
        <button disabled={!picked.length||!liveTeams.length} onClick={()=>launch("routeLeads")}>Distribute ({picked.length})</button>
        <button onClick={()=>pick(picked.length?[]:queue.filter(r=>!r.demo&&r.number).slice(0,100).map(r=>r.id))}>{picked.length?"Clear selection":"Select up to 100"}</button>
        {data.manager&&<button disabled={!liveTeams.length} onClick={()=>launch("importLeads")}>Import CSV</button>}
        {!liveTeams.length&&data.manager&&<button onClick={()=>go("Teams & targets")}>Create a team to distribute leads <ArrowRight size={14}/></button>}
      </div>}
      {desk&&<><small>Due callbacks come first. Call next skips future callbacks and leads already called today. Device dialler · times in IST.</small>
        <Paged items={queue} empty="No open leads match this queue.">{part=><div className="dial-list">{part.map(r=><div className="dial-row" key={r.id}>
          <div>{manage&&editable&&!r.demo&&r.number&&<input type="checkbox" aria-label={"Select "+r.title} checked={picked.includes(r.id)} disabled={picked.length>=100&&!picked.includes(r.id)} onChange={e=>pick(e.target.checked?[...picked,r.id]:picked.filter(id=>id!==r.id))}/>}<span><strong>{r.title}</strong><small>{r.demo?"Demo":mask(r.number)||"No phone"} · {r.location||r.source}</small></span></div>
          <span><b data-heat={r.priority}>{r.priority}</b><small>{r.visitRequested?"Visit requested":r.state}</small></span>
          <span>{name(r.assignee)}<small className={due(r)?"dial-due":""}><Clock3 size={13}/> {dateTime(r.callback)||r.due}</small></span>
          <button disabled={!editable||!eligible(r)} onClick={()=>launch("recordCall",r)}><Phone size={15}/> {r.demo?"Practice":"Call"}</button>
        </div>)}</div>}</Paged></>}
      {historyPage&&<small>On-device AI drafts use call notes only. The timer is manual. No audio is recorded.</small>}
      {historyPage&&<Paged items={history} empty="No calls recorded yet.">{part=><div className="dial-list">{part.map(c=><article className="dial-event" key={c.id}>
        <strong>{c.title} · {c.outcome}</strong><small>{c.author} · {stamp(c.time)} IST {c.demo&&"· Demo"}</small><p>{c.note}</p>{c.callback&&<small>Callback · {dateTime(c.callback)}</small>}
        <CallTools call={c}/>
      </article>)}</div>}</Paged>}
    </>}
    {dialog&&<FormDialog key={active?.id||action} title={call?active.title:setup?active?"Edit team":"New team":importing?"Import leads":"Distribute leads"} close={close} error={error}>
      {cancel=><form onSubmit={submit}><div className="hs-form-content dial-form">
        {setup?<Setup team={active} staff={staff.filter(p=>!p.demo)}/>:call?<CallForm {...{staff,properties,calls,manage,user}} lead={active}/>:<Routing {...{teams:liveTeams,staff,importing,parsed,setParsed}}/>}
      </div><footer><button type="button" disabled={busy} onClick={cancel}>Cancel</button>
        <button disabled={busy||importing&&!parsed.length} className="co-primary">{call?"Save call":setup?"Save team":importing?"Import":"Distribute"}</button>
        {call&&next.some(r=>r.id!==active.id)&&<button disabled={busy} value="next">Save & next</button>}
      </footer></form>}
    </FormDialog>}
  </section>;
}
