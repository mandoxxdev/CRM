import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { mensagemDoErroEmBlob } from '../../utils/baixarDocumentoPedido';
import {
  FiSave, FiClock, FiX, FiDownload, FiRefreshCw, FiImage, FiTag, FiMoreHorizontal, FiColumns, FiGlobe,
} from 'react-icons/fi';
import api from '../../services/api';
import HistoricoEdicoes from './HistoricoEdicoes';
import PainelTraducoes from './PainelTraducoes';
import { traduzirPendentesDaProposta } from './traducaoChrome';
import { ativarEdicaoBilingue, lerEdicoesBilingue, aplicarEdicoesNasClausulas } from './edicaoBilingue';
import { instalarBarraDeFormatacao } from './barraDeFormatacao';
import {
  lerClausulasDoSource,
  sincronizarCampoParaSource,
  moverClausulaNoSource,
  removerClausulaDoSource,
  adicionarClausulaAoSource,
  atualizarKeyNoSource,
  diffClausulas,
  htmlParaTexto,
  renumerarClausulas,
  ehClausulaNovaVazia,
  descartarClausulasNovasVazias,
  lerTextosIniciaisDasClausulas,
  lerHtmlsIniciaisDasClausulas,
  conteudoParaGravar,
  restaurarMarcadoresNaLista,
} from './clausulasInlineEditor';
import { nomeArquivoPdfProposta } from '../../utils/nomeArquivoPdf';
import { aplicarMascaraNoNoEditavel } from '../../utils/telefoneContentEditable';
import { resolveFotoPropostaUrl } from '../../utils/resolveUploadAssinadoUrl';
import { desfechoDoSalvar, mensagemDaFalhaDoSalvar } from './avisoValoresIgnorados';
import './PropostaPreviewEditavel.css';

const CAMPOS_EDITAVEIS = [
  { campo: 'cliente_nome', label: 'Nome/Razão Social', seletor: '[data-edit="cliente_nome"]' },
  { campo: 'cliente_email', label: 'E-mail', seletor: '[data-edit="cliente_email"]' },
  { campo: 'cliente_telefone', label: 'Telefone', seletor: '[data-edit="cliente_telefone"]' },
  { campo: 'cliente_contato', label: 'Contato', seletor: '[data-edit="cliente_contato"]' },
];

/* Largura a partir da qual consideramos que estamos num telefone. E o MESMO
   ponto de corte usado pelo CSS do aplicativo (mobile-app.css, app-glass.css);
   se um dia mudar, muda nos dois — sao a mesma decisao escrita em duas linguas. */
const LARGURA_CELULAR = 768;
const ID_ESTILO_ESCALA = 'ppe-escala-celular';

/**
 * Encolhe o documento da proposta para caber na largura do telefone.
 *
 * A proposta e uma folha A4: ~794px de largura FIXA, porque o mesmo HTML vira
 * PDF. Num aparelho de 360px isso nao cabe, e o que o P.O. viu foi o documento
 * cortado na direita — "MP INDUSTRIAIS" no lugar de "GMP INDUSTRIAIS", o titulo
 * decepado no meio.
 *
 * Usa `zoom`, e nao `transform: scale()`, por um motivo concreto: `transform`
 * encolhe o desenho mas NAO mexe na caixa de layout, entao o iframe continuaria
 * com a altura do documento em tamanho natural e sobraria meia tela em branco
 * embaixo. `zoom` refaz o layout, e a barra de rolagem passa a medir o que
 * realmente esta na tela.
 *
 * A escala e MEDIDA, nao chutada: 794 e o valor de hoje do gabarito, e um
 * gabarito novo com outra largura continuaria certo aqui.
 */
function ajustarEscalaCelular(doc) {
  if (!doc || !doc.documentElement) return;

  const anterior = doc.getElementById(ID_ESTILO_ESCALA);
  // Remove antes de medir: com o zoom anterior aplicado, a medida sairia ja
  // encolhida e a escala se aplicaria em cima dela mesma a cada repaginacao.
  if (anterior) anterior.remove();

  if (window.innerWidth > LARGURA_CELULAR) return;

  const natural = Math.max(
    doc.documentElement.scrollWidth,
    doc.body ? doc.body.scrollWidth : 0,
  );
  const disponivel = doc.documentElement.clientWidth;
  if (!natural || !disponivel || natural <= disponivel) return;

  const escala = disponivel / natural;
  const estilo = doc.createElement('style');
  estilo.id = ID_ESTILO_ESCALA;
  estilo.textContent = 'html{zoom:' + escala + ';}'
    + 'body{margin-left:0!important;margin-right:0!important;}';
  doc.head.appendChild(estilo);
}

export default function PropostaPreviewEditavel() {
  const { id } = useParams();
  const iframeRef = useRef(null);
  // Etapa 167 (RN-167.02, B1065): o texto de cada cláusula como a tela o recebeu (o servidor já resolveu os marcadores). Sobrescrito a
  // cada load do iframe (Fase 2 M4: o primeiro load pode ser o do about:blank).
  const textosIniciaisRef = useRef(new Map());
  // O HTML de cada cláusula ao carregar: é o que diz se a FORMATAÇÃO mudou (o texto pode ser o mesmo — 27/11/2026).
  const htmlsIniciaisRef = useRef(new Map());

  const [html, setHtml] = useState('');
  // Proposta bilíngue (specs/proposta-bilingue): o EDITOR é sempre em PT; "Ver em duas colunas" troca o documento por outra
  // renderização, somente leitura (Fase 2, C1-C3: tradução dentro do documento editável corrompia o salvamento).
  const [idiomaProposta, setIdiomaProposta] = useState('pt-BR');
  const [modoBilingue, setModoBilingue] = useState(false);
  const [htmlBilingue, setHtmlBilingue] = useState('');
  const [mostrarTraducoes, setMostrarTraducoes] = useState(false);
  const [traduzindoAuto, setTraduzindoAuto] = useState(null);
  const ehBilingue = idiomaProposta === 'en' || idiomaProposta === 'es';
  // Celular: a folha de acoes que substitui a parede de seis botoes.
  const [acoesAbertas, setAcoesAbertas] = useState(false);

  // Girar o aparelho muda a largura disponivel: sem isto o documento continuaria
  // na escala do retrato, sobrando faixa branca na direita no modo paisagem.
  useEffect(() => {
    const reajustar = () => ajustarEscalaCelular(iframeRef.current?.contentDocument);
    window.addEventListener('resize', reajustar);
    window.addEventListener('orientationchange', reajustar);
    return () => {
      window.removeEventListener('resize', reajustar);
      window.removeEventListener('orientationchange', reajustar);
    };
  }, []);
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [mostrarHistorico, setMostrarHistorico] = useState(false);
  const [camposEditados, setCamposEditados] = useState({});
  const [clausulas, setClausulas] = useState([]);
  const [clausulasIsDefault, setClausulasIsDefault] = useState(true);
  const [mudancasPendentes, setMudancasPendentes] = useState(false);
  const [baixandoPdf, setBaixandoPdf] = useState(false);
  const [emitindoRevisao, setEmitindoRevisao] = useState(false);
  const [enviandoFotos, setEnviandoFotos] = useState(false);
  const fotoInputRef = useRef(null);
  const repaginacaoTimerRef = useRef(null);
  // Seleção de fotos (ids como string) e "área de transferência" do copiar/colar.
  // Ficam em ref, e não em state, porque são lidas dentro de listeners do documento do
  // iframe — que são recriados a cada repaginação e não acompanhariam um closure de state.
  const fotosSelecionadasRef = useRef(new Set());
  const fotosCopiadasRef = useRef([]);
  // Pilha de desfazer das FOTOS (Ctrl+Z). Só fotos: o texto das cláusulas é contentEditable
  // e já tem o desfazer nativo do navegador, que é melhor do que qualquer coisa que eu
  // reimplementasse — por isso o atalho não é interceptado quando o foco está num texto.
  const desfazerFotosRef = useRef([]);
  const edicaoEmAndamentoRef = useRef(null); // { key, campo, cursorOffset }

  // Número real da proposta (ex.: "062-03-MH-2026-REV01") — o que o cliente reconhece,
  // em vez do id interno da tabela. Extraído do HTML do preview, que já está carregado:
  // evita uma segunda requisição a GET /propostas/:id, cuja query usa `pr.*` e traz
  // html_rendered (~5MB) junto só para ler um campo.
  // A âncora .page-header-num é estável de propósito — há teste de regressão garantindo
  // que o número do cabeçalho não suma (tests/propostaHeaderNumero.test.js).
  const numeroProposta = (() => {
    const m = /class="page-header-num"[^>]*>([^<]*)</.exec(html || '');
    if (!m) return '';
    return m[1].replace(/^\s*N[ºo°]?\s*/i, '').trim();
  })();

  const carregarPreview = useCallback(async () => {
    setLoading(true);
    try {
      const [htmlRes, clausulasRes] = await Promise.all([
        api.get(`/propostas/${id}/premium?embed=1`, { responseType: 'text' }),
        api.get(`/propostas/${id}/clausulas`),
      ]);
      setHtml(htmlRes.data);
      setIdiomaProposta((htmlRes.headers && htmlRes.headers['x-proposta-idioma']) || 'pt-BR');
      setModoBilingue(false);
      setClausulas(clausulasRes.data?.clausulas || []);
      setClausulasIsDefault(clausulasRes.data?.isDefault ?? true);
      setCamposEditados({});
      setMudancasPendentes(false);
    } catch (e) {
      // Etapa 141 (RN-141.03/07): o servidor recusa o documento com desconto sem aprovacao — o editor mostra a frase dele.
      toast.error(await mensagemDoErroEmBlob(e, 'Erro ao carregar proposta.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    carregarPreview();
  }, [carregarPreview]);

  function injetarAtributosEdicao(doc) {
    const tds = doc.querySelectorAll('td');
    tds.forEach(td => {
      const th = td.previousElementSibling;
      if (!th) return;
      const label = th.textContent?.trim().toLowerCase();
      if (label === 'razão social' || label === 'empresa') td.setAttribute('data-edit', 'cliente_nome');
      else if (label === 'e-mail') td.setAttribute('data-edit', 'cliente_email');
      else if (label === 'telefone') td.setAttribute('data-edit', 'cliente_telefone');
      else if (label === 'contato') td.setAttribute('data-edit', 'cliente_contato');
    });
  }

  function ativarEdicao() {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) return;

    CAMPOS_EDITAVEIS.forEach(({ campo, seletor }) => {
      const el = doc.querySelector(seletor);
      if (!el) return;
      el.contentEditable = 'true';
      el.style.outline = '2px dashed #f59e0b';
      el.style.background = '#fffde7';
      el.style.borderRadius = '3px';
      el.style.cursor = 'text';
      el.oninput = () => {
        // O telefone é mascarado AQUI, enquanto se digita. Antes a máscara só existia no
        // servidor: o usuário apagava o campo, digitava um número novo e nada acontecia —
        // a formatação só aparecia depois de salvar, quando o preview era regerado.
        // Num nó contentEditable reescrever o texto tira o cursor do lugar, então
        // aplicarMascaraNoNoEditavel o reancora pela contagem de dígitos.
        if (campo === 'cliente_telefone') {
          aplicarMascaraNoNoEditavel(el, getCursorOffset, setCursorOffset);
        }
        setCamposEditados(prev => ({ ...prev, [campo]: el.textContent }));
        setMudancasPendentes(true);
      };
    });
  }

  function getCursorOffset(el) {
    const sel = el.ownerDocument.defaultView.getSelection();
    if (!sel || sel.rangeCount === 0) return 0;
    const range = sel.getRangeAt(0);
    const preRange = range.cloneRange();
    preRange.selectNodeContents(el);
    preRange.setEnd(range.endContainer, range.endOffset);
    return preRange.toString().length;
  }

  function setCursorOffset(el, offset) {
    const doc = el.ownerDocument;
    const win = doc.defaultView;
    const range = doc.createRange();
    let restante = offset;
    let node = null;
    const walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    while (walker.nextNode()) {
      const len = walker.currentNode.textContent.length;
      if (restante <= len) { node = walker.currentNode; break; }
      restante -= len;
    }
    if (node) {
      range.setStart(node, restante);
      range.collapse(true);
    } else {
      range.selectNodeContents(el);
      range.collapse(false);
    }
    const sel = win.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function injetarControlesClausula(doc, secao) {
    const existente = secao.querySelector(':scope > .ppe-clausula-controles');
    if (existente) existente.remove();
    const key = secao.getAttribute('data-clausula-key');
    const barra = doc.createElement('div');
    barra.className = 'ppe-clausula-controles';
    barra.setAttribute('contenteditable', 'false');
    // A barra fica FORA do fluxo. A paginação já fechou as páginas medindo o conteúdo
    // sem ela; qualquer altura somada aqui empurra o fim da página para baixo do rodapé,
    // que corta com overflow:hidden — a cláusula some sem nenhuma repaginação acontecer.
    secao.style.position = 'relative';
    barra.style.cssText = 'position:absolute;top:0;right:0;z-index:5;display:flex;gap:4px;justify-content:flex-end;';
    const botao = (texto, titulo, onClick) => {
      const b = doc.createElement('button');
      b.type = 'button';
      b.textContent = texto;
      b.title = titulo;
      b.style.cssText = 'font-size:11px;padding:2px 6px;border:1px solid #f59e0b;background:#fffde7;border-radius:4px;cursor:pointer;';
      b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); onClick(); };
      return b;
    };
    barra.appendChild(botao('↑', 'Mover para cima', () => aplicarMudancaEstrutural(doc, () => moverClausulaNoSource(doc, key, -1))));
    barra.appendChild(botao('↓', 'Mover para baixo', () => aplicarMudancaEstrutural(doc, () => moverClausulaNoSource(doc, key, 1))));
    barra.appendChild(botao('+ cláusula', 'Adicionar cláusula depois desta', () => aplicarMudancaEstrutural(doc, () => adicionarClausulaAoSource(doc, key))));
    barra.appendChild(botao('🗑', 'Remover cláusula', () => aplicarMudancaEstrutural(doc, () => removerClausulaDoSource(doc, key))));
    secao.insertAdjacentElement('afterbegin', barra);
  }

  // Placeholder do corpo da cláusula é puramente visual (CSS ::before), então nunca
  // entra no innerHTML/textContent lido por lerClausulasDoSource — uma cláusula nova
  // sem digitação continua salvando como vazia. Injetado uma única vez por documento
  // (checa o id antes de recriar), já que ativarEdicaoClausulas roda a cada repaginação.
  function injetarEstiloPlaceholderClausula(doc) {
    if (doc.getElementById('ppe-clausula-placeholder-style')) return;
    const style = doc.createElement('style');
    style.id = 'ppe-clausula-placeholder-style';
    style.textContent = `
      [data-clausula-campo="conteudo"]:empty::before,
      [data-clausula-campo="conteudo"] > p:only-child:empty::before {
        content: 'Clique para escrever o conteúdo da cláusula...';
        color: #9ca3af;
        font-style: italic;
        pointer-events: none;
      }
      /* Área clicável só para o corpo VAZIO. Como regra de folha de estilo (e não estilo
         inline aplicado depois da paginação), já está valendo quando a paginação mede as
         alturas — então não empurra conteúdo para debaixo do rodapé. */
      [data-clausula-campo="conteudo"]:empty,
      [data-clausula-campo="conteudo"] > p:only-child:empty {
        display: block;
        min-height: 3em;
      }
    `;
    (doc.head || doc.documentElement).appendChild(style);
  }

  function ativarEdicaoClausulas(doc) {
    injetarEstiloPlaceholderClausula(doc);
    const paginasGeradas = doc.querySelectorAll('.proposal-page[data-generated="1"] [data-clausula-campo]');
    paginasGeradas.forEach((el) => {
      el.contentEditable = 'true';
      el.style.outline = '2px dashed #f59e0b';
      el.style.background = '#fffde7';
      el.style.borderRadius = '3px';
      el.style.cursor = 'text';
      el.oninput = () => {
        const secao = el.closest('[data-clausula-key]');
        if (!secao) return;
        const key = secao.getAttribute('data-clausula-key');
        const campo = el.getAttribute('data-clausula-campo');
        // Uma cláusula grande pode ser dividida em vários fragmentos (todos com o mesmo
        // data-clausula-key) pela paginação. Se sincronizássemos só o innerHTML do
        // fragmento editado, sobrescreveríamos a cláusula inteira na fonte, perdendo os
        // parágrafos que estão nos outros fragmentos. Por isso o conteúdo é remontado a
        // partir de TODOS os fragmentos visíveis dessa key, na ordem do documento.
        const valor = campo === 'titulo'
          ? el.textContent
          : Array.from(
              doc.querySelectorAll('.proposal-page[data-generated="1"] [data-clausula-campo="conteudo"]')
            ).filter((f) => {
              const s = f.closest('[data-clausula-key]');
              return s && s.getAttribute('data-clausula-key') === key;
            }).map((f) => f.innerHTML).join('');
        sincronizarCampoParaSource(doc, key, campo, valor);
        setMudancasPendentes(true);
        const pagina = el.closest('.proposal-page');
        if (pagina) pagina.style.overflow = 'visible';
        edicaoEmAndamentoRef.current = { tipo: 'clausula', key, campo, cursorOffset: getCursorOffset(el) };
        clearTimeout(repaginacaoTimerRef.current);
        repaginacaoTimerRef.current = setTimeout(() => repaginarERestaurar(doc), 500);
      };
    });
    // :not([data-clausula-slot]) — os blocos de texto da 5.23 (abertura e condição de
    // pagamento) têm o TEXTO editável como qualquer cláusula, mas não ganham a barra de
    // mover/remover/adicionar: eles moram entre a tabela de preços e as tabelas fiscais,
    // e reordená-los ali quebraria a ordem "tabela completa → condição de pagamento" (I4).
    doc.querySelectorAll('.proposal-page[data-generated="1"] [data-clausula-key]:not([data-clausula-slot])').forEach((secao) => {
      injetarControlesClausula(doc, secao);
    });
    ativarEdicaoFotos(doc);
    ativarEdicaoVariaveisManuais(doc);
    ativarEdicaoDescricoesTabela(doc);
    // Negrito, itálico, sublinhado e lista no corpo das cláusulas (27/11/2026). Só no corpo: o título é gravado como texto puro.
    instalarBarraDeFormatacao(doc, '.proposal-page[data-generated="1"] [data-clausula-campo="conteudo"]');
  }

  // Variáveis técnicas do tipo "Manual na Proposta": o template as renderiza na seção 4
  // como <span data-variavel-manual data-variavel-item> (vazio = espaço sublinhado).
  // A edição espelha o padrão das cláusulas: digita na página gerada, o valor é sincronizado
  // para o #proposalSource (fonte que sobrevive às repaginações) e persiste no "Salvar".
  function ativarEdicaoVariaveisManuais(doc) {
    doc.querySelectorAll('.proposal-page[data-generated="1"] [data-variavel-manual]').forEach((el) => {
      el.contentEditable = 'true';
      el.style.outline = '2px dashed #f59e0b';
      el.style.background = '#fffde7';
      el.style.borderRadius = '3px';
      el.style.cursor = 'text';
      // Enter = quebra de linha DENTRO do valor (o campo aceita várias linhas). Inserimos
      // '\n' como TEXTO (o CSS white-space: pre-wrap o exibe como linha nova) em vez de
      // deixar o contentEditable criar <div>/<br> — assim o valor continua texto puro e
      // persiste/re-renderiza sem HTML.
      el.onkeydown = (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        try {
          doc.execCommand('insertText', false, '\n');
        } catch (_) {
          const sel = doc.defaultView.getSelection();
          if (sel && sel.rangeCount > 0) {
            const range = sel.getRangeAt(0);
            range.deleteContents();
            const no = doc.createTextNode('\n');
            range.insertNode(no);
            range.setStartAfter(no);
            range.collapse(true);
            sel.removeAllRanges();
            sel.addRange(range);
          }
          el.oninput && el.oninput();
        }
      };
      el.oninput = () => {
        const chave = el.getAttribute('data-variavel-manual');
        const item = el.getAttribute('data-variavel-item');
        const fonte = doc.querySelector(
          `#proposalSource [data-variavel-manual="${chave}"][data-variavel-item="${item}"]`
        );
        // innerText (e não textContent): converte <br>/<div> que o navegador porventura
        // crie (ex.: texto colado) em '\n', mantendo o valor como texto puro multi-linha.
        if (fonte) fonte.textContent = el.innerText;
        setMudancasPendentes(true);

        // MESMA sequência da edição de cláusula. Sem isto, digitar um texto longo aqui
        // aumentava o bloco e NADA repaginava: a seção 4 transbordava a caixa da página e
        // as últimas linhas iam para debaixo do rodapé (relatado em 30/07/2026 — o
        // "Espaçador" desapareceu sob o rodapé da pág. 5 depois de preencher a nota
        // técnica). O PDF saía certo porque o servidor repagina do zero; era só o preview.
        const pagina = el.closest('.proposal-page');
        if (pagina) pagina.style.overflow = 'visible';
        edicaoEmAndamentoRef.current = {
          tipo: 'manual',
          chave: el.getAttribute('data-variavel-manual'),
          item: el.getAttribute('data-variavel-item'),
          cursorOffset: getCursorOffset(el),
        };
        clearTimeout(repaginacaoTimerRef.current);
        repaginacaoTimerRef.current = setTimeout(() => repaginarERestaurar(doc), 500);
      };
    });
  }

  // Coluna DESCRIÇÃO da tabela de preços: texto livre por item, independente do nome que
  // aparece na seção 4. Mesmo padrão das variáveis manuais — edita na página visível e
  // sincroniza para o #proposalSource, que é o que sobrevive às repaginações.
  function ativarEdicaoDescricoesTabela(doc) {
    doc.querySelectorAll('.proposal-page[data-generated="1"] [data-item-descricao]').forEach((el) => {
      if (!el.getAttribute('data-item-descricao')) return; // item sem id: nada a persistir
      el.contentEditable = 'true';
      el.style.outline = '1px dashed #94a3b8';
      el.style.borderRadius = '3px';
      el.style.cursor = 'text';
      el.title = 'Clique para editar a descrição deste item';
      // Enter aqui encerra a edição em vez de criar parágrafo: é uma célula de tabela, e
      // quebra de linha dentro dela desalinharia as colunas.
      el.onkeydown = (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        el.blur();
      };
      el.oninput = () => {
        const itemId = el.getAttribute('data-item-descricao');
        const fonte = doc.querySelector(`#proposalSource [data-item-descricao="${itemId}"]`);
        if (fonte) fonte.textContent = el.innerText;
        setMudancasPendentes(true);
      };
    });
  }

  function lerDescricoesTabelaDoSource(doc) {
    return Array.from(doc.querySelectorAll('#proposalSource [data-item-descricao]'))
      .map((el) => ({
        item_id: Number(el.getAttribute('data-item-descricao')),
        texto: (el.textContent || '').trim(),
      }))
      .filter((d) => Number.isFinite(d.item_id));
  }

  function lerVariaveisManuaisDoSource(doc) {
    return Array.from(doc.querySelectorAll('#proposalSource [data-variavel-manual]')).map((el) => ({
      item_id: Number(el.getAttribute('data-variavel-item')),
      chave: el.getAttribute('data-variavel-manual'),
      valor: (el.textContent || '').trim(),
    })).filter((v) => v.chave && Number.isFinite(v.item_id));
  }

  // Guias de centralização (estilo Word): enquanto se arrasta uma foto, quando o centro
  // dela chega perto do centro da página a foto "gruda" ali e uma linha marca o eixo.
  // Os limites são os da folha A4 em mm — a mesma unidade em que a posição é gravada,
  // então o alinhamento vale igual no preview e no PDF, independente do zoom.
  // As linhas são overlays transitórios (criados no arrasto, removidos ao soltar), então
  // não entram na medição da paginação nem no PDF, que é regerado no servidor.
  const SNAP_TOLERANCIA_MM = 2.5;
  const A4_LARGURA_MM = 210;
  const A4_ALTURA_MM = 297;

  function limparGuias(doc) {
    doc.querySelectorAll('.ppe-guia-centro').forEach((g) => g.remove());
  }

  // Guia numa posição qualquer da folha, em mm — o centro da página é só um caso
  // particular (mm = 105). Serve para mostrar a borda da foto VIZINHA em que o encaixe
  // aconteceu — sem a linha, o resize "travando" sozinho parece defeito.
  // Usa a mesma classe .ppe-guia-centro para ser removida por limparGuias.
  function desenharGuiaEm(doc, pagina, orientacao, mm) {
    const marca = `ppe-guia-em-${orientacao}-${Math.round(mm * 10)}`;
    if (pagina.querySelector(`.${marca}`)) return;
    const g = doc.createElement('div');
    g.className = `ppe-guia-centro ${marca}`;
    g.style.cssText = orientacao === 'v'
      ? `position:absolute;top:0;bottom:0;left:${mm}mm;width:0;border-left:1px dashed #e11d48;z-index:7;pointer-events:none;`
      : `position:absolute;left:0;right:0;top:${mm}mm;height:0;border-top:1px dashed #e11d48;z-index:7;pointer-events:none;`;
    pagina.appendChild(g);
  }

  // Geometria (em mm) das OUTRAS fotos da mesma página — as candidatas de encaixe.
  // Lida do DOM, e não de __FOTOS_PROPOSTA, porque a lista em memória guarda só a largura:
  // a altura decorre da proporção da imagem e só o DOM sabe a altura realmente renderizada.
  function vizinhasDaPagina(pagina, elAtual, k) {
    const rp = pagina.getBoundingClientRect();
    return Array.from(pagina.querySelectorAll('.proposta-foto'))
      .filter((o) => o !== elAtual)
      .map((o) => {
        const r = o.getBoundingClientRect();
        return {
          esquerda: (r.left - rp.left) / k,
          direita: (r.right - rp.left) / k,
          topo: (r.top - rp.top) / k,
          base: (r.bottom - rp.top) / k,
          largura: r.width / k,
          altura: r.height / k,
        };
      });
  }

  // Fotos avulsas: o template as renderiza como overlays .proposta-foto (posição em mm
  // sobre a página) e as recria a CADA repaginação — por isso o wiring roda junto de
  // ativarEdicaoClausulas (load + MutationObserver) e usa a flag ppeWired para não
  // duplicar listeners num overlay já tratado.
  // Pinta a seleção. Roda sobre TODAS as fotos (e não só a clicada) porque selecionar uma
  // implica desmarcar as outras — e depois de uma repaginação os elementos são novos.
  function aplicarSelecaoFotos(doc) {
    const sel = fotosSelecionadasRef.current;
    const varias = sel.size > 1;
    doc.querySelectorAll('.proposta-foto').forEach((el) => {
      const marcada = sel.has(String(el.getAttribute('data-foto-id')));
      el.style.outline = marcada ? '2px dashed #f59e0b' : 'none';
      // Alças só quando há UMA selecionada: redimensionar várias de uma vez não está
      // definido (cada foto tem a sua proporção), e alças em todas confundiriam o arrasto
      // em grupo, que é o que a seleção múltipla serve para fazer.
      el.querySelectorAll('.ppe-alca').forEach((h) => {
        h.style.display = (marcada && !varias) ? '' : 'none';
      });
    });
  }

  // Geometria atual de uma foto, no formato em que ela é persistida. É o que a pilha de
  // desfazer guarda ANTES de cada mexida.
  function geometriaDaFoto(doc, el) {
    const pg = el.closest('.proposal-page');
    if (!pg) return null;
    const paginas = Array.from(doc.querySelectorAll('.proposal-page')).filter((p) => p.style.display !== 'none');
    const rp = pg.getBoundingClientRect();
    const k = rp.width / 210;
    const r = el.getBoundingClientRect();
    return {
      id: String(el.getAttribute('data-foto-id')),
      pagina: paginas.indexOf(pg) + 1,
      x: (r.left - rp.left) / k,
      y: (r.top - rp.top) / k,
      largura: r.width / k,
    };
  }

  // Página que o usuário está OLHANDO: a que tem o centro mais perto do centro da janela.
  // É o destino do colar. Antes o colar mirava a página da foto de ORIGEM, então rolar até
  // outra página e colar jogava a cópia lá atrás, fora da vista — parecia que não colou.
  function paginaEmVista(doc) {
    const paginas = Array.from(doc.querySelectorAll('.proposal-page')).filter((p) => p.style.display !== 'none');
    if (paginas.length === 0) return { indice: 1, el: null };
    const meioJanela = (doc.defaultView.innerHeight || 0) / 2;
    let melhor = 0;
    let menorDist = Infinity;
    paginas.forEach((p, i) => {
      const r = p.getBoundingClientRect();
      const dist = Math.abs((r.top + r.height / 2) - meioJanela);
      if (dist < menorDist) { menorDist = dist; melhor = i; }
    });
    return { indice: melhor + 1, el: paginas[melhor] };
  }

  function registrarDesfazerFoto(acao) {
    if (!acao) return;
    desfazerFotosRef.current.push(acao);
    // Teto na pilha: uma sessão longa de ajustes não pode crescer sem limite.
    if (desfazerFotosRef.current.length > 40) desfazerFotosRef.current.shift();
  }

  // Aplica uma geometria salva: DOM, lista em memória (senão a repaginação desfazia o
  // desfazer) e banco.
  async function aplicarGeometriaFoto(doc, g) {
    const win = doc.defaultView;
    const el = doc.querySelector(`.proposta-foto[data-foto-id="${g.id}"]`);
    const paginas = Array.from(doc.querySelectorAll('.proposal-page')).filter((p) => p.style.display !== 'none');
    const pgAlvo = paginas[Math.min(g.pagina, paginas.length) - 1];
    if (el && pgAlvo) {
      if (el.parentElement !== pgAlvo) pgAlvo.appendChild(el);
      el.style.left = `${g.x}mm`;
      el.style.top = `${g.y}mm`;
      el.style.width = `${g.largura}mm`;
    }
    if (win && Array.isArray(win.__FOTOS_PROPOSTA)) {
      const f = win.__FOTOS_PROPOSTA.find((x) => String(x.id) === String(g.id));
      if (f) { f.pagina = g.pagina; f.x = g.x; f.y = g.y; f.largura = g.largura; }
    }
    await api.put(`/propostas/${id}/fotos/${g.id}`, { pagina: g.pagina, pos_x: g.x, pos_y: g.y, largura: g.largura });
  }

  async function desfazerUltimaAcaoFoto(doc) {
    const acao = desfazerFotosRef.current.pop();
    if (!acao) {
      toast.error('Nada para desfazer nas fotos.');
      return;
    }
    const win = doc.defaultView;
    try {
      if (acao.tipo === 'geometria') {
        for (const g of acao.fotos) await aplicarGeometriaFoto(doc, g);
        toast.success(acao.fotos.length > 1 ? 'Movimento desfeito.' : 'Alteração desfeita.');
        return;
      }
      if (acao.tipo === 'colar') {
        // Desfazer um "colar" é apagar as cópias que ele criou.
        for (const fid of acao.ids) {
          await api.delete(`/propostas/${id}/fotos/${fid}`);
          if (win && Array.isArray(win.__FOTOS_PROPOSTA)) {
            const idx = win.__FOTOS_PROPOSTA.findIndex((x) => String(x.id) === String(fid));
            if (idx >= 0) win.__FOTOS_PROPOSTA.splice(idx, 1);
          }
          const no = doc.querySelector(`.proposta-foto[data-foto-id="${fid}"]`);
          if (no) no.remove();
          fotosSelecionadasRef.current.delete(String(fid));
        }
        aplicarSelecaoFotos(doc);
        toast.success('Colagem desfeita.');
        return;
      }
      if (acao.tipo === 'excluir') {
        // Restaura pelo MESMO id (o delete é lógico), então nada de foto duplicada.
        for (const g of acao.fotos) {
          const { data } = await api.post(`/propostas/${id}/fotos/${g.id}/restaurar`, {
            pagina: g.pagina, pos_x: g.x, pos_y: g.y, largura: g.largura,
          });
          if (win && Array.isArray(win.__FOTOS_PROPOSTA)) {
            win.__FOTOS_PROPOSTA.push({
              id: data.id, pagina: data.pagina, x: data.pos_x, y: data.pos_y, largura: data.largura,
              // Etapa 82 (RN-82.04): o `url` ASSINADO devolvido pela API, nunca montado pelo nome (daria 404).
              src: resolveFotoPropostaUrl(data.url),
            });
          }
        }
        if (win && typeof win.aplicarFotosProposta === 'function') {
          win.aplicarFotosProposta();
          ativarEdicaoFotos(doc);
          fotosSelecionadasRef.current = new Set(acao.fotos.map((g) => String(g.id)));
          aplicarSelecaoFotos(doc);
        } else {
          carregarPreview();
        }
        toast.success(acao.fotos.length > 1 ? 'Exclusão desfeita.' : 'Foto restaurada.');
      }
    } catch (_) {
      toast.error('Não foi possível desfazer.');
    }
  }

  // Cola as fotos copiadas: cria novas linhas apontando para o MESMO arquivo (rota
  // /duplicar), sem reenviar imagem nenhuma. As cópias nascem na página da foto de
  // referência, deslocadas alguns milímetros para não ficarem exatamente por cima.
  async function colarFotos(doc) {
    const copiadas = fotosCopiadasRef.current || [];
    if (copiadas.length === 0) {
      toast.error('Nada copiado. Selecione uma foto e use Ctrl+C.');
      return;
    }
    const win = doc.defaultView;
    const paginaDestino = paginaEmVista(doc).indice;
    const novas = [];
    for (const origemId of copiadas) {
      try {
        const origem = (win && Array.isArray(win.__FOTOS_PROPOSTA))
          ? win.__FOTOS_PROPOSTA.find((x) => String(x.id) === String(origemId))
          : null;
        const corpo = { pagina: paginaDestino > 0 ? paginaDestino : 1 };
        if (origem) {
          corpo.pos_x = (origem.x != null ? origem.x : 20) + 5;
          corpo.pos_y = (origem.y != null ? origem.y : 60) + 5;
          corpo.largura = origem.largura;
        }
        const { data } = await api.post(`/propostas/${id}/fotos/${origemId}/duplicar`, corpo);
        novas.push(data);
      } catch (_) { /* segue para as demais; o total colado é informado no fim */ }
    }
    if (novas.length === 0) {
      toast.error('Erro ao colar a(s) foto(s).');
      return;
    }
    if (win && Array.isArray(win.__FOTOS_PROPOSTA) && typeof win.aplicarFotosProposta === 'function') {
      novas.forEach((f) => {
        win.__FOTOS_PROPOSTA.push({
          id: f.id,
          pagina: f.pagina,
          x: f.pos_x,
          y: f.pos_y,
          largura: f.largura,
          // Etapa 82 (RN-82.04): o `url` ASSINADO devolvido pela API, nunca montado pelo nome (daria 404).
          src: resolveFotoPropostaUrl(f.url),
        });
      });
      win.aplicarFotosProposta();
      ativarEdicaoFotos(doc);
      // A seleção passa para as cópias: é nelas que se vai mexer em seguida.
      fotosSelecionadasRef.current = new Set(novas.map((f) => String(f.id)));
      aplicarSelecaoFotos(doc);
    } else {
      carregarPreview();
    }
    registrarDesfazerFoto({ tipo: 'colar', ids: novas.map((f) => String(f.id)) });
    toast.success(novas.length > 1 ? `${novas.length} fotos coladas.` : 'Foto colada.');
  }

  function selecionarFoto(doc, fotoId, comShift) {
    const sel = fotosSelecionadasRef.current;
    const chave = String(fotoId);
    if (comShift) {
      if (sel.has(chave)) sel.delete(chave);
      else sel.add(chave);
    } else if (!sel.has(chave)) {
      // Clique simples numa foto que JÁ faz parte da seleção MANTÉM o grupo — é o que
      // permite arrastar o conjunto. Só clicar numa foto de FORA é que reinicia a seleção.
      // (A condição tinha um `|| sel.size > 1` que limpava o grupo justamente no mousedown
      // que iniciaria o arrasto, tornando impossível mover duas juntas.)
      sel.clear();
      sel.add(chave);
    }
    aplicarSelecaoFotos(doc);
  }

  function ativarEdicaoFotos(doc) {
    // Clique fora de qualquer foto desfaz a seleção. Fica no documento e é registrado uma
    // única vez (a flag evita empilhar um listener a cada repaginação, que roda com
    // frequência). Sem isto a moldura ficaria acesa mesmo depois de clicar no texto.
    if (!doc.body.dataset.ppeCliqueForaFotos) {
      doc.body.dataset.ppeCliqueForaFotos = '1';
      doc.addEventListener('mousedown', (ev) => {
        if (ev.target && ev.target.closest && ev.target.closest('.proposta-foto')) return;
        if (fotosSelecionadasRef.current.size === 0) return;
        fotosSelecionadasRef.current.clear();
        aplicarSelecaoFotos(doc);
      });
      // Ctrl+Z das fotos fica no DOCUMENTO, e não no elemento: depois de apagar uma foto o
      // elemento nem existe mais, então um listener nela nunca dispararia justamente na
      // ação que mais se quer desfazer.
      // Dentro de texto editável o atalho NÃO é interceptado: ali vale o desfazer nativo do
      // navegador, que sabe reverter digitação caractere a caractere.
      doc.addEventListener('keydown', (ev) => {
        if (!(ev.ctrlKey || ev.metaKey)) return;
        // Em texto editável mandam os atalhos nativos do navegador.
        if (ev.target && ev.target.closest && ev.target.closest('[contenteditable="true"]')) return;
        const tecla = String(ev.key || '').toLowerCase();
        if (tecla === 'z') {
          ev.preventDefault();
          desfazerUltimaAcaoFoto(doc);
          return;
        }
        // Copiar/colar TAMBÉM ficam no documento, e não na foto: ao rolar para outra página
        // e clicar nela, a foto perde o foco e um listener no elemento nunca dispararia —
        // era exatamente o caso de "colar em outra página não funciona".
        if (tecla === 'c') {
          const sel = Array.from(fotosSelecionadasRef.current);
          if (sel.length === 0) return; // sem seleção não há o que copiar; deixa o navegador agir
          ev.preventDefault();
          fotosCopiadasRef.current = sel;
          toast.success(sel.length > 1 ? `${sel.length} fotos copiadas. Ctrl+V para colar.` : 'Foto copiada. Ctrl+V para colar.');
          return;
        }
        if (tecla === 'v') {
          if ((fotosCopiadasRef.current || []).length === 0) return;
          ev.preventDefault();
          colarFotos(doc);
        }
      });
    }
    doc.querySelectorAll('.proposta-foto').forEach((el) => {
      if (el.dataset.ppeWired === '1') return;
      el.dataset.ppeWired = '1';
      const fotoId = el.getAttribute('data-foto-id');
      el.style.cursor = 'move';

      // tabIndex: sem foco o elemento não recebe keydown — é o que habilita apagar com Del.
      el.tabIndex = 0;

      // Oito alças, como no Word. Todas redimensionam PROPORCIONALMENTE: a foto é um
      // <img> com height:auto, então a altura decorre da largura — e só a largura é
      // persistida (coluna `largura`). Esticar um lado sozinho distorceria a imagem e
      // exigiria gravar a altura também. O que muda por alça é a ÂNCORA: o canto/lado
      // oposto ao que se arrasta fica parado, como se espera de um resize.
      const ALCAS = [
        ['nw', 'top:-5px;left:-5px;cursor:nwse-resize;'],
        ['n', 'top:-5px;left:50%;margin-left:-5px;cursor:ns-resize;'],
        ['ne', 'top:-5px;right:-5px;cursor:nesw-resize;'],
        ['e', 'top:50%;right:-5px;margin-top:-5px;cursor:ew-resize;'],
        ['se', 'bottom:-5px;right:-5px;cursor:nwse-resize;'],
        ['s', 'bottom:-5px;left:50%;margin-left:-5px;cursor:ns-resize;'],
        ['sw', 'bottom:-5px;left:-5px;cursor:nesw-resize;'],
        ['w', 'top:50%;left:-5px;margin-top:-5px;cursor:ew-resize;'],
      ];
      const alcas = ALCAS.map(([dir, pos]) => {
        const h = doc.createElement('div');
        h.className = 'ppe-alca';
        h.title = 'Redimensionar';
        h.style.cssText = `position:absolute;z-index:6;width:10px;height:10px;background:#fff;border:1px solid #b45309;border-radius:2px;${pos}`;
        h.onmousedown = (e) => iniciarResize(e, dir);
        el.appendChild(h);
        return h;
      });

      // Moldura só nas fotos SELECIONADAS, como no Word. Antes toda foto exibia borda
      // tracejada e as 8 alças o tempo todo, e o preview parecia um rascunho — atrapalhava
      // justamente na hora de conferir como a proposta vai sair.
      // Agora quem manda é a seleção (aplicarSelecaoFotos), não o foco: com Shift dá para
      // ter várias marcadas ao mesmo tempo, e foco só existe em um elemento por vez.
      el.style.outline = 'none';
      alcas.forEach((h) => { h.style.display = 'none'; });

      const pxPorMm = () => {
        const pg = el.closest('.proposal-page');
        return pg ? pg.getBoundingClientRect().width / 210 : 96 / 25.4;
      };

      const persistir = () => {
        const pg = el.closest('.proposal-page');
        if (!pg) return;
        const paginas = Array.from(doc.querySelectorAll('.proposal-page')).filter((p) => p.style.display !== 'none');
        const k = pg.getBoundingClientRect().width / 210;
        const r = el.getBoundingClientRect();
        const rp = pg.getBoundingClientRect();
        const novo = {
          pagina: paginas.indexOf(pg) + 1,
          pos_x: (r.left - rp.left) / k,
          pos_y: (r.top - rp.top) / k,
          largura: r.width / k,
        };
        // Sincroniza a lista em memória do template: a repaginação REAPLICA as fotos a
        // partir dela — sem isto, qualquer repaginação devolvia a foto à posição antiga.
        const win = doc.defaultView;
        if (win && Array.isArray(win.__FOTOS_PROPOSTA)) {
          const f = win.__FOTOS_PROPOSTA.find((x) => String(x.id) === String(fotoId));
          if (f) { f.pagina = novo.pagina; f.x = novo.pos_x; f.y = novo.pos_y; f.largura = novo.largura; }
        }
        api.put(`/propostas/${id}/fotos/${fotoId}`, novo)
          .catch(() => toast.error('Erro ao salvar a posição da foto.'));
      };
      // O arrasto em grupo move fotos que não são "esta"; cada uma precisa salvar a sua
      // própria posição (o PUT é por foto), então o persistir fica acessível de fora.
      el.ppePersistir = persistir;

      el.onmousedown = (e) => {
        if (alcas.includes(e.target)) return;
        e.preventDefault();
        el.focus(); // habilita Del, Ctrl+C e Ctrl+V (o listener de teclado é do elemento)
        selecionarFoto(doc, fotoId, e.shiftKey);
        // Shift é para montar a seleção, não para arrastar: sair arrastando junto faria o
        // clique de marcar mover as fotos sem querer.
        if (e.shiftKey) return;
        // Offset do clique dentro da foto: a foto segue o cursor mantendo o ponto pego.
        const rectInicial = el.getBoundingClientRect();
        const offX = e.clientX - rectInicial.left;
        const offY = e.clientY - rectInicial.top;
        // Arrasto em GRUPO: as demais selecionadas acompanham pelo mesmo deslocamento, o
        // que preserva o alinhamento entre elas. A posição inicial de cada uma é lida aqui,
        // uma vez, e não a cada movimento.
        const paginaInicial = el.closest('.proposal-page');
        const kInicial = paginaInicial ? paginaInicial.getBoundingClientRect().width / 210 : 1;
        const rpInicial = paginaInicial ? paginaInicial.getBoundingClientRect() : { left: 0, top: 0 };
        const leftInicialMm = (rectInicial.left - rpInicial.left) / kInicial;
        const topInicialMm = (rectInicial.top - rpInicial.top) / kInicial;
        // Estado ANTES do arrasto (esta foto + o grupo): é o que o Ctrl+Z restaura.
        registrarDesfazerFoto({
          tipo: 'geometria',
          fotos: [geometriaDaFoto(doc, el)].concat(
            Array.from(doc.querySelectorAll('.proposta-foto'))
              .filter((o) => o !== el && fotosSelecionadasRef.current.has(String(o.getAttribute('data-foto-id'))))
              .map((o) => geometriaDaFoto(doc, o))
          ).filter(Boolean),
        });
        const grupo = fotosSelecionadasRef.current.size > 1
          ? Array.from(doc.querySelectorAll('.proposta-foto'))
              .filter((o) => o !== el && fotosSelecionadasRef.current.has(String(o.getAttribute('data-foto-id'))))
              .map((o) => {
                const pg2 = o.closest('.proposal-page');
                const rp2 = pg2.getBoundingClientRect();
                const k2 = rp2.width / 210;
                const r2 = o.getBoundingClientRect();
                return { el: o, left0: (r2.left - rp2.left) / k2, top0: (r2.top - rp2.top) / k2 };
              })
          : [];
        const aoMover = (ev) => {
          // Reparenta DURANTE o arrasto para a página sob o cursor. Sem isso a foto
          // "sumia" ao cruzar a borda: .proposal-page tem overflow:hidden, então o
          // trecho fora da página-mãe era cortado até o mouseup.
          const paginas = Array.from(doc.querySelectorAll('.proposal-page')).filter((p) => p.style.display !== 'none');
          let alvo = paginas.find((p) => {
            const rr = p.getBoundingClientRect();
            return ev.clientY >= rr.top && ev.clientY <= rr.bottom;
          });
          if (!alvo) alvo = el.closest('.proposal-page');
          if (!alvo) return;
          if (alvo !== el.parentElement) alvo.appendChild(el);
          const rp = alvo.getBoundingClientRect();
          const k = rp.width / 210;
          const r = el.getBoundingClientRect();
          const larguraMm = r.width / k;
          const alturaMm = r.height / k;
          let leftMm = (ev.clientX - offX - rp.left) / k;
          let topMm = (ev.clientY - offY - rp.top) / k;

          // Imã de posicionamento: centro da página MAIS as fotos vizinhas. Ao contrário do
          // resize (onde largura e altura são acopladas pela proporção, e por isso todos os
          // candidatos disputam uma única largura-alvo), aqui os eixos são independentes —
          // a foto pode grudar na horizontal de uma vizinha e na vertical de outra.
          // Alt desliga o encaixe (igual ao Word), para posicionar livremente perto de uma
          // linha de alinhamento.
          limparGuias(doc);
          if (!ev.altKey) {
            // Num arrasto em grupo as outras selecionadas viajam junto: se entrassem como
            // candidatas, a foto imantaria nela mesma e o grupo grudaria sozinho.
            const vizinhas = vizinhasDaPagina(alvo, el, k)
              .filter((v) => !grupo.some((g) => {
                const rp2 = g.el.closest('.proposal-page').getBoundingClientRect();
                const k2 = rp2.width / 210;
                const r2 = g.el.getBoundingClientRect();
                return Math.abs((r2.left - rp2.left) / k2 - v.esquerda) < 0.01
                  && Math.abs((r2.top - rp2.top) / k2 - v.topo) < 0.01;
              }));

            // --- eixo horizontal: candidatos como valor de LEFT ---
            const candX = [{ left: A4_LARGURA_MM / 2 - larguraMm / 2, mm: A4_LARGURA_MM / 2 }];
            vizinhas.forEach((v) => {
              const centroV = (v.esquerda + v.direita) / 2;
              // borda esquerda desta foto alinhada às bordas da vizinha
              candX.push({ left: v.esquerda, mm: v.esquerda });
              candX.push({ left: v.direita, mm: v.direita });
              // borda direita desta foto alinhada às bordas da vizinha
              candX.push({ left: v.esquerda - larguraMm, mm: v.esquerda });
              candX.push({ left: v.direita - larguraMm, mm: v.direita });
              // centros na mesma vertical
              candX.push({ left: centroV - larguraMm / 2, mm: centroV });
            });
            let melhorX = null;
            candX.forEach((c) => {
              const d = Math.abs(c.left - leftMm);
              if (d <= SNAP_TOLERANCIA_MM && (!melhorX || d < melhorX.d)) melhorX = { ...c, d };
            });
            if (melhorX) {
              leftMm = melhorX.left;
              desenharGuiaEm(doc, alvo, 'v', melhorX.mm);
            }

            // --- eixo vertical: candidatos como valor de TOP ---
            const candY = [{ top: A4_ALTURA_MM / 2 - alturaMm / 2, mm: A4_ALTURA_MM / 2 }];
            vizinhas.forEach((v) => {
              const centroV = (v.topo + v.base) / 2;
              candY.push({ top: v.topo, mm: v.topo });
              candY.push({ top: v.base, mm: v.base });
              candY.push({ top: v.topo - alturaMm, mm: v.topo });
              candY.push({ top: v.base - alturaMm, mm: v.base });
              candY.push({ top: centroV - alturaMm / 2, mm: centroV });
            });
            let melhorY = null;
            candY.forEach((c) => {
              const d = Math.abs(c.top - topMm);
              if (d <= SNAP_TOLERANCIA_MM && (!melhorY || d < melhorY.d)) melhorY = { ...c, d };
            });
            if (melhorY) {
              topMm = melhorY.top;
              desenharGuiaEm(doc, alvo, 'h', melhorY.mm);
            }
          }
          el.style.left = `${leftMm}mm`;
          el.style.top = `${topMm}mm`;
          if (grupo.length) {
            const dLeft = leftMm - leftInicialMm;
            const dTop = topMm - topInicialMm;
            grupo.forEach((g) => {
              g.el.style.left = `${g.left0 + dLeft}mm`;
              g.el.style.top = `${g.top0 + dTop}mm`;
            });
          }
        };
        const aoSoltar = () => {
          doc.removeEventListener('mousemove', aoMover);
          doc.removeEventListener('mouseup', aoSoltar);
          limparGuias(doc);
          persistir();
          // Cada foto do grupo persiste a SUA posição: o PUT é por foto.
          grupo.forEach((g) => { if (g.el.ppePersistir) g.el.ppePersistir(); });
        };
        doc.addEventListener('mousemove', aoMover);
        doc.addEventListener('mouseup', aoSoltar);
      };

      function iniciarResize(e, dir) {
        e.preventDefault();
        e.stopPropagation();
        el.focus();
        registrarDesfazerFoto({ tipo: 'geometria', fotos: [geometriaDaFoto(doc, el)].filter(Boolean) });
        const k = pxPorMm();
        const r0 = el.getBoundingClientRect();
        const pg = el.closest('.proposal-page');
        const rp0 = pg.getBoundingClientRect();
        const startX = e.clientX;
        const startY = e.clientY;
        const left0 = (r0.left - rp0.left) / k;
        const top0 = (r0.top - rp0.top) / k;
        const w0 = r0.width / k;
        const h0 = r0.height / k;
        const proporcao = w0 > 0 ? h0 / w0 : 1;
        // Lados que ficam PARADOS enquanto se arrasta esta alça.
        const ancoraDireita = dir.includes('w');
        const ancoraInferior = dir.includes('n');

        const aoMover = (ev) => {
          const dx = (ev.clientX - startX) / k;
          const dy = (ev.clientY - startY) / k;
          // Alças de topo/base não têm componente horizontal: a largura vem do arrasto
          // vertical convertido pela proporção, senão elas não redimensionariam nada.
          let novaLargura;
          if (dir === 'n') novaLargura = w0 - dy / proporcao;
          else if (dir === 's') novaLargura = w0 + dy / proporcao;
          else novaLargura = w0 + (ancoraDireita ? -dx : dx);
          novaLargura = Math.max(10, novaLargura);

          // Ímã de redimensionamento: trava quando a borda que está se movendo alcança a
          // borda de uma foto vizinha, ou quando a foto fica do MESMO tamanho que ela.
          // Como só a largura é livre (a altura decorre da proporção), todo encaixe é
          // convertido para uma largura-alvo: assim um encaixe vertical e um horizontal
          // competem na mesma unidade e vence o mais próximo. Alt desliga, igual ao arrasto.
          limparGuias(doc);
          if (!ev.altKey) {
            const vizinhas = vizinhasDaPagina(pg, el, k);
            const candidatos = [];
            // Bordas que ficam PARADAS neste arrasto (as âncoras).
            const direitaFixa = left0 + w0;
            const baseFixa = top0 + h0;
            vizinhas.forEach((v) => {
              // Linhas verticais: alinhar a borda horizontal que se move.
              [v.esquerda, v.direita].forEach((x) => {
                const alvo = ancoraDireita ? (direitaFixa - x) : (x - left0);
                if (alvo > 10) candidatos.push({ largura: alvo, tipo: 'v', mm: x });
              });
              // Linhas horizontais: alinhar a borda vertical que se move (via proporção).
              [v.topo, v.base].forEach((y) => {
                const alturaAlvo = ancoraInferior ? (baseFixa - y) : (y - top0);
                const alvo = alturaAlvo / proporcao;
                if (alvo > 10) candidatos.push({ largura: alvo, tipo: 'h', mm: y });
              });
              // Mesmo tamanho da vizinha — o caso das duas fotos lado a lado.
              if (v.largura > 10) candidatos.push({ largura: v.largura, tipo: 'igual' });
              const porAltura = v.altura / proporcao;
              if (porAltura > 10) candidatos.push({ largura: porAltura, tipo: 'igual' });
            });
            let melhor = null;
            candidatos.forEach((c) => {
              const dist = Math.abs(c.largura - novaLargura);
              if (dist <= SNAP_TOLERANCIA_MM && (!melhor || dist < melhor.dist)) {
                melhor = { ...c, dist };
              }
            });
            if (melhor) {
              novaLargura = melhor.largura;
              if (melhor.tipo === 'v') desenharGuiaEm(doc, pg, 'v', melhor.mm);
              else if (melhor.tipo === 'h') desenharGuiaEm(doc, pg, 'h', melhor.mm);
              else {
                // "Mesmo tamanho" não tem uma linha própria: marca as bordas resultantes,
                // que é o feedback que faz sentido ver.
                const esq = ancoraDireita ? direitaFixa - novaLargura : left0;
                desenharGuiaEm(doc, pg, 'v', esq);
                desenharGuiaEm(doc, pg, 'v', esq + novaLargura);
              }
            }
          }

          const novaAltura = novaLargura * proporcao;
          el.style.width = `${novaLargura}mm`;
          if (ancoraDireita) el.style.left = `${left0 + w0 - novaLargura}mm`;
          if (ancoraInferior) el.style.top = `${top0 + h0 - novaAltura}mm`;
        };
        const aoSoltar = () => {
          doc.removeEventListener('mousemove', aoMover);
          doc.removeEventListener('mouseup', aoSoltar);
          limparGuias(doc);
          persistir();
        };
        doc.addEventListener('mousemove', aoMover);
        doc.addEventListener('mouseup', aoSoltar);
      }

      async function excluirFotos(ids) {
        const lista = (ids || []).map(String).filter(Boolean);
        if (lista.length === 0) return;
        const pergunta = lista.length > 1
          ? `Remover ${lista.length} fotos da proposta?`
          : 'Remover esta foto da proposta?';
        if (!window.confirm(pergunta)) return;
        const win = doc.defaultView;
        // Geometria de cada uma ANTES de apagar: o Ctrl+Z restaura no lugar exato.
        registrarDesfazerFoto({
          tipo: 'excluir',
          fotos: lista
            .map((alvoId) => doc.querySelector(`.proposta-foto[data-foto-id="${alvoId}"]`))
            .filter(Boolean)
            .map((no) => geometriaDaFoto(doc, no))
            .filter(Boolean),
        });
        let falhas = 0;
        for (const alvoId of lista) {
          try {
            await api.delete(`/propostas/${id}/fotos/${alvoId}`);
            // Tira também da lista em memória — senão a próxima repaginação recriava a foto.
            if (win && Array.isArray(win.__FOTOS_PROPOSTA)) {
              const idx = win.__FOTOS_PROPOSTA.findIndex((x) => String(x.id) === String(alvoId));
              if (idx >= 0) win.__FOTOS_PROPOSTA.splice(idx, 1);
            }
            const no = doc.querySelector(`.proposta-foto[data-foto-id="${alvoId}"]`);
            if (no) no.remove();
            fotosSelecionadasRef.current.delete(String(alvoId));
          } catch (_) {
            falhas += 1;
          }
        }
        aplicarSelecaoFotos(doc);
        if (falhas > 0) toast.error(falhas === lista.length ? 'Erro ao remover foto.' : `${falhas} foto(s) não puderam ser removidas.`);
        else toast.success(lista.length > 1 ? `${lista.length} fotos removidas.` : 'Foto removida.');
      }

      // Teclado da foto. O listener fica NO elemento (que só recebe teclado quando focado),
      // então Del dentro de uma cláusula não apaga foto e Ctrl+V ali não cola imagem.
      // Só o Del fica no elemento: apagar exige uma foto em foco, e assim Del dentro de uma
      // cláusula não apaga imagem. Copiar/colar/desfazer estão no documento (ver acima).
      el.onkeydown = (ev) => {
        if (ev.key !== 'Delete' && ev.key !== 'Backspace') return;
        ev.preventDefault();
        const sel = Array.from(fotosSelecionadasRef.current);
        excluirFotos(sel.length > 1 ? sel : [String(fotoId)]);
      };

      // Botão direito: menu com "Excluir foto", no lugar do antigo ✕ sempre visível.
      el.oncontextmenu = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        el.focus();
        doc.querySelectorAll('.ppe-menu-foto').forEach((m) => m.remove());
        const menu = doc.createElement('div');
        menu.className = 'ppe-menu-foto';
        menu.style.cssText = 'position:fixed;z-index:9999;background:#fff;border:1px solid #d1d5db;border-radius:6px;box-shadow:0 4px 12px rgba(0,0,0,0.15);padding:4px;font-family:sans-serif;font-size:13px;';
        menu.style.left = `${ev.clientX}px`;
        menu.style.top = `${ev.clientY}px`;
        const item = doc.createElement('button');
        item.type = 'button';
        item.textContent = '🗑  Excluir foto';
        item.style.cssText = 'display:block;width:100%;text-align:left;padding:6px 14px;border:none;background:none;cursor:pointer;color:#dc2626;white-space:nowrap;';
        item.onmouseenter = () => { item.style.background = '#fee2e2'; };
        item.onmouseleave = () => { item.style.background = 'none'; };
        item.onclick = () => {
          menu.remove();
          const sel = Array.from(fotosSelecionadasRef.current);
          excluirFotos(sel.length > 1 ? sel : [String(fotoId)]);
        };
        menu.appendChild(item);
        doc.body.appendChild(menu);
        const fechar = () => { menu.remove(); doc.removeEventListener('mousedown', fechar); };
        setTimeout(() => doc.addEventListener('mousedown', fechar), 0);
      };
    });
  }

  // Página mais visível no viewport do iframe agora — é nela que a foto nova entra
  // (adicionar sempre na capa obrigava o usuário a arrastar a foto pelo documento inteiro).
  function paginaVisivelAtual() {
    const doc = iframeRef.current?.contentDocument;
    const win = iframeRef.current?.contentWindow;
    if (!doc || !win) return 1;
    const paginas = Array.from(doc.querySelectorAll('.proposal-page')).filter((p) => p.style.display !== 'none');
    const meioViewport = win.innerHeight / 2;
    let melhor = 1;
    let melhorDist = Infinity;
    paginas.forEach((p, i) => {
      const r = p.getBoundingClientRect();
      const dist = Math.abs((r.top + r.bottom) / 2 - meioViewport);
      if (dist < melhorDist) { melhorDist = dist; melhor = i + 1; }
    });
    return melhor;
  }

  async function enviarFotos(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setEnviandoFotos(true);
    const pagina = paginaVisivelAtual();
    try {
      const novas = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append('foto', file);
        fd.append('pagina', String(pagina));
        const res = await api.post(`/propostas/${id}/fotos`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        novas.push(res.data);
      }
      // Injeta as fotos novas SEM recarregar o iframe: recarregar piscava a tela e voltava
      // para o topo do documento. O template expõe __FOTOS_PROPOSTA/aplicarFotosProposta;
      // se não estiverem disponíveis (preview antigo em cache), cai no reload completo.
      const doc = iframeRef.current?.contentDocument;
      const win = iframeRef.current?.contentWindow;
      if (doc && win && Array.isArray(win.__FOTOS_PROPOSTA) && typeof win.aplicarFotosProposta === 'function') {
        novas.forEach((f) => {
          win.__FOTOS_PROPOSTA.push({
            id: f.id,
            pagina: f.pagina || pagina,
            x: f.pos_x != null ? f.pos_x : 20,
            y: f.pos_y != null ? f.pos_y : 60,
            largura: f.largura != null ? f.largura : 80,
            // Etapa 82 (RN-82.04): o `url` ASSINADO devolvido pela API, nunca montado pelo nome (daria 404).
            src: resolveFotoPropostaUrl(f.url),
          });
        });
        win.aplicarFotosProposta();
        ativarEdicaoFotos(doc);
        aplicarSelecaoFotos(doc);
      } else {
        carregarPreview();
      }
      toast.success(files.length > 1 ? `${files.length} fotos adicionadas. Arraste-as para posicionar.` : 'Foto adicionada. Arraste-a para posicionar.');
    } catch (_) {
      toast.error('Erro ao enviar foto.');
    } finally {
      setEnviandoFotos(false);
    }
  }

  function repaginarERestaurar(doc) {
    const win = doc.defaultView;
    try { win.paginateProposalContent(); } catch (_) { /* preview segue com o layout anterior */ }
    ativarEdicaoClausulas(doc);
    const pendente = edicaoEmAndamentoRef.current;
    if (pendente) {
      // A repaginação destrói e recria os nós, então o campo é reencontrado pelos atributos
      // de dados — nunca por referência ao elemento antigo, que já não está no documento.
      let alvo = null;
      if (pendente.tipo === 'manual') {
        alvo = doc.querySelector(
          `.proposal-page[data-generated="1"] [data-variavel-manual="${pendente.chave}"][data-variavel-item="${pendente.item}"]`
        );
      } else {
        const secao = doc.querySelector(`.proposal-page[data-generated="1"] [data-clausula-key="${pendente.key}"]`);
        alvo = secao && secao.querySelector(`[data-clausula-campo="${pendente.campo}"]`);
      }
      if (alvo) {
        alvo.focus();
        setCursorOffset(alvo, pendente.cursorOffset);
      }
    }
  }

  // O HTML gerado repagina sozinho, fora do controle do React: o próprio script
  // embutido roda paginateProposalContent() de novo ~250ms após o load (para
  // acomodar imagens que terminam de carregar tarde) e também em resize/beforeprint.
  // Cada repaginação destrói e recria os nós .proposal-page[data-generated="1"],
  // descartando contentEditable/listeners aplicados por ativarEdicaoClausulas — sem
  // isso, a edição para de funcionar pouco depois do carregamento inicial, mesmo sem
  // nenhuma edição do usuário. Um MutationObserver reaplica automaticamente sempre
  // que essas páginas forem trocadas, não importa o que disparou a repaginação.
  function observarRepaginacoesClausulas(doc) {
    const container = doc.getElementById('proposalDocument');
    const MutationObserverImpl = doc.defaultView && doc.defaultView.MutationObserver;
    if (!container || !MutationObserverImpl) return;
    const observer = new MutationObserverImpl(() => {
      ativarEdicaoClausulas(doc);
    });
    observer.observe(container, { childList: true });
  }

  function aplicarMudancaEstrutural(doc, mutacao) {
    clearTimeout(repaginacaoTimerRef.current);
    edicaoEmAndamentoRef.current = null;
    mutacao();
    renumerarClausulas(doc);
    const win = doc.defaultView;
    try { win.paginateProposalContent(); } catch (_) { /* preview segue com o layout anterior */ }
    ativarEdicaoClausulas(doc);
    setMudancasPendentes(true);
  }

  async function salvarClausulas(doc) {
    const snapshotOriginal = clausulas; // carregado por carregarPreview() ao abrir a proposta
    // Etapa 139: a cláusula nova intocada sai do documento e a numeração se refaz sem ela (senão a CF gravava 5.26 sem 5.25).
    descartarClausulasNovasVazias(doc);
    const doSource = lerClausulasDoSource(doc);
    const htmlAtualPorKey = new Map();
    doSource.forEach((c) => { if (c.key && !htmlAtualPorKey.has(c.key)) htmlAtualPorKey.set(c.key, c.conteudo); });
    let listaAtual = doSource
      .map((c) => ({ ...c, titulo: (c.titulo || '').trim(), conteudo: htmlParaTexto(c.conteudo) }))
      // Remoção implícita: corpo+título vazios, OU cláusula nova (temp-*) intocada cujo
      // título ainda é o placeholder "Nova Cláusula" (renumerarClausulas o prefixa com
      // "5.x ", então o filtro antigo `titulo || conteudo` nunca a descartava).
      .filter((c) => (c.titulo || c.conteudo) && !ehClausulaNovaVazia(c));

    // Etapa 167 (RN-167.02, B1065, C418): o servidor entrega o texto com os marcadores já resolvidos; o que o usuário não mexeu volta a
    // ser o marcador, senão o Salvar gravava a data (o número, o nome) escrita no lugar dele. A chave é a mesma do template: o id da
    // cláusula gravada, ou default-<numero> do modelo (a mesma que o ramo abaixo usa para relacionar as recém-copiadas).
    const gravadosPorKey = new Map();
    snapshotOriginal.forEach((c) => {
      if (!c) return;
      const key = clausulasIsDefault ? (c.numero ? `default-${c.numero}` : null) : (c.id != null ? String(c.id) : null);
      if (!key || gravadosPorKey.has(key)) return;
      gravadosPorKey.set(key, {
        titulo: clausulasIsDefault ? `${c.numero} ${c.titulo}` : c.titulo,
        conteudo: htmlParaTexto(c.conteudo),
      });
    });
    listaAtual = restaurarMarcadoresNaLista(listaAtual, textosIniciaisRef.current, gravadosPorKey);
    // Negrito, itálico, sublinhado, lista (27/11/2026): a cláusula com formatação que foi mexida vai como HTML (conteudoParaGravar).
    const gravadoHtmlPorKey = new Map();
    snapshotOriginal.forEach((c) => {
      if (!c) return;
      const key = clausulasIsDefault ? (c.numero ? `default-${c.numero}` : null) : (c.id != null ? String(c.id) : null);
      if (key && !gravadoHtmlPorKey.has(key)) gravadoHtmlPorKey.set(key, c.conteudo);
    });
    listaAtual = listaAtual.map((c) => ({
      ...c,
      conteudo: conteudoParaGravar(c.conteudo, htmlAtualPorKey.get(c.key), htmlsIniciaisRef.current.get(c.key), gravadoHtmlPorKey.get(c.key)),
    }));

    if (clausulasIsDefault) {
      const houveMudanca = listaAtual.length !== snapshotOriginal.length
        || listaAtual.some((c, i) => {
          const original = snapshotOriginal[i];
          if (!original) return true;
          const tituloOriginal = `${original.numero} ${original.titulo}`;
          return c.titulo !== tituloOriginal || c.conteudo !== htmlParaTexto(original.conteudo);
        });
      if (!houveMudanca) return;

      const inicializacao = await api.post(`/propostas/${id}/clausulas/inicializar`);
      // Etapa 147 (Fase 5 r1 I-1, RN-147.08): o servidor já tinha as cláusulas (um salvamento anterior que falhou no meio, a cópia pela
      // metade, outra aba) — relacionar pela posição gravaria o texto na cláusula errada. Não grava as cláusulas; o salvar() avisa e recarrega.
      if (inicializacao && inicializacao.data && inicializacao.data.jaInicializado) return true;
      const res = await api.get(`/propostas/${id}/clausulas`);
      const frescas = res.data?.clausulas || [];

      // As linhas recém-criadas preservam a mesma ordem de getClausulasDefault() (ordem = índice),
      // que é a mesma ordem de snapshotOriginal — então relaciona por posição, não por texto
      // (o usuário pode ter editado o título antes deste primeiro save).
      const indicePorDefaultKey = new Map(snapshotOriginal.map((c, i) => [`default-${c.numero}`, i]));
      listaAtual = listaAtual.map((c) => {
        if (!c.key.startsWith('default-')) return c;
        const indice = indicePorDefaultKey.get(c.key);
        const fresca = indice != null ? frescas[indice] : null;
        return fresca ? { ...c, key: String(fresca.id) } : c;
      });

      const diff = diffClausulas(frescas.map((c) => ({ id: c.id, titulo: c.titulo, conteudo: c.conteudo })), listaAtual);
      await aplicarDiffClausulas(diff, listaAtual, doc);
      return;
    }

    const diff = diffClausulas(snapshotOriginal.map((c) => ({ id: c.id, titulo: c.titulo, conteudo: c.conteudo })), listaAtual);
    await aplicarDiffClausulas(diff, listaAtual, doc);
  }

  async function aplicarDiffClausulas(diff, listaAtual, doc) {
    const idsPorTempKey = new Map();
    for (const nova of diff.novas) {
      const res = await api.post(`/propostas/${id}/clausulas`, { titulo: nova.titulo, conteudo: nova.conteudo });
      idsPorTempKey.set(nova.key, String(res.data.id));
      atualizarKeyNoSource(doc, nova.key, String(res.data.id));
    }
    for (const alterada of diff.alteradas) {
      await api.put(`/propostas/${id}/clausulas/${alterada.key}`, { titulo: alterada.titulo, conteudo: alterada.conteudo });
    }
    for (const removida of diff.removidas) {
      await api.delete(`/propostas/${id}/clausulas/${removida.id}`);
    }
    if (diff.ordemMudou || idsPorTempKey.size > 0) {
      const idsFinais = listaAtual
        .map((c) => (c.key.startsWith('temp-') ? idsPorTempKey.get(c.key) : c.key))
        .filter(Boolean);
      if (idsFinais.length > 0) {
        await api.put(`/propostas/${id}/clausulas/reordenar`, { ordem: idsFinais });
      }
    }
  }

  // Próxima revisão, lida do sufixo REV do número da proposta (070-08-AJ-2026-REV06 → 7).
  // Sai do NÚMERO e não de um campo separado porque é o número que o cliente enxerga no
  // documento — e é ele que o servidor também usa como fonte ao emitir a revisão.
  function proximaRevisao() {
    const m = /REV\s*(\d+)\s*$/i.exec(numeroProposta || '');
    return (m ? parseInt(m[1], 10) : 0) + 1;
  }

  // Salvar NÃO emite revisão. Antes emitia, e como quase toda proposta é ajustada
  // algumas vezes antes de ir para o cliente, o número subia sem que existisse uma
  // versão de fato enviada — REV05 sem que ninguém tivesse visto a REV04.
  // Emitir revisão virou ato explícito, no botão ao lado.
  async function salvar() {
    if (!mudancasPendentes) return;
    if (modoBilingue) return salvarBilingue();
    setSalvando(true);
    try {
      const doc = iframeRef.current?.contentDocument;
      // Etapa 144 (RN-144.04/05, D (142)): as duas rotas dos campos dos itens dizem quantos não gravaram (o item não é mais desta
      // proposta — o preview abriu antes de um salvamento noutra aba). Com algum, a tela avisa em vez de "Alterações salvas." e devolve
      // false: o Emitir revisão não emite em cima do valor perdido (B940).
      let respostaVariaveis = null;
      let respostaDescricoes = null;
      let clausulasJaGravadas = false;
      if (doc) {
        clausulasJaGravadas = (await salvarClausulas(doc)) === true;
        const variaveisManuais = lerVariaveisManuaisDoSource(doc);
        if (variaveisManuais.length > 0) {
          respostaVariaveis = await api.put(`/propostas/${id}/variaveis-manuais`, { valores: variaveisManuais });
        }
        const descricoes = lerDescricoesTabelaDoSource(doc);
        if (descricoes.length > 0) {
          respostaDescricoes = await api.put(`/propostas/${id}/itens/descricoes`, { descricoes });
        }
      }
      if (Object.keys(camposEditados).length > 0) {
        await api.put(`/propostas/${id}/customizacoes`, camposEditados);
      }
      // Proposta em outro idioma: o que o vendedor acabou de escrever em português já sobe traduzido (em segundo plano).
      if (ehBilingue) traduzirAutomatico();
      setMudancasPendentes(false);
      const desfecho = desfechoDoSalvar(respostaVariaveis, respostaDescricoes, clausulasJaGravadas);
      toast[desfecho.tipo](desfecho.mensagem);
      carregarPreview();
      return desfecho.ok;
    } catch (e) {
      toast.error(mensagemDaFalhaDoSalvar(e));
      return false;
    } finally {
      setSalvando(false);
    }
  }

  // Salvar na tela de DUAS COLUNAS (24/11/2026: "eu devo poder mudar todos os textos e depois ele traduz de forma simultânea"): grava
  // os parágrafos editados na cláusula certa (edicaoBilingue.js), traduz o que ficou pendente e recarrega as duas colunas — a tradução
  // do texto novo aparece ao lado. Não passa pelo salvarClausulas do modo português: ele lê o documento português, não este.
  async function salvarBilingue() {
    const doc = iframeRef.current?.contentDocument;
    const edicoes = doc ? lerEdicoesBilingue(doc) : [];
    if (edicoes.length === 0) { setMudancasPendentes(false); return true; }
    setSalvando(true);
    try {
      if (clausulasIsDefault) await api.post(`/propostas/${id}/clausulas/inicializar`);
      const { data } = await api.get(`/propostas/${id}/clausulas`);
      const { alteradas, naoAchadas } = aplicarEdicoesNasClausulas((data && data.clausulas) || [], edicoes);
      for (const c of alteradas) {
        // eslint-disable-next-line no-await-in-loop
        await api.put(`/propostas/${id}/clausulas/${c.id}`, { titulo: c.titulo, conteudo: c.conteudo });
      }
      if (naoAchadas.length) {
        toast.warning(`${naoAchadas.length} trecho(s) não foram gravados: o texto mudou desde que a tela abriu. Recarregue e edite de novo.`);
      } else {
        toast.success('Alterações salvas. Traduzindo…');
      }
      // O documento em português (o do modo de edição) também muda: recarrega-o sem sair das duas colunas.
      const [htmlRes, clausulasRes] = await Promise.all([
        api.get(`/propostas/${id}/premium?embed=1`, { responseType: 'text' }),
        api.get(`/propostas/${id}/clausulas`),
      ]);
      setHtml(htmlRes.data);
      setClausulas(clausulasRes.data?.clausulas || []);
      setClausulasIsDefault(clausulasRes.data?.isDefault ?? true);
      setMudancasPendentes(false);
      await traduzirAutomatico();
      await carregarBilingue();
      return naoAchadas.length === 0;
    } catch (e) {
      toast.error(mensagemDaFalhaDoSalvar(e));
      return false;
    } finally {
      setSalvando(false);
    }
  }

  // Emitir revisão é o ato de fechar uma versão para o cliente: incrementa o REV do
  // número da proposta e registra no histórico. Fica separado do salvar de propósito.
  async function emitirRevisao() {
    const rev = proximaRevisao();
    const revFormatada = `REV${String(rev).padStart(2, '0')}`;

    // Salvar antes, se houver pendência: emitir uma revisão que não contém a
    // alteração aberta na tela produziria um número novo com conteúdo velho.
    if (mudancasPendentes) {
      const salvarAntes = window.confirm(
        'Há alterações não salvas.\n\n'
        + 'Elas precisam ser salvas antes de emitir a revisão, senão a '
        + `${revFormatada} sairia sem elas.\n\nSalvar agora e emitir?`
      );
      if (!salvarAntes) return;
      const salvou = await salvar();
      if (!salvou) return; // o toast de erro já apareceu; não emite em cima de falha
    }

    const confirmado = window.confirm(
      `Emitir a proposta como revisão ${rev} (${revFormatada})?\n\n`
      + 'O número da proposta muda e o evento fica no histórico.'
    );
    if (!confirmado) return;

    setEmitindoRevisao(true);
    try {
      const { data } = await api.post(`/propostas/${id}/revisao`);
      toast.success(`Proposta emitida como ${data?.numero_proposta || revFormatada}.`);
      carregarPreview();
    } catch (e) {
      toast.error('Erro ao emitir revisão.');
    } finally {
      setEmitindoRevisao(false);
    }
  }

  async function baixarPdf() {
    setBaixandoPdf(true);
    try {
      // Proposta em outro idioma: traduz o que estiver pendente ANTES de gerar — o PDF não sai com pendente por esquecimento.
      await traduzirAutomatico();
      const res = await api.get(`/propostas/${id}/pdf`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      // O servidor manda o nome certo no Content-Disposition — incluindo o nome do cliente —
      // mas baixamos via blob, e nesse caminho o navegador ignora o cabeçalho e usa o
      // `download` daqui. Então lemos o cabeçalho na mão em vez de remontar a string: antes
      // este trecho montava um nome próprio e já tinha divergido do servidor.
      a.download = nomeArquivoPdfProposta(res, numeroProposta, id);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 100);
      // Proposta bilíngue (RN-BI.04): o PDF sai com o português no lugar da tradução que falta — avisa antes de ele ir ao cliente.
      const pendentes = Number(res.headers && res.headers['x-traducoes-pendentes']) || 0;
      if (pendentes > 0) {
        toast.warning(`O PDF saiu com ${pendentes} texto(s) sem tradução (aparecem em português, marcados). Abra "Traduções" para completar.`);
      }
    } catch (e) {
      console.error('baixarPdf error:', e);
      toast.error(await mensagemDoErroEmBlob(e, 'Erro ao gerar PDF.')); // RN-141.07: o erro vem dentro do Blob
    } finally {
      setBaixandoPdf(false);
    }
  }

  async function resetarClausulas() {
    if (!window.confirm('Tem certeza? Todas as edições feitas nas cláusulas desta proposta serão perdidas.')) return;
    try {
      await api.post(`/propostas/${id}/clausulas/resetar`);
      toast.success('Cláusulas voltaram ao padrão.');
      carregarPreview();
    } catch (e) {
      toast.error('Erro ao resetar cláusulas.');
    }
  }

  async function carregarBilingue() {
    const res = await api.get(`/propostas/${id}/premium?embed=1&bilingue=1`, { responseType: 'text' });
    setHtmlBilingue(res.data);
  }

  // ===== Tradução AUTOMÁTICA (pedidos de 24/11/2026: "a tradução não está automática!!!!!" e "deve funcionar em qualquer
  // navegador") =====
  // Traduz pelo SERVIDOR do CRM ao abrir o preview, ao Salvar, ao Ver em duas colunas e ao Baixar PDF — em qualquer navegador, sem
  // clique nem download. Antes usava só o tradutor do Chrome 138+, que pedia um clique na 1ª vez e não existia em outro navegador.
  async function traduzirAutomatico({ silencioso = false } = {}) {
    if (!ehBilingue) return null;
    try {
      setTraduzindoAuto('Traduzindo…');
      const r = await traduzirPendentesDaProposta({
        api, propostaId: id, idioma: idiomaProposta,
        aoProgredir: (feitos, total) => setTraduzindoAuto(`Traduzindo ${feitos}/${total}…`),
      });
      if (r.falhas && !silencioso) toast.warning(`${r.falhas} texto(s) não foram traduzidos automaticamente — complete em "Traduções".`);
      return r;
    } catch (e) {
      if (!silencioso) toast.warning('A tradução automática não respondeu agora. Os textos seguem pendentes em "Traduções" — tente de novo em instantes.');
      return null;
    } finally {
      setTraduzindoAuto(null);
    }
  }
  const idiomaJaTraduzidoAoAbrirRef = useRef(null);
  useEffect(() => {
    if (!ehBilingue || idiomaJaTraduzidoAoAbrirRef.current === `${id}:${idiomaProposta}`) return;
    idiomaJaTraduzidoAoAbrirRef.current = `${id}:${idiomaProposta}`;
    traduzirAutomatico({ silencioso: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ehBilingue, idiomaProposta, id]);

  async function alternarBilingue() {
    if (modoBilingue) {
      if (mudancasPendentes) { toast.warning('Salve as alterações antes de voltar a editar.'); return; }
      setModoBilingue(false); return;
    }
    // O documento bilíngue é montado do que está SALVO: com alteração pendente, ele mostraria o texto antigo.
    if (mudancasPendentes) { toast.warning('Salve as alterações antes de ver em duas colunas.'); return; }
    try {
      await traduzirAutomatico();
      await carregarBilingue();
      setModoBilingue(true);
    } catch (e) {
      toast.error(await mensagemDoErroEmBlob(e, 'Erro ao montar a proposta em duas colunas.'));
    }
  }

  // Fonte unica das acoes da proposta (ver comentario no JSX).
  const acoesBilingue = ehBilingue ? [
    {
      chave: 'bilingue',
      icone: <FiColumns />,
      rotulo: modoBilingue ? 'Voltar a editar' : 'Ver em duas colunas',
      dica: modoBilingue ? 'Voltar ao documento em português (títulos, fotos e campos automáticos se editam lá)' : 'Ver português e a outra língua lado a lado — os parágrafos das cláusulas se editam aqui mesmo',
      onClick: alternarBilingue,
    },
    {
      chave: 'traducoes',
      icone: <FiGlobe />,
      rotulo: 'Traduções',
      dica: 'Traduzir os textos pendentes e revisar ou corrigir a tradução',
      onClick: () => setMostrarTraducoes(true),
    },
  ] : [];
  const acoes = [
    ...acoesBilingue,
    {
      chave: 'reset',
      icone: <FiRefreshCw />,
      rotulo: 'Resetar cláusulas',
      dica: 'Resetar cláusulas para o padrão',
      onClick: resetarClausulas,
      desabilitada: modoBilingue,
    },
    {
      chave: 'foto',
      icone: <FiImage />,
      rotulo: enviandoFotos ? 'Enviando...' : 'Adicionar foto',
      dica: 'Adicionar foto(s) à proposta — depois arraste para posicionar onde quiser',
      onClick: () => fotoInputRef.current && fotoInputRef.current.click(),
      desabilitada: enviandoFotos || modoBilingue,
    },
    {
      chave: 'historico',
      icone: <FiClock />,
      rotulo: 'Histórico',
      dica: 'Ver histórico de edições',
      onClick: () => setMostrarHistorico(true),
    },
    {
      chave: 'pdf',
      icone: <FiDownload />,
      rotulo: baixandoPdf ? 'Gerando...' : 'Baixar PDF',
      dica: 'Baixar PDF desta proposta',
      onClick: baixarPdf,
      desabilitada: baixandoPdf,
    },
    {
      chave: 'revisao',
      icone: <FiTag />,
      rotulo: emitindoRevisao ? 'Emitindo...' : 'Emitir revisão',
      dica: 'Fecha a versão atual para o cliente: avança o número da proposta e registra no histórico',
      onClick: emitirRevisao,
      desabilitada: emitindoRevisao || salvando,
      classe: 'ppe-btn-revisao',
    },
    {
      chave: 'salvar',
      icone: <FiSave />,
      rotulo: salvando ? 'Salvando...' : 'Salvar alterações',
      dica: 'Grava as alterações sem mexer no número da proposta',
      onClick: salvar,
      desabilitada: !mudancasPendentes || salvando,
      classe: `ppe-btn-salvar ${!mudancasPendentes ? 'ppe-btn-disabled' : ''}`,
    },
  ];

  return (
    <div className="ppe-container">
      {/* Toolbar */}
      {/* As acoes sao definidas UMA vez e renderizadas em dois lugares: a barra do
          computador e a folha do celular. Nao e economia de codigo — e a regra de
          nao ter duas listas que divergem no dia em que uma acao mudar. */}
      <div className="ppe-toolbar">
        <div className="ppe-toolbar-left">
          <span className="ppe-titulo">
            {numeroProposta ? `Proposta Nº ${numeroProposta}` : `Proposta #${id}`}
          </span>
          {mudancasPendentes && <span className="ppe-badge-pendente">Alterações não salvas</span>}
          {traduzindoAuto && <span className="ppe-badge-pendente" role="status">{traduzindoAuto}</span>}
        </div>

        <input
          ref={fotoInputRef}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          multiple
          style={{ display: 'none' }}
          onChange={enviarFotos}
        />

        {/* Computador: todas as acoes visiveis, como sempre foi. */}
        <div className="ppe-toolbar-actions">
          {acoes.map((a) => (
            <button
              key={a.chave}
              className={`ppe-btn ${a.classe || ''}`}
              onClick={a.onClick}
              disabled={a.desabilitada}
              title={a.dica}
            >
              {a.icone} {a.rotulo}
            </button>
          ))}
        </div>

        {/* Celular: so o que decide. Antes, seis botoes grandes empurravam o
            documento para fora da primeira tela — abria-se a proposta e via-se
            uma parede de botoes. */}
        <div className="ppe-mob">
          <button
            type="button"
            className="ppe-mob-acao"
            onClick={salvar}
            disabled={!mudancasPendentes || salvando}
          >
            <FiSave /> {salvando ? 'Salvando...' : 'Salvar'}
          </button>
          <button
            type="button"
            className="ppe-mob-mais"
            onClick={() => setAcoesAbertas(true)}
            aria-label="Mais ações"
          >
            <FiMoreHorizontal />
          </button>
        </div>
      </div>

      {acoesAbertas && (
        <div className="ppe-fundo" onClick={() => setAcoesAbertas(false)}>
          <div className="ppe-folha" onClick={(e) => e.stopPropagation()}>
            <div className="ppe-puxador" />
            <div className="ppe-folha-tit">
              {numeroProposta ? `Proposta Nº ${numeroProposta}` : `Proposta #${id}`}
            </div>
            {acoes.map((a) => (
              <button
                key={a.chave}
                type="button"
                className={`ppe-op ${a.classe || ''}`}
                onClick={() => { setAcoesAbertas(false); a.onClick(); }}
                disabled={a.desabilitada}
              >
                {a.icone} {a.rotulo}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Preview */}
      <div className="ppe-preview-wrapper">
        {loading ? (
          <div className="ppe-loading">Carregando proposta...</div>
        ) : (
          <iframe
            ref={iframeRef}
            className="ppe-iframe"
            title="Preview da proposta"
            srcDoc={modoBilingue ? htmlBilingue : html}
            sandbox="allow-same-origin allow-scripts"
            onLoad={() => {
              const doc = iframeRef.current?.contentDocument;
              // Duas colunas: o editor do português NÃO é ligado (Fase 2, C1-C3) — só a edição dos parágrafos das cláusulas na coluna
              // em português, que grava pela própria rota (salvarBilingue).
              if (modoBilingue) {
                if (doc) {
                  ativarEdicaoBilingue(doc, () => setMudancasPendentes(true));
                  // A mesma barra na tela de duas colunas, sem a lista: cada parágrafo é editado sozinho (lista dentro de <p> não vale).
                  instalarBarraDeFormatacao(doc, '.proposal-page[data-generated="1"] .bi-pt [data-pt-html]', { comLista: false });
                  ajustarEscalaCelular(doc);
                }
                return;
              }
              if (doc) {
                textosIniciaisRef.current = lerTextosIniciaisDasClausulas(doc);
                htmlsIniciaisRef.current = lerHtmlsIniciaisDasClausulas(doc);
                injetarAtributosEdicao(doc);
                ativarEdicaoClausulas(doc);
                observarRepaginacoesClausulas(doc);
                // Por ultimo: mede o documento ja com tudo dentro dele.
                ajustarEscalaCelular(doc);
              }
              ativarEdicao();
            }}
          />
        )}
      </div>

      {mostrarTraducoes && (
        <PainelTraducoes
          propostaId={id}
          idioma={idiomaProposta}
          onFechar={() => setMostrarTraducoes(false)}
          onAtualizou={() => { if (modoBilingue) carregarBilingue().catch(() => {}); }}
        />
      )}

      {/* Painel de histórico */}
      {mostrarHistorico && (
        <div className="ppe-painel-overlay">
          <div className="ppe-painel">
            <div className="ppe-painel-header">
              <h2>Histórico de Edições</h2>
              <button className="ppe-painel-fechar" onClick={() => setMostrarHistorico(false)}>
                <FiX />
              </button>
            </div>
            <HistoricoEdicoes propostaId={id} />
          </div>
        </div>
      )}
    </div>
  );
}
