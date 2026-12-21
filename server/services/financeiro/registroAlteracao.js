/**
 * Financeiro 1 (B1830) — quem criou, mudou, deu baixa, desfez ou excluiu uma conta, no registro que o sistema ja tem (`logs_auditoria`,
 * a aba *Logs* do administrador, tipo *Alteração*). Melhor esforco: a conta ja foi gravada, entao a falha daqui vai para o log do
 * servidor e nao desfaz nem recusa nada.
 */
const { dbGet, dbRun } = require('../almoxarifado/db');
const { nomeDoModulo } = require('../modulosSistema');

const reais = (v) => `${Number(v) < 0 ? '-' : ''}R$ ${Math.abs(Number(v || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dia = (v) => (v ? String(v).slice(0, 10).split('-').reverse().join('/') : '-');

async function registrarAlteracao(db, req, acao, detalhes) {
  try {
    const u = await dbGet(db, 'SELECT nome, email FROM usuarios WHERE id = ?', [req.user.id]);
    await dbRun(db, `INSERT INTO logs_auditoria
      (usuario_id, usuario_nome, usuario_email, tipo, modulo, nome_modulo, acao, detalhes, ip_address, user_agent, created_at)
      VALUES (?, ?, ?, 'alteracao', 'financeiro', ?, ?, ?, ?, ?, datetime('now'))`,
    [req.user.id, (u && u.nome) || req.user.nome || req.user.email || 'N/A', (u && u.email) || req.user.email || 'N/A',
      nomeDoModulo('financeiro'), acao, detalhes, req.ip || null, req.get('user-agent') || '']);
  } catch (e) {
    console.error('[financeiro] falha ao registrar a alteração:', e.message);
  }
}

module.exports = { registrarAlteracao, reais, dia };
