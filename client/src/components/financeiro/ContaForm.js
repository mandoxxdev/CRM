import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { FiArrowLeft, FiSave } from 'react-icons/fi';
import api from '../../services/api';
import { formatarMoedaBR, lerValorBR } from '../../utils/moeda';
import { fraseDoErro } from './tiposDeConta';
import '../compras/FornecedorForm.css';

/**
 * Financeiro 1 (RN-F1.01 a 04, 08, 09) — o formulario de conta a pagar e a receber (o mesmo, com o cliente no lugar do fornecedor).
 *
 * O fornecedor, o cliente e a categoria sao texto com SUGESTAO: escolher um nome nao liga ao cadastro nem cria um (o cadastro de fornecedor e
 * do Compras). O valor e digitado livre, no formato brasileiro, e aparece formatado ao sair do campo. Quem decide e o servidor: as frases
 * daqui sao as mesmas dele, so para nao ir ate la. O que a regra trava (nota, baixa) aparece travado, com o motivo.
 */
const VAZIA = { descricao: '', pessoa: '', valor: '', data_vencimento: '', categoria: '', observacoes: '' };

const ContaForm = ({ tipo, id, onSalvo, onFechar }) => {
  const editando = Boolean(id);
  const [campos, setCampos] = useState(VAZIA);
  const [original, setOriginal] = useState(null);
  const [sugestoes, setSugestoes] = useState({ nomes: [], categorias: [] });
  const [carregando, setCarregando] = useState(editando);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const enviandoRef = useRef(false);

  useEffect(() => {
    let vale = true;
    api.get(`/financeiro/${tipo.rota}/sugestoes`)
      .then((r) => { if (vale && r.data) setSugestoes({ nomes: r.data.nomes || [], categorias: r.data.categorias || [] }); })
      .catch(() => {}); // sem sugestao, o campo continua texto livre
    if (editando) {
      api.get(`/financeiro/${tipo.rota}/${id}`)
        .then(({ data: c }) => {
          if (!vale) return;
          setOriginal(c);
          setCampos({
            descricao: c.descricao || '', pessoa: c[tipo.pessoa] || '', valor: formatarMoedaBR(c.valor),
            data_vencimento: String(c.data_vencimento || '').slice(0, 10), categoria: c.categoria || '', observacoes: c.observacoes || '',
          });
        })
        .catch((e) => { if (vale) setErro(fraseDoErro(e, 'Não foi possível abrir a conta.')); })
        .finally(() => { if (vale) setCarregando(false); });
    }
    return () => { vale = false; };
  }, [tipo, id, editando]);

  const mudar = (campo) => (e) => { const v = e.target.value; setCampos((c) => ({ ...c, [campo]: v })); };
  const quitada = Boolean(original) && original.status === tipo.quitado;
  // Etapa 378: a parcial tambem trava valor e vencimento (B1825 enquanto houver pagamento)
  const comBaixa = quitada || (Boolean(original) && Number(original.pagamentos_qtd) > 0);
  const deNota = Boolean(original && original.de_nota);

  const salvar = async (e) => {
    e.preventDefault();
    if (enviandoRef.current) return; // dois cliques seguidos criariam duas contas
    const corpo = { descricao: campos.descricao.trim(), categoria: campos.categoria.trim(), observacoes: campos.observacoes.trim() };
    if (!corpo.descricao) { setErro('Informe a descrição da conta.'); return; }
    if (!deNota) corpo[tipo.pessoa] = campos.pessoa.trim();
    if (!deNota && !comBaixa) {
      const valor = lerValorBR(campos.valor);
      if (!campos.valor.trim() || valor === 0) { setErro('Informe um valor maior que zero.'); return; }
      if (valor === null) { setErro('Valor inválido. Digite como 1.500,00.'); return; }
      corpo.valor = valor;
    }
    if (!comBaixa) {
      if (!campos.data_vencimento) { setErro('Informe a data de vencimento.'); return; }
      corpo.data_vencimento = campos.data_vencimento;
    }
    if (editando) corpo.updated_at = original.updated_at;
    setErro('');
    enviandoRef.current = true;
    setSalvando(true);
    try {
      const { data } = editando
        ? await api.put(`/financeiro/${tipo.rota}/${id}`, corpo)
        : await api.post(`/financeiro/${tipo.rota}`, corpo);
      toast.success(editando ? 'Conta alterada.' : 'Conta criada.');
      onSalvo(data);
    } catch (err) {
      setErro(fraseDoErro(err));
      enviandoRef.current = false;
      setSalvando(false);
    }
  };

  const titulo = `${editando ? 'Editar' : 'Nova'} ${tipo.nome}`;
  const cabecalho = (
    <div className="fornecedor-form-topo">
      <div>
        <button type="button" className="fornecedor-form-voltar" onClick={onFechar}><FiArrowLeft /> Voltar para a lista</button>
        <h1>{titulo}</h1>
      </div>
    </div>
  );
  if (carregando) return <div className="fornecedor-form-page">{cabecalho}<div className="fornecedor-form-carregando">Carregando a conta...</div></div>;
  if (editando && !original) return <div className="fornecedor-form-page">{cabecalho}<p className="fornecedor-form-erro" role="alert">{erro}</p></div>;

  return (
    <div className="fornecedor-form-page">
      {cabecalho}
      <form className="fornecedor-form" onSubmit={salvar} noValidate data-testid="conta-form">
        {erro && <p className="fornecedor-form-erro" role="alert">{erro}</p>}
        <div className="form-section">
          <h2>Dados da conta</h2>
          {deNota && <p className="conta-form-aviso">Conta gerada por nota fiscal: o valor e o fornecedor vêm da nota e não mudam aqui.</p>}
          {comBaixa && <p className="conta-form-aviso">{quitada
            ? `Esta conta já está ${tipo.feita}. Para mudar o valor ou o vencimento, desfaça a baixa na lista.`
            : `Esta conta já tem ${tipo.lancamento} lançado. Para mudar o valor ou o vencimento, desfaça os ${tipo.lancamento}s na janela ${tipo.acao}.`}</p>}
          <div className="form-grid">
            <div className="form-group span-2">
              <label htmlFor="conta-descricao">Descrição <span className="obrigatorio">*</span></label>
              <input id="conta-descricao" type="text" maxLength={255} value={campos.descricao} onChange={mudar('descricao')} autoFocus />
            </div>
            <div className="form-group">
              <label htmlFor="conta-pessoa">{tipo.rotuloPessoa}</label>
              <input id="conta-pessoa" type="text" maxLength={255} list="conta-pessoas" autoComplete="off" value={campos.pessoa} onChange={mudar('pessoa')} disabled={deNota} />
              <datalist id="conta-pessoas">{sugestoes.nomes.map((n) => <option key={n} value={n} />)}</datalist>
            </div>
            <div className="form-group">
              <label htmlFor="conta-valor">Valor (R$) <span className="obrigatorio">*</span></label>
              <input
                id="conta-valor"
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                autoComplete="off"
                value={campos.valor}
                onChange={mudar('valor')}
                onBlur={() => { const v = lerValorBR(campos.valor); if (campos.valor.trim() && v !== null) setCampos((c) => ({ ...c, valor: formatarMoedaBR(v) })); }}
                disabled={deNota || comBaixa}
              />
            </div>
            <div className="form-group">
              <label htmlFor="conta-vencimento">Vencimento <span className="obrigatorio">*</span></label>
              <input id="conta-vencimento" type="date" min="2000-01-01" max="2100-12-31" value={campos.data_vencimento} onChange={mudar('data_vencimento')} disabled={comBaixa} />
            </div>
            <div className="form-group">
              <label htmlFor="conta-categoria">Categoria</label>
              <input id="conta-categoria" type="text" maxLength={100} list="conta-categorias" autoComplete="off" value={campos.categoria} onChange={mudar('categoria')} />
              <datalist id="conta-categorias">{sugestoes.categorias.map((n) => <option key={n} value={n} />)}</datalist>
            </div>
            <div className="form-group span-2">
              <label htmlFor="conta-observacoes">Observações</label>
              <textarea id="conta-observacoes" rows={3} maxLength={2000} value={campos.observacoes} onChange={mudar('observacoes')} />
            </div>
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

export default ContaForm;
