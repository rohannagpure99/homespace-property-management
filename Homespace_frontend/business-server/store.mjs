import {database} from "./database.mjs";
import { stages } from "../src/superadmin/businessDemo.js";

export function check(ok, message="Access denied.", status=403) {
  if (!ok) throw Object.assign(new Error(message),{status});
}

export function createStore(path) {
  const db = database(path,"hs_business");
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=4000;
    CREATE TABLE IF NOT EXISTS records (
      id INTEGER PRIMARY KEY, parentId INTEGER REFERENCES records(id), kind TEXT NOT NULL, title TEXT NOT NULL,
      staffId INTEGER, status TEXT NOT NULL, amount REAL, dueDate TEXT, notes TEXT, revision INTEGER DEFAULT 0,
      accessMode TEXT DEFAULT 'view', account TEXT, staffRole TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS member ON records(parentId,staffId) WHERE kind='Member';
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY, recordId INTEGER REFERENCES records(id), actor TEXT, action TEXT, occurredAt TEXT
    );
    CREATE TABLE IF NOT EXISTS pins (id INTEGER PRIMARY KEY, branch INTEGER REFERENCES records(id), title TEXT, latitude REAL, longitude REAL);
    CREATE TABLE IF NOT EXISTS files (recordId INTEGER PRIMARY KEY REFERENCES records(id), filename TEXT, content BLOB);
    CREATE TABLE IF NOT EXISTS factors (email TEXT PRIMARY KEY, secret TEXT, lastStep INTEGER);
    CREATE TABLE IF NOT EXISTS checkout (id TEXT PRIMARY KEY, recordId INTEGER, revision INTEGER, amount INTEGER, state TEXT);
  `);
  const all = () => db.prepare("SELECT * FROM records ORDER BY id DESC").all();
  const get = id => db.prepare("SELECT * FROM records WHERE id=?").get(id);
  function event(id,actor,action) {
    db.prepare("INSERT INTO events(recordId,actor,action,occurredAt) VALUES(?,?,?,?)").run(id,actor,action,new Date().toISOString());
  }
  function write(fn) {
    db.exec("BEGIN IMMEDIATE");
    try { const result = fn(); db.exec("COMMIT"); return result; }
    catch (error) { db.exec("ROLLBACK"); throw error; }
  }

  function save(id,input,actor,staff) {
    return write(() => {
      const {kind,status,parentId=null,staffId=null,amount=null,dueDate=null,notes=""} = input;
      const title = String(input.title || "").trim();
      const old = id ? get(id) : null;
      check(Object.hasOwn(stages,kind) && stages[kind].includes(status) && title && title.length<=150,"Invalid name or stage.",400);
      check(typeof notes==="string" && notes.length<=1500 && (status!=="Lost" || notes.trim()),"Check your notes or loss reason.",400);
      if(id) {
        check(old && old.kind===kind && old.parentId===parentId && old.revision===input.revision,"Record changed. Refresh before editing.",409);
        check(kind!=="Member" || old.staffId===staffId);
        check(!db.prepare("SELECT id FROM checkout WHERE recordId=? AND state IN ('open','paid')").get(id),"This invoice has an active or completed checkout.",409);
      }
      if(kind==="Company") check(parentId===null);
      else check(Number.isSafeInteger(parentId) && get(parentId)?.kind===(kind==="Branch"?"Company":"Branch"));
      const member = kind==="Member";
      const user = staff.find(u=>u.id===staffId);
      if (member) {
        check(user && ["AGENT","MANAGER"].includes(user.role),"Choose a staff account.",400);
        check(!db.prepare("SELECT id FROM records WHERE kind='Member' AND parentId=? AND staffId=? AND id<>?").get(parentId,staffId,id||0),"Already in this branch.",409);
      } else if(staffId!==null) {
        check(user && db.prepare("SELECT id FROM records WHERE kind='Member' AND parentId=? AND staffId=? AND account=?").get(parentId,staffId,user.email));
      }
      const required = ["Rent","Invoice","Expense","Target"].includes(kind);
      check((!required && amount===null) || (/^\d{1,12}(\.\d{1,2})?$/.test(String(amount)) && (!required || Number(amount)>0)),"Invalid amount.",400);
      check((!dueDate && !["Target","Rent","Task"].includes(kind)) || (/^\d{4}-\d\d-\d\d$/.test(dueDate) && Number.isFinite(Date.parse(dueDate))),"Check the due date.",400);
      let access = member && ["view","progress","blocked"].includes(input.accessMode) ? input.accessMode : "view";
      if(member && input.accessMode==="custom") {
        const name=String(input.policy?.name||"").trim();
        check(name && name.length<=45,"Give this role a name.",400);
        const policy={name};
        for(const kind of ["Lead","Task","Ticket","Target"]) {
          const action=input.policy?.[kind] || "blocked";
          check(["view","progress","blocked"].includes(action));
          policy[kind]=action;
        }
        access=JSON.stringify(policy);
      }
      const args = [member?user.email:title,status,staffId,amount,dueDate,notes,access,member?user.email:null,member?user.role:null];
      if(id) db.prepare("UPDATE records SET title=?,status=?,staffId=?,amount=?,dueDate=?,notes=?,accessMode=?,account=?,staffRole=?,revision=revision+1 WHERE id=?").run(...args,id);
      else id = db.prepare("INSERT INTO records(title,status,staffId,amount,dueDate,notes,accessMode,account,staffRole,kind,parentId) VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(...args,kind,parentId).lastInsertRowid;
      event(id,actor,old ? (member ? "Access: "+access : "Updated · "+status) : "Created");
      return describe(get(id));
    });
  }

  // Re-check account, role and membership on each request, including direct writes.
  function describe(row) {
    return row.accessMode?.startsWith("{") ? {...row,policy:JSON.parse(row.accessMode),accessMode:"custom"} : row;
  }
  function team(profile) {
    const rows=all();
    const branches=rows.filter(row=>row.kind==="Member" && row.account===profile.email && row.staffRole===profile.role && row.accessMode!=="blocked");
    return rows.filter(row=>["Task","Lead","Ticket","Target"].includes(row.kind)).flatMap(row=>{
      const grant=branches.find(m=>m.parentId===row.parentId);
      if(!grant || (profile.role!=="MANAGER" && grant.staffId!==row.staffId)) return [];
      const access=describe(grant).policy?.[row.kind] ?? grant.accessMode;
      if(access==="blocked") return [];
      const branch=get(row.parentId);
      return [{...row,branch:branch.title,company:get(branch.parentId).title,editable:access==="progress"}];
    });
  }
  function progress(id,body,profile) {
    return write(()=>{
      const row=team(profile).find(r=>r.id===id);
      check(row?.editable);
      check(row.revision===body.revision,"Refresh the record first.",409);
      check(stages[row.kind].includes(body.status) && body.status!=="Lost","Choose another stage or contact your administrator.",400);
      db.prepare("UPDATE records SET status=?,revision=revision+1 WHERE id=?").run(body.status,id);
      event(id,profile.email,"Progress · "+body.status);
      return {ok:true};
    });
  }
  return {db,write,get,event,save,team,progress,load:()=>({records:all().map(describe),pins:db.prepare("SELECT * FROM pins").all(),stages,events:db.prepare("SELECT * FROM events ORDER BY id DESC").all()})};
}
