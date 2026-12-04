export function referralPhone(value){let phone=String(value||'').replace(/\D/g,'');if(phone.length===10)phone='1'+phone;return /^\d{8,15}$/.test(phone)?phone:'';}
export function referralContacts(value){const text=String(value||'').slice(0,60000).replace(/\r\n[ \t]/g,''),found=[];const add=(name,phone)=>{phone=referralPhone(phone);name=String(name||'Contato indicado').replace(/[<>\r\n]/g,' ').trim().slice(0,100);if(phone&&!found.some(c=>c.phone===phone))found.push({name,phone});};
 for(const card of text.match(/BEGIN:VCARD[\s\S]*?END:VCARD/gi)||[]){const name=card.match(/^FN(?:;[^:]*)?:(.*)$/mi)?.[1]||card.match(/^N(?:;[^:]*)?:(.*)$/mi)?.[1]?.split(';').filter(Boolean).reverse().join(' ');for(const match of card.matchAll(/^TEL[^:]*:(?:tel:)?([^\r\n]+)/gmi))add(name,match[1]);}
 if(!/BEGIN:VCARD/i.test(text)){let previous='';for(const line of text.split(/\r?\n/)){const matches=[...line.matchAll(/(?:\+\d{1,3}[ .-]?)?(?:\(?\d{2,3}\)?[ .-]?)?\d[\d ().-]{6,}\d/g)];for(const match of matches){if(/^\d{4}[-/.]\d{2}[-/.]\d{2}(?:\D|$)/.test(match[0])||!match[0].trim().startsWith('+')&&match[0].replace(/\D/g,'').length<10)continue;const name=line.replace(match[0],'').replace(/^[\s:;,–—-]+|[\s:;,–—-]+$/g,'')||previous;add(name,match[0]);}if(!matches.length&&line.trim())previous=line.trim();}}
 return found.slice(0,50);
}
export const referralDelay=index=>(index%2===0?3:5)*60000;
