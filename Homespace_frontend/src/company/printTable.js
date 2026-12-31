export function printTable(title,headings,rows){
  const win=window.open("","_blank");
  if(!win)return window.alert("Allow pop-ups to print this report.");
  const doc=win.document;
  doc.title=title;
  const add=(parent,tag,text)=>{
    const node=doc.createElement(tag);
    node.textContent=text;
    parent.append(node);
    return node;
  };
  add(doc.head,"style","body{font:15px system-ui;color:#163253;margin:6%}table{border-collapse:collapse;width:100%}th,td{padding:10px;border:1px solid #ccd9e8;text-align:left}th{background:#edf5ff}");
  add(doc.body,"h1",title);
  const table=add(doc.body,"table","");
  for(const line of [headings,...rows]){
    const tr=table.insertRow();
    for(const value of line)add(tr,line===headings?"th":"td",value);
  }
  win.print();
}
