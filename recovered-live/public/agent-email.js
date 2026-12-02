(() => {
  const adminMode = location.pathname.startsWith('/admin/');
  const state = { folder: 'inbox', folderId: null, items: [], selected: null, clients: [], folders: [], replyToId: null, lastUnread: null, audioReady: false };
  const $ = id => document.getElementById(id);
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
  function date(value) { const parsed = new Date(value); return Number.isNaN(parsed.getTime()) ? String(value || '') : parsed.toLocaleString('pt-BR'); }
  const topicLabels = {returned_payment:'Pagamento retornado',exams:'Exame solicitado',extra_information:'Informações adicionais',documents:'Documento ou assinatura',underwriting:'Análise e status',general:'Geral'};
  function topic(email) { const value=email.topic || 'general'; return value === 'general' ? '' : `<span class="topic ${escape(value)}">${escape(topicLabels[value] || 'Geral')}</span>`; }
  function folderOptions(selectedId = null) { return '<option value="">Entrada / Enviados</option>' + state.folders.map(folder => `<option value="${folder.id}" ${Number(selectedId)===folder.id?'selected':''}>${escape(folder.name)}</option>`).join(''); }
  function setFolder(folder, folderId = null) {
    state.folder=folder; state.folderId=folderId; state.selected=null;
    document.querySelectorAll('[data-folder]').forEach(item=>item.classList.toggle('primary',item.dataset.folder===folder && folder!=='custom'));
    $('folder-select').value=folder==='custom'?`custom:${folderId}`:folder;
    $('detail').innerHTML='<div class="empty">Selecione uma mensagem para ler.</div>'; load();
  }
  async function loadFolders() {
    const data=await api('agent.mailboxFolders'); state.folders=data.folders || [];
    $('folder-select').innerHTML=`<option value="inbox">Entrada</option><option value="sent">Enviados</option>${state.folders.map(folder=>`<option value="custom:${folder.id}">${escape(folder.name)}${folder.total?` (${folder.total})`:''}</option>`).join('')}<option value="trash">Lixeira${data.trash?` (${data.trash})`:''}</option>`;
    $('folder-select').value=state.folder==='custom'?`custom:${state.folderId}`:state.folder;
  }
  function status(email) {
    if (!email.paymentStatus) return '';
    if (email.actionStatus === 'sent') return '<span class="pill sent">Aviso enviado automaticamente</span>';
    if (email.actionStatus === 'needs_review') return '<span class="pill pending">Ação manual necessária</span>';
    if (email.actionStatus === 'failed') return '<span class="pill failed">Falha no envio</span>';
    return '<span class="pill pending">Processando pagamento retornado</span>';
  }
  function renderList() {
    const list = $('list');
    if (!state.items.length) { list.innerHTML = '<div class="empty">Nenhuma mensagem encontrada nesta pasta.</div>'; return; }
    list.innerHTML = state.items.map(item => `<button class="email-row ${item.readAt || item.direction === 'sent' ? '' : 'unread'} ${!state.selected?.legacyClientEmail && state.selected?.id === item.id ? 'active' : ''}" data-id="${item.id}"><div class="who">${item.direction === 'received' ? escape(item.fromEmail) : `Para: ${escape(item.toEmail)}`}</div><div class="subject">${escape(item.subject)}</div><div class="preview">${escape(item.clientName || item.body)}</div>${topic(item)} <time>${escape(date(item.sentAt))}</time></button>`).join('');
    list.querySelectorAll('[data-id]').forEach(button => button.onclick = () => openMessage(Number(button.dataset.id)));
  }
  async function openMessage(id, linked = null) {
    const summary = state.items.find(item => item.id === id);
    if (!summary && !linked) return;
    try { state.selected = linked || await api('agent.mailboxMessage', {id}); } catch (error) { notify(error.message,'error'); return; }
    if (!state.selected) return;
    if (state.selected.direction === 'received' && !state.selected.readAt) { await api(state.selected.legacyClientEmail?'agent.markClientEmailRead':'agent.markMailboxRead', {id:state.selected.id}, true); state.selected.readAt = new Date().toISOString(); load(false); }
    const item = state.selected;
    const {attachmentLinks}=await import('/email-attachment-links.js?v=3');
    const visualBody=item.htmlBody?'<iframe class="email-frame" id="email-frame" sandbox="allow-popups allow-popups-to-escape-sandbox"></iframe>':`<div class="body">${escape(item.body)}</div>`;
    const deleted=Boolean(item.deletedAt),legacy=!!item.legacyClientEmail;
    const providerEmail=/national\s*life|nationallife|nlgroup|five\s*rings|fiverings|core\s*bridge|corebridge|aig\.com/i.test(`${item.fromEmail||''} ${item.subject||''}`);
    $('detail').innerHTML = `<button class="back" id="back">← Voltar</button><div class="eyebrow">${item.direction === 'received' ? 'Recebido' : 'Enviado'}</div><h2>${escape(item.subject)}</h2><div class="meta"><span class="pill">De: ${escape(item.fromEmail)}</span><span class="pill">Para: ${escape(item.toEmail)}</span>${item.clientName ? `<span class="pill">Cliente: ${escape(item.clientName)}</span>` : ''}${item.policyNumber ? `<span class="pill">Apólice: ${escape(item.policyNumber)}</span>` : ''}${item.folderName?`<span class="pill">Pasta: ${escape(item.folderName)}</span>`:''}${topic(item)}${status(item)}</div>${item.actionDetail ? `<p class="muted"><strong>Ação do sistema:</strong> ${escape(item.actionDetail)}</p>` : ''}<p class="muted">${escape(date(item.sentAt))}</p>${visualBody}${attachmentLinks(item)}<div class="actions"><button class="primary" id="reply">Responder</button>${!legacy&&!deleted&&item.direction==='received'&&providerEmail?'<button class="primary" id="complete-message">✓ Pronto</button>':''}${legacy?'':deleted?'<button id="restore">Restaurar</button>':`<select id="move-folder">${folderOptions(item.folderId)}</select><button id="move">Mover</button><button class="danger" id="delete-message">Excluir</button>`}</div>`;
    if (item.htmlBody) { const frame=$('email-frame'); const doc=document.createElement('template');doc.innerHTML=item.htmlBody;
      doc.content.querySelectorAll('script,meta,base,link,iframe,object,embed,form,input,button,textarea,select,svg,math').forEach(el=>el.remove());
      doc.content.querySelectorAll('*').forEach(el=>{for(const attr of [...el.attributes])if(/^on/i.test(attr.name)||['srcdoc','formaction','action'].includes(attr.name))el.removeAttribute(attr.name);});
      doc.content.querySelectorAll('a').forEach(el=>{const href=el.getAttribute('href')||'';if(!/^(https?:|mailto:|tel:|#)/i.test(href))el.removeAttribute('href');el.setAttribute('target','_blank');el.setAttribute('rel','noopener noreferrer');});
      frame.srcdoc=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; form-action 'none'; base-uri 'none'"><meta name="viewport" content="width=device-width"><style>body{font-family:Arial,sans-serif;color:#111;background:#fff;padding:14px;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}</style>${doc.innerHTML}`;
      const notice=document.createElement('p');notice.className='muted';notice.textContent='Imagens externas bloqueadas para proteger sua privacidade.';frame.before(notice); }
    $('reply').onclick = () => compose(item);
    if ($('complete-message')) $('complete-message').onclick=async()=>{const button=$('complete-message');button.disabled=true;button.textContent='Arquivando…';try{const result=await api('agent.completeMailboxEmail',{id:item.id},true);notify(`Concluído e movido para ${result.folderName}.`);state.selected=null;$('detail').innerHTML='<div class="empty">Selecione uma mensagem para ler.</div>';await Promise.all([load(),loadFolders()]);}catch(error){notify(error.message,'error');button.disabled=false;button.textContent='✓ Pronto'}};
    if (legacy) {} else if (deleted) $('restore').onclick=async()=>{try{await api('agent.restoreMailboxEmail',{id:item.id},true);notify('Mensagem restaurada.');state.selected=null;await Promise.all([load(),loadFolders()]);}catch(error){notify(error.message,'error')}};
    else {
      $('move').onclick=async()=>{try{const value=$('move-folder').value;await api('agent.moveMailboxEmail',{id:item.id,folderId:value?Number(value):null},true);notify(value?'Mensagem armazenada na pasta.':'Mensagem devolvida à pasta principal.');state.selected=null;await Promise.all([load(),loadFolders()]);}catch(error){notify(error.message,'error')}};
      $('delete-message').onclick=async()=>{if(!confirm('Mover esta mensagem para a Lixeira?'))return;try{await api('agent.deleteMailboxEmail',{id:item.id},true);notify('Mensagem movida para a Lixeira.');state.selected=null;$('detail').innerHTML='<div class="empty">Selecione uma mensagem para ler.</div>';await Promise.all([load(),loadFolders()]);}catch(error){notify(error.message,'error')}};
    }
    const back = $('back'); if (back) back.onclick = () => { $('detail').classList.remove('mobile-open'); $('list').classList.remove('mobile-hidden'); };
    $('detail').classList.add('mobile-open'); $('list').classList.add('mobile-hidden'); renderList();
  }
  async function load(showLoading = true) {
    if (showLoading) $('list').innerHTML = '<div class="empty">Carregando mensagens…</div>';
    try {
      const data = await api('agent.mailbox', {folder: state.folder, folderId: state.folderId, search: $('search').value});
      state.items = data.items || []; renderList();
      if (!state.selected && state.items.length && !new URLSearchParams(location.search).has('messageId') && !new URLSearchParams(location.search).has('clientEmailId')) await openMessage(state.items[0].id);
      const unread=Number(data.unread||0);if(state.lastUnread!==null&&unread>state.lastUnread)playNewEmailSound();state.lastUnread=unread;
      for (const id of ['unread','side-unread','unified-email-badge']) { const badge=$(id); if (!badge) continue; const value=Number(data.unread||0); badge.textContent=value>99?'99+':String(value); badge.hidden=!value; }
      for (const key of ['returned_payment','exams','extra_information','documents','underwriting']) { const badge=$(`count-${key}`); if (!badge) continue; const value=data.topicCounts?.[key]?.total || 0; badge.textContent=value; badge.hidden=!value; }
      $('last-update').textContent = `Atualizado às ${new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})} · atualização automática a cada 5 minutos`;
    } catch (error) { $('list').innerHTML = `<div class="empty">${escape(error.message)}</div>`; }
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
      if(adminMode){document.title='E-mail | Administração';const side=document.querySelector('aside.side');if(side)side.innerHTML='<div class="brand">Affinity Financial<small>Administração</small></div><nav class="nav"><a href="/admin/dashboard">Início</a><a href="/admin/usuarios">Usuários</a><a href="/candidaturas.html?portal=admin">Candidaturas</a><a class="active" href="/admin/email">E-mail <span id="side-unread" class="badge" hidden></span></a><a href="/admin/smtp-config">Configurar e-mail</a><a href="/">Site principal</a></nav>';const mobile=document.querySelector('.mobile-head a');if(mobile){mobile.href='/admin/dashboard';mobile.textContent='← Administração'}const folderLink=document.querySelector('.folder-picker a');if(folderLink){folderLink.href='/admin/smtp-config';folderLink.textContent='Configurar esta conta de e-mail'}}
      $('account-label').textContent = `${me.name || (adminMode?'Administrador':'Agente')} · ${me.email}`;
      state.clients = await api('agent.mailboxClients'); $('client').innerHTML = '<option value="">Sem vínculo com cliente</option>' + state.clients.map(client => `<option value="${client.id}">${escape(client.name)} — ${escape(client.email)}</option>`).join('');
      await loadFolders();
      await load();
      const linkParams=new URLSearchParams(location.search),clientEmailId=Number(linkParams.get('clientEmailId')),messageId=Number(linkParams.get('messageId'));
      if(clientEmailId>0||messageId>0){const linked=await api('agent.mailboxMessage',clientEmailId>0?{clientEmailId}:{id:messageId});if(linked)await openMessage(Number(linked.id),linked);}
      if(new URLSearchParams(location.search).get('compose')==='1'){let draft;try{draft=JSON.parse(sessionStorage.getItem('affinity-email-draft')||'null')}catch{}sessionStorage.removeItem('affinity-email-draft');compose();if(draft){const client=state.clients.find(c=>String(c.email||'').toLowerCase()===String(draft.to||'').toLowerCase());$('client').value=client?String(client.id):'';$('to').value=draft.to||client?.email||'';$('subject').value=draft.subject||'';$('message').value=draft.body||'';}}
      setInterval(() => load(false), 300000);
    } catch (error) { notify(error.message, 'error'); }
  }
  document.querySelectorAll('[data-folder]').forEach(button => button.onclick = () => setFolder(button.dataset.folder));
  $('folder-select').onchange=()=>{const value=$('folder-select').value;if(value.startsWith('custom:'))setFolder('custom',Number(value.split(':')[1]));else setFolder(value)};
  let searchTimer; $('search').oninput = () => { clearTimeout(searchTimer); searchTimer=setTimeout(load,350); };
  $('sync').onclick = async () => { const button=$('sync'); button.disabled=true; button.textContent='Verificando…'; try { const result=await api('agent.syncInbox',{},true); notify(`${result.imported || 0} mensagem(ns) verificada(s).`); await load(); } catch(error){notify(error.message,'error')} finally{button.disabled=false;button.textContent='↻ Verificar e-mails agora'} };
  $('compose').onclick = () => compose(); $('cancel').onclick = () => $('modal').classList.remove('open'); $('client').onchange = () => { const client=state.clients.find(item=>item.id===Number($('client').value)); $('to').value=client?.email||''; };
  $('to').oninput=()=>{const client=state.clients.find(item=>item.id===Number($('client').value));if(client&&String(client.email||'').toLowerCase()!==$('to').value.trim().toLowerCase())$('client').value='';};
  $('form').onsubmit = async event => { event.preventDefault(); const send=$('send'); send.disabled=true; send.textContent='Enviando…'; try { const attachments=await Promise.all(selectedAttachments.map(file=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({filename:file.name,content:String(reader.result).split(',')[1]});reader.onerror=()=>reject(Error('Não foi possível ler '+file.name));reader.readAsDataURL(file);}))); await api('agent.sendMailboxEmail',{attachments,replyToId:state.replyToId||undefined,clientId:state.replyToId?undefined:Number($('client').value)||undefined,to:$('to').value.trim(),subject:$('subject').value,body:$('message').value},true); $('modal').classList.remove('open'); notify('E-mail enviado e registrado no portal.'); state.folder='sent'; document.querySelectorAll('[data-folder]').forEach(item=>item.classList.toggle('primary',item.dataset.folder==='sent')); await load(); } catch(error){notify(error.message,'error')} finally{send.disabled=false;send.textContent='Enviar'} };
  init();
})();
