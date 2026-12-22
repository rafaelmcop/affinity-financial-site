import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { birthdayDismissFingerprint } from './worker/birthday-alerts.js';

// Rafael 2026-12-22: cada item da Central de notificacoes precisa de
// remover/dispensar/concluir depois de resolvido, persistente por usuario,
// e o contador/badge baixa ao remover.
// - Pagamentos atrasados: Concluir/Remover via notification-actions
//   (persistente, permissoes e confirmacao ja existentes) + refetch +
//   evento que atualiza o sino.
// - Mensagens de clientes: Excluir ja existia; agora tambem avisa o sino.
// - Revisoes de e-mail: Excluir pendencia/alerta ja existia (dialogo).
// - Aniversarios: Dispensar grava fingerprint via notice-read (por usuario)
//   e o servidor filtra o item dispensado naquele dia.

test('pagamentos da central tem concluir e remover persistentes', async () => {
  const dashboard = await readFile(
    new URL('./public/assets/AgentDashboard-Bt7UFJOs.js', import.meta.url),
    'utf8'
  );
  assert.ok(dashboard.includes('Central de notificações'));
  assert.ok(dashboard.includes('Pagamentos atrasados'));
  assert.ok(dashboard.includes('Marcar como concluído'));
  assert.ok(dashboard.includes('notificationAction(\n                                                "payment",\n                                                t.id,\n                                                "complete"'));
  assert.ok(dashboard.includes('"archive"'));
  assert.ok(dashboard.includes('affinity-notifications-changed'));
  assert.ok(dashboard.includes('await r.refetch()'));
  // Mensagens: excluir continua e tambem atualiza o sino.
  assert.ok(dashboard.includes('Excluir notificação'));
});

test('aniversario dispensado some no servidor para aquele usuario/dia', async () => {
  const worker = await readFile(new URL('./worker/birthday-alerts.js', import.meta.url), 'utf8');
  assert.ok(worker.includes('dismissed.has(birthdayDismissFingerprint(c.id,today))'));
  assert.ok(worker.includes("'account:'+String(owner).toLowerCase()"));
  assert.ok(worker.includes('dismissFingerprint:birthdayDismissFingerprint(c.id,today)'));
  const fp = birthdayDismissFingerprint(42, '2026-12-22');
  assert.match(fp, /^[a-f0-9]{16}$/);
  assert.equal(fp, birthdayDismissFingerprint(42, '2026-12-22'));
  assert.notEqual(fp, birthdayDismissFingerprint(43, '2026-12-22'));
  assert.notEqual(fp, birthdayDismissFingerprint(42, '2026-12-23'));
  const card = await readFile(
    new URL('./public/assets/AgentBirthdayAlerts.js', import.meta.url),
    'utf8'
  );
  assert.ok(card.includes("'Dispensar'"));
  assert.ok(card.includes('/api/portal/notice-read'));
  assert.ok(card.includes('c.dismissFingerprint'));
  assert.ok(card.includes('affinity-notifications-changed'));
  assert.ok(card.includes('query.refetch()'));
});
