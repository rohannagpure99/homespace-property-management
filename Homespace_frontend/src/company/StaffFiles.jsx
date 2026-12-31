import {upload} from "./upload";
import {Attachment,PdfField} from "./Attachments";
import {useState} from "react";
import {FormButton} from "./Organization";
import {today} from "../../business-server/companyRules.mjs";

export function Portrait({initial="",onProcessing}){
  const [photo,setPhoto]=useState(initial);
  const [busy,setBusy]=useState(false);
  const [error,report]=useState("");
  async function choose(e){
    const file=e.target.files[0];
    e.target.value="";
    if(!file)return;
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5000000){
      report("Choose a JPG, PNG or WebP under 5 MB.");
      return;
    }
    onProcessing(true);
    setBusy(true);
    report("");
    try{
      const image=await createImageBitmap(file);
      const canvas=document.createElement("canvas");
      canvas.width=canvas.height=180;
      const side=Math.min(image.width,image.height);
      canvas.getContext("2d").drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,180,180);
      image.close();
      const result=canvas.toDataURL("image/jpeg",0.76);
      if(result.length>40000)throw Error();
      setPhoto(result);
    }catch{report("Unable to process this photo. Try a smaller image.");}
    finally{setBusy(false);onProcessing(false);}
  }
  return <div className="staff-photo">
    {photo&&<img width="64" height="64" src={photo} alt="Profile preview" referrerPolicy="no-referrer"/>}
    <label>Profile photo<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={choose}/></label>
    {photo&&<button type="button" disabled={busy} onClick={()=>setPhoto("")}>Remove photo</button>}
    {photo.startsWith("data:")?<input type="hidden" name="photo" value={photo}/>:
      <label>Or use an HTTPS photo link<input name="photo" type="url" pattern="https://.+" value={photo} onChange={e=>{if(!e.target.value.startsWith("data:"))setPhoto(e.target.value);}}/></label>}
    {error&&<small role="alert">{error}</small>}
  </div>;
}

export function StaffFiles({person,branch,documents=[],save,user}){
  if(person.demo||person.role==="Admin"||!(user.role==="Admin"||(user.role==="HR"&&user.id!==person.id)))return null;
  const files=documents.filter(d=>d.employee===person.id&&d.branch===branch);
  const input={action:"staffDocument",branch,id:person.id};
  return <details className="staff-files">
    <summary>Employee documents · {files.length}</summary>
    {files.map(d=><div key={d.id}>
      {d.attached?<><strong>{d.title}</strong><Attachment row={d}/></>:<a href={d.url} target="_blank" rel="noreferrer">{d.title} ↗</a>}
      {d.expires&&<small data-expired={d.expires<today()}>{d.expires<today()?"Expired":"Expires"} · {d.expires}</small>}
      {!user.readOnly&&<button type="button" onClick={()=>{if(window.confirm("Remove this document and any uploaded copy?"))save({...input,remove:d.id});}}>Remove document</button>}
    </div>)}
    {!user.readOnly&&<FormButton label="Add document" title={"Add document · "+person.name} submit="Save document" save={upload(save)} build={v=>({...input,...v})}>
      <label>Document name<input name="title" required maxLength={80} placeholder="Employment agreement"/></label>
      <label>Restricted HTTPS link<input name="url" type="url" pattern="https://.+" maxLength={1500}/></label>
      <PdfField/>
      <small>Limit access in your storage provider to authorised reviewers before linking.</small>
      <label>Expiry date (optional)<input name="expires" type="date"/></label>
    </FormButton>}
  </details>;
}
