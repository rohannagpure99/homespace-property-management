import {randomUUID} from "node:crypto";
import {today,validate} from "./companyRules.mjs";

// Keep sample profiles out of the sign-in directory and live assignment pool.
export function sampleBranch(branch,now=Date.now()) {
  const people=[
    ["Aditi Deshmukh","Manager"],["Vikram Rao","Manager"],
    ["Neha Sharma","Agent"],["Kabir Patel","Agent"],["Riya Joshi","Agent"],
    ["Meera Shah","Accountant"],["Aarav Kale","Customer"],
    ["Isha Verma","Owner"],["Ravi Jain","Tenant"]
  ].map(([name,role])=>({id:randomUUID(),branch,name,role,demo:true,enabled:false,
    email:name.toLowerCase().replace(" ",".")+"@example.invalid"}));
  const record=(kind,title,state,values)=>({id:randomUUID(),branch,kind,title,state,demo:true,created:today(now),...values});
  const rows=[
    ["Palm Court","Villa","Civil Lines",12500000,"Available"],
    ["Azure House","House","Dharampeth",9200000,"Available"],
    ["Cedar Grove","Villa","Besa",8400000,"Sold"],
    ["Orchid Residence","House","Wardha Road",42000,"Rented"]
  ].map(([title,type,location,price,state],i)=>record("Property",title,state,{
    location,city:"Nagpur",type,cents:price*100,photo:"/images/company/property-"+i+".jpg",assignee:people[2+i%3].id
  }));
  rows.push(
    record("Lead","Aarav Kale","Viewing",{priority:"Hot",source:"Website",cents:1300000000,assignee:people[2].id,client:people[6].id}),
    record("Lead","Sana Roy","Contacted",{priority:"Warm",source:"Referral",cents:950000000,assignee:people[3].id}),
    record("Visit","Palm Court tour","Scheduled",{due:today(now+86400000),time:"11:30",assignee:people[2].id,client:people[6].id}),
    record("Task","Prepare Azure House brochure","Open",{due:today(now),assignee:people[4].id}),
    record("Task","Review new enquiries","Open",{due:today(now+86400000),assignee:people[0].id})
  );
  return {people,rows};
}

export function installSamples(store,id,branch) {
  store.tx(()=>{
    const org=store.find(id);
    validate(org?.state==="Active" && org.name==="Balaji Properties");
    const data=JSON.parse(org.records);
    validate(data.branches.some(b=>b.id===branch && b.name==="Nagpur"));
    if(data.people.some(p=>p.demo && p.branch===branch))return;
    const samples=data.samples || sampleBranch(branch);
    data.people.push(...samples.people);
    data.rows.push(...samples.rows);
    delete data.samples;
    data.activity.unshift({id:randomUUID(),actor:"HomeSpace",action:"Added Nagpur demo team and properties",time:new Date().toISOString()});
    store.db.prepare("UPDATE companies SET records=?,version=version+1 WHERE id=?").run(JSON.stringify(data),id);
  });
}
