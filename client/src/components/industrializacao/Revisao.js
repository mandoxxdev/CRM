import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { FiCheckCircle, FiX, FiPlus, FiTrash2, FiAlertTriangle, FiSave, FiFileText, FiCheck } from 'react-icons/fi';
import api from '../../services/api';
import {
  reais, qtd, cnpj, paraApi, paraCampo, TIPO_NOTA, VINCULO, ORIGEM, LIMITE_CONFIANCA, erroDaApi,
} from './formato';

const BASE = '/comercial/industrializacao';

/**
 * Revisão (Etapa 291, tela 3): só o que precisa de gente — nota com soma que não fechou, campo lido com pouca confiança, tipo a
 * definir, fornecedor novo, documento escaneado sem lançamento e vínculo sugerido. O arquivo original fica ao lado dos campos, para
 * conferir sem trocar de tela.
 */
export default function AbaRevisao({ d, recarregar }) {
  const notas = d.notas.filter((n) => n.status === 'precisa_revisao');
  const docsSemLancamento = d.documentos.filter((x) => x.status === 'precisa_revisao' && !x.nota_id && !x.orcamento_id);
  const sugeridos = d.notas.flatMap((n) => n.itens.filter((it) => it.vinculo_status === 'sugerido').map((it) => ({ ...it, nota: n })));
  const [sel, setSel] = useState(notas[0] ? notas[0].id : null);
  useEffect(() => { if (!notas.some((n) => n.id === sel)) setSel(notas[0] ? notas[0].id : null); }, [notas, sel]);
  const nota = d.notas.find((n) => n.id === sel);
  const total = notas.length + docsSemLancamento.length + sugeridos.length;

  if (total === 0) {
    return (
      <div className="ind-painel"><div className="ind-vazio"><div className="ind-vazio-icone verde"><FiCheckCircle /></div>
        <h3>Nada para revisar</h3><p>Todas as notas fecharam e os vínculos com os orçamentos estão decididos.</p></div></div>
    );
  }
  return (
    <div className="ind-revisao">
      <aside className="ind-painel ind-fila">
        {notas.length > 0 && <div className="ind-fila-titulo">Notas ({notas.length})</div>}
        {notas.map((n) => (
          <button key={n.id} type="button" className={`ind-fila-item${n.id === sel ? ' ativo' : ''}`} onClick={() => setSel(n.id)}>
            <b>NF {n.numero || '(sem número)'}</b>
            <span>{n.fornecedor_nome || cnpj(n.fornecedor_cnpj) || 'fornecedor?'} · {reais(n.valor_total)}</span>
            <small>{n.divergencias.filter((x) => x.nivel === 'erro')[0]?.mensagem || `Lida por ${ORIGEM[n.origem] || n.origem}: confira os campos.`}</small>
          </button>
        ))}
        {docsSemLancamento.length > 0 && <div className="ind-fila-titulo">Arquivos sem lançamento ({docsSemLancamento.length})</div>}
        {docsSemLancamento.map((x) => (
          <div key={x.id} className="ind-fila-item estatico"><b><FiFileText /> {x.nome}</b><small>{x.mensagem}</small><small className="ind-mudo">Lance em Documentos.</small></div>
        ))}
        {sugeridos.length > 0 && <div className="ind-fila-titulo">Vínculos a confirmar ({sugeridos.length})</div>}
        {sugeridos.map((it) => <Sugerido key={it.id} it={it} d={d} recarregar={recarregar} />)}
      </aside>
      {nota ? <EditorNota key={nota.id} d={d} nota={nota} recarregar={recarregar} /> : (
        <div className="ind-painel ind-vazio"><p>Escolha uma nota na lista.</p></div>
      )}
    </div>
  );
}

function Sugerido({ it, d, recarregar }) {
  const itensOrc = useMemo(() => new Map(d.orcamentos.flatMap((o) => o.itens.map((oi) => [oi.id, { ...oi, numero: o.numero }]))), [d.orcamentos]);
  const c = it.vinculo_candidatos[0] && itensOrc.get(it.vinculo_candidatos[0].orcamento_item_id);
  const ligar = async (valor) => {
    try { await api.put(`${BASE}/itens/${it.id}/vinculo`, { orcamento_item_id: valor }); recarregar(); } catch (e) { toast.error(erroDaApi(e, 'Não foi possível gravar.')); }
  };
  return (
    <div className="ind-fila-item estatico">
      <b>NF {it.nota.numero} · {it.descricao}</b>
      <small>{qtd(it.quantidade)} {it.unidade} · {reais(it.valor_total)}</small>
      {c ? <small>Sugestão: orçamento {c.numero} — {c.descricao} ({qtd(c.quantidade)} {c.unidade || ''}){c.unidade && it.unidade && c.unidade !== it.unidade ? ' · unidade diferente' : ''}</small> : null}
      <span className="ind-acoes-inline">
        {c ? <button type="button" className="ind-link" onClick={() => ligar(c.id)}><FiCheck /> Confirmar</button> : null}
        <button type="button" className="ind-link" onClick={() => ligar(null)}>Não é de orçamento</button>
      </span>
    </div>
  );
}

/** O arquivo original ao lado (PDF e imagem por blob — a rota exige login). */
/** O XML da NF-e vem numa linha só: quebra e recua por tag para dar para ler ao lado dos campos. Só exibição — o arquivo não muda. */
export function xmlLegivel(xml) {
  const partes = String(xml).replace(/>\s*</g, '>\n<').split('\n');
  let nivel = 0;
  return partes.map((p) => {
    if (/^<\//.test(p)) nivel = Math.max(0, nivel - 1);
    const linha = `${'  '.repeat(nivel)}${p}`;
    if (/^<[^!?/][^>]*[^/]>$/.test(p) || /^<[^!?/]>$/.test(p)) nivel += 1;
    return linha;
  }).join('\n');
}

// O servidor manda o XML como texto puro (application/xml seria aberto como página); /xml/ fica para a resposta antiga.
const ehTexto = (tipo) => /xml|text\/plain/.test(tipo);

function Original({ ordemId, documentoId }) {
  const [url, setUrl] = useState(null);
  const [tipo, setTipo] = useState('');
  const [texto, setTexto] = useState('');
  useEffect(() => {
    if (!documentoId) return undefined;
    let vivo = true; let u = null;
    api.get(`${BASE}/ordens/${ordemId}/documentos/${documentoId}/arquivo?inline=1`, { responseType: 'blob' }).then(async (r) => {
      if (!vivo) return;
      const t = r.data.type || '';
      setTipo(t);
      if (ehTexto(t)) { setTexto(xmlLegivel(await r.data.text())); return; }
      u = URL.createObjectURL(r.data); setUrl(u);
    }).catch(() => setTipo('erro'));
    return () => { vivo = false; if (u) URL.revokeObjectURL(u); };
  }, [ordemId, documentoId]);
  if (!documentoId) return <div className="ind-original vazio">Nota digitada sem arquivo.</div>;
  if (tipo === 'erro') return <div className="ind-original vazio">Não foi possível abrir o arquivo.</div>;
  if (ehTexto(tipo)) return <pre className="ind-original xml">{texto}</pre>;
  if (!url) return <div className="ind-original vazio">Abrindo o arquivo…</div>;
  return /image/.test(tipo) ? <div className="ind-original"><img src={url} alt="Documento original" /></div> : <iframe className="ind-original" title="Documento original" src={url} />;
}

const CAMPOS_VALOR = [['valor_produtos', 'Produtos'], ['valor_desconto', 'Desconto'], ['valor_ipi', 'IPI'], ['valor_frete', 'Frete'], ['valor_st', 'ST'], ['valor_outros', 'Outras'], ['valor_total', 'Total da nota']];

function EditorNota({ d, nota, recarregar }) {
  const [cab, setCab] = useState(() => ({
    numero: nota.numero || '', serie: nota.serie || '', data_emissao: nota.data_emissao || '', tipo: nota.tipo, chave_acesso: nota.chave_acesso || '',
    fornecedor_cnpj: nota.fornecedor_cnpj || '', fornecedor_nome: nota.fornecedor_nome || '',
    ...Object.fromEntries(CAMPOS_VALOR.map(([k]) => [k, paraCampo(nota[k])])),
  }));
  const [salvando, setSalvando] = useState(false);
  const [fornecedores, setFornecedores] = useState([]);
  const conf = nota.confianca || {};
  const duvida = (campo) => (conf[campo] != null && conf[campo] < LIMITE_CONFIANCA ? ' duvida' : '');
  const errosDe = (campo) => nota.divergencias.filter((x) => x.campo === campo || x.campo.startsWith(`${campo}[`));
  const set = (k) => (e) => setCab({ ...cab, [k]: e.target.value });

  const buscarFornecedor = (q) => {
    if (!q || q.length < 2) { setFornecedores([]); return; }
    api.get(`${BASE}/fornecedores`, { params: { q } }).then(({ data: r }) => setFornecedores(r)).catch(() => setFornecedores([]));
  };

  const salvar = async (revisado) => {
    setSalvando(true);
    try {
      const corpo = {
        numero: cab.numero, serie: cab.serie, data_emissao: cab.data_emissao || null, tipo: cab.tipo, chave_acesso: cab.chave_acesso,
        fornecedor_cnpj: cab.fornecedor_cnpj, fornecedor_nome: cab.fornecedor_nome,
        ...Object.fromEntries(CAMPOS_VALOR.map(([k]) => [k, paraApi(cab[k]) || '0'])),
      };
      if (cab.fornecedor_id) corpo.fornecedor_id = cab.fornecedor_id;
      if (revisado) corpo.revisado = true;
      const { data: r } = await api.put(`${BASE}/notas/${nota.id}`, corpo);
      toast.success(r.validacao.status === 'revisado' ? 'Nota revisada.' : r.validacao.status === 'extraido' ? 'Nota fechou: saiu da revisão.' : 'Gravado. Ainda há divergência.');
      recarregar();
    } catch (e) {
      toast.error(erroDaApi(e, 'Não foi possível gravar.'));
    } finally { setSalvando(false); }
  };

  return (
    <div className="ind-editor">
      <div className="ind-painel ind-editor-original"><Original ordemId={d.ordem.id} documentoId={nota.documento_id} /></div>
      <div className="ind-painel ind-editor-campos">
        <div className="ind-editor-topo">
          <h3>NF {nota.numero || '—'} <small className="ind-mudo">{ORIGEM[nota.origem] || nota.origem}</small></h3>
          {nota.info_complementar ? <div className="ind-info">{nota.info_complementar}</div> : null}
        </div>
        {nota.divergencias.map((x, i) => <div key={i} className={`ind-div ${x.nivel}`}><FiAlertTriangle /> {x.mensagem}</div>)}
        <div className="ind-grade">
          <label className={`ind-campo${duvida('numero')}`}><span>Número</span><input value={cab.numero} onChange={set('numero')} /></label>
          <label className={`ind-campo${duvida('serie')}`}><span>Série</span><input value={cab.serie} onChange={set('serie')} /></label>
          <label className={`ind-campo${duvida('data_emissao')}`}><span>Emissão</span><input type="date" value={cab.data_emissao} onChange={set('data_emissao')} /></label>
          <label className={`ind-campo${errosDe('tipo').length ? ' erro' : ''}`}><span>Tipo</span>
            <select value={cab.tipo} onChange={set('tipo')}>{Object.entries(TIPO_NOTA).map(([k, v]) => <option key={k} value={k}>{v.rotulo}</option>)}</select></label>
          <label className={`ind-campo largo${duvida('chave_acesso')}${errosDe('chave_acesso').length ? ' erro' : ''}`}><span>Chave de acesso</span><input value={cab.chave_acesso} onChange={set('chave_acesso')} inputMode="numeric" /></label>
          <label className={`ind-campo${duvida('fornecedor_cnpj')}`}><span>CNPJ do fornecedor</span><input value={cab.fornecedor_cnpj} onChange={set('fornecedor_cnpj')} /></label>
          <label className="ind-campo largo"><span>Fornecedor (cadastro do Compras)</span>
            <input list={`ind-forn-${nota.id}`} value={cab.fornecedor_nome} onChange={(e) => {
              const f = fornecedores.find((x) => x.nome === e.target.value);
              setCab({ ...cab, fornecedor_nome: e.target.value, ...(f ? { fornecedor_id: f.id, fornecedor_cnpj: (f.cnpj || '').replace(/\D/g, '') } : {}) });
              buscarFornecedor(e.target.value);
            }} />
            <datalist id={`ind-forn-${nota.id}`}>{fornecedores.map((f) => <option key={f.id} value={f.nome}>{cnpj(f.cnpj)}</option>)}</datalist>
          </label>
          {CAMPOS_VALOR.map(([k, rot]) => (
            <label key={k} className={`ind-campo${duvida(k)}${errosDe(k).length ? ' erro' : ''}`}><span>{rot}</span><input inputMode="decimal" value={cab[k]} onChange={set(k)} /></label>
          ))}
        </div>
        <ItensDaNota nota={nota} recarregar={recarregar} duvidaItens={duvida('itens')} />
        <div className="ind-editor-acoes">
          {nota.revisado_em ? <span className="ind-mudo">Revisada por {nota.revisado_por_nome || 'alguém'}</span> : <span className="ind-mudo">Campos com fundo amarelo foram lidos com pouca confiança.</span>}
          <button type="button" className="ind-btn ind-btn-sec" disabled={salvando} onClick={() => salvar(false)}><FiSave /> Gravar</button>
          <button type="button" className="ind-btn ind-btn-pri" disabled={salvando || cab.tipo === 'indefinido'} title={cab.tipo === 'indefinido' ? 'Escolha o tipo antes' : ''} onClick={() => salvar(true)}>
            <FiCheckCircle /> Conferi: marcar como revisada</button>
        </div>
      </div>
    </div>
  );
}

function ItensDaNota({ nota, recarregar, duvidaItens }) {
  const [linhas, setLinhas] = useState(() => nota.itens.map((it) => ({ ...it, quantidade: paraCampo(it.quantidade), valor_unitario: paraCampo(it.valor_unitario), valor_total: paraCampo(it.valor_total) })));
  useEffect(() => {
    setLinhas(nota.itens.map((it) => ({ ...it, quantidade: paraCampo(it.quantidade), valor_unitario: paraCampo(it.valor_unitario), valor_total: paraCampo(it.valor_total) })));
  }, [nota.itens]);
  const mudar = (i, k, v) => setLinhas(linhas.map((l, j) => (j === i ? { ...l, [k]: v, sujo: true } : l)));
  const gravar = async (l) => {
    if (!l.sujo) return;
    const corpo = { codigo: l.codigo, descricao: l.descricao, unidade: l.unidade, quantidade: paraApi(l.quantidade) || '0', valor_unitario: paraApi(l.valor_unitario) || '0', valor_total: paraApi(l.valor_total) || '0' };
    try {
      if (l.id) await api.put(`${BASE}/notas/${nota.id}/itens/${l.id}`, corpo); else await api.post(`${BASE}/notas/${nota.id}/itens`, corpo);
      recarregar();
    } catch (e) { toast.error(erroDaApi(e, 'Não foi possível gravar o item.')); }
  };
  const tirar = async (l) => {
    if (!l.id) { setLinhas(linhas.filter((x) => x !== l)); return; }
    try { await api.delete(`${BASE}/notas/${nota.id}/itens/${l.id}`); recarregar(); } catch (e) { toast.error(erroDaApi(e, 'Não foi possível excluir o item.')); }
  };
  return (
    <div className={`ind-itens-edit${duvidaItens}`}>
      <div className="ind-barra"><b>Itens</b><button type="button" className="ind-link" onClick={() => setLinhas([...linhas, { codigo: '', descricao: '', unidade: '', quantidade: '', valor_unitario: '', valor_total: '', sujo: true }])}><FiPlus /> item</button></div>
      <table className="ind-tabela interna">
        <thead><tr><th>#</th><th>Código</th><th>Descrição</th><th>Un.</th><th className="num">Qtd.</th><th className="num">Unitário</th><th className="num">Valor</th><th>Vínculo</th><th /></tr></thead>
        <tbody>
          {linhas.length === 0 && <tr><td colSpan={9} className="ind-mudo">Sem itens — lance os itens da nota ou suba o XML.</td></tr>}
          {linhas.map((l, i) => (
            <tr key={l.id || `n${i}`}>
              <td>{l.sequencia || '+'}</td>
              <td><input className="ind-cel" value={l.codigo || ''} onChange={(e) => mudar(i, 'codigo', e.target.value)} onBlur={() => gravar(linhas[i])} /></td>
              <td><input className="ind-cel largo" value={l.descricao || ''} onChange={(e) => mudar(i, 'descricao', e.target.value)} onBlur={() => gravar(linhas[i])} /></td>
              <td><input className="ind-cel curto" value={l.unidade || ''} onChange={(e) => mudar(i, 'unidade', e.target.value)} onBlur={() => gravar(linhas[i])} /></td>
              <td><input className="ind-cel num" value={l.quantidade} onChange={(e) => mudar(i, 'quantidade', e.target.value)} onBlur={() => gravar(linhas[i])} /></td>
              <td><input className="ind-cel num" value={l.valor_unitario} onChange={(e) => mudar(i, 'valor_unitario', e.target.value)} onBlur={() => gravar(linhas[i])} /></td>
              <td><input className="ind-cel num" value={l.valor_total} onChange={(e) => mudar(i, 'valor_total', e.target.value)} onBlur={() => gravar(linhas[i])} /></td>
              <td>{l.id ? <span className={`ind-selo ${(VINCULO[l.vinculo_status] || {}).cor}`}>{(VINCULO[l.vinculo_status] || {}).rotulo}</span> : null}</td>
              <td><button type="button" className="ind-icone perigo" title="Tirar o item" onClick={() => tirar(l)}><FiTrash2 /></button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Lançar nota à mão (documento escaneado sem leitura automática, ou nota sem arquivo). */
export function LancarNota({ d, doc, fechar, recarregar }) {
  const [v, setV] = useState({ numero: '', serie: '1', data_emissao: '', tipo: 'venda', emitente_cnpj: '', emitente_nome: '', valor_produtos: '', valor_desconto: '', valor_ipi: '', valor_frete: '', valor_total: '' });
  const [itens, setItens] = useState([{ codigo: '', descricao: '', unidade: '', quantidade: '', valor_unitario: '', valor_total: '' }]);
  const [salvando, setSalvando] = useState(false);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const setItem = (i, k) => (e) => setItens(itens.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)));
  const salvar = async (e) => {
    e.preventDefault();
    setSalvando(true);
    try {
      await api.post(`${BASE}/ordens/${d.ordem.id}/notas`, {
        ...v, documento_id: doc ? doc.id : undefined,
        ...Object.fromEntries(['valor_produtos', 'valor_desconto', 'valor_ipi', 'valor_frete', 'valor_total'].map((k) => [k, paraApi(v[k])])),
        itens: itens.filter((x) => x.descricao || x.valor_total).map((x) => ({ ...x, quantidade: paraApi(x.quantidade) || '0', valor_unitario: paraApi(x.valor_unitario) || '0', valor_total: paraApi(x.valor_total) || '0', cfop: v.tipo === 'devolucao' ? '5202' : v.tipo === 'remessa' ? '5901' : '5101' })),
      });
      toast.success('Nota lançada.');
      fechar(); recarregar();
    } catch (err) {
      toast.error(erroDaApi(err, 'Não foi possível lançar a nota.'));
      setSalvando(false);
    }
  };
  return (
    <div className="ind-janela-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) fechar(); }}>
      <form className="ind-janela larga" onSubmit={salvar}>
        <div className="ind-janela-topo"><h3>Lançar nota{doc ? ` · ${doc.nome}` : ''}</h3><button type="button" className="ind-icone" onClick={fechar}><FiX /></button></div>
        <div className="ind-grade">
          <label className="ind-campo"><span>Número</span><input required value={v.numero} onChange={set('numero')} /></label>
          <label className="ind-campo"><span>Série</span><input value={v.serie} onChange={set('serie')} /></label>
          <label className="ind-campo"><span>Emissão</span><input type="date" value={v.data_emissao} onChange={set('data_emissao')} /></label>
          <label className="ind-campo"><span>Tipo</span><select value={v.tipo} onChange={set('tipo')}>{['venda', 'devolucao', 'remessa'].map((k) => <option key={k} value={k}>{TIPO_NOTA[k].rotulo}</option>)}</select></label>
          <label className="ind-campo"><span>CNPJ do emitente</span><input value={v.emitente_cnpj} onChange={set('emitente_cnpj')} /></label>
          <label className="ind-campo largo"><span>Emitente</span><input value={v.emitente_nome} onChange={set('emitente_nome')} /></label>
          {[['valor_produtos', 'Produtos'], ['valor_desconto', 'Desconto'], ['valor_ipi', 'IPI'], ['valor_frete', 'Frete'], ['valor_total', 'Total da nota']].map(([k, r]) => (
            <label key={k} className="ind-campo"><span>{r}</span><input inputMode="decimal" value={v[k]} onChange={set(k)} placeholder="0,00" /></label>
          ))}
        </div>
        <table className="ind-tabela interna">
          <thead><tr><th>Código</th><th>Descrição</th><th>Un.</th><th className="num">Qtd.</th><th className="num">Unitário</th><th className="num">Valor</th><th /></tr></thead>
          <tbody>{itens.map((x, i) => (
            <tr key={i}>
              <td><input className="ind-cel" value={x.codigo} onChange={setItem(i, 'codigo')} /></td>
              <td><input className="ind-cel largo" value={x.descricao} onChange={setItem(i, 'descricao')} /></td>
              <td><input className="ind-cel curto" value={x.unidade} onChange={setItem(i, 'unidade')} /></td>
              <td><input className="ind-cel num" value={x.quantidade} onChange={setItem(i, 'quantidade')} /></td>
              <td><input className="ind-cel num" value={x.valor_unitario} onChange={setItem(i, 'valor_unitario')} /></td>
              <td><input className="ind-cel num" value={x.valor_total} onChange={setItem(i, 'valor_total')} /></td>
              <td><button type="button" className="ind-icone perigo" onClick={() => setItens(itens.filter((_, j) => j !== i))}><FiTrash2 /></button></td>
            </tr>
          ))}</tbody>
        </table>
        <button type="button" className="ind-link" onClick={() => setItens([...itens, { codigo: '', descricao: '', unidade: '', quantidade: '', valor_unitario: '', valor_total: '' }])}><FiPlus /> item</button>
        <div className="ind-janela-acoes">
          <button type="button" className="ind-btn ind-btn-sec" onClick={fechar}>Cancelar</button>
          <button type="submit" className="ind-btn ind-btn-pri" disabled={salvando}>{salvando ? 'Gravando…' : 'Lançar nota'}</button>
        </div>
      </form>
    </div>
  );
}
