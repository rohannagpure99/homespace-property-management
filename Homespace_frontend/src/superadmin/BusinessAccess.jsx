import { useState } from "react";
import { submitBusiness } from "./businessApi";

export default function BusinessAccess({locked,enabled,onSuccess}) {
  const [secret,setSecret]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function submit(event) {
    event.preventDefault();
    const code=new FormData(event.currentTarget).get("code");
    setBusy(true);
    setError("");
    try {
      if(!locked && !secret) setSecret((await submitBusiness("setup")).secret);
      else {
        await submitBusiness("unlock",{code});
        setSecret("");
        onSuccess();
      }
    } catch(err) { setError(err.message); }
    finally { setBusy(false); }
  }
  if(enabled && !locked) return <p>Two-step verification enabled for Business.</p>;
  return <form className="my-3" onSubmit={submit}>
    <strong>Business two-step verification</strong>
    {secret && <p>Add a time-based account in your authenticator using this private key. Keep a secure backup. <code>{secret}</code></p>}
    {(secret || locked) && <label>Authenticator code<input required name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" /></label>}
    <button className="btn btn-outline-primary m-2" disabled={busy}>{locked || secret ? "Verify" : "Set up authenticator"}</button>
    {error && <p role="alert">{error}</p>}
  </form>;
}
