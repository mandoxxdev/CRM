import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { toast } from 'react-toastify';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell
} from 'recharts';
import {
  FiPlus, FiSearch, FiEdit, FiTrash2, FiDownload, FiCheck, FiRotateCcw,
  FiDollarSign, FiTrendingUp, FiTrendingDown, FiCreditCard,
  FiFilter, FiCalendar, FiArrowDown, FiArrowUp
} from 'react-icons/fi';
import { exportToExcel } from '../utils/exportExcel';
import { formatDateBR } from '../utils/formatDate';
import { hojeLocalISO } from '../utils/dataLocal';
import { SkeletonTable } from './SkeletonLoader';
import ContaForm from './financeiro/ContaForm';
import BaixaModal from './financeiro/BaixaModal';
import CaixaForm from './financeiro/CaixaForm';
import RelatorioContas from './financeiro/RelatorioContas';
import { TIPOS_DE_CAIXA } from './financeiro/tiposDeCaixa';
import { exportarFluxoDeCaixa, exportarPainel } from './financeiro/planilhas';
import { TIPOS_DE_CONTA, fraseDoErro, faltaDa, pagoDa, pagamentosDa, reaisNaFrase } from './financeiro/tiposDeConta';
import './Financeiro.css';
import './Loading.css';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
/** Eixo do grafico em mil: 2500 vira "2,5k" (antes "2k" duas vezes, porque arredondava 1500 e 2500 para inteiro); abaixo de mil, o numero. */
export const eixoEmMil = (v) => {
  const n = Number(v) || 0;
  if (Math.abs(n) < 1000) return String(Math.round(n));
  return `${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}k`;
};

const TITULOS_DA_SECAO = {
  contas_pagar: ['Contas a Pagar', 'O que a empresa tem para pagar, o que já foi pago e o que venceu'],
  contas_receber: ['Contas a Receber', 'O que a empresa tem para receber, o que já entrou e o que venceu'],
  fluxo_caixa: ['Fluxo de Caixa', 'Entradas e saídas lançadas no caixa'],
  bancos: ['Conciliação Bancária', 'Contas bancárias e saldos'],
};
const CORES_PIZZA = ['#2196F3', '#4CAF50', '#FF9800', '#f44336', '#9C27B0', '#00BCD4'];

/** O primeiro vencimento que a lista mostra no periodo escolhido (a mesma conta do servidor); sem corte -> null. */
const inicioDoPeriodo = (periodo) => {
  const hoje = hojeLocalISO();
  if (periodo === 'mes') return `${hoje.slice(0, 7)}-01`;
  if (periodo === 'trimestre') return `${hoje.slice(0, 4)}-${String(Math.floor((Number(hoje.slice(5, 7)) - 1) / 3) * 3 + 1).padStart(2, '0')}-01`;
  if (periodo === 'ano') return `${hoje.slice(0, 4)}-01-01`;
  return null;
};

const Financeiro = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const now = new Date();

  const getActiveSection = () => {
    const path = location.pathname;
    if (path.includes('/dashboard')) return 'dashboard';
    if (path.includes('/relatorios')) return 'relatorios';
    if (path.includes('/contas-pagar')) return 'contas_pagar';
    if (path.includes('/contas-receber')) return 'contas_receber';
    if (path.includes('/fluxo-caixa')) return 'fluxo_caixa';
    if (path.includes('/bancos')) return 'bancos';
    return 'dashboard';
  };

  const activeSection = getActiveSection();
  // Financeiro 1: o formulario da conta (…/contas-pagar/nova, …/contas-pagar/editar/12) abre no lugar da lista, com esta tela montada — a
  // busca e os filtros continuam como estavam ao voltar.
  const rotaDoForm = /\/(contas-pagar|contas-receber)\/(?:nova|editar\/(\d+))\/?$/.exec(location.pathname);
  const rotaDoCaixa = /\/(fluxo-caixa|bancos)\/(?:novo|editar\/(\d+))\/?$/.exec(location.pathname); // Financeiro 2: o mesmo no fluxo de caixa e nos bancos
  const emFormulario = Boolean(rotaDoForm || rotaDoCaixa);
  const [contasPagar, setContasPagar] = useState([]);
  const [contasReceber, setContasReceber] = useState([]);
  const [fluxoCaixa, setFluxoCaixa] = useState([]);
  const [bancos, setBancos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPeriodo, setFilterPeriodo] = useState('mes');
  const [baixa, setBaixa] = useState(null); // { tipo, conta } com a janela Pagar/Receber aberta
  const cargaRef = useRef(0);
  const [dashboardData, setDashboardData] = useState(null);
  const [dashboardMes, setDashboardMes] = useState(now.getMonth() + 1);
  const [dashboardAno, setDashboardAno] = useState(now.getFullYear());

  useEffect(() => {
    if (location.pathname === '/financeiro' || location.pathname === '/financeiro/') {
      navigate('/financeiro/dashboard', { replace: true });
    }
  }, [location.pathname, navigate]);

  useEffect(() => {
    if (activeSection === 'dashboard') loadDashboard();
  }, [activeSection, dashboardMes, dashboardAno]);

  useEffect(() => {
    if (activeSection !== 'dashboard' && activeSection !== 'relatorios' && !emFormulario) loadData();
  }, [activeSection, search, filterStatus, filterPeriodo, emFormulario]);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.get('/financeiro/dashboard', { params: { mes: dashboardMes, ano: dashboardAno } });
      setDashboardData(res.data);
    } catch (e) {
      console.error(e);
      toast.error('Erro ao carregar painel financeiro');
      setDashboardData(null);
    } finally {
      setLoading(false);
    }
  };

  const loadData = async () => {
    const carga = ++cargaRef.current; // a resposta de um filtro ja trocado, ou de antes da baixa, nao cobre a nova
    setLoading(true);
    try {
      switch (activeSection) {
        case 'contas_pagar':
          const contasPagarRes = await api.get('/financeiro/contas-pagar', {
            params: { search, status: filterStatus, periodo: filterPeriodo }
          });
          if (carga === cargaRef.current) setContasPagar(contasPagarRes.data || []);
          break;
        case 'contas_receber':
          const contasReceberRes = await api.get('/financeiro/contas-receber', {
            params: { search, status: filterStatus, periodo: filterPeriodo }
          });
          if (carga === cargaRef.current) setContasReceber(contasReceberRes.data || []);
          break;
        case 'fluxo_caixa':
          const fluxoRes = await api.get('/financeiro/fluxo-caixa', {
            params: { periodo: filterPeriodo }
          });
          if (carga === cargaRef.current) setFluxoCaixa(fluxoRes.data || []);
          break;
        case 'bancos':
          const bancosRes = await api.get('/financeiro/bancos', {
            params: { search }
          });
          if (carga === cargaRef.current) setBancos(bancosRes.data || []);
          break;
      }
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
      toast.error('Erro ao carregar dados');
    } finally {
      if (carga === cargaRef.current) setLoading(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value || 0);
  };

  // Etapa 164 (RN-164.09, B1050): a data sem hora (AAAA-MM-DD) e lida como LOCAL — o `new Date('AAAA-MM-DD')` e a meia-noite UTC, e no
  // Brasil o toLocaleDateString mostrava a vespera. Vazio continua `-`.
  const formatDate = (date) => {
    if (!date) return '-';
    return formatDateBR(date);
  };

  // Etapa 358 (C411, RN-358.03, B1769): a situacao vem do servidor (`situacao`: 'vencido' = pendente com vencimento antes do hoje de
  // Brasilia, calculada na consulta, nunca gravada). Sem ela (servidor antigo), o status gravado, como antes.
  const situacaoDa = (conta) => conta.situacao || conta.status || 'pendente';

  const getStatusColor = (status) => {
    const colors = {
      'pago': '#2ecc71',
      'pendente': '#f39c12',
      'vencido': '#e74c3c',
      'recebido': '#2ecc71',
      'cancelado': '#95a5a6',
      'parcial': '#3498db'
    };
    return colors[status] || '#95a5a6';
  };

  const handleDelete = async (id, tipo, conta) => {
    const t = TIPOS_DE_CONTA[tipo];
    if (t && conta.status === t.quitado) {
      toast.error(`Esta conta já está ${t.feita}. Desfaça a baixa antes de excluir.`);
      return;
    }
    if (t && pagamentosDa(conta, t) > 0) { // Etapa 378: a parcial tambem (B1825 enquanto houver pagamento)
      toast.error(`Esta conta já tem ${t.lancamento} lançado. Desfaça os ${t.lancamento}s antes de excluir.`);
      return;
    }
    if (window.confirm(t ? `Excluir a conta "${conta.descricao}", de ${formatCurrency(conta.valor)}?` : 'Tem certeza que deseja excluir este item?')) {
      try {
        await api.delete(`/financeiro/${tipo}/${id}`);
        toast.success('Item excluído com sucesso');
      } catch (error) {
        toast.error(fraseDoErro(error, 'Erro ao excluir item'));
      }
      loadData();
    }
  };

  /** Etapa 378: desfaz o ULTIMO pagamento. Com um so e a conta quitada, a pergunta de antes; os outros, na janela Pagar/Receber. */
  const desfazerBaixa = async (t, conta) => {
    const qtd = pagamentosDa(conta, t);
    const pergunta = conta.status === t.quitado && qtd <= 1
      ? `Desfazer a baixa de "${conta.descricao}"? A conta volta a ficar em aberto e a ${t.data} é apagada.`
      : `Desfazer o último ${t.lancamento} de "${conta.descricao}"? ${qtd > 1 ? 'Os outros continuam lançados.' : 'A conta volta a ficar em aberto.'}`;
    if (!window.confirm(pergunta)) return;
    try {
      // Etapa 385 (RN-385.03): o pagamento que a lista mostrava — se outro entrou depois, o servidor recusa (409) em vez de desfazer o novo
      if ('ultimo_pagamento_id' in conta) await api.post(`/financeiro/${t.rota}/${conta.id}/desfazer-baixa`, { ultimo_pagamento_id: conta.ultimo_pagamento_id ?? null });
      else await api.post(`/financeiro/${t.rota}/${conta.id}/desfazer-baixa`);
      toast.success('Baixa desfeita.');
    } catch (error) {
      toast.error(fraseDoErro(error));
    }
    loadData();
  };

  /** Pagar/Receber na conta em aberto (a parcial inclusive); Desfazer baixa na que ja tem pagamento; nada na cancelada. */
  const botaoDaBaixa = (t, conta) => {
    const desfazer = (
      <button type="button" className="btn-baixa btn-baixa-desfazer btn-acao-texto" onClick={() => desfazerBaixa(t, conta)}>
        <FiRotateCcw /> Desfazer baixa
      </button>
    );
    if (conta.status === t.quitado) return desfazer;
    if (conta.status === 'cancelado') return null;
    return (
      <>
        <button type="button" className="btn-baixa btn-acao-texto" onClick={() => setBaixa({ tipo: t, conta })}>
          <FiCheck /> {t.acao}
        </button>
        {pagamentosDa(conta, t) > 0 && desfazer}
      </>
    );
  };

  /** O valor da conta e, na parcial, quanto falta. */
  const celulaDoValor = (t, conta) => {
    const falta = faltaDa(conta, t);
    const parcial = pagoDa(conta, t) > 0 && falta > 0;
    return (
      <td>
        <strong>{formatCurrency(conta.valor)}</strong>
        {parcial && <span className="conta-falta">{`falta ${formatCurrency(falta)}`}</span>}
      </td>
    );
  };

  const handleExportExcel = () => {
    try {
      if (activeSection === 'fluxo_caixa') {
        if (!fluxoCaixa.length) { toast.info('Não há lançamentos para exportar no período escolhido.'); return; }
        exportarFluxoDeCaixa(fluxoCaixa);
        toast.success('Exportação realizada com sucesso!');
        return;
      }
      let dadosExport = [];
      let nomeArquivo = '';

      switch (activeSection) {
        case 'contas_pagar':
          dadosExport = contasPagar.map(c => ({
            'Descrição': c.descricao,
            'Fornecedor': c.fornecedor || '',
            'Valor': formatCurrency(c.valor),
            'Vencimento': formatDate(c.data_vencimento),
            'Pagamento': formatDate(c.data_pagamento),
            'Pago': formatCurrency(pagoDa(c, TIPOS_DE_CONTA['contas-pagar'])),
            'Falta': formatCurrency(faltaDa(c, TIPOS_DE_CONTA['contas-pagar'])),
            'Status': situacaoDa(c)
          }));
          nomeArquivo = 'contas_pagar';
          break;
        case 'contas_receber':
          dadosExport = contasReceber.map(c => ({
            'Descrição': c.descricao,
            'Cliente': c.cliente || '',
            'Valor': formatCurrency(c.valor),
            'Vencimento': formatDate(c.data_vencimento),
            'Recebimento': formatDate(c.data_recebimento),
            'Recebido': formatCurrency(pagoDa(c, TIPOS_DE_CONTA['contas-receber'])),
            'Falta': formatCurrency(faltaDa(c, TIPOS_DE_CONTA['contas-receber'])),
            'Status': situacaoDa(c)
          }));
          nomeArquivo = 'contas_receber';
          break;
        case 'bancos':
          dadosExport = bancos.map(b => ({
            'Nome': b.nome,
            'Banco': b.banco || '',
            'Agência': b.agencia || '',
            'Conta': b.conta || '',
            'Saldo': formatCurrency(b.saldo),
            'Tipo': b.tipo || ''
          }));
          nomeArquivo = 'bancos';
          break;
      }

      exportToExcel(dadosExport, nomeArquivo, nomeArquivo);
      toast.success('Exportação realizada com sucesso!');
    } catch (error) {
      toast.error('Erro ao exportar dados');
    }
  };

  const calcularTotal = (items, campo = 'valor') => {
    return items.reduce((total, item) => total + (parseFloat(item[campo]) || 0), 0);
  };

  const renderContasPagar = () => {
    // Etapa 378: pendente e vencido somam o que FALTA (a parcial entra com o resto); pago, o principal ja pago (a parcial inclusive)
    const tp = TIPOS_DE_CONTA['contas-pagar'];
    const somar = (lista, fn) => lista.reduce((s, c) => s + Math.round(fn(c, tp) * 100), 0) / 100;
    const totalPendente = somar(contasPagar.filter(c => ['pendente', 'parcial'].includes(situacaoDa(c))), faltaDa);
    const totalPago = somar(contasPagar, pagoDa);
    const totalVencido = somar(contasPagar.filter(c => situacaoDa(c) === 'vencido'), faltaDa);

    return (
      <>
        <div className="financial-summary">
          <div className="summary-card">
            <div className="summary-icon" style={{ background: 'rgba(243, 156, 18, 0.1)', color: '#f39c12' }}>
              <FiTrendingDown />
            </div>
            <div>
              <div className="summary-label">Pendente</div>
              <div className="summary-value">{formatCurrency(totalPendente)}</div>
            </div>
          </div>
          <div className="summary-card">
            <div className="summary-icon" style={{ background: 'rgba(46, 204, 113, 0.1)', color: '#2ecc71' }}>
              <FiTrendingUp />
            </div>
            <div>
              <div className="summary-label">Pago</div>
              <div className="summary-value">{formatCurrency(totalPago)}</div>
            </div>
          </div>
          <div className="summary-card">
            <div className="summary-icon" style={{ background: 'rgba(231, 76, 60, 0.1)', color: '#e74c3c' }}>
              <FiArrowDown />
            </div>
            <div>
              <div className="summary-label">Vencido</div>
              <div className="summary-value">{formatCurrency(totalVencido)}</div>
            </div>
          </div>
        </div>

        <div className="table-container">
          {loading ? (
            <SkeletonTable rows={5} />
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Descrição</th>
                  <th>Fornecedor</th>
                  <th>Valor</th>
                  <th>Vencimento</th>
                  <th>Pagamento</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {contasPagar.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="no-data">Nenhuma conta a pagar encontrada</td>
                  </tr>
                ) : (
                  contasPagar.map(conta => (
                    <tr key={conta.id}>
                      <td><strong>{conta.descricao}</strong></td>
                      <td>{conta.fornecedor || '-'}</td>
                      {celulaDoValor(TIPOS_DE_CONTA['contas-pagar'], conta)}
                      <td>{formatDate(conta.data_vencimento)}</td>
                      <td>{formatDate(conta.data_pagamento) || '-'}</td>
                      <td>
                        <span 
                          className="status-badge" 
                          style={{ backgroundColor: getStatusColor(situacaoDa(conta)) + '20', color: getStatusColor(situacaoDa(conta)) }}
                        >
                          {situacaoDa(conta)}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          {botaoDaBaixa(TIPOS_DE_CONTA['contas-pagar'], conta)}
                          <Link to={`/financeiro/contas-pagar/editar/${conta.id}`} className="btn-icon" title="Editar">
                            <FiEdit />
                          </Link>
                          <button
                            onClick={() => handleDelete(conta.id, 'contas-pagar', conta)}
                            className="btn-icon btn-danger"
                            title="Excluir"
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </>
    );
  };

  const renderContasReceber = () => {
    const tr = TIPOS_DE_CONTA['contas-receber'];
    const somar = (lista, fn) => lista.reduce((s, c) => s + Math.round(fn(c, tr) * 100), 0) / 100;
    const totalPendente = somar(contasReceber.filter(c => ['pendente', 'parcial'].includes(situacaoDa(c))), faltaDa);
    const totalRecebido = somar(contasReceber, pagoDa);
    const totalVencido = somar(contasReceber.filter(c => situacaoDa(c) === 'vencido'), faltaDa);

    return (
      <>
        <div className="financial-summary">
          <div className="summary-card">
            <div className="summary-icon" style={{ background: 'rgba(243, 156, 18, 0.1)', color: '#f39c12' }}>
              <FiTrendingUp />
            </div>
            <div>
              <div className="summary-label">A Receber</div>
              <div className="summary-value">{formatCurrency(totalPendente)}</div>
            </div>
          </div>
          <div className="summary-card">
            <div className="summary-icon" style={{ background: 'rgba(46, 204, 113, 0.1)', color: '#2ecc71' }}>
              <FiTrendingDown />
            </div>
            <div>
              <div className="summary-label">Recebido</div>
              <div className="summary-value">{formatCurrency(totalRecebido)}</div>
            </div>
          </div>
          <div className="summary-card">
            <div className="summary-icon" style={{ background: 'rgba(231, 76, 60, 0.1)', color: '#e74c3c' }}>
              <FiArrowUp />
            </div>
            <div>
              <div className="summary-label">Vencido</div>
              <div className="summary-value">{formatCurrency(totalVencido)}</div>
            </div>
          </div>
        </div>

        <div className="table-container">
          {loading ? (
            <SkeletonTable rows={5} />
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Descrição</th>
                  <th>Cliente</th>
                  <th>Valor</th>
                  <th>Vencimento</th>
                  <th>Recebimento</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {contasReceber.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="no-data">Nenhuma conta a receber encontrada</td>
                  </tr>
                ) : (
                  contasReceber.map(conta => (
                    <tr key={conta.id}>
                      <td><strong>{conta.descricao}</strong></td>
                      <td>{conta.cliente || '-'}</td>
                      {celulaDoValor(TIPOS_DE_CONTA['contas-receber'], conta)}
                      <td>{formatDate(conta.data_vencimento)}</td>
                      <td>{formatDate(conta.data_recebimento) || '-'}</td>
                      <td>
                        <span 
                          className="status-badge" 
                          style={{ backgroundColor: getStatusColor(situacaoDa(conta)) + '20', color: getStatusColor(situacaoDa(conta)) }}
                        >
                          {situacaoDa(conta)}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          {botaoDaBaixa(TIPOS_DE_CONTA['contas-receber'], conta)}
                          <Link to={`/financeiro/contas-receber/editar/${conta.id}`} className="btn-icon" title="Editar">
                            <FiEdit />
                          </Link>
                          <button
                            onClick={() => handleDelete(conta.id, 'contas-receber', conta)}
                            className="btn-icon btn-danger"
                            title="Excluir"
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </>
    );
  };

  const renderFluxoCaixa = () => {
    const entradas = calcularTotal(fluxoCaixa.filter(f => f.tipo === 'entrada'));
    const saidas = calcularTotal(fluxoCaixa.filter(f => f.tipo === 'saida'));
    const saldo = entradas - saidas;

    return (
      <>
        <div className="financial-summary">
          <div className="summary-card">
            <div className="summary-icon" style={{ background: 'rgba(46, 204, 113, 0.1)', color: '#2ecc71' }}>
              <FiArrowUp />
            </div>
            <div>
              <div className="summary-label">Entradas</div>
              <div className="summary-value">{formatCurrency(entradas)}</div>
            </div>
          </div>
          <div className="summary-card">
            <div className="summary-icon" style={{ background: 'rgba(231, 76, 60, 0.1)', color: '#e74c3c' }}>
              <FiArrowDown />
            </div>
            <div>
              <div className="summary-label">Saídas</div>
              <div className="summary-value">{formatCurrency(saidas)}</div>
            </div>
          </div>
          <div className="summary-card highlight">
            <div className="summary-icon" style={{ background: 'rgba(52, 152, 219, 0.1)', color: '#3498db' }}>
              <FiDollarSign />
            </div>
            <div>
              <div className="summary-label">Saldo</div>
              <div className="summary-value" style={{ color: saldo >= 0 ? '#2ecc71' : '#e74c3c' }}>
                {formatCurrency(saldo)}
              </div>
            </div>
          </div>
        </div>

        <div className="table-container">
          {loading ? (
            <SkeletonTable rows={5} />
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Descrição</th>
                  <th>Tipo</th>
                  <th>Valor</th>
                  <th>Categoria</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {fluxoCaixa.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="no-data">Nenhum registro encontrado</td>
                  </tr>
                ) : (
                  fluxoCaixa.map(registro => (
                    <tr key={registro.id}>
                      <td>{formatDate(registro.data)}</td>
                      <td><strong>{registro.descricao}</strong></td>
                      <td>
                        <span className={`tipo-badge ${registro.tipo}`}>
                          {registro.tipo === 'entrada' ? <FiArrowUp /> : <FiArrowDown />}
                          {registro.tipo === 'entrada' ? 'Entrada' : 'Saída'}
                        </span>
                      </td>
                      <td><strong style={{ color: registro.tipo === 'entrada' ? '#2ecc71' : '#e74c3c' }}>
                        {registro.tipo === 'entrada' ? '+' : '-'}{formatCurrency(Math.abs(registro.valor))}
                      </strong></td>
                      <td>{registro.categoria || '-'}</td>
                      <td>
                        <div className="action-buttons">
                          <Link to={`/financeiro/fluxo-caixa/editar/${registro.id}`} className="btn-icon" title="Editar">
                            <FiEdit />
                          </Link>
                          <button
                            onClick={() => handleDelete(registro.id, 'fluxo-caixa')}
                            className="btn-icon btn-danger"
                            title="Excluir"
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </>
    );
  };

  const renderBancos = () => (
    <div className="table-container">
      {loading ? (
        <SkeletonTable rows={5} />
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Nome</th>
              <th>Banco</th>
              <th>Agência</th>
              <th>Conta</th>
              <th>Saldo</th>
              <th>Tipo</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {bancos.length === 0 ? (
              <tr>
                <td colSpan="7" className="no-data">Nenhum banco encontrado</td>
              </tr>
            ) : (
              bancos.map(banco => (
                <tr key={banco.id}>
                  <td><strong>{banco.nome}</strong></td>
                  <td>{banco.banco || '-'}</td>
                  <td>{banco.agencia || '-'}</td>
                  <td>{banco.conta || '-'}</td>
                  <td><strong>{formatCurrency(banco.saldo || 0)}</strong></td>
                  <td>{banco.tipo || '-'}</td>
                  <td>
                    <div className="action-buttons">
                      <Link to={`/financeiro/bancos/editar/${banco.id}`} className="btn-icon" title="Editar">
                        <FiEdit />
                      </Link>
                      <button
                        onClick={() => handleDelete(banco.id, 'bancos')}
                        className="btn-icon btn-danger"
                        title="Excluir"
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}
    </div>
  );

  const getNewItemPath = () => {
    switch (activeSection) {
      case 'contas_pagar':
        return '/financeiro/contas-pagar/nova';
      case 'contas_receber':
        return '/financeiro/contas-receber/nova';
      case 'fluxo_caixa':
        return '/financeiro/fluxo-caixa/novo';
      case 'bancos':
        return '/financeiro/bancos/novo';
      default:
        return '#';
    }
  };

  const exportarDoPainel = () => {
    try {
      exportarPainel(dashboardData, MESES[dashboardData.mes - 1]);
      toast.success('Relatório exportado.');
    } catch (error) {
      toast.error('Não foi possível gerar a planilha.');
    }
  };

  const renderDashboard = () => {
    if (loading || !dashboardData) {
      return (
        <div className="financeiro-dashboard">
          <div className="dashboard-loading">Carregando painel...</div>
        </div>
      );
    }
    const d = dashboardData;
    const variacao = (v) => (v >= 0 ? `+${v.toFixed(1)}%` : `${v.toFixed(1)}%`);

    return (
      <div className="financeiro-dashboard">
        <div className="dashboard-header">
          <div>
            <h1>Painel Financeiro</h1>
            <p className="dashboard-subtitle">Visão geral do desempenho financeiro - {MESES[dashboardMes - 1]} {dashboardAno}</p>
          </div>
          <div className="dashboard-header-actions">
            <div className="dashboard-date-picker">
              <FiCalendar />
              <select value={dashboardMes} onChange={(e) => setDashboardMes(Number(e.target.value))}>
                {MESES.map((nome, i) => (
                  <option key={i} value={i + 1}>{nome}</option>
                ))}
              </select>
              <select value={dashboardAno} onChange={(e) => setDashboardAno(Number(e.target.value))}>
                {[now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2].map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
            <button type="button" className="btn-export-report" onClick={exportarDoPainel}>
              <FiDownload /> Exportar Relatório
            </button>
          </div>
        </div>

        <div className="dashboard-cards-row dashboard-cards-metric">
          <div className="dashboard-card card-receita">
            <div className="dashboard-card-icon green"><FiDollarSign /></div>
            <div className="dashboard-card-content">
              <div className="dashboard-card-label">RECEITA MENSAL</div>
              <div className="dashboard-card-value">{formatCurrency(d.receitaMensal)}</div>
              <div className="dashboard-card-variacao positive">
                <FiTrendingUp size={14} /> {variacao(d.receitaVariacao)} vs. mês anterior
              </div>
            </div>
          </div>
          <div className="dashboard-card card-despesas">
            <div className="dashboard-card-icon red"><FiCreditCard /></div>
            <div className="dashboard-card-content">
              <div className="dashboard-card-label">DESPESAS</div>
              <div className="dashboard-card-value">{formatCurrency(d.despesasMensal)}</div>
              <div className="dashboard-card-variacao negative">
                <FiTrendingDown size={14} /> {variacao(d.despesasVariacao)} vs. mês anterior
              </div>
            </div>
          </div>
          <div className="dashboard-card card-lucro">
            <div className="dashboard-card-icon blue"><FiTrendingUp /></div>
            <div className="dashboard-card-content">
              <div className="dashboard-card-label">LUCRO LÍQUIDO</div>
              <div className="dashboard-card-value">{formatCurrency(d.lucroLiquido)}</div>
              <div className="dashboard-card-variacao positive">
                <FiTrendingUp size={14} /> {variacao(d.lucroVariacao)} vs. mês anterior
              </div>
            </div>
          </div>
        </div>

        <div className="dashboard-cards-row dashboard-cards-summary">
          <div className="dashboard-card card-contas-receber">
            <div className="dashboard-card-icon orange"><FiDollarSign /></div>
            <div className="dashboard-card-content">
              <div className="dashboard-card-label">CONTAS A RECEBER</div>
              <div className="dashboard-card-value">{formatCurrency(d.contasReceber?.total)}</div>
              <div className="dashboard-card-detail">
                {d.contasReceber?.count || 0} contas | {d.contasReceber?.vencidas || 0} vencidas
              </div>
            </div>
          </div>
          <div className="dashboard-card card-contas-pagar">
            <div className="dashboard-card-icon red"><FiTrendingDown /></div>
            <div className="dashboard-card-content">
              <div className="dashboard-card-label">CONTAS A PAGAR</div>
              <div className="dashboard-card-value">{formatCurrency(d.contasPagar?.total)}</div>
              <div className="dashboard-card-detail">
                {d.contasPagar?.count || 0} contas | {d.contasPagar?.vencidas || 0} vencidas
              </div>
            </div>
          </div>
          <div className="dashboard-card card-saldo">
            <div className="dashboard-card-icon blue"><FiCreditCard /></div>
            <div className="dashboard-card-content">
              <div className="dashboard-card-label">SALDO BANCÁRIO</div>
              <div className="dashboard-card-value">{formatCurrency(d.saldoBancario)}</div>
              {d.saldoVariacao !== undefined && d.saldoVariacao !== 0 && (
                <div className="dashboard-card-variacao positive">
                  <FiTrendingUp size={14} /> {variacao(d.saldoVariacao)} vs. mês anterior
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="dashboard-charts-row">
          <div className="dashboard-chart-card">
            <h3>Receitas vs Despesas</h3>
            <p className="chart-subtitle">Comparativo mensal do ano</p>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={d.chartReceitasDespesas || []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis dataKey="nome" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={eixoEmMil} />
                <Tooltip formatter={(v) => formatCurrency(v)} labelFormatter={(l) => l} />
                <Legend />
                <Bar dataKey="receita" name="Receita" fill="#4CAF50" radius={[4, 4, 0, 0]} />
                <Bar dataKey="despesa" name="Despesa" fill="#f44336" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="dashboard-chart-card">
            <h3>Saldo Acumulado</h3>
            <p className="chart-subtitle">Evolução do fluxo de caixa</p>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={d.chartSaldo || []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis dataKey="mes" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={eixoEmMil} />
                <Tooltip formatter={(v) => formatCurrency(v)} />
                <Line type="monotone" dataKey="saldo" name="Saldo" stroke="#2196F3" strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="dashboard-chart-card">
            <h3>Despesas por Categoria</h3>
            <p className="chart-subtitle">Distribuição do mês atual</p>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={(d.chartCategorias || []).map((c, i) => ({ ...c, fill: CORES_PIZZA[i % CORES_PIZZA.length] }))}
                  dataKey="valor"
                  nameKey="nome"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={({ payload }) => (payload?.percentual != null ? `${Number(payload.percentual).toFixed(1).replace('.', ',')}%` : '')}
                >
                  {(d.chartCategorias || []).map((_, i) => (
                    <Cell key={i} fill={CORES_PIZZA[i % CORES_PIZZA.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatCurrency(v)} />
                <Legend formatter={(_, entry) => entry?.payload?.nome || entry?.value} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  };

  if (rotaDoCaixa) {
    const t = TIPOS_DE_CAIXA[rotaDoCaixa[1]];
    const voltar = () => navigate(`/financeiro/${t.rota}`);
    return (
      <div className="financeiro">
        <CaixaForm
          key={location.pathname}
          tipo={t}
          id={rotaDoCaixa[2]}
          onFechar={voltar}
          onSalvo={(item) => {
            const inicio = t.rota === 'fluxo-caixa' && inicioDoPeriodo(filterPeriodo);
            if (inicio && item.data < inicio) {
              toast.info('A data é anterior ao período escolhido. Para ver o lançamento na lista, mude o período para "Todos".');
            }
            voltar();
          }}
        />
      </div>
    );
  }

  if (emFormulario) {
    const t = TIPOS_DE_CONTA[rotaDoForm[1]];
    const voltar = () => navigate(`/financeiro/${t.rota}`);
    return (
      <div className="financeiro">
        <ContaForm
          key={location.pathname}
          tipo={t}
          id={rotaDoForm[2]}
          onFechar={voltar}
          onSalvo={(conta) => {
            const inicio = inicioDoPeriodo(filterPeriodo);
            if (inicio && String(conta.data_vencimento || '') < inicio) {
              toast.info('O vencimento é anterior ao período escolhido. Para ver a conta na lista, mude o período para "Todos".');
            }
            voltar();
          }}
        />
      </div>
    );
  }

  if (activeSection === 'dashboard') {
    return <div className="financeiro">{renderDashboard()}</div>;
  }

  if (activeSection === 'relatorios') {
    return <div className="financeiro"><RelatorioContas /></div>;
  }

  return (
    <div className="financeiro">
      <div className="page-header">
        <div>
          {/* (29/12/2026) o titulo diz em que lista a pessoa esta; antes as quatro diziam so "Financeiro" */}
          <h1>{TITULOS_DA_SECAO[activeSection]?.[0] || 'Financeiro'}</h1>
          <p>{TITULOS_DA_SECAO[activeSection]?.[1] || 'Gestão financeira completa da empresa'}</p>
        </div>
        <div className="header-actions">
          <button onClick={handleExportExcel} className="btn-secondary" title="Exportar para Excel">
            <FiDownload /> Exportar Excel
          </button>
          <Link to={getNewItemPath()} className="btn-premium">
            <div className="btn-premium-icon">
              <FiPlus size={20} />
            </div>
            <span className="btn-premium-text">{activeSection === 'contas_pagar' ? 'Nova Conta a Pagar' :
                     activeSection === 'contas_receber' ? 'Nova Conta a Receber' :
                     activeSection === 'fluxo_caixa' ? 'Novo Lançamento' : 'Nova Conta Bancária'}</span>
            <div className="btn-premium-shine"></div>
          </Link>
        </div>
      </div>

      <div className="filters">
        <div className="search-box">
          <FiSearch />
          <input
            type="text"
            placeholder="Buscar..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            disabled={activeSection === 'fluxo_caixa'}
          />
        </div>
        {activeSection !== 'fluxo_caixa' && (
          <div className="filter-group">
            <FiFilter />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="filter-select"
            >
              <option value="">Todos os status</option>
              <option value="pendente">Pendente</option>
              <option value="pago">Pago</option>
              <option value="recebido">Recebido</option>
              <option value="vencido">Vencido</option>
              <option value="cancelado">Cancelado</option>
            </select>
          </div>
        )}
        <div className="filter-group">
          <FiCalendar />
          <select
            value={filterPeriodo}
            onChange={(e) => setFilterPeriodo(e.target.value)}
            className="filter-select"
          >
            <option value="mes">Este Mês</option>
            <option value="trimestre">Este Trimestre</option>
            <option value="ano">Este Ano</option>
            <option value="todos">Todos</option>
          </select>
        </div>
      </div>

      <div className="module-content">
        {activeSection === 'contas_pagar' && renderContasPagar()}
        {activeSection === 'contas_receber' && renderContasReceber()}
        {activeSection === 'fluxo_caixa' && renderFluxoCaixa()}
        {activeSection === 'bancos' && renderBancos()}
      </div>

      {baixa && (
        <BaixaModal
          tipo={baixa.tipo}
          conta={baixa.conta}
          onFechar={() => setBaixa(null)}
          onFeita={(conta) => {
            const t = baixa.tipo;
            if (conta && conta.status && conta.status !== t.quitado && conta.falta != null) {
              toast.success(`${t.lancamento[0].toUpperCase()}${t.lancamento.slice(1)} lançado. Falta ${t.verbo} ${reaisNaFrase(conta.falta)}.`);
            } else {
              toast.success(`Conta marcada como ${t.feita}.`);
            }
            setBaixa(null);
            loadData();
          }}
          onDesfeito={() => {
            toast.success(`${baixa.tipo.lancamento[0].toUpperCase()}${baixa.tipo.lancamento.slice(1)} desfeito.`);
            setBaixa(null);
            loadData();
          }}
        />
      )}
    </div>
  );
};

export default Financeiro;

