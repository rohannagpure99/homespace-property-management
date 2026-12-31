// Restore a trusted company-backup.mjs archive into a NEW private directory only.
import {DatabaseSync,backup} from "node:sqlite";
import {mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";

function verify(db){
  db.exec("PRAGMA trusted_schema=OFF");
  if(db.prepare("PRAGMA integrity_check").get().integrity_check!=="ok"||
     db.prepare("PRAGMA foreign_key_check").get())throw Error("Invalid database backup");
  for(const table of ["companies","sessions","links","invoices","decisions"]){
    if(!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table))
      throw Error("Missing company table "+table);
  }
  for(const {records} of db.prepare("SELECT records FROM companies WHERE state='Active'").iterate()){
    const data=JSON.parse(records);
    if(!Array.isArray(data.people)||!Array.isArray(data.rows)||!Array.isArray(data.branches))
      throw Error("Incomplete company records");
  }
}

export async function restoreCopy(source,directory){
  if(!source||!directory)throw Error("Supply a trusted SQLite backup and new recovery directory");
  const original=new DatabaseSync(source,{readOnly:true});
  const output=join(directory,"companies.sqlite");
  try{
    verify(original);
    mkdirSync(directory,{mode:0o700});
    await backup(original,output);
  }finally{original.close();}
  const copy=new DatabaseSync(output);
  try{
    copy.exec("PRAGMA trusted_schema=OFF; BEGIN; DELETE FROM sessions; DELETE FROM links;");
    for(const name of ["company_credentials","staff_credentials"]){
      if(copy.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name))
        copy.exec("UPDATE "+name+" SET reset=NULL,expires=NULL");
    }
    verify(copy);
    copy.exec("COMMIT");
  }finally{copy.close();}
  return output;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
  console.log("Verified recovery copy",await restoreCopy(process.argv[2],process.argv[3]));
