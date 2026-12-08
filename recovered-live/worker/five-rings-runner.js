export async function fiveRingsRunnerRoute(request,env,authorize){
 const url=new URL(request.url);
 const runner=url.pathname==='/agent-five-rings-runner.html'||url.pathname==='/agent-five-rings-sync.html'&&url.searchParams.get('background')==='1';
 if(!runner)return null;
 const headers={'cache-control':'private, no-store','x-robots-tag':'noindex, nofollow','x-frame-options':'DENY','content-type':'text/html; charset=utf-8'};
 if(request.method!=='GET')return new Response(null,{status:405,headers});
 const access=await authorize();
 if(access==='login')return Response.redirect(new URL('/agentes/login',url),302);
 if(access!==true)return new Response('Sincronização não liberada para esta conta.',{status:403,headers});
 const asset=await env.ASSETS.fetch(new Request(new URL('/agent-five-rings-runner.html',url)));
 return new Response(asset.body,{status:asset.status,headers});
}
