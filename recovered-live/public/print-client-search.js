export function installPrintClientSearch(input,address){
 if(!input||!address)return;
 const list=document.createElement('div'),help=document.createElement('small');
 list.id='print-client-suggestions';list.hidden=true;list.setAttribute('role','listbox');list.setAttribute('aria-label','Clientes encontrados');
 list.style.cssText='display:grid;gap:4px;max-height:220px;overflow:auto';
 help.setAttribute('role','status');help.textContent='Digite ao menos 2 letras para buscar nos seus clientes.';
 input.setAttribute('autocomplete','off');input.setAttribute('aria-controls',list.id);input.setAttribute('aria-expanded','false');input.closest('label').after(list,help);
 let timer,controller,revision=0;
 const hide=()=>{list.hidden=true;list.style.display='none';input.setAttribute('aria-expanded','false');};hide();
 input.addEventListener('input',()=>{
  clearTimeout(timer);controller?.abort();const current=++revision,q=input.value.trim();hide();list.replaceChildren();
  if(q.length<2){help.textContent='Digite ao menos 2 letras para buscar nos seus clientes.';return;}
  help.textContent='Buscando clientes…';timer=setTimeout(async()=>{const request=new AbortController();controller=request;
   try{const response=await fetch('/api/materials/clients?q='+encodeURIComponent(q),{credentials:'same-origin',cache:'no-store',signal:request.signal});if(!response.ok)throw Error();const data=await response.json();if(current!==revision||request.signal.aborted)return;
    for(const client of data.items||[]){const button=document.createElement('button'),name=document.createElement('strong'),detail=document.createElement('small');button.type='button';button.setAttribute('role','option');button.style.cssText='text-align:left;display:grid;gap:3px;background:#fff;color:#173348;border:1px solid #8196ab;border-radius:8px;padding:10px';name.textContent=client.name;detail.textContent=[client.email,client.address||'Endereço não cadastrado'].filter(Boolean).join(' · ');button.append(name,detail);button.onclick=()=>{revision++;controller?.abort();clearTimeout(timer);input.value=client.name;address.value=client.address||'';input.dispatchEvent(new Event('input',{bubbles:true}));address.dispatchEvent(new Event('input',{bubbles:true}));revision++;clearTimeout(timer);controller?.abort();hide();help.textContent=client.address?'Nome e endereço preenchidos. Confira antes de gerar.':'Nome preenchido. Complete o endereço antes de gerar.';input.dispatchEvent(new CustomEvent('affinity-print-client-selected',{detail:client}));address.focus();};list.append(button);}
    list.hidden=!list.children.length;list.style.display=list.hidden?'none':'grid';input.setAttribute('aria-expanded',String(!list.hidden));help.textContent=list.hidden?'Nenhum cliente encontrado. Você pode preencher manualmente.':'Selecione o cliente para preencher nome e endereço.';
   }catch{if(!request.signal.aborted&&current===revision)help.textContent='Não foi possível buscar clientes. Você pode preencher manualmente.';}
  },180);
 });
 input.addEventListener('keydown',event=>{if(event.key==='ArrowDown'&&!list.hidden){event.preventDefault();list.querySelector('button')?.focus();}if(event.key==='Escape')hide();});
 list.addEventListener('keydown',event=>{const buttons=[...list.querySelectorAll('button')],index=buttons.indexOf(document.activeElement);if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();buttons[(index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus();}if(event.key==='Escape'){hide();input.focus();}});
 window.addEventListener('pagehide',()=>{revision++;clearTimeout(timer);controller?.abort();list.replaceChildren();hide();},{once:true});
}
