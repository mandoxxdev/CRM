import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import { toast } from 'react-toastify';
import {
  FiUploadCloud, FiSearch, FiTrash2, FiFileText, FiChevronLeft, FiChevronRight, FiX, FiLayers, FiCheck, FiColumns, FiEyeOff,
} from 'react-icons/fi';
import api from '../services/api';
import { abasDaPlanilha, colunasNumericas, semColunas } from './planilhaPrecos';
import './ListaPrecos.css';

/**
 * Lista de Preços (30/11/2026: "vou subir uma planilha, mas tem que ser algo super profissional: tem que ter abas"). A planilha entra
 * INTEIRA: cada aba vira uma aba da tela, como no Excel. A busca procura na aba aberta ou em todas (com a aba de cada item). Antes: só a
 * primeira aba, o nome num prompt do navegador, um <select> de listas e uma tabela crua.
 */
const PAGE_SIZE = 100;

const dataBR = (s) => {
  if (!s) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
};
const plural = (n, um, varios) => `${Number(n || 0).toLocaleString('pt-BR')} ${Number(n) === 1 ? um : varios}`;

export default function ListaPrecos() {
  const fileRef = useRef(null);
  const [listas, setListas] = useState([]);
  const [listaId, setListaId] = useState('');
  const [detalhe, setDetalhe] = useState(null); // { nome, arquivo_nome, created_at, criado_por, total_itens, abas: [{ nome, colunas, total }] }
  const [aba, setAba] = useState(null); // índice da aba aberta
  const [emTodas, setEmTodas] = useState(false); // a busca em todas as abas
  const [itens, setItens] = useState([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [importacao, setImportacao] = useState(null); // { arquivo, nome, abas: [{ nome, colunas, linhas, incluir }] }
  const [enviando, setEnviando] = useState(false);
  const [menuColunas, setMenuColunas] = useState(false); // o menu "Colunas" (mostrar/ocultar)
  const menuRef = useRef(null);

  const carregarListas = useCallback(async () => {
    try {
      const { data } = await api.get('/comercial/listas-precos');
      setListas(data || []);
      setListaId((atual) => atual || (data && data[0] ? String(data[0].id) : ''));
    } catch (e) {
      toast.error('Erro ao carregar as listas de preços.');
    }
  }, []);
  useEffect(() => { carregarListas(); }, [carregarListas]);

  // Troca de lista: as abas dela.
  useEffect(() => {
    if (!listaId) { setDetalhe(null); setItens([]); setTotal(0); return undefined; }
    let cancel = false;
    (async () => {
      try {
        const { data } = await api.get(`/comercial/listas-precos/${listaId}`);
        if (cancel) return;
        setDetalhe(data);
        setAba(0); setOffset(0); setBusca(''); setEmTodas(false);
      } catch (e) {
        if (!cancel) setDetalhe(null);
      }
    })();
    return () => { cancel = true; };
  }, [listaId]);

  const abas = useMemo(() => (detalhe && Array.isArray(detalhe.abas) ? detalhe.abas : []), [detalhe]);
  const abaAtual = abas[aba] || null;
  const buscandoEmTodas = emTodas && busca.trim() !== '';
  // Aba sem nome = lista importada antes das abas: o servidor não filtra por ela.
  const filtroAba = buscandoEmTodas || !abaAtual || abaAtual.nome == null ? '' : abaAtual.nome;

  // Itens (aba, busca, página).
  useEffect(() => {
    if (!listaId || !detalhe) return undefined;
    let cancel = false;
    setCarregando(true);
    const t = setTimeout(async () => {
      try {
        const params = { q: busca, limit: PAGE_SIZE, offset };
        if (filtroAba) params.aba = filtroAba;
        const { data } = await api.get(`/comercial/listas-precos/${listaId}/itens`, { params });
        if (!cancel) { setItens(data.itens || []); setTotal(data.total || 0); }
      } catch (e) {
        if (!cancel) { setItens([]); setTotal(0); }
      } finally {
        if (!cancel) setCarregando(false);
      }
    }, 250);
    return () => { cancel = true; clearTimeout(t); };
  }, [listaId, detalhe, filtroAba, busca, offset]);

  // Colunas da tabela: as da aba aberta; buscando em todas, a "Aba" na frente e as colunas com valor nos itens achados.
  const colunas = useMemo(() => {
    // Em todas as abas: só as colunas que têm valor nos itens achados (as das outras abas ficariam vazias).
    if (buscandoEmTodas) {
      const todas = [...new Set(abas.flatMap((a) => a.colunas || []))];
      // oculta em todas as abas que a têm: fica oculta também na busca em todas
      const ocultaEmTodas = (c) => abas.filter((a) => (a.colunas || []).includes(c)).every((a) => (a.ocultas || []).includes(c));
      return ['__aba__', ...todas.filter((c) => !ocultaEmTodas(c) && itens.some((i) => i && i[c] != null && String(i[c]).trim() !== ''))];
    }
    const ocultas = new Set((abaAtual && abaAtual.ocultas) || []);
    return ((abaAtual && abaAtual.colunas) || []).filter((c) => !ocultas.has(c));
  }, [buscandoEmTodas, abas, abaAtual, itens]);

  // Ocultar/mostrar uma coluna da aba aberta (30/11/2026: "devo poder apertar um botão para ocultar alguma coluna"). Gravado na lista.
  const alternarColuna = async (coluna) => {
    if (!abaAtual) return;
    const atuais = abaAtual.ocultas || [];
    const novas = atuais.includes(coluna) ? atuais.filter((c) => c !== coluna) : [...atuais, coluna];
    if (novas.length >= (abaAtual.colunas || []).length) { toast.info('Pelo menos uma coluna tem de ficar à vista.'); return; }
    const anterior = detalhe;
    setDetalhe((d) => ({ ...d, abas: d.abas.map((a, i) => (i === aba ? { ...a, ocultas: novas } : a)) }));
    try {
      await api.put(`/comercial/listas-precos/${listaId}/ocultas`, { aba: abaAtual.nome, ocultas: novas });
    } catch (err) {
      setDetalhe(anterior);
      toast.error(err.response?.data?.error || 'Não foi possível gravar as colunas.');
    }
  };
  // fecha o menu ao clicar fora
  useEffect(() => {
    if (!menuColunas) return undefined;
    const fora = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuColunas(false); };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [menuColunas]);
  const numericas = useMemo(() => colunasNumericas(colunas, itens), [colunas, itens]);

  // ── Importação: lê TODAS as abas e abre a janela para escolher ────────────────────────────
  const onArquivo = async (e) => {
    const file = e.target.files?.[0];
    if (fileRef.current) fileRef.current.value = '';
    if (!file) return;
    try {
      // cellNF: o formato de cada celula (moeda, %, casas) — para escrever os numeros no formato brasileiro (planilhaPrecos.textoDaCelula).
      const wb = XLSX.read(await file.arrayBuffer(), { cellNF: true });
      const lidas = abasDaPlanilha(XLSX, wb);
      if (!lidas.some((a) => a.linhas.length > 0)) {
        toast.error('Nenhuma aba da planilha tem linhas com cabeçalho.');
        return;
      }
      setImportacao({
        arquivo: file.name,
        nome: file.name.replace(/\.(xlsx|xls|csv)$/i, ''),
        abas: lidas.map((a) => ({ ...a, incluir: a.linhas.length > 0, fora: [] })),
      });
    } catch (err) {
      toast.error('Não foi possível ler o arquivo. Use .xlsx, .xls ou .csv.');
    }
  };

  const abasEscolhidas = importacao ? importacao.abas.filter((a) => a.incluir && a.linhas.length > 0) : [];
  const confirmarImportacao = async () => {
    if (!importacao || abasEscolhidas.length === 0) return;
    const nome = importacao.nome.trim() || importacao.arquivo;
    setEnviando(true);
    try {
      const { data } = await api.post('/comercial/listas-precos', {
        nome,
        arquivo_nome: importacao.arquivo,
        // As colunas desmarcadas na janela não entram (30/11/2026).
        abas: abasEscolhidas.map((a) => semColunas(a, a.fora)).map((a) => ({ nome: a.nome, colunas: a.colunas, linhas: a.linhas })),
      });
      toast.success(`"${nome}" importada: ${plural(data.total_itens, 'item', 'itens')} em ${plural(abasEscolhidas.length, 'aba', 'abas')}.`);
      setImportacao(null);
      await carregarListas();
      setListaId(String(data.id));
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao importar a planilha.');
    } finally {
      setEnviando(false);
    }
  };

  const excluirLista = async () => {
    if (!listaId || !detalhe) return;
    if (!window.confirm(`Excluir a lista "${detalhe.nome}"? Esta ação não pode ser desfeita.`)) return;
    try {
      await api.delete(`/comercial/listas-precos/${listaId}`);
      toast.success('Lista excluída.');
      setListaId('');
      setDetalhe(null);
      await carregarListas();
    } catch (e) {
      toast.error('Erro ao excluir a lista.');
    }
  };

  const pagina = Math.floor(offset / PAGE_SIZE) + 1;
  const totalPaginas = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const totalAbas = abas.length;

  return (
    <div className="lp-page">
      <header className="lp-header">
        <div>
          <h1>Lista de Preços</h1>
          <p>As tabelas de preço importadas das planilhas, com as abas de cada uma.</p>
        </div>
        <div className="lp-header-actions">
          {listas.length > 1 && (
            <select className="lp-select-lista" value={listaId} onChange={(e) => setListaId(e.target.value)} aria-label="Lista de preços">
              {listas.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
            </select>
          )}
          <button type="button" className="lp-btn lp-btn-primary" onClick={() => fileRef.current?.click()}>
            <FiUploadCloud /> Importar planilha
          </button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={onArquivo} data-testid="lp-arquivo" />
        </div>
      </header>

      {listas.length === 0 ? (
        <div className="lp-vazio">
          <div className="lp-vazio-icone"><FiFileText /></div>
          <h3>Nenhuma lista de preços ainda</h3>
          <p>Importe a planilha de preços (.xlsx, .xls ou .csv). Todas as abas entram, cada uma vira uma aba aqui.</p>
          <button type="button" className="lp-btn lp-btn-primary" onClick={() => fileRef.current?.click()}><FiUploadCloud /> Importar planilha</button>
        </div>
      ) : detalhe && (
        <section className="lp-painel">
          <div className="lp-info">
            <div className="lp-info-titulo">
              <h2>{detalhe.nome}</h2>
              <span className="lp-info-meta">
                {plural(detalhe.total_itens, 'item', 'itens')} · {plural(totalAbas, 'aba', 'abas')}
                {detalhe.created_at ? ` · importada em ${dataBR(detalhe.created_at)}` : ''}
                {detalhe.criado_por ? ` por ${detalhe.criado_por}` : ''}
                {detalhe.arquivo_nome ? ` · ${detalhe.arquivo_nome}` : ''}
              </span>
            </div>
            <button type="button" className="lp-icone-btn lp-icone-perigo" onClick={excluirLista} title="Excluir esta lista" aria-label="Excluir esta lista">
              <FiTrash2 />
            </button>
          </div>

          {totalAbas > 1 && (
            <nav className="lp-abas" role="tablist" aria-label="Abas da planilha">
              {abas.map((a, i) => (
                <button
                  key={`${a.nome}-${i}`}
                  type="button"
                  role="tab"
                  aria-selected={!buscandoEmTodas && i === aba}
                  className={`lp-aba${!buscandoEmTodas && i === aba ? ' ativa' : ''}`}
                  onClick={() => { setAba(i); setOffset(0); setEmTodas(false); }}
                >
                  {a.nome || 'Planilha'} <span className="lp-aba-n">{Number(a.total || 0).toLocaleString('pt-BR')}</span>
                </button>
              ))}
            </nav>
          )}

          <div className="lp-toolbar">
            <div className="lp-search">
              <FiSearch />
              <input
                type="text"
                placeholder={buscandoEmTodas || totalAbas <= 1 ? 'Buscar por código, descrição, preço…' : `Buscar em ${abaAtual?.nome || 'esta aba'}…`}
                value={busca}
                onChange={(e) => { setBusca(e.target.value); setOffset(0); }}
                aria-label="Buscar na lista de preços"
              />
              {busca && <button type="button" className="lp-limpar" onClick={() => { setBusca(''); setOffset(0); }} aria-label="Limpar busca"><FiX /></button>}
            </div>
            {!buscandoEmTodas && abaAtual && (abaAtual.colunas || []).length > 1 && (
              <div className="lp-colunas" ref={menuRef}>
                <button type="button" className={`lp-btn lp-btn-sec${(abaAtual.ocultas || []).length ? ' com-ocultas' : ''}`} onClick={() => setMenuColunas((v) => !v)} aria-expanded={menuColunas}>
                  <FiColumns /> Colunas{(abaAtual.ocultas || []).length ? ` · ${abaAtual.ocultas.length} oculta${abaAtual.ocultas.length > 1 ? 's' : ''}` : ''}
                </button>
                {menuColunas && (
                  <div className="lp-colunas-menu" role="menu">
                    <div className="lp-colunas-titulo">Colunas de {abaAtual.nome || 'Planilha'}</div>
                    {(abaAtual.colunas || []).map((c) => {
                      const visivel = !(abaAtual.ocultas || []).includes(c);
                      return (
                        <label key={c} className="lp-colunas-item">
                          <input type="checkbox" checked={visivel} onChange={() => alternarColuna(c)} />
                          <span>{c}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            {totalAbas > 1 && (
              <div className="lp-segmento" role="group" aria-label="Onde buscar">
                <button type="button" className={!emTodas ? 'ativo' : ''} onClick={() => { setEmTodas(false); setOffset(0); }}>Nesta aba</button>
                <button type="button" className={emTodas ? 'ativo' : ''} onClick={() => { setEmTodas(true); setOffset(0); }}><FiLayers /> Todas as abas</button>
              </div>
            )}
          </div>

          <div className="lp-table-wrap">
            <table className="lp-table">
              <thead>
                <tr>
                  {colunas.map((c) => (
                    <th key={c} className={numericas.has(c) ? 'num' : ''}>{c === '__aba__' ? 'Aba' : c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {carregando && itens.length === 0 ? (
                  <tr><td colSpan={colunas.length || 1} className="lp-msg">Carregando…</td></tr>
                ) : itens.length === 0 ? (
                  <tr><td colSpan={colunas.length || 1} className="lp-msg">{busca ? 'Nenhum item encontrado para esta busca.' : 'Esta aba não tem itens.'}</td></tr>
                ) : (
                  itens.map((item) => (
                    <tr key={item._id}>
                      {colunas.map((c) => (c === '__aba__'
                        ? <td key={c}><span className="lp-tag-aba">{item._aba || '—'}</span></td>
                        : <td key={c} className={numericas.has(c) ? 'num' : ''} title={item[c] != null && String(item[c]).length > 40 ? String(item[c]) : undefined}>{item[c] != null ? String(item[c]) : ''}</td>))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <footer className="lp-footer">
            <span className="lp-total">
              {busca ? `${plural(total, 'item encontrado', 'itens encontrados')}${buscandoEmTodas ? ' em todas as abas' : ''}` : plural(total, 'item', 'itens')}
            </span>
            {total > PAGE_SIZE && (
              <div className="lp-paginacao">
                <button type="button" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))} aria-label="Página anterior"><FiChevronLeft /></button>
                <span>{pagina} de {totalPaginas}</span>
                <button type="button" disabled={pagina >= totalPaginas} onClick={() => setOffset(offset + PAGE_SIZE)} aria-label="Próxima página"><FiChevronRight /></button>
              </div>
            )}
          </footer>
        </section>
      )}

      {importacao && (
        <div className="lp-janela-fundo" role="presentation" onClick={() => !enviando && setImportacao(null)}>
          <div className="lp-janela" role="dialog" aria-modal="true" aria-label="Importar planilha" onClick={(e) => e.stopPropagation()}>
            <div className="lp-janela-topo">
              <h3>Importar planilha</h3>
              <button type="button" className="lp-icone-btn" onClick={() => setImportacao(null)} disabled={enviando} aria-label="Fechar"><FiX /></button>
            </div>
            <p className="lp-janela-arquivo"><FiFileText /> {importacao.arquivo}</p>
            <label className="lp-campo">
              <span>Nome da lista</span>
              <input type="text" value={importacao.nome} onChange={(e) => setImportacao((x) => ({ ...x, nome: e.target.value }))} autoFocus />
            </label>
            <div className="lp-janela-abas-titulo">
              {plural(importacao.abas.length, 'aba encontrada', 'abas encontradas')} — marque as que entram; clique numa coluna para não importá-la
            </div>
            <ul className="lp-janela-abas">
              {importacao.abas.map((a, i) => {
                const semLinhas = a.linhas.length === 0;
                return (
                  <li key={`${a.nome}-${i}`} className={semLinhas ? 'vazia' : ''}>
                    <label>
                      <input
                        type="checkbox"
                        checked={a.incluir && !semLinhas}
                        disabled={semLinhas}
                        onChange={(e) => setImportacao((x) => ({ ...x, abas: x.abas.map((b, j) => (j === i ? { ...b, incluir: e.target.checked } : b)) }))}
                      />
                      <span className="lp-janela-aba-nome">{a.nome}</span>
                      <span className="lp-janela-aba-n">{semLinhas ? 'sem linhas' : plural(a.linhas.length, 'linha', 'linhas')}</span>
                    </label>
                    {!semLinhas && a.incluir && (
                      <div className="lp-janela-colunas" role="group" aria-label={`Colunas de ${a.nome}`}>
                        {a.colunas.map((c) => {
                          const fora = (a.fora || []).includes(c);
                          return (
                            <button
                              key={c}
                              type="button"
                              className={fora ? 'fora' : ''}
                              aria-pressed={!fora}
                              title={fora ? 'Esta coluna não vai entrar. Clique para incluir.' : 'Clique para não importar esta coluna.'}
                              onClick={() => setImportacao((x) => ({
                                ...x,
                                abas: x.abas.map((b, j) => {
                                  if (j !== i) return b;
                                  const lista = b.fora || [];
                                  const nova = lista.includes(c) ? lista.filter((k) => k !== c) : [...lista, c];
                                  return nova.length >= b.colunas.length ? b : { ...b, fora: nova };
                                }),
                              }))}
                            >
                              {fora && <FiEyeOff />}{c}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="lp-janela-acoes">
              <button type="button" className="lp-btn lp-btn-sec" onClick={() => setImportacao(null)} disabled={enviando}>Cancelar</button>
              <button type="button" className="lp-btn lp-btn-primary" onClick={confirmarImportacao} disabled={enviando || abasEscolhidas.length === 0}>
                <FiCheck /> {enviando ? 'Importando…' : `Importar ${plural(abasEscolhidas.length, 'aba', 'abas')}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
