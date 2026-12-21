import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  FiArrowLeft, FiUploadCloud, FiRefreshCw, FiTrash2, FiEye, FiChevronDown, FiChevronRight, FiFileText, FiAlertTriangle, FiCheck, FiEdit3,
} from 'react-icons/fi';
import api from '../../services/api';
import {
  reais, qtd, unitario, data, cnpj, STATUS_ORDEM, STATUS_DOC, STATUS_NOTA, TIPO_NOTA, VINCULO, ORIGEM, erroDaApi,
} from './formato';
import AbaRevisao, { LancarNota } from './Revisao';
import { AbaOrcamentos, AbaApuracao, FormOrcamento } from './OrcamentosApuracao';
import './Industrializacao.css';

const BASE = '/comercial/industrializacao';
const LOTE = 100;
const LOTE_BYTES = 150 * 1024 * 1024; // o servidor aceita 200 MB por envio

/** Divide a escolha em envios de até LOTE arquivos e LOTE_BYTES somados. */
export function emLotes(arquivos, maxArquivos = LOTE, maxBytes = LOTE_BYTES) {
  const lotes = [];
  let soma = 0;
  arquivos.forEach((f) => {
    const atual = lotes[lotes.length - 1];
    if (!atual || atual.length >= maxArquivos || soma + f.size > maxBytes) { lotes.push([f]); soma = f.size; } else { atual.push(f); soma += f.size; }
  });
  return lotes;
}

/** O que a aba nova mostra: PDF e imagem como são; o resto (o XML) como texto puro, nunca como página do sistema. */
export function comoTextoSeNaoForImagemOuPdf(blob) {
  return /^(application\/pdf|image\/(jpeg|png))$/.test(blob.type) ? blob : new Blob([blob], { type: 'text/plain;charset=utf-8' });
}

/** Abre o arquivo original numa aba nova (a rota exige login: vai por blob, nada de token na URL). */
export async function verArquivo(ordemId, doc) {
  const janela = window.open('', '_blank');
  try {
    const r = await api.get(`${BASE}/ordens/${ordemId}/documentos/${doc.id}/arquivo?inline=1`, { responseType: 'blob' });
    const url = URL.createObjectURL(comoTextoSeNaoForImagemOuPdf(r.data));
    if (janela) janela.location.href = url; else window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    if (janela) janela.close();
    toast.error('Não foi possível abrir o arquivo.');
  }
}

export const Selo = ({ mapa, valor }) => {
  const m = mapa[valor] || { rotulo: valor, cor: 'cinza' };
  return <span className={`ind-selo ${m.cor}`}>{m.rotulo}</span>;
};

/**
 * A ordem (Etapa 291, telas 2 a 7): Documentos, Revisão (com o contador de pendências), Notas, Materiais, Orçamentos e Apuração.
 * Enquanto houver documento na fila ou sendo lido, a tela se atualiza sozinha a cada 2 s.
 */
export default function OrdemIndustrializacao() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [d, setD] = useState(null);
  const [aba, setAba] = useState('documentos');
  const [config, setConfig] = useState({ leitura_automatica: false, pdf: false });
  const espera = useRef(null);

  const carregar = useCallback(() => api.get(`${BASE}/ordens/${id}`)
    .then(({ data: r }) => setD(r))
    .catch((e) => {
      if (e.response && e.response.status === 404) { toast.error('Ordem não encontrada.'); navigate('/comercial/industrializacao'); return; }
      toast.error(erroDaApi(e, 'Não foi possível carregar a ordem.'));
    }), [id, navigate]);
  useEffect(() => { carregar(); }, [carregar]);
  useEffect(() => { api.get(`${BASE}/configuracao`).then(({ data: c }) => setConfig(c)).catch(() => {}); }, []);

  const lendo = d ? d.documentos.some((x) => x.status === 'na_fila' || x.status === 'processando') : false;
  useEffect(() => {
    clearTimeout(espera.current);
    if (lendo) espera.current = setTimeout(carregar, 2000);
    return () => clearTimeout(espera.current);
  }, [lendo, d, carregar]);

  if (!d) return <div className="ind-page"><div className="ind-carregando">Carregando…</div></div>;
  const o = d.ordem;
  const abas = [
    ['documentos', `Documentos`, d.documentos.length],
    ['revisao', 'Revisão', d.pendencias_revisao, true],
    ['notas', 'Notas', d.notas.length],
    ['materiais', 'Materiais', d.notas.reduce((s, n) => s + n.itens.length, 0)],
    ['orcamentos', 'Orçamentos', d.orcamentos.length],
    ['apuracao', 'Apuração'],
  ];
  const a = d.apuracao;

  return (
    <div className="ind-page">
      <button type="button" className="ind-voltar" onClick={() => navigate('/comercial/industrializacao')}><FiArrowLeft /> Ordens</button>
      <div className="ind-cabecalho">
        <div>
          <h1>{o.codigo} <Selo mapa={STATUS_ORDEM} valor={o.status} /></h1>
          <p>{o.cliente_nome}{o.cliente_cnpj ? ` · ${cnpj(o.cliente_cnpj)}` : ''}{o.descricao ? ` · ${o.descricao}` : ''}</p>
        </div>
        <div className="ind-kpis">
          <div><span>Material líquido</span><b>{reais(a.material_liquido)}</b></div>
          <div><span>Pago</span><b>{reais(a.total_pago)}</b></div>
          <div className="destaque"><span>Saldo a pagar</span><b>{a.saldo_a_pagar == null ? '—' : reais(a.saldo_a_pagar)}</b></div>
        </div>
      </div>

      <div className="ind-abas" role="tablist">
        {abas.map(([k, rot, n, alerta]) => (
          <button key={k} type="button" role="tab" aria-selected={aba === k} className={`ind-aba${aba === k ? ' ativa' : ''}`} onClick={() => setAba(k)}>
            {rot}{n ? <span className={`ind-contador${alerta ? ' alerta' : ''}`}>{n}</span> : null}
          </button>
        ))}
      </div>

      {aba === 'documentos' && <AbaDocumentos d={d} recarregar={carregar} config={config} />}
      {aba === 'revisao' && <AbaRevisao d={d} recarregar={carregar} />}
      {aba === 'notas' && <AbaNotas d={d} recarregar={carregar} irParaRevisao={() => setAba('revisao')} />}
      {aba === 'materiais' && <AbaMateriais d={d} recarregar={carregar} />}
      {aba === 'orcamentos' && <AbaOrcamentos d={d} recarregar={carregar} />}
      {aba === 'apuracao' && <AbaApuracao d={d} recarregar={carregar} config={config} />}
    </div>
  );
}

/* ================================================================== Documentos */

function AbaDocumentos({ d, recarregar, config }) {
  const [arrastando, setArrastando] = useState(false);
  const [enviando, setEnviando] = useState(null); // { feitos, total }
  const [lancar, setLancar] = useState(null); // { tipo: 'nota'|'orcamento', doc }
  const input = useRef(null);
  const ordemId = d.ordem.id;

  const enviar = async (lista) => {
    const arquivos = Array.from(lista || []);
    if (!arquivos.length) return;
    const grandes = arquivos.filter((f) => f.size > 25 * 1024 * 1024);
    if (grandes.length) toast.warn(`${grandes.length} arquivo(s) acima de 25 MB ficaram de fora.`);
    const validos = arquivos.filter((f) => f.size <= 25 * 1024 * 1024);
    setEnviando({ feitos: 0, total: validos.length });
    let repetidos = 0;
    try {
      let feitos = 0;
      for (const lote of emLotes(validos)) {
        const fd = new FormData();
        lote.forEach((f) => fd.append('arquivos', f, f.name));
        // eslint-disable-next-line no-await-in-loop
        const { data: r } = await api.post(`${BASE}/ordens/${ordemId}/documentos`, fd, { timeout: 300000 });
        repetidos += r.documentos.filter((x) => x.repetido).length;
        feitos += lote.length;
        setEnviando({ feitos, total: validos.length });
      }
      toast.success(`${validos.length - repetidos} arquivo(s) na fila de leitura.${repetidos ? ` ${repetidos} já estavam nesta ordem.` : ''}`);
    } catch (e) {
      toast.error(erroDaApi(e, 'Não foi possível enviar os arquivos.'));
    } finally {
      setEnviando(null);
      if (input.current) input.current.value = '';
      recarregar();
    }
  };

  const reprocessar = async (doc) => {
    try { await api.post(`${BASE}/ordens/${ordemId}/documentos/${doc.id}/reprocessar`); recarregar(); } catch (e) { toast.error(erroDaApi(e, 'Não foi possível reprocessar.')); }
  };
  const excluir = async (doc) => {
    if (!window.confirm(`Excluir "${doc.nome}"? A nota ou o orçamento lido só deste arquivo também sai.`)) return;
    try { await api.delete(`${BASE}/ordens/${ordemId}/documentos/${doc.id}`); recarregar(); } catch (e) { toast.error(erroDaApi(e, 'Não foi possível excluir.')); }
  };

  const contagem = d.documentos.reduce((m, x) => ({ ...m, [x.status]: (m[x.status] || 0) + 1 }), {});
  return (
    <div className="ind-painel">
      <div
        className={`ind-soltar${arrastando ? ' ativo' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setArrastando(true); }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => { e.preventDefault(); setArrastando(false); enviar(e.dataTransfer.files); }}
        onClick={() => input.current && input.current.click()}
        role="button" tabIndex={0}
      >
        <FiUploadCloud />
        <div>
          <b>{enviando ? `Enviando ${enviando.feitos} de ${enviando.total}…` : 'Arraste os arquivos aqui ou clique para escolher'}</b>
          <span>XML das notas, DANFE em PDF, propostas dos fornecedores e fotos — vários de uma vez (até 100 por envio, 25 MB cada).
            {config.leitura_automatica ? ' PDFs escaneados e fotos passam pela leitura automática.' : ' PDF escaneado e foto ficam para lançar à mão.'}</span>
        </div>
        <input ref={input} type="file" multiple accept=".xml,.pdf,.jpg,.jpeg,.png,application/pdf,text/xml,image/*" hidden onChange={(e) => enviar(e.target.files)} />
      </div>

      {d.documentos.length > 0 && (
        <div className="ind-resumo-docs">
          {Object.entries(STATUS_DOC).filter(([k]) => contagem[k]).map(([k, v]) => <span key={k} className={`ind-selo ${v.cor}`}>{v.rotulo}: {contagem[k]}</span>)}
        </div>
      )}

      <div className="ind-tabela-wrap">
        <table className="ind-tabela">
          <thead><tr><th>Arquivo</th><th>Leitura</th><th>Resultado</th><th className="acoes" /></tr></thead>
          <tbody>
            {d.documentos.length === 0 && <tr><td colSpan={4} className="ind-mudo">Nenhum arquivo ainda.</td></tr>}
            {d.documentos.map((doc) => {
              const nota = doc.nota_id ? d.notas.find((n) => n.id === doc.nota_id) : null;
              const orc = doc.orcamento_id ? d.orcamentos.find((x) => x.id === doc.orcamento_id) : null;
              const semLancamento = doc.status === 'precisa_revisao' && !doc.nota_id && !doc.orcamento_id;
              return (
                <tr key={doc.id}>
                  <td><FiFileText className="ind-ic" /> {doc.nome}<span className="ind-sub">{doc.tipo ? doc.tipo.toUpperCase() : '—'}{doc.finalidade ? ` · ${doc.finalidade === 'nota' ? 'nota fiscal' : doc.finalidade}` : ''}</span></td>
                  <td><Selo mapa={STATUS_DOC} valor={doc.status} /></td>
                  <td className="ind-quebra">
                    {nota ? <span>NF {nota.numero} · {reais(nota.valor_total)} · {(TIPO_NOTA[nota.tipo] || {}).rotulo}</span> : null}
                    {orc ? <span>Orçamento {orc.numero} · {reais(orc.valor_total)}</span> : null}
                    {doc.mensagem ? <span className="ind-msg">{doc.mensagem}</span> : null}
                    {semLancamento && (
                      <span className="ind-acoes-inline">
                        <button type="button" className="ind-link" onClick={() => setLancar({ tipo: 'nota', doc })}>Lançar nota</button>
                        <button type="button" className="ind-link" onClick={() => setLancar({ tipo: 'orcamento', doc })}>Lançar orçamento</button>
                      </span>
                    )}
                  </td>
                  <td className="acoes">
                    <button type="button" className="ind-icone" title="Ver o arquivo" onClick={() => verArquivo(d.ordem.id, doc)}><FiEye /></button>
                    <button type="button" className="ind-icone" title="Ler de novo" onClick={() => reprocessar(doc)}><FiRefreshCw /></button>
                    <button type="button" className="ind-icone perigo" title="Excluir" onClick={() => excluir(doc)}><FiTrash2 /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {lancar && lancar.tipo === 'nota' && <LancarNota d={d} doc={lancar.doc} fechar={() => setLancar(null)} recarregar={recarregar} />}
      {lancar && lancar.tipo === 'orcamento' && <FormOrcamento d={d} documentoId={lancar.doc.id} fechar={() => setLancar(null)} recarregar={recarregar} />}
    </div>
  );
}

/* ================================================================== Notas */

function AbaNotas({ d, recarregar, irParaRevisao }) {
  const [abertas, setAbertas] = useState({});
  const [lancar, setLancar] = useState(false);
  const orcNumero = useMemo(() => {
    const m = new Map();
    d.orcamentos.forEach((o) => o.itens.forEach((oi) => m.set(oi.id, o.numero)));
    return m;
  }, [d.orcamentos]);
  const excluir = async (n) => {
    if (!window.confirm(`Excluir a NF ${n.numero}? O arquivo continua em Documentos.`)) return;
    try { await api.delete(`${BASE}/notas/${n.id}`); recarregar(); } catch (e) { toast.error(erroDaApi(e, 'Não foi possível excluir.')); }
  };
  return (
    <div className="ind-painel">
      <div className="ind-barra">
        <span className="ind-mudo">{d.notas.length} nota(s) · a soma usa o valor total de cada nota (com IPI e desconto)</span>
        <button type="button" className="ind-btn ind-btn-sec" onClick={() => setLancar(true)}><FiEdit3 /> Lançar nota à mão</button>
      </div>
      <div className="ind-tabela-wrap">
        <table className="ind-tabela">
          <thead><tr><th /><th>Nota</th><th>Emissão</th><th>Fornecedor</th><th>Tipo</th><th className="num">Produtos</th><th className="num">Desconto</th><th className="num">IPI</th><th className="num">Total</th><th>Situação</th><th className="acoes" /></tr></thead>
          <tbody>
            {d.notas.length === 0 && <tr><td colSpan={11} className="ind-mudo">Nenhuma nota. Suba os XMLs em Documentos.</td></tr>}
            {d.notas.map((n) => (
              <React.Fragment key={n.id}>
                <tr className="clicavel" onClick={() => setAbertas({ ...abertas, [n.id]: !abertas[n.id] })}>
                  <td>{abertas[n.id] ? <FiChevronDown /> : <FiChevronRight />}</td>
                  <td><b>{n.numero}</b>{n.serie ? <span className="ind-mudo">/{n.serie}</span> : null}<span className="ind-sub">{ORIGEM[n.origem] || n.origem}</span></td>
                  <td>{data(n.data_emissao)}</td>
                  <td>{n.fornecedor_nome || cnpj(n.fornecedor_cnpj) || '—'}</td>
                  <td><Selo mapa={TIPO_NOTA} valor={n.tipo} /></td>
                  <td className="num">{reais(n.valor_produtos)}</td>
                  <td className="num">{n.valor_desconto !== '0.00' ? reais(n.valor_desconto) : '—'}</td>
                  <td className="num">{n.valor_ipi !== '0.00' ? reais(n.valor_ipi) : '—'}</td>
                  <td className="num"><b>{n.tipo === 'devolucao' ? reais(`-${n.valor_total}`) : reais(n.valor_total)}</b></td>
                  <td><Selo mapa={STATUS_NOTA} valor={n.status} />{n.divergencias.some((x) => x.nivel === 'aviso') ? <FiAlertTriangle className="ind-aviso-ic" title={n.divergencias.filter((x) => x.nivel === 'aviso').map((x) => x.mensagem).join('\n')} /> : null}</td>
                  <td className="acoes" onClick={(e) => e.stopPropagation()}>
                    {n.status === 'precisa_revisao' ? <button type="button" className="ind-link" onClick={irParaRevisao}>revisar</button> : null}
                    <button type="button" className="ind-icone perigo" title="Excluir a nota" onClick={() => excluir(n)}><FiTrash2 /></button>
                  </td>
                </tr>
                {abertas[n.id] && (
                  <tr className="ind-detalhe"><td /><td colSpan={10}>
                    {n.info_complementar ? <div className="ind-info"><b>Informações complementares:</b> {n.info_complementar}</div> : null}
                    {n.entrega_nome || n.entrega_cnpj ? <div className="ind-info"><b>Local de entrega:</b> {n.entrega_nome} {cnpj(n.entrega_cnpj)}</div> : null}
                    {n.pedido_fornecedor ? <div className="ind-info"><b>Pedido do fornecedor:</b> {n.pedido_fornecedor}</div> : null}
                    {n.divergencias.map((x, i) => <div key={i} className={`ind-div ${x.nivel}`}>{x.mensagem}</div>)}
                    <table className="ind-tabela interna">
                      <thead><tr><th>#</th><th>Código</th><th>Descrição</th><th>Un.</th><th className="num">Qtd.</th><th className="num">Unitário</th><th className="num">Valor</th><th>Orçamento</th></tr></thead>
                      <tbody>{n.itens.map((it) => (
                        <tr key={it.id}><td>{it.sequencia}</td><td>{it.codigo || '—'}</td><td>{it.descricao}</td><td>{it.unidade}</td><td className="num">{qtd(it.quantidade)}</td>
                          <td className="num">{unitario(it.valor_unitario)}</td><td className="num">{reais(it.valor_total)}</td>
                          <td>{it.orcamento_item_id ? orcNumero.get(it.orcamento_item_id) : <Selo mapa={VINCULO} valor={it.vinculo_status} />}</td></tr>
                      ))}</tbody>
                    </table>
                  </td></tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {lancar && <LancarNota d={d} doc={null} fechar={() => setLancar(false)} recarregar={recarregar} />}
    </div>
  );
}

/* ================================================================== Materiais */

function AbaMateriais({ d, recarregar }) {
  const [filtroNota, setFiltroNota] = useState('');
  const [filtroOrc, setFiltroOrc] = useState('');
  const itensOrc = useMemo(() => d.orcamentos.flatMap((o) => o.itens.map((oi) => ({ ...oi, orcamento_id: o.id, orcamento_numero: o.numero, fornecedor: o.fornecedor_nome }))), [d.orcamentos]);
  const porId = useMemo(() => new Map(itensOrc.map((x) => [x.id, x])), [itensOrc]);
  const linhas = d.notas.flatMap((n) => n.itens.map((it) => ({ ...it, nota: n })))
    .filter((l) => !filtroNota || String(l.nota.id) === filtroNota)
    .filter((l) => {
      if (!filtroOrc) return true;
      if (filtroOrc === 'sem') return !l.orcamento_item_id;
      const oi = porId.get(l.orcamento_item_id);
      return oi && String(oi.orcamento_id) === filtroOrc;
    });
  const ligar = async (it, valor) => {
    try {
      await api.put(`${BASE}/itens/${it.id}/vinculo`, { orcamento_item_id: valor === '' ? null : Number(valor) });
      recarregar();
    } catch (e) { toast.error(erroDaApi(e, 'Não foi possível gravar o vínculo.')); }
  };
  return (
    <div className="ind-painel">
      <div className="ind-filtros">
        <select className="ind-select" value={filtroNota} onChange={(e) => setFiltroNota(e.target.value)}>
          <option value="">Todas as notas</option>
          {d.notas.map((n) => <option key={n.id} value={n.id}>NF {n.numero} · {n.fornecedor_nome || ''}</option>)}
        </select>
        <select className="ind-select" value={filtroOrc} onChange={(e) => setFiltroOrc(e.target.value)}>
          <option value="">Todos os orçamentos</option>
          <option value="sem">Sem orçamento</option>
          {d.orcamentos.map((o) => <option key={o.id} value={o.id}>Orçamento {o.numero}</option>)}
        </select>
        <span className="ind-mudo">{linhas.length} item(ns)</span>
      </div>
      <div className="ind-tabela-wrap">
        <table className="ind-tabela">
          <thead><tr><th>Nota</th><th>Emissão</th><th>Descrição</th><th className="num">Qtd.</th><th className="num">Unitário</th><th className="num">Valor</th><th>Vínculo com o orçamento</th></tr></thead>
          <tbody>
            {linhas.length === 0 && <tr><td colSpan={7} className="ind-mudo">Nenhum item.</td></tr>}
            {linhas.map((it) => {
              const remessa = it.nota.tipo === 'remessa';
              const sugestao = it.vinculo_status === 'sugerido' && it.vinculo_candidatos[0] ? porId.get(it.vinculo_candidatos[0].orcamento_item_id) : null;
              return (
                <tr key={it.id} className={remessa ? 'apagada' : ''}>
                  <td>{it.nota.numero}<span className="ind-sub">{(TIPO_NOTA[it.nota.tipo] || {}).rotulo}</span></td>
                  <td>{data(it.nota.data_emissao)}</td>
                  <td className="ind-quebra ind-desc">{it.codigo ? <span className="ind-mudo">{it.codigo} · </span> : null}{it.descricao}</td>
                  <td className="num">{qtd(it.quantidade)} {it.unidade}</td>
                  <td className="num">{unitario(it.valor_unitario)}</td>
                  <td className="num">{reais(it.valor_total)}</td>
                  <td>
                    {remessa ? <span className="ind-mudo">remessa: fora da conta</span> : (
                      <div className="ind-vinculo">
                        <select className="ind-select pequeno" value={it.orcamento_item_id || ''} onChange={(e) => ligar(it, e.target.value)}>
                          <option value="">— sem orçamento —</option>
                          {d.orcamentos.map((o) => (
                            <optgroup key={o.id} label={`Orçamento ${o.numero} · ${o.fornecedor_nome || ''}`}>
                              {o.itens.map((oi) => <option key={oi.id} value={oi.id}>{oi.descricao} ({qtd(oi.quantidade)} {oi.unidade || ''})</option>)}
                            </optgroup>
                          ))}
                        </select>
                        <Selo mapa={VINCULO} valor={it.vinculo_status} />
                        {sugestao ? <button type="button" className="ind-link" title={sugestao.descricao} onClick={() => ligar(it, sugestao.id)}><FiCheck /> {sugestao.orcamento_numero}: {sugestao.descricao.slice(0, 28)}</button> : null}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

