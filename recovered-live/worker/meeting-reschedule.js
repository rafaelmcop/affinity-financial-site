import {calendlyRescheduleUrl} from '../public/calendly-reschedule.js';
export async function meetingReschedule(env,owner,id,services){
 const meeting=await services.meeting(owner,id);if(!meeting)throw Error('Compromisso não encontrado na sua agenda.');
 const connection=await env.DB.prepare('SELECT encryptedToken,userUri FROM agentCalendlyConnections WHERE lower(agentEmail)=?').bind(owner.toLowerCase()).first();if(!connection)throw Error('Conecte o Calendly em Integrações para reagendar este compromisso.');
 const eventId=services.uuid(meeting.eventUri),inviteeId=services.uuid(meeting.inviteeUri);if(!eventId||!inviteeId)throw Error('Este compromisso não possui a identificação de reagendamento do Calendly. Sincronize sua agenda antes de tentar novamente.');
 const token=await services.decrypt(connection.encryptedToken),event=(await services.read(token,'/scheduled_events/'+encodeURIComponent(eventId))).resource,invitee=(await services.read(token,'/scheduled_events/'+encodeURIComponent(eventId)+'/invitees/'+encodeURIComponent(inviteeId))).resource;
 if(!event?.event_memberships?.some(member=>member.user===connection.userUri))throw Error('Este compromisso não pertence à conta Calendly conectada.');
 if(event.status!=='active'||invitee?.status!=='active')throw Error('Este compromisso já foi cancelado ou reagendado. Atualize a agenda e abra o compromisso atual.');
 const url=calendlyRescheduleUrl(invitee.reschedule_url);if(!url)throw Error('O Calendly não disponibilizou o reagendamento deste compromisso.');
 return{url,meetingId:Number(meeting.id),name:meeting.inviteeName||meeting.eventName||'Compromisso',startTime:meeting.startTime};
}
