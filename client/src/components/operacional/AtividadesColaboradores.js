import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import useUltimoPedido from '../../hooks/useUltimoPedido';
import { toast } from 'react-toastify';
import { FiPlus, FiSearch, FiCheckCircle, FiEdit } from 'react-icons/fi';
import { SkeletonTable } from '../SkeletonLoader';
import AtividadeForm from './AtividadeForm';
import { casaBuscaSemAcento } from '../../utils/buscaNoNavegador';
import { diaEHora, fraseDoErro, porExtenso } from '../../utils/rotulosFabrica';
import './Operacional.css';

const AtividadesColaboradores = () => {
  const [atividades, setAtividades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [selectedAtividade, setSelectedAtividade] = useState(null);

  useEffect(() => {
    loadAtividades();
    const interval = setInterval(loadAtividades, 30000); // Atualizar a cada 30s
    return () => clearInterval(interval);
  // Etapa 160 (RN-160.05, C394): a busca filtra no navegador (abaixo) — digitar nao recarrega a lista
  }, [filterStatus]);

  // Etapa 161 (RN-161.01, C396): so o ULTIMO pedido mexe na lista — a resposta, o erro (o aviso) e o fim do carregando de um pedido
  // anterior (o filtro velho; tambem o intervalo de 30 s e o finalizar) sao descartados; o descarte e return, nunca erro
  const novoPedido = useUltimoPedido();
  const loadAtividades = async () => {
    const ehUltimo = novoPedido();
    try {
      setLoading(true);
      const response = await api.get('/operacional/atividades-colaboradores', {
        params: { status: filterStatus || undefined }
      });
      if (!ehUltimo()) return;
      setAtividades(response.data || []);
    } catch (error) {
      if (!ehUltimo()) return;
      console.error('Erro ao carregar atividades:', error);
      toast.error('Erro ao carregar atividades');
    } finally {
      if (ehUltimo()) setLoading(false);
    }
  };

  const handleFinalizar = async (atividade) => {
    try {
      await api.put(`/operacional/atividades-colaboradores/${atividade.id}`, {
        // so o que muda: a linha inteira desfaria a correcao que outra pessoa acabou de gravar
        status: 'concluida',
        data_fim: new Date().toISOString(),
        updated_at: atividade.updated_at
      });
      toast.success('Atividade finalizada');
      loadAtividades();
    } catch (error) {
      toast.error(fraseDoErro(error, 'Erro ao finalizar atividade'));
      if (error.response?.status === 409) loadAtividades();
    }
  };

  // Etapa 160 (RN-160.05, C394): a caixa Buscar nao ia a lugar nenhum — filtra a lista carregada nas colunas mostradas
  const visiveis = atividades.filter((a) => casaBuscaSemAcento(search, a.colaborador_nome, a.tipo_atividade, porExtenso(a.tipo_atividade), a.descricao, a.numero_os));

  if (showForm) {
    return <AtividadeForm atividade={selectedAtividade} onClose={() => { setShowForm(false); setSelectedAtividade(null); loadAtividades(); }} />;
  }

  return (
    <div className="operacional-list">
      <div className="list-header">
        <div className="search-filters">
          <div className="search-box">
            <FiSearch />
            <input type="text" placeholder="Buscar atividade..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="filter-select">
            <option value="">Todas</option>
            <option value="em_andamento">Em Andamento</option>
            <option value="concluida">Concluída</option>
            <option value="cancelada">Cancelada</option>
          </select>
        </div>
        <button className="btn-primary" onClick={() => { setSelectedAtividade(null); setShowForm(true); }}>
          <FiPlus /> Nova Atividade
        </button>
      </div>

      {loading ? (
        <SkeletonTable rows={8} cols={7} />
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Tipo</th>
                <th>Descrição</th>
                <th>OS</th>
                <th>Status</th>
                <th>Início</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.length === 0 ? (
                <tr><td colSpan="7" className="no-data">Nenhuma atividade encontrada</td></tr>
              ) : (
                visiveis.map((atividade) => (
                  <tr key={atividade.id}>
                    <td><strong>{atividade.colaborador_nome}</strong></td>
                    <td>{porExtenso(atividade.tipo_atividade)}</td>
                    <td>{atividade.descricao || '-'}</td>
                    <td>{atividade.numero_os || '-'}</td>
                    <td><span className={`status-badge status-${atividade.status}`}>{porExtenso(atividade.status)}</span></td>
                    <td>{diaEHora(atividade.data_inicio)}</td>
                    <td>
                      {atividade.status === 'em_andamento' && (
                        <>
                          <button className="btn-icon" onClick={() => handleFinalizar(atividade)} title="Finalizar" aria-label="Finalizar">
                            <FiCheckCircle />
                          </button>
                          <button className="btn-icon" onClick={() => { setSelectedAtividade(atividade); setShowForm(true); }} title="Editar" aria-label="Editar">
                            <FiEdit />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default AtividadesColaboradores;
