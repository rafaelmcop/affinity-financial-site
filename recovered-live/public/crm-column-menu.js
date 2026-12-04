export function appendColumnMenu(heading,{label,onEdit,onDelete,onMoveLeft,onMoveRight,deleteReason=''}){
 const trigger=document.createElement('button');trigger.type='button';trigger.className='column-menu-trigger';trigger.textContent='⋯';trigger.setAttribute('aria-label','Opções da coluna '+label);trigger.setAttribute('aria-haspopup','menu');trigger.setAttribute('aria-expanded','false');trigger.draggable=false;
 const menu=document.createElement('div');menu.className='column-popover';menu.setAttribute('popover','auto');menu.setAttribute('role','menu');menu.setAttribute('aria-label','Opções da coluna '+label);menu.hidden=true;
 let opened=false;const native=typeof menu.showPopover==='function';if(!native)menu.removeAttribute('popover');
 function position(){const rect=trigger.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(rect.right-170,innerWidth-178))+'px';menu.style.top=Math.max(8,Math.min(rect.bottom+5,innerHeight-menu.getBoundingClientRect().height-8))+'px';}
 function outside(event){if(opened&&!heading.contains(event.target))show(false);}
 function keyboard(event){if(event.key==='Escape'&&opened){show(false);trigger.focus();}}
 function show(open){opened=open;menu.hidden=!open;trigger.setAttribute('aria-expanded',String(open));if(native){if(open)menu.showPopover();else if(menu.matches(':popover-open'))menu.hidePopover();}if(!native){if(open){document.addEventListener('click',outside);document.addEventListener('keydown',keyboard);}else{document.removeEventListener('click',outside);document.removeEventListener('keydown',keyboard);}}if(open){position();menu.querySelector('button:not(:disabled)')?.focus();}}
 const entries=[['Editar',onEdit],['Excluir',onDelete]];
 if(matchMedia('(max-width:899px)').matches&&(onMoveLeft!==undefined||onMoveRight!==undefined))entries.push(['Mover para a esquerda',onMoveLeft],['Mover para a direita',onMoveRight]);
 for(const [text,callback]of entries){const item=document.createElement('button');item.type='button';item.textContent=text;item.setAttribute('role','menuitem');if(text==='Excluir')item.className='delete-column';item.disabled=!callback;if(item.disabled&&text==='Excluir')item.title=deleteReason;item.onclick=()=>{show(false);callback?.();};menu.append(item);}
 trigger.onclick=event=>{event.stopPropagation();show(!opened);};trigger.addEventListener('dragstart',event=>{event.preventDefault();event.stopPropagation();});
 menu.addEventListener('toggle',event=>{if(event.newState==='closed'){opened=false;menu.hidden=true;trigger.setAttribute('aria-expanded','false');}});
 heading.append(trigger,menu);
}
