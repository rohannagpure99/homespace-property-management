import {useState} from "react";
import {printTable} from "./printTable";
import {FormButton} from "./Organization";
import {allowed,belongs} from "../../business-server/companyPolicy.mjs";
import {outsiders,today} from "../../business-server/companyRules.mjs";
import {rupees} from "./api";
import "./workflowPanels.css";

function StaffChoice({staff}){
  return <label>Employee<select name="employee" required defaultValue=""><option value="">Select employee</option>
    {staff.map(p=><option key={p.id} value={p.id}>{p.name} · {p.role}</option>)}</select></label>;
}

export function StaffDesk({data,branch,people,save,payroll}){
  const {user,company,roster=[],slips=[]}=data;
  const owner=user.role==="Admin";
  const staff=people.filter(p=>p.enabled&&!p.demo&&belongs(p,branch)&&!outsiders.includes(p.role)&&p.role!=="Admin");
  const shifts=roster.filter(s=>s.branch===branch&&s.due>=today()).sort((a,b)=>a.due.localeCompare(b.due));
  const [period,setPeriod]=useState("");
  const [query,search]=useState("");
  const pays=slips.filter(s=>s.branch===branch&&(!period||period===s.month)&&s.name.toLowerCase().includes(query.trim().toLowerCase()));
  const edit=!user.readOnly&&(owner||(user.role==="HR"&&allowed(user,"Record attendance")));
  return <div className="wf-grid">
    {!payroll&&<section className="co-card wf-panel">
      <h3>Shift roster</h3><small>Upcoming shifts · IST · Branch hours apply on unlisted days.</small>
      {edit&&<FormButton label="Schedule shift" save={save} build={v=>({...v,action:"roster",branch})}>
        <StaffChoice staff={staff.filter(p=>p.id!==user.id)}/>
        <label>Shift date<input type="date" name="due" required min={today()}/></label>
        <div className="co-fields"><label>Start<input name="opens" type="time" required/></label><label>End<input name="closes" type="time" required/></label></div>
        <label>Repeat weekly (weeks)<input type="number" name="weeks" min="1" max="12" defaultValue="1" required/></label>
        <small>Earlier end times mean the next day. Saving replaces shifts on matching dates.</small>
      </FormButton>}
      <div className="wf-scroll">{shifts.map(s=><div className="wf-line" key={s.employee+s.due}>
        <span>{s.name}<small>{s.due} · {s.opens} – {s.closes}{s.closes<s.opens?" (+1 day)":""}</small></span>
        {edit&&s.employee!==user.id&&<button onClick={()=>window.confirm("Remove this shift?")&&save({...s,action:"roster",remove:true})}>Remove</button>}
      </div>)}</div>
    </section>}
    {payroll&&<section className="co-card wf-panel">
      <h3>{owner?"Monthly payroll":user.role==="HR"?"Payroll review":"My payslips"}</h3>
      <div className="co-fields"><label>Pay month<input type="month" value={period} onChange={e=>setPeriod(e.target.value)}/></label><label>Find employee<input type="search" value={query} onChange={e=>search(e.target.value)}/></label></div>
      <strong>Issued net pay · {rupees(pays.reduce((sum,p)=>sum+(p.pending?0:p.net),0))}</strong>
      <small>{pays.filter(s=>!s.pending).length} issued · {pays.filter(s=>s.pending).length} pending</small>
      {!user.readOnly&&allowed(user,"Prepare payroll")&&<FormButton label={owner?"Issue payslip":"Submit payroll"} save={save} build={v=>({...v,action:"salary",branch})}>
        <StaffChoice staff={staff.filter(p=>p.id!==user.id)}/><label>Pay period<input type="month" name="month" required max={today().slice(0,7)}/></label>
        <label>Base salary ₹<input type="number" name="base" min="0.01" step="0.01" required/></label>
        <label>Allowances ₹<input type="number" name="allowance" min="0" step="0.01"/></label>
        <div className="co-fields"><label>Incentives ₹<input type="number" name="bonus" min="0" step="0.01"/></label>
        <label>Deductions ₹<input type="number" name="deductions" min="0" step="0.01"/></label></div>
        <small>Check all amounts before issuing. One slip per employee per month. No tax calculation or payment is performed.</small>
      </FormButton>}
      {!pays.length&&<p>No payslips for this selection.</p>}<div className="wf-scroll">{pays.map(s=><div className="wf-line" key={s.id}><span>{s.name}<small>{s.month} · Net {rupees(s.net)}</small></span>
        {s.pending?<div><small>Pending approval · Base {rupees(s.base)} · Allowances {rupees(s.allowance||0)} · Incentives {rupees(s.bonus)} · Deductions {rupees(s.deductions)}</small>{owner&&["approve","reject"].map(decision=><button key={decision} onClick={()=>window.confirm(decision+" payroll for "+s.name+"?")&&save({action:"approveSalary",decision,branch,id:s.id})}>{decision==="approve"?"Approve":"Reject"}</button>)}</div>:<button onClick={()=>printTable(company.name+" · Payslip "+s.month,["Employee",s.name],[["Employee ID",s.employeeCode||"—"],["Designation",s.designation||"—"],["Issued",s.issued],["Base salary",rupees(s.base)],["Allowances",rupees(s.allowance||0)],["Incentives",rupees(s.bonus)],["Gross earnings",rupees(s.base+s.bonus+(s.allowance||0))],["Deductions",rupees(s.deductions)],["Net pay",rupees(s.net)]])}>Print / PDF</button>}
      </div>)}</div>
    </section>}
  </div>;
}

export function RecordActions({row:r,user,save,people=[]}){
  const manage=["Admin","Manager"].includes(user.role);
  const money=allowed(user,"Manage payments");
  const form=(action,label,fields)=><FormButton label={label} save={save} build={v=>({...v,action,id:r.id,branch:r.branch})}>{fields}</FormButton>;
  const reference=<label>Bank reference<input name="reference" required maxLength={80}/></label>;
  const due=<label>Date<input type="date" name="due" required defaultValue={today()}/></label>;
  if(money&&r.kind==="Invoice"&&r.state==="Paid"&&r.owner&&r.agreement){
    if(r.settlement)return <small>Owner paid {rupees(r.settlement.net)} · {r.settlement.day} · {r.settlement.reference}</small>;
    return form("ownerSettlement","Record owner payout",<><p>Collected {rupees(r.cents)}. Record a completed bank transfer here. This form sends no money.</p><label>Fee deducted (₹)<input name="fee" type="number" min="0" max={(r.cents-1)/100} step="0.01" required defaultValue="0"/></label>{reference}</>);
  }
  if(r.kind==="Campaigns")return <details><summary>Preview email draft</summary><h3>{r.title}</h3><p>{r.details||"Add campaign details before sharing."}</p><small>Draft only · No recipients selected</small></details>;
  if(r.kind==="Commissions"&&r.state==="Due")return r.approvedBy?<small>Approved · {r.approvedOn}</small>:user.role==="Admin"?form("approveCommission","Approve commission",<p>{r.title} · {rupees(r.cents)}</p>):<small>Awaiting approval</small>;
  if(r.kind==="Maintenance")return <>
    {r.repair&&<p>{r.repair.vendor} · {r.repair.due} · {r.repair.note}</p>}
    {manage&&r.state==="Open"&&form("maintenanceUpdate","Schedule repair",<><label>Service provider<input required name="vendor"/></label>{due}<label>Repair notes<input required name="note"/></label></>)}
  </>;
  if(r.kind==="Project")return <details className="wf-panel"><summary>Construction milestones · {r.milestones?.length||0}</summary>
    {r.milestones?.map((m,i)=><div key={i}>{m.title} · {m.progress}% · Target {m.due}<progress max="100" value={m.progress}/>
      {m.invoice?<small>Invoiced · see Finance</small>:money&&m.progress===100&&!r.demo&&form("milestoneBill","Bill milestone",<>
        <input type="hidden" name="index" value={i}/><label>Customer<select required name="client">{people.filter(p=>p.enabled&&p.role==="Customer"&&belongs(p,r.branch)).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>Amount ₹<input type="number" required min="0.01" step="0.01" name="amount"/></label>{due}
      </>)}</div>)}
    {manage&&!user.readOnly&&form("milestone","Add milestone",<><label>Milestone<input name="title" required/></label>{due}<label>Progress %<input name="progress" type="number" min="0" max="100" required/></label></>)}
  </details>;
  if(r.kind==="Visit"&&(manage||user.role==="Agent"))return <>
    {r.feedback&&<p>Feedback · {r.feedback}</p>}
    {!user.readOnly&&r.state==="Scheduled"&&!r.arrived&&form("visitTime","Reschedule visit",<><label>Visit date<input type="date" name="due" required min={today()} defaultValue={r.due}/></label><label>Time<input type="time" name="time" required defaultValue={r.time}/></label></>)}
    {!user.readOnly&&r.state==="Completed"&&form("feedback","Visit feedback",<label>Customer feedback<input name="feedback" maxLength={500} defaultValue={r.feedback} required/></label>)}
  </>;
  if(r.kind==="Payment"&&money)return <>
    <small>Receipt ID · {r.id}</small>
    {r.matched?<small>Reconciled · {r.reference} · {r.matched}</small>:form("matchPayment","Reconcile payment",<>{reference}<label>Statement amount ₹<input type="number" min="0.01" step="0.01" required name="amount"/></label></>)}
    {r.commissionId&&!r.allocations?<small>Commission recorded</small>:form("commission","Calculate commission",<><StaffChoice staff={people.filter(p=>p.enabled&&!r.allocations?.some(a=>a.employee===p.id)&&["Manager","Agent","Team Leader","Telecaller"].includes(p.role)&&belongs(p,r.branch))}/><small>Uses the employee profile percentage on this receipt. Each employee can receive one allocation per receipt. Admin approval is required.</small></>)}
  </>;
  if(r.kind==="Bookings"&&["Approved","Cancelled"].includes(r.state)){
    const refund=r.state==="Cancelled";
    const paid=r.paidCents||0,returned=r.returnedCents||0;
    const balance=refund?paid-returned:r.cents-paid;
    return <section className="wf-panel">
      {refund&&<p>Cancelled · {r.cancelReason}</p>}
      <strong>Paid {rupees(paid)} · Refunded {rupees(returned)}</strong>
      <p>{refund?"Refundable":"Outstanding"} · {rupees(balance)}</p>
      {r.transfers?.map(v=><p key={v.reference}>{v.day} · {v.refund?"Refund":"Payment"} · {rupees(v.amount)} · {v.reference}</p>)}
      {money&&balance>0&&!r.refunded&&form(refund?"refund":"bookingPayment",refund?"Record refund":"Record payment",<>
        <label>Amount ₹<input required type="number" name="amount" min="0.01" max={balance/100} step="0.01"/></label>
        {reference}<small>Record only completed bank transactions. No funds will move.</small></>)}
      {r.refunded&&<small>Refund recorded · {r.refunded}</small>}
    </section>;
  }
  if(["Documents","Agreements"].includes(r.kind)){
    const days=Math.round((Date.parse(r.due)-Date.parse(today()))/86400000);
    return <>
      {days<=30&&r.state!=="Ended"&&<strong className="wf-alert">{days<0?"Past due":days===0?"Due today":"Due in "+days+" days"}</strong>}
      {r.movedIn&&<small>Moved in · {r.movedIn}</small>}
      {r.movedOut&&<small>Moved out · {r.movedOut} · Deposit returned {rupees(r.returned)}</small>}
      {r.kind==="Agreements"&&r.state==="Active"&&money&&<>
        <button onClick={()=>save({action:"autoRent",id:r.id,branch:r.branch,enabled:!r.autoRent})}>{r.autoRent?"Disable":"Enable"} monthly rent invoices</button>
        <small>Generated on the first finance workspace load on or after the lease anniversary day each month.</small>
      </>}
      {manage&&!user.readOnly&&r.kind==="Agreements"&&r.state==="Active"&&form("occupancy",r.movedIn?"Record move-out":"Record move-in",<>{due}{Object.entries({meter:"Meter reading recorded",keys:"Keys accounted for",condition:"Condition documented"}).map(([k,v])=><label key={v} className="hr-check"><input name={k} type="checkbox" required/>{v}</label>)}{r.movedIn&&<label>Deposit returned ₹<input name="returned" type="number" min="0" step="0.01" max={(r.deposit||0)/100} required/></label>}</>)}
    </>;
  }
  return null;
}

export function History({person,rows}){
  const linked=rows.filter(r=>[r.client,r.owner].includes(person.id)).sort((a,b)=>String(b.created).localeCompare(a.created));
  return <details className="wf-panel"><summary>Linked records · {linked.length}</summary>
    {linked.map(r=><p key={r.id}>{r.kind} · {r.title} · {r.state} {r.due} {r.cents!=null&&rupees(r.cents)}</p>)}
  </details>;
}
