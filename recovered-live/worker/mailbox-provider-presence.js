// Reconcile only a complete, stable INBOX inventory. No provider writes or history deletion.
export function searchUids(text){
 const match=String(text||'').match(/(?:^|\r\n)\* SEARCH([^\r\n]*)/i);
 if(!match)throw Error('Incomplete mailbox inventory');
 const values=match[1].trim()?match[1].trim().split(/\s+/):[];
 if(values.some(v=>!/^\d+$/.test(v)))throw Error('Invalid mailbox inventory');
 return [...new Set(values)].sort((a,b)=>Number(a)-Number(b));
}
export function fetchHeaders(text,expected){
 const entries=[];
 for(const block of String(text||'').split(/(?:^|\r\n)\* \d+ FETCH /i).slice(1)){
  const uid=block.match(/\bUID (\d+)\b/i)?.[1],flags=block.match(/\bFLAGS \(([^)]*)\)/i)?.[1];
  if(!uid||flags===undefined)throw Error('Incomplete mailbox headers');
  const literal=block.match(/\{(\d+)\}\r\n/);
  if(!literal||Number(literal[1])>65536)throw Error('Incomplete mailbox identity');
  const bytes=new TextEncoder().encode(block.slice(literal.index+literal[0].length));
  if(bytes.length<Number(literal[1]))throw Error('Incomplete mailbox identity');
  const header=new TextDecoder().decode(bytes.slice(0,Number(literal[1])));
  const messageId=header.replace(/\r\n[ \t]+/g,' ').match(/(?:^|\r\n)Message-ID:\s*([^\r\n]+)/i)?.[1]?.trim()||null;
  entries.push({uid,messageId,seen:/\\Seen\b/i.test(flags),deleted:/\\Deleted\b/i.test(flags)});
 }
 if(entries.length!==expected.length||new Set(entries.map(e=>e.uid)).size!==expected.length||entries.some(e=>!expected.includes(e.uid)))throw Error('Mailbox changed during inventory');
 return entries;
}
export async function inboxInventory(command){
 const before=searchUids((await command('UID SEARCH ALL')).text);
 if(before.length>10000)throw Error('Mailbox inventory exceeds safe reconciliation size');
 const entries=[];
 for(let i=0;i<before.length;i+=50){const batch=before.slice(i,i+50);entries.push(...fetchHeaders((await command('UID FETCH '+batch.join(',')+' (UID FLAGS BODY.PEEK[HEADER.FIELDS (MESSAGE-ID)])')).text,batch));}
 const after=searchUids((await command('UID SEARCH ALL')).text);
 if(before.join(',')!==after.join(','))throw Error('Mailbox changed during inventory');
 return entries.filter(e=>!e.deleted);
}
export function presencePlan(rows,entries){
 const byId=new Map(entries.filter(e=>e.messageId).map(e=>[e.messageId,e])),byUid=new Map(entries.map(e=>[e.uid,e]));
 return rows.map(row=>{const sameUid=byUid.get(String(row.imapUid));const match=byId.get(row.externalId)||((!sameUid?.messageId||String(row.externalId).startsWith('icloud:'))?sameUid:null);return {row,match};});
}
export async function reconcileInbox(env,owner,command){
 owner=owner.toLowerCase();
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS mailboxProviderAbsences (mailboxId INTEGER PRIMARY KEY,owner TEXT NOT NULL,missingAt TEXT NOT NULL)').run();
 const rows=(await env.DB.prepare("SELECT m.id,m.externalId,m.imapUid,m.deletedAt,m.readAt,a.missingAt FROM agentMailboxEmails m LEFT JOIN mailboxProviderAbsences a ON a.mailboxId=m.id AND a.owner=lower(m.agentEmail) WHERE lower(m.agentEmail)=? AND m.direction='received' AND m.folderId IS NULL AND m.imapUid IS NOT NULL AND (m.deletedAt IS NULL OR a.missingAt=m.deletedAt)").bind(owner).all()).results||[];
 const entries=await inboxInventory(command),now=new Date().toISOString(),statements=[];let removed=0,restored=0;
 for(const {row,match} of presencePlan(rows,entries)){
  if(match){
   statements.push(env.DB.prepare("UPDATE agentMailboxEmails SET imapUid=?,readAt=CASE WHEN ?=1 THEN coalesce(readAt,?) ELSE readAt END,deletedAt=CASE WHEN deletedAt=? THEN NULL ELSE deletedAt END WHERE id=? AND lower(agentEmail)=? AND folderId IS NULL AND imapUid=?").bind(match.uid,match.seen?1:0,now,row.missingAt||'',row.id,owner,row.imapUid));
   if(row.missingAt){restored++;statements.push(env.DB.prepare('DELETE FROM mailboxProviderAbsences WHERE mailboxId=? AND owner=?').bind(row.id,owner));}
  }else if(!row.deletedAt){
   removed++;
   statements.push(env.DB.prepare("INSERT OR IGNORE INTO mailboxProviderAbsences(mailboxId,owner,missingAt) SELECT id,?,? FROM agentMailboxEmails WHERE id=? AND lower(agentEmail)=? AND folderId IS NULL AND deletedAt IS NULL AND imapUid=?").bind(owner,now,row.id,owner,row.imapUid));
   statements.push(env.DB.prepare("UPDATE agentMailboxEmails SET deletedAt=? WHERE id=? AND lower(agentEmail)=? AND folderId IS NULL AND deletedAt IS NULL AND imapUid=? AND EXISTS(SELECT 1 FROM mailboxProviderAbsences WHERE mailboxId=? AND owner=? AND missingAt=?)").bind(now,row.id,owner,row.imapUid,row.id,owner,now));
  }
 }
 for(let i=0;i<statements.length;i+=80)await env.DB.batch(statements.slice(i,i+80));
 return {removed,restored,present:entries.length};
}
