import {useState,useRef,useEffect} from "react";
import {
  House, LayoutDashboard, Users, MapPin, CalendarDays, Building2, KeyRound, Inbox,
  Receipt, Wallet, ChartColumn, Activity, ListChecks, FileText, Contact, Menu,
  Bell, ChevronDown, Search, ShieldCheck, CalendarCheck, MapPinned, FolderOpen,
  ClipboardList, MessageSquare, BookMarked, UserRound, ContactRound, UsersRound,
  ScrollText, Wrench, Banknote, Percent, HandCoins, Megaphone, Send, Settings, LifeBuoy,
  ChartPie, X, BriefcaseBusiness
} from "lucide-react";
import {label} from "./menuModel";

import {useText} from "./language";
import "./navigation.css";

const icons = {
  Overview:LayoutDashboard, Analytics:ChartPie, Branches:MapPin, People:Users,
  "Roles & permissions":ShieldCheck, Attendance:CalendarCheck, Property:House,
  "Manage assignments":ClipboardList, Project:Building2, Unit:KeyRound,
  "Property map":MapPinned, Documents:FolderOpen, Lead:Contact, Enquiries:MessageSquare,
  Visit:CalendarDays, Bookings:BookMarked, Customers:UsersRound, Owners:ContactRound,
  Tenants:UserRound, Agreements:ScrollText, Maintenance:Wrench, Task:ListChecks,
  Request:Inbox, Calendar:CalendarDays, Invoice:FileText, Expense:Wallet, Payment:Receipt,
  Accounts:ChartColumn, Commissions:Percent, "Rent collection":HandCoins, Campaigns:Megaphone,
  WhatsApp:Send, Activity, "Company settings":Settings, Support:LifeBuoy, Transactions:Banknote
};

export function PageTabs({section,page,go,counts}) {
  const t = useText();
  if (!section || section.pages.length < 2) return null;
  return <nav className="hs-page-tabs" aria-label={t(section.title)}>
    {section.pages.map(key => <button key={key} aria-current={page === key ? "page" : undefined}
      onClick={() => go(key)}>{t(label(key))}{counts[key] ? " ("+counts[key]+")" : ""}</button>)}
  </nav>;
}

export function Alerts({count,go,page}) {
  const t = useText();
  return <button className="hs-alerts" aria-label={t("Notifications")+" ("+count+")"}
    title={t("Notifications")} aria-current={page === "Notifications" ? "page" : undefined}
    onClick={() => go("Notifications")}><Bell size={19}/>{count > 0 && <span>{count}</span>}</button>;
}

const groupIcons = {
  Dashboard:LayoutDashboard, Organization:BriefcaseBusiness, Properties:Building2,
  "Sales & CRM":ChartColumn, Clients:UsersRound, Productivity:ListChecks,
  Finance:Wallet, Marketing:Megaphone, Administration:Settings
};

export function SideMenu({navigation,section,go,counts}) {
  const t = useText();
  const [open,setOpen] = useState(false);
  const [query,setQuery] = useState("");
  const activeGroup=navigation.find(group=>group.links.some(link=>link.root===section?.root))?.name;
  const [expandedGroup,expand]=useState(activeGroup);
  const toggle=useRef(null);
  useEffect(()=>{expand(activeGroup);},[activeGroup,section?.active]);
  function dismiss(){
    setOpen(false);
    setQuery("");
    toggle.current?.focus();
  }
  const term = query.trim().toLowerCase();
  const matches = text => [text,t(text)].some(s => s.toLowerCase().includes(term));
  function visit(key) {
    go(key);
    setOpen(false);
    setQuery("");
    expand(navigation.find(group=>group.links.some(link=>link.pages.includes(key)))?.name);
  }
  const results = navigation.map(({name,links}) => {
    const choices = links.flatMap(link => {
      if (!term || matches(name)) return [link];
      const pages = link.pages.filter(key => matches(label(key)));
      if (pages.length) return pages.map(key => ({...link,title:label(key),pages:[key]}));
      return matches(link.title) ? [link] : [];
    });
    if (!choices.length) return null;
    const expanded = !!term || expandedGroup===name;
    const GroupIcon=groupIcons[name]||FolderOpen;
    return <div key={name} className="hs-menu-group" data-current={activeGroup===name}>
      <button className="hs-section-toggle" aria-expanded={expanded} disabled={!!term}
        onClick={() => expand(expanded?null:name)}>
        <GroupIcon size={18}/><span>{t(name)}</span><ChevronDown size={16}/>
      </button>
      {expanded && choices.map(link => {
        const Icon = icons[link.root] || FileText;
        const count = link.pages.reduce((sum,key) => sum+(counts[key] || 0),0);
        return <button key={link.pages[0]} aria-current={section?.root === link.root && (!term || link.pages.includes(section.active)) ? "page" : undefined}
          onClick={() => visit(link.pages[0])}>
          <Icon size={18}/><span>{t(link.title)}</span>{count > 0 && <b>{count}</b>}
        </button>;
      })}
    </div>;
  });
  return <aside className="hs-rail" onKeyDown={e=>{if(e.key==="Escape"){if(query)setQuery("");else if(open)dismiss();}}}>
    <a href="/" className="hs-logo"><House/> HomeSpace</a>
    <button ref={toggle} aria-controls="workspace-nav" className="hs-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>{open?<X size={18}/>:<Menu size={18}/>} {t(open?"Close":"Menu")}</button>
    <nav id="workspace-nav" className={open ? "expanded" : ""} aria-label={t("Menu")}>
      <label className="hs-nav-search"><Search size={16}/><input type="search" value={query}
        onKeyDown={e=>{if(e.key==="Enter"&&term)e.currentTarget.closest("nav").querySelector(".hs-menu-group button:not(.hs-section-toggle)")?.click();}} placeholder={t("Search menu")} aria-label={t("Search menu")} onChange={e => setQuery(e.target.value)}/></label>
      {results.some(Boolean) ? results : <p>{t("No matching menus")}</p>}
    </nav>
  </aside>;
}
