import React, { useState } from 'react';
import { erroDaQuantidade } from '../../utils/epiEntrega';

/**
 * Etapa 377 (RN-377.09, RN-377.13; B1872, B1874) — as duas janelas da coluna *Devolução* da ficha de EPI: devolver (tudo o que falta ou só
 * parte) e desfazer uma devolução registrada por engano. Quem chama o servidor e mostra a resposta é a tela (`EpiAlmoxarifado`).
 */
function Janela({ titulo, onFechar, gravando, children, rodape }) {
  return (
    <div className="almox-modal-overlay" onClick={() => !gravando && onFechar()}>
      <div className="almox-modal almox-modal-sm" role="dialog" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="almox-modal-header">
          <h2>{titulo}</h2>
          <button type="button" className="almox-modal-close" aria-label="Fechar" disabled={gravando} onClick={onFechar}>✕</button>
        </div>
        <div className="almox-modal-body">{children}</div>
        <div className="almox-modal-footer">
          <button type="button" className="btn-almox-secondary" disabled={gravando} onClick={onFechar}>Cancelar</button>
          {rodape}
        </div>
      </div>
    </div>
  );
}

const nomeDoEpi = (e) => [e.material_codigo, e.material_nome].filter(Boolean).join(' — ');

export function DevolverEpiModal({ entrega, gravando, onConfirmar, onFechar }) {
  const entregue = Number(entrega.quantidade || 0);
  const devolvido = Number(entrega.quantidade_devolvida || 0);
  const falta = entregue - devolvido;
  const [quantidade, setQuantidade] = useState(String(falta));
  const [observacao, setObservacao] = useState('');
  const n = Number(quantidade);
  const problema = erroDaQuantidade(quantidade) || (n > falta ? `Dá para devolver no máximo ${falta}` : null);
  return (
    <Janela titulo="Devolver EPI" onFechar={onFechar} gravando={gravando} rodape={(
      <button type="button" className="btn-almox-primary" disabled={gravando || !!problema}
        onClick={() => onConfirmar({ quantidade: n, observacao: observacao.trim() })}>
        {gravando ? 'Registrando...' : 'Registrar devolução'}
      </button>
    )}>
      <p style={{ marginTop: 0 }}>
        <strong>{nomeDoEpi(entrega)}</strong><br />
        Entrega {entrega.numero}: {entregue} {entregue === 1 ? 'entregue' : 'entregues'}
        {devolvido > 0 ? `, ${devolvido} já ${devolvido === 1 ? 'voltou' : 'voltaram'}` : ''}.
      </p>
      <div className="almox-field">
        <label className="almox-label" htmlFor="epi-dev-quantidade">Quantas peças voltaram<span className="required">*</span></label>
        <input id="epi-dev-quantidade" className="almox-input" type="number" min="1" max={falta} step="1" value={quantidade}
          onChange={(e) => setQuantidade(e.target.value)} />
        {problema && <div className="almox-hint" role="alert" style={{ color: '#dc2626' }}>{problema}</div>}
        {!problema && n < falta && (
          <div className="almox-hint">{falta - n === 1 ? 'Fica 1 com o colaborador.' : `Ficam ${falta - n} com o colaborador.`}</div>
        )}
      </div>
      <div className="almox-field">
        <label className="almox-label" htmlFor="epi-dev-observacao">Observação</label>
        <textarea id="epi-dev-observacao" className="almox-textarea" rows={2} maxLength={500} value={observacao}
          onChange={(e) => setObservacao(e.target.value)} />
      </div>
      <p className="almox-hint" style={{ marginBottom: 0 }}>O EPI volta ao estoque bloqueado, na Quarentena, para inspeção.</p>
    </Janela>
  );
}

export function DesfazerDevolucaoEpiModal({ entrega, devolucao, gravando, onConfirmar, onFechar }) {
  const [motivo, setMotivo] = useState('');
  const q = Number(devolucao.quantidade);
  return (
    <Janela titulo="Desfazer devolução" onFechar={onFechar} gravando={gravando} rodape={(
      <button type="button" className="btn-almox-danger" disabled={gravando || !motivo.trim()} onClick={() => onConfirmar(motivo.trim())}>
        {gravando ? 'Desfazendo...' : 'Desfazer devolução'}
      </button>
    )}>
      <p style={{ marginTop: 0 }}>
        <strong>{nomeDoEpi(entrega)}</strong><br />
        {q === 1 ? 'A peça sai' : `As ${q} peças saem`} da Quarentena e do estoque, e {q === 1 ? 'volta' : 'voltam'} a constar com o colaborador.
        A devolução continua na ficha, como desfeita, com o motivo.
      </p>
      <div className="almox-field">
        <label className="almox-label" htmlFor="epi-desfazer-motivo">Motivo<span className="required">*</span></label>
        <textarea id="epi-desfazer-motivo" className="almox-textarea" rows={3} maxLength={500} value={motivo}
          onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: a devolução era de outro colaborador" />
      </div>
    </Janela>
  );
}
