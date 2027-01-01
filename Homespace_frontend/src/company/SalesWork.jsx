import LocalBrief from "./LocalBrief";
import {useState} from "react";
import {FormButton} from "./Organization";
import {rupees} from "./api";
import {today} from "../../business-server/companyRules.mjs";
import {connected} from "../../business-server/calling.mjs";
import Paged from "./Paged";

const note=(name,label,required=true)=><label>{label}<textarea name={name} rows={3} required={required} maxLength={800}/></label>;
export function WorkForm({save,branch,op,label,id,ids,children}){
  return <FormButton label={label} submit={label} save={save} build={v=>({...v,action:"salesWork",branch,op,id,ids})}>{children}</FormButton>;
}
export function CampaignButton({save,branch,picked}){
  return <WorkForm {...{save,branch}} op="campaign" ids={picked} label="Create calling campaign">
    <small>{picked.length} selected leads · Existing assignments stay in place. No automated calls.</small>
    <label>Campaign name<input name="name" required maxLength={80}/></label>
    <div className="co-fields">
      <label>Start<input name="start" type="date" required defaultValue={today()}/></label>
      <label>End<input name="end" type="date" required min={today()}/></label>
    </div>
    {note("script","Talking points")}
  </WorkForm>;
}
export default function SalesWork({data,user,page,branch,staff,manage,save,go,leads,calls,due,launch,editable,name,now,hideDemo}){
  const [month,setMonth]=useState(now.slice(0,7));
  const [day,setDay]=useState(now.slice(0,10));
  const form=(op,label,body,id)=>editable&&<WorkForm {...{op,label,save,branch,id}}>{body}</WorkForm>;
  if(page==="Calling campaigns")return <>
    <div className="dial-tools"><h3>Calling campaigns · {data.campaigns.length}</h3>
      <button className="co-primary" onClick={()=>go("Calling desk")}>Open calling desk</button></div>
    <small>{manage?"Select live leads on the calling desk to create a campaign. ":""}Filter the calling desk by campaign during its active dates.</small>
    <Paged items={data.campaigns} empty="No campaigns for your leads.">{part=><div className="co-grid">{part.map(c=>{
      const history=calls.filter(r=>r.campaign===c.id);
      const state=c.closed?"Closed":c.end<today()?"Ended":c.start>today()?"Scheduled":"Active";
      return <article className="co-card" key={c.id}>
        <small>{state} · {c.start} – {c.end}</small><h3>{c.name}</h3>
        <strong>{new Set(history.map(r=>r.lead)).size} / {c.ids.length} leads attempted</strong>
        <p>{history.length} calls · {history.filter(r=>connected.includes(r.outcome)).length} connected</p><p>{c.script}</p>
        {!c.closed&&c.end>=today()&&(data.manager||user.id===c.by)&&form("close","Close campaign",<p>Stop tracking new calls for {c.name}?</p>,c.id)}
      </article>;
    })}</div>}</Paged>
  </>;
  if(page==="Leaderboard"){
    const ranking=staff.map(p=>{
      const log=calls.filter(c=>c.by===p.id&&today(Date.parse(c.time)).startsWith(month));
      const wins=data.leads.filter(r=>r.assignee===p.id&&r.state==="Won"&&r.wonOn?.startsWith(month)&&(!hideDemo||!r.demo));
      const goal=data.targets.find(t=>t.employee===p.id&&t.month===month);
      return {...p,goal,wins:wins.length,value:wins.reduce((v,r)=>v+(r.expected||0),0),attempts:log.length,answers:log.filter(c=>connected.includes(c.outcome)).length};
    }).sort((a,b)=>b.wins-a.wins||b.answers-a.answers||a.name.localeCompare(b.name));
    return <>
      <div className="dial-tools"><h3>Monthly leaderboard</h3><input type="month" aria-label="Ranking month" value={month} onChange={e=>setMonth(e.target.value||today().slice(0,7))}/>
        {data.manager&&form("goal","Set monthly target",<>
          <label>Employee<select name="employee" required defaultValue=""><option value="">Select employee</option>{staff.filter(p=>!p.demo).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label>Month<input name="month" type="month" min={today().slice(0,7)} defaultValue={month} required/></label>
          <label>Deals to win<input type="number" name="deals" min="1" max="10000" required/></label>
          <label>Expected value (₹)<input type="number" name="value" min="0" defaultValue="0"/></label>
          <small>Replaces any target for this employee and month.</small>
        </>)}
      </div>
      <small>Ranked by dated wins, then connected calls. Value uses expected deal amounts. Older wins without dates are excluded. Rankings cover visible staff only.</small>
      <div className="dial-table"><table><thead><tr>{["Rank","Employee","Wins / target","Expected value / target","Calls","Connected"].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>
        {ranking.map((p,i)=><tr key={p.id}><td>{i+1}</td><td>{p.name}{p.demo&&" · Demo"}</td><td>{p.wins} / {p.goal?.deals||"—"} {p.goal&&<progress value={p.wins} max={p.goal.deals}/>}</td>
          <td>{rupees(p.value)} / {p.goal?.cents?rupees(p.goal.cents):"—"}</td><td>{p.attempts}</td><td>{p.answers}</td></tr>)}
      </tbody></table></div>
    </>;
  }
  if(page==="Escalations"){
    const overdue=leads.filter(due).sort((a,b)=>a.callback.localeCompare(b.callback));
    return <><h3>Missed callbacks · {overdue.length}</h3><small>Overdue callbacks appear here automatically. Recording a new outcome clears the escalation.</small>
      <Paged items={overdue} empty="All callbacks are up to date.">{part=><div className="dial-list">{part.map(r=><article key={r.id} className="dial-event">
        <strong>{r.title}{r.demo&&" · Demo"} · {name(r.assignee)}</strong><small>Due {r.callback.replace("T"," ")} IST</small>
        {r.escalation&&<p>{r.escalation.by} · {r.escalation.note}</p>}
        <div className="dial-tools">{manage&&form("escalate",r.escalation?"Update instruction":"Escalate",note("note","Instructions for assigned employee"),r.id)}
        {editable&&(r.number||r.demo)&&<button onClick={()=>launch("recordCall",r)}>{r.demo?"Practice":"Call now"}</button>}</div>
      </article>)}</div>}</Paged></>;
  }
  if(page!=="Daily reports")return null;
  const reports=data.reports.filter(r=>!day||r.day===day);
  return <>
    <div className="dial-tools"><h3>Daily work reports</h3><input type="date" aria-label="Report date" value={day} onChange={e=>setDay(e.target.value)}/>
      <button onClick={()=>setDay("")}>All dates</button>
      {user.role!=="Admin"&&form("report","Submit report",<>
        <label>Working day<input type="date" name="day" required defaultValue={day||today()} min={today(Date.parse(now+":00+05:30")-6*86400000)} max={today()}/></label>
        {note("work","Work completed")}{note("blockers","Blockers (optional)",false)}{note("plan","Next working day")}
        <small>Includes live call totals at submission. One report per branch per day.</small>
      </>)}
    </div>
    <Paged items={reports} empty="No reports for this selection.">{part=><div className="co-grid">{part.map(r=><article key={r.id} className="co-card">
      <small>{r.day} · {r.review?"Reviewed":"Awaiting review"}</small><h3>{r.name}</h3>
      <strong>{r.calls} calls · {r.connected} connected</strong><p>{r.work}</p>
      {r.blockers&&<p>Blockers · {r.blockers}</p>}<p>Next · {r.plan}</p>
      <LocalBrief label="Summarise daily performance" task="Summarise the reported activities and outstanding work without evaluating the employee." facts={{calls:r.calls,connected:r.connected,work:r.work,plan:r.plan,blockers:r.blockers}}/>
      {r.review?<p>{r.reviewer} · {r.review}</p>:manage&&user.id!==r.employee&&form("review","Review report",note("review","Feedback"),r.id)}
    </article>)}</div>}</Paged>
  </>;
}
