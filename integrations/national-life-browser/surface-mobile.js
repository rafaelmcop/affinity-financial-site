// Safari on iOS/iPadOS has tabs but no windows.create API.
// Desktop Safari keeps the existing minimized-window implementation.
function createNationalLifeMobileSurface(options={}) {
 const mobile=typeof navigator!=='undefined'&&(/iPhone|iPad|iPod/i.test(navigator.userAgent)||(/Mac/i.test(navigator.platform)&&navigator.maxTouchPoints>1));
 if(!mobile)return createNationalLifeSurface(options);
 const {interactive=false,status=()=>{},pause=ms=>new Promise(resolve=>setTimeout(resolve,ms)),loginAttempts=500,isSignedIn=async()=>false}=options;
 const owned=new Set(),targets=new Map();let closed=false,loginTried=false,loginTab=null;
 const allowed=value=>{try{const u=new URL(value);return u.origin==='https://www.nationallife.com'&&u.pathname.startsWith('/agent/')&&!/\/(?:login|signin|sign-in|auth|sso|challenge|verify|captcha)(?:\/|$)/i.test(u.pathname);}catch{return false;}};
 async function remove(id){if(!owned.has(id))return;owned.delete(id);targets.delete(id);await chrome.tabs.remove(id).catch(()=>{});}
 async function open(url){
  if(closed||!allowed(url))throw Error('Destino de leitura National Life inválido.');
  const tab=await chrome.tabs.create({url,active:false});
  if(!Number.isInteger(tab?.id))throw Error('Não foi possível abrir a leitura no Safari.');
  owned.add(tab.id);targets.set(tab.id,url);return tab;
 }
 async function navigate(tab,url){
  if(closed||!owned.has(tab.id)||!allowed(url))throw Error('A página técnica National Life não está disponível.');
  targets.set(tab.id,url);return chrome.tabs.update(tab.id,{url,active:false});
 }
 async function login(reader){
  if(closed||!owned.has(reader.id))throw Error('Leitor National Life inválido.');
  if(!interactive)throw Error('Entre na National Life pelo botão de sincronização para renovar o login. A leitura automática não abre abas de login.');
  if(loginTried)throw Error('A National Life ainda não confirmou a sessão. Entre novamente e reinicie a sincronização.');
  loginTried=true;status('Conclua o login na aba National Life. Mantenha o Safari aberto até concluir a sincronização.');
  const tab=await chrome.tabs.create({url:'https://www.nationallife.com/agent/',active:true});
  if(!Number.isInteger(tab?.id))throw Error('Não foi possível abrir o login da National Life.');
  loginTab=tab;owned.add(tab.id);
  try{
   for(let attempt=0;attempt<loginAttempts;attempt++){
    if(closed)throw Error('Sincronização encerrada.');
    let current;try{current=await chrome.tabs.get(tab.id);}catch{throw Error('A aba de login foi fechada antes da confirmação.');}
    if(current.status==='complete'&&allowed(current.url)&&await isSignedIn(current)){
     await remove(tab.id);loginTab=null;await navigate(reader,targets.get(reader.id));
     status('Login concluído. Conferindo o titular e continuando a sincronização…');return;
    }
    await pause(600);
   }
   throw Error('O tempo de login terminou. Inicie a sincronização novamente quando estiver conectado.');
  }finally{if(loginTab){await remove(tab.id);loginTab=null;}}
 }
 async function close(){closed=true;for(const id of [...owned])await remove(id);}
 return {open,navigate,login,close,authenticated:current=>current.status==='complete'&&allowed(current.url)};
}
