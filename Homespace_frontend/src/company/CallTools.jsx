import {useEffect,useState} from "react";

function elapsed(seconds){
  return Math.floor(seconds/60)+"m "+seconds%60+"s";
}
export function Timer(){
  const [start,setStart]=useState(null);
  const [seconds,set]=useState(null);
  useEffect(()=>{
    if(!start)return;
    const id=setInterval(()=>set(Math.floor((Date.now()-start)/1000)),1000);
    return ()=>clearInterval(id);
  },[start]);
  return <div className="dial-tools">
    <button type="button" onClick={()=>{
      if(start){set(Math.floor((Date.now()-start)/1000));setStart(null);}
      else{setStart(Date.now());set(0);}
    }}>{start?"Stop timer":seconds===null?"Start timer":"Restart timer"}</button>
    {seconds!==null&&<><input type="hidden" name="seconds" value={seconds}/><small>Manual time · {elapsed(seconds)}</small></>}
  </div>;
}
export function CallTools({call}){
  const [summary,set]=useState("");
  const [busy,wait]=useState(false);
  const [message,report]=useState("");
  async function summarize(){
    wait(true);report("");
    let model;
    try{
      if(!globalThis.Summarizer||await globalThis.Summarizer.availability()!=="available"){
        report("On-device AI is unavailable. No notes were sent.");
        return;
      }
      model=await globalThis.Summarizer.create({type:"tldr",format:"plain-text",length:"short"});
      const result=await model.summarize(call.outcome+" · "+call.note+(call.callback?" · Callback "+call.callback+" IST":""));
      set(result);
    }catch{report("Unable to summarise these notes on this device.");}
    finally{model?.destroy();wait(false);}
  }
  return <>
    {call.seconds!=null&&<small>Manual time · {elapsed(call.seconds)}</small>}
    {summary?<p className="co-notice">AI draft · {summary}</p>:<div className="dial-tools"><button disabled={busy} onClick={summarize}>{busy?"Summarising…":"Summarise notes on device"}</button>{message&&<small role="status">{message}</small>}</div>}
  </>;
}
