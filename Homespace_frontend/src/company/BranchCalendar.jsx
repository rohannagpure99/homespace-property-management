import {printTable} from "./printTable";
import {CalendarDays,Plus,Trash2,Download} from "lucide-react";
import {allowed} from "../../business-server/companyPolicy.mjs";
import {FormButton} from "./Organization";
import {useText} from "./language";
import "./branchCalendar.css";

export function BranchCalendar({office,user,save,month}){
  const t=useText();
  const holidays=(office.holidays||[]).filter(h=>h.day.startsWith(month));
  const edit=!user.readOnly&&["Admin","HR"].includes(user.role)&&allowed(user,"Record attendance");
  const action={action:"holiday",branch:office.id};
  return <section className="co-card branch-days">
    <div className="co-heading">
      <h3><CalendarDays size={19}/>{t("Branch holidays")} · {holidays.length}</h3>
      {edit&&<FormButton icon={<Plus size={16}/>} label="Add holiday" submit="Save holiday"
        title={t("Add holiday")+" · "+office.name} save={save} build={v=>({...action,...v})}>
        <label>{t("Holiday name")}<input required maxLength={80} name="title"/></label>
        <label>{t("Date")}<input required name="day" type="date"/></label>
        <small>{t("Holidays mark the calendar. They do not change recorded shifts or leave balances.")}</small>
      </FormButton>}
    </div>
    {holidays.length===0&&<small>{t("No holidays in this period.")}</small>}
    {holidays.map(h=><div className="branch-day" key={h.day}>
      <time dateTime={h.day}>{h.day}</time><strong>{h.title}</strong>
      {edit&&<button type="button" aria-label={t("Remove holiday")+" "+h.title} onClick={()=>{
        if(window.confirm(t("Remove holiday")+" · "+h.title+"?"))save({...action,day:h.day,remove:true});
      }}><Trash2 size={16}/></button>}
    </div>)}
  </section>;
}

function summary(rows){
  const people=new Map();
  for(const r of rows){
    const p=people.get(r.employee)||{id:r.employee,name:r.title,present:0,absent:0,late:0,minutes:0,open:0};
    if(r.state==="Present")p.present++;
    if(r.state==="Absent")p.absent++;
    if(r.late)p.late++;
    if(r.checkIn&&!r.checkOut)p.open++;
    if(r.checkIn&&r.checkOut)p.minutes+=Math.max(0,Math.floor((Date.parse(r.checkOut)-Date.parse(r.checkIn)-(r.breakMs||0))/60000));
    people.set(r.employee,p);
  }
  return [...people.values()].sort((a,b)=>a.name.localeCompare(b.name));
}

function download(table,month){
  const cell=v=>'"'+String(v).replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"';
  const csv=table.map(row=>row.map(cell).join(",")).join("\r\n");
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));
  a.download="attendance-"+(month||"all")+".csv";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

function excel(table,month){
  const escape=v=>String(v).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const rows=table.map(line=>"<Row>"+line.map(v=>'<Cell><Data ss:Type="'+(typeof v==="number"?"Number":"String")+'">'+escape(v)+'</Data></Cell>').join("")+"</Row>").join("");
  const xml='<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>'+
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Attendance"><Table>'+rows+'</Table></Worksheet></Workbook>';
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([xml],{type:"application/xml"}));
  a.download="attendance-"+(month||"all")+".xml";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

export function AttendanceReport({rows,month,user}){
  const t=useText();
  if(!rows.length)return null;
  const headings=["Employee","Present","Absent","Late","Open shifts","Hours worked"].map(key=>t(key));
  const table=summary(rows).map(p=>[p.name,p.present,p.absent,p.late,p.open,Math.floor(p.minutes/60)+":"+String(p.minutes%60).padStart(2,"0")]);
  return <details className="staff-report">
    <summary>{t("Attendance summary")} · {month||t("All dates")}</summary>
    <small>{t("Based on filtered records. Hours include completed shifts only, excluding breaks.")}</small>
    <div><table><thead><tr>{headings.map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{table.map((row,i)=><tr key={i}>{row.map((value,j)=><td key={j}>{value}</td>)}</tr>)}</tbody></table></div>
    {allowed(user,"Export data")&&<button type="button" onClick={()=>excel([headings,...table],month)}>Excel XML</button>}
    {allowed(user,"Export data")&&<button type="button" onClick={()=>printTable("Attendance · "+(month||"All dates"),headings,table)}>Print / PDF</button>}
    {allowed(user,"Export data")&&<button type="button" onClick={()=>download([headings,...table],month)}><Download size={16}/> {t("Export CSV")}</button>}
  </details>;
}
