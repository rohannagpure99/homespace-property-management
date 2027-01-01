import {groups} from "../../business-server/companyPolicy.mjs";
import {titles,today} from "../../business-server/companyRules.mjs";
// Keep the original page keys for bookmarks and permission checks.
const sections = [
  ["Analytics & reports","Analytics","Reports"],
  ["Attendance & leave","Attendance","Leave"],
  ["Properties","Property","Assigned properties"],
  ["Assignments","Manage assignments","Assignment requests","Assignment history"],
  ["Units & floor plans","Unit","Floor view"],
  ["Leads & pipeline","Lead","Sales pipeline"],
  ["Tasks & follow-ups","Task","Follow-ups"],
  ["Calendar","Calendar","Reminders"],
  ["Accounts","Accounts","Transactions"],
  ["Communications","WhatsApp","Email marketing"]
];
export const label = key => key === "People" ? "Employees" : titles[key] || key;

export function navigationFor(items) {
  const grouped = new Map();
  for (const [title,root,...others] of sections) {
    const pages = [root,...others].filter(key => items.includes(key));
    // Reports already opens the same analytics screen.
    if (root === "Analytics" && pages.length === 2) pages.pop();
    grouped.set(root,{root,title:pages.length === 1 && root !== "Analytics" ? label(pages[0]) : title,pages});
    for (const key of others) grouped.set(key,null);
  }
  return Object.entries(groups).map(([name,keys]) => ({
    name, links:keys.flatMap(key => {
      if (grouped.has(key)) {
        const link = grouped.get(key);
        return link?.pages.length ? [link] : [];
      }
      return items.includes(key) && key !== "Notifications" ? [{root:key,title:label(key),pages:[key]}] : [];
    })
  })).filter(group => group.links.length);
}

export const notices={Meeting:"Team meeting",Lead:"Lead assignment",Visit:"Site visit",Task:"Follow-up",Bookings:"Booking",Payment:"Payment receipt",Invoice:"Payment reminder",Agreements:"Lease expiry",Reminders:"Reminder",Campaigns:"Campaign"};
export function activeNotice(r) {
  if(r.kind==="Meeting")return r.due>=today()&&Date.parse(r.due+"T"+r.hour+":00+05:30")>=Date.now();
  if(r.kind==="Payment")return false;
  if(["Documents","Agreements"].includes(r.kind))return r.state!=="Ended"&&Date.parse(r.due)-Date.parse(today())<=30*86400000;
  if(r.kind==="Enquiries")return r.state!=="Closed"&&r.due<=today();
  return notices[r.kind]&&!["Paid","Done","Ended","Completed","Cancelled","Won","Lost","Rejected"].includes(r.state);
}
