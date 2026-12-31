import {useEffect,useState} from "react";
import {request} from "./api";
import {useText} from "./language";
import Paged from "./Paged";

export function Approvals({items,go}){
  const t=useText();
  return <section className="co-card"><h3>{t("Awaiting approval")} · {items.length}</h3>
    <Paged items={items} empty="No outstanding items.">{part=><div>{part.map(r=>
      <div className="wf-line" key={r.id}><span>{r.name}<small>{t(r.title)}</small></span>
        <button onClick={()=>go(r.page)}>{t("Review")} →</button></div>)}</div>}</Paged>
  </section>;
}

export function Security({data,refresh}){
  const t=useText();
  const [info,set]=useState(null);
  const [message,notify]=useState("");
  const [busy,wait]=useState(false);
  const [filter,search]=useState("");
  const admin=data.user.role==="Admin";
  useEffect(()=>{
    let live=true;
    request("security").then(v=>{if(live)set(v);}).catch(e=>{if(live)notify(e.message);});
    return ()=>{live=false;};
  },[data.version]);
  async function action(input){
    wait(true);
    try{
      set(await request("security",{...input,version:data.version}));
      await refresh();
      notify(t("Saved successfully."));
    }catch(e){notify(e.message);}
    finally{wait(false);}
  }
  const audit=data.activity.filter(r=>[r.actor,r.action,r.time].join(" ").toLowerCase().includes(filter.trim().toLowerCase()));
  return <fieldset disabled={busy} className="hs-security">
    {message&&<p role="status">{message}</p>}
    {info&&<section className="co-card"><h3>{t("Active sessions")} · {info.sessions.length}</h3>
      {info.sessions.map(s=><div key={s.id} className="wf-line"><span>{s.name}<small>{t("Expires")} · {new Date(s.expires).toLocaleString()}</small></span>
        {s.current?<strong>{t("This device")}</strong>:<button onClick={()=>window.confirm(t("Sign out this session?"))&&action({op:"revoke",id:s.id})}>{t("Sign out")}</button>}
      </div>)}
    </section>}
    {admin&&info&&<section className="co-card">
      <h3>{t("Recovery points")}</h3>
      <p>{t("Keeps the latest 10 snapshots of business records, files, shifts and payroll. Accounts, branch settings and audit history stay unchanged.")}</p>
      <form className="co-actions" onSubmit={e=>{e.preventDefault();action({op:"snapshot",label:e.currentTarget.elements.label.value});}}>
        <input name="label" required maxLength={60} aria-label={t("Snapshot name")} placeholder={t("Snapshot name")}/>
        <button className="co-primary">{t("Create snapshot")}</button>
      </form>
      {info.points.map(p=><div className="wf-line" key={p.id}><span>{p.label}<small>{new Date(+p.created).toLocaleString()}</small></span>
        <button onClick={()=>{
          const confirm=window.prompt(t("Replace records across all branches? A safety snapshot will be saved. Enter the company name to continue.")+" "+data.company.name);
          if(confirm!==null)action({op:"restore",confirm,id:p.id});
        }}>{t("Restore")}</button>
      </div>)}
    </section>}
    {admin&&<section className="co-card"><h3>{t("Recent audit events")} · {audit.length}</h3>
      <input type="search" value={filter} placeholder={t("Search audit history")} aria-label={t("Search audit history")} onChange={e=>search(e.target.value)}/>
      <Paged items={audit}>{part=><div>{part.map(a=><div className="wf-line" key={a.id}><span>{a.action}<small>{a.actor}</small></span><time>{new Date(a.time).toLocaleString()}</time></div>)}</div>}</Paged>
    </section>}
  </fieldset>;
}
