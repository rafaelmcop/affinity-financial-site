chrome.runtime.onInstalled.addListener(async details=>{
 const state=await chrome.storage.local.get('affinityDataConsentVersion');
 if(details.reason==='install'||details.reason==='update'&&state.affinityDataConsentVersion!==2)await chrome.tabs.create({url:chrome.runtime.getURL('consent.html')});
});
async function requireStoreConsent(){
 const state=await chrome.storage.local.get(['affinityDataConsent','affinityDataConsentVersion']);
 if(state.affinityDataConsent!==true||state.affinityDataConsentVersion!==2)throw Error('Abra o ícone do Affinity Integracao e aceite o acesso único aos portais conectados para sincronizar.');
}
async function requireNationalLifeConsent(){
 await requireStoreConsent();
 if(!await chrome.permissions.contains({origins:['https://www.nationallife.com/*']}))throw Error('O Chrome ainda não liberou um dos portais de origem para esta extensão. Confira a atualização e as permissões do conector em chrome://extensions.');
}
