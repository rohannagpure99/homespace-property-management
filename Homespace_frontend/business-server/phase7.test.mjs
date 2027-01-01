import test from "node:test";
import assert from "node:assert/strict";
import {setup} from "./demoCompany.mjs";
import {today} from "./companyRules.mjs";

export function exerciseRoles(t){
  const {store,save,admin,invite,id}=setup(t);
  const manager=invite("Manager"),agent=invite("Agent"),hr=invite("HR");
  const customer=invite("Customer"),owner=invite("Owner"),tenant=invite("Tenant");
  const view=s=>store.view(s), person=s=>view(s).user.id, last=()=>view(admin).rows[0].id;
  const due=today();
  const villa={action:"create",kind:"Property",title:"Park House",location:"Park",city:"Pune",type:"House",amount:2500000};
  save(admin,villa);
  const property=last();
  save(agent,{action:"requestProperty",id:property});
  save(manager,{action:"reviewProperty",id:last(),state:"Approved"});
  assert.equal(view(agent).rows.find(r=>r.id===property).assignee,person(agent));
  const enquiry={action:"clientEnquiry",details:"Two bedrooms in Pune"};
  save(customer,enquiry);
  const source=last();
  assert.throws(()=>save(customer,enquiry));
  assert.throws(()=>save(owner,enquiry));
  save(agent,{action:"create",kind:"Lead",title:"Customer",source:"Enquiry",due,enquiry:source,contact:"customer@example.invalid"});
  const crmLead=last();
  save(agent,{action:"create",kind:"Visit",title:"Tour",due,time:"14:00",client:person(customer),crmLead,property});
  assert.ok(view(customer).rows.some(r=>r.kind==="Visit"));
  save(agent,{action:"operation",kind:"Bookings",title:"Customer",amount:2000,due,property,crmLead});
  const booking=last();
  save(manager,{action:"transition",id:booking,state:"Approved"});
  save(admin,{action:"bookingPayment",id:booking,amount:1000,reference:"TX01"});
  assert.equal(view(customer).clientDesk.find(r=>r.id===booking).paid,100000);
  save(admin,{action:"create",kind:"Invoice",client:person(customer),title:"Services",amount:1500,due});
  save(admin,{action:"stage",id:last(),state:"Paid"});
  assert.ok(view(customer).rows.some(r=>r.kind==="Payment"&&r.cents===150000));
  assert.deepEqual(view(invite("Customer","Other")).clientDesk,[]);
  save(admin,{...villa,title:"Garden Flat"});
  save(admin,{action:"operation",kind:"Agreements",property:last(),client:person(tenant),owner:person(owner),amount:8000,deposit:20000,title:"Lease",start:due,due});
  const agreement=last();
  save(admin,{action:"rent",id:agreement,due});
  save(admin,{action:"stage",id:last(),state:"Paid"});
  assert.equal(view(owner).clientDesk.find(r=>r.page==="Rental income").cents,800000);
  const payout={action:"ownerSettlement",id:view(owner).clientDesk.find(r=>r.page==="Rental income").id,fee:"500",reference:"TEST-001"};
  assert.throws(()=>save(tenant,payout));
  assert.throws(()=>save(admin,{...payout,fee:"8001"}));
  save(admin,payout);
  assert.throws(()=>save(admin,payout));
  assert.equal(view(owner).clientDesk.find(r=>r.id===payout.id).settlement.net,750000);
  assert.equal(view(tenant).rows.find(r=>r.id===payout.id).settlement,undefined);
  assert.equal(view(owner).clientDesk.length,3);
  assert.deepEqual(view(invite("Owner","Otherowner")).clientDesk,[]);
  assert.ok(view(tenant).rows.some(r=>r.kind==="Invoice"&&r.state==="Paid"));
  const repair={action:"tenantMaintenance",agreement,title:"Tap",details:"Leaking tap"};
  assert.throws(()=>save(invite("Tenant","Othertenant"),repair));
  save(tenant,repair);
  save(manager,{action:"transition",id:last(),state:"Resolved"});
  assert.ok(view(tenant).clientDesk.some(r=>r.state==="Resolved"));
  save(admin,{action:"permissions",id:person(hr),grants:{"Prepare payroll":true,"Record attendance":true,"Review leave":true,"Create employee":true}});
  save(hr,{action:"salary",employee:person(agent),month:due.slice(0,7),base:"10000",bonus:500,deductions:100});
  save(admin,{action:"approveSalary",id:view(admin).slips[0].id,decision:"approve"});
  assert.equal(view(agent).slips.length,1);
  save(admin,{action:"profile",id:person(agent),employeeId:"A001",manager:person(manager),target:0,commission:0});
  for(const direction of ["in","out"])save(agent,{action:"clock",direction});
  assert.ok(view(hr).rows.some(r=>r.employee===person(agent)&&r.checkOut));
  const day=new Date(Date.now()+7*86400000).toISOString().slice(0,10);
  save(agent,{action:"operation",kind:"Leave",title:"Personal",start:day,due:day});
  const approve={action:"transition",id:last(),state:"Approved"};
  assert.throws(()=>save(hr,approve),/reporting manager/);
  save(manager,approve);
  save(hr,approve);
  assert.ok(view(agent).rows.some(r=>r.kind==="Leave"&&r.state==="Approved"));
  return {store,id,sessions:[admin,manager,agent,hr,customer,owner,tenant]};
}

test("Seven roles share a branch while client accounts remain separate",t=>{
  const {store,id,sessions}=exerciseRoles(t);
  const view=s=>store.view(s);
  for(const s of sessions){
    const {email,role}=view(s).user;
    store.logout(s);
    assert.throws(()=>view(s));
    const link=store.loginLink(id,email);
    const fresh=store.redeem(link.token);
    assert.equal(view(fresh).user.role,role);
    store.logout(fresh);
  }
});

test("tenant, owner, customer and staff actions stay scoped to their company",t=>{
  const {store,save,invite,admin,apply}=setup(t);
  const second=apply({name:"Another",type:"Builder",email:"other@example.invalid",administrator:"Other",phone:"918888888888",address:"2 Sample Road",city:"Pune",state:"MH",country:"India",postcode:"411001",reference:"DEMO-456",plan:"Professional"});
  for(const role of ["Tenant","Owner","Customer","Manager","Agent","HR"]){
    const session=invite(role);
    assert.throws(()=>save(session,{action:"permissions",id:store.view(session).user.id,grants:{"Manage payments":true}}));
    assert.throws(()=>save(session,{action:"clientEnquiry",branch:second.branch,details:"Outside branch"}));
    assert.throws(()=>store.security(session,{op:"snapshot",label:"No",version:store.view(session).version}));
  }
  assert.deepEqual(store.view(second.admin).rows,[]);
  assert.deepEqual(store.view(admin).rows,[]);
});
