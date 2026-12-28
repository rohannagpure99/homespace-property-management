import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "./store.mjs";
import { createDemo,saveDemo } from "../src/superadmin/businessDemo.js";
import { workspace } from "./server.mjs";
import { Readable } from "node:stream";
import { TOTP,Secret } from "otpauth";

test("preview records and edits never reach workspace storage",()=>{
  const store=createStore(":memory:");
  const data=createDemo();
  for(const branch of data.records.filter(row=>row.kind==="Branch")) {
    for(const kind of Object.keys(data.stages).slice(2)) {
      const count=data.records.filter(row=>row.parentId===branch.id && row.kind===kind).length;
      assert.ok(count===2 || count===3);
    }
  }
  saveDemo(data,{kind:"Branch",title:"test"});
  assert.equal(store.load().records.length,0);
  store.db.close();
});

test("membership, role, stage controls and company separation",()=>{
  const store=createStore(":memory:");
  const staff=[{id:1,email:"manager@example.invalid",role:"MANAGER"},{id:2,email:"agent@example.invalid",role:"AGENT"}];
  const save=(draft,id)=>store.save(id,{status:"Active",title:"Example",...draft},"admin",staff);
  const company=save({kind:"Company"});
  const branch=save({kind:"Branch",parentId:company.id});
  const other=save({kind:"Branch",parentId:save({kind:"Company"}).id});
  const grant=save({kind:"Member",parentId:branch.id,staffId:1,accessMode:"view"});
  save({kind:"Member",parentId:branch.id,staffId:2,accessMode:"progress"});
  const lead=save({kind:"Lead",parentId:branch.id,staffId:2,status:"New"});
  save({kind:"Task",parentId:branch.id,dueDate:"2027-01-01",status:"Open"});
  save({kind:"Lead",parentId:other.id,status:"New"});
  assert.throws(()=>save({kind:"Lead",parentId:other.id,staffId:2,status:"New"}));
  assert.equal(store.team(staff[0]).length,2);
  assert.equal(store.team(staff[1]).length,1);
  assert.throws(()=>store.progress(lead.id,{revision:0,status:"Won"},staff[0]));
  store.progress(lead.id,{revision:0,status:"Visit"},staff[1]);
  assert.equal(store.get(lead.id).status,"Visit");
  const custom=save({...grant,accessMode:"custom",policy:{name:"Lead supervisor",Lead:"progress",Task:"blocked"}},grant.id);
  assert.equal(store.team(staff[0]).length,1);
  assert.equal(store.team(staff[0])[0].editable,true);
  assert.equal(custom.policy.name,"Lead supervisor");
  save({...custom,accessMode:"blocked"},grant.id);
  assert.equal(store.team(staff[0]).length,0);
  store.db.close();
});

test("local attachment restrictions, authenticator setup and session checks",async t=>{
  const store=createStore(":memory:");
  const old=globalThis.fetch;
  t.after(()=>{globalThis.fetch=old;store.db.close();});
  let role="SUPER_ADMIN";
  globalThis.fetch=async()=>Response.json({role,email:"test@example.invalid"});
  const api=workspace(store);
  async function call(url,body,token="one") {
    const req=Readable.from(body ? [Buffer.isBuffer(body)?body:Buffer.from(JSON.stringify(body))] : []);
    Object.assign(req,{socket:{remoteAddress:"127.0.0.1"},headers:{authorization:"Bearer "+token,host:"localhost:5173"},method:body?"POST":"GET",url});
    const res={statusCode:200,setHeader(){},end(value){this.body=value;}};
    await api(req,res);
    return res;
  }
  const save=(kind,parentId=null,status="Active")=>store.save(null,{kind,parentId,title:"Example",status},"admin",[]);
  const row=save("Document",save("Branch",save("Company").id).id,"Pending");
  const pin={branch:row.parentId,title:"Test property",latitude:21.1,longitude:79};
  assert.equal((await call("/pin",pin)).statusCode,200);
  assert.equal((await call("/pin",{...pin,latitude:94})).statusCode,400);
  assert.equal(store.load().pins.length,1);
  const path="/file/"+row.id;
  assert.equal((await call(path,Buffer.from("reject"))).statusCode,400);
  assert.equal((await call(path,Buffer.from("%PDF-fixture"))).statusCode,200);
  role="AGENT";
  assert.equal((await call(path)).statusCode,403);
  assert.equal((await call("/business")).statusCode,403);
  role="SUPER_ADMIN";
  const {secret}=JSON.parse((await call("/setup",{})).body);
  const code=new TOTP({secret:Secret.fromBase32(secret)}).generate();
  assert.equal((await call("/unlock",{code})).statusCode,200);
  assert.equal((await call("/business",null,"other")).statusCode,428);
  assert.equal((await call("/unlock",{code},"other")).statusCode,400);
  assert.equal((await call("/business")).statusCode,200);
});
