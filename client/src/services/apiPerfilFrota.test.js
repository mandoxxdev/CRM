/**
 * Etapa 356 (C22, RN-356.06) — o interceptor REAL de `services/api.js` vira o cabecalho X-Frota-Perfil (sucesso e erro) num evento
 * para o menu. O axios e mockado so na fabrica (`create`), molde apiSessaoEncerrada.test.js.
 */
import { EVENTO_PERFIL_FROTA, perfilFrotaDaResposta } from '../utils/perfilFrotaDoServidor';

const capturado = {};
jest.mock('axios', () => {
  const fn = jest.fn();
  fn.interceptors = {
    request: { use: jest.fn() },
    response: { use: jest.fn((ok, ko) => { capturado.ok = ok; capturado.ko = ko; }) },
  };
  return { __esModule: true, default: { create: () => fn, defaults: { headers: { common: {} } } } };
});

describe('RN-356.06 o interceptor avisa o perfil do Frota que o servidor aplicou', () => {
  let recebidos;
  const ouvir = (e) => recebidos.push(e.detail);
  beforeAll(() => { require('./api'); });
  beforeEach(() => { recebidos = []; window.addEventListener(EVENTO_PERFIL_FROTA, ouvir); });
  afterEach(() => window.removeEventListener(EVENTO_PERFIL_FROTA, ouvir));

  test('resposta 200 com o cabecalho -> evento com o perfil; a resposta passa intacta', () => {
    const resp = { status: 200, data: [1], headers: { 'x-frota-perfil': 'CONSULTA' } };
    expect(capturado.ok(resp)).toBe(resp);
    expect(recebidos).toEqual(['CONSULTA']);
  });

  test('o 403 do perfil tambem avisa (o erro continua rejeitado)', async () => {
    const erro = { response: { status: 403, data: { error: 'Sem permissão para esta operação' }, headers: { 'x-frota-perfil': 'MOTORISTA' } }, config: {} };
    await expect(capturado.ko(erro)).rejects.toBe(erro);
    expect(recebidos).toEqual(['MOTORISTA']);
  });

  test('sem o cabecalho (outro modulo) ou com valor estranho: nenhum evento — e a metade positiva com AxiosHeaders (get)', () => {
    capturado.ok({ status: 200, data: {}, headers: {} });
    capturado.ok({ status: 200, data: {}, headers: { 'x-frota-perfil': 'ROOT' } });
    expect(recebidos).toEqual([]);
    expect(perfilFrotaDaResposta({ headers: { get: (k) => (k === 'x-frota-perfil' ? 'ADMIN_FROTA' : undefined) } })).toBe('ADMIN_FROTA');
  });
});
