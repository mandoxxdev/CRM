/**
 * Etapa 310 (RN-PC.02, 10/12/2026) — prévia do pedido de compra antes de baixar ou imprimir.
 *
 * Mostra o MESMO HTML que vira PDF (`GET /compras/pedidos/:id/documento`, que existe desde a Etapa 78 e nenhuma tela chamava), num
 * `<iframe srcDoc>` SEM scripts (`sandbox` vazio + `allow-same-origin` só para o navegador desenhar o logo em base64): o documento é
 * texto do servidor e não precisa rodar nada. Fechar (botão, × ou Esc) só esconde a janela — o formulário atrás não é tocado, então
 * nada do que está preenchido se perde. A prévia é do pedido GRAVADO: no formulário, o aviso diz que o que não foi salvo não aparece.
 *
 * Portal no `<body>` pelo mesmo motivo do `FornecedorModal`: a janela abre de dentro do `<form>` do pedido.
 */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiDownload, FiPrinter } from 'react-icons/fi';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { baixarDocumentoPedido, LITERAL_ERRO_DOCUMENTO } from '../../utils/baixarDocumentoPedido';
import './FornecedorModal.css';
import './PreviaPedido.css';

export const LITERAL_PREVIA_SO_O_SALVO = 'A prévia mostra o pedido salvo. O que ainda não foi salvo não aparece.';

const PreviaPedido = ({ aberto, pedidoId, numero, avisarNaoSalvo = false, onFechar }) => {
  const [html, setHtml] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [baixando, setBaixando] = useState(false);
  const iframeRef = useRef(null);
  const onFecharRef = useRef(onFechar);
  onFecharRef.current = onFechar;

  useEffect(() => {
    if (!aberto || !pedidoId) return undefined;
    let vivo = true;
    setHtml('');
    setErro('');
    setCarregando(true);
    api.get(`/compras/pedidos/${pedidoId}/documento`, { responseType: 'text', transformResponse: [(d) => d] })
      .then((r) => { if (vivo) setHtml(typeof r.data === 'string' ? r.data : ''); })
      .catch((e) => {
        if (!vivo) return;
        let msg = LITERAL_ERRO_DOCUMENTO;
        try {
          const corpo = typeof e?.response?.data === 'string' ? JSON.parse(e.response.data) : e?.response?.data;
          if (corpo && typeof corpo.error === 'string' && corpo.error) msg = corpo.error;
        } catch (_) { /* mantém a genérica */ }
        setErro(msg);
      })
      .finally(() => { if (vivo) setCarregando(false); });
    return () => { vivo = false; };
  }, [aberto, pedidoId]);

  useEffect(() => {
    if (!aberto) return undefined;
    const aoTeclar = (e) => { if (e.key === 'Escape') onFecharRef.current(); };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [aberto]);

  if (!aberto) return null;

  const baixar = async () => {
    if (baixando) return;
    setBaixando(true);
    try {
      await baixarDocumentoPedido(api, { id: pedidoId, numero });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBaixando(false);
    }
  };

  const imprimir = () => {
    const janela = iframeRef.current && iframeRef.current.contentWindow;
    if (janela) janela.print();
  };

  return createPortal(
    <div className="fornecedor-modal-overlay" data-testid="previa-pedido-fundo">
      <div className="fornecedor-modal previa-pedido" role="dialog" aria-modal="true" aria-labelledby="previa-pedido-titulo"
        data-testid="previa-pedido">
        <div className="fornecedor-modal-topo">
          <h2 id="previa-pedido-titulo">Prévia do pedido {numero || ''}</h2>
          <button type="button" className="fornecedor-modal-fechar" onClick={onFechar} aria-label="Fechar">×</button>
        </div>
        {avisarNaoSalvo && <p className="previa-pedido-aviso" role="note">{LITERAL_PREVIA_SO_O_SALVO}</p>}
        <div className="previa-pedido-corpo">
          {carregando && <p className="previa-pedido-estado">Montando a prévia...</p>}
          {erro && <p className="previa-pedido-estado previa-pedido-erro" role="alert">{erro}</p>}
          {!carregando && !erro && html && (
            <iframe ref={iframeRef} title="Prévia do pedido de compra" className="previa-pedido-folha" sandbox="allow-same-origin allow-modals"
              srcDoc={html} data-testid="previa-pedido-folha" />
          )}
        </div>
        <div className="previa-pedido-acoes">
          <button type="button" className="btn-secondary" onClick={onFechar}>Voltar</button>
          <button type="button" className="btn-secondary" onClick={imprimir} disabled={!html}><FiPrinter /> Imprimir</button>
          <button type="button" className="btn-premium" onClick={baixar} disabled={baixando || !!erro}>
            <FiDownload /> {baixando ? 'Gerando PDF...' : 'Baixar PDF'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default PreviaPedido;
