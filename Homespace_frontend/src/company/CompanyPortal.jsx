import Brand from "./Brand";
import {PasswordField,NewPassword} from "./PasswordFields";
import {lazy,useState} from "react";
import {Link, useNavigate, useLocation} from "react-router-dom";
import {ArrowRight,ShieldCheck,Users,Clock3} from "lucide-react";
import {request} from "./api";
const Platform=lazy(()=>import("./Platform"));
const Workspace=lazy(()=>import("./Workspace"));
import "./company.css";
import "./workspacePolish.css";

const fields=[
  ["name","Company name"],["administrator","Administrator name"],["email","Administrator email","email"],
  ["phone","Contact number","tel"],["address","Registered address"],["city","Head office city"],
  ["state","State or region"],["postcode","Postal code"],["country","Country"],
  ["cin","Company CIN (optional)"],["pan","Company PAN (optional)"]
];

export function Notice({result}) {
  if(!result)return null;
  return <aside className="co-notice" role="status">{result.message}
    {result.url && <label>One-time access link<input readOnly onFocus={e=>e.target.select()} value={result.url}/></label>}
  </aside>;
}

function Apply() {
  const [step,setStep]=useState(0);
  const [draft,setDraft]=useState({country:"India",type:"Real estate agency"});
  const [challenge,setChallenge]=useState("");
  const navigate=useNavigate();
  const steps=["Company","Administrator","Verify email"];
  const patterns={cin:"[LUlu][0-9]{5}[a-zA-Z]{2}[0-9]{4}[a-zA-Z]{3}[0-9]{6}",pan:"[a-zA-Z]{3}[Cc][a-zA-Z][0-9]{4}[a-zA-Z]",phone:"[+0-9 ]{8,22}"};
  async function sendCode() {
    setError("");setBusy(true);
    try {
      const response=await request("otp",{email:draft.email});
      setChallenge(response.challenge);
      setStep(2);
    } catch(err){setError(err.message);}
    finally {setBusy(false);}
  }
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  
  const tracking=window.location.hash.slice(1);
  async function submit(event) {
    event.preventDefault();
    setError("");
    if(step===0) return setStep(1);
    if(step===1) return sendCode();
    const code=new FormData(event.currentTarget).get("code");
    setBusy(true);
    try {
      await request("register",{...draft,challenge,code,tracking});
      navigate("/company",{replace:true});
    } catch(err) {setError(err.message);}
    finally {setBusy(false);}
  }

  return <div className="co-apply">
    <section className="co-intro">
      <span className="co-eyebrow">HomeSpace for teams</span>
      <h1>Bring your branches together.</h1>
      <p>Track leads, manage bookings and follow payments from one company workspace.</p>
      <div><Users/> Invite staff and clients</div><div><ShieldCheck/> Separate company records</div><div><Clock3/> Instant Super Admin access after email OTP</div>
      <Link to="/business-demo">Explore the sample workspace →</Link>
    </section>
    <form className="co-card" onSubmit={submit}>
      <h2>{tracking?"Resubmit company details":"Register your company"}</h2>
      <ol className="co-progress">{steps.map((label,i)=><li aria-current={step===i?"step":undefined} key={label}>{i+1}. {label}</li>)}</ol>
      <div className="co-fields co-enter" key={step}>
        {step===0 && <label>Business type<select value={draft.type||"Real estate agency"} onChange={e=>setDraft({...draft,type:e.target.value})}>
          <option>Real estate agency</option><option>Builder</option><option>Property management</option><option>Brokerage</option></select></label>}
        {step<2 && fields.filter(([key])=>["administrator","email","phone"].includes(key)===(step===1)).map(([name,label,type])=>
          <label key={name}>{label}<input name={name} type={type||"text"} required={name!=="cin" && name!=="pan"} maxLength={200}
            pattern={patterns[name]} placeholder={name==="cin"?"U12345MH2024PTC123456":name==="pan"?"AAACA1234Z":""}
            value={draft[name]||""} onChange={e=>setDraft({...draft,[name]:e.target.value})}/></label>)}
        {step===1 && <label>Company password<input type="password" autoComplete="new-password" placeholder="At least 8 characters" required minLength={8} maxLength={128} value={draft.password||""} onChange={e=>setDraft({...draft,password:e.target.value})}/></label>}
        {step===2 && <><p>Enter the six-digit code sent to <strong>{draft.email}</strong>. It expires in 10 minutes.</p>
          <label>Email OTP<input name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" required maxLength={6}/></label>
          <button type="button" disabled={busy} onClick={sendCode}>Resend code</button></>}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="co-actions">
        {step>0 && <button disabled={busy} type="button" onClick={()=>{setStep(step-1);setError("");}}>Back</button>}
        <button className="co-primary" disabled={busy}>{busy?"Please wait…":["Continue","Send email OTP","Verify and submit"][step]} <ArrowRight size={18}/></button>
      </div>
    </form>
  </div>;
}

function CompanyPassword({reset}) {
  const location=useLocation();
  const [forgot,setForgot]=useState(!reset && location.search==="?setup");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState(location.state?.saved ? "Password saved. Sign in with your new password." : "");
  const navigate=useNavigate();
  async function submit(e) {
    e.preventDefault();
    const body=Object.fromEntries(new FormData(e.currentTarget));
    if(!e.currentTarget.querySelector(".company-id[open]"))delete body.company;
    if(reset && body.password!==body.confirm)return setMessage("Passwords do not match.");
    delete body.confirm;
    body.remember=body.remember==="on";
    setBusy(true);
    try {
      if(reset)body.token=location.hash.slice(1);
      const result=await request(reset?"reset":forgot?"forgot":"password",body);
      if(reset)navigate("/company/login",{replace:true,state:{saved:true}});
      else if(forgot)setMessage(result.message);
      else navigate("/company",{replace:true});
    } catch(err){setMessage(err.message);}
    finally{setBusy(false);}
  }
  function toggle(){
    setForgot(!forgot);
    setMessage("");
    if(location.search)navigate("/company/login",{replace:true});
  }
  return <section className="co-card company-access">
    <Link to="/" className="co-brand"><Brand/></Link>
    <form className="co-stack" onSubmit={submit}>
      <h1>{reset?"Choose a password":forgot?"Set or reset password":"Company sign in"}</h1>
      {!reset && <>
        {forgot&&<p>Enter your work email for a password link valid for 15 minutes.</p>}
        <label>Work email<input placeholder="name@company.com" name="email" autoComplete="username" type="email" required/></label>


        {!forgot && <>
          <PasswordField label="Password"/>
          <div className="hs-login-row">
            <label><input type="checkbox" name="remember"/>Remember me for 7 days</label>
            <button type="button" disabled={busy} onClick={toggle}>Forgot password?</button>
          </div>
        </>}
      </>}
      {!reset&&<details className="company-id"><summary>Use a company ID</summary><label>Company ID<input name="company" autoComplete="off" placeholder="For accounts at multiple companies"/></label></details>}
      {reset && <NewPassword/>}
      <button disabled={busy} className="co-primary">{busy?"Please wait…":reset?"Save password":forgot?"Email password link":"Sign in"}</button>
      {message && <p role="status">{message}</p>}
      {forgot && <button disabled={busy} type="button" onClick={toggle}>Back to sign in</button>}
    </form>
    {!reset && !forgot && <div className="access-links"><Link to="/company/client">Client sign in</Link><Link to="/company/register">Register company</Link></div>}
  </section>;
}
function Access({mode}) {
  const fragment=window.location.hash.slice(1);
  const setup=mode==="redeem" && fragment.startsWith("setup.");
  const token=setup?fragment.slice(6):fragment;
  const [result,setResult]=useState(setup?{setup:true}:null);
  const [busy,setBusy]=useState(false);
  const navigate=useNavigate();
  async function submit(e) {
    e.preventDefault();
    const fields=Object.fromEntries(new FormData(e.currentTarget));
    if(result?.setup && fields.password!==fields.confirm)return setResult({setup:true,message:"Passwords do not match."});
    delete fields.confirm;
    setBusy(true);
    try {
      const response=await request(mode,{...fields,tracking:token,token});
      if(mode==="redeem"&&response.ok)navigate("/company",{replace:true});
      else setResult(response);
    } catch(err) {setResult({setup:result?.setup,message:err.message});}
    finally {setBusy(false);}
  }
  return <form className="co-card co-narrow" onSubmit={submit}>
    <h1>{result?.setup?"Create your employee password":{login:"Client sign in",status:"Application status",redeem:"Accept private invitation"}[mode]}</h1>
    {result?.pending ? null : result?.setup ? <><p>Choose your password, then submit your registration for approval.</p><NewPassword/></> : mode==="login" ? <>
      <p>Use your company ID and invited email, or open the private link shared by your administrator.</p>
      <label>Company ID<input name="company" required/></label><label>Work or contact email<input name="email" type="email" required/></label>
    </> : <p>{mode==="redeem"?"New employees must verify their email and wait for approval. Approved members can continue to the workspace.":"Check the latest decision for this application."}</p>}
    <button className="co-primary" disabled={busy||result?.pending}>{mode==="login"?"Email sign-in link":mode==="redeem"?result?.pending?"Awaiting approval":result?.setup?"Save password and verify email":"Confirm and continue":"Check status"}</button>
    <Notice result={result?.message?result:null}/>
    {result?.state && <div className="co-notice">{result.name} · {result.state}<p>{result.reason}</p>
      {result.state==="Rejected" && <Link to={"/company/register#"+token}>Correct and resubmit</Link>}</div>}
    {mode==="redeem" && !result?.pending && <small>If your invitation has expired, ask HR or your administrator to resend it.</small>}
    <Link to="/company/login">Company sign in</Link>
  </form>;
}

export default function CompanyPortal({page}) {
  return <main className="co-shell">
    {!["workspace","login","reset"].includes(page) && <header className="co-top"><Link to="/" className="co-brand"><Brand/></Link>
      <nav><Link to="/company/register">Register company</Link><Link to="/company/login">Sign in</Link><Link to="/company">Workspace</Link></nav>
    </header>}
    <div className={page==="workspace"?"hs-workspace":"co-inner"}>
      {["login","reset"].includes(page)?<CompanyPassword key={page} reset={page==="reset"}/>:page==="apply"?<Apply/>:page==="platform"?<Platform/>:page==="workspace"?<Workspace/>:<Access key={page} mode={page==="client"?"login":page}/>}
    </div>
  </main>;
}