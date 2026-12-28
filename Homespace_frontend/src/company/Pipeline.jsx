import {useRef, useState} from "react";
import {ChevronLeft, ChevronRight, CalendarDays, Search} from "lucide-react";
import {stages, today} from "../../business-server/companyRules.mjs";
import {rupees} from "./api";
import {useText} from "./language";
import "./pipeline.css";

const names = {New:"New lead", Viewing:"Site visit", Won:"Sold"};
const colors = ["#2563eb","#0284c7","#0d9488","#7c3aed","#d97706","#db6a38","#4f46e5","#15803d","#be4454"];
const open = lead => !["Won","Lost"].includes(lead.state);
const amount = lead => lead.expected || lead.cents || 0;
const total = leads => rupees(leads.reduce((sum, lead) => sum + amount(lead), 0));
const date = new Intl.DateTimeFormat("en-IN", {day:"numeric",month:"short",year:"2-digit"});

export function Pipeline({rows, save, user, people}) {
  const t = useText();
  const track = useRef(null);
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState("");
  const [lateOnly, setLateOnly] = useState(false);
  const [edges, setEdges] = useState({start:true,end:false});
  const staff = new Map(people.map(person => [person.id, person.name]));
  const now = today();
  const overdue = lead => open(lead) && lead.due && lead.due < now;
  const query = search.trim().toLowerCase();
  const leads = rows.filter(r => r.kind === "Lead" && (!priority || priority === r.priority)
    && [r.title,r.location,r.city,staff.get(r.assignee)].join(" ").toLowerCase().includes(query));
  const visible = lateOnly ? leads.filter(overdue) : leads;
  const lanes = stages.Lead.map(state => ({
    state, label:t(names[state] || state), cards:visible.filter(r => r.state === state)
  }));

  function move(id, state) {
    const lead = visible.find(r => r.id === id);
    if (user.readOnly || !lead || lead.state === state || track.current.closest("fieldset:disabled")) return;
    const reason = state === "Lost" ? window.prompt(t("Why was this lead lost?"))?.trim() : "";
    if (state !== "Lost" || reason) save({action:"stage",id,state,reason});
  }

  function navigate(direction) {
    const board = track.current;
    const step = board.children[1].offsetLeft - board.children[0].offsetLeft;
    board.scrollBy({left:direction * step});
  }

  return <div className="sp-board">
    <div className="sp-summary">
      <div>{t("Open leads")}<strong>{leads.filter(open).length}</strong></div>
      <div>{t("Open value")}<strong>{total(leads.filter(open))}</strong></div>
      <div>{t("Sold")}<strong>{leads.filter(r => r.state === "Won").length}</strong></div>
      <div>{t("Overdue follow-ups")}<strong>{leads.filter(overdue).length}</strong></div>
    </div>
    <div className="sp-tools">
      <label><Search size={17}/><input type="search" aria-label={t("Search leads")} placeholder={t("Search leads, locations or staff")} value={search} onChange={e => setSearch(e.target.value)}/></label>
      <select aria-label={t("Priority")} value={priority} onChange={e => setPriority(e.target.value)}>
        <option value="">{t("All priorities")}</option>
        {["Hot","Warm","Cold"].map(p => <option key={p} value={p}>{t(p)}</option>)}
      </select>
      <button aria-pressed={lateOnly} onClick={() => setLateOnly(!lateOnly)}>{t("Overdue only")}</button>
      <select aria-label={t("Go to stage")} value="" onChange={e => track.current.children[e.target.value].scrollIntoView({block:"nearest",inline:"start"})}>
        <option value="" disabled>{t("Go to stage")}</option>
        {lanes.map((lane,i) => <option key={lane.state} value={i}>{lane.label} ({lane.cards.length})</option>)}
      </select>
      <button disabled={edges.start} aria-label={t("Previous stage")} onClick={() => navigate(-1)}><ChevronLeft size={18}/></button>
      <button disabled={edges.end} aria-label={t("Next stage")} onClick={() => navigate(1)}><ChevronRight size={18}/></button>
    </div>
    {!visible.length && <p role="status">{t("No matching leads")}</p>}
    <div className="sp-track" ref={track} onScroll={({currentTarget:b}) => setEdges({start:b.scrollLeft<2,end:b.scrollLeft+b.clientWidth>=b.scrollWidth-2})}>
      {lanes.map(({state,label,cards},i) => <section key={state} style={{"--tone":colors[i]}}
        onDragOver={e => e.preventDefault()} onDrop={e => {e.preventDefault();move(e.dataTransfer.getData("text/plain"),state);}}>
        <header><b>{label}</b><span>{cards.length}</span><small>{total(cards)}</small></header>
        <div className="sp-stack">
          {!cards.length && <small>{t("No leads")}</small>}
          {cards.map(r => <article className="sp-card" key={r.id} draggable={!user.readOnly}
            onDragStart={e => e.dataTransfer.setData("text/plain",r.id)}>
            <div><b>{r.title}</b><em data-level={r.priority}>{t(r.priority || "Unrated")}</em></div>
            <small>{t("Score")} {{Hot:90,Warm:60,Cold:30}[r.priority] || 0}/100 {r.demo && " · "+t("Demo")}</small>
            <strong>{rupees(amount(r))}</strong>
            <small>{r.location || r.city || "—"}</small>
            <footer><span>{staff.get(r.assignee) || t("Unassigned")}</span>
              {r.due && <time dateTime={r.due} className={overdue(r) ? "sp-late" : ""}><CalendarDays size={13}/>{date.format(new Date(r.due+"T12:00:00"))}</time>}
            </footer>
            {r.reason && <small>{r.reason}</small>}
            <select aria-label={t("Move")+" "+r.title} value={state} disabled={user.readOnly} onChange={e => move(r.id,e.target.value)}>
              {lanes.map(l => <option key={l.state} value={l.state}>{l.label}</option>)}
            </select>
          </article>)}
        </div>
      </section>)}
    </div>
  </div>;
}
