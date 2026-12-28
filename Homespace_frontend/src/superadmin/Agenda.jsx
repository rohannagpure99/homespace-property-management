import { useState } from "react";

export default function Agenda({ rows, onEdit, locked }) {
  const [month,setMonth] = useState(() => new Date().toLocaleDateString("sv-SE").slice(0,7));
  const [year,number] = month.split("-").map(Number);
  const count = new Date(year,number,0).getDate();
  const offset = (new Date(year,number-1,1).getDay()+6)%7;
  return <section className="hs-scroll mb-4" aria-label="Monthly agenda">
    <label>Calendar month<input type="month" value={month} onChange={event => {
      if (event.target.value) setMonth(event.target.value);
    }}/></label>
    <div style={{display:"grid", gridTemplateColumns:"repeat(7,minmax(104px,1fr))", gap:4, marginTop:12}}>
      {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(day => <strong key={day}>{day}</strong>)}
      {Array.from({length:count}, (_,index) => {
        const date = month + "-" + String(index+1).padStart(2,"0");
        return <div key={date} className="p-2 border rounded" style={{minHeight:72,gridColumn:index===0 ? offset+1 : undefined}}>
          <small>{index+1}</small>
          {rows.filter(row => row.dueDate === date).map(row =>
            <button key={row.id} disabled={locked} type="button" className="btn btn-sm btn-light text-start w-100 text-break"
              onClick={() => onEdit(row)}>{row.kind} · {row.title}</button>)}
        </div>;
      })}
    </div>
  </section>;
}
