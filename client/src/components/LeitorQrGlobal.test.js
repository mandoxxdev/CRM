/**
 * Etapa 291 — o leitor de QR por USB em qualquer tela (RN-291.01 a RN-291.10).
 *
 * Integracao: o ouvinte real + `criarDetectorDeRajada` + `corrigirCaixaDoLink` + `parseQrDestino` + o roteador, sem mock
 * entre eles. Falsos so o `toast` e o usuario da sessao. O relogio e o dos fake timers (o detector usa `Date.now`).
 *
 * Executar: cd client && CI=true npx react-scripts test LeitorQrGlobal --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import LeitorQrGlobal, { AVISO_NAO_E_ETIQUETA, AVISO_FORMULARIO_OU_JANELA } from './LeitorQrGlobal';

jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn(), info: jest.fn() },
}));

let mockUsuario = { id: 1, nome: 'ALMOXARIFE' };
jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: mockUsuario }),
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const LINK = 'http://localhost:3000/almoxarifado/lotes?material_id=3&aba=LOTES&lote=L1';
const DESTINO = '/almoxarifado/lotes?material_id=3&aba=LOTES&lote=L1';
const AVISO_INVERTIDA =
  'O leitor mandou o link com as letras invertidas (Caps Lock ligado?) e ele foi corrigido. Desligue o Caps Lock.';

function Destino() {
  const loc = useLocation();
  return <div data-testid="destino">{loc.pathname + loc.search}</div>;
}

describe('LeitorQrGlobal — o leitor de QR por USB em qualquer tela', () => {
  let host;
  let root;
  let aoTeclarBotao;

  const destino = () => host.querySelector('[data-testid="destino"]').textContent;

  function montar({ comOuvinte = true, estrito = false, extra = null } = {}) {
    aoTeclarBotao = jest.fn();
    const arvore = (
      <MemoryRouter initialEntries={['/inicio']}>
        {comOuvinte && <LeitorQrGlobal />}
        <button type="button" id="salvar" onKeyDown={aoTeclarBotao}>
          Salvar
        </button>
        <input id="campo" />
        {extra}
        <Routes>
          <Route path="*" element={<Destino />} />
        </Routes>
      </MemoryRouter>
    );
    act(() => {
      root.render(estrito ? <React.StrictMode>{arvore}</React.StrictMode> : arvore);
    });
  }

  /** O leitor: uma tecla por caractere a `passo` ms e o Enter no fim. Devolve os eventos (para ler o defaultPrevented). */
  function ler(alvo, texto, passo = 5) {
    const eventos = [];
    act(() => {
      for (const c of texto) {
        const ev = new KeyboardEvent('keydown', { key: c, bubbles: true, cancelable: true });
        alvo.dispatchEvent(ev);
        eventos.push(ev);
        jest.advanceTimersByTime(passo);
      }
      const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      alvo.dispatchEvent(enter);
      eventos.push(enter);
    });
    return { teclas: eventos.slice(0, -1), enter: eventos[eventos.length - 1] };
  }

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockUsuario = { id: 1, nome: 'ALMOXARIFE' };
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    document.body.innerHTML = '';
    jest.useRealTimers();
  });

  test('RN-291.04: a rajada com o foco em lugar nenhum abre a etiqueta e o Enter e segurado', () => {
    montar();
    expect(destino()).toBe('/inicio');
    const { enter } = ler(document.body, LINK);
    expect(destino()).toBe(DESTINO);
    expect(enter.defaultPrevented).toBe(true);
    expect(toast.warning).not.toHaveBeenCalled();
    expect(toast.info).not.toHaveBeenCalled();
  });

  test('RN-291.04: com o foco num botao, o Enter do leitor nao chega ao botao (controle: sem o ouvinte, chega)', () => {
    montar();
    const botao = host.querySelector('#salvar');
    ler(botao, LINK);
    expect(destino()).toBe(DESTINO);
    // so as tres primeiras teclas (antes de saber que e um link) chegam ao botao; o resto e o Enter, nao (RN-291.10)
    expect(aoTeclarBotao.mock.calls.map(([e]) => e.key)).toEqual(['h', 't', 't']);
    // controle: a mesma leitura sem o ouvinte chega ao botao (o teste sabe falhar)
    act(() => root.unmount());
    root = createRoot(host);
    montar({ comOuvinte: false });
    ler(host.querySelector('#salvar'), LINK);
    expect(aoTeclarBotao).toHaveBeenCalled();
    expect(aoTeclarBotao.mock.calls.some(([e]) => e.key === 'Enter')).toBe(true);
    expect(destino()).toBe('/inicio');
  });

  test('RN-291.11: leitor com o Enter atrasado (100 ms) e foco num botao: abre, e o Enter nao chega ao botao (Fase 5)', () => {
    montar();
    const botao = host.querySelector('#salvar');
    let enter;
    act(() => {
      for (const c of LINK) {
        botao.dispatchEvent(new KeyboardEvent('keydown', { key: c, bubbles: true, cancelable: true }));
        jest.advanceTimersByTime(5);
      }
      jest.advanceTimersByTime(95);
      enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      botao.dispatchEvent(enter);
    });
    expect(destino()).toBe(DESTINO);
    expect(enter.defaultPrevented).toBe(true);
    expect(aoTeclarBotao.mock.calls.map(([e]) => e.key)).toEqual(['h', 't', 't']);
  });

  test('RN-291.10: as teclas da rajada a partir do http sao seguradas (a "/" do Firefox), as de antes nao', () => {
    montar();
    const { teclas } = ler(document.body, LINK);
    expect(teclas.slice(0, 3).map((e) => e.defaultPrevented)).toEqual([false, false, false]); // h t t
    expect(teclas.slice(3).every((e) => e.defaultPrevented)).toBe(true); // p : / / ...
  });

  test('RN-291.06: a mesma leitura devagar (90 ms, gente) nao abre e o Enter passa', () => {
    montar();
    const { enter } = ler(document.body, LINK, 90);
    expect(destino()).toBe('/inicio');
    expect(enter.defaultPrevented).toBe(false);
    expect(toast.info).not.toHaveBeenCalled();
  });

  test('RN-291.03: a rajada num campo fica no campo — nao abre, nao segura nada; no body abre (metade positiva)', () => {
    montar();
    const { teclas, enter } = ler(host.querySelector('#campo'), LINK);
    expect(destino()).toBe('/inicio');
    expect(enter.defaultPrevented).toBe(false);
    expect(teclas.some((e) => e.defaultPrevented)).toBe(false);
    expect(toast.info).not.toHaveBeenCalled();
    jest.advanceTimersByTime(500);
    ler(document.body, LINK);
    expect(destino()).toBe(DESTINO);
  });

  test('RN-291.04: Caps Lock (letras invertidas) abre o link corrigido e avisa com o texto da Etapa 279', () => {
    montar();
    const invertido = LINK.replace(/[A-Za-z]/g, (c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()));
    ler(document.body, invertido);
    expect(destino()).toBe(DESTINO);
    expect(toast.warning).toHaveBeenCalledTimes(1);
    expect(toast.warning).toHaveBeenCalledWith(AVISO_INVERTIDA);
  });

  test('RN-291.05: QR de outro site (ou fora do modulo) nao abre, segura o Enter e avisa', () => {
    expect(AVISO_NAO_E_ETIQUETA).toBe(
      'O leitor leu um QR que não é etiqueta do almoxarifado (ou o leitor está com o teclado configurado errado) — por segurança, nada foi aberto.'
    );
    montar();
    for (const texto of ['https://evil.com/phishing?x=1', 'http://h/almoxarifado-admin/x', 'httpÇ;;h;almoxarifado;mapa']) {
      toast.info.mockClear();
      const { enter } = ler(document.body, texto);
      jest.advanceTimersByTime(500);
      expect({ texto, destino: destino(), segurou: enter.defaultPrevented }).toEqual({ texto, destino: '/inicio', segurou: true });
      expect(toast.info).toHaveBeenCalledWith(AVISO_NAO_E_ETIQUETA);
    }
  });

  test('RN-291.02: rajada que nao comeca por http (codigo de barras) nao faz nada', () => {
    montar();
    const { enter } = ler(document.body, '7891234567890123');
    expect(destino()).toBe('/inicio');
    expect(enter.defaultPrevented).toBe(false);
    expect(toast.info).not.toHaveBeenCalled();
  });

  test('RN-291.08: foco num checkbox de formulario, ou janela aberta: nao abre, segura o Enter e avisa', () => {
    expect(AVISO_FORMULARIO_OU_JANELA).toBe(
      'Leitura do QR não aberta: há um formulário ou uma janela aberta nesta tela. Se a leitura era para um campo, clique nele e leia de novo.'
    );
    montar({
      extra: (
        <form>
          <input type="checkbox" id="marcar" />
        </form>
      ),
    });
    const { enter } = ler(host.querySelector('#marcar'), LINK);
    expect(destino()).toBe('/inicio');
    expect(enter.defaultPrevented).toBe(true);
    expect(toast.info).toHaveBeenCalledWith(AVISO_FORMULARIO_OU_JANELA);

    // janela aberta com o foco no body
    act(() => root.unmount());
    root = createRoot(host);
    toast.info.mockClear();
    montar({ extra: <div className="almox-modal-overlay"><div className="almox-modal">x</div></div> });
    jest.advanceTimersByTime(500);
    ler(document.body, LINK);
    expect(destino()).toBe('/inicio');
    expect(toast.info).toHaveBeenCalledWith(AVISO_FORMULARIO_OU_JANELA);
  });

  test('RN-291.09: sem usuario na sessao nada acontece (nem segura); com usuario abre (metade positiva)', () => {
    mockUsuario = null;
    montar();
    const { teclas, enter } = ler(document.body, LINK);
    expect(destino()).toBe('/inicio');
    expect(enter.defaultPrevented).toBe(false);
    expect(teclas.some((e) => e.defaultPrevented)).toBe(false);
    mockUsuario = { id: 1 };
    montar(); // re-render com o usuario: o ouvinte le o usuario por ref
    jest.advanceTimersByTime(500);
    ler(document.body, LINK);
    expect(destino()).toBe(DESTINO);
  });

  test('RN-291.07: no StrictMode (monta, desmonta, monta) e um ouvinte so: um aviso, uma navegacao; desmontado, nenhum', () => {
    montar({ estrito: true });
    const invertido = LINK.replace(/[A-Za-z]/g, (c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()));
    ler(document.body, invertido);
    expect(destino()).toBe(DESTINO);
    expect(toast.warning).toHaveBeenCalledTimes(1);
    // desmontado: o ouvinte saiu
    act(() => root.unmount());
    root = createRoot(host);
    act(() => root.render(<div />));
    toast.warning.mockClear();
    jest.advanceTimersByTime(500);
    const { enter } = ler(document.body, invertido);
    expect(toast.warning).not.toHaveBeenCalled();
    expect(enter.defaultPrevented).toBe(false);
  });

  test('duas leituras seguidas abrem as duas etiquetas, e o ouvinte sobrevive a troca de tela', () => {
    montar();
    ler(document.body, LINK);
    expect(destino()).toBe(DESTINO);
    jest.advanceTimersByTime(300);
    ler(document.body, 'http://localhost:3000/almoxarifado/mapa?loc=5&codigo=A-01');
    expect(destino()).toBe('/almoxarifado/mapa?loc=5&codigo=A-01');
  });
});
