import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiPlus, FiSearch, FiX, FiLayers, FiAlertCircle } from 'react-icons/fi';
import api from '../../services/api';
import SeletorCliente from '../proposta/SeletorCliente';
import { reais, data, dataHora, STATUS_ORDEM, paraApi, erroDaApi } from './formato';
import './Industrializacao.css';

/**
 * Lista de ordens de industrialização (Etapa 291, tela 1): código, cliente, status, material líquido, saldo a pagar, última
 * movimentação; filtro por cliente e status. "Nova ordem" pergunta só o que não está em documento nenhum: cliente, valor do pedido,
 * entrada e se o material abate do pedido — tudo editável depois na Apuração.
 */
export default function OrdensIndustrializacao() {
  const navigate = useNavigate();
  const [ordens, setOrdens] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [status, setStatus] = useState('');
  const [cliente, setCliente] = useState({ id: '', nome: '' });
  const [busca, setBusca] = useState('');
  const [nova, setNova] = useState(null);

  const carregar = useCallback(() => {
    setCarregando(true);
    api.get('/comercial/industrializacao/ordens', { params: { status: status || undefined, cliente_id: cliente.id || undefined } })
      .then(({ data: d }) => setOrdens(Array.isArray(d) ? d : []))
      .catch((e) => toast.error(erroDaApi(e, 'Não foi possível carregar as ordens.')))
      .finally(() => setCarregando(false));
  }, [status, cliente.id]);
  useEffect(() => { carregar(); }, [carregar]);

  const t = busca.trim().toLowerCase();
  const visiveis = t ? ordens.filter((o) => `${o.codigo} ${o.cliente_nome || ''} ${o.descricao || ''}`.toLowerCase().includes(t)) : ordens;

  return (
    <div className="ind-page">
      <div className="ind-cabecalho">
        <div>
          <h1>Industrialização</h1>
          <p>Material comprado pelo cliente para a GMP industrializar: o que entrou, contra qual orçamento, e quanto falta pagar.</p>
        </div>
        <button type="button" className="ind-btn ind-btn-pri" onClick={() => setNova({ cliente_id: '', cliente_nome: '', descricao: '', valor_pedido: '', entrada: '', entrada_data: new Date().toISOString().slice(0, 10), deduz: true })}>
          <FiPlus /> Nova ordem
        </button>
      </div>

      <div className="ind-painel">
        <div className="ind-filtros">
          <div className="ind-busca"><FiSearch /><input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por código, cliente ou descrição" /></div>
          <div className="ind-filtro-cliente">
            <SeletorCliente id="ind-filtro-cliente" valor={cliente.id ? String(cliente.id) : ''} rotulo={cliente.nome} onEscolher={(id, c) => setCliente({ id, nome: c ? (c.nome_fantasia || c.razao_social) : '' })} />
            {cliente.id ? <button type="button" className="ind-icone" title="Todos os clientes" onClick={() => setCliente({ id: '', nome: '' })}><FiX /></button> : null}
          </div>
          <select className="ind-select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="">Todos os status</option>
            {Object.entries(STATUS_ORDEM).map(([k, v]) => <option key={k} value={k}>{v.rotulo}</option>)}
          </select>
        </div>

        {carregando ? <div className="ind-carregando">Carregando…</div> : visiveis.length === 0 ? (
          <div className="ind-vazio">
            <div className="ind-vazio-icone"><FiLayers /></div>
            <h3>{ordens.length ? 'Nenhuma ordem com esse filtro' : 'Nenhuma ordem ainda'}</h3>
            <p>Crie uma ordem para o cliente e suba as notas fiscais (XML ou PDF) e as propostas dos fornecedores, em lote.</p>
          </div>
        ) : (
          <div className="ind-tabela-wrap">
            <table className="ind-tabela">
              <thead><tr><th>Código</th><th>Cliente</th><th>Status</th><th className="num">Material líquido</th><th className="num">Saldo a pagar</th><th>Última movimentação</th></tr></thead>
              <tbody>
                {visiveis.map((o) => (
                  <tr key={o.id} className="clicavel" onClick={() => navigate(`/comercial/industrializacao/${o.id}`)}>
                    <td><b>{o.codigo}</b>{o.descricao ? <span className="ind-sub">{o.descricao}</span> : null}</td>
                    <td>{o.cliente_nome || '—'}</td>
                    <td><span className={`ind-selo ${(STATUS_ORDEM[o.status] || {}).cor}`}>{(STATUS_ORDEM[o.status] || {}).rotulo || o.status}</span>
                      {o.pendencias ? <span className="ind-pend" title="Pendências"><FiAlertCircle /> {o.pendencias}</span> : null}</td>
                    <td className="num">{reais(o.material_liquido)}</td>
                    <td className="num">{o.saldo_a_pagar == null ? <span className="ind-mudo">informe o pedido</span> : reais(o.saldo_a_pagar)}</td>
                    <td>{o.ultima_movimentacao ? dataHora(o.ultima_movimentacao) : data(o.data_abertura)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {nova && <NovaOrdem valores={nova} setValores={setNova} onCriada={(id) => navigate(`/comercial/industrializacao/${id}`)} />}
    </div>
  );
}

function NovaOrdem({ valores, setValores, onCriada }) {
  const [salvando, setSalvando] = useState(false);
  const v = valores;
  const set = (k) => (e) => setValores({ ...v, [k]: e && e.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e });
  const criar = async (e) => {
    e.preventDefault();
    setSalvando(true);
    try {
      const corpo = { cliente_id: v.cliente_id, descricao: v.descricao, valor_pedido: paraApi(v.valor_pedido), material_deduz_do_pedido: v.deduz };
      if (paraApi(v.entrada)) corpo.entrada = { valor: paraApi(v.entrada), data: v.entrada_data };
      const { data: r } = await api.post('/comercial/industrializacao/ordens', corpo);
      toast.success(`Ordem ${r.codigo} criada.`);
      onCriada(r.id);
    } catch (err) {
      toast.error(erroDaApi(err, 'Não foi possível criar a ordem.'));
      setSalvando(false);
    }
  };
  return (
    <div className="ind-janela-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) setValores(null); }}>
      <form className="ind-janela" onSubmit={criar}>
        <div className="ind-janela-topo"><h3>Nova ordem de industrialização</h3><button type="button" className="ind-icone" onClick={() => setValores(null)}><FiX /></button></div>
        <label className="ind-campo"><span>Cliente</span>
          <SeletorCliente id="ind-nova-cliente" valor={v.cliente_id ? String(v.cliente_id) : ''} rotulo={v.cliente_nome}
            onEscolher={(id, c) => setValores({ ...v, cliente_id: id, cliente_nome: c ? (c.razao_social || c.nome_fantasia) : '' })} />
        </label>
        <label className="ind-campo"><span>Descrição</span><input value={v.descricao} onChange={set('descricao')} placeholder="Ex.: estrutura do silo 3" /></label>
        <div className="ind-linha2">
          <label className="ind-campo"><span>Valor do pedido</span><input inputMode="decimal" value={v.valor_pedido} onChange={set('valor_pedido')} placeholder="0,00 (pode informar depois)" /></label>
          <label className="ind-campo"><span>Entrada recebida</span><input inputMode="decimal" value={v.entrada} onChange={set('entrada')} placeholder="0,00" /></label>
          <label className="ind-campo"><span>Data da entrada</span><input type="date" value={v.entrada_data} onChange={set('entrada_data')} /></label>
        </div>
        <label className="ind-check"><input type="checkbox" checked={v.deduz} onChange={set('deduz')} />
          <span><b>O material comprado pelo cliente abate do valor do pedido</b><br /><small>Desmarque se o material corre por fora (o saldo fica pedido − pagamentos).</small></span></label>
        <div className="ind-janela-acoes">
          <button type="button" className="ind-btn ind-btn-sec" onClick={() => setValores(null)}>Cancelar</button>
          <button type="submit" className="ind-btn ind-btn-pri" disabled={salvando || !v.cliente_id}>{salvando ? 'Criando…' : 'Criar ordem'}</button>
        </div>
      </form>
    </div>
  );
}
