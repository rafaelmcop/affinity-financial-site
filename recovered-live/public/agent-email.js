(() => {
  const adminMode = location.pathname.startsWith('/admin/');
  const state = { folder: 'inbox', folderId: null, items: [], selected: null, clients: [], folders: [], replyToId: null, lastUnread: null, audioReady: false, openingId:null, topicCounts:{}, trashCount:0 };
  let loadVersion=0,selectionVersion=0;
  const $ = id => document.getElementById(id);
  const portalSize=matchMedia('(min-width:900px)');let portalCollapsed=false;try{portalCollapsed=sessionStorage.getItem('affinity-mail-portal-collapsed')==='true';}catch{}
  function applyPortalMenu(){const collapsed=portalCollapsed&&portalSize.matches;document.documentElement.classList.toggle('mail-portal-collapsed',collapsed);const button=$('mail-portal-toggle');button.setAttribute('aria-expanded',String(!collapsed));button.setAttribute('aria-label',collapsed?'Abrir menu do portal':'Recolher menu do portal');button.title=button.getAttribute('aria-label');}
  $('mail-portal-toggle').onclick=()=>{portalCollapsed=!portalCollapsed;try{sessionStorage.setItem('affinity-mail-portal-collapsed',String(portalCollapsed));}catch{}applyPortalMenu();};portalSize.addEventListener('change',applyPortalMenu);applyPortalMenu();
  const folderRail=matchMedia('(min-width:1200px)');
  function setFolderRail(open){const workspace=document.querySelector('.mail-workspace');workspace.classList.toggle('mail-folders-open',open);workspace.classList.toggle('mail-folders-collapsed',!open);$('mail-folders-toggle').setAttribute('aria-expanded',String(open));$('mail-folders-toggle').setAttribute('aria-label',open?'Ocultar pastas':'Mostrar pastas');document.querySelector('.mail-folder-backdrop').hidden=!open||folderRail.matches;}
  $('mail-folders-toggle').onclick=()=>setFolderRail($('mail-folders-toggle').getAttribute('aria-expanded')!=='true');document.querySelector('.mail-folder-backdrop').onclick=()=>setFolderRail(false);folderRail.addEventListener('change',()=>setFolderRail(folderRail.matches));setFolderRail(folderRail.matches);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!folderRail.matches)setFolderRail(false);});
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[char]));
  async function api(name, input = {}, mutation = false) {
    const options = { credentials: 'include', headers: {'content-type':'application/json'} };
    let url = `/api/trpc/${name}`;
    if (mutation) { options.method = 'POST'; options.body = JSON.stringify({json: input}); }
    else url += `?input=${encodeURIComponent(JSON.stringify({json: input}))}`;
    const response = await fetch(url, options);
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const detail = (await response.text()).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      throw new Error(response.status >= 500
        ? 'A atualização do e-mail demorou além do limite. Tente novamente em alguns instantes.'
        : (detail.slice(0, 180) || 'O servidor devolveu uma resposta inesperada.'));
    }
    const payload = await response.json();
    if (payload.error) throw new Error(payload.error.json?.message || 'Não foi possível concluir a operação');
    return payload.result?.data?.json;
  }
  function notify(message, type = 'ok') { let box=$('notice');if($('modal').classList.contains('open')){box=$('compose-notice');if(!box){box=document.createElement('p');box.id='compose-notice';box.setAttribute('role','status');$('form').prepend(box);}}box.textContent=message;box.className=`notice show ${type}`;if(type!=='error')setTimeout(()=>{if(box.textContent===message)box.className='notice'},6000); }
  let audioContext;
  function unlockAudio(){try{audioContext ||= new (window.AudioContext||window.webkitAudioContext)();audioContext.resume();state.audioReady=true}catch{}}
  function playNewEmailSound(){if(!state.audioReady)return;try{const now=audioContext.currentTime,gain=audioContext.createGain();gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.16,now+.02);gain.gain.exponentialRampToValueAtTime(.0001,now+.7);gain.connect(audioContext.destination);[[659,0,.18],[880,.22,.32]].forEach(([frequency,delay,duration])=>{const oscillator=audioContext.createOscillator();oscillator.type='sine';oscillator.frequency.value=frequency;oscillator.connect(gain);oscillator.start(now+delay);oscillator.stop(now+delay+duration)});}catch{}}
  document.addEventListener('pointerdown',unlockAudio,{once:true});document.addEventListener('keydown',unlockAudio,{once:true});
  function date(value) { const parsed = new Date(value); return Number.isNaN(parsed.getTime()) ? String(value || '') : parsed.toLocaleString('en-US',{month:'2-digit',day:'2-digit',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true}); }
  const topicLabels = {returned_payment:'Pagamento retornado',exams:'Exame solicitado',extra_information:'Informações adicionais',documents:'Documento ou assinatura',underwriting:'Análise e status',general:'Geral'};
  function topic(email) { const value=email.topic || 'general'; return value === 'general' ? '' : `<span class="topic ${escape(value)}">${escape(topicLabels[value] || 'Geral')}</span>`; }
  function folderOptions(selectedId = null) { return '<option value="">Entrada / Enviados</option>' + state.folders.map(folder => `<option value="${folder.id}" ${Number(selectedId)===folder.id?'selected':''}>${escape(folder.name)}</option>`).join(''); }
  function setFolder(folder, folderId = null) {
    if(!folderRail.matches)setFolderRail(false);state.folder=folder; state.folderId=folderId; state.selected=null;state.openingId=null;selectionVersion++;
    document.querySelectorAll('[data-folder]').forEach(item=>item.classList.toggle('primary',item.dataset.folder===folder && folder!=='custom'));
    $('folder-select').value=folder==='custom'?`custom:${folderId}`:folder;
    $('detail').innerHTML='<div class="empty">Selecione uma mensagem para ler.</div>'; load();
  }
  const builtinFolders=[['inbox','Entrada'],['sent','Enviados'],['returned_payment','Pagamentos retornados'],['exams','Exames solicitados'],['extra_information','Informações adicionais'],['documents','Documentos e assinaturas'],['underwriting','Análise e status']];
  function renderFolderPicker(){const count=key=>key==='inbox'?state.lastUnread:state.topicCounts?.[key]?.total;$('folder-select').innerHTML=builtinFolders.map(([key,label])=>'<option value="'+key+'">'+label+(count(key)?' ('+count(key)+')':'')+'</option>').join('')+state.folders.map(folder=>'<option value="custom:'+folder.id+'">'+escape(folder.name)+(folder.total?' ('+folder.total+')':'')+'</option>').join('')+'<option value="trash">Lixeira'+(state.trashCount?' ('+state.trashCount+')':'')+'</option>';$('folder-select').value=state.folder==='custom'?'custom:'+state.folderId:state.folder;const rail=$('mail-folder-nav');rail.replaceChildren();const append=(key,label,total,folderId=null)=>{const button=document.createElement('button');button.type='button';button.className='mail-folder-item';button.setAttribute('aria-current',String(state.folder===key&&(key!=='custom'||Number(state.folderId)===Number(folderId))));const icon=document.createElement('span');icon.className='mail-folder-symbol';icon.setAttribute('aria-hidden','true');icon.textContent=key==='inbox'?'▣':key==='sent'?'↗':key==='trash'?'♲':'▱';const name=document.createElement('span');name.textContent=label;const badge=document.createElement('small');badge.textContent=total?String(total):'';button.append(icon,name,badge);button.onclick=()=>setFolder(key,folderId);rail.append(button);};for(const [key,label]of builtinFolders.slice(0,2))append(key,label,count(key));append('trash','Lixeira',state.trashCount);const heading=document.createElement('p');heading.className='mail-folder-heading';heading.textContent='Categorias';rail.append(heading);for(const [key,label]of builtinFolders.slice(2))append(key,label,count(key));if(state.folders.length){const heading=document.createElement('p');heading.className='mail-folder-heading';heading.textContent='Pastas';rail.append(heading);for(const folder of state.folders)append('custom',folder.name,folder.total,folder.id);}}
  async function loadFolders(){const data=await api('agent.mailboxFolders');state.folders=data.folders||[];state.trashCount=Number(data.trash)||0;renderFolderPicker();}
  function status(email) {
    if (!email.paymentStatus) return '';
    if (email.actionStatus === 'sent') return '<span class="pill sent">Aviso enviado automaticamente</span>';
    if (email.actionStatus === 'needs_review') return '<span class="pill pending">Ação manual necessária</span>';
    if (email.actionStatus === 'failed') return '<span class="pill failed">Falha no envio</span>';
    return '<span class="pill pending">Processando pagamento retornado</span>';
  }
  let renderedItems=null;
  function renderList() {
    const list = $('list'),scrollTop=list.scrollTop;
    if (!state.items.length) { list.innerHTML = '<div class="empty">Nenhuma mensagem encontrada nesta pasta.</div>'; return; }
    // Formatting/read receipts change selection flags, not the list's content.
    // Keep the same buttons so a pointer gesture cannot lose its target mid-click.
    if(renderedItems===state.items&&list.querySelectorAll('.email-row[data-id]').length===state.items.length){
      list.querySelectorAll('.email-row[data-id]').forEach(button=>{const item=state.items.find(row=>row.id===Number(button.dataset.id));button.classList.toggle('active',!state.selected?.legacyClientEmail&&state.selected?.id===item.id);button.classList.toggle('unread',!item.readAt&&item.direction!=='sent');});return;
    }
    renderedItems=state.items;
    list.innerHTML=state.items.map(item=>{const sender=item.direction==='received'?item.fromEmail:'Para: '+item.toEmail,initial=String(item.clientName||sender||'?').trim().replace(/^"/,'').charAt(0).toUpperCase();return `<div class="mail-row-wrap"><button class="email-row ${item.readAt||item.direction==='sent'?'':'unread'} ${!state.selected?.legacyClientEmail&&state.selected?.id===item.id?'active':''}" data-id="${item.id}"><span class="mail-avatar" aria-hidden="true">${escape(initial)}</span><span class="mail-row-content"><span class="mail-row-top"><span class="who" title="${escape(sender)}">${escape(sender)}</span><time>${escape(new Date(item.sentAt).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hour12:true}))}</time></span><span class="subject">${escape(item.subject)}</span><span class="preview">${escape(item.clientName||item.body)}</span>${topic(item)}</span></button>${state.folder==='trash'?'':`<button type="button" class="mail-row-delete" data-delete-id="${item.id}" title="Mover para a Lixeira" aria-label="Excluir e-mail: ${escape(item.subject)}"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg></button>`}</div>`;}).join('');

    list.querySelectorAll('[data-id]').forEach(button => button.onclick = () => openMessage(Number(button.dataset.id)));list.querySelectorAll('[data-delete-id]').forEach(button=>button.onclick=event=>{event.stopPropagation();const item=state.items.find(row=>row.id===Number(button.dataset.deleteId));if(item)deleteMessage(item,button);});list.scrollTop=scrollTop;
  }
  async function openMessage(id, linked = null) {
    const version=++selectionVersion;
    const summary = state.items.find(item => item.id === id);
    if (!summary && !linked) return false;state.openingId=id;
    // The mailbox already contains the readable body. Never gate it on a second request.
    const preserveReader=Boolean(linked&&state.selected?.id===linked.id&&$('detail').querySelector('.mail-reader-header'));
    state.selected=preserveReader?Object.assign(state.selected,linked):linked||summary;
    if (!state.selected) return false;
    const item = state.selected;
    const visualBody=item.htmlBody?'<iframe class="email-frame" id="email-frame" sandbox="allow-popups allow-popups-to-escape-sandbox"></iframe>':`<div class="body">${escape(item.body)}</div>`;
    const deleted=Boolean(item.deletedAt),legacy=!!item.legacyClientEmail;
    const providerEmail=/national\s*life|nationallife|nlgroup|five\s*rings|fiverings|core\s*bridge|corebridge|aig\.com/i.test(`${item.fromEmail||''} ${item.subject||''}`);
    const actions=`<button class="primary" id="reply" title="Responder" aria-label="Responder">↶ <span>Responder</span></button>${!legacy&&!deleted&&item.direction==='received'&&providerEmail?'<button class="primary" id="complete-message">✓ Pronto</button>':''}${legacy?'':deleted?'<button id="restore">Restaurar</button>':`<button class="danger" id="delete-message" title="Excluir" aria-label="Excluir e-mail">♲ <span>Excluir</span></button><details class="mail-organize"><summary>Organizar</summary><div><label for="move-folder">Mover para</label><select id="move-folder">${folderOptions(item.folderId)}</select><button id="move">Mover</button></div></details>`}`;
    if(!preserveReader)$('detail').innerHTML=`<div class="mail-reader-scroll"><header class="mail-reader-header"><div class="mail-subject-row"><button class="back" id="back">← Lista</button><h2 title="${escape(item.subject)}">${escape(item.subject)}</h2></div><details class="mail-envelope"><summary><span class="mail-sender">${item.direction==='received'?escape(item.fromEmail):'Para: '+escape(item.toEmail)}</span><time>${escape(date(item.sentAt))}</time><span class="mail-envelope-label">Detalhes</span></summary><div class="mail-envelope-content"><p><strong>Assunto:</strong> ${escape(item.subject)}</p><p><strong>De:</strong> ${escape(item.fromEmail)}</p><p><strong>Para:</strong> ${escape(item.toEmail)}</p>${item.clientName?'<p><strong>Cliente:</strong> '+escape(item.clientName)+'</p>':''}${item.policyNumber?'<p><strong>Apólice:</strong> '+escape(item.policyNumber)+'</p>':''}${item.folderName?'<p><strong>Pasta:</strong> '+escape(item.folderName)+'</p>':''}${topic(item)}${status(item)}${item.actionDetail?'<p><strong>Ação do sistema:</strong> '+escape(item.actionDetail)+'</p>':''}</div></details></header><div class="mail-message-content">${visualBody}<div id="mail-reader-attachments"></div></div></div><div class="actions mail-reader-actions">${actions}<div class="mail-message-navigation"><button id="mail-previous" type="button" aria-label="Mensagem anterior" title="Mensagem anterior">‹</button><button id="mail-next" type="button" aria-label="Próxima mensagem" title="Próxima mensagem">›</button></div></div>`;

    if(preserveReader)$('detail').querySelector('.mail-message-content').innerHTML=visualBody+'<div id="mail-reader-attachments"></div>';
    if(!preserveReader)$('detail').prepend($('detail').querySelector('.mail-reader-actions'));
    if (item.htmlBody) { const frame=$('email-frame'); const doc=document.createElement('template');doc.innerHTML=item.htmlBody;
      doc.content.querySelectorAll('script,meta,base,link,iframe,object,embed,form,input,button,textarea,select,svg,math').forEach(el=>el.remove());
      doc.content.querySelectorAll('*').forEach(el=>{for(const attr of [...el.attributes])if(/^on/i.test(attr.name)||['srcdoc','formaction','action'].includes(attr.name))el.removeAttribute(attr.name);});
      doc.content.querySelectorAll('a').forEach(el=>{const href=el.getAttribute('href')||'';if(!/^(https?:|mailto:|tel:|#)/i.test(href))el.removeAttribute('href');el.setAttribute('target','_blank');el.setAttribute('rel','noopener noreferrer');});
      frame.srcdoc=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; form-action 'none'; base-uri 'none'"><meta name="viewport" content="width=device-width"><style>body{font-family:Arial,sans-serif;color:#111;background:#fff;padding:14px;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}</style>${doc.innerHTML}`;
      const notice=document.createElement('p');notice.className='mail-privacy-note';notice.textContent='Imagens externas bloqueadas para proteger sua privacidade.';frame.before(notice); }
    $('reply').onclick = () => compose(item);
    if ($('complete-message')) $('complete-message').onclick=async()=>{const button=$('complete-message');button.disabled=true;button.textContent='Arquivando…';try{const result=await api('agent.completeMailboxEmail',{id:item.id},true);notify(`Concluído e movido para ${result.folderName}.`);state.selected=null;$('detail').innerHTML='<div class="empty">Selecione uma mensagem para ler.</div>';await Promise.all([load(),loadFolders()]);}catch(error){notify(error.message,'error');button.disabled=false;button.textContent='✓ Pronto'}};
    if (legacy) {} else if (deleted) $('restore').onclick=async()=>{try{await api('agent.restoreMailboxEmail',{id:item.id},true);notify('Mensagem restaurada.');state.selected=null;await Promise.all([load(),loadFolders()]);}catch(error){notify(error.message,'error')}};
    else {
      $('move').onclick=async()=>{try{const value=$('move-folder').value;await api('agent.moveMailboxEmail',{id:item.id,folderId:value?Number(value):null},true);notify(value?'Mensagem armazenada na pasta.':'Mensagem devolvida à pasta principal.');state.selected=null;await Promise.all([load(),loadFolders()]);}catch(error){notify(error.message,'error')}};
      $('delete-message').onclick=event=>deleteMessage(item,event.currentTarget);
    }
    const messageIndex=state.items.findIndex(row=>row.id===item.id);$('mail-previous').disabled=messageIndex<=0;$('mail-next').disabled=messageIndex<0||messageIndex>=state.items.length-1;$('mail-previous').onclick=()=>openMessage(state.items[messageIndex-1].id);$('mail-next').onclick=()=>openMessage(state.items[messageIndex+1].id);
    const back = $('back'); if (back) back.onclick = () => { $('detail').classList.remove('mobile-open'); $('list').classList.remove('mobile-hidden'); };
    $('detail').classList.add('mobile-open'); $('list').classList.add('mobile-hidden'); renderList();
    if(linked&&item.direction==='received'&&!item.readAt)void api(item.legacyClientEmail?'agent.markClientEmailRead':'agent.markMailboxRead',{id:item.id},true).then(()=>{item.readAt=new Date().toISOString();if(summary)summary.readAt=item.readAt;if(!item.legacyClientEmail&&state.items.includes(summary)){state.lastUnread=Math.max(0,Number(state.lastUnread||0)-1);document.dispatchEvent(new CustomEvent('affinity-mail-unread-changed',{detail:{unread:state.lastUnread}}));for(const key of ['unread','side-unread','unified-email-badge']){const badge=$(key);if(badge){badge.textContent=state.lastUnread>99?'99+':String(state.lastUnread);badge.hidden=!state.lastUnread;}}}renderList();}).catch(()=>notify('E-mail aberto. Não foi possível marcar como lido; tente novamente depois.','error'));
    if(linked)void import('/email-attachment-links.js?v=4').then(({attachmentLinks})=>{if(version===selectionVersion)$('mail-reader-attachments').innerHTML=attachmentLinks(item);}).catch(()=>{if(version===selectionVersion)notify('Não foi possível carregar os controles dos anexos. O conteúdo do e-mail permanece disponível.','error');});
    else void api('agent.mailboxMessage',{id}).then(full=>{if(version===selectionVersion){if(!full)throw Error('Mensagem indisponível.');return openMessage(id,full);}}).catch(()=>{if(version===selectionVersion)notify('O texto salvo está aberto. Não foi possível carregar a formatação e os anexos; selecione a mensagem novamente para tentar.','error');});
    return true;
  }
  const deletingMessages=new Set();
  async function deleteMessage(item,button){
    if(deletingMessages.has(item.id)||!confirm('Mover esta mensagem para a Lixeira?'))return;
    deletingMessages.add(item.id);button.disabled=true;
    try{await api('agent.deleteMailboxEmail',{id:item.id},true);notify('Mensagem movida para a Lixeira.');await removeVisibleMessage(item);}
    catch(error){notify(error.message,'error');button.disabled=false;}
    finally{deletingMessages.delete(item.id);}
  }
  async function removeVisibleMessage(item){
    const index=state.items.findIndex(row=>row.id===item.id),current=(state.openingId||state.selected?.id)===item.id;
    if(item.direction==='received'&&!item.readAt&&!item.folderId&&!item.legacyClientEmail){state.lastUnread=Math.max(0,Number(state.lastUnread||0)-1);document.dispatchEvent(new CustomEvent('affinity-mail-unread-changed',{detail:{unread:state.lastUnread}}));}
    document.dispatchEvent(new Event('affinity-communication-refresh'));
    loadVersion++;state.items=state.items.filter(row=>row.id!==item.id);const next=state.items[index]||state.items[index-1]||state.items[0];
    const listTop=$('list').scrollTop;renderList();$('list').scrollTop=listTop;
    void loadFolders().catch(()=>{});
    if(!current)return;
    selectionVersion++;state.selected=null;state.openingId=null;
    const url=new URL(location.href);if(url.searchParams.has('messageId')||url.searchParams.has('clientEmailId')){url.searchParams.delete('clientEmailId');if(next)url.searchParams.set('messageId',next.id);else url.searchParams.delete('messageId');history.replaceState(history.state,'',url);}
    if(next&&await openMessage(next.id))return;
    $('detail').innerHTML='<div class="empty">'+(next?'Mensagem excluída. Não foi possível abrir o próximo e-mail; selecione uma mensagem na lista.':'Nenhuma mensagem restante nesta pasta.')+'</div>';
    $('detail').classList.remove('mobile-open');$('list').classList.remove('mobile-hidden');
  }
  async function load(showLoading = true) {
    const version=++loadVersion;
    if (showLoading) $('list').innerHTML = '<div class="empty">Carregando mensagens…</div>';
    try {
      const data = await api('agent.mailbox', {folder: state.folder, folderId: state.folderId, search: $('search').value});
      if(version!==loadVersion)return;
      const unreadBefore=Number(data.unread||0);if(state.lastUnread!==null&&unreadBefore>state.lastUnread)playNewEmailSound();state.lastUnread=unreadBefore;document.dispatchEvent(new CustomEvent('affinity-mail-unread-changed',{detail:{unread:state.lastUnread}}));
      const priorSelection=state.selected;
      state.items = data.items || [];
      if(priorSelection&&!priorSelection.legacyClientEmail&&!state.items.some(item=>item.id===priorSelection.id)){
        selectionVersion++;state.selected=null;state.openingId=null;
        const url=new URL(location.href);url.searchParams.delete('messageId');history.replaceState(history.state,'',url);
        $('detail').innerHTML='<div class="empty">Nenhuma mensagem restante nesta pasta.</div>';
        if(!state.items.length){$('detail').classList.remove('mobile-open');$('list').classList.remove('mobile-hidden');}
      }
      renderList();
      if (!state.selected && state.items.length && !new URLSearchParams(location.search).has('messageId') && !new URLSearchParams(location.search).has('clientEmailId')) await openMessage(state.items[0].id);
      if(version!==loadVersion)return;
      for (const id of ['unread','side-unread','unified-email-badge']) { const badge=$(id); if (!badge) continue; const value=Number(state.lastUnread||0); badge.textContent=value>99?'99+':String(value); badge.hidden=!value; }
      for (const key of ['returned_payment','exams','extra_information','documents','underwriting']) { const badge=$(`count-${key}`); if (!badge) continue; const value=data.topicCounts?.[key]?.total || 0; badge.textContent=value; badge.hidden=!value; }
      state.topicCounts=data.topicCounts||{};renderFolderPicker();$('last-update').textContent=new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hour12:true});$('last-update').title='Última atualização · atualização automática a cada 1 minuto';
    } catch (error) { if(version!==loadVersion)return;$('list').innerHTML = `<div class="empty">${escape(error.message)}</div>`; }
  }
  let selectedAttachments=[];
  function renderAttachments(){const list=$('attachment-list');list.replaceChildren();selectedAttachments.forEach((file,index)=>{const li=document.createElement('li');li.textContent=file.name+' ('+(file.size/1024).toFixed(0)+' KB) ';const remove=document.createElement('button');remove.type='button';remove.textContent='Remover';remove.onclick=()=>{selectedAttachments.splice(index,1);renderAttachments()};li.append(remove);list.append(li)});}
  $('attachments').onchange=()=>{const files=[...selectedAttachments,...$('attachments').files];if(files.length>10||files.reduce((n,f)=>n+f.size,0)>10*1024*1024){notify('Use no máximo 10 anexos, somando até 10 MB.','error');}else{selectedAttachments=files;renderAttachments();}$('attachments').value='';};
  function compose(reply = null) {
    let sender=$('compose-sender');if(!sender){sender=document.createElement('p');sender.id='compose-sender';sender.className='muted';$('dialog-title').after(sender);}sender.textContent='Checking sender…';api('agent.getEmailSettings').then(settings=>{if($('email-attachment-limit'))$('email-attachment-limit').textContent=settings?.corporateFromEmail?'Corporate email: up to 5 MB per message, including attachments.':'Até 10 arquivos, somando no máximo 10 MB.';sender.textContent=settings?'From: '+(settings.corporateFromEmail||settings.fromEmail)+(settings.corporateFromEmail?' · Corporate portal email':''):'';}).catch(()=>{sender.textContent='Check your email settings before sending.';});
    selectedAttachments=[]; renderAttachments(); $('attachments').value=''; state.replyToId = reply?.legacyClientEmail?null:reply?.id||null; $('dialog-title').textContent = reply ? 'Responder e-mail' : 'Novo e-mail'; $('client-field').style.display = reply&&!reply.legacyClientEmail ? 'none' : 'grid';$('client').value=reply?.legacyClientEmail?String(reply.clientId||''):'';$('to').readOnly=!!state.replyToId; $('to').value = reply ? (reply.direction === 'received' ? reply.fromEmail : reply.toEmail) : ''; $('subject').value = reply ? `Re: ${String(reply.subject || '').replace(/^(re:\s*)+/i,'')}` : ''; $('message').value = ''; $('modal').classList.add('open'); setTimeout(() => (reply ? $('message') : $('to')).focus(), 50);
  }
  async function init() {
    try {
      const me = await api('auth.me'); const allowed=adminMode?['admin','both'].includes(me?.accountType):['agent','both'].includes(me?.accountType); if (!me || !allowed) { location.href=adminMode?'/admin/login':'/agentes/login'; return; }
      if(adminMode){document.title='E-mail | Administração';const side=document.querySelector('aside.side');if(side)side.innerHTML='<div class="brand">Affinity Financial<small>Administração</small></div><nav class="nav"><a href="/admin/dashboard">Início</a><a href="/admin/usuarios">Usuários</a><a href="/candidaturas.html?portal=admin">Candidaturas</a><a class="active" href="/admin/email">E-mail <span id="side-unread" class="badge" hidden></span></a><a href="/admin/smtp-config">Configurar e-mail</a><a href="/">Site principal</a></nav>';const mobile=document.querySelector('.mobile-head a');if(mobile){mobile.href='/admin/dashboard';mobile.textContent='← Administração'}const folderLink=document.querySelector('.folder-picker a');if(folderLink){folderLink.href='/admin/smtp-config';folderLink.textContent='⚙';folderLink.title='Configurações de e-mail';folderLink.setAttribute('aria-label','Configurações de e-mail')}}
      $('account-label').textContent = `${me.name || (adminMode?'Administrador':'Agente')} · ${me.email}`;
      state.clients = await api('agent.mailboxClients'); $('client').innerHTML = '<option value="">Sem vínculo com cliente</option>' + state.clients.map(client => `<option value="${client.id}">${escape(client.name)} — ${escape(client.email)}</option>`).join('');
      await loadFolders();
      await load();
      const linkParams=new URLSearchParams(location.search),clientEmailId=Number(linkParams.get('clientEmailId')),messageId=Number(linkParams.get('messageId'));
      if(clientEmailId>0||messageId>0){const linked=await api('agent.mailboxMessage',clientEmailId>0?{clientEmailId}:{id:messageId});if(linked)await openMessage(Number(linked.id),linked);}
      if(new URLSearchParams(location.search).get('compose')==='1'){let draft;try{draft=JSON.parse(sessionStorage.getItem('affinity-email-draft')||'null')}catch{}sessionStorage.removeItem('affinity-email-draft');compose();if(draft){const client=state.clients.find(c=>String(c.email||'').toLowerCase()===String(draft.to||'').toLowerCase());$('client').value=client?String(client.id):'';$('to').value=draft.to||client?.email||'';$('subject').value=draft.subject||'';$('message').value=draft.body||'';}}
      setInterval(() => {void load(false);void loadFolders().catch(()=>{});}, 60000);
    } catch (error) { notify(error.message, 'error'); }
  }
  document.querySelectorAll('[data-folder]').forEach(button => button.onclick = () => setFolder(button.dataset.folder));
  $('folder-select').onchange=()=>{const value=$('folder-select').value;if(value.startsWith('custom:'))setFolder('custom',Number(value.split(':')[1]));else setFolder(value)};
  let searchTimer; $('search').oninput = () => { clearTimeout(searchTimer); searchTimer=setTimeout(load,350); };
  $('sync').onclick = async () => { const button=$('sync'); button.disabled=true; button.textContent='…'; try { const result=await api('agent.syncInbox',{},true); notify(`${result.imported || 0} mensagem(ns) verificada(s).`); await Promise.all([load(),loadFolders()]); } catch(error){notify(error.message,'error')} finally{button.disabled=false;button.textContent='↻'} };
  $('compose').onclick = () => compose(); $('cancel').onclick = () => $('modal').classList.remove('open'); $('client').onchange = () => { const client=state.clients.find(item=>item.id===Number($('client').value)); $('to').value=client?.email||''; };
  $('to').oninput=()=>{const client=state.clients.find(item=>item.id===Number($('client').value));if(client&&String(client.email||'').toLowerCase()!==$('to').value.trim().toLowerCase())$('client').value='';};
  $('form').onsubmit = async event => { event.preventDefault(); const send=$('send'); send.disabled=true; send.textContent='Enviando…'; try { const attachments=await Promise.all(selectedAttachments.map(file=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({filename:file.name,content:String(reader.result).split(',')[1]});reader.onerror=()=>reject(Error('Não foi possível ler '+file.name));reader.readAsDataURL(file);}))); await api('agent.sendMailboxEmail',{attachments,replyToId:state.replyToId||undefined,clientId:state.replyToId?undefined:Number($('client').value)||undefined,to:$('to').value.trim(),subject:$('subject').value,body:$('message').value},true); $('modal').classList.remove('open'); notify('E-mail enviado e registrado no portal.'); state.folder='sent';state.selected=null;state.openingId=null;selectionVersion++; document.querySelectorAll('[data-folder]').forEach(item=>item.classList.toggle('primary',item.dataset.folder==='sent')); await load(); } catch(error){notify(error.message,'error')} finally{send.disabled=false;send.textContent='Enviar'} };
  init();
})();
