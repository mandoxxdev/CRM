/**
 * Barra de formatação ao editar o texto da proposta (27/11/2026: "ao clicar para editar alguma cláusula, devo poder colocar em NEGRITO
 * se eu quiser; deve abrir tipo um editor de texto").
 *
 * Mora DENTRO do documento do iframe (o preview editável), no <body>, fora das páginas: a paginação mede e refaz as páginas a partir
 * do #proposalSource, então nada aqui entra na medida nem no que é gravado. Aparece logo acima do texto em edição quando o cursor ou a
 * seleção está num elemento editável do seletor dado, e some quando sai.
 *
 * Os botões chamam o comando de edição do próprio navegador (execCommand): ele aplica <b>/<i>/<u>/<ul> no trecho e dispara o evento
 * `input` do elemento — o mesmo que a digitação —, então quem já grava a cláusula (o oninput da tela) grava a formatação sem nada a
 * mais. O servidor grava o HTML da cláusula como vem e o documento o desenha; a versão em duas colunas reconhece <b> e <strong>.
 * `mousedown` com preventDefault: clicar no botão não tira a seleção do texto.
 */
export const COMANDOS_FORMATACAO = [
  { cmd: 'bold', rotulo: 'B', titulo: 'Negrito (Ctrl+B)', estilo: 'font-weight:800;' },
  { cmd: 'italic', rotulo: 'I', titulo: 'Itálico (Ctrl+I)', estilo: 'font-style:italic;font-family:Georgia,serif;' },
  { cmd: 'underline', rotulo: 'U', titulo: 'Sublinhado (Ctrl+U)', estilo: 'text-decoration:underline;' },
  { cmd: 'insertUnorderedList', rotulo: '• Lista', titulo: 'Lista com marcadores', lista: true },
  { cmd: 'removeFormat', rotulo: 'Limpar', titulo: 'Tirar negrito, itálico e sublinhado do trecho selecionado' },
];

const ID = 'ppe-barra-formatacao';

/** O elemento editável (do seletor) onde está o cursor/seleção, ou null. */
export function editavelDaSelecao(doc, seletor) {
  const sel = doc.defaultView && doc.defaultView.getSelection ? doc.defaultView.getSelection() : null;
  if (!sel || sel.rangeCount === 0) return null;
  let no = sel.anchorNode;
  if (no && no.nodeType !== 1) no = no.parentElement;
  const el = no && no.closest ? no.closest(seletor) : null;
  return el && (el.isContentEditable || el.getAttribute('contenteditable') === 'true') ? el : null;
}

/**
 * Liga a barra no documento. Idempotente (a tela chama a cada repaginação). `comLista: false` tira o botão de lista — na tela de duas
 * colunas cada parágrafo é editado sozinho, e uma lista dentro de um <p> não é HTML válido.
 */
export function instalarBarraDeFormatacao(doc, seletor, { comLista = true } = {}) {
  if (!doc || !doc.body) return null;
  let barra = doc.getElementById(ID);
  if (barra) { barra.setAttribute('data-seletor', seletor); return barra; }

  barra = doc.createElement('div');
  barra.id = ID;
  barra.setAttribute('data-seletor', seletor);
  barra.setAttribute('contenteditable', 'false');
  barra.setAttribute('role', 'toolbar');
  barra.setAttribute('aria-label', 'Formatação do texto');
  barra.style.cssText = [
    'position:absolute', 'display:none', 'z-index:60', 'gap:2px', 'padding:4px', 'align-items:center',
    'background:#1d1d1f', 'border-radius:10px', 'box-shadow:0 6px 20px rgba(0,0,0,.22)',
    "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif", 'user-select:none',
  ].join(';');

  COMANDOS_FORMATACAO.filter((c) => comLista || !c.lista).forEach((c) => {
    const b = doc.createElement('button');
    b.type = 'button';
    b.textContent = c.rotulo;
    b.title = c.titulo;
    b.setAttribute('aria-label', c.titulo);
    b.setAttribute('data-cmd', c.cmd);
    b.style.cssText = `min-width:30px;height:28px;padding:0 8px;border:0;border-radius:7px;background:transparent;color:#fff;font-size:13px;cursor:pointer;${c.estilo || ''}`;
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!editavelDaSelecao(doc, barra.getAttribute('data-seletor'))) return;
      doc.execCommand(c.cmd, false, null);
      atualizar();
    });
    barra.appendChild(b);
  });
  doc.body.appendChild(barra);

  function atualizar() {
    const el = editavelDaSelecao(doc, barra.getAttribute('data-seletor'));
    if (!el) { barra.style.display = 'none'; return; }
    const win = doc.defaultView;
    const r = el.getBoundingClientRect();
    barra.style.display = 'flex';
    const alt = barra.offsetHeight || 36;
    const larg = barra.offsetWidth || 220;
    // Acima do TRECHO selecionado (ou do cursor), não do topo da cláusula: numa cláusula longa o topo pode estar fora da tela. Sem
    // retângulo da seleção (cursor numa linha vazia, ou o jsdom), o topo do elemento.
    let alvo = r;
    try {
      const sel = win.getSelection();
      const rs = sel && sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null;
      if (rs && (rs.width || rs.height)) alvo = rs;
    } catch (e) { alvo = r; }
    const topo = alvo.top + win.scrollY - alt - 8;
    // Sem espaço acima (a seleção colada no topo da tela): vai para baixo do trecho.
    barra.style.top = `${topo < win.scrollY + 4 ? alvo.bottom + win.scrollY + 8 : topo}px`;
    barra.style.left = `${Math.max(4, Math.min(alvo.left + win.scrollX, win.scrollX + win.innerWidth - larg - 8))}px`;
    barra.querySelectorAll('button[data-cmd]').forEach((b) => {
      let ligado = false;
      try { ligado = doc.queryCommandState(b.getAttribute('data-cmd')); } catch (e) { ligado = false; }
      b.style.background = ligado ? 'rgba(255,255,255,.22)' : 'transparent';
      b.setAttribute('aria-pressed', ligado ? 'true' : 'false');
    });
  }
  doc.addEventListener('selectionchange', atualizar);
  doc.addEventListener('keyup', atualizar);
  doc.addEventListener('mouseup', atualizar);
  barra.atualizar = atualizar;
  return barra;
}
