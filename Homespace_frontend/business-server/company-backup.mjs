import { DatabaseSync, backup } from "node:sqlite";
import { mkdirSync,existsSync } from "node:fs";
import { join,resolve } from "node:path";
import { homedir } from "node:os";

const directory=resolve(process.env.COMPANY_STORAGE||join(homedir(),".homespace-companies"));
const destination=process.argv[2];
if(!destination) throw new Error("Provide a private backup directory.");
const source=join(directory,"companies.sqlite");
if(!existsSync(source))throw new Error("No company database at the selected location.");
mkdirSync(destination,{recursive:true,mode:0o700});
const out=join(destination,"companies-"+Date.now()+".sqlite");
const db=new DatabaseSync(source,{readOnly:true});
try {await backup(db,out);} finally {db.close();}
const copy=new DatabaseSync(out,{readOnly:true});
try {
  if(copy.prepare("PRAGMA integrity_check").get().integrity_check!=="ok")throw new Error("Integrity check failed.");
  console.log("Verified company database backup",out);
} finally {copy.close();}
