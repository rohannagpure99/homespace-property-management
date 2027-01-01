import test from "node:test";
import assert from "node:assert/strict";
import {setup} from "./demoCompany.mjs";
import {today} from "./companyRules.mjs";
const location={latitude:21.14321,longitude:79.088,accuracy:15};
function office(t){
  const base=setup(t);
  const {store,save,invite}=base;
  const agent=invite("Agent"),manager=invite("Manager"),customer=invite("Customer");
  const run=(user,op,values={})=>save(user,{action:"operations",op,...values});
  const view=u=>store.view(u);
  return {...base,run,view,agent,manager,customer};
}
test("Field location, route order, check-out and single reimbursement",t=>{
  const {admin,run,view,agent,manager,customer,save}=office(t);
  const due=today(),clock={action:"clock",mode:"Field marketing",direction:"in"};
  assert.throws(()=>save(agent,clock));
  save(agent,{...clock,...location});
  assert.equal(view(agent).rows[0].fieldLocation.lat,21.143);
  run(agent,"route",{due,position:1,title:"Office"});
  const id=view(agent).operations[0].id;
  assert.throws(()=>run(manager,"arrival",{id,...location}));
  run(agent,"arrival",{id,...location});
  run(agent,"departure",{id,...location});
  run(agent,"travel",{due,amount:"40",title:"Ref A",type:"Fuel"});
  const claim=view(manager).operations[0].id;
  assert.throws(()=>run(agent,"expenseReview",{id:claim,state:"Approved"}));
  run(manager,"expenseReview",{id:claim,state:"Approved"});
  const payment={id:claim,state:"Paid",reference:"X01"};
  run(admin,"expenseReview",payment);
  assert.throws(()=>run(admin,"expenseReview",payment));
  assert.equal(view(admin).rows[0].cents,4000);
  assert.deepEqual(view(customer).operations,[]);
});
test("Inspection, KYC review, registration and possession enforce order",t=>{
  const {admin,manager,save,view,run,customer}=office(t);
  save(admin,{action:"create",kind:"Property",amount:4000000,title:"Lake",type:"House",city:"Pune",location:"West"});
  const property=view(admin).rows[0].id;
  const inspect={id:property,structure:"on",utilities:"on",note:"Reviewed"};
  assert.throws(()=>run(manager,"inspect",inspect));
  run(manager,"inspect",{...inspect,documents:"on"});
  const review={id:view(admin).operations[0].id,state:"Approved"};
  assert.throws(()=>run(manager,"verify",review));
  run(admin,"verify",review);
  run(manager,"legal",{id:property,identity:"on",address:"on",ownership:"on",reference:"REF",terms:"Test",client:view(customer).user.id,due:today()});
  const id=view(admin).operations[0].id;
  const registration={id,due:today(),reference:"TEST"};
  assert.throws(()=>run(manager,"register",registration));
  run(admin,"legalReview",{id,state:"Approved"});
  run(manager,"register",registration);
  run(manager,"handover",{...registration,inspection:"on",payment:"on",documents:"on",keys:"on",accepted:"on"});
  assert.equal(view(admin).operations[0].state,"Handed over");
  assert.deepEqual(view(customer).operations,[]);
});
test("Complaint isolation, review and department messaging",t=>{
  const {admin,run,agent,customer,view,save,manager}=office(t);
  run(customer,"service",{title:"Keys",note:"Replacement needed"});
  const id=view(customer).operations[0].id;
  assert.throws(()=>run(customer,"respond",{id,state:"Resolved",response:"Closed"}));
  run(manager,"respond",{id,state:"Resolved",response:"Replaced"});
  run(customer,"rate",{id,rating:5,comment:"Great"});
  save(admin,{action:"profile",id:view(agent).user.id,employeeId:"101",department:"Sales",target:0,commission:0});
  run(agent,"office",{type:"Chat",title:"Visit update"});
  assert.equal(view(manager).operations.length,1);
  assert.equal(view(agent).operations[0].department,"Sales");
  run(admin,"budget",{month:today().slice(0,7),amount:200});
  assert.equal(view(customer).operations.length,1);
});
test("Visit arrival requires assigned staff and keeps location private",t=>{
  const {admin,save,agent,view,run,customer}=office(t);
  save(admin,{action:"create",kind:"Visit",title:"Inspection",due:today(),time:"11:00",client:view(customer).user.id,assignee:view(agent).user.id});
  const id=view(agent).rows[0].id;
  run(agent,"visitIn",{id,...location});
  assert.equal(view(customer).rows[0].fieldLocation,undefined);
  run(agent,"visitOut",{id,feedback:"Interested"});
  assert.equal(view(agent).rows[0].state,"Completed");
});

test("Team commission splits, approval and settlement cannot duplicate",t=>{
  const {admin,agent,customer,invite,view,save}=office(t);
  const caller=invite("Telecaller"),leader=invite("Team Leader","Leader");
  save(admin,{action:"create",kind:"Invoice",client:view(customer).user.id,amount:10000,title:"Fee",due:today()});
  save(admin,{action:"stage",id:view(admin).rows[0].id,state:"Paid"});
  const id=view(admin).rows[0].id;
  for(const employee of [agent,caller,leader].map(s=>view(s).user.id)){
    save(admin,{action:"profile",id:employee,employeeId:employee.slice(0,8),target:0,commission:5});
    save(admin,{action:"commission",id,employee});
    assert.throws(()=>save(admin,{action:"commission",id,employee}));
    const row=view(admin).rows[0];
    assert.equal(row.cents,50000);
    const settle={action:"transition",id:row.id,state:"Paid"};
    assert.throws(()=>save(admin,settle));
    save(admin,{action:"approveCommission",id:row.id});
    save(admin,settle);
    assert.throws(()=>save(admin,settle));
  }
});
test("Duplicate numbers and crossed branch activity are denied",t=>{
  const {admin,agent,save,run}=office(t);
  const lead={action:"create",kind:"Lead",title:"Test",due:today(),source:"Web",contact:"9876543210"};
  save(admin,lead);
  assert.throws(()=>save(admin,{...lead,contact:"+91 98765 43210"}));
  assert.throws(()=>run(agent,"office",{branch:"other",type:"Chat",title:"No"}));
});
