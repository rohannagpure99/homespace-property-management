import {List,LayoutGrid} from "lucide-react";
import {useText} from "./language";

export default function ViewButtons({list,onChange}){
  const t=useText();
  return [["List",List,true],["Grid",LayoutGrid,false]].map(([name,Icon,value])=>
    <button type="button" key={name} className="hs-view-icon" title={t(name)}
      aria-label={t(name)} aria-pressed={list===value} onClick={()=>onChange(value)}>
      <Icon size={18} aria-hidden="true"/>
    </button>
  );
}
