const normalizeName=value=>String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export async function saveNationalLifeIdentity(env,staff,input){
 const name=String(input.name||'').trim(),number=String(input.number||'').trim().toUpperCase();
 const expected=normalizeName(staff.name);
 if(expected.split(' ').length<2||normalizeName(name).split(' ').length<2||!/^[A-Z0-9-]{3,25}$/.test(number))throw Error('O nome completo da conta National Life não corresponde ao agente do portal. Entre na conta correta.');
 await env.DB.prepare('CREATE TABLE IF NOT EXISTS agentRegistrationNumbers(owner TEXT PRIMARY KEY,number TEXT,pending INTEGER NOT NULL DEFAULT 1,nextPromptAt INTEGER NOT NULL DEFAULT 0,updatedAt TEXT DEFAULT CURRENT_TIMESTAMP)').run();
 const existing=await env.DB.prepare('SELECT number,pending FROM agentRegistrationNumbers WHERE owner=?').bind(staff.owner).first();
 const known=existing&&!existing.pending&&String(existing.number).trim().toUpperCase()===number;
 const expectedParts=expected.split(' '),actualParts=normalizeName(name).split(' ');let position=0;for(const token of actualParts)if(token===expectedParts[position])position++;
 const expandedName=actualParts[0]===expectedParts[0]&&actualParts.at(-1)===expectedParts.at(-1)&&position===expectedParts.length;
 if(normalizeName(name)!==expected&&!(known&&expandedName))throw Error('O nome completo da conta National Life não corresponde ao agente do portal. Entre na conta correta.');
 if(existing&&!existing.pending&&String(existing.number).trim().toUpperCase()!==number)throw Error('O número da conta National Life é diferente do número cadastrado para este agente.');
 await env.DB.prepare('INSERT INTO agentRegistrationNumbers(owner,number,pending,nextPromptAt) VALUES(?,?,0,0) ON CONFLICT(owner) DO UPDATE SET number=excluded.number,pending=0,nextPromptAt=0,updatedAt=CURRENT_TIMESTAMP WHERE agentRegistrationNumbers.pending=1').bind(staff.owner,number).run();
 const saved=await env.DB.prepare('SELECT number,pending FROM agentRegistrationNumbers WHERE owner=?').bind(staff.owner).first();
 if(saved?.pending||String(saved?.number).toUpperCase()!==number)throw Error('O número National Life não pôde ser confirmado.');
 return {verified:true,writingNumber:number};
}
