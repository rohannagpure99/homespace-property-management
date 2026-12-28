import {randomInt, randomUUID, createHash} from "node:crypto";
import {emailOf, validate} from "./companyRules.mjs";

// Challenges live only in this server process and expire on restart.
export function verification(deliver) {
  const pending = new Map();
  const digest = (id, code) => createHash("sha256").update(id + code).digest("hex");
  async function issue(input) {
    const email = emailOf(input.email);
    const now = Date.now();
    for (const [key, item] of pending) if (item.expires <= now) pending.delete(key);
    validate(!pending.has(email) || pending.get(email).sent + 60000 <= now, "Wait a minute before requesting another code.", 429);
    validate(pending.size < 2000, "Try again later.", 429);
    const challenge = randomUUID();
    const code = String(randomInt(100000, 1000000));
    const item = {challenge, sent:now, expires:now+600000, attempts:5, hash:digest(challenge,code)};
    pending.set(email,item);
    try {
      await deliver(email, "HomeSpace verification code", "Your company registration code is "+code+". It expires in 10 minutes. Never share this code.");
    } catch {
      pending.delete(email);
      validate(false,"Cannot deliver verification email. Check the Gmail sender and app password.",503);
    }
    return {challenge};
  }
  function check(input) {
    const email = emailOf(input.email);
    const item = pending.get(email);
    validate(item && item.challenge===input.challenge && item.expires>Date.now() && item.attempts>0,"Request a new verification code.",401);
    item.attempts--;
    validate(typeof input.code==="string" && digest(item.challenge,input.code)===item.hash,"Incorrect verification code.",401);
    pending.delete(email);
  }
  return {issue,check};
}