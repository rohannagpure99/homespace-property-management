import {useState} from "react";
import {
  House, LayoutDashboard, Users, MapPin, CalendarDays, Building2, KeyRound, Inbox,
  Receipt, Wallet, ChartColumn, Activity, ListChecks, FileText, Contact, Menu,
  Bell, ChevronDown, Search, ShieldCheck, CalendarCheck, MapPinned, FolderOpen,
  ClipboardList, MessageSquare, BookMarked, UserRound, ContactRound, UsersRound,
  ScrollText, Wrench, Banknote, Percent, HandCoins, Megaphone, Send, Settings, LifeBuoy,
  ChartPie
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

export function SideMenu({navigation,section,go,counts}) {
  const t = useText();
  const [open,setOpen] = useState(false);
  const [query,setQuery] = useState("");
  const [collapsed,setCollapsed] = useState({});
  const term = query.trim().toLowerCase();
  const matches = text => [text,t(text)].some(s => s.toLowerCase().includes(term));
  function visit(key) {
    go(key);
    setOpen(false);
    setQuery("");
    if (term) setCollapsed({});
  }
  const results = navigation.map(({name,links}) => {
    const choices = links.flatMap(link => {
      if (!term || matches(name)) return [link];
      const pages = link.pages.filter(key => matches(label(key)));
      if (pages.length) return pages.map(key => ({...link,title:label(key),pages:[key]}));
      return matches(link.title) ? [link] : [];
    });
    if (!choices.length) return null;
    const expanded = !!term || !collapsed[name];
    return <div key={name} className="hs-menu-group">
      <button className="hs-section-toggle" aria-expanded={expanded} disabled={!!term}
        onClick={() => setCollapsed({...collapsed,[name]:expanded})}>
        {t(name)}<ChevronDown size={14}/>
      </button>
      {expanded && choices.map(link => {
        const Icon = icons[link.root];
        const count = link.pages.reduce((sum,key) => sum+(counts[key] || 0),0);
        return <button key={link.pages[0]} aria-current={section?.root === link.root && (!term || link.pages.includes(section.active)) ? "page" : undefined}
          onClick={() => visit(link.pages[0])}>
          <Icon size={18}/><span>{t(link.title)}</span>{count > 0 && <b>{count}</b>}
        </button>;
      })}
    </div>;
  });
  return <aside className="hs-rail">
    <a href="/" className="hs-logo"><House/> HomeSpace</a>
    <button className="hs-toggle" aria-expanded={open} onClick={() => setOpen(!open)}><Menu size={18}/> {t("Menu")}</button>
    <nav className={open ? "expanded" : ""} aria-label={t("Menu")}>
      <label className="hs-nav-search"><Search size={16}/><input type="search" value={query}
        placeholder={t("Search menu")} aria-label={t("Search menu")} onChange={e => setQuery(e.target.value)}/></label>
      {results.some(Boolean) ? results : <p>{t("No matching menus")}</p>}
    </nav>
  </aside>;
}
