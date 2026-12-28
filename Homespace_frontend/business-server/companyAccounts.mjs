import {randomBytes,scrypt,timingSafeEqual,createHash} from "node:crypto";
import {promisify} from "node:util";
import {emailOf,validate,outsiders} from "./companyRules.mjs";

const derive=promisify(scrypt);
const digest=token=>createHash("sha256").update(token).digest("hex");
async function encode(password,salt=randomBytes(16).toString("hex")) {
  validate(typeof password==="string" && password.length>=8 && password.length<=128,"Use 8 to 128 characters.",400);
  const hash=await derive(password,salt,64,{N:32768,maxmem:64*1024*1024});
  return salt+"."+hash.toString("hex");
}

export function accounts(store) {
  const {db}=store;
  db.exec(`CREATE TABLE IF NOT EXISTS company_credentials (
    company TEXT PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE,
    password TEXT NOT NULL, reset TEXT UNIQUE, expires INTEGER
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS staff_credentials (
    company TEXT REFERENCES companies(id) ON DELETE CASCADE,
    member TEXT NOT NULL, email TEXT NOT NULL, password TEXT,
    reset TEXT UNIQUE, expires INTEGER, PRIMARY KEY(company,member)
  )`);

  function eligible(person) {
    return person.enabled && !person.suspended && !person.demo && !outsiders.includes(person.role)
      && (!person.onboarding || person.onboarding==="Approved");
  }

  // The original administrator keeps the existing company credential.
  // Resolve the current membership again after asynchronous password hashing.
  function active(address,company="") {
    const email=emailOf(address);
    const matches=db.prepare(`
      SELECT c.id, p.value AS person, p.key AS position
      FROM companies c, json_each(c.records,'$.people') p
      WHERE c.state='Active' AND (?='' OR c.id=?) AND lower(json_extract(p.value,'$.email'))=?
    `).all(company,company,email).map(row=>({...row,person:JSON.parse(row.person)}))
      .filter(row=>eligible(row.person));
    if(matches.length!==1)return null;
    const {id,person,position}=matches[0];
    const owner=position===0;
    const credential=owner
      ? db.prepare("SELECT password FROM company_credentials WHERE company=?").get(id)
      : db.prepare("SELECT password FROM staff_credentials WHERE company=? AND member=? AND email=?").get(id,person.id,email);
    return {id,member:person.id,owner,email,password:credential?.password};
  }

  async function redeem(token,password) {
    const hash=password===undefined ? null : await encode(password);
    return store.tx(()=>{
      const link=db.prepare("SELECT company,member FROM links WHERE digest=? AND expires>?").get(digest(token),Date.now());
      validate(link,"This link has expired or was already used.",401);
      const org=store.find(link.company);
      validate(org.state==="Active");
      const person=JSON.parse(org.records).people.find(p=>p.id===link.member);
      if(person?.onboarding==="Verify email"){
        if(!hash)return {setup:true};
        // Verification and password creation are atomic. Only approval enables login.
        validate(store.redeem(token)===null);
        db.prepare(`INSERT INTO staff_credentials(company,member,email,password)
          VALUES(?,?,?,?) ON CONFLICT(company,member) DO UPDATE SET
          email=excluded.email,password=excluded.password,reset=NULL,expires=NULL`)
          .run(org.id,person.id,person.email,hash);
        return {pending:true,message:"Email verified and password saved. After HR or Super Admin approval, sign in with your work email and password."};
      }
      validate(person && outsiders.includes(person.role) || person?.id===JSON.parse(org.records).people[0].id,
        "Employees now sign in with a password. Choose Forgot password on the company sign-in page to set yours.",403);
      return {session:store.redeem(token)};
    });
  }

  async function register(input,password) {
    const hash=await encode(password);
    return store.tx(()=>{
      const result=store.register(input);
      const {id}=db.prepare("SELECT id FROM companies WHERE email=?").get(emailOf(input.email));

      db.prepare("INSERT OR REPLACE INTO company_credentials(company,password) VALUES(?,?)").run(id,hash);
      const invite=store.review(id,"Active","",emailOf(input.email));
      return {...result,session:store.redeem(invite.token)};
    });
  }
  async function login(email,password,company="",remember=false) {
    const record=active(email,company);
    const candidate=await encode(password,record?.password?.split(".")[0]);
    return store.tx(()=>{
      const current=active(email,company);
      validate(record?.password && current?.member===record.member && current.id===record.id
        && current.password===record.password && timingSafeEqual(Buffer.from(candidate),Buffer.from(record.password)),
        "Invalid email or password. First time signing in? Set your password using your work email.",401);
      const link=store.loginLink(record.id,record.email);
      validate(link?.token);
      return store.redeem(link.token,remember);
    });
  }

  async function forgot(email,origin,deliver,company="") {
    const record=active(email,company);
    if(!record)return;
    const token=randomBytes(32).toString("base64url");
    const expires=Date.now()+900000;
    if(record.owner){
      db.prepare(`INSERT INTO company_credentials(company,password,reset,expires) VALUES(?,?,?,?)
        ON CONFLICT(company) DO UPDATE SET reset=excluded.reset,expires=excluded.expires`)
        .run(record.id,record.password||"",digest(token),expires);
    }else{
      db.prepare(`INSERT INTO staff_credentials(company,member,email,reset,expires) VALUES(?,?,?,?,?)
        ON CONFLICT(company,member) DO UPDATE SET email=excluded.email,reset=excluded.reset,
        expires=excluded.expires,password=CASE WHEN staff_credentials.email=excluded.email THEN staff_credentials.password ELSE NULL END`)
        .run(record.id,record.member,record.email,digest(token),expires);
    }
    await deliver(record.email,"Set or reset your HomeSpace password",
      "Open this private link to choose your password. It expires in 15 minutes.\n"+origin+"/company/reset#"+token);
  }

  async function reset(token,password) {
    const hash=await encode(password);
    store.tx(()=>{
      const key=digest(String(token));
      const staff=db.prepare("SELECT company,member,email FROM staff_credentials WHERE reset=? AND expires>?").get(key,Date.now());
      const error="Reset link expired or already used.";
      let company,member;
      if(staff){
        const current=active(staff.email,staff.company);
        validate(current && !current.owner && current.member===staff.member,error,400);
        ({company,member}=staff);
        db.prepare("UPDATE staff_credentials SET password=?,reset=NULL,expires=NULL WHERE reset=?").run(hash,key);
      }else{
        const row=db.prepare("SELECT company FROM company_credentials WHERE reset=? AND expires>?").get(key,Date.now());
        validate(row && store.find(row.company).state==="Active",error,400);
        company=row.company;
        member=JSON.parse(store.find(company).records).people[0].id;
        db.prepare("UPDATE company_credentials SET password=?,reset=NULL,expires=NULL WHERE company=?").run(hash,company);
      }
      for(const table of ["links","sessions"])
        db.prepare("DELETE FROM "+table+" WHERE company=? AND member=?").run(company,member);
    });
  }
  function workspace(session) {
    const view=store.view(session);
    if(["Admin","HR"].includes(view.user.role)){
      const configured=new Set(db.prepare("SELECT member FROM staff_credentials WHERE company=? AND password IS NOT NULL").all(view.company.id).map(r=>r.member));
      const owner=JSON.parse(store.find(view.company.id).records).people[0].id;
      for(const person of view.people){
        if(!outsiders.includes(person.role) && person.id!==owner)person.needsPassword=!configured.has(person.id);
      }
    }
    return view;
  }

  async function sendSetup(session,id,origin,deliver) {
    const {org,user,data}=store.auth(session);
    const person=data.people.find(p=>p.id===id);
    validate(user.role==="Admin" && !user.readOnly && person && person.id!==user.id &&
      (person.role!=="Admin" || user.id===data.people[0].id) && eligible(person));
    const record=active(person.email,org.id);
    validate(record && record.member===id && !record.password,"Password already set or account unavailable.",409);
    await forgot(person.email,origin,deliver,org.id);
  }

  async function change(session,currentPassword,password) {
    const {org,user}=store.auth(session);
    const record=active(user.email,org.id);
    validate(record?.password && record.member===user.id,"Use Forgot password to create your first password.",400);
    const candidate=await encode(currentPassword,record.password.split(".")[0]);
    validate(timingSafeEqual(Buffer.from(candidate),Buffer.from(record.password)),"Current password is incorrect.",401);
    validate(password!==currentPassword,"Choose a different password.",400);
    const hash=await encode(password);
    store.tx(()=>{
      store.auth(session);
      const latest=active(user.email,org.id);
      validate(latest?.member===user.id && latest.password===record.password,"Sign in again.",401);
      if(record.owner)db.prepare("UPDATE company_credentials SET password=?,reset=NULL,expires=NULL WHERE company=?").run(hash,org.id);
      else db.prepare("UPDATE staff_credentials SET password=?,reset=NULL,expires=NULL WHERE company=? AND member=?").run(hash,org.id,user.id);
      db.prepare("DELETE FROM links WHERE company=? AND member=?").run(org.id,user.id);
      db.prepare("DELETE FROM sessions WHERE company=? AND member=? AND digest<>?").run(org.id,user.id,digest(session));
    });
  }
  return {register,login,forgot,reset,redeem,workspace,sendSetup,change};
}