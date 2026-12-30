import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import useUltimoPedido from '../../hooks/useUltimoPedido';
import { toast } from 'react-toastify';
import { FiPlus, FiSearch, FiCheckCircle, FiXCircle, FiEdit, FiRotateCcw } from 'react-icons/fi';
import { SkeletonTable } from '../SkeletonLoader';
import HoraExtraForm from './HoraExtraForm';
import { casaBuscaSemAcento } from '../../utils/buscaNoNavegador';
import { dia, fraseDoErro, horas, porExtenso } from '../../utils/rotulosFabrica';
import { useAuth } from '../../context/AuthContext';
import { isSystemAdmin, isModuleAdmin } from '../../utils/systemPermissions';
import RejeitarHoraExtraModal, { ReabrirHoraExtraModal } from './RejeitarHoraExtraModal';
import './Operacional.css';

// Etapa 379 (RN-379.05): o servidor recusa a propria com a frase dele; a tela trava antes e diz por que.
export const PROPRIA_NAO_APROVA = 'Você não pode aprovar a sua própria hora extra. Peça a outro gestor.';

const HorasExtras = () => {
  // Etapa 374 (B1838): corrigir e rejeitar e do administrador do sistema ou do Operacional; desde a 379 (RN-379.04), aprovar tambem; quem decide e o servidor
  const { user } = useAuth();
  const administra = isSystemAdmin(user) || isModuleAdmin(user, 'operacional');
  const [horasExtras, setHorasExtras] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [selectedHoraExtra, setSelectedHoraExtra] = useState(null);
  const [rejeitando, setRejeitando] = useState(null);
  const [reabrindo, setReabrindo] = useState(null);

  useEffect(() => {
    loadHorasExtras();
  // Etapa 160 (RN-160.05, C394): a busca filtra no navegador (abaixo) — digitar nao recarrega a lista
  }, [filterStatus]);

  // Etapa 161 (RN-161.01, C396): so o ULTIMO pedido mexe na lista — a resposta, o erro (o aviso) e o fim do carregando de um pedido
  // anterior (o filtro velho; tambem quem recarrega depois de aprovar ou salvar) sao descartados; o descarte e return, nunca erro
  const novoPedido = useUltimoPedido();
  const loadHorasExtras = async () => {
    const ehUltimo = novoPedido();
    try {
      setLoading(true);
      const response = await api.get('/operacional/horas-extras', {
        params: { status: filterStatus || undefined }
      });
      if (!ehUltimo()) return;
      setHorasExtras(response.data || []);
    } catch (error) {
      if (!ehUltimo()) return;
      console.error('Erro ao carregar horas extras:', error);
      toast.error('Erro ao carregar horas extras');
    } finally {
      if (ehUltimo()) setLoading(false);
    }
  };

  const handleAprovar = async (he) => {
    try {
      // a versao que esta na tela: se alguem corrigiu as horas nesse meio tempo, o servidor recusa
      await api.put(`/operacional/horas-extras/${he.id}/aprovar`, { updated_at: he.updated_at });
      toast.success('Horas extras aprovadas');
      loadHorasExtras();
    } catch (error) {
      toast.error(fraseDoErro(error, 'Erro ao aprovar horas extras'));
      if (error.response?.status === 409) loadHorasExtras();
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
  };

  // Etapa 160 (RN-160.05, C394): a caixa Buscar nao ia a lugar nenhum — filtra a lista carregada nas colunas mostradas
  const visiveis = horasExtras.filter((he) => casaBuscaSemAcento(search, he.colaborador_nome, he.tipo_hora_extra, porExtenso(he.tipo_hora_extra), he.motivo_rejeicao, he.motivo_reabertura));

  if (showForm) {
    return <HoraExtraForm horaExtra={selectedHoraExtra} veValor={administra} onClose={() => { setShowForm(false); setSelectedHoraExtra(null); loadHorasExtras(); }} />;
  }

  return (
    <div className="operacional-list">
      <div className="list-header">
        <div className="search-filters">
          <div className="search-box">
            <FiSearch />
            <input type="text" placeholder="Buscar..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="filter-select">
            <option value="">Todos os status</option>
            <option value="pendente">Pendente</option>
            <option value="aprovado">Aprovado</option>
            <option value="rejeitado">Rejeitado</option>
          </select>
        </div>
        <button className="btn-primary" onClick={() => { setSelectedHoraExtra(null); setShowForm(true); }}>
          <FiPlus /> Nova Hora Extra
        </button>
      </div>

      {loading ? (
        <SkeletonTable rows={8} cols={administra ? 7 : 6} />
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Data</th>
                <th>Horas Extras</th>
                <th>Tipo</th>
                {/* Etapa 384 (RN-384.02): o valor e dado de salario — so quem administra o Operacional ve (o servidor nem manda aos demais) */}
                {administra && <th>Valor Total</th>}
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.length === 0 ? (
                <tr><td colSpan={administra ? 7 : 6} className="no-data">Nenhuma hora extra encontrada</td></tr>
              ) : (
                visiveis.map((he) => (
                  <tr key={he.id}>
                    <td><strong>{he.colaborador_nome}</strong></td>
                    <td>{dia(he.data)}</td>
                    <td>{horas(he.horas_extras)}</td>
                    <td>{porExtenso(he.tipo_hora_extra)}</td>
                    {administra && <td>{formatCurrency(he.valor_total)}</td>}
                    <td>
                      <span className={`status-badge status-${he.status}`}>{porExtenso(he.status)}</span>
                      {he.motivo_rejeicao && (
                        <small className="motivo-da-rejeicao">{he.motivo_rejeicao}{he.rejeitador_nome ? ` (${he.rejeitador_nome})` : ''}</small>
                      )}
                      {/* Etapa 388 (RN-388.07): a pendente que foi reaberta diz por que e quem reabriu */}
                      {he.status === 'pendente' && he.motivo_reabertura && (
                        <small className="motivo-da-rejeicao">Reaberta: {he.motivo_reabertura}{he.reabridor_nome ? ` (${he.reabridor_nome})` : ''}</small>
                      )}
                    </td>
                    <td>
                      {he.status === 'pendente' && (
                        <>
                          {/* Etapa 379 (RN-379.04/05): aprovar e de quem administra; a propria (lancada por mim ou minha) fica travada, com o porque */}
                          {administra && (
                            <button className="btn-icon" onClick={() => handleAprovar(he)} disabled={he.propria === 1}
                              title={he.propria === 1 ? PROPRIA_NAO_APROVA : 'Aprovar'} aria-label="Aprovar">
                              <FiCheckCircle />
                            </button>
                          )}
                          {administra && (
                            <>
                              <button className="btn-icon" onClick={() => setRejeitando(he)} title="Rejeitar" aria-label="Rejeitar">
                                <FiXCircle />
                              </button>
                              <button className="btn-icon" onClick={() => { setSelectedHoraExtra(he); setShowForm(true); }} title="Editar" aria-label="Editar">
                                <FiEdit />
                              </button>
                            </>
                          )}
                        </>
                      )}
                      {/* Etapa 388 (RN-388.07, B1839): a aprovada ou rejeitada por engano reabre, com motivo — so quem administra; quem decide e o servidor */}
                      {administra && ['aprovado', 'rejeitado'].includes(he.status) && (
                        <button className="btn-icon" onClick={() => setReabrindo(he)} title="Reabrir" aria-label="Reabrir">
                          <FiRotateCcw />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
      {rejeitando && (
        <RejeitarHoraExtraModal
          horaExtra={rejeitando}
          onFechar={() => setRejeitando(null)}
          onDesatualizada={loadHorasExtras}
          onFeita={() => { setRejeitando(null); toast.success('Hora extra rejeitada'); loadHorasExtras(); }}
        />
      )}
      {reabrindo && (
        <ReabrirHoraExtraModal
          horaExtra={reabrindo}
          onFechar={() => setReabrindo(null)}
          onDesatualizada={loadHorasExtras}
          onFeita={() => { setReabrindo(null); toast.success('Hora extra reaberta. Ela voltou a pendente.'); loadHorasExtras(); }}
        />
      )}
    </div>
  );
};

export default HorasExtras;
