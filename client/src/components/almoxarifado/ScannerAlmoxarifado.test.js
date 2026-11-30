/**
 * Etapa 279 — o leitor de QR por USB na tela Scanner (RN-07 da feature 24; RN-279.01 a RN-279.04).
 *
 * O leitor USB e um teclado: digita o link da etiqueta no campo com foco e da Enter. Aqui a tela roda com
 * as pecas reais juntas — o ouvinte das maiusculas (Etapa 210), `corrigirCaixaDoLink`, `parseQrDestino` e o
 * roteador —; so a camera (`getUserMedia`), o decodificador (`jsqr`) e o `toast` sao falsos.
 *
 * Executar: cd client && CI=true npx react-scripts test ScannerAlmoxarifado --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import ScannerAlmoxarifado from './ScannerAlmoxarifado';
import { iniciarMaiusculasNosFormularios } from '../../utils/maiusculasNosFormularios';

jest.mock('jsqr', () => jest.fn(() => null));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn() },
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const AVISO_MAIUSCULAS =
  'O leitor mandou o link todo em maiúsculas (Caps Lock ligado ou leitor configurado assim). A tela abriu, mas confira o lote, a série ou o código, que podem não bater.';
const AVISO_INVERTIDA =
  'O leitor mandou o link com as letras invertidas (Caps Lock ligado?) e ele foi corrigido. Desligue o Caps Lock.';

/** Onde o roteador foi parar (o Scanner sai da tela quando navega). */
function Destino() {
  const loc = useLocation();
  return <div data-testid="destino">{loc.pathname + loc.search}</div>;
}

/** Simula o teclado/leitor: troca o valor pelo setter nativo e dispara o `input` (o que o ouvinte da 210 escuta). */
function digitar(el, valor) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, valor);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

/** O Enter que o leitor manda no fim: o submit do formulario do campo. */
function enter(el) {
  el.form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

describe('ScannerAlmoxarifado — leitor de QR por USB', () => {
  let host;
  let root;
  let pararTrilha;
  let mediaOriginal;
  let playOriginal;
  let matchMediaOriginal;

  const campo = () => host.querySelector('#leitor-qr');
  const destino = () => host.querySelector('[data-testid="destino"]');

  function comCamera() {
    pararTrilha = jest.fn();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: jest.fn(() => Promise.resolve({ getTracks: () => [{ stop: pararTrilha }] })) },
    });
  }

  function semCamera() {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined });
  }

  async function abrir(extra = null) {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/almoxarifado/scanner']}>
          {extra}
          <Routes>
            <Route path="/almoxarifado/scanner" element={<ScannerAlmoxarifado />} />
            <Route path="*" element={<Destino />} />
          </Routes>
        </MemoryRouter>
      );
    });
    // a permissao da camera e o play() resolvem em microtarefas
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  }

  beforeEach(() => {
    jest.clearAllMocks();
    mediaOriginal = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices');
    playOriginal = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = jest.fn(() => Promise.resolve());
    matchMediaOriginal = window.matchMedia;
    jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => ({}));
    delete window.matchMedia; // o jsdom nao tem; o teste de toque o cria
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    HTMLMediaElement.prototype.play = playOriginal;
    jest.restoreAllMocks();
    if (matchMediaOriginal) window.matchMedia = matchMediaOriginal;
    if (mediaOriginal) Object.defineProperty(navigator, 'mediaDevices', mediaOriginal);
    else delete navigator.mediaDevices;
  });

  test('RN-279.01: o campo "Leitor de QR" aparece com a camera ligada (lendo) e sem camera', async () => {
    comCamera();
    await abrir();
    expect(host.textContent).toContain('Lendo… centralize o QR na moldura.');
    expect(campo()).not.toBeNull();
    expect(host.querySelector('label[for="leitor-qr"]').textContent).toBe('Leitor de QR');
    expect(campo().getAttribute('placeholder')).toBe('Leia a etiqueta com o leitor ou cole o link do QR');
    act(() => root.unmount());

    semCamera();
    root = createRoot(host);
    await abrir();
    expect(host.textContent).toContain('Câmera indisponível');
    expect(host.textContent).toContain('ou use o campo do leitor acima.');
    expect(campo()).not.toBeNull();
  });

  test('RN-279.02: o campo recebe o foco ao abrir', async () => {
    comCamera();
    await abrir();
    expect(document.activeElement).toBe(campo());
  });

  test('RN-279.02: em aparelho de toque (celular) o foco nao e dado sozinho — o campo continua la', async () => {
    window.matchMedia = jest.fn((q) => ({ matches: q === '(pointer: coarse)', media: q }));
    comCamera();
    await abrir();
    expect(campo()).not.toBeNull();
    expect(document.activeElement).not.toBe(campo());
  });

  test('RN-279.03: o link digitado nao sobe para maiusculas (e um campo comum, no mesmo teste, sobe)', async () => {
    const desligar = iniciarMaiusculasNosFormularios(document);
    try {
      comCamera();
      await abrir(<input id="campo-comum" defaultValue="" />);
      const comum = host.querySelector('#campo-comum');
      act(() => digitar(comum, 'são joão'));
      expect(comum.value).toBe('SÃO JOÃO'); // a regra da 210 esta ligada

      const link = 'http://localhost:3000/almoxarifado/mapa?loc=5&codigo=A-01';
      act(() => digitar(campo(), link));
      expect(campo().value).toBe(link);
    } finally {
      desligar();
    }
  });

  test('RN-07: link de etiqueta + Enter abre a tela do item; ate a leitura a camera seguia ligada', async () => {
    comCamera();
    await abrir();
    act(() => digitar(campo(), 'http://localhost:3000/almoxarifado/lotes?material_id=3&aba=LOTES&lote=L1'));
    expect(pararTrilha).not.toHaveBeenCalled(); // digitar nao desliga a camera
    await act(async () => enter(campo()));
    expect(destino().textContent).toBe('/almoxarifado/lotes?material_id=3&aba=LOTES&lote=L1');
    expect(toast.warning).not.toHaveBeenCalled();
  });

  test('RN-07/RN-01: texto de fora so e exibido; o campo e limpo e volta a ter o foco', async () => {
    comCamera();
    await abrir();
    act(() => digitar(campo(), 'https://evil.com/x'));
    act(() => campo().blur());
    await act(async () => enter(campo()));
    expect(destino()).toBeNull();
    expect(host.textContent).toContain('Este QR não é uma etiqueta do almoxarifado');
    expect(host.querySelector('pre').textContent).toBe('https://evil.com/x');
    expect(campo().value).toBe('');
    expect(document.activeElement).toBe(campo());
  });

  test('RN-279.04: link todo em maiusculas abre a tela certa e avisa', async () => {
    comCamera();
    await abrir();
    act(() => digitar(campo(), 'HTTP://LOCALHOST:3000/ALMOXARIFADO/MAPA?LOC=5&CODIGO=A-01'));
    await act(async () => enter(campo()));
    expect(destino().textContent).toBe('/almoxarifado/mapa?loc=5&codigo=A-01');
    expect(toast.warning).toHaveBeenCalledWith(AVISO_MAIUSCULAS);
  });

  test('RN-279.04/RN-01: com as letras trocadas, fora do modulo continua sem navegar', async () => {
    comCamera();
    await abrir();
    act(() => digitar(campo(), 'HTTP://X.COM/ALMOXARIFADO-ADMIN/DUMP'));
    await act(async () => enter(campo()));
    expect(destino()).toBeNull();
    expect(host.textContent).toContain('Este QR não é uma etiqueta do almoxarifado');
    expect(toast.warning).not.toHaveBeenCalled();
  });

  test('RN-279.04: Caps Lock (letras invertidas) — o link volta exato, valores inclusive, e avisa', async () => {
    comCamera();
    await abrir();
    act(() => digitar(campo(), 'HTTP://LOCALHOST:3000/ALMOXARIFADO/LOTES?MATERIAL_ID=3&ABA=series&SERIE=sn-1x'));
    await act(async () => enter(campo()));
    expect(destino().textContent).toBe('/almoxarifado/lotes?material_id=3&aba=SERIES&serie=SN-1X');
    expect(toast.warning).toHaveBeenCalledWith(AVISO_INVERTIDA);
  });

  test('RN-279.01/.02: a permissao da camera chegando no meio da leitura nao troca o campo nem tira o foco', async () => {
    let liberar;
    pararTrilha = jest.fn();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: jest.fn(() => new Promise((ok) => { liberar = () => ok({ getTracks: () => [{ stop: pararTrilha }] }); })),
      },
    });
    await abrir();
    expect(host.textContent).toContain('Aguardando permissão da câmera');
    const antes = campo();
    expect(document.activeElement).toBe(antes);
    act(() => digitar(antes, 'http://localhost:3000/almox'));
    await act(async () => { liberar(); await Promise.resolve(); await Promise.resolve(); });
    expect(host.textContent).toContain('Lendo… centralize o QR na moldura.');
    expect(campo()).toBe(antes);
    expect(campo().value).toBe('http://localhost:3000/almox');
    expect(document.activeElement).toBe(antes);
  });

  test('RN-279.02: "Ler outro" devolve o foco ao campo (senao o Enter do leitor apertaria o botao)', async () => {
    comCamera();
    await abrir();
    act(() => digitar(campo(), 'texto solto'));
    await act(async () => enter(campo()));
    const lerOutro = [...host.querySelectorAll('button')].find((b) => b.textContent.includes('Ler outro'));
    act(() => lerOutro.focus());
    expect(document.activeElement).toBe(lerOutro);
    await act(async () => { lerOutro.click(); await Promise.resolve(); await Promise.resolve(); });
    expect(document.activeElement).toBe(campo());
  });

  test('RN-279.02: sem matchMedia (computador sem a API) o campo recebe o foco; sem camera tambem', async () => {
    semCamera();
    await abrir();
    expect(typeof window.matchMedia).toBe('undefined');
    expect(host.textContent).toContain('Câmera indisponível');
    expect(document.activeElement).toBe(campo());
  });

  /** Camera cuja permissao fica pendente; cada pedido guarda o seu `ok`/`nega` e a sua trilha. */
  function cameraPendente() {
    const pedidos = [];
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: jest.fn(() => new Promise((ok, nega) => {
          const stop = jest.fn();
          pedidos.push({ ok: () => ok({ getTracks: () => [{ stop }] }), nega: () => nega(new Error('negado')), stop });
        })),
      },
    });
    return pedidos;
  }

  const microtarefas = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); };

  test('Fase 5: leitura com a permissao pendente — a permissao chegando depois nao liga a camera nem apaga a leitura', async () => {
    const pedidos = cameraPendente();
    await abrir();
    act(() => digitar(campo(), 'https://evil.com/x'));
    await act(async () => enter(campo()));
    expect(host.querySelector('pre').textContent).toBe('https://evil.com/x');
    await act(async () => { pedidos[0].ok(); await microtarefas(); });
    expect(host.querySelector('pre')).not.toBeNull();
    expect(host.querySelector('pre').textContent).toBe('https://evil.com/x');
    expect(host.textContent).not.toContain('Lendo… centralize o QR na moldura.');
    expect(pedidos[0].stop).toHaveBeenCalled(); // o stream que chegou tarde foi desligado
  });

  test('Fase 5: leitura com a permissao pendente — a recusa chegando depois nao troca o painel por "Câmera indisponível"', async () => {
    const pedidos = cameraPendente();
    await abrir();
    act(() => digitar(campo(), 'https://evil.com/x'));
    await act(async () => enter(campo()));
    await act(async () => { pedidos[0].nega(); await microtarefas(); });
    expect(host.textContent).toContain('Este QR não é uma etiqueta do almoxarifado');
    expect(host.textContent).not.toContain('Câmera indisponível');
  });

  test('Fase 5: "Ler outro" com o primeiro pedido pendente — o primeiro stream e desligado, o segundo vale', async () => {
    const pedidos = cameraPendente();
    await abrir();
    act(() => digitar(campo(), 'https://evil.com/x'));
    await act(async () => enter(campo()));
    const lerOutro = [...host.querySelectorAll('button')].find((b) => b.textContent.includes('Ler outro'));
    await act(async () => { lerOutro.click(); await microtarefas(); });
    expect(pedidos).toHaveLength(2);
    await act(async () => { pedidos[1].ok(); pedidos[0].ok(); await microtarefas(); });
    expect(host.textContent).toContain('Lendo… centralize o QR na moldura.');
    expect(pedidos[0].stop).toHaveBeenCalled();
    expect(pedidos[1].stop).not.toHaveBeenCalled();
    act(() => root.unmount());
    root = createRoot(host);
    expect(pedidos[1].stop).toHaveBeenCalled(); // sair da tela desliga o que ficou
  });

  test('Fase 5: "Copiar" devolve o foco ao campo', async () => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: jest.fn(() => Promise.resolve()) } });
    try {
      comCamera();
      await abrir();
      act(() => digitar(campo(), 'texto solto'));
      await act(async () => enter(campo()));
      const copiar = [...host.querySelectorAll('button')].find((b) => b.textContent.includes('Copiar'));
      act(() => copiar.focus());
      expect(document.activeElement).toBe(copiar);
      await act(async () => { copiar.click(); await microtarefas(); });
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('texto solto');
      expect(document.activeElement).toBe(campo());
    } finally {
      delete navigator.clipboard;
    }
  });

  test('Fase 5: Enter com o campo vazio nao faz nada — a camera segue lendo — e o envio nunca recarrega a pagina', async () => {
    comCamera();
    await abrir();
    const envio = new Event('submit', { bubbles: true, cancelable: true });
    await act(async () => campo().form.dispatchEvent(envio));
    expect(envio.defaultPrevented).toBe(true);
    expect(host.textContent).toContain('Lendo… centralize o QR na moldura.');
    expect(host.querySelector('pre')).toBeNull();
    expect(pararTrilha).not.toHaveBeenCalled();
  });

  test('Fase 5: dois cliques em "Ler outro" — so o ultimo pedido vale, o outro stream e desligado', async () => {
    const pedidos = cameraPendente();
    await abrir();
    act(() => digitar(campo(), 'https://evil.com/x'));
    await act(async () => enter(campo()));
    const lerOutro = () => [...host.querySelectorAll('button')].find((b) => b.textContent.includes('Ler outro'));
    const botao = lerOutro();
    await act(async () => { botao.click(); botao.click(); await microtarefas(); });
    expect(pedidos).toHaveLength(3);
    await act(async () => { pedidos[1].ok(); pedidos[2].ok(); await microtarefas(); });
    expect(host.textContent).toContain('Lendo… centralize o QR na moldura.');
    expect(pedidos[1].stop).toHaveBeenCalled();
    expect(pedidos[2].stop).not.toHaveBeenCalled();
  });
});
