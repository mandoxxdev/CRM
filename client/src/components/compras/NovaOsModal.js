import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { hojeLocalISO } from '../../utils/dataLocal';
import { ORIGENS_OS } from '../../utils/origemDaOs';
import './FornecedorModal.css';

/**
 * Etapa 313 (RN-313.01 a 05) — a janela "Nova OS" que o botão "+ Nova OS" abre por cima do pedido de compra. Cadastra a OS
 * sem sair do pedido; o pedido fica como estava e a OS nova volta por `onSalvo` para o pedido escolhê-la.
 *
 *  - Formulário CURTO (número, tipo, origem — Etapa 314 —, data de abertura e descrição opcional), e não o `OSForm` da Fábrica: aquele tem ~1100
 *    linhas, carrega clientes, projetos e usuários do Operacional (portas que o comprador pode não ter), tem 32 campos
 *    detalhados e chama `onClose()` sem devolver o id. O comprador precisa da OS para justificar a compra; o detalhe da OS
 *    continua sendo preenchido na Fábrica, abrindo a OS pelo número.
 *  - Mesma janela do F2 do fornecedor (`FornecedorModal.js`, Etapa 173): portal no <body> (form aninhado no <form> do pedido
 *    é HTML inválido), o submit para a propagação, Tab preso dentro, Esc fecha (só com o foco dentro ou sem foco), clique no
 *    fundo NÃO fecha, o foco volta para onde estava.
 *  - Quem decide quem pode cadastrar é o servidor (`POST /api/operacional/ordens-servico`): a recusa aparece DENTRO da
 *    janela, que fica aberta, e o pedido não muda.
 *  - O próximo número vem de `GET /operacional/ordens-servico/proximo-numero`, dos mesmos módulos que criam a OS (Etapa 375; antes exigia o
 *    Operacional). Se a leitura falhar, o campo fica vazio para digitar (nada trava). A sugestão não reserva o número: se outra pessoa salvar
 *    antes, o servidor recusa, diz o próximo livre e a janela troca a sugestão por ele (o número digitado à mão fica como está).
 */
const FOCAVEIS = 'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])';

export const TIPOS_OS_NOVA = [
  ['fabricacao', 'Fabricação'],
  ['manutencao', 'Manutenção'],
  ['montagem', 'Montagem'],
  ['reparo', 'Reparo'],
];

export const LITERAL_SEM_NUMERO_OS = 'Informe o número da OS.';
export const LITERAL_SEM_SUGESTAO_OS = 'Não foi possível sugerir o próximo número — digite o número da OS.';
export const LITERAL_FALHA_OS = 'Não foi possível cadastrar a OS.';

const campo = { display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 12 };

function FormNovaOs({ onSalvo, onCancelar }) {
  const [numero, setNumero] = useState('');
  const [tipo, setTipo] = useState('fabricacao');
  // Etapa 314 (RN-314.06): a OS aberta pelo comprador nasce avulsa (servico sem proposta); interna para servico da empresa.
  const [origem, setOrigem] = useState('avulsa');
  const [dataAbertura, setDataAbertura] = useState(hojeLocalISO());
  const [descricao, setDescricao] = useState('');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);
  const numeroRef = useRef(null);
  const sugeridoRef = useRef('');

  useEffect(() => {
    if (numeroRef.current) numeroRef.current.focus();
    let vivo = true;
    api.get('/operacional/ordens-servico/proximo-numero')
      .then((res) => {
        const sugerido = res && res.data && res.data.proximo_numero;
        // Não apaga o que a pessoa já começou a digitar.
        if (vivo && sugerido) sugeridoRef.current = String(sugerido);
        if (vivo && sugerido) setNumero((atual) => (atual === '' ? String(sugerido) : atual));
      })
      .catch(() => { if (vivo) setAviso(LITERAL_SEM_SUGESTAO_OS); });
    return () => { vivo = false; };
  }, []);

  const salvar = async (ev) => {
    ev.preventDefault();
    // O submit atravessa o portal pela árvore do React e chegaria ao <form> do pedido (achado 1 da Fase 2 da Etapa 173).
    ev.stopPropagation();
    const numeroOs = numero.trim();
    if (!numeroOs) { setErro(LITERAL_SEM_NUMERO_OS); return; }
    setErro('');
    setSalvando(true);
    try {
      const corpo = { numero_os: numeroOs, tipo_os: tipo, data_abertura: dataAbertura, status: 'pendente', origem };
      if (descricao.trim()) corpo.descricao = descricao.trim();
      const res = await api.post('/operacional/ordens-servico', corpo);
      const id = res && res.data && res.data.id;
      if (!id) throw new Error(LITERAL_FALHA_OS);
      // O POST devolve só `{ id, message }`: o número é o que foi mandado (o servidor não o altera).
      onSalvo({ id, numero_os: numeroOs, status: 'pendente', cliente_nome: null });
    } catch (e) {
      const recusa = (e && e.response && e.response.data) || {};
      setErro(recusa.error || LITERAL_FALHA_OS);
      if (recusa.proximo_numero && numeroOs === sugeridoRef.current) {
        sugeridoRef.current = recusa.proximo_numero;
        setNumero(recusa.proximo_numero);
      }
      setSalvando(false);
    }
  };

  return (
    <form onSubmit={salvar} data-testid="nova-os-form" noValidate>
      <label style={campo}>
        Número da OS *
        <input
          ref={numeroRef}
          data-testid="nova-os-numero"
          className="pedido-form-input"
          value={numero}
          onChange={(ev) => setNumero(ev.target.value)}
          maxLength={60}
        />
      </label>
      {aviso && <p data-testid="nova-os-aviso" role="note" style={{ color: '#b9770e', margin: '0 0 12px' }}>{aviso}</p>}
      <label style={campo}>
        Tipo *
        <select data-testid="nova-os-tipo" className="filter-select" value={tipo} onChange={(ev) => setTipo(ev.target.value)}>
          {TIPOS_OS_NOVA.map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
        </select>
      </label>
      <label style={campo}>
        Origem *
        <select data-testid="nova-os-origem" className="filter-select" value={origem} onChange={(ev) => setOrigem(ev.target.value)}>
          {ORIGENS_OS.map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
        </select>
      </label>
      <label style={campo}>
        Data de abertura *
        <input
          data-testid="nova-os-data"
          type="date"
          className="pedido-form-input"
          value={dataAbertura}
          onChange={(ev) => setDataAbertura(ev.target.value)}
        />
      </label>
      <label style={campo}>
        Descrição (opcional)
        <input
          data-testid="nova-os-descricao"
          className="pedido-form-input"
          value={descricao}
          onChange={(ev) => setDescricao(ev.target.value)}
        />
      </label>
      {erro && <p data-testid="nova-os-erro" role="alert" style={{ color: '#c0392b', margin: '0 0 12px' }}>{erro}</p>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', paddingBottom: 12 }}>
        <button type="button" className="btn-secondary" data-testid="nova-os-cancelar" onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="btn-primary" data-testid="nova-os-salvar" disabled={salvando}>
          {salvando ? 'Salvando…' : 'Salvar OS'}
        </button>
      </div>
    </form>
  );
}

const NovaOsModal = ({ aberto, onSalvo, onFechar }) => {
  const janelaRef = useRef(null);
  const onFecharRef = useRef(onFechar);
  onFecharRef.current = onFechar;
  // Lido no RENDER que abre a janela (o efeito do formulário, filho, já moveu o foco para o número).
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
    <div className="fornecedor-modal-overlay" data-testid="nova-os-modal-fundo">
      <div
        ref={janelaRef}
        className="fornecedor-modal"
        style={{ maxWidth: 520 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="nova-os-modal-titulo"
        data-testid="nova-os-modal"
      >
        <div className="fornecedor-modal-topo">
          <h2 id="nova-os-modal-titulo">Nova OS</h2>
          <button type="button" className="fornecedor-modal-fechar" onClick={onFechar} aria-label="Fechar">×</button>
        </div>
        <div className="fornecedor-modal-corpo">
          <FormNovaOs onSalvo={onSalvo} onCancelar={onFechar} />
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default NovaOsModal;
