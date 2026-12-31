import {randomUUID} from "node:crypto";
import {today} from "./companyRules.mjs";

const tag="calling-v1";
export function addCallingSamples(data,now=Date.now()){
  const counts={branches:0,teams:0,profiles:0,leads:0,calls:0,callbacks:0,visits:0};
  const stamp=minutes=>new Date(now+minutes*60000+19800000).toISOString().slice(0,16);
  const date=days=>today(now+days*86400000);
  for(const office of data.branches){
    const branch=office.id;
    if(office.enabled===false||data.salesTeams?.some(t=>t.branch===branch&&t.sampleSet===tag))continue;
    counts.branches++;
    const sample=()=>({id:randomUUID(),branch,demo:true,sampleSet:tag});
    function profile(name,role){
      const p={...sample(),name,role,enabled:false};
      p.email=p.id+"@example.invalid";
      data.people.push(p);
      counts.profiles++;
      return p;
    }
    const leader=profile("Mira Kulkarni","Team Leader");
    const staff=[profile("Anjali Bose","Telecaller"),profile("Nikhil Shah","Telecaller"),profile("Kiran Das","Agent")];
    const team={...sample(),name:office.name+" · Residential sales",target:12,leader:leader.id,members:staff.map(p=>p.id),cursor:0};
    (data.salesTeams??=[]).push(team);
    counts.teams++;
    const property=data.rows.find(r=>r.branch===branch&&r.kind==="Property"&&r.demo&&r.state==="Available")?.id;
    const buyer=profile("Diya Rao","Customer");
    const agent=data.people.find(p=>p.branch===branch&&p.role==="Agent"&&!p.demo&&p.enabled&&!p.readOnly);
    const scenarios=[
      ["Diya Rao","Viewing","Site visit requested","Confirmed a morning viewing.",2],
      ["Akshay Joshi","Contacted","Call back later","Discuss loan options.",0,-20],
      ["Tara Patil","New","Busy","Retry after lunch.",1,180],
      ["Rishi Kale","Interested","Interested","Looking for a two-bedroom flat.",0],
      ["Sonia Gupta","Interested","Site visit requested","Awaiting a suitable weekend slot.",1],
      ["Leena Shah","Negotiation","Negotiation","Review the final offer.",2],
      ["Dev Sharma","New","No answer","Try tomorrow.",1,1440],
      ["Nisha More","Contacted","Connected","Requested a floor plan.",0],
      ["Amit Roy","Lost","Not interested","Moved to another city.",1],
      ["Tanvi Jain","Lost","Do not call","Opted out of calls.",0],
      ["Raj Verma","New",null,"",2],
      ["Shreya Pawar","New",null,"",0]
    ];
    scenarios.forEach(([title,state,outcome,note,index,delay],i)=>{
      const person=staff[index];
      const callback=delay?stamp(delay):"";
      const lead={...sample(),kind:"Lead",title,state,assignee:i===10&&agent?agent.id:person.id,
        location:office.name,priority:["Hot","Warm","Cold"][i%3],source:["Website","Referral","Walk-in"][i%3],
        created:date(-8),due:callback.slice(0,10)||date(0),callback,cents:(42+i*3)*10000000,property};
      if(i===0)lead.client=buyer.id;
      if(i===4)lead.visitRequested=true;
      if(state==="Lost")lead.reason=note;
      data.rows.push(lead);
      counts.leads++;
      if(callback){
        data.rows.push({...sample(),kind:"Task",title:"Call · "+title,assignee:person.id,lead:lead.id,created:date(-1),due:lead.due,time:callback.slice(11),state:"Open"});
        counts.callbacks++;
      }
      if(!outcome)return;
      const time=new Date(now-(i<6?1+i*8:i*1440)*60000).toISOString();
      lead.notes=[{time,author:person.name,text:outcome+" · "+note}];
      (data.calls??=[]).push({...sample(),lead:lead.id,title,by:person.id,author:person.name,time,outcome,priority:lead.priority,note,callback,property});
      counts.calls++;
      if(!i){
        data.rows.push({...sample(),kind:"Visit",title:"Viewing · "+title,client:buyer.id,assignee:person.id,crmLead:lead.id,property,state:"Scheduled",created:date(0),due:date(1),time:"11:30"});
        counts.visits++;
      }
    });
  }
  return counts;
}
