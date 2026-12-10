import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { formatarInstanteDoBanco } from '../../utils/dataLocal';

/**
 * Etapa 319 (RN-319.05/06, B126) — o HISTÓRICO de alterações do pedido de compra, no formulário de edição: o que mudou, quem mudou,
 * a data e a hora. Lê `GET /api/compras/pedidos/:id/historico` (linhas da mais nova para a mais antiga, cada uma com
 * `{ rotulo, usuario_nome, criado_em, mudancas: [{ campo, de, para }] }`). As frases vêm prontas do servidor (R$, datas, status);
 * aqui só se junta "campo: de → para". `criado_em` é o `CURRENT_TIMESTAMP` do banco (UTC, sem fuso): `formatarInstanteDoBanco` o
 * mostra na hora local.
 *
 * Bloco recolhível (`<details>`), fechado ao abrir o pedido — o formulário continua começando pelos campos. Falha ao carregar não
 * trava o formulário: mostra a frase e segue.
 */
export const LITERAL_SEM_HISTORICO = 'Nenhuma alteração registrada. O histórico começa a contar a partir desta versão do sistema.';
export const LITERAL_ERRO_HISTORICO = 'Não foi possível carregar o histórico do pedido.';

const DATA_E_HORA = { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' };

/** "Campo: de → para"; sem "de" (incluído, criado): "Campo: para"; sem "para" (apagado): "Campo: de → (vazio)". */
export function fraseDaMudanca({ campo, de, para }) {
  const vazio = (v) => v === null || v === undefined || String(v) === '';
  if (vazio(de)) return `${campo}: ${vazio(para) ? '(vazio)' : para}`;
  return `${campo}: ${de} → ${vazio(para) ? '(vazio)' : para}`;
}

export const quandoDaLinha = (criadoEm) => formatarInstanteDoBanco(criadoEm, DATA_E_HORA);

const HistoricoDoPedido = ({ pedidoId }) => {
  const [linhas, setLinhas] = useState(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    if (!pedidoId) return undefined;
    let vivo = true;
    setErro(false);
    api.get(`/compras/pedidos/${pedidoId}/historico`)
      .then((res) => { if (vivo) setLinhas(Array.isArray(res.data) ? res.data : []); })
      .catch(() => { if (vivo) { setLinhas([]); setErro(true); } });
    return () => { vivo = false; };
  }, [pedidoId]);

  if (!pedidoId) return null;
  return (
    <details className="pedido-form-bloco" data-testid="historico-pedido">
      <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
        Histórico de alterações{linhas && linhas.length ? ` (${linhas.length})` : ''}
      </summary>
      {linhas === null && <p>Carregando histórico...</p>}
      {erro && <p data-testid="historico-erro" style={{ color: '#c0392b' }}>{LITERAL_ERRO_HISTORICO}</p>}
      {linhas && !erro && linhas.length === 0 && <p data-testid="historico-vazio">{LITERAL_SEM_HISTORICO}</p>}
      {linhas && linhas.length > 0 && (
        <ol style={{ listStyle: 'none', padding: 0, margin: '8px 0 0' }}>
          {linhas.map((l) => (
            <li key={l.id} data-testid="historico-linha" style={{ borderTop: '1px solid var(--gmp-border, #e2e8f0)', padding: '8px 0' }}>
              <div>
                <strong data-testid="historico-quando">{quandoDaLinha(l.criado_em)}</strong>
                {' — '}
                <span data-testid="historico-rotulo">{l.rotulo}</span>
                {' — por '}
                <span data-testid="historico-quem">{l.usuario_nome || 'sistema'}</span>
              </div>
              {Array.isArray(l.mudancas) && l.mudancas.length > 0 && (
                <ul style={{ margin: '4px 0 0', paddingLeft: 20 }}>
                  {l.mudancas.map((m, i) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <li key={i} data-testid="historico-mudanca">{fraseDaMudanca(m)}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </details>
  );
};

export default HistoricoDoPedido;
