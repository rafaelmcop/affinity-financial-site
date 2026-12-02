(()=>{
 if(window.affinityFiveRingsDirect)return;window.affinityFiveRingsDirect=true;
 const target='https://www.affinityfc.org/agentes/apps#five-rings';
 document.addEventListener('click',event=>{
  const link=event.target.closest?.('[data-five-rings-connect],a[href="/agentes/configuracoes#five-rings"]');
  if(!link)return;
  event.preventDefault();event.stopImmediatePropagation();location.assign(target);
 },true);
})();
