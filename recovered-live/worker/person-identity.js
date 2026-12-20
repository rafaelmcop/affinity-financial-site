export const personName=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const samePersonName=(a,b)=>!!personName(a)&&personName(a).replace(/ /g,'')===personName(b).replace(/ /g,'');
// Nome compativel: mesmo primeiro e ultimo nome, ignorando nomes do meio
// (Rafael Santana = Rafael da Silva Santana). Protege e-mail compartilhado
// por familia: mae e filho com o mesmo e-mail NAO sao a mesma ficha.
export function compatiblePersonName(a,b){
 const ta=personName(a).split(' ').filter(Boolean),tb=personName(b).split(' ').filter(Boolean);
 if(!ta.length||!tb.length)return false;
 if(ta.join('')===tb.join(''))return true;
 return ta[0]===tb[0]&&ta[ta.length-1]===tb[tb.length-1];
}
export function personBirthDate(value){
 const text=String(value||'').trim(),iso=text.match(/^(\d{4})-(\d{2})-(\d{2})/),us=text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
 const result=iso?iso.slice(1):us?[us[3],us[1].padStart(2,'0'),us[2].padStart(2,'0')]:null;
 if(!result)return '';const date=result.join('-'),parsed=new Date(date+'T12:00:00Z');return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===date?date:'';
}
export function samePersonRecord(client,record){
 if(!compatiblePersonName(client.name,record.clientName||record.name))return false;
 const a=personBirthDate(client.birthDate),b=personBirthDate(record.birthDate);return !a||!b||a===b;
}
export const normalizeEmail=value=>String(value||'').trim().toLowerCase();
// Um cadastro por e-mail (Rafael, 2026-12-19): se o e-mail ja existe na carteira,
// e a mesma ficha -- completa em vez de criar outra, mesmo com nome diferente
// (com/sem nome do meio). Retorna a ficha mais completa do grupo.
export async function findClientByEmail(env,owner,email,name=''){
 const normalized=normalizeEmail(email);if(!normalized)return null;
 let rows;try{rows=(await env.DB.prepare("SELECT id,name,birthDate,email,phone,whatsapp,address FROM crmClients WHERE lower(assignedAdminEmail)=? AND lower(trim(email))=?").bind(String(owner).toLowerCase(),normalized).all()).results||[];}catch{rows=(await env.DB.prepare("SELECT id,name,birthDate,email,phone,whatsapp FROM crmClients WHERE lower(assignedAdminEmail)=? AND lower(trim(email))=?").bind(String(owner).toLowerCase(),normalized).all()).results||[];}
 const compatible=name?rows.filter(r=>compatiblePersonName(r.name,name)):rows;
 if(!compatible.length)return null;
 const score=r=>[r.address,r.birthDate,r.phone||r.whatsapp,r.name].filter(v=>String(v||'').trim()).length;
 return compatible.sort((a,b)=>score(b)-score(a)||Number(a.id)-Number(b.id))[0];
}
// Completa campos vazios da ficha existente com dados novos; nunca apaga dado existente.
export async function completeClientFields(env,owner,clientId,fields={}){
 const allowed=['name','phone','whatsapp','address','birthDate'];
 const sets=[],values=[];
 for(const key of allowed){const value=String(fields[key]||'').trim();if(!value)continue;sets.push(key+"=CASE WHEN trim(coalesce("+key+",''))='' THEN ? ELSE "+key+" END");values.push(value);}
 if(!sets.length)return;
 await env.DB.prepare('UPDATE crmClients SET '+sets.join(',')+',updatedAt=CURRENT_TIMESTAMP WHERE id=? AND lower(assignedAdminEmail)=?').bind(...values,Number(clientId),String(owner).toLowerCase()).run();
}
export async function findCrmPerson(env,owner,record,preferredId=0){
 const email=normalizeEmail(record.email||record.clientEmail),phone=String(record.phone||record.clientPhone||'').replace(/\D/g,'').slice(-10),name=String(record.clientName||record.name||'').trim();
 if(email&&name){const byEmail=await findClientByEmail(env,owner,email,name);if(byEmail&&samePersonRecord(byEmail,record))return byEmail;}
 if(!name)return null;
 const candidates=(await env.DB.prepare("SELECT id,name,birthDate,email,phone,whatsapp FROM crmClients WHERE lower(assignedAdminEmail)=? AND (id=? OR lower(trim(name))=lower(trim(?)) OR (?<>'' AND lower(trim(email))=?) OR (?<>'' AND substr(replace(replace(replace(replace(replace(coalesce(phone,whatsapp,''),'(',''),')',''),'-',''),' ',''),'+',''),-10)=?))").bind(String(owner).toLowerCase(),Number(preferredId)||0,name,email,email,phone,phone).all()).results||[];
 const matches=candidates.filter(c=>samePersonRecord(c,record));
 const explicit=matches.find(c=>Number(c.id)===Number(preferredId));if(explicit)return explicit;
 return matches.length===1?matches[0]:null;
}
export function unambiguousPersonBirthdate(records){const dates=[...new Set(records.map(r=>personBirthDate(r.birthDate)).filter(Boolean))];return dates.length===1?dates[0]:null;}

// A policy can use a relative as its contact. Its insured's DOB must never be
// attributed to that contact. Conflicting linked identities block birthday use.
export function birthdayIdentitySafe(client,policies,applications=[]){
 const linked=policies.filter(p=>Number(p.clientId)===Number(client.id)),date=personBirthDate(client.birthDate);
 if(!date)return false;
 const matching=[...policies,...applications].filter(p=>samePersonName(client.name,p.clientName));
 if(matching.some(p=>personBirthDate(p.birthDate)&&personBirthDate(p.birthDate)!==date))return false;
 return !linked.some(p=>!samePersonName(client.name,p.clientName)&&personBirthDate(p.birthDate)===date);
}
