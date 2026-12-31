import {useState} from "react";
import {request} from "./api";

export function Attachment({row}){
  const [error,setError]=useState("");
  async function download(preview=false){
    try{
      setError("");
      const {pdf}=await request("document",{id:row.id});
      const a=document.createElement("a");
      a.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(pdf),c=>c.charCodeAt(0))],{type:"application/pdf"}));
      a.download=row.title+".pdf";
      if(preview){a.target="_blank";a.rel="noopener noreferrer";a.removeAttribute("download");}
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    }catch(e){setError(e.message);}
  }
  return <>{row.attached&&<div className="co-actions"><button type="button" onClick={()=>download(true)}>Preview PDF ↗</button><button type="button" onClick={()=>download()}>Download PDF</button></div>}{error&&<small role="alert">{error}</small>}</>;
}
export function PdfField(){
  return <label>Or upload a PDF (2 MB max)<input name="file" type="file" accept="application/pdf"/></label>;
}
