// Insurer service addresses are not customer marketing recipients. Match the exact domain,
// including display-name lists, without blocking similarly named customer domains.
export function blockedAutomationRecipient(value){
 if(Array.isArray(value))return value.some(blockedAutomationRecipient);
 if(value&&typeof value==='object')return blockedAutomationRecipient(value.address)||blockedAutomationRecipient(value.group);
 return /(?:^|[<\s,;])[^@\s<>,;]+@nationallife\.com\.?(?=$|[>\s,;])/i.test(String(value||''));
}
export function customerEmail(value){const email=String(value||'').trim().toLowerCase();return blockedAutomationRecipient(email)?'':email;}
export function assertAutomationRecipients(mail){
 if([mail.to,mail.cc,mail.bcc,mail.envelope?.to].some(blockedAutomationRecipient))throw Object.assign(Error('Envio automático bloqueado: @nationallife.com pertence à seguradora e não pode receber mensagens destinadas a clientes.'),{code:'RECIPIENT_DOMAIN_BLOCKED',notSent:true,definitelyNotSent:true});
}
