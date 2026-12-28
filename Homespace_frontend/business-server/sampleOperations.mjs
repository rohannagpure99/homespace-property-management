import {randomUUID} from "node:crypto";
import {today,stages} from "./companyRules.mjs";
import assert from "node:assert/strict";

const cities=[
  ["Nagpur","Orange Grove","Nandan Heights","Ved Patil","Mitali Jain"],
  ["Pune","Mulberry Park","Sahyadri Towers","Nitya More","Rohit Joshi"],
  ["Mumbai","Bayview Court","Harbour Heights","Simran Shah","Akash Rao"],
  ["Bengaluru","Garden Square","Orion Towers","Vijay Reddy","Ananya Nair"]
];

// Samples are scoped to existing demo teams. Never create users or send notifications.
export function addOperations(data,now=Date.now()) {
  let count=0;
  const date=offset=>today(now+offset*86400000);
  cities.forEach(([city,first,second,buyer,prospect],i)=>{
    const branch=data.branches.find(b=>b.name===city)?.id;
    if(!branch || data.rows.some(r=>r.branch===branch && r.sampleSet==="operations-v1"))return;
    const staff=role=>data.people.filter(p=>p.branch===branch && p.demo && p.role===role);
    const [agent,other]=staff("Agent");
    const [customer,tenant,owner,manager,accountant]=["Customer","Tenant","Owner","Manager","Accountant"].map(role=>staff(role)[0]);
    const [a,b]=data.rows.filter(r=>r.branch===branch && r.kind==="Property" && r.demo);
    const add=(kind,title,state,values={})=>{
      assert(stages[kind].includes(state));
      const row={id:randomUUID(),branch,kind,title,state,demo:true,sampleSet:"operations-v1",created:date(-10),...values};
      data.rows.push(row);
      count++;
      return row;
    };
    const lead=add("Lead",buyer,"Negotiation",{priority:"Hot",source:"Referral",cents:a.cents,assignee:agent.id,due:date(1)});
    add("Lead",prospect,"Won",{priority:"Warm",source:"Website",cents:b.cents,assignee:other.id});
    add("Task","Prepare offer for "+buyer,"Open",{lead:lead.id,assignee:agent.id,due:date(1)});
    add("Task","Review floor plans at "+first,"Done",{assignee:manager.id,due:date(-2)});
    const visit=add("Visit",b.title+" walkthrough","Scheduled",{client:customer.id,assignee:other.id,time:"15:30",due:date(3)});
    add("Visit",first+" sample flat","Completed",{client:customer.id,assignee:agent.id,time:"10:00",due:date(-3)});
    const ready=add("Project",first,"Ready",{location:a.location+", "+city});
    const building=add("Project",second,"Building",{location:b.location+", "+city});
    for(const [j,state] of ["Sold","Rented","Available","Reserved","Available","Available"].entries()){
      const tower=j<3?"A":"B";
      add("Unit",tower+"-"+(j+1)+"01",state,{project:j<3?ready.id:building.id,tower,floor:String(j+1),
        owner:owner.id,client:state==="Rented"?tenant.id:["Reserved","Sold"].includes(state)?customer.id:"",
        cents:Math.round(b.cents*(60+j*4)/100)});
    }
    add("Request","Parking access at "+first,"Open",{client:tenant.id,assignee:manager.id});
    add("Request","Updated floor plan for "+second,"Open",{client:customer.id,assignee:other.id});
    const resolved=add("Request","Share "+first+" handover checklist","Resolved",{client:owner.id,assignee:manager.id});
    const amounts=[25000+i*4000,12500+i*1500,38000+i*3500,6000+i*500];
    const receipts=[];
    ["Booking deposit","Management fee","Monthly rent","Maintenance"].forEach((title,j)=>{
      const invoice=add("Invoice",city.slice(0,3).toUpperCase()+"-10"+(j+1)+" · "+title,j<2?"Paid":"Due",
        {client:[customer,owner,tenant,owner][j].id,cents:amounts[j]*100,due:date([-7,-5,-2,5][j])});
      if(j<2)receipts.push(add("Payment","Receipt · "+invoice.title,"Paid",{invoice:invoice.id,client:invoice.client,cents:invoice.cents,due:invoice.due,created:invoice.due}));
    });
    ["Listing photography","Local travel","Office supplies"].forEach((title,j)=>add("Expense",title,"Paid",{due:date(-j-1),cents:([4200,1250,890][j]+i*150)*100}));
    [[accountant,receipts[0],"Recorded"],[manager,resolved,"Resolved"],[agent,lead,"Negotiating with"],[other,visit,"Scheduled"]].forEach(([person,row,verb],j)=>{
      data.activity.unshift({id:randomUUID(),demo:true,branch,ref:row.id,actor:person.name,action:verb+" · "+row.title,time:new Date(now-(4-j)*3600000).toISOString()});
    });
  });
  return count;
}
