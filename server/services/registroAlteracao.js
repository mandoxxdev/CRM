/**
 * Quem criou, mudou ou excluiu um registro, na aba *Logs* do administrador (`logs_auditoria`, tipo *Alteração*). Nasceu no Financeiro
 * (B1830); a Fabrica usa o mesmo (B1838). Melhor esforco: o registro principal ja foi gravado, entao a falha daqui vai para o log do
 * servidor e nao desfaz nem recusa nada.
 */
const { dbGet, dbRun } = require('./almoxarifado/db');
const { nomeDoModulo } = require('./modulosSistema');

const reais = (v) => `${Number(v) < 0 ? '-' : ''}R$ ${Math.abs(Number(v || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dia = (v) => (v ? String(v).slice(0, 10).split('-').reverse().join('/') : '-');

const registroDoModulo = (modulo) => async function registrarAlteracao(db, req, acao, detalhes) {
  try {
    const u = await dbGet(db, 'SELECT nome, email FROM usuarios WHERE id = ?', [req.user.id]);
    await dbRun(db, `INSERT INTO logs_auditoria
      (usuario_id, usuario_nome, usuario_email, tipo, modulo, nome_modulo, acao, detalhes, ip_address, user_agent, created_at)
      VALUES (?, ?, ?, 'alteracao', ?, ?, ?, ?, ?, ?, datetime('now'))`,
    [req.user.id, (u && u.nome) || req.user.nome || req.user.email || 'N/A', (u && u.email) || req.user.email || 'N/A',
      modulo, nomeDoModulo(modulo), acao, detalhes, req.ip || null, req.get('user-agent') || '']);
  } catch (e) {
    console.error(`[${modulo}] falha ao registrar a alteração:`, e.message);
  }
};

module.exports = { registroDoModulo, reais, dia };
