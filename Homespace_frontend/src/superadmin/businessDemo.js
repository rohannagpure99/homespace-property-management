// Each preview gets its own in-memory dataset. Never send these IDs to a server.
export const stages = {
  Company:["Active"], Branch:["Active"], Member:["Active"],
  Lead:["New","Contacted","Visit","Negotiation","Won","Lost"],
  Task:["Open","In progress","Done"], Document:["Pending","Verified","Rejected"],
  Invoice:["Draft","Issued","Paid","Cancelled"], Expense:["Submitted","Approved","Paid","Rejected"],
  Rent:["Due","Paid"], Target:["Open","Achieved","Missed"], Campaign:["Planned","Running","Finished"],
  Ticket:["Open","In progress","Resolved"]
};

const offices = [
  ["Cedar Homes", [
    ["Nagpur","Cedar Heights",["Asha Rao","Dev Singh","Mira Shah"]],
    ["Pune","Riverwalk",["Rohan Kale","Nisha Joshi","Tanvi More"]],
    ["Mumbai","Harbour Court",["Karan Shah","Reva Naik","Saira Patel"]]
  ]],
  ["Lakefront Realty", [
    ["Bengaluru","Garden Square",["Arun Rao","Priya Reddy","Akash Bhat"]],
    ["Ahmedabad","Lakeview Villas",["Kavya Shah","Nirav Desai","Kunal Modi"]],
    ["Hyderabad","Orchid Park",["Manoj Rao","Zoya Khan","Diya Kumar"]]
  ]]
];

function examples(project, buyers, office) {
  const base = office * 1000;
  const units = ["A101","B204","C302"].map(unit => project + " · " + unit);
  return {
    Lead: [
      [buyers[0],"New",4600000+base*100,0,"Send two-bedroom options near the office."],
      [buyers[1],"Visit",6200000+base*100,2,"Show "+units[1]+" and confirm parking."],
      [buyers[2],"Won",5500000+base*100,-3,"Agreement signed for "+units[2]]
    ],
    Task: [
      ["Confirm viewing · "+buyers[1],"Open",null,0],
      ["Prepare agreement · "+units[0],"In progress",null,1],
      ["Send floor plans · "+buyers[0],"Done",null,-1]
    ],
    Document: [
      ["Title deed · "+units[0],"Verified",null,45],
      ["Rent agreement · "+units[1],"Pending",null,7],
      ["Parking approval · "+units[2],"Rejected",null,-2,"Request a signed copy."]
    ],
    Invoice: [
      ["Brokerage · INV-"+(base+101),"Issued",25000+base,4],
      ["Listing · INV-"+(base+102),"Paid",4900,-4],
      ["Consultation · INV-"+(base+103),"Issued",7500,10]
    ],
    Expense: [
      ["Site photography","Approved",3500,3],
      ["Agent travel","Paid",1250+office*100,-2],
      ["Open house signage","Submitted",2700,6]
    ],
    Rent: [[units[0],"Due",22000+base,-2],[units[1],"Paid",17500+base,-4],[units[2],"Due",24000+base,5]],
    Target: [
      ["Monthly brokerage","Open",150000+base,14],
      ["Listing renewals","Achieved",45000,-1],
      ["Rental revenue","Open",90000+base,21]
    ],
    Campaign: [
      [project+" open house","Running",3500,5],
      ["New homes newsletter","Planned",2000,8],
      ["Rental showcase","Finished",4500,-5]
    ],
    Ticket: [
      ["Update listing images · "+project,"Open",null,-1],
      ["Parking details · "+units[1],"In progress",null,2],
      ["Confirm visit · "+buyers[1],"Resolved",null,-2]
    ]
  };
}

export function createDemo() {
  const records = [], staff = [], events = [];
  const now = new Date();
  let office = 0;
  function add(kind, title, parentId=null, extra={}) {
    const id = records.length + 1;
    records.push({id, kind, title, parentId, status:"Active", revision:0, ...extra});
    return id;
  }
  for (const [name, locations] of offices) {
    const company = add("Company",name);
    for (const [city,project,buyers] of locations) {
      const branch = add("Branch",city,company,{notes:"Main project · "+project});
      const team = ["manager","agent","agent2"].map((prefix,index) => {
        const id = staff.length + 1;
        const email = prefix + "." + city.toLowerCase() + "@example.invalid";
        const role = index === 0 ? "MANAGER" : "AGENT";
        staff.push({id,email,role});
        add("Member",email,branch,{staffId:id,staffRole:role,accessMode:"progress"});
        return {id,email};
      });
      for (const [kind, entries] of Object.entries(examples(project,buyers,office++))) {
        entries.forEach(([title,status,amount,offset,note],index) => {
          const date = new Date(now);
          date.setDate(date.getDate()+offset);
          const owner = team[["Campaign","Expense"].includes(kind) ? 0 : 1+index%2];
          const recordId = add(kind,title,branch,{status,amount,staffId:owner.id,
            dueDate:date.toLocaleDateString("sv-SE"),notes:note || project+" · "+city});
          const change = {Lead:"Scheduled site visit",Invoice:"Recorded payment",Document:"Verified deed"}[kind];
          if (change && index === (kind==="Document" ? 0 : 1)) {
            const minutes = {Lead:18,Invoice:160,Document:1510}[kind];
            events.push({id:recordId,recordId,actor:owner.email,action:change,
              occurredAt:new Date(now.getTime()-minutes*60000).toISOString()});
          }
        });
      }
    }
  }
  events.sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt));
  return {records, staff, events, stages};
}

export function saveDemo(data,row) {
  if (row.kind === "Member" && data.records.some(item => item.kind==="Member" && item.parentId===row.parentId && item.staffId===row.staffId && item.id!==row.id))
    throw new Error("Already in this branch.");
  const id = row.id || Math.max(0,...data.records.map(item => item.id))+1;
  const saved = {...row,id};
  const event = {id:"edit-"+data.events.length,recordId:id,actor:"Demo",action:row.id?"Updated":"Created",occurredAt:new Date().toISOString()};
  return {saved, next:{...data,records:[saved,...data.records.filter(item => item.id!==id)],events:[event,...data.events]}};
}