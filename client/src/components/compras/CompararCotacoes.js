/**
 * Etapa 304 (RN-304.02 a 06) — Compras → Cotações → "Comparar cotações": as cotações marcadas na aba, lado a lado.
 * Rota `/compras/cotacoes/comparar?ids=1,2,3`. Lê `GET /compras/cotacoes/:id` de cada uma (nenhuma rota nova) e só mostra:
 * nada é gravado (B99). A conta mora em `comparacaoDeCotacoes.js`.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiDownload, FiPrinter } from 'react-icons/fi';
import api from '../../services/api';
import { exportMultipleSheets } from '../../utils/exportExcel';
import {
  montarComparacao, planilhaDaComparacao, MIN_COMPARAR, MAX_COMPARAR,
  LITERAL_NAO_COTADO, LITERAL_SEM_PRECO, LITERAL_UNIDADES_DIFERENTES,
} from './comparacaoDeCotacoes';
import { prazoVencido, LITERAL_PRAZO_VENCIDO } from './regrasDoPedidoDeCotacao';
import './CompararCotacoes.css';

export const LITERAL_QUANTIDADE = 'Escolha de 2 a 6 cotações na aba Cotações para comparar.';
export const LITERAL_FALHA = 'Não foi possível carregar as cotações para comparar.';
// Etapa 305: estas três moram em `comparacaoDeCotacoes.js` (a planilha usa as mesmas) e são re-exportadas daqui.
export { LITERAL_NAO_COTADO, LITERAL_SEM_PRECO, LITERAL_UNIDADES_DIFERENTES };
export const LITERAL_MENOR_PRECO = 'menor preço';
export const LITERAL_VENCIDA = 'Vencida';
export const LITERAL_SEM_ITENS = 'Cotação sem itens — só o valor total';
export const LITERAL_VOLTAR = 'Voltar para Cotações';
// Etapa 306 (RN-306.02/03): a hora da folha impressa e a classe que liga o CSS de impressão (no <html>, só com a tela aberta).
export const LITERAL_IMPRESSO_EM = (d) => {
  const p = (n) => String(n).padStart(2, '0');
  return `Impresso em ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} às ${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const CLASSE_IMPRESSAO = 'imprimir-comparacao-cotacoes';

const ROTULO_STATUS = { aprovado: 'Aprovado', rejeitado: 'Rejeitado', cancelado: 'Cancelado' };

/**
 * `?ids=3,1,3,` -> [3, 1]: inteiros positivos, sem repetição, na ordem da URL; pedaço vazio é ignorado.
 * Fase 2 (1): qualquer outro pedaço que não seja inteiro positivo (`abc`, `1.5`, `-3`, `0`) invalida a lista inteira -> [].
 */
export function idsDaBusca(search) {
  const bruto = new URLSearchParams(search || '').get('ids') || '';
  const vistos = [];
  for (const parte of bruto.split(',')) {
    const t = parte.trim();
    if (t === '') continue;
    if (!/^\d+$/.test(t) || Number(t) <= 0) return [];
    const n = Number(t);
    if (!vistos.includes(n)) vistos.push(n);
  }
  return vistos;
}

const hojeLocalISO = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const moeda = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
// Fase 5 (4): o preco unitario aceita 4 casas; com 2, R$ 1,004 e R$ 1,001 apareciam iguais e so um levava o destaque.
const precoUnitario = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 4 });
const quantidade = (q) => Number(q || 0).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
const dataBR = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '-';
};

/** "Chapas de dezembro — prazo 30/12/2026 (Prazo vencido)" */
const textoDoPedidoDeCotacao = (nome, prazo) => `${nome}${prazo ? ` — prazo ${dataBR(prazo)}` : ''}${prazoVencido(prazo, hojeLocalISO()) ? ` (${LITERAL_PRAZO_VENCIDO})` : ''}`;

const CompararCotacoes = () => {
  const { search } = useLocation();
  const ids = useMemo(() => idsDaBusca(search), [search]);
  const quantidadeValida = ids.length >= MIN_COMPARAR && ids.length <= MAX_COMPARAR;
  const [cotacoes, setCotacoes] = useState(null);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    if (!quantidadeValida) return undefined;
    let vivo = true;
    setCotacoes(null); setFalhou(false);
    Promise.all(ids.map((id) => api.get(`/compras/cotacoes/${id}`).then((r) => r.data)))
      .then((lista) => { if (vivo) setCotacoes({ chave: ids.join(','), lista }); })
      .catch(() => { if (vivo) setFalhou(true); });
    return () => { vivo = false; };
  }, [ids, quantidadeValida]);

  // Etapa 305 (Fase 2, 4): a lista lida vem com os ids que a pediram; na troca de URL, o render antes do efeito nao mostra (nem
  // exporta) a comparacao anterior — so a que bate com os ids da URL.
  const chaveAtual = ids.join(',');
  const comparacao = useMemo(
    () => (cotacoes && cotacoes.chave === chaveAtual ? montarComparacao(cotacoes.lista, hojeLocalISO()) : null),
    [cotacoes, chaveAtual],
  );

  const voltar = (
    <Link to="/compras/cotacoes" data-testid="comparar-voltar">{LITERAL_VOLTAR}</Link>
  );

  // Etapa 305 (RN-305.01/02): a comparação da tela em planilha — a mesma `comparacao` que desenha a tabela, nada recalculado.
  const exportar = () => {
    try {
      exportMultipleSheets(planilhaDaComparacao(comparacao), `comparacao-cotacoes-${hojeLocalISO()}`);
      toast.success('Exportação realizada com sucesso!');
    } catch (e) {
      toast.error('Erro ao exportar dados');
    }
  };
  const mostraTabela = quantidadeValida && !falhou && Boolean(comparacao);

  // Etapa 306 (RN-306.02/03, B105): imprimir pelo navegador. A hora entra na folha pelo clique e pelo `beforeprint` (Ctrl+P), de
  // forma síncrona (`flushSync`) para estar no DOM quando o navegador monta a folha. A classe no <html> e o ouvinte saem juntos.
  const [impressoEm, setImpressoEm] = useState(null);
  useEffect(() => {
    const raiz = document.documentElement;
    raiz.classList.add(CLASSE_IMPRESSAO);
    const antesDeImprimir = () => flushSync(() => setImpressoEm(new Date()));
    window.addEventListener('beforeprint', antesDeImprimir);
    return () => {
      window.removeEventListener('beforeprint', antesDeImprimir);
      raiz.classList.remove(CLASSE_IMPRESSAO);
    };
  }, []);
  const imprimir = () => {
    flushSync(() => setImpressoEm(new Date()));
    window.print();
  };

  let corpo;
  if (!quantidadeValida) {
    corpo = <div role="alert" data-testid="comparar-erro">{LITERAL_QUANTIDADE}</div>;
  } else if (falhou) {
    corpo = <div role="alert" data-testid="comparar-erro">{LITERAL_FALHA}</div>;
  } else if (!comparacao) {
    corpo = <div>Carregando...</div>;
  } else {
    const { colunas, linhas } = comparacao;
    corpo = (
      <div className="table-container" style={{ overflowX: 'auto' }}>
        <table className="data-table" data-testid="tabela-comparacao">
          <thead>
            <tr>
              <th>Material</th>
              {colunas.map((c) => (
                <th key={c.id} data-testid={`coluna-${c.id}`} style={{ verticalAlign: 'top' }}>
                  <div><Link to={`/compras/cotacoes/editar/${c.id}`}>{c.numero || `#${c.id}`}</Link></div>
                  <div>{c.fornecedor_nome || '-'}</div>
                  {!comparacao.pedidoCotacao && c.pedido_cotacao_nome && (
                    <div style={{ fontWeight: 'normal' }} data-testid={`pedido-cotacao-${c.id}`}>
                      Pedido de cotação: {textoDoPedidoDeCotacao(c.pedido_cotacao_nome, c.pedido_cotacao_prazo)}
                    </div>
                  )}
                  <div style={{ fontWeight: 'normal' }}>Data: {dataBR(c.data_cotacao)}</div>
                  <div style={{ fontWeight: 'normal' }}>
                    Validade: {dataBR(c.validade)}
                    {c.vencida && (
                      <span data-testid={`vencida-${c.id}`} className="status-badge"
                        style={{ marginLeft: 6, backgroundColor: '#dc354520', color: '#dc3545' }}>{LITERAL_VENCIDA}</span>
                    )}
                  </div>
                  {ROTULO_STATUS[c.status] && (
                    <div style={{ fontWeight: 'normal' }} data-testid={`status-${c.id}`}>{ROTULO_STATUS[c.status]}</div>
                  )}
                  {c.semItens && (
                    <div style={{ fontWeight: 'normal', fontStyle: 'italic' }} data-testid={`sem-itens-${c.id}`}>{LITERAL_SEM_ITENS}</div>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.material_id} data-testid={`linha-${l.material_id}`}>
                <td>
                  <div>{l.rotulo}</div>
                  {l.unidadesDiferentes && (
                    <div data-testid={`unidades-diferentes-${l.material_id}`} style={{ color: '#b26a00', fontSize: 12 }}>
                      {LITERAL_UNIDADES_DIFERENTES}
                    </div>
                  )}
                </td>
                {colunas.map((c) => {
                  const cel = l.celulas[c.id];
                  const testId = `celula-${l.material_id}-${c.id}`;
                  if (!cel) return <td key={c.id} data-testid={testId} style={{ color: '#888' }}>{LITERAL_NAO_COTADO}</td>;
                  return (
                    <td key={c.id} data-testid={testId}
                      style={cel.menor ? { backgroundColor: '#28a74520', fontWeight: 'bold' } : undefined}>
                      <div>{cel.preco === null ? LITERAL_SEM_PRECO : precoUnitario(cel.preco)}</div>
                      <div style={{ fontWeight: 'normal', fontSize: 12 }}>
                        {cel.quantidade === null ? cel.unidade : `${quantidade(cel.quantidade)} ${cel.unidade}`}
                        {cel.linhas > 1 && ` (${cel.linhas} linhas)`}
                      </div>
                      {cel.menor && (
                        <div data-testid={`menor-preco-${l.material_id}-${c.id}`} style={{ color: '#1e7e34', fontSize: 12 }}>
                          {LITERAL_MENOR_PRECO}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Itens cotados</td>
              {colunas.map((c) => (
                <td key={c.id} data-testid={`cotados-${c.id}`}>{`Itens cotados: ${c.cotados} de ${linhas.length}`}</td>
              ))}
            </tr>
            <tr>
              <td><strong>Valor total</strong></td>
              {colunas.map((c) => (
                <td key={c.id} data-testid={`total-${c.id}`}><strong>{moeda(c.valor_total)}</strong></td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    );
  }

  return (
    <div className="compras-container comparar-cotacoes" data-testid="comparar-cotacoes">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>Comparar cotações</h2>
        <div className="comparar-sem-impressao" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {mostraTabela && (
            <button type="button" className="btn-secondary" data-testid="btn-imprimir-comparacao"
              title="Imprimir a comparação ou salvar em PDF" onClick={imprimir}>
              <FiPrinter /> Imprimir
            </button>
          )}
          {mostraTabela && (
            <button type="button" className="btn-secondary" data-testid="btn-exportar-comparacao"
              title="Exportar para Excel" onClick={exportar}>
              <FiDownload /> Exportar Excel
            </button>
          )}
          {voltar}
        </div>
      </div>
      {mostraTabela && comparacao.pedidoCotacao && (
        <p data-testid="comparar-pedido-cotacao" style={{ margin: '0 0 8px' }}>
          Pedido de cotação: <strong>{textoDoPedidoDeCotacao(comparacao.pedidoCotacao.nome, comparacao.pedidoCotacao.prazo)}</strong>
        </p>
      )}
      <p className="comparar-sem-impressao" style={{ marginTop: 0 }}>Só consulta: nada é gravado. O menor preço unitário de cada material aparece destacado.</p>
      {impressoEm && (
        <p className="comparar-so-impressao" data-testid="comparar-impresso-em">{LITERAL_IMPRESSO_EM(impressoEm)}</p>
      )}
      {corpo}
    </div>
  );
};

export default CompararCotacoes;
