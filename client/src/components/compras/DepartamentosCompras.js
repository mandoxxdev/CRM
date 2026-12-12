/**
 * Etapa 331 (RN-PC.20, RN-331.08) — Compras → Departamentos: a lista de departamentos (a do campo Departamento da requisição e do
 * destino do item dividido do pedido). Começa com os do sistema (os módulos e os setores de fábrica); aqui o Compras cadastra os
 * extras, renomeia o que cadastrou (se ainda não foi usado) e desativa/reativa. Sem exclusão.
 *
 * Portas: `GET/POST /compras/departamentos`, `PUT /compras/departamentos/:id`, `PATCH /compras/departamentos/:id/ativo`. Quem grava é
 * quem cadastra material (`/compras/materiais/aux/minhas-permissoes`: admin do módulo Compras ou do sistema); para os outros, só o
 * aviso, sem pedir a lista — como Compras → Tipos de Material. As recusas do servidor aparecem literais (toast de erro).
 */
import React, { useCallback, useEffect, useState } from 'react';
import { FiUsers } from 'react-icons/fi';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { useAlmoxPermissoes } from '../../hooks/useAlmoxPermissoes';
import { ROTAS_COMPRAS } from '../almoxarifado/rotasCadastroMaterial';
import '../almoxarifado/Almoxarifado.css';

export const AVISO_SEM_ACESSO_DEPARTAMENTOS = 'Seu acesso não permite cadastrar departamentos. Peça a um administrador do sistema '
  + 'para marcar você como administrador do módulo Compras.';
export const ORIGEM_ROTULO = { modulo: 'Módulo do sistema', sistema: 'Do sistema', compras: 'Cadastrado no Compras' };
export const confirmacaoDesativar = (nome) => `Desativar o departamento ${nome}? Ele sai das listas do pedido de compra e da `
  + 'requisição; o que já foi gravado com ele continua.';

const mensagemDoErro = (e, padrao) => (e && e.response && e.response.data && e.response.data.error) || padrao;

function ListaDepartamentos() {
  const [lista, setLista] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [novo, setNovo] = useState('');
  const [editando, setEditando] = useState(null); // { id, nome }
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const r = await api.get('/compras/departamentos');
      setLista(Array.isArray(r.data) ? r.data : []);
    } catch (e) {
      toast.error(mensagemDoErro(e, 'Não foi possível carregar os departamentos.'));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  const gravar = async (fn, sucesso) => {
    setSalvando(true);
    try {
      await fn();
      toast.success(sucesso);
      await carregar();
      return true;
    } catch (e) {
      toast.error(mensagemDoErro(e, 'Não foi possível salvar o departamento.'));
      return false;
    } finally {
      setSalvando(false);
    }
  };

  const cadastrar = async (ev) => {
    ev.preventDefault();
    const ok = await gravar(() => api.post('/compras/departamentos', { nome: novo }), 'Departamento cadastrado');
    if (ok) setNovo('');
  };
  const salvarNome = async () => {
    const ok = await gravar(() => api.put(`/compras/departamentos/${editando.id}`, { nome: editando.nome }), 'Departamento renomeado');
    if (ok) setEditando(null);
  };
  const mudarAtivo = async (d, ativo) => {
    if (!ativo && !window.confirm(confirmacaoDesativar(d.nome))) return;
    await gravar(() => api.patch(`/compras/departamentos/${d.id}/ativo`, { ativo }),
      ativo ? 'Departamento reativado' : 'Departamento desativado');
  };

  return (
    <>
      <form className="almox-filters" onSubmit={cadastrar} style={{ gap: 8, marginBottom: 16 }}>
        <input className="almox-input" data-testid="departamento-novo" placeholder="Nome do departamento (ex.: Pintura)"
          value={novo} maxLength={60} onChange={(e) => setNovo(e.target.value)} style={{ maxWidth: 360 }} />
        <button type="submit" className="btn-almox-primary" disabled={salvando}>Cadastrar</button>
      </form>
      {carregando ? (
        <div className="almox-loading">Carregando...</div>
      ) : (
        <div className="almox-table-container">
          <table className="almox-table">
            <thead>
              <tr><th>Nome</th><th>Origem</th><th>Situação</th><th>Ações</th></tr>
            </thead>
            <tbody>
              {lista.map((d) => (
                <tr key={d.id} data-testid={`departamento-${d.id}`} style={d.ativo ? undefined : { opacity: 0.6 }}>
                  <td>
                    {editando && editando.id === d.id ? (
                      <input className="almox-input" data-testid={`departamento-nome-${d.id}`} value={editando.nome} maxLength={60}
                        onChange={(e) => setEditando({ ...editando, nome: e.target.value })} />
                    ) : d.nome}
                  </td>
                  <td>{ORIGEM_ROTULO[d.origem] || d.origem}{d.em_uso ? ' · já usado' : ''}</td>
                  <td>{d.ativo ? 'Ativo' : 'Desativado'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {editando && editando.id === d.id ? (
                      <>
                        <button type="button" className="btn-almox-primary" disabled={salvando} onClick={salvarNome}>Salvar</button>{' '}
                        <button type="button" className="btn-almox-secondary" onClick={() => setEditando(null)}>Cancelar</button>
                      </>
                    ) : (
                      <>
                        {d.origem === 'compras' && !d.em_uso && (
                          <button type="button" className="btn-almox-secondary" disabled={salvando}
                            onClick={() => setEditando({ id: d.id, nome: d.nome })}>Renomear</button>
                        )}{' '}
                        {d.origem !== 'modulo' && (d.ativo ? (
                          <button type="button" className="btn-almox-secondary" disabled={salvando}
                            onClick={() => mudarAtivo(d, false)}>Desativar</button>
                        ) : (
                          <button type="button" className="btn-almox-secondary" disabled={salvando}
                            onClick={() => mudarAtivo(d, true)}>Reativar</button>
                        ))}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

const DepartamentosCompras = () => {
  const { pode, loading } = useAlmoxPermissoes(ROTAS_COMPRAS.api.permissoes);
  const podeGravar = pode('criar_material') || pode('editar_material');

  return (
    <div className="almox-page">
      <div className="almox-header">
        <div>
          <h1>Departamentos</h1>
          <p>Compras · Departamentos do pedido de compra e da requisição (os do sistema e os cadastrados aqui)</p>
        </div>
      </div>
      {loading ? null : podeGravar ? (
        <ListaDepartamentos />
      ) : (
        <div className="almox-empty" data-testid="departamentos-sem-acesso">
          <FiUsers size={48} style={{ opacity: 0.3, display: 'block', margin: '0 auto 12px' }} />
          <p>{AVISO_SEM_ACESSO_DEPARTAMENTOS}</p>
        </div>
      )}
    </div>
  );
};

export default DepartamentosCompras;
