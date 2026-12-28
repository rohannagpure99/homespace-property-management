export async function businessRequest(path, options={}) {
  const response=await fetch("/workspace-api/"+path,{
    ...options, headers:{Authorization:"Bearer "+localStorage.getItem("token"),
      ...(typeof options.body==="string" ? {"Content-Type":"application/json"} : {})}
  });
  if(response.ok && path.startsWith("file/") && !options.method) {
    const file=await response.blob();
    const link=document.createElement("a");
    link.href=URL.createObjectURL(file);
    link.download=response.headers.get("Content-Disposition")?.split('"')[1] || "document";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),2000);
    return {message:"Downloaded."};
  }
  const data=await response.json().catch(()=>null);
  if(!response.ok || !data) throw Object.assign(new Error(data?.message||"Business server unavailable."),{status:response.status});
  return data;
}

export function submitBusiness(route,body={}) {
  return businessRequest(route,{method:"POST",body:JSON.stringify(body)});
}
