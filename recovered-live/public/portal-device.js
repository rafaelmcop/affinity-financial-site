(()=>{
 if(window.affinityDevice)return;
 const root=document.documentElement,query=value=>window.matchMedia?.(value)?.matches===true;
 let current;
 function identify(){
  const ua=navigator.userAgent||'',platform=navigator.userAgentData?.platform||navigator.platform||'',touch=Number(navigator.maxTouchPoints||0)>0||query('(any-pointer:coarse)'),fine=query('(any-pointer:fine)');
  const ipad=/iPad/i.test(ua)||(/Mac/i.test(platform)&&Number(navigator.maxTouchPoints||0)>1);
  const android=/Android/i.test(ua+' '+platform),ios=ipad||/iPhone|iPod/i.test(ua);
  let type='desktop';
  if(ipad||/Tablet|PlayBook|Silk/i.test(ua)||android&&!/Mobile/i.test(ua)&&!navigator.userAgentData?.mobile)type='tablet';
  else if(/iPhone|iPod|Windows Phone/i.test(ua)||navigator.userAgentData?.mobile===true||android)type='phone';
  else if(!/Windows|Mac|Linux|CrOS/i.test(ua+' '+platform)&&touch)type=Math.min(screen.width||innerWidth,screen.height||innerHeight)<600?'phone':'tablet';
  const os=ios?'iOS':android?'Android':/CrOS/i.test(ua)?'ChromeOS':/Win/i.test(platform+' '+ua)?'Windows':/Mac/i.test(platform)?'macOS':/Linux/i.test(platform+' '+ua)?'Linux':'unknown';
  const orientation=screen.orientation?.type?.startsWith('landscape')?'landscape':screen.orientation?.type?.startsWith('portrait')?'portrait':(screen.width||innerWidth)>(screen.height||innerHeight)?'landscape':'portrait';
  const next=Object.freeze({type,os,touch,input:touch?(fine?'hybrid':'touch'):'mouse',layout:innerWidth<900?'compact':'wide',orientation});
  if(current&&Object.keys(next).every(key=>next[key]===current[key]))return;
  current=next;root.dataset.deviceType=next.type;root.dataset.deviceInput=next.input;root.dataset.deviceLayout=next.layout;root.dataset.deviceOrientation=next.orientation;
  window.dispatchEvent(new CustomEvent('affinity-device-change',{detail:next}));
 }
 Object.defineProperty(window,'affinityDevice',{get:()=>current});identify();
 let frame;const update=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(identify);};
 window.addEventListener('resize',update,{passive:true});screen.orientation?.addEventListener?.('change',update);
 for(const pattern of ['(any-pointer:coarse)','(any-pointer:fine)'])window.matchMedia?.(pattern)?.addEventListener?.('change',update);
})();
