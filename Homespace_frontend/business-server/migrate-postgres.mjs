// Run once, offline, against a fresh private database. Never copy active sessions.
import {DatabaseSync} from "node:sqlite";
import {join} from "node:path";
import {companies} from "./companies.mjs";
import {accounts} from "./companyAccounts.mjs";
import {createStore} from "./store.mjs";
import {isDeepStrictEqual} from "node:util";

const folder=process.argv[2];
if(!folder || !process.env.HOMESPACE_DATABASE_URL)throw Error("Specify the backup directory and HOMESPACE_DATABASE_URL");
const sources=[
  ["companies.sqlite",["companies","decisions","invoices","member_logins","company_credentials","staff_credentials"]],
  ["workspace.sqlite",["records","events","pins","files","factors","checkout"]]
];
const stores=[];
const names=["companies","decisions","invoices","member_logins","company_credentials","staff_credentials","records","events","pins","files","factors","checkout"];
const columns=["id","name","email","profile","state","reason","plan","trialEnd","paidUntil","version","records","subscription","submitted","tracking","company","actor","action","at","cents","expires","member","lastLogin","password","reset","parentId","kind","title","staffId","status","amount","dueDate","notes","revision","accessMode","account","staffRole","recordId","occurredAt","branch","latitude","longitude","filename","content","secret","lastStep"];
function transfer(source,db,table){
  if(!names.includes(table))throw Error("Unexpected table");
  if(!source.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table)){
    if(["staff_credentials","member_logins","company_credentials"].includes(table))return;
    throw Error("Missing source table: "+table);
  }
  const fields=source.prepare("PRAGMA table_info("+table+")").all().map(c=>c.name);
  if(fields.some(k=>!columns.includes(k)))throw Error("Check columns for "+table);
  const order=table==="checkout"?"rowid":fields.includes("id")?"id":fields[0];
  const rows=source.prepare("SELECT * FROM "+table+" ORDER BY "+order).all();
  const insert=db.prepare("INSERT INTO "+table+" ("+fields.join(",")+") VALUES ("+fields.map(()=>"?").join(",")+")");
  for(const row of rows){
    if(table.endsWith("_credentials")){row.reset=null;row.expires=null;}
    insert.run(...fields.map(field=>row[field]));
  }
  const keys=fields.includes("member")?"company,member":table==="checkout"?"id":order;
  const saved=db.prepare("SELECT "+fields.join(",")+" FROM "+table+" ORDER BY "+keys).all();
  const normalize=list=>list.map(r=>fields.map(k=>r[k])).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  if(!isDeepStrictEqual(normalize(saved),normalize(rows)))throw Error("Data mismatch: "+table);
  if(rows.length && ["records","pins","events","decisions"].includes(table))
    db.exec("SELECT setval(pg_get_serial_sequence('"+table+"','id'),(SELECT MAX(id) FROM "+table+"))");
  console.log(table,rows.length,"verified");
}
try{
  for(const [file,tables] of sources){
    const source=new DatabaseSync(join(folder,file),{readOnly:true});
    const store=file==="companies.sqlite"?companies("postgres:"):createStore("postgres:");
    const {db}=store;
    stores.push({db,source});
    if(file==="companies.sqlite")accounts(store);
    if(source.prepare("PRAGMA integrity_check").get().integrity_check!=="ok")throw Error("Invalid backup");
    db.exec("BEGIN IMMEDIATE");
    for(const table of tables){
      if(db.prepare("SELECT 1 FROM "+table+" LIMIT 1").get())throw Error("Target is not empty: "+table);
      transfer(source,db,table);
    }
  }
  for(const {db} of stores)db.exec("COMMIT");
}finally{
  for(const {db,source} of stores){
    if(db.isTransaction)db.exec("ROLLBACK");
    source.close();db.close();
  }
}
