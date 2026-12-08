(()=>{
 if(window.affinityMobileLayout)return;window.affinityMobileLayout=true;
 const media=matchMedia('(max-width:899px)');
 const viewport=window.visualViewport;
 function viewportSize(){if(!media.matches)return;const height=Math.round(viewport?.height||innerHeight),top=Math.round(viewport?.offsetTop||0);document.documentElement.style.setProperty('--portal-mobile-visual-height',height+'px');document.documentElement.style.setProperty('--portal-mobile-visual-top',top+'px');document.documentElement.classList.toggle('portal-keyboard-open',height<innerHeight*.75);}
 viewportSize();viewport?.addEventListener('resize',viewportSize,{passive:true});viewport?.addEventListener('scroll',viewportSize,{passive:true});window.addEventListener('resize',viewportSize,{passive:true});
 window.addEventListener('pagehide',()=>{viewport?.removeEventListener('resize',viewportSize);viewport?.removeEventListener('scroll',viewportSize);window.removeEventListener('resize',viewportSize);},{once:true});

 function wrapTables(root){if(!media.matches)return;const tables=root.matches?.('table')?[root]:root.querySelectorAll?.('table')||[];for(const table of tables){if(!table.closest('main,.main')||table.closest('.portal-table-scroll,#root,#__next,[data-reactroot]')||table.getAttribute('role')==='presentation')continue;const parent=table.parentElement;if(!parent||['auto','scroll'].includes(getComputedStyle(parent).overflowX))continue;const region=document.createElement('div');region.className='portal-table-scroll';region.tabIndex=0;region.setAttribute('role','region');region.setAttribute('aria-label','Tabela — deslize para ver todas as colunas');table.before(region);region.append(table);}}
 wrapTables(document);media.addEventListener('change',()=>wrapTables(document));
 const observer=new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1)wrapTables(node);});
 observer.observe(document.body,{childList:true,subtree:true});window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
})();
