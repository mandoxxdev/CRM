/** Corpo HTML do e-mail da solicitacao de material de escritorio. Nome, e-mail, unidade e observacoes sao texto livre: entram escapados. */
const { escapeHtml } = require('./almoxarifado/alertService');

function htmlDaSolicitacao({ solicitacaoId, solicitanteNome, userEmail, observacoes, itens }) {
  const rowsHtml = (itens || [])
    .map((r) => `<tr><td style="padding:6px 8px;border:1px solid #ddd;">${escapeHtml(r.nome)}</td><td style="padding:6px 8px;border:1px solid #ddd;text-align:right;">${escapeHtml(r.quantidade)}</td><td style="padding:6px 8px;border:1px solid #ddd;">${escapeHtml(r.unidade)}</td></tr>`)
    .join('');
  return `
      <div style="font-family:Segoe UI,Arial,sans-serif;font-size:14px;color:#111;">
        <h2 style="margin:0 0 8px 0;">Solicitação de material de escritório</h2>
        <div><strong>ID:</strong> ${solicitacaoId}</div>
        <div><strong>Solicitante:</strong> ${escapeHtml(solicitanteNome)}</div>
        <div><strong>E-mail:</strong> ${escapeHtml(userEmail || 'N/A')}</div>
        ${observacoes ? `<div style="margin-top:8px;"><strong>Observações:</strong><br/>${escapeHtml(observacoes)}</div>` : ''}
        <div style="margin-top:12px;"><strong>Itens:</strong></div>
        <table style="border-collapse:collapse;margin-top:6px;width:100%;max-width:720px;">
          <thead>
            <tr>
              <th style="padding:6px 8px;border:1px solid #ddd;text-align:left;background:#f6f6f6;">Material</th>
              <th style="padding:6px 8px;border:1px solid #ddd;text-align:right;background:#f6f6f6;">Quantidade</th>
              <th style="padding:6px 8px;border:1px solid #ddd;text-align:left;background:#f6f6f6;">Unidade</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
}

module.exports = { htmlDaSolicitacao };
