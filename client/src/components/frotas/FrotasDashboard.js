import React, { useState, useEffect, useCallback } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  fetchFrotasDashboard, baixarPlanilhaFrota, mensagemDoServidor, invalidateFrotasDashboardCache,
} from '../../utils/frotasApi';
import { dia } from '../../utils/rotulosFabrica';
import { useAuth } from '../../context/AuthContext';
import { getEffectiveUser } from '../../services/permissionsCache';
import { perfilFrota, PERFIS_FROTA } from '../../utils/systemPermissions';
import {
  FiTruck, FiAlertTriangle, FiDollarSign, FiActivity, FiRefreshCw,
  FiUsers, FiTool, FiDroplet, FiFileText, FiMap, FiClipboard, FiBarChart2, FiList, FiDownload, FiSmartphone,
} from 'react-icons/fi';
import FrotasPageHeader from './FrotasPageHeader';
import { JanelaTratarPendencia } from './TratarPendencia';
import './Frotas.css';

const QUICK_LINKS = [
  { to: '/frota/veiculos', icon: FiTruck, label: 'Veículos' },
  { to: '/frota/motoristas', icon: FiUsers, label: 'Motoristas' },
  { to: '/frota/manutencoes', icon: FiTool, label: 'Manutenções' },
  { to: '/frota/abastecimentos', icon: FiDroplet, label: 'Abastecimentos' },
  { to: '/frota/documentos', icon: FiFileText, label: 'Documentos' },
  { to: '/frota/viagens', icon: FiMap, label: 'Viagens' },
  { to: '/frota/checklists', icon: FiClipboard, label: 'Checklist Diário' },
  { to: '/frota/multas', icon: FiAlertTriangle, label: 'Multas' },
  { to: '/frota/relatorios', icon: FiBarChart2, label: 'Relatórios' },
  { to: '/frota/requisicoes-material/nova', icon: FiList, label: 'Solicitar Material' },
  { to: '/frota/motorista', icon: FiSmartphone, label: 'Portal do motorista' },
];

// Etapa 376 (C19, RN-376.06): o painel abre com os primeiros (o servidor ja manda os criticos na frente); o botao mostra o resto
export const ALERTAS_NO_PAINEL = 15;

const PainelDoGestor = () => {
  const { user, refreshUser } = useAuth();
  const userRef = React.useRef(user);
  userRef.current = user;
  const renovouRef = React.useRef(false);
  const [exportando, setExportando] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Frota Etapa 6 (RN-F6.07): o alerta de checklist com pendencia aberto na janela de tratar (so o ADMIN_FROTA ve o botao).
  const [tratando, setTratando] = useState(null);
  const [verTodos, setVerTodos] = useState(false);
  const ehGestor = perfilFrota(getEffectiveUser(user)) === PERFIS_FROTA.ADMIN_FROTA;

  const load = useCallback(async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchFrotasDashboard({ force });
      setData(data);
      // Frota C22: quem deixou de ser (ou virou) Administrador de Frota ainda tem o usuario velho no navegador, e o menu so mudaria no
      // F5. O painel traz o perfil do servidor (so quando veio do servidor agora: o cache do navegador nao o guarda); divergiu, renova
      // uma vez — o mesmo guarda do 403 abaixo e do portal (Fase5-2).
      const perfilServidor = data?.perfil;
      if (perfilServidor && refreshUser && !renovouRef.current && perfilServidor !== perfilFrota(getEffectiveUser(userRef.current))) {
        renovouRef.current = true;
        refreshUser();
      }
    } catch (err) {
      console.error(err);
      const status = err.response?.status;
      if (status === 403) {
        // Frota Etapa 2 (Fase5-2): o gestor tirou o Consulta desta pessoa; o servidor ja a trata pelo perfil novo (vem no 403), mas a tela
        // ainda tem o velho. Renova o usuario: com MOTORISTA, o FrotasDashboard a leva ao portal.
        const perfilServidor = err.response?.data?.perfil;
        if (perfilServidor && refreshUser && !renovouRef.current && perfilServidor !== perfilFrota(getEffectiveUser(userRef.current))) {
          renovouRef.current = true; // uma vez: sem isso, um usuario renovado que ainda divergisse recarregaria o painel em laco
          refreshUser();
        }
        setError('Sem permissão para acessar o módulo Frota.');
      } else if (!err.response) {
        setError('Não foi possível conectar ao servidor. Verifique se o backend está rodando.');
      } else {
        setError(err.response?.data?.error || 'Erro ao carregar dashboard.');
      }
    } finally {
      setLoading(false);
    }
  }, [refreshUser]);

  useEffect(() => { load(); }, [load]);

  // Frota Etapa 1 (T7, RN-F1.18): sem periodo aqui — o periodo fica na tela de Relatorios.
  const exportar = async () => {
    setExportando(true);
    try {
      await baixarPlanilhaFrota();
    } catch (err) {
      toast.error(await mensagemDoServidor(err, 'Não foi possível gerar a planilha'));
    } finally {
      setExportando(false);
    }
  };

  const fmt = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

  const alertas = data?.alertas || [];
  const alertasNaTela = verTodos ? alertas : alertas.slice(0, ALERTAS_NO_PAINEL);

  if (loading) {
    return (
      <div className="frotas-page">
        <FrotasPageHeader title="Frota GMP" subtitle="Carregando indicadores..." />
        <div className="frotas-empty">Carregando...</div>
      </div>
    );
  }

  return (
    <div className="frotas-page">
      <FrotasPageHeader
        title="Gestão de Frota"
        subtitle="Controle de veículos, manutenções, combustível e documentação — GMP Industriais"
        actions={(
          <>
            <button type="button" className="frotas-btn frotas-btn-primary" onClick={exportar} disabled={exportando}>
              <FiDownload /> {exportando ? 'Gerando…' : 'Exportar planilha'}
            </button>
            <button type="button" className="frotas-btn frotas-btn-secondary" onClick={() => load(true)}>
              <FiRefreshCw /> Atualizar
            </button>
          </>
        )}
      />

      {error && <div className="frotas-error-banner">{error}</div>}

      <div className="frotas-quick-links">
        {QUICK_LINKS.map((l) => (
          <Link key={l.to} to={l.to} className="frotas-quick-link">
            <l.icon size={18} /> {l.label}
          </Link>
        ))}
      </div>

      <div className="frotas-kpis">
        <div className="frotas-kpi-card">
          <div className="frotas-kpi-icon primary"><FiTruck /></div>
          <div>
            <div className="frotas-kpi-value">{data?.veiculosAtivos ?? 0}</div>
            <div className="frotas-kpi-label">Veículos ativos</div>
          </div>
        </div>
        <div className="frotas-kpi-card">
          <div className="frotas-kpi-icon warning"><FiTool /></div>
          <div>
            <div className="frotas-kpi-value">{data?.veiculosManutencao ?? 0}</div>
            <div className="frotas-kpi-label">Em manutenção</div>
          </div>
        </div>
        <div className="frotas-kpi-card">
          <div className="frotas-kpi-icon danger"><FiAlertTriangle /></div>
          <div>
            <div className="frotas-kpi-value">{data?.manutencoesVencidas ?? 0}</div>
            <div className="frotas-kpi-label">Manutenção vencida</div>
          </div>
        </div>
        <div className="frotas-kpi-card">
          <div className="frotas-kpi-icon warning"><FiTool /></div>
          <div>
            <div className="frotas-kpi-value">{data?.osAbertas ?? 0}</div>
            <div className="frotas-kpi-label">OS em aberto</div>
          </div>
        </div>
        <div className="frotas-kpi-card">
          <div className="frotas-kpi-icon info"><FiDroplet /></div>
          <div>
            <div className="frotas-kpi-value">{fmt(data?.custoCombustivelMes)}</div>
            <div className="frotas-kpi-label">Combustível no mês</div>
          </div>
        </div>
        <div className="frotas-kpi-card">
          <div className="frotas-kpi-icon danger"><FiAlertTriangle /></div>
          <div>
            <div className="frotas-kpi-value">{data?.alertasCount ?? 0}</div>
            <div className="frotas-kpi-label">Alertas ativos</div>
          </div>
        </div>
        <div className="frotas-kpi-card">
          <div className="frotas-kpi-icon info"><FiDollarSign /></div>
          <div>
            <div className="frotas-kpi-value">{fmt(data?.custoTotal)}</div>
            <div className="frotas-kpi-label">Custo total acumulado</div>
          </div>
        </div>
        <div className="frotas-kpi-card">
          <div className="frotas-kpi-icon success"><FiMap /></div>
          <div>
            <div className="frotas-kpi-value">{data?.totalVeiculos ?? 0}</div>
            <div className="frotas-kpi-label">Total de veículos</div>
          </div>
        </div>
        <div className="frotas-kpi-card">
          <div className="frotas-kpi-icon primary"><FiClipboard /></div>
          <div>
            <div className="frotas-kpi-value">{data?.checklistsHoje ?? 0}</div>
            <div className="frotas-kpi-label">Checklists hoje</div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
        <div className="frotas-section">
          <h2><FiAlertTriangle /> Alertas e vencimentos</h2>
          {!alertas.length ? (
            <div className="frotas-empty">Nenhum alerta no momento.</div>
          ) : (
            <div className="frotas-alert-list">
              {alertasNaTela.map((a, i) => (
                <div key={i} className={`frotas-alert-item ${a.severidade}`}>
                  <div>
                    <div className="frotas-alert-title">{a.titulo}</div>
                    <div className="frotas-alert-desc">{a.descricao}</div>
                    {/* Fase5-11: checklist com pendencia nao vence — mostra a data do registro */}
                    {a.tipo === 'checklist' ? (
                      a.data && <div className="frotas-alert-desc">Registrado em {dia(a.data)}</div>
                    ) : a.dias_restantes != null && (
                      <div className="frotas-alert-desc">
                        {a.dias_restantes < 0 ? `Vencido há ${Math.abs(a.dias_restantes)} dia(s)` : `${a.dias_restantes} dia(s) restantes`}
                      </div>
                    )}
                    {a.tipo === 'checklist' && ehGestor && a.referencia_id && (
                      <button type="button" className="frotas-btn frotas-btn-secondary frotas-btn-pendencia" onClick={() => setTratando(a)}>
                        Tratar pendência
                      </button>
                    )}
                    {/* Etapa 376 (C4, RN-376.02): ha uma viagem em andamento por veiculo, entao o filtro mostra exatamente ela. Limpa o
                        cache do painel: concluida a viagem, a volta nao mostra o alerta velho. */}
                    {a.tipo === 'viagem' && (
                      <Link to={`/frota/viagens?veiculo_id=${a.veiculo_id}&status=em_andamento`} onClick={invalidateFrotasDashboardCache}
                        className="frotas-btn frotas-btn-secondary frotas-btn-pendencia">
                        Ver viagem
                      </Link>
                    )}
                  </div>
                </div>
              ))}
              {alertas.length > ALERTAS_NO_PAINEL && (
                <button type="button" className="frotas-btn frotas-btn-secondary" aria-expanded={verTodos} onClick={() => setVerTodos((v) => !v)}>
                  {verTodos ? `Mostrar só os ${ALERTAS_NO_PAINEL} primeiros` : `Ver todos (${alertas.length})`}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="frotas-section">
          <h2><FiActivity /> Custos por categoria</h2>
          <div className="frotas-table-wrap">
            <table className="frotas-table">
              <tbody>
                <tr><td>Manutenções</td><td><strong>{fmt(data?.custoManutencao)}</strong></td></tr>
                <tr><td>Combustível</td><td><strong>{fmt(data?.custoCombustivel)}</strong></td></tr>
                <tr><td>Multas</td><td><strong>{fmt(data?.custoMultas)}</strong></td></tr>
                <tr><td>Documentos / Seguros</td><td><strong>{fmt(data?.custoDocumentos)}</strong></td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {tratando && (
        <JanelaTratarPendencia
          registroId={tratando.referencia_id}
          veiculoId={tratando.veiculo_id}
          placa={tratando.placa}
          onFechar={() => setTratando(null)}
          onTratada={() => load(true)}
        />
      )}

      {data?.ultimosAbastecimentos?.length > 0 && (
        <div className="frotas-section" style={{ marginTop: 20 }}>
          <h2><FiDroplet /> Últimos abastecimentos</h2>
          <div className="frotas-table-wrap">
            <table className="frotas-table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Placa</th>
                  <th>Litros</th>
                  <th>Valor</th>
                  <th>Posto</th>
                </tr>
              </thead>
              <tbody>
                {data.ultimosAbastecimentos.map((a) => (
                  <tr key={a.id}>
                    <td>{dia(a.data_abastecimento, '-')}</td>
                    <td><strong>{a.placa}</strong></td>
                    <td>{a.litros} L</td>
                    <td>{fmt(a.valor_total)}</td>
                    <td>{a.posto || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Frota Etapa 1 (T7): o MOTORISTA nao tem painel do gestor (o servidor responde 403 em /dashboard desde a RN-F1.16); quem abre
 * /frota com esse perfil vai direto para o portal dele. A regua e a do servidor (perfilFrota); quem decide continua sendo ele.
 */
const FrotasDashboard = () => {
  const { user } = useAuth();
  if (perfilFrota(getEffectiveUser(user)) === PERFIS_FROTA.MOTORISTA) {
    return <Navigate to="/frota/motorista" replace />;
  }
  return <PainelDoGestor />;
};

export default FrotasDashboard;
