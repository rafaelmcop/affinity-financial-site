export function sendAllowed(env,input,scope={}){
 if(input?.automation===true&&input.occasion==='agent_relationship'&&scope.purpose==='agent_relationship'&&/^agent-team-[a-f0-9]{24}@affinity-whatsapp\.invalid$/.test(scope.owner||''))return true;
 const automated=input?.automation===true||input?.meetingReminder===true;
 if(automated&&env.WHATSAPP_AUTOMATIONS_PAUSED==='true')return false;
 if(automated)return (env.WHATSAPP_MEETING_REMINDERS_ENABLED==='true'&&input.meetingReminder===true&&['day_before','half_hour'].includes(input.stage)&&Number.isSafeInteger(input.meetingId)&&input.meetingId>0)||(env.WHATSAPP_BIRTHDAY_SEND_ENABLED==='true'&&input.automation===true&&input.occasion==='birthday');
 return env.WHATSAPP_SEND_ENABLED==='true'||(env.WHATSAPP_MANUAL_SEND_ENABLED==='true'&&input?.manual===true);
}
