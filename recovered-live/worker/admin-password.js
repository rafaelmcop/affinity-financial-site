// O acesso inicial aceita apenas bcrypt. Nunca consulte uma senha em texto puro.
export async function verifyEnvironmentAdminPassword(env, email, password, compare) {
 const hash = String(env.ADMIN_PASSWORD_HASH || '');
 const configuredEmail = String(env.ADMIN_EMAIL || '').trim().toLowerCase();
 if (!configuredEmail || String(email).trim().toLowerCase() !== configuredEmail) return false;
 // Limite de custo evita configuração inválida ou uma verificação excessivamente cara.
 if (!/^\$2[aby]\$(?:10|11|12|13|14|15|16)\$[./A-Za-z0-9]{53}$/.test(hash)) return false;
 try { return await compare(String(password), hash) === true; } catch { return false; }
}
