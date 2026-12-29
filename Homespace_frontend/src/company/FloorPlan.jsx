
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
  return <>
    {projects.map(p=>{
      const all=units.filter(u=>u.project===p.id);
      const visible=all.sort((a,b)=>compare(a.title,b.title));
      const towers=group(visible,u=>u.tower||"—");
      return <article className="co-card" key={p.id}>
        {!visible.length&&<p>{all.length?"No units with this status.":"Add units to this project to populate the floor plan."}</p>}
        {[...towers.keys()].sort(compare).map(tower=>{
          const floors=group(towers.get(tower),u=>String(u.floor??"—"));
          return <section key={tower}><h4 className="inventory-strip">{t("Tower")} {tower}</h4>
            {[...floors.keys()].sort((a,b)=>compare(b,a)).map(floor=>
              <div className="inventory-level" key={floor}><strong>{t("Floor")} {floor}</strong>
                <div>{floors.get(floor).map(u=><button key={u.id} onClick={()=>open(u.id)} data-state={u.state}>
                  <strong>{u.title}</strong><span>{u.hold?"Booking pending":t(u.state)}</span><small>{rupees(u.cents)}</small>
                </button>)}</div>
              </div>)}
          </section>;
        })}
      </article>;
    })}
  </>;
}
