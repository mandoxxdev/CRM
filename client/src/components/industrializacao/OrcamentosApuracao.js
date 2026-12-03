import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { FiPlus, FiX, FiTrash2, FiEdit3, FiDownload, FiFileText, FiAlertTriangle, FiRefreshCw } from 'react-icons/fi';
import api from '../../services/api';
import { baixarArquivoProtegido } from '../../utils/baixarArquivoProtegido';
import { reais, qtd, unitario, data, dataHora, cnpj, paraApi, paraCampo, erroDaApi } from './formato';

const BASE = '/comercial/industrializacao';

/* ================================================================== Orçamentos */

/** Orçamentos (tela 6): as propostas com o saldo por item — orçado, faturado (acumulado entre as notas) e a faturar (pode ser negativo). */
export function AbaOrcamentos({ d, recarregar }) {
  const [form, setForm] = useState(null); // null | { orcamento? }
  const excluir = async (o) => {
    if (!window.confirm(`Excluir o orçamento ${o.numero}? Os itens de nota ligados a ele ficam sem orçamento.`)) return;
    try { await api.delete(`${BASE}/orcamentos/${o.id}`); recarregar(); } catch (e) { toast.error(erroDaApi(e, 'Não foi possível excluir.')); }
  };
  const revincular = async () => {
    try {
      const { data: r } = await api.post(`${BASE}/ordens/${d.ordem.id}/vincular`);
      toast.success(`Vínculo refeito: ${r.automaticos} automático(s), ${r.sugeridos} a confirmar, ${r.sem_orcamento} sem orçamento.`);
      recarregar();
    } catch (e) { toast.error(erroDaApi(e, 'Não foi possível refazer o vínculo.')); }
  };
  return (
    <div className="ind-painel">
      <div className="ind-barra">
        <span className="ind-mudo">Total orçado {reais(d.apuracao.total_orcado)}</span>
        <span className="ind-acoes-inline">
          <button type="button" className="ind-btn ind-btn-sec" onClick={revincular} title="Liga de novo os itens das notas aos orçamentos (não mexe no que alguém confirmou)"><FiRefreshCw /> Refazer vínculo</button>
          <button type="button" className="ind-btn ind-btn-pri" onClick={() => setForm({})}><FiPlus /> Novo orçamento</button>
        </span>
      </div>
      {d.orcamentos.length === 0 && <div className="ind-vazio"><p>Nenhum orçamento. Suba a proposta do fornecedor em Documentos ou lance aqui.</p></div>}
      {d.orcamentos.map((o) => (
        <div key={o.id} className="ind-orc">
          <div className="ind-orc-topo">
            <div><b>Orçamento {o.numero}</b> <span className="ind-mudo">· {o.fornecedor_nome || cnpj(o.fornecedor_cnpj) || 'fornecedor?'} · {data(o.data_emissao)}
              {o.condicao_pagamento ? ` · ${o.condicao_pagamento}` : ''}{o.validade ? ` · válido até ${data(o.validade)}` : ''}</span>
              {o.status === 'precisa_revisao' ? <span className="ind-selo laranja">Lido automaticamente: confira</span> : null}</div>
            <div className="ind-acoes-inline">
              <b>{reais(o.valor_total)}</b>
              <button type="button" className="ind-icone" title="Editar" onClick={() => setForm({ orcamento: o })}><FiEdit3 /></button>
              <button type="button" className="ind-icone perigo" title="Excluir" onClick={() => excluir(o)}><FiTrash2 /></button>
            </div>
          </div>
          <table className="ind-tabela interna">
            <thead><tr><th>Item</th><th className="num">Unitário</th><th className="num">Valor</th><th className="num">Orçado</th><th className="num">Faturado</th><th className="num">A faturar</th></tr></thead>
            <tbody>{o.itens.map((oi) => {
              const neg = String(oi.saldo).startsWith('-');
              return (
                <tr key={oi.id}>
                  <td className="ind-quebra">{oi.codigo ? <span className="ind-mudo">{oi.codigo} · </span> : null}{oi.descricao}</td>
                  <td className="num">{unitario(oi.valor_unitario)}</td>
                  <td className="num">{reais(oi.valor_total)}</td>
                  <td className="num">{qtd(oi.quantidade)} {oi.unidade}</td>
                  <td className="num">{qtd(oi.faturado)}</td>
                  <td className={`num${neg ? ' negativo' : ''}`}>{qtd(oi.saldo)}{neg ? <FiAlertTriangle title="Faturado acima do orçado" /> : null}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      ))}
      {form && <FormOrcamento d={d} orcamento={form.orcamento} fechar={() => setForm(null)} recarregar={recarregar} />}
    </div>
  );
}

const ITEM_VAZIO = { codigo: '', descricao: '', unidade: '', quantidade: '', valor_unitario: '', desconto: '', valor_total: '' };

export function FormOrcamento({ d, orcamento, documentoId, fechar, recarregar }) {
  const o = orcamento || {};
  const [v, setV] = useState({
    numero: o.numero || '', fornecedor_id: o.fornecedor_id || '', fornecedor_nome: o.fornecedor_nome || '', fornecedor_cnpj: o.fornecedor_cnpj || '',
    data_emissao: o.data_emissao || '', validade: o.validade || '', condicao_pagamento: o.condicao_pagamento || '',
    valor_ipi: o.valor_ipi && o.valor_ipi !== '0.00' ? paraCampo(o.valor_ipi) : '', valor_total: '',
  });
  const [itens, setItens] = useState(o.itens && o.itens.length ? o.itens.map((x) => ({
    codigo: x.codigo || '', descricao: x.descricao || '', unidade: x.unidade || '', quantidade: paraCampo(x.quantidade).replace(/,?0+$/, ''),
    valor_unitario: paraCampo(x.valor_unitario), desconto: x.desconto && x.desconto !== '0.00' ? paraCampo(x.desconto) : '', valor_total: paraCampo(x.valor_total),
  })) : [{ ...ITEM_VAZIO }]);
  const [fornecedores, setFornecedores] = useState([]);
  const [salvando, setSalvando] = useState(false);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const setItem = (i, k) => (e) => setItens(itens.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)));
  useEffect(() => {
    const q = v.fornecedor_nome;
    if (!q || q.length < 2) return undefined;
    const t = setTimeout(() => api.get(`${BASE}/fornecedores`, { params: { q } }).then(({ data: r }) => setFornecedores(r)).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [v.fornecedor_nome]);

  const salvar = async (e) => {
    e.preventDefault();
    setSalvando(true);
    const corpo = {
      ...v, fornecedor_id: v.fornecedor_id || undefined, documento_id: documentoId || undefined, valor_ipi: paraApi(v.valor_ipi), valor_total: paraApi(v.valor_total),
      itens: itens.filter((x) => x.descricao).map((x) => ({
        ...x, quantidade: paraApi(x.quantidade) || '0', valor_unitario: paraApi(x.valor_unitario) || '0', desconto: paraApi(x.desconto), valor_total: paraApi(x.valor_total),
      })),
    };
    try {
      if (o.id) await api.put(`${BASE}/orcamentos/${o.id}`, corpo); else await api.post(`${BASE}/ordens/${d.ordem.id}/orcamentos`, corpo);
      toast.success('Orçamento gravado.');
      fechar(); recarregar();
    } catch (err) {
      toast.error(erroDaApi(err, 'Não foi possível gravar o orçamento.'));
      setSalvando(false);
    }
  };
  return (
    <div className="ind-janela-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) fechar(); }}>
      <form className="ind-janela larga" onSubmit={salvar}>
        <div className="ind-janela-topo"><h3>{o.id ? `Orçamento ${o.numero}` : 'Novo orçamento'}</h3><button type="button" className="ind-icone" onClick={fechar}><FiX /></button></div>
        <div className="ind-grade">
          <label className="ind-campo"><span>Número</span><input required value={v.numero} onChange={set('numero')} /></label>
          <label className="ind-campo largo"><span>Fornecedor (cadastro do Compras)</span>
            <input list="ind-orc-forn" value={v.fornecedor_nome} onChange={(e) => {
              const f = fornecedores.find((x) => x.nome === e.target.value);
              setV({ ...v, fornecedor_nome: e.target.value, fornecedor_id: f ? f.id : '', fornecedor_cnpj: f ? (f.cnpj || '').replace(/\D/g, '') : v.fornecedor_cnpj });
            }} />
            <datalist id="ind-orc-forn">{fornecedores.map((f) => <option key={f.id} value={f.nome}>{cnpj(f.cnpj)}</option>)}</datalist>
          </label>
          <label className="ind-campo"><span>CNPJ</span><input value={v.fornecedor_cnpj} onChange={set('fornecedor_cnpj')} /></label>
          <label className="ind-campo"><span>Data</span><input type="date" value={v.data_emissao} onChange={set('data_emissao')} /></label>
          <label className="ind-campo"><span>Validade</span><input type="date" value={v.validade} onChange={set('validade')} /></label>
          <label className="ind-campo"><span>Condição de pagamento</span><input value={v.condicao_pagamento} onChange={set('condicao_pagamento')} /></label>
          <label className="ind-campo"><span>IPI</span><input inputMode="decimal" value={v.valor_ipi} onChange={set('valor_ipi')} placeholder="0,00" /></label>
          <label className="ind-campo"><span>Total (se diferente)</span><input inputMode="decimal" value={v.valor_total} onChange={set('valor_total')} placeholder="soma dos itens + IPI" /></label>
        </div>
        <p className="ind-mudo ind-dica">Proposta de várias páginas com o cabeçalho e o total repetidos: lance os itens de todas as páginas uma vez só, e o total uma vez.</p>
        <table className="ind-tabela interna">
          <thead><tr><th>Código</th><th>Descrição</th><th>Un.</th><th className="num">Qtd.</th><th className="num">Unitário</th><th className="num">Desconto (R$)</th><th className="num">Valor</th><th /></tr></thead>
          <tbody>{itens.map((x, i) => (
            <tr key={i}>
              <td><input className="ind-cel" value={x.codigo} onChange={setItem(i, 'codigo')} /></td>
              <td><input className="ind-cel largo" value={x.descricao} onChange={setItem(i, 'descricao')} /></td>
              <td><input className="ind-cel curto" value={x.unidade} onChange={setItem(i, 'unidade')} /></td>
              <td><input className="ind-cel num" value={x.quantidade} onChange={setItem(i, 'quantidade')} /></td>
              <td><input className="ind-cel num" value={x.valor_unitario} onChange={setItem(i, 'valor_unitario')} /></td>
              <td><input className="ind-cel num" value={x.desconto} onChange={setItem(i, 'desconto')} /></td>
              <td><input className="ind-cel num" value={x.valor_total} onChange={setItem(i, 'valor_total')} placeholder="qtd × unit." /></td>
              <td><button type="button" className="ind-icone perigo" onClick={() => setItens(itens.filter((_, j) => j !== i))}><FiTrash2 /></button></td>
            </tr>
          ))}</tbody>
        </table>
        <button type="button" className="ind-link" onClick={() => setItens([...itens, { ...ITEM_VAZIO }])}><FiPlus /> item</button>
        <div className="ind-janela-acoes">
          <button type="button" className="ind-btn ind-btn-sec" onClick={fechar}>Cancelar</button>
          <button type="submit" className="ind-btn ind-btn-pri" disabled={salvando}>{salvando ? 'Gravando…' : 'Gravar orçamento'}</button>
        </div>
      </form>
    </div>
  );
}

/* ================================================================== Apuração */

/**
 * Apuração (tela 7): os três valores que nenhum documento traz (pedido, entrada/parcelas e se o material abate do pedido), editáveis,
 * com o saldo recalculando ao lado; a conferência com os orçamentos; o que ficou fora do orçado; o relatório e as versões já geradas.
 */
export function AbaApuracao({ d, recarregar, config }) {
  const o = d.ordem;
  const a = d.apuracao;
  const [pedido, setPedido] = useState(paraCampo(o.valor_pedido));
  const [pag, setPag] = useState({ tipo: 'parcela', valor: '', data: new Date().toISOString().slice(0, 10), observacao: '' });
  const [gerando, setGerando] = useState(false);
  useEffect(() => { setPedido(paraCampo(o.valor_pedido)); }, [o.valor_pedido]);

  const gravarOrdem = async (corpo) => {
    try { await api.put(`${BASE}/ordens/${o.id}`, corpo); recarregar(); } catch (e) { toast.error(erroDaApi(e, 'Não foi possível gravar.')); }
  };
  const addPag = async (e) => {
    e.preventDefault();
    try { await api.post(`${BASE}/ordens/${o.id}/pagamentos`, { ...pag, valor: paraApi(pag.valor) }); setPag({ ...pag, valor: '', observacao: '' }); recarregar(); } catch (err) { toast.error(erroDaApi(err, 'Não foi possível lançar o pagamento.')); }
  };
  const tirarPag = async (p) => {
    if (!window.confirm(`Excluir o pagamento de ${reais(p.valor)} de ${data(p.data)}?`)) return;
    try { await api.delete(`${BASE}/ordens/${o.id}/pagamentos/${p.id}`); recarregar(); } catch (e) { toast.error(erroDaApi(e, 'Não foi possível excluir.')); }
  };
  const gerar = async () => {
    setGerando(true);
    try {
      const { data: r } = await api.post(`${BASE}/ordens/${o.id}/relatorio`, {}, { timeout: 180000 });
      if (r.aviso) toast.warning(r.aviso); else toast.success(`Relatório versão ${r.versao} gerado.`);
      recarregar();
      baixar(r.versao, 'xlsx');
    } catch (e) { toast.error(erroDaApi(e, 'Não foi possível gerar o relatório.')); } finally { setGerando(false); }
  };
  const baixar = (versao, ext) => baixarArquivoProtegido(api, `${BASE}/ordens/${o.id}/relatorio/${versao}.${ext}`, {
    nomeFallback: `${o.codigo}_v${versao}.${ext}`, mensagemPadrao: 'Não foi possível baixar o relatório.',
  }).catch((e) => toast.error(e.message));

  const linha = (rot, val, cls = '') => <div className={`ind-conta-linha ${cls}`}><span>{rot}</span><b>{val}</b></div>;
  return (
    <div className="ind-apuracao">
      <div className="ind-painel ind-perguntas">
        <h3>O que os documentos não dizem</h3>
        <label className="ind-campo"><span>Valor total do pedido</span>
          <input inputMode="decimal" value={pedido} placeholder="0,00" onChange={(e) => setPedido(e.target.value)}
            onBlur={() => { if (paraApi(pedido) !== (o.valor_pedido || '')) gravarOrdem({ valor_pedido: paraApi(pedido) }); }} />
          {o.valor_pedido_por ? <small className="ind-mudo">Informado por {o.valor_pedido_por} em {dataHora(o.valor_pedido_em)}</small> : null}
        </label>
        <label className="ind-check"><input type="checkbox" checked={o.material_deduz_do_pedido} onChange={(e) => gravarOrdem({ material_deduz_do_pedido: e.target.checked })} />
          <span><b>O material comprado pelo cliente abate do pedido</b><br /><small className="ind-mudo">{o.material_deduz_do_pedido ? 'Saldo = pedido − pagamentos − material líquido.' : 'O material corre por fora: saldo = pedido − pagamentos.'}
            {o.deduz_por ? ` Definido por ${o.deduz_por}.` : ''}</small></span></label>
        <h4>Pagamentos recebidos</h4>
        <table className="ind-tabela interna">
          <tbody>
            {d.pagamentos.length === 0 && <tr><td className="ind-mudo">Nenhum pagamento lançado.</td></tr>}
            {d.pagamentos.map((p) => (
              <tr key={p.id}><td>{p.tipo === 'entrada' ? 'Entrada' : 'Parcela'}</td><td>{data(p.data)}</td><td className="num">{reais(p.valor)}</td>
                <td className="ind-mudo">{p.informado_por || ''}{p.observacao ? ` · ${p.observacao}` : ''}</td>
                <td><button type="button" className="ind-icone perigo" onClick={() => tirarPag(p)}><FiTrash2 /></button></td></tr>
            ))}
          </tbody>
        </table>
        <form className="ind-novo-pag" onSubmit={addPag}>
          <select value={pag.tipo} onChange={(e) => setPag({ ...pag, tipo: e.target.value })}><option value="entrada">Entrada</option><option value="parcela">Parcela</option></select>
          <input inputMode="decimal" placeholder="Valor" value={pag.valor} onChange={(e) => setPag({ ...pag, valor: e.target.value })} />
          <input type="date" value={pag.data} onChange={(e) => setPag({ ...pag, data: e.target.value })} />
          <button type="submit" className="ind-btn ind-btn-sec" disabled={!pag.valor}><FiPlus /> Lançar</button>
        </form>
      </div>

      <div className="ind-painel ind-conta">
        <h3>Apuração</h3>
        {a.avisos.map((x) => <div key={x} className="ind-div aviso"><FiAlertTriangle /> {x}</div>)}
        {linha(`Material bruto (${a.quantidade_notas} nota${a.quantidade_notas === 1 ? '' : 's'})`, reais(a.material_bruto))}
        {linha('Devoluções', reais(a.devolucoes), 'neg')}
        {linha('Material líquido', reais(a.material_liquido), 'forte')}
        <div className="ind-conta-sep" />
        {linha('Valor do pedido', a.valor_pedido == null ? '—' : reais(a.valor_pedido))}
        {linha('Pagamentos', reais(a.total_pago))}
        {a.material_deduz_do_pedido ? linha('Material líquido', reais(a.material_liquido)) : null}
        {linha('Saldo a pagar', a.saldo_a_pagar == null ? 'informe o pedido' : reais(a.saldo_a_pagar), 'total')}
        <div className="ind-conta-sep" />
        {linha('Total orçado', reais(a.total_orcado))}
        {linha('Diferença (líquido − orçado)', reais(a.diferenca), String(a.diferenca).startsWith('-') ? '' : (a.diferenca !== '0.00' ? 'alerta' : ''))}
        {a.fora_do_orcado.length > 0 && (
          <>
            <h4>Fora do orçado ({a.fora_do_orcado.length})</h4>
            <ul className="ind-fora">{a.fora_do_orcado.map((f, i) => (
              <li key={i}><b>{f.motivo === 'acima_do_orcado' ? 'Acima do orçado' : f.motivo === 'vinculo_a_confirmar' ? 'Vínculo a confirmar' : (f.devolucao ? 'Devolução sem orçamento' : 'Sem orçamento')}</b> · {f.descricao}
                <span className="ind-mudo"> {f.motivo === 'acima_do_orcado' ? `orçado ${qtd(f.orcado)}, faturado ${qtd(f.faturado)}` : `${qtd(f.quantidade)} · ${reais(f.valor_total)}`}</span></li>
            ))}</ul>
          </>
        )}
      </div>

      <div className="ind-painel ind-relatorio">
        <h3>Relatório para o cliente</h3>
        <p className="ind-mudo">Gera uma versão congelada: notas que chegarem depois não mudam o que já foi enviado. Planilha com 4 abas (Resumo, Notas Fiscais, Materiais, Orçamentos){config.pdf ? ' e PDF no layout da GMP' : ''}.</p>
        <button type="button" className="ind-btn ind-btn-pri" disabled={gerando} onClick={gerar}><FiFileText /> {gerando ? 'Gerando…' : 'Gerar relatório'}</button>
        {d.versoes.length > 0 && (
          <table className="ind-tabela interna ind-versoes">
            <thead><tr><th>Versão</th><th>Gerada em</th><th>Por</th><th /></tr></thead>
            <tbody>{d.versoes.map((v) => (
              <tr key={v.versao}><td>v{v.versao}</td><td>{dataHora(v.gerado_em)}</td><td>{v.gerado_por || '—'}</td>
                <td className="acoes"><button type="button" className="ind-link" onClick={() => baixar(v.versao, 'xlsx')}><FiDownload /> XLSX</button>
                  {v.tem_pdf ? <button type="button" className="ind-link" onClick={() => baixar(v.versao, 'pdf')}><FiDownload /> PDF</button> : null}</td></tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </div>
  );
}
