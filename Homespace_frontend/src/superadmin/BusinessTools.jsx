import { submitBusiness } from "./businessApi";
import LiveServices from "./LiveServices";
import { useState } from "react";

const coordinates = {Mumbai:[19.076,72.8777],Hyderabad:[17.385,78.4867],Nagpur:[21.1458,79.0882],Pune:[18.5204,73.8567],Bengaluru:[12.9716,77.5946],Ahmedabad:[23.0225,72.5714]};

function Locations({city,branch,pins,demo}) {
  const [selected, setSelected] = useState(0);
  const [show,setShow] = useState(false);
  const [lat,lng] = coordinates[city] || coordinates.Nagpur;
  const [entries,setEntries]=useState(demo ? [branch.notes?.split(" · ")[1] || "Cedar Heights","Lakeview Villa","Garden Court"].map((title,i)=>({title,latitude:lat-i*0.01,longitude:lng+i*0.018})) : pins.filter(pin=>pin.branch===branch.id));
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const x=entries[selected]?.longitude, y=entries[selected]?.latitude;
  async function add(e) {
    e.preventDefault();
    const form=e.currentTarget;
    const fields=new FormData(form);
    const pin={branch:branch.id,title:fields.get("title"),latitude:Number(fields.get("lat")),longitude:Number(fields.get("lng"))};
    setBusy(true);
    try {
      await submitBusiness("pin",pin);
      setEntries([...entries,pin]); form.reset(); setError("");
    } catch(err) {setError(err.message);}
    finally {setBusy(false);}
  }
  return <>
    <p>{demo && "Illustrative pins around "+city+". "}Opening a pin shares its location with OpenStreetMap.</p>
    {!demo && <form onSubmit={add}>
      <div className="hs-fields">
        <label>Property name<input name="title" maxLength={100} required/></label>
        <label>Latitude<input name="lat" type="number" step="any" min="-85" max="85" required/></label>
        <label>Longitude<input name="lng" type="number" step="any" min="-180" max="180" required/></label>
      </div>
      <button disabled={busy} className="btn btn-primary">Save property pin</button>
      {error && <p role="alert">{error}</p>}
    </form>}
    {entries.map(({title:name},i) =>
      <button key={i} className="btn btn-outline-primary me-2 mb-2" onClick={() => {setSelected(i);setShow(true);}}>{name}</button>)}
    {show && <iframe title="Example property location" width="100%" height="350" loading="lazy" referrerPolicy="no-referrer"
      src={"https://www.openstreetmap.org/export/embed.html?bbox="+[x-.018,y-.012,x+.018,y+.012].join(",")+"&layer=mapnik&marker="+y+","+x}/>}
  </>;
}

function Assistant({demo}) {
  const [answer,setAnswer] = useState("");
  const [busy,setBusy] = useState(false);
  async function ask(message) {
    setBusy(true);
    try {
      const response = await fetch((import.meta.env.VITE_API_URL || "http://localhost:8080")+"/api/chat",{
        method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message})});
      if (!response.ok) throw new Error();
      const result = await response.json();
      setAnswer(result.reply || "No reply from the assistant.");
    } catch { setAnswer("Assistant unavailable. Check the configured chat service."); }
    finally {setBusy(false);}
  }
  return <>
    <p>{demo ? "Example replies only. No external requests." : "Sends the selected generic prompt to the existing AI service. No customer records are included."}</p>
    {[
      ["Draft a short follow-up after a home viewing.","Thank you for visiting. Would you like a floor plan or a second viewing?"],
      ["Suggest questions for a new property lead.","Ask about preferred location, budget, move-in date and must-have features."],
      ["Draft a viewing reminder.","Your visit is coming up. Please confirm your preferred time."]
    ].map(([question,reply]) => <button key={question} disabled={busy} className="btn btn-outline-primary m-1" onClick={() => demo ? setAnswer(reply) : ask(question)}>{question}</button>)}
    <p role="status">{busy ? "Preparing reply…" : answer}</p>
  </>;
}

function Checkout({work,company,branch,demo}) {
  const [paid,setPaid] = useState([]);
  return <>
    <p>{demo ? "Payment simulation only. No money is transferred." : "Receipts for payments recorded in this workspace."}</p>
    {work.filter(row => ["Rent","Invoice"].includes(row.kind) && row.status !== "Cancelled").map(row => {
      const ready = row.status === "Paid" || paid.includes(row.id);
      const text = [demo ? "DEMO · No real payment" : "Recorded payment · Not gateway verified",company.title,branch.title,
        row.title,"Record #"+row.id,"INR "+row.amount].join("\n");
      return <div key={row.id} className="border rounded p-3 mb-2">
        <strong>{row.title} · ₹{row.amount}</strong>
        {ready ? <a className="btn btn-outline-primary ms-2" download={(demo?"demo-":"")+"receipt-"+row.id+".txt"}
          href={"data:text/plain;charset=utf-8,"+encodeURIComponent(text)}>Download receipt</a> :
          demo ? <button className="btn btn-primary ms-2" onClick={() => setPaid([...paid,row.id])}>Simulate payment</button> : " · "+row.status}
      </div>;
    })}
  </>;
}

function Messages({work}) {
  const [channel,setChannel] = useState("Email");
  return <>
    <p>Draft reminders from upcoming work. No messages will be sent.</p>
    <select value={channel} aria-label="Draft channel" onChange={e => setChannel(e.target.value)}><option>Email</option><option>WhatsApp</option></select>
    {work.filter(row => row.dueDate && ["Due","Open","Visit","Issued","In progress"].includes(row.status)).map(row =>
      <details className="border rounded p-3 my-2" key={row.id}><summary>{channel} · {row.title}</summary>
        <p>{channel === "Email" ? "Subject: Upcoming reminder · " : ""}Hello, this is a reminder about {row.title} on {row.dueDate}. Please confirm or let us know if anything has changed.</p>
      </details>)}
  </>;
}

function Billing() {
  const [plan,setPlan] = useState("Starter");
  return <>
    <p>Preview only · {plan} selected. No subscription or recurring charge will be created.</p>
    {[["Starter",999,5],["Professional",2999,20],["Business",5999,50]].map(([name,price,users]) =>
      <button key={name} className="btn btn-outline-primary m-1" aria-pressed={name===plan} onClick={() => setPlan(name)}>{name} · ₹{price}/month · {users} users</button>)}
  </>;
}

export default function BusinessTools({demo,branch,company,work,data,onRefresh}) {
  const [tab,setTab] = useState("Payments");
  return <section>
    <h3>Branch services · {branch.title}</h3>
    <nav aria-label="Branch services">
      {["Payments","Messages","Assistant","Plans","Property map",...(demo ? [] : ["Documents","Security"])].map(label =>
        <button key={label} aria-pressed={tab===label} onClick={() => setTab(label)}>{label}</button>)}
    </nav>
    {!demo && <LiveServices key={tab} {...{tab,data,work,company,onRefresh}}/>}
    <div hidden={tab!=="Payments"}><Checkout {...{work,company,branch,demo}}/></div>
    {tab==="Messages" && <Messages work={work}/>}
    {tab==="Assistant" && <Assistant demo={demo}/>}
    <div hidden={tab!=="Property map"}><Locations city={branch.title} branch={branch} pins={data.pins} demo={demo}/></div>
    <div hidden={tab!=="Plans"}>{demo && <Billing/>}</div>
  </section>;
}
