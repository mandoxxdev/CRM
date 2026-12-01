import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { canConfigureAlmox } from '../../utils/systemPermissions';
import { getEffectiveUser } from '../../services/permissionsCache';
import api from '../../services/api';
import useUltimoPedido from '../../hooks/useUltimoPedido';
import { formatarInstanteDoBanco } from './instanteDoBanco';
import { quantidadeDoMovimento, numeroPtBr, numeroPtBrFixo } from './quantidadeDoMovimento'; // Etapa 295 (RN-295.05); Etapa 296 (RN-296.03): a virgula
import { tipoDoMovimento } from './tiposDeMovimento'; // Etapa 296 (RN-296.01, B1700): os nomes da tela Movimentacoes
import { hojeLocalISO } from '../../utils/dataLocal';
import { FiPackage, FiAlertTriangle, FiDollarSign, FiActivity, FiArrowRight, FiRefreshCw, FiClock, FiAlertOctagon, FiFileText, FiCheckCircle, FiLayers, FiClipboard, FiMap, FiSettings, FiTruck, FiTrendingUp } from 'react-icons/fi';
import './Almoxarifado.css';

const STATUS_REQ = {
  PENDENTE: 'Pendente',
  APROVADO: 'Aprovado',
  EM_SEPARACAO: 'Em Separação',
  PARCIALMENTE_ATENDIDA: 'Parcialmente Atendida',
};

// Etapa 162 (Fase 5 r1, RN-162.01): o periodo no dia LOCAL — o servidor passou a ler data_inicio/data_fim como dias de Brasilia, e o
// toISOString (dia UTC) mandava, das 21h a meia-noite, [hoje-6, amanha]: o quadro perdia o dia mais antigo que o grafico mostra. A
// subtracao e sobre o AAAA-MM-DD (Date.UTC), nunca sobre o relogio local.
const getPeriodDates = (days, agora = new Date()) => {
  const fim = hojeLocalISO(agora);
  const [a, m, d] = fim.split('-').map(Number);
  return {
    data_inicio: new Date(Date.UTC(a, m - 1, d - days)).toISOString().slice(0, 10),
    data_fim: fim,
  };
};

const aggregateConsumoPorOS = (rows) => {
  const map = {};
  (rows || []).forEach((r) => {
    // Etapa 174 (Fase 5): o relatorio traz linhas so de devolucao (consumido 0) — o quadro soma so o consumido, entao elas
    // ficam fora (senao a OS aparecia com "Qtd. consumida 0" e o estado vazio nao voltava).
    if (!(Number(r.total_consumido) > 0)) return;
    const key = r.os_id != null && r.os_id !== '' ? String(r.os_id) : 'Sem O.S.';
    map[key] = (map[key] || 0) + (r.total_consumido || 0);
  });
  return Object.entries(map)
    .map(([os_id, total]) => ({ os_id, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);
};

const EMPTY_STATS = {
  totalMateriais: 0,
  materiaisCriticos: 0,
  materiaisZerados: 0,
  valorTotalEstoque: 0,
  movimentacoesHoje: 0,
  listaMateriaisCriticos: [],
  ultimasMovimentacoes: [],
  graficoMovimentacoes: [],
};

const AlmoxarifadoDashboard = () => {
  const { user } = useAuth();
  const isAdmin = canConfigureAlmox(getEffectiveUser(user));
  const [stats, setStats] = useState(EMPTY_STATS);
  const [requisicoes, setRequisicoes] = useState(null);
  const [consumoOs, setConsumoOs] = useState([]);
  const [materiaisConsumidos, setMateriaisConsumidos] = useState([]);
  const [periodoDias, setPeriodoDias] = useState(30);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const relatoriosCarregados = useRef(false);
  // Etapa 13, Task 4 (RN-06): indicadores gerenciais buscados UMA vez, à parte do restante do
  // dashboard — a falha deste endpoint NUNCA pode derrubar os KPIs já existentes (por isso o
  // try/catch e o estado de erro vivem isolados, fora do loadDashboard/loadError de cima).
  const [indicadores, setIndicadores] = useState(null);
  const [erroIndicadores, setErroIndicadores] = useState(null);
  const [carregandoIndicadores, setCarregandoIndicadores] = useState(true);

  const loadIndicadores = useCallback(async () => {
    setCarregandoIndicadores(true);
    setErroIndicadores(null);
    try {
      const res = await api.get('/almoxarifado/relatorios/indicadores');
      setIndicadores(res.data);
    } catch (err) {
      setIndicadores(null);
      const status = err.response?.status;
      if (status === 403) {
        setErroIndicadores('Sem permissão para ver os indicadores.');
      } else if (!err.response) {
        setErroIndicadores('Não foi possível conectar ao servidor.');
      } else {
        setErroIndicadores(err.response?.data?.error || 'Não foi possível carregar os indicadores.');
      }
    } finally {
      setCarregandoIndicadores(false);
    }
  }, []);

  useEffect(() => {
    loadIndicadores();
  }, [loadIndicadores]);

  // Etapa 161 (RN-161.02, C396): trocar o periodo com os dois relatorios em voo — so a resposta do ultimo periodo pedido mexe no painel
  const novoPedidoRelatorios = useUltimoPedido();
  const loadRelatorios = useCallback(async (dias) => {
    const ehUltimo = novoPedidoRelatorios();
    const { data_inicio, data_fim } = getPeriodDates(dias);
    const params = { data_inicio, data_fim };
    const [consumoRes, materiaisRes] = await Promise.all([
      api.get('/almoxarifado/relatorios/consumo-os', { params }).catch(() => ({ data: [] })),
      api.get('/almoxarifado/relatorios/materiais-mais-consumidos', { params }).catch(() => ({ data: [] })),
    ]);
    if (!ehUltimo()) return;
    setConsumoOs(aggregateConsumoPorOS(consumoRes.data));
    setMateriaisConsumidos(materiaisRes.data || []);
  }, [novoPedidoRelatorios]);

  const loadDashboard = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [dashRes, reqRes] = await Promise.all([
        api.get('/almoxarifado/dashboard'),
        api.get('/almoxarifado/dashboard/requisicoes').catch(() => ({ data: null })),
      ]);
      setStats({ ...EMPTY_STATS, ...(dashRes.data || {}) });
      setRequisicoes(reqRes.data);
      await loadRelatorios(periodoDias);
      relatoriosCarregados.current = true;
    } catch (err) {
      console.error('Erro ao carregar dashboard do almoxarifado:', err);
      setStats(EMPTY_STATS);
      const status = err.response?.status;
      if (status === 403) {
        setLoadError('Sem permissão para acessar o módulo Almoxarifado. Peça a um administrador para habilitar o módulo no seu grupo de usuários.');
      } else if (!err.response) {
        setLoadError('Não foi possível conectar ao servidor. Verifique se o backend está rodando (npm run dev na pasta server).');
      } else {
        setLoadError(err.response?.data?.error || 'Não foi possível carregar os dados do almoxarifado. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!relatoriosCarregados.current) return;
    loadRelatorios(periodoDias);
  }, [periodoDias, loadRelatorios]);

  const formatCurrency = (v) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

  const getStatusMaterial = (m) => {
    if (!m.quantidade_minima || m.quantidade_minima === 0) return null;
    if (m.quantidade_atual === 0) return 'zerado';
    if (m.quantidade_atual <= m.quantidade_minima) return 'critico';
    return null;
  };

  if (loading) {
    return (
      <div className="almox-page">
        <div className="almox-loading">
          <FiRefreshCw style={{ animation: 'spin 1s linear infinite' }} size={20} />
          <span>Carregando dashboard...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="almox-page">
      {loadError && (
        <div
          style={{
            marginBottom: 20,
            padding: '14px 18px',
            borderRadius: 10,
            border: '1px solid rgba(239, 68, 68, 0.35)',
            background: 'rgba(239, 68, 68, 0.08)',
            color: 'var(--gmp-text)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <FiAlertTriangle size={18} style={{ color: '#ef4444', flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong style={{ display: 'block', marginBottom: 4 }}>Dados indisponíveis no momento</strong>
              <span style={{ fontSize: '0.9rem', color: 'var(--gmp-text-light)' }}>{loadError}</span>
              {isAdmin && (
                <p style={{ margin: '8px 0 0', fontSize: '0.8rem', color: 'var(--gmp-text-light)' }}>
                  Admin: confira se o servidor foi reiniciado após atualização e se as tabelas do almoxarifado foram criadas.
                </p>
              )}
            </div>
          </div>
          <button type="button" className="btn-almox-secondary" onClick={loadDashboard}>
            <FiRefreshCw size={14} /> Tentar novamente
          </button>
        </div>
      )}
      <div className="almox-header">
        <div>
          <h1>Almoxarifado</h1>
          <p>Visão geral do estoque e movimentações</p>
        </div>
        <div className="almox-header-actions">
          <button className="btn-almox-secondary" onClick={loadDashboard}>
            <FiRefreshCw size={14} /> Atualizar
          </button>
          <Link to="/almoxarifado/movimentacoes/novo" className="btn-almox-primary">
            <FiActivity size={14} /> Nova Movimentação
          </Link>
          <Link to="/almoxarifado/requisicoes/nova" className="btn-almox-primary">
            <FiClock size={14} /> Nova Requisição
          </Link>
        </div>
      </div>

      {/* Ações rápidas */}
      <div className="almox-quick-actions">
        <Link to="/almoxarifado/requisicoes/nova" className="almox-quick-action">
          <span className="almox-quick-action-icon"><FiClipboard /></span>
          <span className="almox-quick-action-label">Nova Requisição</span>
        </Link>
        <Link to="/almoxarifado/recebimentos" className="almox-quick-action">
          <span className="almox-quick-action-icon"><FiTruck /></span>
          <span className="almox-quick-action-label">Recebimentos</span>
        </Link>
        <Link to="/almoxarifado/movimentacoes/novo" className="almox-quick-action">
          <span className="almox-quick-action-icon"><FiActivity /></span>
          <span className="almox-quick-action-label">Movimentação</span>
        </Link>
        <Link to="/almoxarifado/requisicoes?status=PENDENTE" className="almox-quick-action">
          <span className="almox-quick-action-icon"><FiClock /></span>
          <span className="almox-quick-action-label">Pendentes</span>
        </Link>
        <Link to="/almoxarifado/materiais?status=critico" className="almox-quick-action">
          <span className="almox-quick-action-icon"><FiAlertTriangle /></span>
          <span className="almox-quick-action-label">Estoque Crítico</span>
        </Link>
        <Link to="/almoxarifado/mapa" className="almox-quick-action">
          <span className="almox-quick-action-icon"><FiMap /></span>
          <span className="almox-quick-action-label">Mapa de Áreas</span>
        </Link>
        {isAdmin && (
          <Link to="/almoxarifado/configuracoes" className="almox-quick-action">
            <span className="almox-quick-action-icon"><FiSettings /></span>
            <span className="almox-quick-action-label">Configurações</span>
          </Link>
        )}
      </div>

      {/* KPIs */}
      <div className="almox-kpis">
        <div className="almox-kpi-card">
          <div className="almox-kpi-icon primary"><FiPackage /></div>
          <div className="almox-kpi-info">
            <div className="almox-kpi-value">{stats.totalMateriais}</div>
            <div className="almox-kpi-label">Materiais Ativos</div>
          </div>
        </div>
        <div className="almox-kpi-card">
          <div className="almox-kpi-icon danger"><FiAlertTriangle /></div>
          <div className="almox-kpi-info">
            <div className="almox-kpi-value">{stats.materiaisCriticos}</div>
            <div className="almox-kpi-label">Estoque Crítico</div>
          </div>
        </div>
        <div className="almox-kpi-card">
          <div className="almox-kpi-icon warning"><FiPackage /></div>
          <div className="almox-kpi-info">
            <div className="almox-kpi-value">{stats.materiaisZerados}</div>
            <div className="almox-kpi-label">Zerados</div>
          </div>
        </div>
        <div className="almox-kpi-card">
          <div className="almox-kpi-icon success"><FiDollarSign /></div>
          <div className="almox-kpi-info">
            <div className="almox-kpi-value" style={{ fontSize: '1.2rem' }}>{formatCurrency(stats.valorTotalEstoque)}</div>
            <div className="almox-kpi-label">Valor em Estoque</div>
          </div>
        </div>
        <div className="almox-kpi-card">
          <div className="almox-kpi-icon purple"><FiActivity /></div>
          <div className="almox-kpi-info">
            <div className="almox-kpi-value">{stats.movimentacoesHoje}</div>
            <div className="almox-kpi-label">Movimentações Hoje</div>
          </div>
        </div>
        {requisicoes && (
          <>
            <div className="almox-kpi-card">
              <div className="almox-kpi-icon warning"><FiClock /></div>
              <div className="almox-kpi-info">
                <div className="almox-kpi-value">{requisicoes.requisicoesPendentes}</div>
                <div className="almox-kpi-label">Pendentes de aprovação</div>
              </div>
            </div>
            <div className="almox-kpi-card">
              <div className="almox-kpi-icon danger"><FiAlertOctagon /></div>
              <div className="almox-kpi-info">
                <div className="almox-kpi-value">{requisicoes.requisicoesUrgentes}</div>
                <div className="almox-kpi-label">Req. Urgentes</div>
              </div>
            </div>
            <div className="almox-kpi-card">
              <div className="almox-kpi-icon primary"><FiFileText /></div>
              <div className="almox-kpi-info">
                <div className="almox-kpi-value">{requisicoes.requisicoesEmitidas}</div>
                <div className="almox-kpi-label">Requisições emitidas</div>
              </div>
            </div>
            <div className="almox-kpi-card">
              <div className="almox-kpi-icon success"><FiCheckCircle /></div>
              <div className="almox-kpi-info">
                <div className="almox-kpi-value">{requisicoes.requisicoesEncerradas}</div>
                <div className="almox-kpi-label">Requisições encerradas</div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Indicadores gerenciais (RN-06, Etapa 13 Task 4) — lidos de relatorios/indicadores */}
      <div className="almox-dash-card" style={{ marginBottom: 20 }} data-testid="indicadores-secao">
        <div className="almox-dash-card-header">
          <h3><FiTrendingUp size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />Indicadores gerenciais</h3>
        </div>
        <div className="almox-dash-card-body">
          {erroIndicadores ? (
            <div
              data-testid="indicadores-erro"
              style={{
                padding: '14px 18px',
                borderRadius: 10,
                border: '1px solid rgba(239, 68, 68, 0.35)',
                background: 'rgba(239, 68, 68, 0.08)',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 16,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <FiAlertTriangle size={18} style={{ color: '#ef4444', flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontSize: '0.9rem', color: 'var(--gmp-text-light)' }}>{erroIndicadores}</span>
              </div>
              <button type="button" className="btn-almox-secondary" onClick={loadIndicadores}>
                <FiRefreshCw size={14} /> Tentar novamente
              </button>
            </div>
          ) : carregandoIndicadores ? (
            <div className="almox-empty"><p>Carregando indicadores...</p></div>
          ) : !(indicadores && indicadores.giro && indicadores.rupturas && indicadores.atendimento_requisicoes) ? (
            // Revisao final (lente A M3 / lente B M2): a falha ISOLADA cobria promessa
            // rejeitada; um 200 malformado (data null / bloco faltando) estourava TypeError e
            // derrubava os KPIs existentes junto — exige quebra de contrato do servidor, mas a
            // RN-06 promete isolamento e ele tem de valer tambem aqui.
            <div className="almox-empty"><p>Indicadores indisponíveis (resposta inesperada do servidor).</p></div>
          ) : (
            <div className="almox-kpis" style={{ marginBottom: 0 }}>
              <div className="almox-kpi-card">
                <div className="almox-kpi-icon primary"><FiTrendingUp /></div>
                <div className="almox-kpi-info">
                  <div className="almox-kpi-value" data-testid="kpi-giro">{numeroPtBrFixo(indicadores.giro.indice, 2)}</div>
                  <div className="almox-kpi-label">Giro de estoque</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)' }}>
                    {/* Revisao final (lente A I2): D4 exige a aproximacao ESCRITA na tela — a
                        nota do registro nao chega ao dashboard, entao a legenda declara. */}
                    Janela de {indicadores.janela_dias} dias · consumo ÷ estoque atual (aproximação)
                  </div>
                </div>
              </div>
              <div className="almox-kpi-card">
                <div className="almox-kpi-icon danger"><FiAlertOctagon /></div>
                <div className="almox-kpi-info">
                  <div className="almox-kpi-value" data-testid="kpi-rupturas">{indicadores.rupturas.total}</div>
                  <div className="almox-kpi-label">Rupturas na janela</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)' }}>
                    Janela de {indicadores.janela_dias} dias
                  </div>
                </div>
              </div>
              <div className="almox-kpi-card">
                <div className="almox-kpi-icon purple"><FiClock /></div>
                <div className="almox-kpi-info">
                  <div className="almox-kpi-value" data-testid="kpi-atendimento">
                    {numeroPtBrFixo(indicadores.atendimento_requisicoes.media_horas, 2)}h
                  </div>
                  <div className="almox-kpi-label">Tempo médio de atendimento</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)' }}>
                    Considera todo o histórico de requisições entregues
                  </div>
                </div>
              </div>
              {/* Etapa 67, T4 (RN-12/D11): so aparece se o servidor mandar o bloco — servidor
                  antigo mantem os tres cartoes. D12: percentual null (nenhuma requisicao com
                  prazo vencido na janela) mostra "—", nunca "0%". */}
              {indicadores.requisicoes_no_prazo && (
                <div className="almox-kpi-card">
                  <div className="almox-kpi-icon success"><FiCheckCircle /></div>
                  <div className="almox-kpi-info">
                    <div className="almox-kpi-value" data-testid="kpi-no-prazo">
                      {typeof indicadores.requisicoes_no_prazo.percentual === 'number'
                        ? `${indicadores.requisicoes_no_prazo.percentual}%`
                        : '—'}
                    </div>
                    <div className="almox-kpi-label">Requisições no prazo</div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)' }}>
                      Janela de {indicadores.janela_dias} dias · prazo vencido até hoje · entrega completa até o dia
                    </div>
                    {typeof indicadores.requisicoes_no_prazo.percentual !== 'number' && (
                      <div style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)' }}>
                        sem requisições com prazo no período
                      </div>
                    )}
                  </div>
                </div>
              )}
              {/* Etapa 128 (RN-09): so com o bloco (servidor antigo mantem os cartoes de antes). Media null (nenhum recebimento
                  concluido na janela) mostra "—", nunca "0.00h"; numero que nao e numero tambem (resposta malformada nao derruba). */}
              {indicadores.tempo_recebimento && (() => {
                const tr = indicadores.tempo_recebimento;
                const temMedia = typeof tr.media_horas === 'number' && Number.isFinite(tr.media_horas);
                const temMediana = typeof tr.mediana_horas === 'number' && Number.isFinite(tr.mediana_horas);
                const incompletos = Number.isInteger(tr.incompletos) ? tr.incompletos : 0;
                return (
                  <div className="almox-kpi-card">
                    <div className="almox-kpi-icon warning"><FiClock /></div>
                    <div className="almox-kpi-info">
                      <div className="almox-kpi-value" data-testid="kpi-tempo-recebimento">
                        {temMedia ? `${numeroPtBrFixo(tr.media_horas, 2)}h` : '—'}
                      </div>
                      <div className="almox-kpi-label">Tempo médio de recebimento</div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)' }}>
                        Janela de {indicadores.janela_dias} dias · da chegada à entrada no estoque
                        {temMedia && temMediana ? ` · mediana ${numeroPtBrFixo(tr.mediana_horas, 2)}h` : ''}
                      </div>
                      {!temMedia && (
                        <div style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)' }}>
                          sem recebimentos concluídos no período
                        </div>
                      )}
                      {incompletos > 0 && (
                        <div style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)' }}>
                          {incompletos} com entrada incompleta, fora da conta
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>

      {/* Grid principal */}
      <div className="almox-dash-grid">
        {/* Alertas de estoque */}
        <div className="almox-dash-card">
          <div className="almox-dash-card-header">
            <h3>⚠️ Estoque Crítico</h3>
            <Link to="/almoxarifado/materiais?status=critico" style={{ fontSize: '0.8rem', color: '#4facfe', display: 'flex', alignItems: 'center', gap: 4 }}>
              Ver todos <FiArrowRight size={12} />
            </Link>
          </div>
          <div className="almox-dash-card-body">
            {(!stats.listaMateriaisCriticos || stats.listaMateriaisCriticos.length === 0) ? (
              <div className="almox-empty">
                <p>✅ Todos os materiais estão com estoque adequado</p>
              </div>
            ) : (
              stats.listaMateriaisCriticos.map(m => {
                const status = getStatusMaterial(m) || 'critico';
                return (
                  <div key={m.id} className="almox-alerta-item">
                    <div className={`almox-alerta-dot ${status}`} />
                    <div className="almox-alerta-nome">
                      <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--gmp-text)' }}>{m.nome}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>{m.codigo}</div>
                    </div>
                    <div className="almox-alerta-qtd">
                      <span style={{ fontWeight: 700, color: status === 'critico' ? 'var(--gmp-error)' : 'var(--gmp-warning)' }}>
                        {numeroPtBr(m.quantidade_atual)}
                      </span>
                      <span style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}> / {numeroPtBr(m.quantidade_minima)} {m.unidade}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Requisições abertas */}
        {requisicoes && (
          <div className="almox-dash-card">
            <div className="almox-dash-card-header">
              <h3>📋 Requisições Abertas</h3>
              <Link to="/almoxarifado/requisicoes" style={{ fontSize: '0.8rem', color: '#4facfe', display: 'flex', alignItems: 'center', gap: 4 }}>
                Ver todas <FiArrowRight size={12} />
              </Link>
            </div>
            <div className="almox-dash-card-body">
              {(!requisicoes.abertas || requisicoes.abertas.length === 0) ? (
                <div className="almox-empty">
                  <p>Nenhuma requisição pendente de atendimento</p>
                </div>
              ) : (
                requisicoes.abertas.map(r => (
                  <Link key={r.id} to={`/almoxarifado/requisicoes?id=${r.id}`} className="almox-mov-item" style={{ textDecoration: 'none' }}>
                    <span className={`almox-badge almox-badge-${r.status === 'PENDENTE' ? 'aberto' : 'ajuste'}`}>
                      {STATUS_REQ[r.status] || r.status}
                    </span>
                    <div className="almox-mov-info">
                      <div className="almox-mov-nome" style={{ fontFamily: 'monospace', color: '#4facfe' }}>{r.numero}</div>
                      <div className="almox-mov-meta">
                        {r.solicitante_nome}
                        {r.urgencia !== 'NORMAL' && ` · ${r.urgencia}`}
                        {' · '}{r.total_itens} item(ns)
                      </div>
                    </div>
                    <div className="almox-mov-qtd" style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>
                      {formatarInstanteDoBanco(r.created_at, { day: '2-digit', month: '2-digit' })}
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        )}

        {/* Últimas movimentações */}
        <div className="almox-dash-card">
          <div className="almox-dash-card-header">
            <h3>📦 Últimas Movimentações</h3>
            <Link to="/almoxarifado/movimentacoes" style={{ fontSize: '0.8rem', color: '#4facfe', display: 'flex', alignItems: 'center', gap: 4 }}>
              Ver todas <FiArrowRight size={12} />
            </Link>
          </div>
          <div className="almox-dash-card-body">
            {(!stats.ultimasMovimentacoes || stats.ultimasMovimentacoes.length === 0) ? (
              <div className="almox-empty">
                <p>Nenhuma movimentação registrada</p>
              </div>
            ) : (
              stats.ultimasMovimentacoes.map(m => (
                // Etapa 296 (D (295) 2, RN-296.01/.02, B1700): o nome e a cor do tipo pela lista da tela Movimentacoes (antes: quatro nomes e o
                // resto cru — TRANSFERENCIA, ESTORNO, RESERVA); a movimentacao estornada com o selo ESTORNADA e a linha esmaecida, como la.
                <div key={m.id} className="almox-mov-item" style={{ opacity: m.cancelado ? 0.55 : 1 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4, flexShrink: 0 }}>
                    <span className={`almox-badge almox-badge-${tipoDoMovimento(m.tipo).cls}`}>{tipoDoMovimento(m.tipo).label}</span>
                    {m.cancelado ? (
                      <span data-testid="painel-estornada" className="almox-badge almox-badge-cancelado">ESTORNADA</span>
                    ) : null}
                  </div>
                  <div className="almox-mov-info">
                    <div className="almox-mov-nome">{m.material_nome}</div>
                    <div className="almox-mov-meta">
                      {m.usuario_nome} · {formatarInstanteDoBanco(m.created_at, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    </div>
                    {/* Etapa 295 (RN-295.04, B1699): de quais prateleiras a Saída e o Ajuste tiraram — a mesma frase da tela Movimentações
                        e do extrato; sem registro, nada. */}
                    {Array.isArray(m.prateleiras) && m.prateleiras.length > 0 && (
                      <div data-testid="painel-prateleiras" className="almox-mov-meta">
                        {`Saiu de: ${m.prateleiras.map((p) => `${p.padrao ? 'posição padrão' : (p.codigo || 'sem endereço')} ${
                          Number(p.quantidade).toLocaleString('pt-BR', { maximumFractionDigits: 6 })}`).join(' · ')}`}
                      </div>
                    )}
                  </div>
                  {/* Etapa 295 (RN-295.05): o sinal pelo saldo e o número do que entrou ou saiu — antes "+" verde em tudo que não era Saída. */}
                  <div className="almox-mov-qtd" style={{ color: quantidadeDoMovimento(m).cor }}>
                    {quantidadeDoMovimento(m).sinal}{numeroPtBr(quantidadeDoMovimento(m).numero)} {m.unidade}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Consumo por O.S. */}
        <div className="almox-dash-card">
          <div className="almox-dash-card-header">
            <h3><FiLayers size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />Consumo por O.S.</h3>
            <select
              className="almox-select"
              value={periodoDias}
              onChange={(e) => setPeriodoDias(Number(e.target.value))}
            >
              <option value={30}>Últimos 30 dias</option>
              <option value={90}>Últimos 90 dias</option>
            </select>
          </div>
          <div className="almox-dash-card-body">
            {consumoOs.length === 0 ? (
              <div className="almox-empty">
                <p>Nenhum consumo vinculado a O.S. no período</p>
              </div>
            ) : (
              <div className="almox-table-container" style={{ border: 'none', borderRadius: 0 }}>
                <table className="almox-table">
                  <thead>
                    <tr>
                      <th>O.S.</th>
                      <th style={{ textAlign: 'right' }}>Qtd. consumida</th>
                    </tr>
                  </thead>
                  <tbody>
                    {consumoOs.map((row) => (
                      <tr key={row.os_id}>
                        <td style={{ fontFamily: 'monospace', color: '#4facfe' }}>{row.os_id}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{Number(row.total).toLocaleString('pt-BR')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Materiais mais consumidos */}
        <div className="almox-dash-card">
          <div className="almox-dash-card-header">
            <h3>📊 Materiais mais consumidos</h3>
            <select
              className="almox-select"
              value={periodoDias}
              onChange={(e) => setPeriodoDias(Number(e.target.value))}
            >
              <option value={30}>Últimos 30 dias</option>
              <option value={90}>Últimos 90 dias</option>
            </select>
          </div>
          <div className="almox-dash-card-body">
            {materiaisConsumidos.length === 0 ? (
              <div className="almox-empty">
                <p>Nenhum consumo registrado no período</p>
              </div>
            ) : (
              <div className="almox-table-container" style={{ border: 'none', borderRadius: 0 }}>
                <table className="almox-table">
                  <thead>
                    <tr>
                      <th>Material</th>
                      <th>Código</th>
                      <th style={{ textAlign: 'right' }}>Qtd.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {materiaisConsumidos.map((m) => (
                      <tr key={m.material_id}>
                        <td>{m.nome}</td>
                        <td style={{ color: 'var(--gmp-text-light)', fontSize: '0.8rem' }}>{m.codigo}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>
                          {Number(m.total_consumido).toLocaleString('pt-BR')} {m.unidade}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AlmoxarifadoDashboard;
