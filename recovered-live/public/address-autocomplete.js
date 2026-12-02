(() => {
 const address=document.getElementById('address'),city=document.getElementById('city'),state=document.getElementById('state'),zip=document.getElementById('zipCode');
 if(!address||!city||!state||!zip)return;
 const results=document.createElement('div'),help=document.createElement('small');
 results.id='address-suggestions';results.setAttribute('role','listbox');results.setAttribute('aria-label','Endereços encontrados');results.style.cssText='display:none;gap:4px;max-height:230px;overflow:auto';results.hidden=true;
 help.setAttribute('role','status');const hint='Digite o número e a rua. Cidade ou ZIP ajudam a localizar o endereço.';help.textContent=hint;address.after(results,help);
 address.setAttribute('autocomplete','street-address');address.setAttribute('aria-controls',results.id);address.setAttribute('aria-expanded','false');
 let timer,controller,revision=0,applying=false;
 const hide=()=>{results.hidden=true;results.style.display='none';address.setAttribute('aria-expanded','false');};
 function choose(selected){
  applying=true;revision++;clearTimeout(timer);controller?.abort();
  for(const [field,value]of [[address,selected.street],[city,selected.city],[state,selected.state],[zip,selected.zip]]){field.value=value||'';field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}));}
  applying=false;hide();help.textContent='Endereço preenchido. Confira os dados e acrescente o apartamento, se necessário.';
 }
 async function search(query,current){const request=new AbortController();controller=request;
  try{const input=encodeURIComponent(JSON.stringify({json:{query,street:address.value.trim()}}));const response=await fetch('/api/trpc/address.search?input='+input,{credentials:'same-origin',cache:'no-store',signal:request.signal});if(!response.ok)throw Error();const payload=await response.json();if(payload.error)throw Error();if(request.signal.aborted||current!==revision)return;
   const matches=payload?.result?.data?.json;results.replaceChildren();
   for(const match of Array.isArray(matches)?matches:[]){const button=document.createElement('button');button.type='button';button.setAttribute('role','option');button.textContent=match.full;button.style.cssText='text-align:left;padding:10px;background:#fff;color:#173348;border:1px solid #8196ab;border-radius:8px;white-space:normal';button.onclick=()=>choose(match);results.append(button);}
   results.hidden=!results.children.length;results.style.display=results.hidden?'none':'grid';address.setAttribute('aria-expanded',String(!results.hidden));help.textContent=results.hidden?'Continue digitando a rua; inclua cidade ou ZIP para refinar. Você também pode preencher manualmente.':'Escolha uma sugestão para preencher rua, cidade, estado e ZIP.';
  }catch{if(!request.signal.aborted&&current===revision)help.textContent='Busca indisponível no momento. Você pode preencher o endereço manualmente.';}
 }
 function scheduleSearch(){if(applying)return;clearTimeout(timer);controller?.abort();const current=++revision;hide();results.replaceChildren();const street=address.value.trim();if(street.length<3){help.textContent=hint;return;}const query=street.includes(',')?street:[street,city.value,state.value,zip.value].filter(value=>value.trim()).join(', ');help.textContent='Buscando endereços…';timer=setTimeout(()=>search(query,current),250);}
 address.addEventListener('input',scheduleSearch);for(const field of [city,state,zip])field.addEventListener('input',scheduleSearch);
 address.addEventListener('keydown',event=>{if(event.key==='ArrowDown'&&!results.hidden){event.preventDefault();results.querySelector('button')?.focus();}if(event.key==='Escape')hide();});
 results.addEventListener('keydown',event=>{const buttons=[...results.querySelectorAll('button')],index=buttons.indexOf(document.activeElement);if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();buttons[(index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus();}if(event.key==='Escape'){hide();address.focus();}});
 window.addEventListener('pagehide',()=>{revision++;clearTimeout(timer);controller?.abort();},{once:true});
})();
