/**
 * Etapa 291 (RN-291.01 a RN-291.03) — o detector da rajada do leitor de QR por USB, sem React.
 *
 * O leitor USB e um teclado: uma tecla por caractere, muito rapido, e Enter no fim. O relogio e injetado
 * (`agora`), entao cada cenario diz exatamente quantos milissegundos separam as teclas.
 *
 * Executar: cd client && CI=true npx react-scripts test leitorQrGlobal --watchAll=false
 */
import {
  criarDetectorDeRajada,
  ehCampoDeDigitacao,
  haFormularioOuJanela,
  LIMITE_ENTRE_TECLAS_MS,
  MINIMO_DE_CARACTERES,
} from './leitorQrGlobal';

const LINK = 'http://h/almoxarifado/mapa?loc=5&codigo=A-01';

/** Um relogio de mentira e um detector ligado a ele. */
function montar() {
  let t = 1000;
  const det = criarDetectorDeRajada({ agora: () => t });
  const andar = (ms) => {
    t += ms;
  };
  return { det, andar };
}

const corpo = () => document.body;
const ev = (key, extra = {}) => ({ key, target: corpo(), ...extra });

/** Manda o texto tecla a tecla com `passo` ms entre elas e o Enter `passo` ms depois; devolve o que o Enter devolveu. */
function rajada(det, andar, texto, passo = 5, extra = {}) {
  for (const c of texto) {
    det.tecla(ev(c, extra));
    andar(passo);
  }
  return det.tecla(ev('Enter', extra));
}

describe('criarDetectorDeRajada (RN-291.01 e RN-291.02)', () => {
  test('as reguas congeladas no plano', () => {
    expect(LIMITE_ENTRE_TECLAS_MS).toBe(80);
    expect(MINIMO_DE_CARACTERES).toBe(12);
  });

  test('RN-291.01: a rajada rapida que termina em Enter devolve o texto lido', () => {
    const { det, andar } = montar();
    expect(rajada(det, andar, LINK)).toEqual({ texto: LINK });
  });

  test('RN-291.01: 80 ms entre as teclas ainda e leitor; 81 ms ja e gente', () => {
    const a = montar();
    expect(rajada(a.det, a.andar, LINK, 80)).toEqual({ texto: LINK });
    const b = montar();
    expect(rajada(b.det, b.andar, LINK, 81)).toBeNull();
  });

  test('RN-291.01: uma pausa de 81 ms no MEIO recomeca a rajada (o que sobra nao comeca por http); 80 ms nao', () => {
    const comPausa = (ms) => {
      const { det, andar } = montar();
      LINK.split("").forEach((c, i) => {
        det.tecla(ev(c));
        andar(i === 1 ? ms : 5); // a pausa entre o "h" e o primeiro "t"
      });
      return det.tecla(ev("Enter"));
    };
    expect(comPausa(81)).toBeNull();
    expect(comPausa(80)).toEqual({ texto: LINK });
  });

  test('RN-291.11: depois da rajada de link, o Enter atrasado ate 500 ms ainda fecha a leitura; 501 ms nao (Fase 5)', () => {
    const comEnterA = (ms) => {
      const { det, andar } = montar();
      for (const c of LINK) {
        det.tecla(ev(c));
        andar(5);
      }
      andar(ms - 5);
      return det.tecla(ev('Enter'));
    };
    expect(comEnterA(80)).toEqual({ texto: LINK });
    expect(comEnterA(100)).toEqual({ texto: LINK }); // o leitor com atraso no Enter (a Fase 5 reproduziu: o Enter ia para o botao)
    expect(comEnterA(500)).toEqual({ texto: LINK });
    expect(comEnterA(501)).toBeNull();
  });

  test('RN-291.11: ate 3 pausas de ate 500 ms no meio de uma rajada de link nao a quebram, e as teclas continuam seguradas', () => {
    const comPausas = (pausas, ms) => {
      const { det, andar } = montar();
      const segurou = [];
      LINK.split("").forEach((c, i) => {
        segurou.push(det.tecla(ev(c)));
        andar(i >= 8 && i < 8 + pausas ? ms : 5); // pausas depois do "http://h"
      });
      return { r: det.tecla(ev('Enter')), seguradasDepois: segurou.slice(9).every((x) => x && x.segurar) };
    };
    expect(comPausas(1, 90)).toEqual({ r: { texto: LINK }, seguradasDepois: true }); // o cenario da Fase 5 (pausa de 90 ms)
    expect(comPausas(3, 500)).toEqual({ r: { texto: LINK }, seguradasDepois: true });
    expect(comPausas(1, 501).r).toBeNull(); // pausa longa: recomeca
    expect(comPausas(4, 90).r).toBeNull(); // pausas demais: e gente
  });

  test('RN-291.11: antes do http nao ha tolerancia — a pausa de 81 ms recomeca', () => {
    const { det, andar } = montar();
    for (const c of 'htt') {
      det.tecla(ev(c));
      andar(5);
    }
    andar(76);
    for (const c of 'p://h/almoxarifado') {
      det.tecla(ev(c));
      andar(5);
    }
    expect(det.tecla(ev('Enter'))).toBeNull();
  });

  test('uma rajada sem fim (mais de 4096 teclas) e descartada', () => {
    const { det, andar } = montar();
    const longo = 'http://h/almoxarifado/' + 'a'.repeat(4100);
    for (const c of longo) {
      det.tecla(ev(c));
      andar(1);
    }
    expect(det.tecla(ev('Enter'))).toBeNull();
    // metade positiva: 4000 caracteres ainda e leitura
    const b = montar();
    const ok = 'http://h/almoxarifado/' + 'a'.repeat(4000);
    for (const c of ok) {
      b.det.tecla(ev(c));
      b.andar(1);
    }
    expect(b.det.tecla(ev('Enter'))).toEqual({ texto: ok });
  });

  test('RN-291.01: 12 caracteres bastam; 11 nao', () => {
    const a = montar();
    expect(rajada(a.det, a.andar, 'http://h/abc')).toEqual({ texto: 'http://h/abc' });
    const b = montar();
    expect(rajada(b.det, b.andar, 'http://h/ab')).toBeNull();
  });

  test('RN-291.01: uma pausa recomeca a contagem pela tecla nova (o que veio antes nao entra)', () => {
    const { det, andar } = montar();
    for (const c of 'xyz') {
      det.tecla(ev(c));
      andar(200); // digitacao de gente
    }
    expect(rajada(det, andar, LINK)).toEqual({ texto: LINK });
  });

  test('RN-291.01: Shift, Caps Lock, AltGr e Ctrl+Alt (o AltGr do Windows) nao quebram a rajada', () => {
    const { det, andar } = montar();
    for (const c of 'http://h/almoxarifado/lotes?') {
      det.tecla(ev('Shift'));
      det.tecla(ev('CapsLock'));
      det.tecla(ev('AltGraph'));
      det.tecla(ev(c, c === '/' ? { ctrlKey: true, altKey: true } : {}));
      andar(5);
    }
    expect(det.tecla(ev('Enter'))).toEqual({ texto: 'http://h/almoxarifado/lotes?' });
  });

  test('RN-291.01: Tab, Backspace, Ctrl+letra, Meta+letra, tecla segurada e composicao quebram a rajada', () => {
    const quebras = [
      ev('Tab'),
      ev('Backspace'),
      ev('ArrowLeft'),
      ev('Dead'),
      ev('v', { ctrlKey: true }),
      ev('v', { metaKey: true }),
      ev('a', { repeat: true }),
      ev('a', { isComposing: true }),
    ];
    for (const quebra of quebras) {
      const { det, andar } = montar();
      for (const c of LINK) {
        det.tecla(ev(c));
        andar(5);
      }
      det.tecla(quebra);
      expect({ quebra: quebra.key, r: det.tecla(ev('Enter')) }).toEqual({ quebra: quebra.key, r: null });
    }
  });

  test('RN-291.02: rajada que nao comeca por http e ignorada; HTTP (Caps Lock) conta', () => {
    const a = montar();
    expect(rajada(a.det, a.andar, '7891234567890')).toBeNull();
    const b = montar();
    expect(rajada(b.det, b.andar, 'xhttp://h/almoxarifado')).toBeNull();
    const c = montar();
    expect(rajada(c.det, c.andar, 'HTTP://H/ALMOXARIFADO')).toEqual({ texto: 'HTTP://H/ALMOXARIFADO' });
  });

  test('depois de devolver, o detector recomeca do zero (duas leituras seguidas)', () => {
    const { det, andar } = montar();
    expect(rajada(det, andar, LINK)).toEqual({ texto: LINK });
    andar(5);
    expect(det.tecla(ev('Enter'))).toBeNull(); // o segundo Enter nao repete a leitura
    andar(300);
    expect(rajada(det, andar, 'http://h/almoxarifado/materiais?material_id=3')).toEqual({
      texto: 'http://h/almoxarifado/materiais?material_id=3',
    });
  });
});

describe('criarDetectorDeRajada com o foco num campo (RN-291.03)', () => {
  let input;
  beforeEach(() => {
    input = document.createElement('input');
    document.body.appendChild(input);
  });
  afterEach(() => input.remove());

  test('a rajada digitada num campo nao e devolvida; a mesma no body e (metade positiva)', () => {
    const a = montar();
    expect(rajada(a.det, a.andar, LINK, 5, { target: input })).toBeNull();
    const b = montar();
    expect(rajada(b.det, b.andar, LINK)).toEqual({ texto: LINK });
  });

  test('tecla num campo no meio da rajada zera o que havia', () => {
    const { det, andar } = montar();
    for (const c of LINK) {
      det.tecla(ev(c));
      andar(5);
    }
    det.tecla(ev('x', { target: input }));
    andar(5);
    expect(det.tecla(ev('Enter'))).toBeNull();
  });

  test('o Enter num campo nunca fecha a rajada que veio de fora dele', () => {
    const { det, andar } = montar();
    for (const c of LINK) {
      det.tecla(ev(c));
      andar(5);
    }
    expect(det.tecla(ev('Enter', { target: input }))).toBeNull();
  });
});

describe('ehCampoDeDigitacao (RN-291.03)', () => {
  const criar = (html) => {
    const div = document.createElement('div');
    div.innerHTML = html;
    document.body.appendChild(div);
    return div.firstElementChild;
  };
  afterEach(() => {
    document.body.innerHTML = '';
  });

  test('campos onde se digita', () => {
    for (const html of [
      '<input>',
      '<input type="text">',
      '<input type="search">',
      '<input type="url">',
      '<input type="email">',
      '<input type="number">',
      '<input type="password">',
      '<input type="tel">',
      '<input type="date">',
      '<input type="text" readonly>',
      '<textarea></textarea>',
      '<select><option>a</option></select>',
      '<div contenteditable="true"></div>',
      '<div contenteditable=""></div>',
    ]) {
      expect({ html, campo: ehCampoDeDigitacao(criar(html)) }).toEqual({ html, campo: true });
    }
    // dentro de um editavel tambem
    const ed = criar('<div contenteditable="true"><p><b>x</b></p></div>');
    expect(ehCampoDeDigitacao(ed.querySelector('b'))).toBe(true);
  });

  test('o que nao e campo de digitacao', () => {
    for (const html of [
      '<button>Salvar</button>',
      '<input type="button">',
      '<input type="submit">',
      '<input type="reset">',
      '<input type="checkbox">',
      '<input type="radio">',
      '<input type="file">',
      '<input type="image">',
      '<input type="hidden">',
      '<input type="range">',
      '<input type="color">',
      '<a href="#">x</a>',
      '<div tabindex="0"></div>',
      '<div contenteditable="false"></div>',
    ]) {
      expect({ html, campo: ehCampoDeDigitacao(criar(html)) }).toEqual({ html, campo: false });
    }
    expect(ehCampoDeDigitacao(document.body)).toBe(false);
    expect(ehCampoDeDigitacao(null)).toBe(false);
    expect(ehCampoDeDigitacao(window)).toBe(false);
    expect(ehCampoDeDigitacao(document)).toBe(false);
  });
});

describe('criarDetectorDeRajada segura as teclas da rajada de link (RN-291.10)', () => {
  test('a partir do "http" cada caractere devolve segurar; antes, e sem http, nao', () => {
    const { det, andar } = montar();
    const r = [];
    for (const c of "http:/") {
      r.push(det.tecla(ev(c)));
      andar(5);
    }
    expect(r).toEqual([null, null, null, { segurar: true }, { segurar: true }, { segurar: true }]);
    // Shift no meio nao e segurado (nao produz nada) e nao quebra
    expect(det.tecla(ev("Shift"))).toBeNull();
    expect(det.tecla(ev("/"))).toEqual({ segurar: true });
    // codigo de barras sem http: nada segurado
    const b = montar();
    for (const c of "7891234567890") expect(b.det.tecla(ev(c))).toBeNull();
  });

  test('depois de uma pausa longa (mais de 500 ms) a rajada nova volta a nao segurar ate o http', () => {
    const { det, andar } = montar();
    for (const c of "http:") {
      det.tecla(ev(c));
      andar(5);
    }
    andar(501); // passou da pausa tolerada (RN-291.11)
    expect(det.tecla(ev("x"))).toBeNull();
  });

  test('num campo nada e segurado', () => {
    const input = document.createElement("input");
    document.body.appendChild(input);
    const { det, andar } = montar();
    const r = [];
    for (const c of "http:/") {
      r.push(det.tecla(ev(c, { target: input })));
      andar(5);
    }
    input.remove();
    expect(r.every((x) => x === null)).toBe(true);
  });
});

describe('haFormularioOuJanela (RN-291.08)', () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test('foco dentro de um form, ou janela aberta na tela', () => {
    document.body.innerHTML = '<form><input type="checkbox" id="c"><button id="b">Adicionar</button></form><button id="fora">x</button>';
    expect(haFormularioOuJanela(document.getElementById("c"))).toBe(true);
    expect(haFormularioOuJanela(document.getElementById("b"))).toBe(true);
    // metade negativa: fora do form e sem janela
    expect(haFormularioOuJanela(document.getElementById("fora"))).toBe(false);
    expect(haFormularioOuJanela(document.body)).toBe(false);
    for (const janela of ['<div role="dialog"></div>', '<div aria-modal="true"></div>', '<div class="almox-modal-overlay"></div>', '<div class="modal-overlay x"></div>']) {
      document.body.innerHTML = '<button id="fora">x</button>' + janela;
      expect({ janela, r: haFormularioOuJanela(document.body) }).toEqual({ janela, r: true });
      expect({ janela, r: haFormularioOuJanela(document.getElementById("fora")) }).toEqual({ janela, r: true });
    }
    // janela montada mas escondida nao conta (Fase 5, achado 4)
    for (const janela of ['<div class="almox-modal-overlay" style="display:none"></div>', '<div role="dialog" hidden></div>', '<div hidden><div aria-modal="true"></div></div>', '<div class="modal-overlay" style="visibility:hidden"></div>']) {
      document.body.innerHTML = '<button id="fora">x</button>' + janela;
      expect({ janela, r: haFormularioOuJanela(document.getElementById("fora")) }).toEqual({ janela, r: false });
    }
  });
});
