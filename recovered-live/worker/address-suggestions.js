export async function knownAddressSuggestions(env,owner,street){
 const q=String(street||'').trim().slice(0,180);if(!owner||q.length<3)return [];
 const pattern='%'+q.replace(/[\\%_]/g,c=>'\\'+c)+'%';
 const [applications,clients]=await Promise.all([
  env.DB.prepare("SELECT address AS street,city,state,zipCode AS zip FROM agentApplications WHERE lower(agentEmail)=? AND address LIKE ? ESCAPE '\\' ORDER BY updatedAt DESC LIMIT 6").bind(owner.toLowerCase(),pattern).all(),
  env.DB.prepare("SELECT address FROM crmClients WHERE lower(assignedAdminEmail)=? AND address LIKE ? ESCAPE '\\' LIMIT 6").bind(owner.toLowerCase(),pattern).all()
 ]);
 const rows=[...applications.results];for(const row of clients.results){const parts=String(row.address||'').replace(/\s*·\s*/g,', ').match(/^(.+),\s*([^,]+),\s*([A-Z]{2})[,\s]+(\d{5}(?:-\d{4})?)$/i);if(parts)rows.push({street:parts[1],city:parts[2],state:parts[3].toUpperCase(),zip:parts[4]});}
 const seen=new Set(),items=[];for(const row of rows){if(!row.street||!row.city||!row.state||!row.zip)continue;const full=[row.street,row.city,row.state,row.zip].join(', '),key=full.toLowerCase();if(seen.has(key))continue;seen.add(key);items.push({...row,full});}return items.slice(0,6);
}
