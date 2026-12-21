/**
 * Etapa 367 (RN-367.01 a 05, B150) — Compras → Cotações → "Pedidos de cotação" (`/compras/cotacoes/pedidos`): o nome e o prazo que
 * agrupam as cotações recebidas para a mesma compra. Criar, editar e excluir (só sem cotação ligada — o servidor recusa com a contagem);
 * "Ver cotações" abre a aba Cotações filtrada pelo pedido. Nada é enviado ao fornecedor.
 *
 * Portas: `GET/POST /compras/pedidos-cotacao`, `PUT/DELETE /compras/pedidos-cotacao/:id` (portão do módulo Compras, o mesmo da cotação).
 * A rota fica sob `/compras/cotacoes/...` para o menu lateral continuar marcando "Cotações" (o menu não ganhou item novo).
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiArrowLeft, FiEdit, FiTrash2 } from 'react-icons/fi';
import api from '../../services/api';
import { hojeLocalISO, prazoVencido, urlDaAbaDoPedido, LITERAL_PRAZO_VENCIDO } from './regrasDoPedidoDeCotacao';
import '../Compras.css';

export const LITERAL_SEM_PEDIDOS = 'Nenhum pedido de cotação cadastrado';
export const confirmacaoExcluir = (nome) => `Excluir o pedido de cotação ${nome}?`;
const VAZIO = { nome: '', prazo: '', observacao: '' };

const mensagemDoErro = (e, padrao) => (e && e.response && e.response.data && e.response.data.error) || padrao;
const dataBR = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '-';
};

const PedidosDeCotacao = () => {
  const [lista, setLista] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [form, setForm] = useState(VAZIO);
  const [editandoId, setEditandoId] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const hoje = hojeLocalISO();

  const carregar = useCallback(async () => {
    try {
      const r = await api.get('/compras/pedidos-cotacao');
      setLista(Array.isArray(r.data) ? r.data : []);
    } catch (e) {
      toast.error(mensagemDoErro(e, 'Não foi possível carregar os pedidos de cotação.'));
    } finally {
      setCarregando(false);
    }
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  const limpar = () => { setForm(VAZIO); setEditandoId(null); };

  const salvar = async (ev) => {
    ev.preventDefault();
    if (salvando) return;
    setSalvando(true);
    try {
      const corpo = { nome: form.nome, prazo: form.prazo, observacao: form.observacao };
      if (editandoId) await api.put(`/compras/pedidos-cotacao/${editandoId}`, corpo);
      else await api.post('/compras/pedidos-cotacao', corpo);
      toast.success(editandoId ? 'Pedido de cotação salvo' : 'Pedido de cotação criado');
      limpar();
      await carregar();
    } catch (e) {
      toast.error(mensagemDoErro(e, 'Não foi possível salvar o pedido de cotação.'));
    } finally {
      setSalvando(false);
    }
  };

  const editar = (p) => {
    setEditandoId(p.id);
    setForm({ nome: p.nome || '', prazo: (p.prazo || '').slice(0, 10), observacao: p.observacao || '' });
  };

  const excluir = async (p) => {
    if (!window.confirm(confirmacaoExcluir(p.nome))) return;
    try {
      await api.delete(`/compras/pedidos-cotacao/${p.id}`);
      toast.success('Pedido de cotação excluído');
      if (editandoId === p.id) limpar();
      await carregar();
    } catch (e) {
      toast.error(mensagemDoErro(e, 'Não foi possível excluir o pedido de cotação.'));
    }
  };

  const coluna = { display: 'flex', flexDirection: 'column', gap: 4 };
  return (
    <div className="compras">
      <div className="page-header">
        <div>
          <Link to="/compras/cotacoes" className="btn-secondary" style={{ marginBottom: 8, display: 'inline-flex' }}>
            <FiArrowLeft /> Voltar para cotações
          </Link>
          <h1>Pedidos de cotação</h1>
          <p>Dê um nome e um prazo à compra que está cotando e ligue a ele as cotações que receber. Nada é enviado ao fornecedor.</p>
        </div>
      </div>

      <form className="filters" data-testid="pedido-cotacao-form" onSubmit={salvar} style={{ flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
        <label style={coluna}>Nome *
          <input data-testid="pedido-cotacao-nome" type="text" maxLength={120} value={form.nome}
            placeholder="Ex.: Rolamentos do motor W22 — dezembro" style={{ minWidth: 320 }}
            onChange={(e) => setForm({ ...form, nome: e.target.value })} />
        </label>
        <label style={coluna}>Prazo
          <input data-testid="pedido-cotacao-prazo" type="date" value={form.prazo} onChange={(e) => setForm({ ...form, prazo: e.target.value })} />
        </label>
        <label style={{ ...coluna, flex: 1, minWidth: 240 }}>Observação
          <input data-testid="pedido-cotacao-observacao" type="text" value={form.observacao}
            onChange={(e) => setForm({ ...form, observacao: e.target.value })} />
        </label>
        <button type="submit" className="btn-secondary" data-testid="pedido-cotacao-salvar" disabled={salvando}>
          {editandoId ? 'Salvar alterações' : 'Criar pedido de cotação'}
        </button>
        {editandoId && <button type="button" className="btn-secondary" onClick={limpar}>Cancelar</button>}
      </form>

      <div className="module-content">
        <div className="table-container">
          {carregando ? <div className="loading">Carregando...</div> : (
            <table className="data-table">
              <thead>
                <tr><th>Nome</th><th>Prazo</th><th>Cotações</th><th>Observação</th><th>Ações</th></tr>
              </thead>
              <tbody>
                {lista.length === 0 ? (
                  <tr><td colSpan="5" className="no-data">{LITERAL_SEM_PEDIDOS}</td></tr>
                ) : lista.map((p) => (
                  <tr key={p.id} data-testid={`pedido-cotacao-${p.id}`}>
                    <td><strong>{p.nome}</strong></td>
                    <td>
                      {dataBR(p.prazo)}
                      {prazoVencido(p.prazo, hoje) && (
                        <span className="status-badge" data-testid={`prazo-vencido-${p.id}`}
                          style={{ marginLeft: 8, backgroundColor: '#e74c3c20', color: '#c0392b' }}>
                          {LITERAL_PRAZO_VENCIDO}
                        </span>
                      )}
                    </td>
                    <td>{p.qtd_cotacoes || 0}</td>
                    <td>{p.observacao || '-'}</td>
                    <td>
                      <div className="action-buttons">
                        <Link to={urlDaAbaDoPedido(p.id)} className="btn-secondary" style={{ whiteSpace: 'nowrap', flexShrink: 0 }} data-testid={`ver-cotacoes-${p.id}`}>Ver cotações</Link>
                        <button type="button" className="btn-icon" title="Editar" data-testid={`editar-pedido-cotacao-${p.id}`} onClick={() => editar(p)}>
                          <FiEdit />
                        </button>
                        <button type="button" className="btn-icon btn-danger" title="Excluir" data-testid={`excluir-pedido-cotacao-${p.id}`}
                          onClick={() => excluir(p)}>
                          <FiTrash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default PedidosDeCotacao;
