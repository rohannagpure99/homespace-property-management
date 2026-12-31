import test from "node:test";
import assert from "node:assert/strict";
import {setup} from "./demoCompany.mjs";
import {today} from "./companyRules.mjs";

const tomorrow=()=>new Date(Date.now()+86400000+19800000).toISOString().slice(0,16);
function fixture(t){
  const {store,admin,save,invite}=setup(t);
  const manager=invite("Manager"),leader=invite("Team Leader","Leader"),caller=invite("Telecaller","Caller"),other=invite("Telecaller","Other"),agent=invite("Agent");
  const id=s=>store.view(s).user.id;
  const desk=s=>store.view(s).calling[0];
  const create={action:"saveTeam",leader:id(leader),members:[id(caller),id(agent)],name:"East",target:30};
  save(manager,create);
  const team=desk(manager).teams[0].id;
  const upload={action:"importLeads",team,rule:"Round robin",items:[{name:"First",phone:"9812345678"},{name:"Second",phone:"9812345679"}]};
  return {store,admin,save,invite,manager,leader,caller,other,agent,id,desk,create,team,upload};
}
test("Team isolation, atomic import, distribution, follow-up ownership",t=>{
  const {store,save,manager,leader,caller,other,agent,id,desk,create,team,upload,invite}=fixture(t);
  assert.throws(()=>save(leader,create));
  assert.throws(()=>save(manager,create));
  assert.throws(()=>save(manager,{...upload,items:[...upload.items,{name:"Repeat",phone:"+91 9812345678"}]}));
  assert.equal(desk(manager).leads.length,0);
  save(manager,upload);
  assert.equal(desk(caller).leads[0].title,"First");
  assert.equal(desk(agent).leads[0].title,"Second");
  assert.equal(desk(leader).leads.length,2);
  assert.equal(desk(other).leads.length,0);
  assert.deepEqual(store.view(invite("HR")).calling,[]);
  const lead=desk(caller).leads[0].id;
  const move={action:"routeLeads",ids:[lead],team,rule:"Manual",assignee:id(agent)};
  assert.throws(()=>save(caller,move));
  assert.throws(()=>save(leader,{...move,rule:"Checked in"}));
  save(leader,move);
  assert.equal(desk(caller).leads.length,0);
  assert.equal(store.view(agent).rows.find(r=>r.lead===lead).assignee,id(agent));
  save(manager,{...move,rule:"Lowest workload"});
  assert.equal(desk(caller).leads.length,1);
});
test("Callbacks, permissions, notes, opt-out and reimport protection",t=>{
  const {store,save,manager,leader,caller,other,desk,upload}=fixture(t);
  save(manager,upload);
  const lead=desk(caller).leads[0];
  const call={action:"recordCall",id:lead.id,note:"Requested morning call",outcome:"Busy",callback:tomorrow()};
  assert.throws(()=>save(other,call));
  assert.throws(()=>save(caller,{...call,callback:""}));
  save(caller,call);
  assert.equal(desk(leader).calls.length,1);
  assert.equal(desk(caller).leads[0].callback,call.callback);
  save(caller,{...call,outcome:"Do not call"});
  assert.equal(desk(manager).leads.find(r=>r.id===lead.id).number,"");
  assert.equal(store.view(manager).rows.filter(r=>r.lead===lead.id&&r.state==="Open").length,0);
  assert.throws(()=>save(manager,{...upload,items:upload.items.slice(0,1)}));
});
test("Visit request, agent handoff and scheduling",t=>{
  const {store,admin,save,leader,caller,agent,desk,id,invite}=fixture(t);
  const client=id(invite("Customer"));
  save(admin,{action:"create",kind:"Property",title:"Park House",location:"Park",city:"Pune",type:"House",amount:2500000});
  const property=store.view(admin).rows.find(r=>r.kind==="Property").id;
  save(admin,{action:"create",kind:"Lead",title:"Buyer",contact:"9812345678",due:today(),source:"Website",assignee:id(caller),client});
  const call={action:"recordCall",id:desk(caller).leads[0].id,property,outcome:"Site visit requested",note:"Confirmed"};
  save(caller,call);
  assert.ok(desk(leader).leads[0].visitRequested);
  save(leader,{...call,agent:id(agent),visit:tomorrow()});
  assert.equal(store.view(agent).rows.find(r=>r.kind==="Visit").crmLead,call.id);
  assert.equal(desk(caller).calls.length,1);
});

test("Territory, checked-in and property routing use eligible branch employees",t=>{
  const {admin,manager,save,team,caller,agent,id,desk,upload,store}=fixture(t);
  save(admin,{action:"profile",id:id(agent),target:0,commission:0,employeeId:"E123",territory:"Pune, Mumbai"});
  save(manager,{...upload,rule:"Location",items:[{...upload.items[0],location:"West Pune"}]});
  const lead=desk(agent).leads[0].id;
  const move={action:"routeLeads",team,ids:[lead]};
  save(caller,{action:"clock",direction:"in"});
  save(manager,{...move,rule:"Checked in"});
  assert.equal(desk(caller).leads[0].id,lead);
  save(admin,{action:"create",kind:"Property",title:"Park House",location:"Park",city:"Pune",type:"House",amount:2500000});
  const property=store.view(admin).rows.find(r=>r.kind==="Property").id;
  save(admin,{action:"assign",id:property,assignee:id(agent)});
  save(caller,{action:"recordCall",id:lead,property,outcome:"Interested",note:"Park House"});
  save(manager,{...move,rule:"Property"});
  assert.equal(desk(agent).leads[0].id,lead);
});

import {addCallingSamples} from "./sampleCalling.mjs";
import {callingView,callingAction} from "./calling.mjs";
import {randomUUID} from "node:crypto";
test("Branch samples are repeat-safe, non-dialling and excluded from live routing",()=>{
  const admin={id:"admin",name:"Test",role:"Admin"};
  const data={branches:[{id:"b",name:"Pune"},{id:"c",name:"Mumbai"},{id:"d",enabled:false}],people:[admin],rows:[],activity:[]};
  assert.equal(addCallingSamples(data).branches,2);
  assert.equal(addCallingSamples(data).branches,0);
  assert.ok(data.people.slice(1).every(p=>p.demo&&!p.enabled));
  const [desk]=callingView(data,admin);
  assert.equal(desk.staff.length,4);
  assert.equal(desk.teams.length,1);
  assert.equal(desk.calls.length,10);
  assert.ok(desk.leads.every(l=>l.demo&&!l.number));
  assert.equal(desk.leads.filter(l=>l.callback).length,3);
  assert.throws(()=>callingAction(data,admin,{action:"importLeads",branch:"b",team:desk.teams[0].id,rule:"Manual",items:[{name:"Buyer",phone:"9988776655"}]},randomUUID));
  callingAction(data,admin,{action:"recordCall",branch:"b",id:desk.leads.at(-1).id,outcome:"Interested",note:"Practice"},randomUUID);
  assert.ok(data.calls[0].demo);
});
