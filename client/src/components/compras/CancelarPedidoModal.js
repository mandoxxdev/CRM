import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { formatarInstanteDoBanco } from '../../utils/dataLocal';
import './FornecedorModal.css';

/**
 * Etapa 317 (RN-317.01 a 03, B124) — a janela "Cancelar pedido" que o botão **Cancelar** da lista de pedidos abre. Pede o motivo e
 * chama `POST /api/compras/pedidos/:id/cancelar` { motivo }: o pedido fica na lista como *cancelado*, com quem, quando e por quê. É o
 * que substitui a lixeira (exclusão definitiva) na tela.
 *
 * A mesma mecânica da `NovaOsModal` (Etapa 313): portal no <body>, Tab preso, Esc fecha (com o foco dentro ou sem foco), clique no
 * fundo NÃO fecha, o foco volta. O mínimo do motivo é conferido aqui com a MESMA frase do servidor (que decide de novo); a recusa do
 * servidor (409 já cancelado, 404) aparece dentro da janela, que fica aberta.
 */
const FOCAVEIS = 'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])';

export const MOTIVO_MINIMO = 5;
export const LITERAL_MOTIVO_OBRIGATORIO = `Informe o motivo do cancelamento (pelo menos ${MOTIVO_MINIMO} caracteres).`;
export const LITERAL_FALHA_CANCELAR = 'Não foi possível cancelar o pedido.';

/** A frase do pedido cancelado (lista e formulário): *"Pedido cancelado em 10/12/2026, 09:30 por Fulana — Motivo: …"*. */
export const textoDoCancelamento = (p) => {
  const quando = formatarInstanteDoBanco(p.cancelado_em, {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }, '');
  const partes = ['Pedido cancelado'];
  if (quando) partes.push(`em ${quando}`);
  if (p.cancelado_por_nome) partes.push(`por ${p.cancelado_por_nome}`);
  return `${partes.join(' ')}${p.cancelado_motivo ? ` — Motivo: ${p.cancelado_motivo}` : ''}`;
};

function FormCancelar({ pedido, onCancelado, onFechar }) {
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const motivoRef = useRef(null);

  useEffect(() => { if (motivoRef.current) motivoRef.current.focus(); }, []);

  const confirmar = async (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    const texto = motivo.trim();
    if (texto.length < MOTIVO_MINIMO) { setErro(LITERAL_MOTIVO_OBRIGATORIO); return; }
    setErro('');
    setSalvando(true);
    try {
      const res = await api.post(`/compras/pedidos/${pedido.id}/cancelar`, { motivo: texto });
      onCancelado((res && res.data) || { id: pedido.id, numero: pedido.numero, status: 'cancelado' });
    } catch (e) {
      setErro((e && e.response && e.response.data && e.response.data.error) || LITERAL_FALHA_CANCELAR);
      setSalvando(false);
    }
  };

  return (
    <form onSubmit={confirmar} data-testid="cancelar-pedido-form" noValidate>
      <p style={{ margin: '0 0 12px' }}>
        O pedido continua na lista, com o status <strong>Cancelado</strong>, o motivo, quem cancelou e quando. Nada é apagado.
      </p>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 12 }}>
        Motivo do cancelamento *
        <textarea
          ref={motivoRef}
          data-testid="cancelar-pedido-motivo"
          className="pedido-form-input"
          rows={3}
          maxLength={500}
          value={motivo}
          onChange={(ev) => setMotivo(ev.target.value)}
        />
      </label>
      {erro && <p data-testid="cancelar-pedido-erro" role="alert" style={{ color: '#c0392b', margin: '0 0 12px' }}>{erro}</p>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', paddingBottom: 12 }}>
        <button type="button" className="btn-secondary" data-testid="cancelar-pedido-voltar" onClick={onFechar}>Voltar</button>
        <button type="submit" className="btn-primary" data-testid="cancelar-pedido-confirmar" disabled={salvando}>
          {salvando ? 'Cancelando…' : 'Cancelar pedido'}
        </button>
      </div>
    </form>
  );
}

/** `pedido` ({ id, numero }) abre a janela; `null` a fecha. */
const CancelarPedidoModal = ({ pedido, onCancelado, onFechar }) => {
  const aberto = Boolean(pedido);
  const janelaRef = useRef(null);
  const onFecharRef = useRef(onFechar);
  onFecharRef.current = onFechar;
  const focoAnteriorRef = useRef(null);
  const estavaAbertoRef = useRef(false);
  if (aberto && !estavaAbertoRef.current) focoAnteriorRef.current = document.activeElement;
  estavaAbertoRef.current = aberto;

  useEffect(() => {
    if (!aberto) return undefined;
    const focoAnterior = focoAnteriorRef.current;
    const aoTeclar = (e) => {
      const janela = janelaRef.current;
      if (e.key === 'Tab' && janela) {
        const focaveis = [...janela.querySelectorAll(FOCAVEIS)].filter((el) => !el.disabled);
        if (focaveis.length === 0) return;
        const primeiro = focaveis[0];
        const ultimo = focaveis[focaveis.length - 1];
        const dentro = janela.contains(document.activeElement);
        if (e.shiftKey && (!dentro || document.activeElement === primeiro)) {
          e.preventDefault();
          ultimo.focus();
        } else if (!e.shiftKey && (!dentro || document.activeElement === ultimo)) {
          e.preventDefault();
          primeiro.focus();
        }
        return;
      }
      if (e.key !== 'Escape') return;
      const alvo = e.target;
      const semFoco = !alvo || alvo === window || alvo === document || alvo === document.body
        || alvo === document.documentElement;
      if (semFoco || (janela && janela.contains(alvo))) onFecharRef.current();
    };
    window.addEventListener('keydown', aoTeclar);
    return () => {
      window.removeEventListener('keydown', aoTeclar);
      if (focoAnterior && focoAnterior !== document.body && document.contains(focoAnterior)
        && typeof focoAnterior.focus === 'function') {
        focoAnterior.focus();
      }
    };
  }, [aberto]);

  if (!aberto) return null;

  return createPortal(
    <div className="fornecedor-modal-overlay" data-testid="cancelar-pedido-fundo">
      <div
        ref={janelaRef}
        className="fornecedor-modal"
        style={{ maxWidth: 520 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancelar-pedido-titulo"
        data-testid="cancelar-pedido-modal"
      >
        <div className="fornecedor-modal-topo">
          <h2 id="cancelar-pedido-titulo">{`Cancelar o pedido ${pedido.numero || `#${pedido.id}`}`}</h2>
          <button type="button" className="fornecedor-modal-fechar" onClick={onFechar} aria-label="Fechar">×</button>
        </div>
        <div className="fornecedor-modal-corpo">
          <FormCancelar key={pedido.id} pedido={pedido} onCancelado={onCancelado} onFechar={onFechar} />
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default CancelarPedidoModal;
