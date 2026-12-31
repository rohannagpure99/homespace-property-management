// Use the same presentation for both SMTP transports. Keep the plain-text alternative.
export function companyMessage(address, to, subject, text) {
  if(["Site visit reminder","Payment reminder"].includes(subject))return {from:address,to,subject,text};
  const code = text.match(/^Your company registration code is (\d{6})\./)?.[1];
  const link = text.match(/https?:\/\/[^\s"<>]+\/company\/(?:(?:access|status|reset)#(?:setup\.)?[\w-]+|login)$/)?.[0];
  const status = link?.includes("/company/status#");
  const reset = link?.includes("/company/reset#");
  const verify=link?.includes("#setup.");
  const activated=link?.endsWith("/company/login");
  const escape=value=>value.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const details=verify?'<div style="padding:16px;background:#eef4fc;border-radius:10px;line-height:1.8">'+
    escape(text.split("\nCreate your password")[0]).replaceAll("\n","<br>")+'</div>':"";
  const heading = activated?"Your account is active":verify?"Welcome to your team":reset ? "Set or reset your password" : code ? "Verify your email" : status ? "Application received" : "Your company workspace";
  const intro = activated?escape(text.split("\n")[0]):reset ? "Choose a password for your HomeSpace work account." : code ? "Enter this code on the HomeSpace registration page to confirm your email address."
    : status ? "Your email is verified. We’ll review your company details before activating your workspace."
    : verify?"Confirm your email and choose your password. After HR or your administrator approves your registration, sign in with your work email and password.": "Use the button below to securely access your company workspace.";
  const action = code
    ? '<div style="padding:20px;background:#edf5ff;color:#124999;font:bold 32px monospace;text-align:center;letter-spacing:7px;border-radius:12px">'+code+'</div>'
    : link ? '<a style="display:inline-block;background:#175ab5;color:white;text-decoration:none;padding:14px 22px;border-radius:9px;font-weight:bold" href="'+link+'">'+(reset?"Choose password":status?"Track application":activated?"Sign in":verify?"Create your password":"Open workspace")+'</a>' : "";
  const note = activated?"Use your password each time you sign in.":reset ? "This link expires in 15 minutes and works only once." : code ? "This code expires in 10 minutes. Never share it with anyone."
    : status ? "Keep this tracking link private." : "This private link expires after one use or 24 hours.";
  const html = `<div style="background:#eff4fb;padding:24px 12px;font:16px/1.55 Arial,sans-serif;color:#293e56">
    <div style="max-width:510px;margin:auto;background:white;border:1px solid #dce5f2;border-radius:16px;overflow:hidden">
      <div style="background:#122b49;color:white;padding:20px 28px;font-size:23px;font-weight:bold">Home<span style="color:#82cdff">Space</span></div>
      <div style="padding:26px"><h1 style="font-size:24px;color:#122b49;margin:0">${heading}</h1>
      <p>${intro}</p>${details}${action}<p style="font-size:14px">${note}</p>
      <div style="border-top:1px solid #e0e8f4;padding-top:16px;color:#536982;font-size:13px">If you didn’t request this email, you can ignore it.<br>HomeSpace · Account security</div></div>
    </div></div>`;
  return {from:{name:"HomeSpace",address},to,subject,text,html};
}
