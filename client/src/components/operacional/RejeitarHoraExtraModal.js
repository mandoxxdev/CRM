import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { dia, fraseDoErro, horas } from '../../utils/rotulosFabrica';
import '../compras/FornecedorModal.css';
import '../compras/FornecedorForm.css';

/**
 * Fabrica 1 (Etapa 374; RN-FB.03) — a janela "Rejeitar hora extra": o motivo e obrigatorio e a recusa do servidor aparece dentro dela.
 * Esc fecha, o Tab nao sai da janela, o clique no fundo nao fecha, e o foco volta ao botao (o molde do BaixaModal, do Financeiro).
 */
const RejeitarHoraExtraModal = ({ horaExtra, onFeita, onFechar, onDesatualizada }) => {
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const janelaRef = useRef(null);
  const enviandoRef = useRef(false);
  const fecharRef = useRef(onFechar);
  fecharRef.current = onFechar;

  useEffect(() => {
    const antes = document.activeElement;
    janelaRef.current.querySelector('textarea').focus();
    const aoTeclar = (e) => {
      if (e.key === 'Escape') { fecharRef.current(); return; }
      if (e.key !== 'Tab') return;
      const focaveis = [...janelaRef.current.querySelectorAll('button, textarea')].filter((x) => !x.disabled);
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
    if (!motivo.trim()) { setErro('Informe o motivo da rejeição.'); return; }
    setErro('');
    enviandoRef.current = true;
    setSalvando(true);
    try {
      await api.put(`/operacional/horas-extras/${horaExtra.id}/rejeitar`, { motivo, updated_at: horaExtra.updated_at });
      onFeita();
    } catch (err) {
      setErro(fraseDoErro(err, 'Não foi possível rejeitar. Tente novamente.'));
      if (err.response?.status === 409) onDesatualizada(); // alguem mexeu nela: a lista por tras se atualiza
      enviandoRef.current = false;
      setSalvando(false);
    }
  };

  return createPortal(
    <div className="fornecedor-modal-overlay">
      <div ref={janelaRef} className="fornecedor-modal" style={{ maxWidth: 480 }} role="dialog" aria-modal="true" aria-labelledby="rejeitar-titulo" data-testid="rejeitar-modal">
        <div className="fornecedor-modal-topo">
          <h2 id="rejeitar-titulo">Rejeitar hora extra</h2>
          <button type="button" className="fornecedor-modal-fechar" onClick={onFechar} aria-label="Fechar">×</button>
        </div>
        <div className="fornecedor-modal-corpo">
          <form className="fornecedor-form" onSubmit={confirmar} noValidate>
            <p><strong>{horaExtra.colaborador_nome}</strong> — {dia(horaExtra.data)} — {horas(horaExtra.horas_extras)}</p>
            <div className="form-group">
              <label htmlFor="rejeitar-motivo">Motivo da rejeição <span className="obrigatorio">*</span></label>
              <textarea id="rejeitar-motivo" rows="3" maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </div>
            {erro && <p className="fornecedor-form-erro" role="alert">{erro}</p>}
            <div className="form-actions">
              <button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button>
              <button type="submit" className="btn-primary" disabled={salvando}>{salvando ? 'Salvando...' : 'Rejeitar'}</button>
            </div>
          </form>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default RejeitarHoraExtraModal;
