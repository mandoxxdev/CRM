import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { hojeLocalISO } from '../../utils/dataLocal';
import { formatarReais, fraseDoErro } from './tiposDeConta';
import '../compras/FornecedorModal.css';
import '../compras/FornecedorForm.css';

/**
 * Financeiro 1 (RN-F1.05/06) — a janela "Pagar" / "Receber". A baixa e do valor TODO; so a data se escolhe (hoje, ou antes). A recusa do
 * servidor aparece dentro da janela. Esc fecha, o Tab nao sai dela, o clique no fundo nao fecha, e o foco volta ao botao.
 */
const BaixaModal = ({ tipo, conta, onFeita, onFechar }) => {
  const [data, setData] = useState(hojeLocalISO());
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const janelaRef = useRef(null);
  const enviandoRef = useRef(false);
  const fecharRef = useRef(onFechar);
  fecharRef.current = onFechar;

  useEffect(() => {
    const antes = document.activeElement;
    const campo = janelaRef.current.querySelector('input');
    campo.focus();
    const aoTeclar = (e) => {
      if (e.key === 'Escape') { fecharRef.current(); return; }
      if (e.key !== 'Tab') return;
      const focaveis = [...janelaRef.current.querySelectorAll('button, input')].filter((x) => !x.disabled);
      const [primeiro, ultimo] = [focaveis[0], focaveis[focaveis.length - 1]];
      const dentro = janelaRef.current.contains(document.activeElement);
      if (e.shiftKey && (!dentro || document.activeElement === primeiro)) { e.preventDefault(); ultimo.focus(); }
      if (!e.shiftKey && (!dentro || document.activeElement === ultimo)) { e.preventDefault(); primeiro.focus(); }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => {
      window.removeEventListener('keydown', aoTeclar);
      if (antes && document.contains(antes) && antes.focus) antes.focus();
    };
  }, []);

  const confirmar = async (e) => {
    e.preventDefault();
    if (enviandoRef.current) return;
    if (!data) { setErro(`Informe a ${tipo.data}.`); return; }
    if (data > hojeLocalISO()) { setErro(`A ${tipo.data} não pode ser futura.`); return; }
    setErro('');
    enviandoRef.current = true;
    setSalvando(true);
    try {
      await api.post(`/financeiro/${tipo.rota}/${conta.id}/baixa`, { data, updated_at: conta.updated_at });
      onFeita();
    } catch (err) {
      setErro(fraseDoErro(err));
      enviandoRef.current = false;
      setSalvando(false);
    }
  };

  return createPortal(
    <div className="fornecedor-modal-overlay">
      <div ref={janelaRef} className="fornecedor-modal" style={{ maxWidth: 460 }} role="dialog" aria-modal="true" aria-labelledby="baixa-titulo" data-testid="baixa-modal">
        <div className="fornecedor-modal-topo">
          <h2 id="baixa-titulo">{`${tipo.acao} conta`}</h2>
          <button type="button" className="fornecedor-modal-fechar" onClick={onFechar} aria-label="Fechar">×</button>
        </div>
        <div className="fornecedor-modal-corpo">
          <form className="fornecedor-form" onSubmit={confirmar} noValidate>
            <p className="baixa-resumo"><strong>{conta.descricao}</strong>{conta[tipo.pessoa] ? ` — ${conta[tipo.pessoa]}` : ''}<br /><span className="baixa-valor">{formatarReais(conta.valor)}</span></p>
            <div className="form-group">
              <label htmlFor="baixa-data">{tipo.rotuloData} <span className="obrigatorio">*</span></label>
              <input id="baixa-data" type="date" min="2000-01-01" max={hojeLocalISO()} value={data} onChange={(e) => setData(e.target.value)} />
            </div>
            {erro && <p className="fornecedor-form-erro" role="alert">{erro}</p>}
            <div className="form-actions">
              <button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button>
              <button type="submit" className="btn-primary" disabled={salvando}>{salvando ? 'Salvando...' : tipo.acao}</button>
            </div>
          </form>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default BaixaModal;
