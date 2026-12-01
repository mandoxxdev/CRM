/**
 * Etapa 291 (RN-291.01 a RN-291.03) — reconhece a leitura do leitor de QR por USB no teclado da pagina inteira.
 *
 * O leitor USB (HID) e um teclado: manda uma tecla por caractere do link da etiqueta, muito mais rapido que gente,
 * e um Enter no fim. Este detector e puro (sem React): recebe cada `keydown` e so devolve `{ texto }` no Enter que
 * fecha uma rajada valida. Quem decide o que abrir e `destinoDoTextoLido` (RN-01), no `LeitorQrGlobal`.
 *
 * Com o foco num campo de digitacao nada acontece (RN-291.03, B1693): o leitor ja e esperado dentro de campos — o
 * "Confirmar endereco lido" da movimentacao e da entrega, e o campo do Scanner. O texto e o Enter ficam com o campo.
 */

// 80 ms (B1695): a primeira versao do plano dizia 50; leitor Bluetooth ou com atraso no Enter pode passar disso. Gente nao digita
// 12 teclas seguidas a menos de 80 ms.
export const LIMITE_ENTRE_TECLAS_MS = 80;
export const MINIMO_DE_CARACTERES = 12;
// RN-291.11 (Fase 5): depois que a rajada ja comecou por http, o leitor pode atrasar o Enter ou dar um soluco no meio (Bluetooth). Sem a
// tolerancia, o Enter atrasado ia para o botao com o foco e o resto do link (com a "/" do Firefox e do AltGr) passava sem ser segurado.
export const PAUSA_TOLERADA_MS = 500;
export const MAXIMO_DE_PAUSAS = 3;
const MAXIMO_DE_CARACTERES = 4096; // rajada sem fim (algo preso no teclado) nao cresce para sempre

// teclas que o leitor manda junto (Shift para as maiusculas; AltGr para "/" e "?" em alguns leiautes) — nao contam
const MODIFICADORAS = new Set(['Shift', 'CapsLock', 'Control', 'Alt', 'AltGraph', 'Meta', 'OS', 'NumLock', 'Fn', 'FnLock']);

// input onde NAO se digita texto
const TIPOS_SEM_DIGITACAO = new Set(['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'image', 'range', 'color', 'hidden']);

/** O elemento com o foco recebe o que se digita? (RN-291.03) */
export function ehCampoDeDigitacao(el) {
  if (!el || el.nodeType !== 1) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') return !TIPOS_SEM_DIGITACAO.has(String(el.type || 'text').toLowerCase());
  if (el.isContentEditable) return true;
  // o jsdom nao implementa isContentEditable; o navegador sim — os dois caminhos dao o mesmo resultado
  return Boolean(el.closest && el.closest('[contenteditable]:not([contenteditable="false"])'));
}

// RN-291.08: janelas do sistema (desenhadas so quando abertas) — com uma delas na tela, abrir outra tela perderia o que esta nela
const SELETOR_JANELA = '[role="dialog"], [aria-modal="true"], [class*="modal-overlay"]';

/** O foco esta dentro de um formulario, ou ha uma janela aberta na tela? (RN-291.08, B1694) */
export function haFormularioOuJanela(alvo, doc = document) {
  if (alvo && alvo.nodeType === 1 && alvo.closest && alvo.closest("form")) return true;
  if (!doc || !doc.querySelectorAll) return false;
  // so a janela VISIVEL conta: uma montada e escondida por CSS bloquearia a leitura na tela inteira (Fase 5, achado 4). O atributo
  // hidden entra pelo display:none que o navegador (e o jsdom) da a ele
  const vista = doc.defaultView;
  return Array.from(doc.querySelectorAll(SELETOR_JANELA)).some((el) => {
    if (!vista || !vista.getComputedStyle) return true;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const estilo = vista.getComputedStyle(n);
      if (estilo.display === "none") return false;
      if (n === el && estilo.visibility === "hidden") return false;
    }
    return true;
  });
}

/**
 * Cria o detector. `agora` e o relogio (injetavel nos testes). Devolve `{ tecla(evento), zerar() }`:
 * `tecla` devolve `{ texto }` so no Enter que fecha a rajada (RN-291.01 e RN-291.02); `{ segurar: true }` na tecla de
 * caractere de uma rajada que ja comeca por `http` (RN-291.10: a `/` abre a busca rapida do Firefox, e a do AltGr chega com
 * Ctrl e abriria a Ajuda); senao, `null`.
 */
const SEGURAR = Object.freeze({ segurar: true });

export function criarDetectorDeRajada({ agora = Date.now } = {}) {
  let texto = '';
  let ultima = 0;
  let pausas = 0;

  const zerar = () => {
    texto = '';
    ultima = 0;
    pausas = 0;
  };
  const ehLink = () => /^http/i.test(texto);
  // a tecla depois de `gap` ms continua a rajada? Rapida sempre; ja no link, ate PAUSA_TOLERADA_MS e no maximo MAXIMO_DE_PAUSAS vezes
  const continua = (gap) => {
    if (gap <= LIMITE_ENTRE_TECLAS_MS) return true;
    if (!ehLink() || gap > PAUSA_TOLERADA_MS || pausas >= MAXIMO_DE_PAUSAS) return false;
    pausas += 1;
    return true;
  };

  const tecla = (e) => {
    if (!e || typeof e.key !== 'string') return null;
    const t = agora();
    if (ehCampoDeDigitacao(e.target)) {
      zerar(); // RN-291.03: o que foi para o campo nao conta, e o Enter do campo e do campo
      return null;
    }
    if (MODIFICADORAS.has(e.key)) return null;
    const atalho = (e.ctrlKey && !e.altKey) || e.metaKey; // Ctrl+Alt e o AltGr do Windows: e caractere
    if (e.repeat || e.isComposing || atalho) {
      zerar();
      return null;
    }
    if (e.key === 'Enter') {
      const lido = texto;
      const valida = lido.length >= MINIMO_DE_CARACTERES && /^http/i.test(lido) && continua(t - ultima);
      zerar();
      return valida ? { texto: lido } : null;
    }
    if (e.key.length !== 1) {
      zerar(); // Tab, setas, Backspace, Esc, tecla morta de acento...
      return null;
    }
    if (texto && !continua(t - ultima)) zerar(); // pausa: recomeca pela tecla nova
    texto += e.key;
    ultima = t;
    if (texto.length > MAXIMO_DE_CARACTERES) {
      zerar();
      return null;
    }
    return ehLink() ? SEGURAR : null;
  };

  return { tecla, zerar };
}
