/**
 * Trocar a senha encerra as outras sessoes: o servidor recusa o token antigo com 401 `SENHA_TROCADA` e devolve o token novo a quem trocou
 * (`token_novo`). A tela guarda o token novo, repete o pedido que ja tinha saido com o antigo e, sem token novo, vai para o login com o
 * aviso proprio. O chat volta com o token novo na aba de quem trocou.
 */
const capturado = {};
const mockApi = jest.fn(() => Promise.resolve({ data: 'repetido' }));
jest.mock('axios', () => {
  mockApi.interceptors = {
    request: { use: jest.fn() },
    response: { use: jest.fn((ok, ko) => { capturado.ok = ok; capturado.ko = ko; }) },
  };
  return { __esModule: true, default: { create: () => mockApi, defaults: { headers: { common: {} } } } };
});
const criados = [];
jest.mock('socket.io-client', () => ({
  io: jest.fn((url, opts) => {
    const h = {};
    const s = { opts, connected: false, on: (ev, fn) => { (h[ev] = h[ev] || []).push(fn); return s; }, emit: jest.fn(), connect: jest.fn(), disconnect: jest.fn(),
      dispara: (ev, ...a) => (h[ev] || []).forEach((fn) => fn(...a)) };
    criados.push(s);
    return s;
  }),
}));

const INICIO = 'http://localhost/conta';
const tok = (id, sv) => `x.${btoa(JSON.stringify({ id, sv }))}.y`;
const VELHO = tok(3, 0); const NOVO = tok(3, 1);
const erro401 = (config) => ({ response: { status: 401, data: { error: 'A senha desta conta foi trocada. Entre de novo.', code: 'SENHA_TROCADA' } }, config });
const locOriginal = window.location;
let chat;
beforeAll(() => {
  delete window.location;
  window.location = { href: INICIO, hostname: 'localhost', protocol: 'http:', origin: 'http://localhost' };
  require('./api');
});
afterAll(() => { window.location = locOriginal; });
beforeEach(() => {
  jest.useFakeTimers();
  criados.length = 0; mockApi.mockClear(); mockApi.mockImplementation(() => Promise.resolve({ data: 'repetido' }));
  localStorage.setItem('token', VELHO); sessionStorage.setItem('token', VELHO); localStorage.setItem('user', '{"id":3}');
  window.location.href = INICIO;
  jest.isolateModules(() => { chat = require('./chatSocket'); });
});
afterEach(() => { jest.useRealTimers(); });
const passar = async (ms) => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); jest.advanceTimersByTime(ms); for (let i = 0; i < 5; i += 1) await Promise.resolve(); };

test('a resposta com token_novo troca o token guardado; as outras nao mexem', () => {
  capturado.ok({ data: { message: 'ok' } });
  expect(localStorage.getItem('token')).toBe(VELHO);
  const r = { data: { token_novo: NOVO } };
  expect(capturado.ok(r)).toBe(r);
  expect([localStorage.getItem('token'), sessionStorage.getItem('token')]).toEqual([NOVO, NOVO]);
});

test('o pedido que saiu com o token antigo e repetido uma vez com o novo, mesmo que o novo chegue logo depois', async () => {
  localStorage.setItem('token', NOVO);
  await expect(capturado.ko(erro401({ url: '/a', headers: { 'X-Auth-Token': VELHO } }))).resolves.toEqual({ data: 'repetido' });
  localStorage.setItem('token', VELHO);
  const p = capturado.ko(erro401({ url: '/b', headers: { 'X-Auth-Token': VELHO } }));
  await passar(300);
  localStorage.setItem('token', NOVO);
  await passar(1000);
  await expect(p).resolves.toEqual({ data: 'repetido' });
  expect(mockApi.mock.calls.map(([c]) => [c.url, c.__comTokenNovo])).toEqual([['/a', true], ['/b', true]]);
  expect(window.location.href).toBe(INICIO);
});

test('sem token novo: limpa e vai para o login com o aviso proprio; o repetido nao repete de novo', async () => {
  const e = erro401({ url: '/a', headers: { 'X-Auth-Token': VELHO } });
  const p = capturado.ko(e); const visto = expect(p).rejects.toBe(e);
  await passar(1100); await visto;
  expect([localStorage.getItem('token'), localStorage.getItem('user'), window.location.href]).toEqual([null, null, '/login?senha_trocada=1']);
  localStorage.setItem('token', NOVO);
  await expect(capturado.ko(erro401({ url: '/a', headers: { 'X-Auth-Token': VELHO }, __comTokenNovo: true }))).rejects.toBeTruthy();
  expect(mockApi).not.toHaveBeenCalled();
});

test('chat: aviso e recusa por senha trocada saem para o login; na aba de quem trocou o socket volta com o token novo', async () => {
  chat.connectChatSocket();
  criados[0].dispara('sessao_encerrada', { code: 'SENHA_TROCADA' });
  expect(window.location.href).toBe('/login?senha_trocada=1');

  localStorage.setItem('token', VELHO); window.location.href = INICIO;
  jest.isolateModules(() => { chat = require('./chatSocket'); });
  chat.joinConversa(8);
  const s = criados[criados.length - 1];
  localStorage.setItem('token', NOVO);
  s.dispara('disconnect', 'io server disconnect');
  await passar(1000);
  const novo = criados[criados.length - 1];
  expect(novo).not.toBe(s);
  expect(novo.opts.auth.token).toBe(NOVO);
  novo.dispara('connect');
  expect(novo.emit).toHaveBeenCalledWith('join_conversa', 8);
  expect(window.location.href).toBe(INICIO);
  // token de OUTRA pessoa na aba: este caminho nao recria nada
  const n = criados.length;
  localStorage.setItem('token', tok(4, 0));
  novo.dispara('disconnect', 'io server disconnect');
  await passar(1000);
  expect(criados.length).toBe(n);
});
