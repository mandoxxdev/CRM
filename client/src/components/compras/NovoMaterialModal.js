import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { formatarErroPermissao } from '../../utils/permissaoErro';
import { useCategoriasMaterial } from '../../hooks/useCategoriasMaterial';
import { ROTAS_COMPRAS, UNIDADES_MATERIAL } from '../almoxarifado/rotasCadastroMaterial';
import './FornecedorModal.css';

/**
 * Etapa 315 (RN-315.01 a 06) — a janela "Novo material" que o botão "+ Novo material" abre por cima do pedido de compra.
 * Cadastra o material sem sair do pedido; o pedido fica como estava e o material novo volta por `onSalvo` para o pedido
 * incluí-lo como item.
 *
 *  - Formulário CURTO (família, código, nome, categoria, unidade, NCM, peso e, desde a Etapa 323, IPI), e não o `MaterialAlmoxarifadoForm`: aquele tem
 *    ~1290 linhas, usa `useParams`/`useNavigate`, navega para a lista ao salvar (sairia do pedido e perderia o rascunho), sobe a
 *    foto depois do POST e mostra seções que precisam do material gravado (fornecedores do material, anexos). O resto do
 *    cadastro continua em Compras → Materiais, abrindo o material pelo código.
 *  - Grava pela porta do Compras (`POST /api/compras/materiais/cadastro`, regra "cadastro é do Compras"), com as mesmas
 *    obrigações do formulário completo: família, código, nome e categoria (a categoria vazia o servidor gravaria `OUTROS`).
 *  - O código vem do `proximo-codigo` da família escolhida; enquanto for o sugerido vai com `codigo_auto` (o servidor regera
 *    se outro cadastro pegou o mesmo número no meio). Digitado à mão, vai como está (colisão = "Código já existe").
 *  - Mesma janela do F2 do fornecedor e da "Nova OS" (`FornecedorModal.js`, `NovaOsModal.js`): portal no <body>, o submit
 *    para a propagação, Tab preso dentro, Esc fecha, clique no fundo NÃO fecha, o foco volta para onde estava.
 *  - A recusa do servidor (403 de quem não cadastra material, 400 do código repetido) aparece DENTRO da janela, que fica
 *    aberta, e o pedido não muda.
 */
const FOCAVEIS = 'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])';

export const LITERAL_SEM_FAMILIA = 'Selecione a família do material.';
export const LITERAL_SEM_CODIGO_NOME = 'Informe o código e o nome do material.';
export const LITERAL_SEM_CATEGORIA = 'Selecione a categoria do material.';
export const LITERAL_PESO_INVALIDO = 'Peso unitário inválido.';
// Etapa 323 (RN-323.02): a mesma regra do servidor (0 a 100, ate 2 casas).
export const LITERAL_IPI_INVALIDO = 'IPI deve estar entre 0 e 100, com até 2 casas decimais.';
export const LITERAL_FALHA_MATERIAL = 'Não foi possível cadastrar o material.';
export const LITERAL_FALHA_FAMILIAS = 'Não foi possível carregar as famílias.';

const campo = { display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 12 };

/** O material gravado no formato da busca do pedido (`GET /compras/materiais`: id, codigo, descricao, unidade, ncm, peso). */
export function materialParaOPedido(row, enviado) {
  return {
    id: row.id,
    codigo: row.codigo || enviado.codigo,
    descricao: row.nome || row.descricao || enviado.nome,
    unidade: row.unidade || enviado.unidade || 'UN',
    ncm: row.ncm ?? null,
    peso_unitario: row.peso_unitario ?? null,
    // Etapa 323 (RN-323.03): o IPI do cadastro, que o item do pedido leva (null = o IPI do pedido).
    ipi_percentual: row.ipi_percentual ?? null,
  };
}

function FormNovoMaterial({ onSalvo, onCancelar }) {
  const [familias, setFamilias] = useState([]);
  const [familiaId, setFamiliaId] = useState('');
  const [codigo, setCodigo] = useState('');
  const [codigoSugerido, setCodigoSugerido] = useState('');
  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState('');
  const [unidade, setUnidade] = useState('UN');
  const [ncm, setNcm] = useState('');
  const [peso, setPeso] = useState('');
  const [ipi, setIpi] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const familiaRef = useRef(null);
  const vivoRef = useRef(true);
  const { categorias } = useCategoriasMaterial(ROTAS_COMPRAS.api.categorias);

  useEffect(() => {
    vivoRef.current = true;
    if (familiaRef.current) familiaRef.current.focus();
    api.get(ROTAS_COMPRAS.api.familias)
      .then((res) => {
        // Só as famílias raiz (a subfamília fica para o cadastro completo), como o select do formulário completo.
        const raiz = (Array.isArray(res.data) ? res.data : []).filter((f) => f.parent_id === null || f.parent_id === undefined);
        if (vivoRef.current) setFamilias(raiz);
      })
      .catch((e) => {
        if (vivoRef.current) setErro(formatarErroPermissao(e?.response?.data) || e?.response?.data?.error || LITERAL_FALHA_FAMILIAS);
      });
    return () => { vivoRef.current = false; };
  }, []);

  const escolherFamilia = (valor) => {
    setFamiliaId(valor);
    if (!valor) return;
    api.get(ROTAS_COMPRAS.api.proximoCodigo, { params: { familia_id: valor } })
      .then((res) => {
        const sugerido = res && res.data && res.data.codigo;
        if (!vivoRef.current || !sugerido) return;
        // Troca o código só se ele ainda era o sugerido (ou vazio): o digitado à mão fica.
        setCodigo((atual) => (atual === '' || atual === codigoSugerido ? sugerido : atual));
        setCodigoSugerido(sugerido);
      })
      .catch(() => { /* sem sugestão: o campo fica para digitar */ });
  };

  const salvar = async (ev) => {
    ev.preventDefault();
    // O submit atravessa o portal pela árvore do React e chegaria ao <form> do pedido (achado 1 da Fase 2 da Etapa 173).
    ev.stopPropagation();
    const codigoLimpo = codigo.trim();
    const nomeLimpo = nome.trim();
    if (!familiaId) { setErro(LITERAL_SEM_FAMILIA); return; }
    if (!codigoLimpo || !nomeLimpo) { setErro(LITERAL_SEM_CODIGO_NOME); return; }
    if (!categoria) { setErro(LITERAL_SEM_CATEGORIA); return; }
    const pesoTexto = String(peso).trim().replace(',', '.');
    if (pesoTexto !== '' && !(Number(pesoTexto) >= 0)) { setErro(LITERAL_PESO_INVALIDO); return; }
    const ipiTexto = String(ipi).trim().replace(',', '.');
    const ipiNumero = Number(ipiTexto);
    if (ipiTexto !== '' && !(ipiNumero >= 0 && ipiNumero <= 100 && Math.abs(ipiNumero * 100 - Math.round(ipiNumero * 100)) < 1e-6)) {
      setErro(LITERAL_IPI_INVALIDO); return;
    }
    setErro('');
    setSalvando(true);
    const corpo = { codigo: codigoLimpo, nome: nomeLimpo, familia_id: Number(familiaId), categoria, unidade };
    if (codigoSugerido && codigoLimpo === codigoSugerido) corpo.codigo_auto = true;
    if (ncm.trim()) corpo.ncm = ncm.trim();
    if (pesoTexto !== '') corpo.peso_unitario = Number(pesoTexto);
    if (ipiTexto !== '') corpo.ipi_percentual = ipiNumero;
    try {
      const res = await api.post(ROTAS_COMPRAS.api.criar, corpo);
      const row = res && res.data;
      if (!row || !row.id) throw new Error(LITERAL_FALHA_MATERIAL);
      onSalvo(materialParaOPedido(row, corpo));
    } catch (e) {
      const data = e && e.response && e.response.data;
      setErro(formatarErroPermissao(data) || (data && data.error) || LITERAL_FALHA_MATERIAL);
      setSalvando(false);
    }
  };

  return (
    <form onSubmit={salvar} data-testid="novo-material-form" noValidate>
      <label style={campo}>
        Família *
        <select
          ref={familiaRef}
          data-testid="novo-material-familia"
          className="filter-select"
          value={familiaId}
          onChange={(ev) => escolherFamilia(ev.target.value)}
        >
          <option value="">Selecione a família...</option>
          {familias.map((f) => <option key={f.id} value={String(f.id)}>{f.codigo ? `${f.codigo} — ${f.nome}` : f.nome}</option>)}
        </select>
      </label>
      <label style={campo}>
        Código *
        <input
          data-testid="novo-material-codigo"
          className="pedido-form-input"
          value={codigo}
          onChange={(ev) => setCodigo(ev.target.value)}
          style={{ fontFamily: 'monospace' }}
        />
      </label>
      <label style={campo}>
        Nome do material *
        <input
          data-testid="novo-material-nome"
          className="pedido-form-input"
          value={nome}
          onChange={(ev) => setNome(ev.target.value)}
        />
      </label>
      <label style={campo}>
        Categoria *
        <select data-testid="novo-material-categoria" className="filter-select" value={categoria} onChange={(ev) => setCategoria(ev.target.value)}>
          <option value="">Selecione a categoria...</option>
          {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <label style={{ ...campo, flex: '1 1 100px' }}>
          Unidade
          <select data-testid="novo-material-unidade" className="filter-select" value={unidade} onChange={(ev) => setUnidade(ev.target.value)}>
            {UNIDADES_MATERIAL.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </label>
        <label style={{ ...campo, flex: '1 1 120px' }}>
          NCM (opcional)
          <input
            data-testid="novo-material-ncm"
            className="pedido-form-input"
            value={ncm}
            onChange={(ev) => setNcm(ev.target.value)}
            maxLength={10}
          />
        </label>
        <label style={{ ...campo, flex: '1 1 120px' }}>
          Peso unitário (kg, opcional)
          <input
            data-testid="novo-material-peso"
            className="pedido-form-input"
            inputMode="decimal"
            value={peso}
            onChange={(ev) => setPeso(ev.target.value)}
          />
        </label>
        <label style={{ ...campo, flex: '1 1 100px' }}>
          IPI (%, opcional)
          <input
            data-testid="novo-material-ipi"
            className="pedido-form-input"
            inputMode="decimal"
            value={ipi}
            onChange={(ev) => setIpi(ev.target.value)}
          />
        </label>
      </div>
      <p style={{ color: 'var(--gmp-text-light, #666)', fontSize: '0.8rem', margin: '0 0 12px' }}>
        O resto do cadastro (fornecedores, anexos, foto) fica em Compras → Materiais.
      </p>
      {erro && <p data-testid="novo-material-erro" role="alert" style={{ color: '#c0392b', margin: '0 0 12px' }}>{erro}</p>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', paddingBottom: 12 }}>
        <button type="button" className="btn-secondary" data-testid="novo-material-cancelar" onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="btn-primary" data-testid="novo-material-salvar" disabled={salvando}>
          {salvando ? 'Salvando…' : 'Salvar material'}
        </button>
      </div>
    </form>
  );
}

const NovoMaterialModal = ({ aberto, onSalvo, onFechar }) => {
  const janelaRef = useRef(null);
  const onFecharRef = useRef(onFechar);
  onFecharRef.current = onFechar;
  // Lido no RENDER que abre a janela (o efeito do formulário, filho, já moveu o foco para a família).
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
    <div className="fornecedor-modal-overlay" data-testid="novo-material-modal-fundo">
      <div
        ref={janelaRef}
        className="fornecedor-modal"
        style={{ maxWidth: 560 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="novo-material-modal-titulo"
        data-testid="novo-material-modal"
      >
        <div className="fornecedor-modal-topo">
          <h2 id="novo-material-modal-titulo">Novo material</h2>
          <button type="button" className="fornecedor-modal-fechar" onClick={onFechar} aria-label="Fechar">×</button>
        </div>
        <div className="fornecedor-modal-corpo">
          <FormNovoMaterial onSalvo={onSalvo} onCancelar={onFechar} />
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default NovoMaterialModal;
