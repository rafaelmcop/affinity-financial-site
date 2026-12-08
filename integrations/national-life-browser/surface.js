// Only extension-owned tabs are closed. The user's portal and carrier tabs are never reused or closed.
function createNationalLifeSurface({incognito=false,interactive=false,status=()=>{},pause=ms=>new Promise(resolve=>setTimeout(resolve,ms)),loginAttempts=500,isSignedIn=async()=>true}={}) {
 const base='https://www.nationallife.com',owned=new Set(),targets=new Map();
 let readerWindow=null,loginTab=null,loginTried=false,closed=false;
 const allowed=value=>{try{const u=new URL(value);return u.origin===base&&u.pathname.startsWith('/agent/')&&!/\/(?:login|signin|sign-in|auth|sso|challenge|verify|captcha)(?:\/|$)/i.test(u.pathname);}catch{return false;}};
 async function removeOwned(id){if(!owned.has(id))return;owned.delete(id);targets.delete(id);await chrome.tabs.remove(id).catch(()=>{});}
 async function open(url){
  if(closed||!allowed(url))throw Error('Destino de leitura National Life inválido.');
  let tab;
  if(readerWindow===null){
   const window=await chrome.windows.create({url,type:'popup',state:'minimized',focused:false,incognito});
   readerWindow=window.id;tab=window.tabs?.[0]||(await chrome.tabs.query({windowId:readerWindow}))[0];
  }else tab=await chrome.tabs.create({url,active:false,windowId:readerWindow});
  if(!Number.isInteger(tab?.id))throw Error('Não foi possível abrir a leitura em segundo plano.');
  owned.add(tab.id);targets.set(tab.id,url);return tab;
 }
 async function navigate(tab,url){
  if(closed||!owned.has(tab.id)||!allowed(url))throw Error('A página técnica National Life não está disponível.');
  targets.set(tab.id,url);return chrome.tabs.update(tab.id,{url,active:false});
 }
 async function login(reader){
  if(!owned.has(reader.id))throw Error('Leitor National Life inválido.');
  if(!interactive)throw Error('Entre na National Life pelo botão de sincronização para renovar o login. A leitura automática não abre janelas de login.');
  if(loginTried)throw Error('A National Life ainda não confirmou a sessão. Entre novamente e reinicie a sincronização.');
  loginTried=true;status('Conclua o login e as verificações da National Life no pop-up. A sincronização continuará em segundo plano.');
  const window=await chrome.windows.create({url:base+'/agent/',type:'popup',focused:true,width:560,height:760,incognito});
  loginTab=window.tabs?.[0]||(await chrome.tabs.query({windowId:window.id}))[0];
  if(!Number.isInteger(loginTab?.id))throw Error('Não foi possível abrir o login da National Life.');
  owned.add(loginTab.id);
  try{
   for(let attempt=0;attempt<loginAttempts;attempt++){
    if(closed)throw Error('Sincronização encerrada.');
    let current;try{current=await chrome.tabs.get(loginTab.id);}catch{throw Error('O pop-up de login foi fechado antes da confirmação.');}
    if(current.status==='complete'&&allowed(current.url)&&await isSignedIn(current)){
     await removeOwned(loginTab.id);loginTab=null;
     await navigate(reader,targets.get(reader.id));
     status('Login concluído. Conferindo o titular e continuando em segundo plano…');return;
    }
    await pause(600);
   }
   throw Error('O tempo de login terminou. Inicie a sincronização novamente quando estiver conectado.');
  }finally{if(loginTab){await removeOwned(loginTab.id);loginTab=null;}}
 }
 async function close(){closed=true;for(const id of [...owned])await removeOwned(id);}
 return {open,navigate,login,close,authenticated:current=>current.status==='complete'&&allowed(current.url)};
}
