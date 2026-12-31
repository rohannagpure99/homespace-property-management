import test from "node:test";
import assert from "node:assert/strict";
import {backup,DatabaseSync} from "node:sqlite";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {restoreCopy} from "./company-restore.mjs";
import {setup} from "./demoCompany.mjs";
import {accounts} from "./companyAccounts.mjs";

test("recovery keeps company records, invalidates old access and refuses overwrite",async t=>{
  const dir=mkdtempSync(join(tmpdir(),"hs-recovery-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const {store,admin,invite,id}=setup(t);
  accounts(store);
  invite("Agent");
  const source=join(dir,"backup.sqlite"),destination=join(dir,"recovered");
  await backup(store.db,source);
  const path=await restoreCopy(source,destination);
  const db=new DatabaseSync(path,{readOnly:true});
  try{
    assert.equal(db.prepare("SELECT records FROM companies WHERE id=?").get(id).records,store.find(id).records);
    assert.equal(db.prepare("SELECT count(*) AS n FROM sessions").get().n,0);
    assert.equal(store.view(admin).user.role,"Admin");
    await assert.rejects(restoreCopy(source,destination),{code:"EEXIST"});
  }finally{db.close();}
});
