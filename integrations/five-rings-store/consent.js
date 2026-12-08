(async()=>{
 const field=document.getElementById('agree'),status=document.getElementById('status'),save=document.getElementById('save');
 const current=await chrome.storage.local.get(['affinityDataConsent','affinityDataConsentVersion']);
 field.checked=current.affinityDataConsent===true&&current.affinityDataConsentVersion===2;
 save.onclick=async()=>{
  save.disabled=true;
  try{
   if(field.checked&&!await chrome.permissions.contains({origins:['https://portal.fiveringsfinancial.com/*','https://www.nationallife.com/*','https://www.affinityfc.org/*','https://portal.affinityfc.org/*']}))throw Error('Permita no Chrome o acesso do conector aos sites indicados na instalação ou atualização. Depois salve sua escolha aqui.');
   await chrome.storage.local.set({affinityDataConsent:field.checked,affinityDataConsentVersion:2});
   if(!field.checked)await chrome.storage.session?.remove(['affinity-five-rings-checkpoint','affinity-five-rings-checkpoint:regular','affinity-five-rings-checkpoint:incognito']);
   status.textContent=field.checked?'Acesso ao Five Rings e à National Life habilitado. Volte ao portal Affinity para sincronizar.':'Novas sincronizações desativadas.';
  }catch(error){status.textContent=error.message||'Não foi possível salvar sua escolha.';}
  finally{save.disabled=false;}
 };
})();
