import {requiredClientName} from './policy-print-kit.js?v=1';
export function requiredPostalAddress(value){const address=String(value||'').normalize('NFC').replace(/\r\n?/g,'\n').split('\n').map(line=>line.replace(/[\t ]+/g,' ').trim()).filter(Boolean).join('\n');if(address.length<8||address.length>240||!/[A-Za-zÀ-ÿ]/.test(address)||!/[0-9]/.test(address))throw Error('Informe o endereço completo, incluindo rua, número, cidade, estado e ZIP.');if(/[^\x20-\x7e\u00a0-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2026\n]/.test(address))throw Error('Revise os caracteres do endereço para impressão.');return address;}
function fitLines(text,font,width,size,min,maxLines){for(let current=size;current>=min;current-=.25){const lines=[];for(const paragraph of String(text).split('\n')){let line='';for(const word of paragraph.split(/\s+/)){if(line&&font.widthOfTextAtSize(line+' '+word,current)>width){lines.push(line);line='';}for(const char of (line?' ':'')+word){if(line&&font.widthOfTextAtSize(line+char,current)>width){lines.push(line);line='';}line+=char;}}if(line)lines.push(line);}if(lines.length<=maxLines)return{lines,size:current};}throw Error('O texto ficou muito longo para o lacre. Abrevie o endereço ou revise o nome.');}
export async function makeBoxSeal(agent,clientName,clientAddress,sender={}){
 const name=requiredClientName(clientName).toUpperCase(),address=requiredPostalAddress(clientAddress).toUpperCase(),senderName=requiredClientName(sender.name||agent.senderName||agent.name).toUpperCase(),senderAddress=requiredPostalAddress(sender.address||agent.senderAddress).toUpperCase();
 const pdf=globalThis.PDFLib,{PDFDocument,StandardFonts,rgb}=pdf,doc=await PDFDocument.create(),page=doc.addPage([432,288]),font=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold),black=rgb(0,0,0),white=rgb(1,1,1);
 page.drawRectangle({x:7,y:7,width:418,height:274,borderWidth:1.2,borderColor:black});
 const draw=(text,x,y,size=12,face=font)=>page.drawText(text,{x,y,size,font:face,color:black});
 const block=(text,y,size,min,maxLines,face=font,leading=18,width=392)=>{const fitted=fitLines(text,face,width,size,min,maxLines);fitted.lines.forEach((line,i)=>draw(line,20,y-leading*i,fitted.size,face));};
 draw('TO',20,261,12,bold);
 const brand=agent.affinityTeam===false?agent.company||agent.name:'Affinity',brandFit=fitLines(brand,bold,110,23,8,1);draw(brandFit.lines[0],412-bold.widthOfTextAtSize(brandFit.lines[0],brandFit.size),257,brandFit.size,bold);if(agent.affinityTeam!==false)draw('FINANCIAL CONSULTING',332,249,5.5,bold);
 block(name,231,18,9,2,bold,18);block(address,191,13,9,3,font,14);
 page.drawLine({start:{x:7,y:144},end:{x:425,y:144},thickness:1,color:black,dashArray:[6,3]});
 const caption='CORTE AQUI PARA ABRIR',captionSize=8.5,captionWidth=bold.widthOfTextAtSize(caption,captionSize),captionX=(432-captionWidth)/2;page.drawRectangle({x:captionX-4,y:138,width:captionWidth+8,height:13,color:white});draw(caption,captionX,141,captionSize,bold);
 // Vector scissors stay sharp on monochrome thermal printers.
 for(const y of [137,151])page.drawEllipse({x:408,y,xScale:3.5,yScale:3.5,borderWidth:1.1,borderColor:black,color:white});
 for(const [x1,y1,x2,y2]of [[405,149,387,135],[405,139,387,153]])page.drawLine({start:{x:x1,y:y1},end:{x:x2,y:y2},thickness:1.5,color:black});page.drawEllipse({x:399,y:144,xScale:1.2,yScale:1.2,color:black});
 draw('FROM',20,119,12,bold);block(senderName,93,19,9,2,bold,18);block(senderAddress,52,13,9,3,font,14);
 doc.setTitle('Lacre da caixa - '+requiredClientName(clientName));doc.setAuthor(agent.name||'Affinity Financial Consulting');doc.catalog.getOrCreateViewerPreferences().setPrintScaling(pdf.PrintScaling.None);return doc.save();
}
export async function combineThermalDocuments(labelBytes,sealBytes){const pdf=globalThis.PDFLib,doc=await pdf.PDFDocument.create();for(const bytes of [labelBytes,sealBytes]){const source=await pdf.PDFDocument.load(bytes);for(const page of await doc.copyPages(source,source.getPageIndices()))doc.addPage(page);}doc.setTitle('Etiqueta e lacre');doc.catalog.getOrCreateViewerPreferences().setPrintScaling(pdf.PrintScaling.None);return doc.save();}
