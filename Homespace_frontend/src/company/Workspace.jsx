import Workplace from "./Operations";
import HRDesk from "./HRDesk";
import CallingDesk from "./CallingDesk";
import ClientDesk from "./ClientDesk";
import {Preferences,ReminderDesk,CampaignSummary} from "./MarketingHub";
import {answerFor} from "./workspaceAnswer";
import {approvalList} from "./approvalList";
import {Approvals,Security} from "./AdminHub";
import {Moon,Sun} from "lucide-react";
import "./workspaceTheme.css";
import Paged from "./Paged";
import Statement from "./Statement";
import {History,StaffDesk,RecordActions} from "./WorkflowPanels";
import {StaffFiles} from "./StaffFiles";
import SalesDesk from "./SalesDesk";
import Assignments from "./Assignments";
import {canAssign} from "../../business-server/companyRules.mjs";
import Buildings from "./Buildings";
import "./inventory.css";
import {locations, missingState} from "./locations.mjs";
import {StaffSummary} from "./Workforce";
import {navigationFor,activeNotice} from "./menuModel";
import {SideMenu,PageTabs,Alerts} from "./Navigation";
import PropertyBrowser,{ListingCard} from "./PropertyBrowser";
import {Languages} from "lucide-react";
import {LanguageContext,preference,translator,useText} from "./language";
import {Directory,Profile,Showcase} from "./DashboardParts";
import {Ledger,SectionStats,Timeline} from "./OperationsPanels";
import PropertyTransfer from "./PropertyTransfer";
import {useEffect,useState,useRef} from "react";
import {Link,useNavigate} from "react-router-dom";
import {Account,Review,FormButton,Offices,Invite,Membership} from "./Organization";
import {portalPages,allowed,menusFor,belongs} from "../../business-server/companyPolicy.mjs";
import {Employee,Operations,Pipeline} from "./BusinessPanels";
import {Insights,Agenda} from "./Insights";
import {RecordTools,PropertyMap} from "./PropertyTools";

import Chatbot from "../components/chatbot/Chatbot";
import {canCreate,canChange,outsiders,stages,titles,today,openLead} from "../../business-server/companyRules.mjs";
import {request,rupees} from "./api";
import {Notice} from "./CompanyPortal";

function currentPage(){
  try{return decodeURIComponent(location.hash.slice(1))||"Overview";}
  catch{return "Overview";}
}
const menus={
  Admin:["Branches","People","Property","Lead","Task","Visit","Project","Unit","Request","Invoice","Expense","Payment","Accounts","Activity"],
  "Team Leader":[],Telecaller:[],HR:["People","Attendance","Leave"],
  Manager:["Property","Lead","Task","Visit","Project","Unit","Request"],
  Agent:["Property","Lead","Task","Visit","Project","Unit","Request"],
  Accountant:["Invoice","Expense","Payment","Accounts"],
  Customer:["Visit","Unit","Invoice","Payment","Request"],
  Owner:["Unit","Request","Invoice","Payment","Visit"],
  Tenant:["Unit","Invoice","Payment","Request","Visit"]
};
const sum=rows=>rows.reduce((v,r)=>v+(r.cents||0),0);
const byId=(list,id)=>list.find(item=>item.id===id);


function OwnerDetails({person,branches,rows}){
  const linked=rows.filter(r=>r.owner===person.id&&["Property","Unit"].includes(r.kind));
  return <>
    <small>{byId(branches,person.branch)?.name}</small>
    {person.phone&&<a href={"tel:"+person.phone}>{person.phone}</a>}
    {person.address&&<p>{person.address}</p>}
    {linked.length?linked.map(r=><strong key={r.id}>{r.kind==="Unit"?byId(rows,r.project)?.title+" · Flat ":""}{r.title}</strong>):<small>No linked property</small>}
  </>;
}

function Entry({regionName="",page,branch,people,rows,user,save}) {
  const t=useText();
  const staff=people.filter(p=>p.enabled && belongs(p,branch));
  const missing=["Visit","Invoice"].includes(page)&&!staff.some(p=>outsiders.includes(p.role))
      ?"An active branch contact is required. Ask your administrator to add a customer, owner or tenant.":"";
  if(!canCreate(user,page)||user.readOnly)return null;
  if(missing&&!outsiders.includes(user.role))return <aside className="co-notice">{missing}</aside>;
  const options=(items,name,label,required=false)=><label>{t(label)}
    <select name={name} required={required}><option value="">{t(required?"Choose one":"Automatic / none")}</option>
      {items.map(item=><option key={item.id} value={item.id}>{item.name||item.title}</option>)}
    </select></label>;

  return <FormButton primary drawer={["Lead","Invoice","Project","Property","Unit"].includes(page)}
    label={"+ "+t("Add")+" "+t(["Project","Property","Unit","Lead"].includes(page)?page:page==="Visit"?"Site visit":titles[page])} save={save}
    build={input=>({...input,action:"create",kind:page,branch})}>
    <div className="co-fields">
      <label>{t(page==="Unit"?"Unit number":page==="Lead"?"Customer name":page==="Project"?"Project name":page==="Property"?"Property name":"Title or reference")}
        <input name="title" maxLength={120} required/></label>
      {page==="Lead" && <><label>Preferred location<input name="location"/></label><label>Expected revenue (₹)<input name="expected" type="number" min="1"/></label>
        <label>{t("Phone or email")}<input name="contact" required/></label>
        <label>{t("Source")}<select name="source">{["Website","Referral","Walk-in","Campaign","Call"].map(source=><option key={source} value={source}>{t(source)}</option>)}</select></label>
        {rows.some(r=>r.kind==="Campaigns"&&r.state==="Active")&&options(rows.filter(r=>r.kind==="Campaigns"&&r.state==="Active"),"campaign","Campaign")}
        <label>{t("Priority")}<select name="priority"><option value="Warm">{t("Warm")}</option><option value="Hot">{t("Hot")}</option><option value="Cold">{t("Cold")}</option></select></label>
      </>}
      {["Task","Visit","Lead","Request"].includes(page) && ["Admin","Manager"].includes(user.role) &&
        options(staff.filter(p=>(page==="Lead"?["Manager","Agent","Team Leader","Telecaller"]:["Manager","Agent"]).includes(p.role)),"assignee","Assigned staff")}
      {["Lead","Visit","Invoice","Request"].includes(page) && !outsiders.includes(user.role) &&
        options(staff.filter(p=>outsiders.includes(p.role)),"client","Contact",["Visit","Invoice"].includes(page))}
      {["Task","Visit","Lead","Invoice","Expense"].includes(page) && <label>{t(page==="Lead"?"Follow-up date":page==="Visit"?"Visit date":page==="Expense"?"Expense date":"Due date")}
        <input type="date" name="due" required defaultValue={today()}/></label>}
      {page==="Invoice"&&rows.some(r=>r.kind==="Unit")&&options(rows.filter(r=>r.kind==="Unit").map(u=>({...u,title:[byId(rows,u.project)?.title,u.tower,u.title].join(" · ")})),"unit","Linked unit")}
      {page==="Visit"&&!outsiders.includes(user.role)&&options(rows.filter(openLead),"crmLead","Linked lead")}
      {page==="Visit"&&!outsiders.includes(user.role)&&options(rows.filter(r=>r.kind==="Property"),"property","Property")}
      {page==="Visit" && <label>{t("Visit time")}<input type="time" name="time" required/></label>}
      {page==="Property" && <>
        <label>{t("Property type")}<input name="type" placeholder="Choose or enter a type" list="property-kinds" required/><datalist id="property-kinds">{["Apartment","Flat","Villa","Bungalow","House","Land","Commercial","PG"].map(type=><option key={type}>{type}</option>)}</datalist></label>
        <label>{t("Address")}<input name="location" required/></label>
        <label>{t("City")}<input name="city" required/></label>
        <label>{t("State")}<input name="region" defaultValue={regionName}/></label>
      </>}
      {page==="Project" && <><label>{t("Location")}<input name="location" required/></label>
        {options(rows.filter(r=>r.kind==="Property"&&!rows.some(p=>p.kind==="Project"&&p.property===r.id)),"property","Linked property")}</>}

      {["Property","Unit","Lead","Invoice","Expense"].includes(page) &&
        <label>{t(page==="Lead"?"Budget":"Amount")} (₹)<input name="amount" type="number" min="0.01" step="0.01" required={page!=="Lead"}/></label>}
      {page==="Invoice"&&<><label>GST rate on taxable value (%)<input type="number" min="0" max="100" name="taxRate" step="0.01" defaultValue="0"/></label><label>GST treatment<select name="taxScope"><option value="unknown">Unclassified / no tax</option><option value="local">Intra-state · CGST + SGST</option><option value="inter">Inter-state · IGST</option></select></label></>}
    </div>

  </FormButton>;
}

function Record({inDrawer=false,onBuilding,row,people,rows,save,busy,user,children}) {
  const t=useText();
  const [next,setNext]=useState("");
  const [owner,setOwner]=useState("");
  const unit=row.kind==="Unit";
  const canEdit=canChange(user,row)&&(!unit||(!row.hold&&allowed(user,"Approve bookings")));
  const choices=unit ? {Available:["Reserved","Rented"],Reserved:["Sold","Available"],Rented:["Available"],Sold:[]}[row.state] :
    row.kind==="Invoice" && row.state==="Paid"?[]:(stages[row.kind]||[]).filter(s=>s!==row.state);
  const staff=people.filter(p=>belongs(p,row.branch) && p.enabled);
  const assigned=byId(people,row.assignee);
  const workers=staff.filter(p=>(row.kind==="Lead"?["Agent","Manager","Telecaller","Team Leader"]:["Agent","Manager"]).includes(p.role)&&p.id!==row.assignee);
  const occupantRole=next==="Rented"?"Tenant":next==="Reserved"?"Customer":null;
  const needsContact=unit&&occupantRole&&!staff.some(p=>p.role===occupantRole);
  async function update(e) {
    e.preventDefault();
    if(await save({...Object.fromEntries(new FormData(e.currentTarget)),action:"stage",id:row.id,state:next}))setNext("");
  }
  return <article className="co-card">
    {row.photo && <img className="hs-photo" src={row.photo} alt={row.title}/>}
    {row.demo && <small>{t("Demo record")}</small>}
    <div className="co-heading">{!inDrawer&&<h3>{row.title}</h3>}<span className="co-badge" data-status={row.state}>{row.hold?"Booking pending":t(row.state)}</span></div>
    {row.kind==="Project"&&<div className="inventory-strip">{rows.filter(r=>r.kind==="Unit"&&r.project===row.id).length} units · {assigned?"Assigned to "+assigned.name:"Unassigned"}</div>}
    {onBuilding}
    {unit && !inDrawer && <p>{byId(rows,row.project)?.title} · {t("Tower")} {row.tower} · {t("Floor")} {row.floor}</p>}
    <div className="co-tags">
      {[row.type,row.location,row.location?.toLowerCase().includes(row.city?.toLowerCase())?null:row.city,t(row.priority),t(row.source),row.contact,row.kind!=="Project"&&assigned?.name,byId(people,row.client)?.name,row.due,row.time,row.reason].filter(Boolean)
        .map((value,index)=><span key={index}>{value}</span>)}
    </div>
    {row.taxCents>0&&<small>Before tax {rupees(row.cents-row.taxCents)} · {row.taxScope==="local"?"CGST + SGST":row.taxScope==="inter"?"IGST":"Tax"} ({row.taxRate}%) {rupees(row.taxCents)}</small>}
    {row.cents!=null && <strong>{rupees(row.cents)}</strong>}
    {children}{(row.legacy||row.kind==="Property")&&<details className="listing-section"><summary>Property specifications</summary><dl className="listing-specs">
      {Object.entries(row.kind==="Property"?{...row.legacy,property_name:row.title,property_type:row.type||row.legacy?.property_type,address:row.location||row.legacy?.address,city:row.city||row.legacy?.city,state:row.region||row.legacy?.state}:row.legacy)
        .filter(([key,value])=>!["id","status","price","image_url","verified"].includes(key)&&!key.endsWith("_id")&&value!=null&&String(value).trim())
        .map(([key,value])=><div key={key}><dt>{key.replaceAll("_"," ")}</dt><dd>{String(value)}</dd></div>)}
      </dl>
    </details>}
    {row.kind==="Property"&&user.role==="Agent"&&!user.readOnly&&row.assignee!==user.id&&
      (rows.some(r=>r.kind==="Assignment requests"&&r.property===row.id&&r.state==="Pending")?<small>Request pending</small>:<button onClick={()=>save({action:"requestProperty",id:row.id})}>Request assignment</button>)}
    <RecordActions {...{row,user,save,people}}/>
    <RecordTools {...{row,user,save,canEdit}}/>
    {row.kind==="Payment" && <a download={"receipt-"+row.id+".txt"} href={"data:text/plain;charset=utf-8,"+encodeURIComponent(
      [row.demo?"DEMO ONLY - NOT PROOF OF PAYMENT":"HomeSpace",row.title,"Receipt "+row.id,"Invoice "+row.invoice,row.due,rupees(row.cents),"Payment recorded by staff"].join("\n"))}>{t("Download receipt")}</a>}
    {canEdit && choices.length>0 && <form className="co-actions" onSubmit={update}>
      <select aria-label={"Status for "+row.title} value={next} required onChange={e=>setNext(e.target.value)}>
        <option value="">{t("Change status")}</option>{choices.map(s=><option key={s} value={s}>{t(s)}</option>)}</select>
      {next==="Lost" && <input placeholder="Loss reason" aria-label="Reason for loss" name="reason" required/>}
      {needsContact&&<small>Add an active {occupantRole.toLowerCase()} to this branch first.</small>}
      {unit && occupantRole && !needsContact && <select name="client" required aria-label="New occupant">
        <option value="">{t(next==="Rented"?"Select tenant":"Select customer")}</option>
        {staff.filter(p=>p.role===(next==="Rented"?"Tenant":"Customer")).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>}
      <button disabled={!next || busy || !!needsContact}>{t(row.kind==="Invoice"?"Record payment":"Apply")}</button>
    </form>}
    {canAssign(user,row) &&
      (workers.length?<div className="co-actions inventory-assign"><select value={owner} aria-label="Assign staff" onChange={e=>setOwner(e.target.value)}>
        <option value="">{t("Select staff")}</option>{workers.map(p=>
          <option value={p.id} key={p.id}>{p.name} · {t(p.role)}</option>)}</select>
        <button disabled={busy||!owner} onClick={async()=>{if(await save({action:"assign",id:row.id,assignee:owner}))setOwner("");}}>{t("Assign")}</button></div>:<small>{assigned?"No other staff available":"No active manager or agent in this branch."}</small>)}
  </article>;
}

export default function Workspace() {
  const [dark,theme]=useState(()=>{try{return localStorage.getItem("hs-theme")==="dark";}catch{return false;}});
  const [choice,setChoice]=useState(null);
  const [data,setData]=useState(null);
  const [hideDemo,setHideDemo]=useState(false);
  const [requested,setPage]=useState(()=>currentPage());
  const [selected,select]=useState("");
  const [directoryState,setDirectoryState]=useState("");
  const [directoryBranch,setDirectoryBranch]=useState("all");
  const [selectedState,setSelectedState]=useState("");
  const [allCities,setAllCities]=useState(false);
  const [building,setBuilding]=useState("");
  const [query,search]=useState("");
  const [error,setError]=useState("");
  const [result,setResult]=useState(null);
  const saving=useRef(false);
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    if(!result?.message||result.url||result.failed)return;
    const timer=setTimeout(()=>setResult(null),5000);
    return ()=>clearTimeout(timer);
  },[result]);
  const navigate=useNavigate();
  useEffect(()=>{
    const change=()=>setPage(currentPage());
    window.addEventListener("hashchange",change);
    return ()=>window.removeEventListener("hashchange",change);
  },[]);
  async function load() {
    try {setData(await request("workspace"));setError("");}
    catch(err){
      if(err.status===401)return navigate("/company/login",{replace:true});
      if(err.status===403)setData(null);
      setError(err.message);
    }
  }
  useEffect(()=>{let live=true;request("workspace").then(value=>{if(live)setData(value);}).catch(err=>{if(!live)return;
      if(err.status===401)navigate("/company/login",{replace:true});
      else setError(err.message);});
    return ()=>{live=false;};},[navigate]);
  async function refresh(){
    setBusy(true);
    try{await load();}finally{setBusy(false);}
  }
  async function save(input,report=setError) {
    if(saving.current)return false;
    saving.current=true;
    setBusy(true);setResult(null);setError("");
    try {
      const response=await request(input.action==="sendSetup"?"send-setup":"action",{...input,version:data.version});
      setResult(response.message||response.url?response:{...response,message:"Saved successfully."});
      await load();
      return true;
    } catch(err) {
      if(err.status===401)navigate("/company/login",{replace:true});
      else report(err.message);
      return false;
    }
    finally {saving.current=false;setBusy(false);}
  }
  function go(name){window.scrollTo(0,0);window.location.assign("#"+name);setPage(name);setResult(null);setError("");search("");}
  if(!data&&!error)return <div className="hs-loading" role="status" aria-label="Loading workspace"><i/><i/><i/><i/><i/></div>;
  if(!data)return <section className="co-card">{error||"Loading workspace…"}{error && <div className="co-actions"><button disabled={busy} onClick={refresh}>Retry</button><Link to="/company/login">Company sign in</Link></div>}</section>;
  const {company,user,branches,people,activity,mail}=data;
  const account=company.id+"."+user.id;
  const language=choice?.account===account?choice.language:preference(account);
  const t=translator(language);
  function switchLanguage(event){
    const language=event.target.value;
    setChoice({account,language});
    try {localStorage.setItem("homespace.language."+account,language);} catch { /* Session only */ }
  }
  const metrics=(items)=><div className="co-metrics">{items.map(([label,value])=>
  <article key={label}>{t(label)}<strong>{value}</strong></article>)}</div>;
  const items=menusFor(user,menus[user.role]);
  const page=requested==="Reports" && items.includes("Analytics") ? "Analytics" : items.includes(requested)?requested:"Overview";
  const navigation=navigationFor(items);
  const section=navigation.flatMap(group=>group.links).find(link=>link.pages.includes(page));
  const clientRole=({Customers:"Customer",Owners:"Owner",Tenants:"Tenant"})[page];
  // Only derive locations from the branches and records visible to this user.
  const propertyPage=page==="Property";
  const branchPage=page==="Branches";
  const showState=propertyPage||branchPage;
  const {states,region,choices,matchesState,offices}=locations(
    branches,showState?data.rows:[],propertyPage,hideDemo,branchPage?directoryState:selectedState
  );
  const directoryScope=byId(choices,directoryBranch)?.id||"all";
  const branch=byId(branchPage?branches:choices,selected)?.id || choices[0].id;
  const office=byId(branches,branch);
  const allProperties=page==="Property"&&allCities;
  const allOwners=page==="Owners"&&allCities;
  const scope=branchPage?directoryScope:allProperties||allOwners?"all":branch;
  const rows=data.rows.filter(r=>(allProperties||r.branch===branch) && matchesState(r) && (!hideDemo || !r.demo));
  const meetings=(data.operations||[]).filter(r=>r.branch===branch&&r.kind==="Office"&&r.type==="Meeting").map(r=>({...r,kind:"Meeting",time:r.hour,state:"Scheduled"}));
  const agendaRows=rows.concat(meetings);
  const branchPeople=people.filter(p=>belongs(p,branch) || (!p.branch && p.role==="Admin" && branch===branches[0].id));
  const events=activity.filter(item=>{
    const ref=byId(data.rows,item.ref);
    const location=item.branch || ref?.branch;
    return (!location || location===branch) && (!hideDemo || !(item.demo || ref?.demo));
  }).sort((a,b)=>b.time.localeCompare(a.time));
  const group=kind=>rows.filter(r=>r.kind===kind);
  const counts={
    Request:group("Request").filter(r=>r.state==="Open").length,
    "Assignment requests":group("Assignment requests").filter(r=>r.state==="Pending").length
  };
  const outstanding=group("Invoice").filter(r=>r.state==="Due");
  const received=sum(group("Payment"));
  const spent=sum(group("Expense"));
  const pending=rows.filter(r=>r.due && ["Open","Scheduled","Due"].includes(r.state)).sort((a,b)=>a.due.localeCompare(b.due));
  const overview=page==="Overview";
  const inventory=["Assigned properties","Manage assignments"].includes(page);
  const records=inventory?group("Property").filter(r=>page==="Manage assignments"||(user.role==="Agent"?r.assignee===user.id:!!r.assignee)):group(page);
  const show=overview?pending:records.filter(row=>[row.title,row.state,t(row.state),row.contact,row.source,row.priority,row.location,row.city,row.type,row.floor,row.tower,byId(rows,row.project)?.title,byId(people,row.assignee)?.name].some(value=>String(value??"").toLowerCase().includes(query.toLowerCase())));
  const assigned=outsiders.includes(user.role);
  const sales=!assigned&&["Lead","Enquiries","Visit","Bookings"].includes(page);
  const buildings=!assigned&&["Unit","Floor view"].includes(page);
  function buildingLink(row){
    if(!["Project","Property"].includes(row.kind))return null;
    const project=row.kind==="Project"?row:data.rows.find(r=>r.kind==="Project"&&r.branch===row.branch&&r.property===row.id);
    if(!project||!items.includes("Unit"))return null;
    return <button onClick={()=>{select(project.branch);setSelectedState("");setAllCities(false);setBuilding(project.id);go("Unit");}}>View units →</button>;
  }
  const approvals=items.includes("Approvals")?approvalList(data,branch,rows,branchPeople.filter(p=>!hideDemo||!p.demo)):[];
  return <LanguageContext.Provider value={language}><div className="hs-desk" data-theme={dark?"dark":"light"} lang={language}>
    <SideMenu {...{navigation,go,counts}} section={section && {...section,active:page}}/>
    <main className="hs-body">
    <div className="co-heading hs-header">
      <div><span className="co-eyebrow">{t(user.role==="Admin"?"Company Super Admin":user.role)} · {user.name}</span><h1>{company.name}</h1></div>
      <div className="co-actions">
        <button title={t(dark?"Light mode":"Dark mode")} aria-label={t(dark?"Light mode":"Dark mode")} onClick={()=>{
          theme(!dark);try{localStorage.setItem("hs-theme",dark?"light":"dark");}catch{/* session only */}
        }}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button>
        <label className="hs-language"><Languages size={18} aria-hidden="true"/>
          <select aria-label="Language / भाषा" value={language} onChange={switchLanguage}>
            <option value="en" lang="en">English</option>
            <option value="hi" lang="hi">हिन्दी</option>
            <option value="mr" lang="mr">मराठी</option>
          </select>
        </label>
        {showState&&<select className="hs-region" aria-label={t("State")} value={region} onChange={e=>{
          if(branchPage){
            setDirectoryState(e.target.value);
            setDirectoryBranch("all");
            return;
          }
          setSelectedState(e.target.value);
          setAllCities(true);
          search("");
        }}>
          <option value="">{t("All states")}</option>
          {[...states].sort((a,b)=>a[1].localeCompare(b[1])).map(([key,name])=><option key={key} value={key}>{key===missingState?t("State not set"):name}</option>)}
        </select>}
        <select aria-label={t("Branch")} value={scope} onChange={e=>{
          const value=e.target.value;
          if(branchPage){
            setDirectoryBranch(value);
            if(value!=="all")select(value);
            return;
          }
          setAllCities(value==="all");
          if(value!=="all")select(value);
          go(value==="all"&&page!=="Owners"?"Property":page);
        }}>
          {(branchPage||items.includes("Property"))&&<option value="all">{t("All branches")}</option>}
          {choices.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select>
        <Alerts count={agendaRows.filter(r=>r.branch===branch && activeNotice(r)).length} {...{go,page}}/><Chatbot key={[account,branch,language,hideDemo,data.version].join("-")} inline t={t} welcome={answerFor("",rows,t)} answer={text=>answerFor(text,rows,t)}/><button disabled={busy} aria-busy={busy} onClick={refresh}>{t("Refresh")}</button>
        <Account {...{user,office,language,switchLanguage,hideDemo,setHideDemo}} logout={async()=>{try{await request("logout");navigate("/company/login",{replace:true});}catch(err){setError(err.message);}}}/>
      </div>
    </div>
    <div className="co-heading hs-page-title">
      <h2>{t(section?.title || titles[page] || page)}</h2>
      {(branchPeople.some(p=>p.demo)||data.rows.some(r=>r.demo)) && <label className="hs-demo"><input type="checkbox" checked={!hideDemo} onChange={()=>setHideDemo(!hideDemo)}/> {t("Show demo records")}</label>}
    </div>
    {showState&&(region||scope!=="all")&&<div className="location-summary">
      <span aria-live="polite">{region===missingState?t("State not set"):states.get(region)||t("All states")} · {scope==="all"?t("All branches"):byId(choices,scope)?.name}</span>
      <button type="button" onClick={()=>{
        if(branchPage){setDirectoryState("");setDirectoryBranch("all");}
        else {setSelectedState("");setAllCities(true);}
      }}>{t("Clear location")}</button>
    </div>}
    <PageTabs {...{section,page,go,counts}}/>
    {!company.current && <p role="alert">{t("Trial or subscription expired. This workspace is read-only.")}</p>}
    {error && <div className="co-actions" role="alert">{error}<button disabled={busy} onClick={refresh}>{t("Refresh")}</button></div>}
    <Notice result={result?.message?{...result,message:t(result.message)}:null}/>
    {["Accounts","Invoice","Expense","Payment"].includes(page) && rows.some(r=>r.demo && ["Invoice","Expense","Payment"].includes(r.kind)) &&
      <aside className="co-notice">{t("Totals include sample transactions. Turn off “Show demo records” to view real amounts only.")}</aside>}
    {!sales&&!buildings&&<SectionStats {...{page,rows,events,metrics}}/>}
    {overview && !["Telecaller","Team Leader"].includes(user.role) && <>
      {user.role==="HR"?<StaffSummary user={user} rows={rows} save={save} people={branchPeople.filter(p=>!hideDemo||!p.demo)}>
        <button className="co-primary" onClick={()=>go("People")}>{t("Employees")}</button>
        <button onClick={()=>go("Attendance")}>{t("Attendance")}</button>
        <button onClick={()=>go("Leave")}>{t("Leave")} · {group("Leave").filter(r=>["Pending","HR review"].includes(r.state)).length}</button>
        <button onClick={()=>go("Approvals")}>{t("Approvals")} · {approvals.length}</button>
      </StaffSummary>:metrics(assigned?[["Linked units",group("Unit").length],["Visits",group("Visit").length],["Amount due",rupees(sum(outstanding))],["Requests",group("Request").length]]:
        user.role==="Accountant"?[["Outstanding",rupees(sum(outstanding))],["Collected",rupees(received)],["Expenses",rupees(spent)]]:
        [["Open leads",rows.filter(openLead).length],["Active tasks",group("Task").filter(r=>r.state==="Open").length],["Visits",group("Visit").length],["Available units",group("Unit").filter(r=>r.state==="Available").length]])}
      {user.role!=="HR"&&<div className="hs-quick">
        {items.includes("Approvals")&&<button onClick={()=>go("Approvals")}>{t("Approvals")} · {approvals.length}</button>}
        {({Admin:["Analytics","Branches","People"],Customer:["My enquiries","My bookings","Visit"],Owner:["My properties","My agreements","Rental income"],Tenant:["Invoice","My agreements","My maintenance"],Agent:["Calling desk","Lead","Visit","Task"],Manager:["Calling desk","Lead","Bookings","Manage assignments"],Accountant:["Invoice","Payment","Accounts"]}[user.role]||["Request","Invoice","Visit"]).filter(k=>items.includes(k)).map(k=><button key={k} onClick={()=>go(k)}>{t(titles[k]||k)} →</button>)}
      </div>}
      <Showcase properties={group("Property")} go={go}/>
      {user.role==="HR"?<section className="co-card">
        <h2>{t("Awaiting approval")}</h2>
        {branchPeople.filter(p=>p.onboarding==="Awaiting approval"&&["Agent","Team Leader","Telecaller","Accountant","Manager"].includes(p.role)).map(p=>
          <div key={p.id} className="org-line"><strong>{p.name}</strong><Review user={user} person={p} save={save} mail={mail}/></div>)}
        {!branchPeople.some(p=>p.onboarding==="Awaiting approval"&&["Agent","Team Leader","Telecaller","Accountant","Manager"].includes(p.role))&&<p>{t("No outstanding items.")}</p>}
      </section>:<h2>{t("Upcoming and overdue")}</h2>}
    </>}
    {!branchPage&&!allProperties&&!allOwners&&office.enabled===false&&<aside className="co-notice">This branch is inactive. Manage access under Branches.</aside>}
    <fieldset key={(buildings?"units":page)+scope+region} className="co-enter" data-module={page} disabled={!company.current||busy||(!allProperties&&!allOwners&&office.enabled===false&&!["Branches","People"].includes(page))}>
      {portalPages[user.role]?.includes(page)&&<ClientDesk key={page+branch} {...{page,user,branch,save}} rows={(data.clientDesk||[]).filter(r=>!hideDemo||!r.demo)}/>}
      {(["Calling campaigns","Leaderboard","Escalations","Daily reports","Calling desk","Teams & targets","Sales performance","Call history"].includes(page)||overview&&["Team Leader","Telecaller"].includes(user.role))&&
        <CallingDesk key={[page,branch,hideDemo].join("-")} {...{page,branch,user,save,rows,hideDemo,go}} data={data.calling?.find(x=>x.branch===branch)}/>}
      {page==="Campaigns"&&<CampaignSummary rows={rows}/>}
      {["WhatsApp","Email marketing"].includes(page)&&user.role==="Admin"&&<ReminderDesk key={branch+page} {...{branch,page,refresh}}/>}
      {page==="Security"&&assigned&&<Preferences {...{user,save}}/>}
      {page==="Security"&&<Security {...{data,refresh}}/>}
      {page==="Approvals"&&<Approvals items={approvals} go={go}/>}
      {page==="Payment"&&allowed(user,"Manage payments")&&<Statement key={branch} {...{rows,save}}/>}
      {overview&&outsiders.includes(user.role)&&rows.filter(r=>r.client===user.id&&((r.kind==="Visit"&&r.state==="Scheduled"&&r.due>=today())||(r.kind==="Invoice"&&r.state==="Due"))&&Date.parse(r.due)-Date.parse(today())<=3*86400000).map(r=>
        <div className="co-card wf-line" key={r.id}><span>{r.kind==="Visit"?"Upcoming visit":r.due<today()?"Payment overdue":"Payment due"} · {r.title}<small>{r.due} {r.time} {r.cents!=null&&rupees(r.cents)}</small></span><button onClick={()=>go(r.kind)}>View {r.kind.toLowerCase()}s</button></div>)}
      {["Field work","Team room","Inspections","Possession","Financial overview","Service desk"].includes(page)&&<Workplace key={"ops"+page+branch+hideDemo} {...{page,branch,data,rows,hideDemo,save,refresh}} people={branchPeople}/>}
      {["Recruitment","Letters","Hierarchy","Appraisals","Exits"].includes(page)&&<HRDesk key={page+branch} {...{data,branch,office,page,go,mail,save}} people={branchPeople.filter(p=>!p.demo)}/>}
      {["Attendance","Payroll"].includes(page)&&<StaffDesk payroll={page==="Payroll"} key={page+branch} {...{data,branch,save}} people={branchPeople}/>}
      {page==="Invoice"&&outstanding.length>0&&<details className="co-card staff-report"><summary>Outstanding by customer · {outstanding.length} invoices</summary>
        <div><table><thead><tr><th>Customer</th><th>Not overdue</th><th>1–30 days late</th><th>31+ days late</th></tr></thead>
          <tbody>{[...new Set(outstanding.map(r=>r.client))].map(id=>{
            const unpaid=outstanding.filter(r=>r.client===id);
            return <tr key={id}><td>{byId(people,id)?.name||id||"Unassigned"}</td>{[0,1,31].map(min=>
              <td key={min}>{rupees(sum(unpaid.filter(r=>{
                const days=(Date.parse(today())-Date.parse(r.due))/86400000;
                return min===0?days<=0:min===1?days>0&&days<=30:days>30;
              })))}</td>)}</tr>;
          })}</tbody>
        </table></div>
      </details>}
      {!sales&&<Operations {...{page,rows,branch,user,save,company,office}} people={branchPeople.filter(p=>!hideDemo||!p.demo)}/>}
      {page==="Property map"&&<PropertyMap properties={group("Property")}/>}
      {page==="Sales pipeline"&&<Pipeline {...{rows,save,user,people}}/>}
      {["Calendar","Notifications","Follow-ups","WhatsApp","Email marketing"].includes(page)&&<Agenda rows={agendaRows} {...{page,company,people}}/>}
      {["Analytics","Reports"].includes(page)&&<Insights {...{data,branch,hideDemo,metrics}}/>}
      {allProperties&&allowed(user,"Add property")&&<small>{t("Choose a city to add or import properties.")}</small>}
      {!sales && !buildings && !overview && !allProperties && <Entry regionName={region===missingState?"":states.get(region)||office.state||""} key={"entry-"+page+branch} {...{page,branch,people,rows,user,mail,save,busy}}/>}
      {page==="Property" && (user.role!=="Agent"||allowed(user,"Export data")) && <PropertyTransfer canExport={allowed(user,"Export data")} key={"transfer-"+scope} rows={group("Property")} branch={scope} editable={!allProperties&&!user.readOnly&&user.role!=="Agent"} save={save}/>}
      {page==="Branches"&&<>
        <Offices offices={offices} defaultState={states.get(region)} jobs={company.jobs} branches={scope==="all"?choices:choices.filter(b=>b.id===scope)}
          select={id=>{select(id);setSelectedState("");setAllCities(false);}}
          {...{data,user,people,save,mail,hideDemo,go}}/>
      </>}
      {page==="People"&&<StaffSummary {...{user,rows,save}} people={branchPeople.filter(p=>!hideDemo||!p.demo)}><Invite jobs={company.jobs} {...{office,people,user,save,mail}}/></StaffSummary>}
      {!allOwners&&clientRole&&<Invite jobs={company.jobs} {...{office,people,user,save,clientRole,mail}}/>}
      {(page==="People"||clientRole) && <Directory key={scope+page} people={(allOwners?people:branchPeople).filter(p=>(!hideDemo||!p.demo)&&(clientRole?p.role===clientRole:!outsiders.includes(p.role)))}>{p=><article key={p.id} className="co-card">
        <Profile person={p}/>{clientRole&&<History person={p} rows={allOwners?data.rows:rows}/>}{!clientRole&&<StaffFiles person={p} documents={data.staffDocuments} {...{branch,save,user}}/>}{clientRole==="Owner"&&<OwnerDetails person={p} branches={branches} rows={allOwners?data.rows:rows}/>}{!clientRole&&<Review {...{user,save,mail}} person={p}/>}{!clientRole&&user.role==="Admin"&&<Membership person={p} {...{branches,save}}/>}{!clientRole&&user.role==="Admin"&&<Employee person={p} people={branchPeople} save={save} user={user}/>}
        <div className="co-actions">{user.role==="Admin"&&(!p.onboarding||p.onboarding==="Approved")&&!p.demo && p.branch && p.id!==user.id && (p.role!=="Admin" || people[0].id===user.id) && <select aria-label={"Access for "+p.name} value={p.suspended?"suspended":!p.enabled?"disabled":p.readOnly?"readonly":"enabled"}
          onChange={e=>save({action:"access",id:p.id,access:e.target.value})}>
          <option value="enabled">{t("Standard access")}</option>{p.role!=="Admin" && <option value="readonly">{t("Read only")}</option>}<option value="suspended">Suspend</option><option value="disabled">{t("Disable account")}</option>
        </select>}
        {user.role==="Admin" && p.needsPassword && p.enabled && !p.demo && p.id!==user.id && (p.role!=="Admin" || people[0].id===user.id) &&
          <button onClick={()=>save({action:"sendSetup",id:p.id})}>Send password setup link</button>}
        {clientRole && user.role==="Admin"&&p.id!==user.id && p.enabled && <button onClick={()=>save({action:"resend",id:p.id,delivery:mail?"email":"manual"})}>{t(mail?"Email invitation":"Reissue link")}</button>}</div>
      </article>}</Directory>}
      {page==="Lead" && metrics([["Hot leads",rows.filter(r=>openLead(r)&&r.priority==="Hot").length],["Won value",rupees(sum(group("Lead").filter(r=>r.state==="Won")))],["Potential value",rupees(sum(rows.filter(openLead))) ]])}
      {page==="Accounts" && <>
        {metrics([["Receivables",rupees(sum(outstanding))],["Payments",rupees(received)],["Expenses",rupees(spent)],["Net cash",rupees(received-spent)]])}
        <Ledger rows={rows}/>
      </>}

      {page==="Transactions"&&<Ledger rows={rows}/>}
      {page==="Assignment history"&&<article className="co-card"><h3>Property & project assignments</h3>
        <ol className="assignment-log">{rows.filter(r=>["Property","Project"].includes(r.kind))
          .flatMap(r=>(r.assignments||[]).map(a=>({...a,row:r})))
          .sort((a,b)=>Date.parse(b.time)-Date.parse(a.time))
          .map(({row,time,by,to})=><li key={row.id+time}><strong>{row.title}</strong><span>{by} → {to}</span><time dateTime={time}>{new Date(time).toLocaleString()}</time></li>)}</ol>
        {!rows.some(r=>r.assignments?.length)&&<p>No assignment history in this branch.</p>}</article>}
      {page==="Assignment requests"&&<div className="co-grid">{records.map(r=><article key={r.id} className="co-card">
        <h3>{r.title}</h3><p>{byId(people,r.assignee)?.name} · {r.state}</p>
        {r.state==="Pending"&&allowed(user,"Assign property")&&!user.readOnly&&<div className="co-actions">{["Approved","Rejected"].map(state=><button key={state} onClick={()=>save({action:"reviewProperty",id:r.id,state})}>{state==="Approved"?"Approve":"Reject"}</button>)}</div>}
      </article>)}{!records.length&&<p>No assignment requests.</p>}</div>}
      {page==="Activity" && <Timeline events={events}/>}
      {sales?<SalesDesk {...{page,rows,people,branch,user,save}} entry={<Entry {...{page,branch,people,rows,user,save}}/>} record={(row,submit)=><Record {...{row,people,rows,user,busy}} inDrawer save={submit}/>}/>:page==="Manage assignments"?<Assignments {...{records,people,user,save}} details={(row,submit)=><Record inDrawer onBuilding={buildingLink(row)} {...{row,people,rows,user,busy}} save={submit}/>}/>:buildings?<Buildings key={branch+building} selected={building} choose={id=>{setBuilding(id);window.scrollTo(0,0);}} floorView={page==="Floor view"}
        {...{rows,user,people,save,events,metrics}} record={(row,submit)=><Record key={row.id} {...{row,people,rows,user,busy}} save={submit} inDrawer/>}/>:
      (page==="Property" || page==="Assigned properties") ? <PropertyBrowser headerState={propertyPage} key={"browser-"+scope} {...{records,rows,people}}>
        {(row,flats,units,compare) => <fieldset key={row.id} disabled={allProperties && byId(branches,row.branch)?.enabled===false}>
          <ListingCard compare={compare} row={row} units={units} link={buildingLink(row)} assignee={byId(people,row.assignee)?.name}>
            {(report,close)=><Record inDrawer {...{row,people,rows,user,busy}} save={async input=>{
              const saved=await save(input,report);
              if(saved)close();
              return saved;
            }}>{!buildingLink(row)&&flats}</Record>}
          </ListingCard>
        </fieldset>}
      </PropertyBrowser> : ((overview&&!["HR","Team Leader","Telecaller"].includes(user.role)) || inventory || stages[page]) && <>
        {!overview && <input type="search" placeholder={t("Search")+" · "+t(titles[page]||page)} value={query} onChange={e=>search(e.target.value)}/>}
        <Paged items={show} empty={overview?"No outstanding items.":"No matching records in this branch."}>{part=><div className="co-grid">{part.map(row=><fieldset key={row.id+row.state} disabled={allProperties&&byId(branches,row.branch)?.enabled===false}><Record onBuilding={buildingLink(row)} {...{row,people,rows,user,save,busy}}/></fieldset>)}</div>}</Paged>
      </>}
    </fieldset>

    <small>{t("Company sign-in ID")} · {company.id}</small>
    </main></div></LanguageContext.Provider>;
}
