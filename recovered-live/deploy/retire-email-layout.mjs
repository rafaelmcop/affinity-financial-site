// Retire only the obsolete email HTML rewriter; the main worker retains authentication.
import {readFile,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {pathToFileURL} from 'node:url';
export function retirementPlan(routes){
 const patterns=['www.affinityfc.org/agentes/email*','affinityfc.org/agentes/email*'];
 for(const host of ['www.affinityfc.org','affinityfc.org'])if(!routes.some(r=>r.pattern===host+'/*'&&r.script==='affinity-financial-staging'))throw Error('Main authenticated portal route missing');
 const selected=routes.filter(r=>patterns.includes(r.pattern));
 if(selected.some(r=>r.script!=='affinity-agent-email-layout'))throw Error('Unexpected email route owner; refusing changes');
 return selected;
}
export async function retire(api,{apply=false,backup}={}){
 const routes=await api('GET','workers/routes'),plan=retirementPlan(routes);
 if(apply&&plan.length){if(!backup)throw Error('Backup required');await backup(plan);for(const route of plan)await api('DELETE','workers/routes/'+route.id);const after=await api('GET','workers/routes');if(retirementPlan(after).length)throw Error('Obsolete routes remain');}
 return plan.map(({pattern,script})=>({pattern,script}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const config=await readFile(homedir()+'/Library/Preferences/.wrangler/config/default.toml','utf8');
 const token=config.match(/oauth_token\s*=\s*"([^"]+)"/)?.[1];if(!token)throw Error('Wrangler authentication required');
 const api=async(method,path)=>{const response=await fetch('https://api.cloudflare.com/client/v4/zones/571fbc6e04919396d68b456b38ebead6/'+path,{method,headers:{Authorization:'Bearer '+token}});const result=await response.json();if(!response.ok||!result.success)throw Error('Cloudflare route operation failed: '+response.status);return result.result;};
 const apply=process.argv.includes('--apply');
 console.log(JSON.stringify({applied:apply,routes:await retire(api,{apply,backup:async routes=>writeFile('/tmp/affinity-email-layout-routes-backup.json',JSON.stringify(routes,null,2),{mode:0o600})})}));
}
