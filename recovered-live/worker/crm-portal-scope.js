// A dual-role user's agent portal stays owner-scoped. Global CRM access requires
// an authorized administrative account in the same-origin administrative view.
export function crmAccountScope(accountType,request,delegation){
 if(delegation||accountType==='agent')return 'agent';
 try{const current=new URL(request.url),ref=new URL(request.headers.get('referer')||request.url);if(ref.origin===current.origin&&ref.pathname.startsWith('/admin/')&&['admin','both'].includes(accountType))return accountType;}catch{}
 return 'agent';
}
