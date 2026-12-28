export async function request(route,body={}) {
  const headers={"Content-Type":"application/json"};
  if(["platform","review"].includes(route)) headers.Authorization="Bearer "+localStorage.getItem("token");
  const response=await fetch("/company-api/"+route,{method:"POST",headers,body:JSON.stringify(body)});
  const data=await response.json().catch(()=>null);
  if(!response.ok || !data) throw Object.assign(new Error(data?.message || "The company service is unavailable."),{status:response.status});
  return data;
}
export const rupees=cents=>"₹"+(cents/100).toLocaleString("en-IN",{maximumFractionDigits:2});
export const date=value=>value?new Date(value).toLocaleDateString("en-IN",{dateStyle:"medium"}):"—";
