import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { toast } from 'react-toastify';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell
} from 'recharts';
import {
  FiPlus, FiSearch, FiEdit, FiTrash2, FiDownload,
  FiDollarSign, FiTrendingUp, FiTrendingDown, FiCreditCard,
  FiFilter, FiCalendar, FiBarChart2, FiArrowDown, FiArrowUp, FiGrid
} from 'react-icons/fi';
import { exportToExcel } from '../utils/exportExcel';
import { formatDateBR } from '../utils/formatDate';
import { SkeletonTable } from './SkeletonLoader';
import './Financeiro.css';
import './Loading.css';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const CORES_PIZZA = ['#2196F3', '#4CAF50', '#FF9800', '#f44336', '#9C27B0', '#00BCD4'];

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
  const [contasPagar, setContasPagar] = useState([]);
  const [contasReceber, setContasReceber] = useState([]);
  const [fluxoCaixa, setFluxoCaixa] = useState([]);
  const [bancos, setBancos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPeriodo, setFilterPeriodo] = useState('mes');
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
    if (activeSection !== 'dashboard') loadData();
  }, [activeSection, search, filterStatus, filterPeriodo]);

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
    setLoading(true);
    try {
      switch (activeSection) {
        case 'contas_pagar':
          const contasPagarRes = await api.get('/financeiro/contas-pagar', {
            params: { search, status: filterStatus, periodo: filterPeriodo }
          });
          setContasPagar(contasPagarRes.data || []);
          break;
        case 'contas_receber':
          const contasReceberRes = await api.get('/financeiro/contas-receber', {
            params: { search, status: filterStatus, periodo: filterPeriodo }
          });
          setContasReceber(contasReceberRes.data || []);
          break;
        case 'fluxo_caixa':
          const fluxoRes = await api.get('/financeiro/fluxo-caixa', {
            params: { periodo: filterPeriodo }
          });
          setFluxoCaixa(fluxoRes.data || []);
          break;
        case 'bancos':
          const bancosRes = await api.get('/financeiro/bancos', {
            params: { search }
          });
          setBancos(bancosRes.data || []);
          break;
      }
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
      toast.error('Erro ao carregar dados');
    } finally {
      setLoading(false);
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

  const handleDelete = async (id, tipo) => {
    if (window.confirm('Tem certeza que deseja excluir este item?')) {
      try {
        await api.delete(`/financeiro/${tipo}/${id}`);
        toast.success('Item excluído com sucesso');
        loadData();
      } catch (error) {
        toast.error('Erro ao excluir item');
      }
    }
  };

  const handleExportExcel = () => {
    try {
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
    const totalPendente = calcularTotal(contasPagar.filter(c => situacaoDa(c) === 'pendente'));
    const totalPago = calcularTotal(contasPagar.filter(c => c.status === 'pago'));
    const totalVencido = calcularTotal(contasPagar.filter(c => situacaoDa(c) === 'vencido'));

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
                      <td><strong>{formatCurrency(conta.valor)}</strong></td>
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
                          <Link to={`/financeiro/contas-pagar/editar/${conta.id}`} className="btn-icon" title="Editar">
                            <FiEdit />
                          </Link>
                          <button
                            onClick={() => handleDelete(conta.id, 'contas-pagar')}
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
    const totalPendente = calcularTotal(contasReceber.filter(c => situacaoDa(c) === 'pendente'));
    const totalRecebido = calcularTotal(contasReceber.filter(c => c.status === 'recebido'));
    const totalVencido = calcularTotal(contasReceber.filter(c => situacaoDa(c) === 'vencido'));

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
                      <td><strong>{formatCurrency(conta.valor)}</strong></td>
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
                          <Link to={`/financeiro/contas-receber/editar/${conta.id}`} className="btn-icon" title="Editar">
                            <FiEdit />
                          </Link>
                          <button
                            onClick={() => handleDelete(conta.id, 'contas-receber')}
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
            <button type="button" className="btn-export-report" onClick={() => toast.info('Exportar relatório em desenvolvimento')}>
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
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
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
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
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
                  label={({ nome, percentual }) => `${nome} ${percentual?.toFixed(1)}%`}
                >
                  {(d.chartCategorias || []).map((_, i) => (
                    <Cell key={i} fill={CORES_PIZZA[i % CORES_PIZZA.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatCurrency(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  };

  if (activeSection === 'dashboard') {
    return <div className="financeiro">{renderDashboard()}</div>;
  }

  if (activeSection === 'relatorios') {
    return (
      <div className="financeiro">
        <div className="page-header">
          <div>
            <h1>Relatórios Financeiros</h1>
            <p>Relatórios e análises do módulo financeiro</p>
          </div>
        </div>
        <div className="financeiro-relatorios-placeholder">
          <FiBarChart2 size={48} />
          <p>Relatórios personalizados em desenvolvimento. Use &quot;Exportar Excel&quot; nas telas de Contas a Pagar, Contas a Receber e Bancos.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="financeiro">
      <div className="page-header">
        <div>
          <h1>Financeiro</h1>
          <p>Gestão financeira completa da empresa</p>
        </div>
        <div className="header-actions">
          <button onClick={handleExportExcel} className="btn-secondary" title="Exportar para Excel">
            <FiDownload /> Exportar Excel
          </button>
          <Link to={getNewItemPath()} className="btn-premium">
            <div className="btn-premium-icon">
              <FiPlus size={20} />
            </div>
            <span className="btn-premium-text">Novo {activeSection === 'contas_pagar' ? 'Conta a Pagar' : 
                     activeSection === 'contas_receber' ? 'Conta a Receber' :
                     activeSection === 'fluxo_caixa' ? 'Registro' : 'Banco'}</span>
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
    </div>
  );
};

export default Financeiro;

