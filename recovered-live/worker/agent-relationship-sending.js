import {messageContactPhone,saveMessageContact} from './agent-message-contacts.js';
import {agentAutomationSchema,relationshipTeam} from './agent-relationship-automations.js';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
export async function messageRecordsSchema(env){await env.DB.prepare('CREATE TABLE IF NOT EXISTS agentRelationshipMessageRecords(deliveryId TEXT PRIMARY KEY,owner TEXT NOT NULL,data TEXT NOT NULL)').run();}
export async function saveMessageRecord(env,services,id,owner,data){await messageRecordsSchema(env);await env.DB.prepare('INSERT OR IGNORE INTO agentRelationshipMessageRecords(deliveryId,owner,data) VALUES(?,?,?)').bind(id,owner,await services.encrypt(JSON.stringify(data))).run();}
export async function relationshipHistory(env,services,owner){await agentAutomationSchema(env);await messageRecordsSchema(env);const rows=(await env.DB.prepare('SELECT d.*,r.data,a.config FROM agentRelationshipDeliveries d LEFT JOIN agentRelationshipMessageRecords r ON r.deliveryId=d.id AND r.owner=d.owner LEFT JOIN agentRelationshipAutomations a ON a.id=d.automationId AND a.owner=d.owner WHERE d.owner=? ORDER BY d.createdAt DESC,d.id DESC LIMIT 500').bind(owner).all()).results||[];return Promise.all(rows.map(async({data,config,...row})=>({...row,details:data?JSON.parse(await services.decrypt(data)):null,automationName:config?JSON.parse(await services.decrypt(config)).name:''})));}
export async function sendRelationshipMessage(request,env,services,owner){
 const input=await services.json(request,24000),channel=input.channel,requestId=String(input.requestId||''),initialRecipient=String(input.recipient||'').trim().toLowerCase(),subject=String(input.subject||'').trim(),body=String(input.body||'').trim();
 if(input.confirmed!==true||!['email','whatsapp'].includes(channel)||!/^[a-f0-9-]{36}$/i.test(requestId)||!body||body.length>(channel==='whatsapp'?4000:12000)||subject.length>300||/[\r\n]/.test(subject)||channel==='email'&&!subject)throw fail('Revise destinatário, assunto, texto e canal antes de enviar.');
 let recipient=initialRecipient,agent;if(input.phone){if(channel!=='whatsapp')throw fail('Um número sem e-mail pode receber somente pelo WhatsApp.');const phone=messageContactPhone(input.phone);recipient='+'+phone;agent={name:String(input.recipientName||'Contato não salvo').trim().slice(0,160),phone};}else{const team=await relationshipTeam(env,owner,services);agent=team.find(row=>row.email.toLowerCase()===recipient);if(!agent)throw fail('Destinatário fora da sua lista autorizada.',403);}
 if(!await services.canSend?.(owner,channel))throw fail('Este canal não está liberado para sua conta.',403);
 if(channel==='whatsapp'&&!/^\d{8,15}$/.test(String(agent.phone||'').replace(/\D/g,'')))throw fail('Cadastre o WhatsApp com código do país e DDD na lista do agente.');
 if(input.saveContact===true&&input.phone)await saveMessageContact(env,owner,{name:input.recipientName,phone:agent.phone},services);
 await agentAutomationSchema(env);
 const id=requestId, fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([recipient,channel,subject,body]))))).map(b=>b.toString(16).padStart(2,'0')).join('');
 const old=await env.DB.prepare('SELECT status,cycleKey FROM agentRelationshipDeliveries WHERE id=? AND owner=?').bind(id,owner).first();
 if(old){if(old.cycleKey!==fingerprint)throw fail('Identificador já utilizado com outro conteúdo.',409);return{status:old.status,alreadySent:true};}
 const reserved=await env.DB.prepare("INSERT OR IGNORE INTO agentRelationshipDeliveries(id,automationId,owner,recipient,cycleKey,channel,day,status) VALUES(?,'manual',?,?,?,?,date('now'),'sending')").bind(id,owner,recipient,fingerprint,channel).run();if(!reserved.meta?.changes)throw fail('Este envio já está em processamento.',409);
 try{
  await saveMessageRecord(env,services,id,owner,{source:'manual',batchId:/^[a-f0-9-]{36}$/i.test(input.batchId||'')?input.batchId:id,name:agent.name,subject,body});
  await services.sendManual(channel,{owner,recipient,phone:agent.phone,subject,body,requestId,request});
  await env.DB.prepare("UPDATE agentRelationshipDeliveries SET status='sent',sentAt=CURRENT_TIMESTAMP WHERE id=? AND owner=?").bind(id,owner).run();return{status:'sent'};
 }catch(error){await env.DB.prepare("UPDATE agentRelationshipDeliveries SET status='uncertain',errorCode='delivery_unconfirmed' WHERE id=? AND owner=?").bind(id,owner).run();return{status:'uncertain',error:error.message||'Envio sem confirmação. Confira o histórico antes de reenviar.'};}
}
