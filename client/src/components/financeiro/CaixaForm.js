import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { FiArrowLeft, FiSave } from 'react-icons/fi';
import api from '../../services/api';
import { formatarMoedaBR, lerSaldoBR, lerValorBR } from '../../utils/moeda';
import { hojeLocalISO } from '../../utils/dataLocal';
import { fraseDoErro } from './tiposDeConta';
import '../compras/FornecedorForm.css';

/**
 * Financeiro 2 (RN-F2.06 a 08) — o formulario do fluxo de caixa e o da conta bancaria, no molde do ContaForm. Os campos vem de
 * tiposDeCaixa.js. O valor e digitado livre, no formato brasileiro; o saldo aceita o sinal de menos. Quem decide e o servidor.
 */
const EM_DINHEIRO = { valor: lerValorBR, saldo: lerSaldoBR };

const CaixaForm = ({ tipo, id, onSalvo, onFechar }) => {
  const editando = Boolean(id);
  const [campos, setCampos] = useState(() => Object.fromEntries(tipo.campos.map((c) => [c.nome, c.tipo === 'data' ? hojeLocalISO() : ''])));
  const [original, setOriginal] = useState(null);
  const [sugestoes, setSugestoes] = useState({});
  const [carregando, setCarregando] = useState(editando);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const enviandoRef = useRef(false);

  useEffect(() => {
    let vale = true;
    if (tipo.campos.some((c) => c.sugestoes)) {
      api.get(`/financeiro/${tipo.rota}/sugestoes`).then((r) => { if (vale) setSugestoes(r.data || {}); }).catch(() => {}); // sem sugestao, texto livre
    }
    if (editando) {
      api.get(`/financeiro/${tipo.rota}/${id}`)
        .then(({ data }) => {
          if (!vale) return;
          setOriginal(data);
          setCampos(Object.fromEntries(tipo.campos.map(({ nome, tipo: t }) => {
            if (EM_DINHEIRO[t]) return [nome, formatarMoedaBR(data[nome] || 0)];
            return [nome, t === 'data' ? String(data[nome] || '').slice(0, 10) : data[nome] || ''];
          })));
        })
        .catch((e) => { if (vale) setErro(fraseDoErro(e, tipo.falhaAoAbrir)); })
        .finally(() => { if (vale) setCarregando(false); });
    }
    return () => { vale = false; };
  }, [tipo, id, editando]);

  const mudar = (nome, valor) => setCampos((c) => ({ ...c, [nome]: valor }));

  /** O corpo para o servidor, ou `{ falta }` com a frase do primeiro campo que nao serve. */
  const lerCampos = () => {
    const corpo = {};
    for (const c of tipo.campos) {
      const texto = String(campos[c.nome]).trim();
      if (!texto && c.falta) return { falta: c.falta };
      const ler = EM_DINHEIRO[c.tipo];
      corpo[c.nome] = ler ? ler(texto) : texto;
      if (corpo[c.nome] === null) return { falta: 'Valor inválido. Digite como 1.500,00.' };
      if (c.tipo === 'valor' && corpo[c.nome] === 0) return { falta: c.falta };
    }
    return { corpo };
  };

  const salvar = async (e) => {
    e.preventDefault();
    if (enviandoRef.current) return; // dois cliques seguidos criariam dois
    const { corpo, falta } = lerCampos();
    if (falta) { setErro(falta); return; }
    if (editando) corpo.updated_at = original.updated_at;
    setErro('');
    enviandoRef.current = true;
    setSalvando(true);
    try {
      const { data } = editando
        ? await api.put(`/financeiro/${tipo.rota}/${id}`, corpo)
        : await api.post(`/financeiro/${tipo.rota}`, corpo);
      toast.success(editando ? tipo.alterado : tipo.criado);
      onSalvo(data);
    } catch (err) {
      setErro(fraseDoErro(err));
      enviandoRef.current = false;
      setSalvando(false);
    }
  };

  const controle = (c, i) => {
    const comum = { id: `caixa-${c.nome}`, value: campos[c.nome], onChange: (e) => mudar(c.nome, e.target.value), autoFocus: i === 0 };
    if (c.tipo === 'data') return <input type="date" min="2000-01-01" max="2100-12-31" {...comum} />;
    if (c.tipo === 'longo') return <textarea rows={3} maxLength={c.max} {...comum} />;
    if (c.tipo === 'escolha') {
      return (
        <select {...comum}>
          <option value="">Escolha...</option>
          {c.opcoes.map(([v, rotulo]) => <option key={v} value={v}>{rotulo}</option>)}
        </select>
      );
    }
    if (EM_DINHEIRO[c.tipo]) {
      const formatar = () => { const v = EM_DINHEIRO[c.tipo](campos[c.nome]); if (v !== null) mudar(c.nome, formatarMoedaBR(v)); };
      // o teclado numerico do celular nao tem o sinal de menos: no saldo, o de texto
      return <input type="text" inputMode={c.tipo === 'saldo' ? 'text' : 'decimal'} placeholder="0,00" autoComplete="off" onBlur={formatar} {...comum} />;
    }
    const opcoes = c.opcoesFixas || sugestoes[c.sugestoes] || [];
    return (
      <>
        <input type="text" maxLength={c.max} autoComplete="off" list={opcoes.length ? `caixa-${c.nome}-opcoes` : undefined} {...comum} />
        {opcoes.length > 0 && <datalist id={`caixa-${c.nome}-opcoes`}>{opcoes.map((o) => <option key={o} value={o} />)}</datalist>}
      </>
    );
  };

  const cabecalho = (
    <div className="fornecedor-form-topo">
      <div>
        <button type="button" className="fornecedor-form-voltar" onClick={onFechar}><FiArrowLeft /> Voltar para a lista</button>
        <h1>{editando ? tipo.editar : tipo.novo}</h1>
      </div>
    </div>
  );
  if (carregando) return <div className="fornecedor-form-page">{cabecalho}<div className="fornecedor-form-carregando">Carregando...</div></div>;
  if (editando && !original) return <div className="fornecedor-form-page">{cabecalho}<p className="fornecedor-form-erro" role="alert">{erro}</p></div>;

  return (
    <div className="fornecedor-form-page">
      {cabecalho}
      <form className="fornecedor-form" onSubmit={salvar} noValidate data-testid="caixa-form">
        {erro && <p className="fornecedor-form-erro" role="alert">{erro}</p>}
        <div className="form-section">
          <h2>{tipo.secao}</h2>
          <div className="form-grid">
            {tipo.campos.map((c, i) => (
              <div key={c.nome} className={`form-group${c.largo ? ' span-2' : ''}`}>
                <label htmlFor={`caixa-${c.nome}`}>{c.rotulo}{c.falta && <span className="obrigatorio"> *</span>}</label>
                {controle(c, i)}
                {c.ajuda && <small className="caixa-form-ajuda">{c.ajuda}</small>}
              </div>
            ))}
          </div>
        </div>
        <div className="form-actions">
          <button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button>
          <button type="submit" className="btn-primary" disabled={salvando}><FiSave /> {salvando ? 'Salvando...' : 'Salvar'}</button>
        </div>
      </form>
    </div>
  );
};

export default CaixaForm;
