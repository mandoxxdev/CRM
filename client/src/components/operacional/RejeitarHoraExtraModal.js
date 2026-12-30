import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { dia, fraseDoErro, horas } from '../../utils/rotulosFabrica';
import '../compras/FornecedorModal.css';
import '../compras/FornecedorForm.css';

/**
 * Fabrica 1 (Etapa 374; RN-FB.03) — a janela "Rejeitar hora extra": o motivo e obrigatorio e a recusa do servidor aparece dentro dela.
 * Esc fecha, o Tab nao sai da janela, o clique no fundo nao fecha, e o foco volta ao botao (o molde do BaixaModal, do Financeiro).
 * Etapa 388 (RN-388.07, B1839): a mesma janela serve ao "Reabrir hora extra" (`ReabrirHoraExtraModal`, abaixo) — muda o titulo, o
 * rotulo, a rota e a conferencia do motivo (a da reabertura pede pelo menos 5 caracteres, como o servidor).
 */
export const SEM_MOTIVO_REABERTURA = 'Informe o motivo da reabertura (pelo menos 5 caracteres).';

const COMO = {
  rejeitar: {
    titulo: 'Rejeitar hora extra', rotulo: 'Motivo da rejeição', botao: 'Rejeitar', testid: 'rejeitar-modal', falha: 'Não foi possível rejeitar. Tente novamente.',
    semMotivo: (m) => (m.trim() ? '' : 'Informe o motivo da rejeição.'),
  },
  reabrir: {
    titulo: 'Reabrir hora extra', rotulo: 'Motivo da reabertura', botao: 'Reabrir', testid: 'reabrir-modal', falha: 'Não foi possível reabrir. Tente novamente.',
    semMotivo: (m) => (m.trim().length >= 5 ? '' : SEM_MOTIVO_REABERTURA),
    aviso: 'Ela volta a pendente e precisa ser aprovada ou rejeitada de novo.',
  },
};

export const MotivoDaHoraExtraModal = ({ acao, horaExtra, onFeita, onFechar, onDesatualizada }) => {
  const como = COMO[acao];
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
    const falta = como.semMotivo(motivo);
    if (falta) { setErro(falta); return; }
    setErro('');
    enviandoRef.current = true;
    setSalvando(true);
    try {
      await api.put(`/operacional/horas-extras/${horaExtra.id}/${acao}`, { motivo, updated_at: horaExtra.updated_at });
      onFeita();
    } catch (err) {
      setErro(fraseDoErro(err, como.falha));
      if (err.response?.status === 409) onDesatualizada(); // alguem mexeu nela: a lista por tras se atualiza
      enviandoRef.current = false;
      setSalvando(false);
    }
  };

  const idTitulo = `${acao}-titulo`;
  const idMotivo = `${acao}-motivo`;
  return createPortal(
    <div className="fornecedor-modal-overlay">
      <div ref={janelaRef} className="fornecedor-modal" style={{ maxWidth: 480 }} role="dialog" aria-modal="true" aria-labelledby={idTitulo} data-testid={como.testid}>
        <div className="fornecedor-modal-topo">
          <h2 id={idTitulo}>{como.titulo}</h2>
          <button type="button" className="fornecedor-modal-fechar" onClick={onFechar} aria-label="Fechar">×</button>
        </div>
        <div className="fornecedor-modal-corpo">
          <form className="fornecedor-form" onSubmit={confirmar} noValidate>
            <p><strong>{horaExtra.colaborador_nome}</strong> — {dia(horaExtra.data)} — {horas(horaExtra.horas_extras)}</p>
            {como.aviso && <p>{como.aviso}</p>}
            <div className="form-group">
              <label htmlFor={idMotivo}>{como.rotulo} <span className="obrigatorio">*</span></label>
              <textarea id={idMotivo} rows="3" maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </div>
            {erro && <p className="fornecedor-form-erro" role="alert">{erro}</p>}
            <div className="form-actions">
              <button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button>
              <button type="submit" className="btn-primary" disabled={salvando}>{salvando ? 'Salvando...' : como.botao}</button>
            </div>
          </form>
        </div>
      </div>
    </div>,
    document.body,
  );
};

const RejeitarHoraExtraModal = (props) => <MotivoDaHoraExtraModal acao="rejeitar" {...props} />;
export const ReabrirHoraExtraModal = (props) => <MotivoDaHoraExtraModal acao="reabrir" {...props} />;

export default RejeitarHoraExtraModal;
