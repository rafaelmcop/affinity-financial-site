export function mountWhatsAppIntegration(card,api,initial){
 const disclosure=card.closest('details')||card,find=name=>card.querySelector('[data-connection-'+name+'],[data-team-'+name+']');
 const label=find('state'),summary=find('summary'),number=find('number'),qr=find('qr'),connect=find('connect'),disconnect=find('disconnect'),refreshButton=find('refresh');
 let timer,busy=false,disposed=false;
 const notify=()=>window.dispatchEvent(new Event('affinity-whatsapp-integration-state'));
 function render(data){
  const connected=['ready','connected'].includes(data.state);
  summary.textContent=connected?'Conectado':data.qr?'Leia o QR Code':data.state==='connecting'?'Conectando…':'Desconectado';summary.classList.toggle('connected',connected);
  label.textContent=data.error||(connected?'WhatsApp conectado.':data.qr?'Escaneie o QR Code pelo WhatsApp do número que deseja conectar.':data.state==='connecting'?'Preparando conexão…':data.state==='wrong_number'?'Use um número diferente do WhatsApp corporativo.':'Conecte seu WhatsApp para começar.');
  if(number){const digits=String(data.number||'').replace(/\D/g,'');number.hidden=!connected;number.textContent=digits?'Número conectado: +'+digits:'Número conectado: não informado pelo serviço.';}
  qr.hidden=!data.qr;if(data.qr)qr.src=data.qr;else qr.removeAttribute('src');
  connect.hidden=connected;disconnect.hidden=!connected&&!data.qr&&!['connecting','wrong_number'].includes(data.state);notify();
 }
 function schedule(){clearTimeout(timer);if(!disposed&&disclosure.open)timer=setTimeout(refresh,8000);}
 async function refresh(){clearTimeout(timer);if(busy||disposed)return;if(document.hidden){schedule();return;}busy=true;if(refreshButton)refreshButton.disabled=true;try{render(await api());}catch(error){label.textContent=error.message;summary.textContent='Conexão indisponível';summary.classList.remove('connected');notify();}finally{busy=false;if(refreshButton)refreshButton.disabled=false;schedule();}}
 for(const action of ['connect','disconnect'])find(action).onclick=async event=>{
  if(busy)return;if(action==='disconnect'&&!confirm('Desconectar somente '+(card.querySelector('h2')?.childNodes[0]?.textContent?.trim()||'esta conexão de WhatsApp')+'?'))return;
  busy=true;clearTimeout(timer);event.target.disabled=true;label.textContent=action==='connect'?'Preparando QR Code…':'Desconectando…';
  try{const result=await api({action});if(result?.state)render(result);}catch(error){label.textContent=error.message;}finally{busy=false;event.target.disabled=false;void refresh();}
 };
 if(refreshButton)refreshButton.onclick=refresh;
 disclosure.addEventListener('toggle',()=>{clearTimeout(timer);if(disclosure.open)void refresh();});
 window.addEventListener('pagehide',()=>{disposed=true;clearTimeout(timer);},{once:true});
 if(initial)render(initial);else void refresh();
 if(location.hash==='#'+card.id){disclosure.open=true;card.scrollIntoView({block:'start'});}
}
export const mountTeamWhatsAppIntegration=mountWhatsAppIntegration;
