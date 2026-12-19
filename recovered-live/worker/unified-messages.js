// Preferencias da tela unificada de mensagens (abas Equipe x WhatsApp):
// modo mudo por agente e conversas arquivadas separadas das ativas.
// Tudo por agente (owner = e-mail do agente); nenhuma mensagem e apagada
// ao arquivar, e conversa arquivada volta as ativas quando chega mensagem
// nova (a UI compara o carimbo guardado com a ultima mensagem).
const ready = new WeakSet();
export async function unifiedMessagesSchema(env) {
  if (ready.has(env.DB)) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS portalMessagePreferences(owner TEXT PRIMARY KEY,muted INTEGER NOT NULL DEFAULT 0,updatedAt TEXT DEFAULT CURRENT_TIMESTAMP)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS portalConversationArchives(owner TEXT NOT NULL,channel TEXT NOT NULL,conversationKey TEXT NOT NULL,archivedStamp INTEGER NOT NULL DEFAULT 0,archivedAt TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(owner,channel,conversationKey))')
  ]);
  ready.add(env.DB);
}
const json = (value, status = 200) => Response.json(value, { status, headers: { 'cache-control': 'no-store' } });
export async function messagePreferences(env, owner) {
  await unifiedMessagesSchema(env);
  const pref = await env.DB.prepare('SELECT muted FROM portalMessagePreferences WHERE owner=?').bind(owner).first();
  const archives = (await env.DB.prepare('SELECT channel,conversationKey,archivedStamp FROM portalConversationArchives WHERE owner=?').bind(owner).all()).results || [];
  return { muted: Boolean(pref?.muted), archives: archives.map(row => ({ channel: row.channel, key: row.conversationKey, stamp: Number(row.archivedStamp) || 0 })) };
}
export async function setMessageMuted(env, owner, muted) {
  await unifiedMessagesSchema(env);
  await env.DB.prepare('INSERT INTO portalMessagePreferences(owner,muted) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET muted=excluded.muted,updatedAt=CURRENT_TIMESTAMP').bind(owner, muted ? 1 : 0).run();
  return { muted: Boolean(muted) };
}
export async function setConversationArchived(env, owner, { channel, key, archived, stamp } = {}) {
  if (!['team', 'whatsapp'].includes(channel)) throw Object.assign(Error('Canal inválido.'), { status: 400 });
  const conversationKey = String(key || '').trim().toLowerCase();
  if (!conversationKey || conversationKey.length > 200) throw Object.assign(Error('Conversa inválida.'), { status: 400 });
  await unifiedMessagesSchema(env);
  if (archived) {
    await env.DB.prepare('INSERT INTO portalConversationArchives(owner,channel,conversationKey,archivedStamp) VALUES(?,?,?,?) ON CONFLICT(owner,channel,conversationKey) DO UPDATE SET archivedStamp=excluded.archivedStamp,archivedAt=CURRENT_TIMESTAMP')
      .bind(owner, channel, conversationKey, Math.max(0, Math.floor(Number(stamp) || 0))).run();
  } else {
    await env.DB.prepare('DELETE FROM portalConversationArchives WHERE owner=? AND channel=? AND conversationKey=?').bind(owner, channel, conversationKey).run();
  }
  return { channel, key: conversationKey, archived: Boolean(archived) };
}
// Rota do agente: GET le mudo+arquivadas; POST alterna mudo ou arquiva/
// desarquiva uma conversa. Somente o proprio agente (owner da sessao).
export async function unifiedMessagesRoute(request, env, auth) {
  const url = new URL(request.url);
  if (url.pathname !== '/api/agent/message-preferences') return null;
  const email = await auth.email(request, env);
  if (!email) return json({ error: 'Entre novamente no portal.' }, 401);
  const { account } = await auth.access(email, env);
  if (!account || !Number(account.isActive) || account.status !== 'approved' || !['agent', 'both'].includes(account.accountType)) return json({ error: 'Acesso restrito ao agente.' }, 403);
  const owner = email.toLowerCase();
  if (request.method === 'GET') return json(await messagePreferences(env, owner));
  if (request.method !== 'POST') return json({ error: 'Ação inválida.' }, 405);
  if (request.headers.get('origin') !== url.origin || !request.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'Solicitação inválida.' }, 403);
  let input;
  try { input = JSON.parse(await request.text() || '{}'); } catch { return json({ error: 'Solicitação inválida.' }, 400); }
  try {
    if (input.action === 'mute') return json(await setMessageMuted(env, owner, input.muted === true));
    if (input.action === 'archive') return json(await setConversationArchived(env, owner, input));
    return json({ error: 'Ação inválida.' }, 400);
  } catch (error) {
    return json({ error: error.message }, error.status || 400);
  }
}
