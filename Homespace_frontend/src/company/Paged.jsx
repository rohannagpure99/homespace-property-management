import {useState} from "react";
import {ChevronLeft,ChevronRight,Inbox} from "lucide-react";
import {useText} from "./language";

export default function Paged({items,children,size=12,empty="No matching records in this branch."}){
  const t=useText();
  const [pos,set]=useState({page:0});
  const first=items[0]?.id??items[0]?.row?.id;
  const page=pos.first===first&&pos.count===items.length?pos.page:0;
  const start=page*size;
  if(!items.length)return <div className="hs-empty" role="status"><Inbox size={32}/>{t(empty)}</div>;
  return <>{children(items.slice(start,start+size))}
    {items.length>size&&<nav className="hs-pager" aria-label={t("Pagination")}>
      <span aria-live="polite">{start+1}–{Math.min(start+size,items.length)} / {items.length}</span>
      {[-1,1].map(n=><button key={n} type="button" aria-label={t(n<0?"Previous page":"Next page")}
        disabled={n<0?!page:start+size>=items.length} onClick={e=>{
          e.currentTarget.closest("nav").previousElementSibling?.scrollIntoView({block:"start"});
          set({page:page+n,first,count:items.length});
        }}>{n<0?<ChevronLeft size={18}/>:<ChevronRight size={18}/>}</button>)}
    </nav>}
  </>;
}
