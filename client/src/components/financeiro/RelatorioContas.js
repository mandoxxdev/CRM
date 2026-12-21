import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { FiChevronDown, FiChevronRight, FiDownload } from 'react-icons/fi';
import api from '../../services/api';
import { formatDateBR } from '../../utils/formatDate';
import { TIPOS_DE_CONTA, formatarReais, fraseDoErro } from './tiposDeConta';
import { exportarRelatorioDeContas } from './planilhas';

/**
 * Financeiro 2 (RN-F2.09 a 12) — o relatorio de contas a pagar e a receber: grupos com subtotal, que abrem para mostrar as contas. As contas
 * e os totais sao do servidor (server/services/financeiro/relatorio.js); aqui so se escolhe, mostra e exporta o que esta na tela.
 */
const dia = (v) => (v ? formatDateBR(v) : '-');
const contagem = (n) => `${n} ${n === 1 ? 'conta' : 'contas'}`;
const NOME_DA_CLASSE = { vencida: 'vencida', a_vencer: 'a vencer', cancelada: 'cancelada' };

const RelatorioContas = () => {
  const [rota, setRota] = useState('contas-pagar');
  const [filtros, setFiltros] = useState({ agrupar: 'pessoa', situacao: 'aberto', de: '', ate: '' });
  const [relatorio, setRelatorio] = useState(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [abertos, setAbertos] = useState([]);
  const cargaRef = useRef(0);
  const t = TIPOS_DE_CONTA[rota];

  useEffect(() => {
    const carga = ++cargaRef.current; // a resposta de um filtro ja trocado nao cobre a nova
    setCarregando(true);
    setErro('');
    setAbertos([]);
    api.get(`/financeiro/relatorios/${rota}`, { params: filtros })
      .then((r) => { if (carga === cargaRef.current) setRelatorio(r.data); })
      .catch((e) => { if (carga === cargaRef.current) { setRelatorio(null); setErro(fraseDoErro(e, 'Não foi possível montar o relatório. Tente novamente.')); } })
      .finally(() => { if (carga === cargaRef.current) setCarregando(false); });
    return () => { cargaRef.current += 1; };
  }, [rota, filtros]);

  const mudar = (campo) => (e) => { const v = e.target.value; setFiltros((f) => ({ ...f, [campo]: v })); };
  const alternar = (nome) => setAbertos((a) => (a.includes(nome) ? a.filter((x) => x !== nome) : [...a, nome]));
  const temContas = !carregando && Boolean(relatorio) && relatorio.totais.quantidade > 0;
  const plural = `${t.feita[0].toUpperCase()}${t.feita.slice(1)}s`; // Pagas / Recebidas

  const exportar = () => {
    try {
      exportarRelatorioDeContas(relatorio, t);
      toast.success('Relatório exportado.');
    } catch (e) {
      toast.error('Não foi possível gerar a planilha.');
    }
  };

  const seletor = (id, rotulo, valor, onChange, opcoes) => (
    <div className="relatorio-filtro">
      <label htmlFor={id}>{rotulo}</label>
      <select id={id} className="filter-select" value={valor} onChange={onChange}>
        {opcoes.map(([v, texto]) => <option key={v} value={v}>{texto}</option>)}
      </select>
    </div>
  );
  const cartao = (rotulo, valor) => (
    <div className="summary-card">
      <div>
        <div className="summary-label">{rotulo}</div>
        <div className="summary-value">{formatarReais(valor)}</div>
      </div>
    </div>
  );

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Relatórios Financeiros</h1>
          <p>Contas a pagar e a receber, em grupos com subtotal</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn-secondary" onClick={exportar} disabled={!temContas}><FiDownload /> Exportar Excel</button>
        </div>
      </div>

      <div className="relatorio-filtros">
        {seletor('rel-tipo', 'Relatório', rota, (e) => setRota(e.target.value), [['contas-pagar', 'Contas a pagar'], ['contas-receber', 'Contas a receber']])}
        {seletor('rel-agrupar', 'Agrupar por', filtros.agrupar, mudar('agrupar'), [['pessoa', t.rotuloPessoa], ['vencimento', 'Vencimento'], ['categoria', 'Categoria']])}
        {seletor('rel-situacao', 'Situação', filtros.situacao, mudar('situacao'),
          [['aberto', 'Em aberto'], ['vencidas', 'Vencidas'], ['a_vencer', 'A vencer'], ['baixadas', plural], ['canceladas', 'Canceladas'], ['todas', 'Todas, menos canceladas']])}
        <div className="relatorio-filtro">
          <label htmlFor="rel-de">Vencimento de</label>
          <input id="rel-de" type="date" min="2000-01-01" max="2100-12-31" value={filtros.de} onChange={mudar('de')} />
        </div>
        <div className="relatorio-filtro">
          <label htmlFor="rel-ate">até</label>
          <input id="rel-ate" type="date" min="2000-01-01" max="2100-12-31" value={filtros.ate} onChange={mudar('ate')} />
        </div>
      </div>

      {erro && <p className="conta-form-aviso" role="alert">{erro}</p>}
      {carregando && <p className="no-data">Carregando o relatório...</p>}
      {!carregando && relatorio && (
        <>
          <div className="financial-summary">
            {cartao(`Total (${contagem(relatorio.totais.quantidade)})`, relatorio.totais.total)}
            {['aberto', 'todas'].includes(relatorio.situacao) && cartao('Vencidas', relatorio.totais.vencidas)}
            {['aberto', 'todas'].includes(relatorio.situacao) && cartao('A vencer', relatorio.totais.a_vencer)}
            {relatorio.situacao === 'todas' && cartao(plural, relatorio.totais.baixadas)}
            {relatorio.totais.valor_pago > 0 && relatorio.situacao !== 'canceladas' && cartao(`${t.total} (com juros e desconto)`, relatorio.totais.valor_pago)}
          </div>
          {!temContas && <p className="no-data">Nenhuma conta com estes filtros.</p>}
          {relatorio.grupos.map((g) => {
            const aberto = abertos.includes(g.nome);
            return (
              <section key={g.nome} className="relatorio-grupo">
                <button type="button" className="relatorio-grupo-titulo" aria-expanded={aberto} onClick={() => alternar(g.nome)}>
                  {aberto ? <FiChevronDown /> : <FiChevronRight />}
                  <span className="relatorio-grupo-nome">{g.nome}</span>
                  <span>{contagem(g.quantidade)}</span>
                  <strong>{formatarReais(g.total)}</strong>
                </button>
                {aberto && (
                  <div className="table-container">
                    <table className="data-table">
                      <thead>
                        <tr><th>Descrição</th><th>{t.rotuloPessoa}</th><th>Vencimento</th><th>Categoria</th><th>Situação</th><th>Valor</th></tr>
                      </thead>
                      <tbody>
                        {g.contas.map((c) => (
                          <tr key={c.id}>
                            <td><strong>{c.descricao}</strong></td>
                            <td>{c.pessoa || '-'}</td>
                            <td>{dia(c.data_vencimento)}</td>
                            <td>{c.categoria || '-'}</td>
                            <td>
                              {c.classe === 'baixada' ? `${t.feita} em ${dia(c.data_baixa)}` : NOME_DA_CLASSE[c.classe]}
                              {c.classe !== 'baixada' && Number(c.pago) > 0 && <span className="conta-falta">{`falta ${formatarReais(c.falta)}`}</span>}
                            </td>
                            <td><strong>{formatarReais(c.valor)}</strong></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            );
          })}
        </>
      )}
    </>
  );
};

export default RelatorioContas;
