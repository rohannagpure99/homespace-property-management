import {useState} from "react";
import {Eye,EyeOff} from "lucide-react";
import {request} from "./api";
import "./passwordFields.css";

export function PasswordField({label,name="password",create=false}) {
  const [visible,toggle]=useState(false);
  const [value,setValue]=useState("");
  const Icon=visible?EyeOff:Eye;
  const varied=new Set(value).size>=6 && !/^(password|qwerty|123456)/i.test(value);
  const score=value.length<8 ? 0 : !varied || value.length<12 ? 1 : value.length<16 ? 2 : 3;
  return <div className="hs-password">
    <label>{label}
      <input name={name} type={visible?"text":"password"} autoComplete={create?"new-password":"current-password"}
        minLength={8} maxLength={128} required value={value} onChange={e=>setValue(e.target.value)}/>
    </label>
    <button type="button" aria-label={(visible?"Hide ":"Show ")+label.toLowerCase()} onClick={()=>toggle(!visible)}><Icon size={18}/></button>
    {create && name==="password" && <small aria-live="polite">
      <meter min="0" max="3" low="1" high="2" optimum="3" value={score} aria-label="Estimated password strength"/>
      {["Use at least 8 characters","Weak · try a unique passphrase","Moderate","Strong"][score]}
    </small>}
  </div>;
}

export function NewPassword(){
  return <>
    <PasswordField label="New password" create/>
    <PasswordField label="Confirm password" name="confirm" create/>
  </>;
}

export function ChangePassword(){
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [version,clear]=useState(0);
  async function change(event){
    event.preventDefault();
    const {currentPassword,password,confirm}=Object.fromEntries(new FormData(event.currentTarget));
    if(password!==confirm)return setMessage("Passwords do not match.");
    setBusy(true);
    try{
      const response=await request("change-password",{currentPassword,password});
      setMessage(response.message);
      clear(n=>n+1);
    }catch(error){setMessage(error.message);}
    finally{setBusy(false);}
  }
  return <details><summary>Change password</summary>
    <form key={version} className="co-stack" onSubmit={change}>
      <PasswordField name="currentPassword" label="Current password"/>
      <NewPassword/>
      <button disabled={busy} className="co-primary">Update password</button>
      {message && <p role="status">{message}</p>}
    </form>
  </details>;
}
