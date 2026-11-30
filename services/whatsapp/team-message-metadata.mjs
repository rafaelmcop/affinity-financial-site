import {teamSessionOwner} from './auth.mjs';
import {normalizeMessage} from './message.mjs';
export function teamMessageMetadata(owner,message,mode,now=Math.floor(Date.now()/1000),retentionDays=30){
 if(!teamSessionOwner(owner)||mode!=='send')return null;
 const m=normalizeMessage(message),chat=m?.fromMe?m.to:m?.from,stamp=Number(m?.timestamp);
 if(!/^(?:\d{8,15}@c\.us|\d{8,20}@lid)$/.test(chat||'')||!m?.id?._serialized||!Number.isFinite(stamp)||stamp<=0||stamp<now-retentionDays*86400)return null;
 const mime=String(m?._data?.mimetype||'').slice(0,100)||null,kind=m.hasMedia?(mime?.startsWith('image/')?'image':mime?.startsWith('audio/')?'audio':mime?.startsWith('video/')?'video':'document'):null,body=String(m.body||(m.hasMedia?'[Anexo recebido]':'')).slice(0,12000);
 return body?[owner,m.id._serialized,chat,body,m.fromMe?'sent':'received',stamp,Number(m.ack)||0,null,mime,null,kind,null,m.hasMedia?'metadata_only':null]:null;
}
