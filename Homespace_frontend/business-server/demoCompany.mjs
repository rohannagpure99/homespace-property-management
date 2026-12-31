import {companies} from "./companies.mjs";
export const application={name:"North",type:"Builder",email:"alice@example.invalid",administrator:"Alice",phone:"918888888888",
  address:"1 Sample Road",city:"Pune",state:"MH",country:"India",postcode:"411001",reference:"DEMO-123",plan:"Professional"};
export function setup(t) {
  const store=companies(":memory:");
  t?.after(()=>store.db.close());
  const apply=input=>{
    store.register(input);
    const org=store.platform().companies.find(row=>row.email===input.email);
    const invite=store.review(org.id,"Active","","platform");
    const admin=store.redeem(invite.token);
    const branch=store.view(admin).branches[0].id;
    return {id:org.id,admin,branch};
  };
  const org=apply(application);
  const save=(session,body)=>store.mutate(session,{branch:org.branch,version:store.view(session).version,...body});
  const invite=(role,name=role,branch=org.branch)=>{
    const email=name.toLowerCase()+"@example.invalid";
    const result=store.redeem(save(org.admin,{action:"invite",role,name,branch,email}).token);
    if(result)return result;
    const id=store.view(org.admin).people.find(p=>p.email===email).id;
    return store.redeem(save(org.admin,{action:"reviewStaff",id,decision:"approve"}).token);
  };
  return {store,apply,save,invite,...org};
}
