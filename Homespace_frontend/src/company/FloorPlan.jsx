import {useState} from "react";

import {rupees} from "./api";
import {useText} from "./language";

function group(items,key){
  const result=new Map();
  for(const item of items){
    const k=key(item);
    if(!result.has(k))result.set(k,[]);
    result.get(k).push(item);
  }
  return result;
}
const compare=(a,b)=>String(a).localeCompare(String(b),"en",{numeric:true});
export default function FloorPlan({projects,units,open}){
  const t=useText();
  const [compact,toggle]=useState(false);
  return <>
    <button type="button" aria-pressed={compact} onClick={()=>toggle(!compact)}>{compact?"Show unit prices":"Compact floor view"}</button>
    {projects.map(p=>{
      const all=units.filter(u=>u.project===p.id);
      const visible=all.sort((a,b)=>compare(a.title,b.title));
      const towers=group(visible,u=>u.tower||"—");
      return <article className="co-card" key={p.id}>
        {!visible.length&&<p>{all.length?"No units with this status.":"Add units to this project to populate the floor plan."}</p>}
        {[...towers.keys()].sort(compare).map(tower=>{
          const floors=group(towers.get(tower),u=>String(u.floor??"—"));
          return <details key={tower} open className="wf-panel"><summary>{t("Tower")} {tower} · {floors.size} floors · {towers.get(tower).length} units</summary>
            {[...floors.keys()].sort((a,b)=>compare(b,a)).map(floor=>
              <div className="inventory-level" key={floor}><strong>{t("Floor")} {floor}<small>{floors.get(floor).filter(u=>u.state==="Available"&&!u.hold).length} / {floors.get(floor).length} available</small></strong>
                <div>{floors.get(floor).map(u=><button key={u.id} onClick={()=>open(u.id)} data-state={u.state}>
                  <strong>{u.title}</strong><span>{u.hold?"Booking pending":t(u.state)}</span>{!compact&&<small>{rupees(u.cents)}</small>}
                </button>)}</div>
              </div>)}
          </details>;
        })}
      </article>;
    })}
  </>;
}
