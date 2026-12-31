import {FormButton} from "./Organization";
import Paged from "./Paged";
import {rupees} from "./api";
import {useText} from "./language";

export default function ClientDesk({page,user,branch,save,rows}){
  const t=useText();
  const repair=page==="My maintenance";
  const leases=rows.filter(r=>r.page==="My agreements"&&r.state==="Active");
  const items=rows.filter(r=>r.page===page);
  const label=repair?"Report an issue":"New enquiry";
  return <>
    {!user.readOnly&&(repair||page==="My enquiries")&&(repair&&!leases.length
      ?<p>{t("An active agreement is required.")}</p>
      :<FormButton primary label={t(label)} submit={t("Submit")} save={save}
        build={v=>({...v,branch,action:repair?"tenantMaintenance":"clientEnquiry"})}>
        {repair&&<><label>{t("Agreement")}<select required name="agreement">
          {leases.map(l=><option key={l.id} value={l.id}>{l.title} · {l.location}</option>)}</select></label>
          <label>{t("Issue")}<input required name="title" maxLength={100}/></label></>}
        <label>{t(repair?"Describe the issue":"Property requirements")}<textarea name="details" required rows={4} maxLength={500}/></label>
      </FormButton>)}
    {page==="Rental income"&&<p>{t("Rent collected")} · <strong>{rupees(items.reduce((n,r)=>n+(r.state==="Paid"?r.cents:0),0))}</strong></p>}
    <Paged items={items}>{part=><div className="co-grid">{part.map(r=>
      <article key={r.id} className="co-card">
        <h3>{r.title}</h3>
        {r.location&&<p>{r.location}</p>}
        <strong>{t(r.state)}{r.demo?" · "+t("Demo"):""}</strong>
        {r.due&&<p>{r.start&&r.start+" – "}{r.due}</p>}
        {r.cents!=null&&<p>{rupees(r.cents)}</p>}
        {r.paid!=null&&<p>{t("Paid")} · {rupees(r.paid-(r.returned||0))}</p>}
      </article>)}</div>}</Paged>
  </>;
}
