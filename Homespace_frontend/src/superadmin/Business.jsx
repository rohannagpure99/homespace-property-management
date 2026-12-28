import { useEffect, useState } from "react";
import { businessRequest } from "./businessApi";
import BusinessAccess from "./BusinessAccess";
import { adminRequest } from "./adminApi";
import { Metrics, Status } from "./RecordUI";
import "./Business.css";
import Agenda from "./Agenda";

import { createDemo, saveDemo } from "./businessDemo";
import BusinessTools from "./BusinessTools";
import { labels } from "./businessLanguages";

const pages = {
  Company: "Companies", Branch: "Branches", Member: "Team", Lead: "Sales pipeline",
  Task: "Tasks", Calendar: "Agenda", Document: "Document register", Target: "Targets",
  Invoice: "Invoices", Expense: "Expenses", Rent: "Rent", Campaign: "Campaigns",
  Ticket: "Support", Report: "Reports", History: "Activity", Tools: "Services"
};
const money = value => value == null ? "—" : "₹" + Number(value).toLocaleString("en-IN");
const total = rows => rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
const closed = ["Paid", "Cancelled", "Resolved", "Done", "Won", "Lost", "Finished", "Achieved", "Missed", "Rejected"];
const today = () => new Date().toLocaleDateString("sv-SE");

function download(rows) {
  const quote = value => {
    let text = String(value ?? "");
    if (/^\s*[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  const lines = [Object.keys(rows[0]), ...rows.map(row => Object.values(row))];
  const csv = lines.map(line => line.map(quote).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\uFEFF", csv], {type: "text/csv;charset=utf-8"}));
  link.download = "HomeSpace-report.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export default function Business({preview=false}) {
  const [demo, setDemo] = useState(true);
  const [language, setLanguage] = useState("en");
  return <>
    <div className="sa-source flex-wrap d-flex gap-2 align-items-center mb-3">
      <strong>{demo ? "Demo · Fictional data · Changes reset when you leave" : "Live workspace"}</strong>
      <select aria-label="Workspace language" className="form-select w-auto" value={language} onChange={e => setLanguage(e.target.value)}>
        <option value="en">English</option><option value="hi">हिन्दी</option><option value="mr">मराठी</option>
      </select>
      {!preview && <button className="btn btn-outline-primary" onClick={() => setDemo(!demo)}>{demo ? "Open live workspace" : "Explore demo"}</button>}
    </div>
    <Workspace key={String(demo)} demo={demo} language={language} />
  </>;
}

function Workspace({demo, language}) {
  const lang = labels[language];
  const title = key => lang[key] || pages[key];
  const [data, setData] = useState(() => demo ? createDemo() : null);
  const [staff, setStaff] = useState(data?.staff || []);
  const [companyId, setCompany] = useState(null);
  const [branchId, setBranch] = useState(null);
  const [page, setPage] = useState("Company");
  const [draft, setDraft] = useState(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [lockedOut,setLockedOut] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (demo) return;
    const controller = new AbortController();
    const options = {signal: controller.signal};
    Promise.all([businessRequest("business", options), adminRequest("", options)])
      .then(([result, users]) => {
        if (controller.signal.aborted) return;
        setData(result);
        setStaff(users.filter(u => ["AGENT", "MANAGER"].includes(u.role)));
      }).catch(err => { if (!controller.signal.aborted) {setError(err.message);setLockedOut(err.status===428);} });
    return () => controller.abort();
  }, [reload, demo]);

  function refresh() {
    if (demo) return;
    setError("");
    setLockedOut(false);
    setData(null);
    setReload(value => value + 1);
  }

  if (lockedOut) return <BusinessAccess locked onSuccess={refresh}/>;
  if (!data) return <section className="sa-records">{error
    ? <div role="alert"><h3>Live Business is unavailable</h3><p>{error} You can explore the isolated demo above without changing live records.</p> <button className="btn btn-outline-primary" onClick={refresh}>Retry</button></div>
    : <p role="status">Loading workspace…</p>}</section>;

  const {records, stages, events} = data;
  const companies = records.filter(row => row.kind === "Company");
  const company = companies.find(row => row.id === companyId) ?? companies[0];
  const branches = records.filter(row => row.kind === "Branch" && row.parentId === company?.id);
  const branch = branches.find(row => row.id === branchId) ?? branches[0];
  const work = records.filter(row => branch && row.parentId === branch.id);
  const members = work.filter(row => row.kind === "Member");
  const team = staff.filter(user => members.some(row => row.staffId === user.id));
  const email = id => staff.find(user => user.id === id)?.email || "—";
  const due = work.filter(row => row.dueDate && !closed.includes(row.status)).sort((a,b) => a.dueDate.localeCompare(b.dueDate));
  const leads = work.filter(row => row.kind === "Lead");
  const won = leads.filter(row => row.status === "Won");
  const scope = page === "Company" ? companies : page === "Branch" ? branches :
    page === "Calendar" ? due : page === "Report" ? work : work.filter(row => row.kind === page);
  const matches = row => [row.title, row.status, row.notes, row.kind, email(row.staffId)]
    .some(value => value?.toLowerCase().includes(query.trim().toLowerCase()));
  const rows = scope.filter(matches);
  const directory = [company, branch, ...work].filter(Boolean);
  const history = events.map(event => ({...event, record: directory.find(r => r.id === event.recordId)}))
    .filter(event => event.record && matches(event.record));
  const isOrg = ["Company","Branch","Member"].includes(draft?.kind);
  const isMember = draft?.kind === "Member";
  const amountRequired = ["Target","Rent","Invoice","Expense"].includes(draft?.kind);
  const dateRequired = ["Task","Target","Rent"].includes(draft?.kind);

  function open(next) {
    setPage(next);
    setQuery("");
    setError("");
  }

  const agents = team.filter(user => user.role === "AGENT").map(agent => {
    const assigned = leads.filter(row => row.staffId === agent.id);
    const wins = assigned.filter(row => row.status === "Won");
    return {agent, active:assigned.filter(row => !closed.includes(row.status)).length, wins:wins.length, value:total(wins)};
  }).sort((a,b) => a.active - b.active || a.agent.id - b.agent.id);

  function add() {
    const parentId = page === "Company" ? null : page === "Branch" ? company.id : branch.id;
    setDraft({kind: page, parentId, title: "", notes: "", status: stages[page][0], staffId: page === "Lead" ? agents[0]?.agent.id ?? null : null});
  }

  async function save(row) {
    setBusy(true);
    setError("");
    try {
      const {id, ...body} = row;
      let saved;
      if (demo) {
        const result = saveDemo(data,row);
        saved = result.saved;
        setData(result.next);
      } else saved = await businessRequest("business" + (id ? "/" + id : ""), {
        method: id ? "PUT" : "POST", body: JSON.stringify(body)
      });
      setCompany(row.kind === "Company" ? saved.id : company?.id);
      setBranch(row.kind === "Branch" ? saved.id : row.kind === "Company" ? null : branch?.id);
      setDraft(null);
      setQuery("");
      refresh();
    } catch (err) {
      if (err.status===428) setLockedOut(true);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const locked = busy || !!draft;
  return <section className="sa-records hs-business">
    <header>
      <div><h2>{lang.heading}</h2><p>{demo ? "Sample workspace · No live changes" : "Local Business records · Separate from the property database"}</p></div>
      {!demo && <button className="btn btn-outline-primary" disabled={locked} onClick={refresh}>Refresh</button>}
    </header>
    <div className="hs-fields">
      <label>Company<select disabled={locked || !company} value={company?.id || ""} onChange={e => {
        setCompany(Number(e.target.value)); setBranch(null); open("Branch");
      }}>{!company && <option>Create a company first</option>}
        {companies.map(row => <option key={row.id} value={row.id}>{row.title} · #{row.id}</option>)}
      </select></label>
      <label>Branch<select disabled={locked || !branch} value={branch?.id || ""} onChange={e => {
        setBranch(Number(e.target.value)); open("Member");
      }}>{!branch && <option>Add a branch</option>}
        {branches.map(row => <option key={row.id} value={row.id}>{row.title} · #{row.id}</option>)}
      </select></label>
    </div>
    {branch && <Metrics items={[["Team members", members.length], ["Open leads", leads.filter(row => !closed.includes(row.status)).length],
      ["Won value", money(total(won))], ["Past due", due.filter(row => row.dueDate < today()).length]]} />}
    <nav aria-label="Business tools">{Object.keys(pages).map(key =>
      <button key={key} aria-pressed={key === page} disabled={locked || (key === "Branch" ? !company : key !== "Company" && key !== "History" && !branch)}
        onClick={() => open(key)}>{title(key)}</button>)}</nav>
    {page === "Tools" ? <BusinessTools key={branch.id} demo={demo} branch={branch} company={company} work={work} data={data} onRefresh={refresh} /> : <>
    <header>
      <h3>{title(page)}</h3>
      <input type="search" aria-label="Search records" placeholder="Search records or staff" value={query} onChange={e => setQuery(e.target.value)} />
      {page !== "History" && <button className="btn btn-outline-primary" disabled={!rows.length} onClick={() => download(rows.map(row => ({
        Type:row.kind, Name:row.title, Staff:email(row.staffId), Status:row.status, Due:row.dueDate, INR:row.amount, Notes:row.notes
      })))}>Export CSV</button>}
      {stages[page] && <button disabled={locked} className="btn btn-primary" onClick={add}>+ Add {page.toLowerCase()}</button>}
    </header>
    {draft && <form onSubmit={e => { e.preventDefault(); save(draft); }}>
      <h3>{draft.id ? "Edit" : "New"} {draft.kind.toLowerCase()}</h3>
      {draft.kind === "Lead" && !draft.id && <p>
        {agents.length ? "The agent with the fewest open leads is preselected. You can change the selection." : "Add an agent in Team to enable workload-based assignment."}
      </p>}
      {draft.kind === "Lead" && leads.some(row => row.id !== draft.id && row.title.trim().toLowerCase() === draft.title.trim().toLowerCase()) &&
        <p role="alert">A lead with this name and contact already exists in this branch.</p>}
      <fieldset className="hs-fields" disabled={busy}>
        {!isMember && <label>{draft.kind === "Lead" ? "Customer and contact" : "Name or reference"}
          <input required maxLength={150} value={draft.title} onChange={e => setDraft({...draft,title:e.target.value})} /></label>}
        {(!isOrg || isMember) && <label>{isMember ? "Staff account" : "Assigned to"}
          <select disabled={isMember && !!draft.id} required={isMember} value={draft.staffId || ""} onChange={e => {
            const staffId = Number(e.target.value) || null;
            setDraft({...draft, staffId, title:isMember ? email(staffId) : draft.title});
          }}>
            <option value="">{isMember ? "Select staff" : "Unassigned"}</option>
            {(isMember ? staff : team).map(user => <option key={user.id} value={user.id}>{user.email} · {user.role}</option>)}
          </select></label>}
        {isMember && <label>Branch access<select value={draft.accessMode || "view"} onChange={e=>setDraft({...draft,accessMode:e.target.value})}>
          <option value="view">View only</option>
          <option value="progress">View and update progress</option>
          <option value="custom">Custom role</option>
          <option value="blocked">No access</option>
        </select></label>}
        {isMember && draft.accessMode==="custom" && <>
          <label>Branch role name<input required maxLength={45} value={draft.policy?.name || ""} onChange={e=>setDraft({...draft,policy:{...draft.policy,name:e.target.value}})} /></label>
          {["Lead","Task","Ticket","Target"].map(kind=><label key={kind}>{kind} permissions
            <select value={draft.policy?.[kind] || "blocked"} onChange={e=>setDraft({...draft,policy:{...draft.policy,[kind]:e.target.value}})}>
              <option value="blocked">Hidden</option><option value="view">View</option><option value="progress">View and update</option>
            </select>
          </label>)}
        </>}
        {!isOrg && <>
          <label>Status<select value={draft.status} onChange={e => setDraft({...draft,status:e.target.value})}>
            {stages[draft.kind].map(stage => <option key={stage}>{stage}</option>)}
          </select></label>
          <label>{draft.kind === "Document" ? "Expiry date" : draft.kind === "Lead" ? "Follow-up date" : "Due date"}
            <input type="date" required={dateRequired} value={draft.dueDate || ""} onChange={e => setDraft({...draft,dueDate:e.target.value || null})} /></label>
          {(amountRequired || ["Lead","Campaign"].includes(draft.kind)) && <label>Amount (₹)
            <input type="number" min={amountRequired ? "0.01" : "0"} step="0.01" required={amountRequired} value={draft.amount ?? ""}
              onChange={e => setDraft({...draft,amount:e.target.value || null})} /></label>}
        </>}
      </fieldset>
      <label>{draft.status === "Lost" ? "Reason for loss" : "Notes"}
        <textarea disabled={busy} required={draft.status === "Lost"} maxLength={1500} value={draft.notes || ""} onChange={e => setDraft({...draft,notes:e.target.value})} /></label>
      <footer><button type="button" className="btn btn-outline-primary" disabled={busy} onClick={() => {setDraft(null); setError("");}}>Cancel</button>
        <button disabled={busy} className="btn btn-primary">{busy ? "Saving…" : "Save"}</button></footer>
    </form>}
    {error && <p role="alert">{error}</p>}
    {page === "Report" && <Metrics items={[
      ["Lead conversion", leads.length ? Math.round(100 * won.length / leads.length) + "%" : "—"],
      ...["Invoice","Expense","Rent"].map(kind => [kind + " · paid", money(total(work.filter(row => row.kind === kind && row.status === "Paid")))])
    ]} />}
    {page === "Report" && agents.length > 0 && <div className="hs-scroll mb-4">
      <h3>Agent performance · All branch leads</h3>
      <table><thead><tr><th>Agent</th><th>Open leads</th><th>Won</th><th>Won value</th></tr></thead>
      <tbody>{agents.map(({agent,active,wins,value}) => <tr key={agent.id}>
        <td>{agent.email}</td><td>{active}</td><td>{wins}</td><td>{money(value)}</td>
      </tr>)}</tbody></table>
    </div>}
    {page === "Calendar" && <Agenda rows={rows} onEdit={setDraft} locked={locked}/>}
    {page === "Lead" ? <div className="hs-board">
      {stages.Lead.map(stage => {
        const cards = rows.filter(row => row.status === stage);
        return <section key={stage} onDragOver={event => event.preventDefault()} onDrop={event => {
          event.preventDefault();
          const id = Number(event.dataTransfer.getData("application/x-homespace-lead"));
          const lead = rows.find(row => row.id === id);
          if (locked || !lead || lead.status === stage) return;
          const next = {...lead,status:stage};
          if (stage === "Lost") setDraft(next);
          else save(next);
        }}>
          <strong>{stage} · {cards.length}</strong><p>{money(total(cards))}</p>
          {cards.map(row => <button key={row.id} draggable={!locked} disabled={locked}
            onDragStart={e => e.dataTransfer.setData("application/x-homespace-lead",String(row.id))}
            onClick={() => setDraft(row)}>
            <strong>{row.title}</strong><span>{money(row.amount)}</span>
            <small>{email(row.staffId)}</small><small>{row.dueDate}</small>
          </button>)}
        </section>;
      })}
    </div> : page === "History" ? <div>
      {history.map(event => <p key={event.id}><strong>{event.record.title}</strong> · {event.action} · {event.actor} · {new Date(event.occurredAt).toLocaleString()}</p>)}
      {!history.length && <p>No activity in this selection.</p>}
    </div> : <div className="hs-scroll">
      <table><thead><tr>{["Record","Staff","Status","Due","Amount","Action"].map(label => <th key={label}>{label}</th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.id}>
          <td><strong>{row.title}</strong><small>{row.staffRole || row.kind} #{row.id}</small></td>
          <td>{email(row.staffId)}</td><td><Status value={row.kind==="Member" ? row.policy?.name || row.accessMode || "view" : row.status}/></td>
          <td>{row.dueDate || "—"}</td><td>{money(row.amount)}</td>
          <td><button className="btn btn-outline-primary" disabled={locked} onClick={() => setDraft(row)}>Edit</button></td>
        </tr>)}</tbody>
      </table>
      {!rows.length && <p>{query ? "No matches." : page === "Company" ? "Add your first company, then create a branch and add team members." : "No records yet."}</p>}
    </div>}
    </>}
  </section>;
}