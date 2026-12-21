/**
 * Etapa 178 (T2, RN-178.09) — Ficha de EPI por colaborador. Molde: posicaoClientePdf.test.js — o alvo e o DESCRITOR (o que vai em
 * qual coluna), e no renderizador so o que o descritor nao prova: a imagem da assinatura entra como PNG e o hash vai inteiro.
 * O jspdf e substituido por um gravador de chamadas (nao e fronteira HTTP — e o binario que nao se le em teste).
 *
 * Executar: cd client && CI=true npx react-scripts test src/utils/fichaEpiPdf --watchAll=false
 */
import { montarFichaEpi, gerarFichaEpiPdf } from './fichaEpiPdf';

const mockChamadas = [];
// Funcao comum, nao jest.fn: o CRA liga `resetMocks` e apagaria a implementacao antes de cada teste.
// Etapa 183 (Fase 5, M1): as MEDIDAS (getTextWidth, splitTextToSize e o setFontSize que as afeta) vao para um jsPDF REAL — a quebra por
// largura so se prova com a largura de verdade dos glifos (um gravador que devolve undefined esconderia o 'W' que sai da folha).
// As medicoes nao sao gravadas (o desenho e o que se confere); o setFontSize e, para a regua de margem saber a fonte de cada texto.
jest.mock('jspdf', () => {
  // Ao carregar, o jsPDF sonda o canvas do navegador; o jsdom nao tem e loga um console.error inofensivo — silenciado SO no carregamento.
  const erroOriginal = console.error;
  console.error = () => {};
  let JsPdfReal;
  try { ({ jsPDF: JsPdfReal } = jest.requireActual('jspdf')); } finally { console.error = erroOriginal; }
  return function JsPdfGravador() {
    const medidor = new JsPdfReal({ format: 'a4', orientation: 'portrait', unit: 'mm' });
    const soMedem = { getTextWidth: true, splitTextToSize: true };
    return new Proxy({}, {
      get: (_alvo, nome) => (...args) => {
        if (nome === 'setFontSize') medidor.setFontSize(...args);
        if (soMedem[nome]) return medidor[nome](...args);
        mockChamadas.push([nome, ...args]);
        return undefined;
      },
    });
  };
});

const HASH = 'ab'.repeat(32);
const COLABORADOR = { id: 7, nome: 'Maria Souza', matricula: 'M-100', setor: 'Caldeiraria', cpf_mascarado: '***.***.***-09', excluido: false };
const ENTREGA = {
  id: 1, numero: 'EPI-20261022-0001', criado_em: '2026-10-23T01:30:00.000Z', colaborador_id: 7, colaborador_nome: 'Maria Souza',
  matricula: 'M-100', material_id: 3, material_codigo: 'EPI-LUV-01', material_nome: 'Luva de vaqueta', ca_numero: '12345',
  ca_validade: '2027-03-31', quantidade: 2, tamanho: 'G', motivo: 'TROCA', entregue_por_nome: 'Joao Almoxarife',
  arquivo_url: '/api/uploads/almoxarifado/assinatura-epi-1.png?exp=1&sig=a', registro_sha256: HASH,
};

beforeEach(() => { mockChamadas.length = 0; });

test('o cabecalho traz nome, matricula, setor e CPF mascarado', () => {
  const doc = montarFichaEpi({ colaborador: COLABORADOR, entregas: [ENTREGA], geradoEm: '2026-10-22T12:00:00Z' });
  expect(doc.titulo).toBe('Ficha de EPI — Maria Souza');
  expect(doc.colaborador).toEqual({ nome: 'Maria Souza', matricula: 'M-100', setor: 'Caldeiraria', cpf: '***.***.***-09' });
  expect(doc.excluido).toBe(false);
  expect(doc.avisoExcluido).toBeNull();
  expect(doc.geradoEm).toBe('22/10/2026');
});

test('a linha da entrega: data no dia de Brasilia (22h30 de 22/10 nao vira 23/10), EPI, CA, validade, qtd, tamanho, motivo, quem', () => {
  const [l] = montarFichaEpi({ colaborador: COLABORADOR, entregas: [ENTREGA] }).linhas;
  expect(l).toEqual({
    id: 1,
    numero: 'EPI-20261022-0001',
    data: '22/10/2026',
    epi: 'EPI-LUV-01 — Luva de vaqueta',
    ca: '12345',
    validadeCa: '31/03/2027',
    quantidade: '2',
    tamanho: 'G',
    motivo: 'Troca',
    entreguePor: 'Joao Almoxarife',
    assinaturaUrl: '/api/uploads/almoxarifado/assinatura-epi-1.png?exp=1&sig=a',
    hash: HASH,
    // Etapa 183 (T1c, M3): +3 campos — mudanca de contrato intencional. ENTREGA nao tem a evidencia nova -> 'Não registrada'.
    matriculaConfirmada: 'Não registrada',
    aparelho: 'Não registrado',
    // Etapa 361 (RN-361.04): +3 campos da troca — mudanca de contrato intencional. ENTREGA sem dias de uso -> nada de troca.
    troca: null,
    trocaVencida: false,
    trocaTexto: null,
    // Etapa 362 (RN-362.04): +2 campos da devolucao — mudanca de contrato intencional. ENTREGA nao devolvida -> null.
    devolvidoEm: null,
    devolvidoEmParte: null,
    devolvidoTexto: null,
  });
});

test('opcionais vazios saem com travessao, e o CPF sem mascara (null) tambem', () => {
  const doc = montarFichaEpi({
    colaborador: { ...COLABORADOR, cpf_mascarado: null },
    entregas: [{ ...ENTREGA, tamanho: null, motivo: null }],
  });
  expect(doc.colaborador.cpf).toBe('—');
  expect(doc.linhas[0].tamanho).toBe('—');
  expect(doc.linhas[0].motivo).toBe('—');
});

test('colaborador excluido aparece marcado (snapshot da evidencia, emenda I2)', () => {
  const doc = montarFichaEpi({ colaborador: { ...COLABORADOR, excluido: true }, entregas: [ENTREGA] });
  expect(doc.excluido).toBe(true);
  expect(doc.avisoExcluido).toBe('Colaborador excluído do cadastro — dados da data da entrega');
});

test('sem entregas: lista vazia, nao quebra', () => {
  expect(montarFichaEpi({ colaborador: COLABORADOR, entregas: undefined }).linhas).toEqual([]);
});

test('gerarFichaEpiPdf: a assinatura entra como imagem PNG e o hash vai inteiro', async () => {
  const carregarImagem = jest.fn().mockResolvedValue('data:image/png;base64,AAAA');
  await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [ENTREGA] }, { carregarImagem });
  expect(carregarImagem).toHaveBeenCalledWith(ENTREGA.arquivo_url);
  const imagens = mockChamadas.filter(([n]) => n === 'addImage');
  expect(imagens).toHaveLength(1);
  expect(imagens[0][1]).toBe('data:image/png;base64,AAAA');
  expect(imagens[0][2]).toBe('PNG');
  const textos = mockChamadas.filter(([n]) => n === 'text').map(([, t]) => t);
  expect(textos.some((t) => String(t).includes(HASH))).toBe(true);
  expect(textos).toContain('Nome: Maria Souza    Matrícula: M-100');
  expect(mockChamadas.find(([n]) => n === 'save')[1]).toBe('ficha-epi-maria-souza.pdf');
});

test('gerarFichaEpiPdf: imagem que nao carrega vira aviso, nao derruba o PDF', async () => {
  const carregarImagem = jest.fn().mockResolvedValue(null);
  await gerarFichaEpiPdf({ colaborador: { ...COLABORADOR, excluido: true }, entregas: [ENTREGA] }, { carregarImagem });
  expect(mockChamadas.filter(([n]) => n === 'addImage')).toHaveLength(0);
  const textos = mockChamadas.filter(([n]) => n === 'text').map(([, t]) => t);
  expect(textos).toContain('(imagem da assinatura indisponível)');
  expect(textos).toContain('Colaborador excluído do cadastro — dados da data da entrega');
});

// Etapa 183 (T1c) — o descritor ganha a confirmacao por matricula e o aparelho de cada entrega (lidos da evidencia do ato).
const UA_200 = `Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) ${'x'.repeat(200)}`.slice(0, 200);

test('[RN-183.03] confirmado com a matricula DA ENTREGA (M-100), nao a do cadastro de hoje (M-200)', () => {
  const doc = montarFichaEpi({ colaborador: { ...COLABORADOR, matricula: 'M-200' }, entregas: [{ ...ENTREGA, confirmado_por_matricula: 1 }] });
  expect(doc.colaborador.matricula).toBe('M-200');
  expect(doc.linhas[0].matriculaConfirmada).toBe('Sim — digitou M-100 (confere com o cadastro)');
});

test('[RN-183.03] flag null, 0 ou ausente -> "Não registrada"; flag 1 com matricula vazia -> "Sim"', () => {
  const comFlag = (extra) => montarFichaEpi({ colaborador: COLABORADOR, entregas: [{ ...ENTREGA, ...extra }] }).linhas[0].matriculaConfirmada;
  expect(comFlag({ confirmado_por_matricula: null })).toBe('Não registrada');
  expect(comFlag({ confirmado_por_matricula: 0 })).toBe('Não registrada');
  expect(comFlag({})).toBe('Não registrada');
  expect(comFlag({ confirmado_por_matricula: 1, matricula: '' })).toBe('Sim');
});

test('[RN-183.04] aparelho literal (aparado) — a quebra em linhas e do desenho, por largura (Fase 5, M1)', () => {
  expect(UA_200).toHaveLength(200);
  const [l] = montarFichaEpi({ colaborador: COLABORADOR, entregas: [{ ...ENTREGA, user_agent: `  ${UA_200}  ` }] }).linhas;
  expect(l.aparelho).toBe(UA_200);
  expect(l).not.toHaveProperty('linhasAparelho');
});

test('[RN-183.05] sem user_agent (null ou so espacos) -> "Não registrado", tambem como linha unica', () => {
  for (const ua of [null, undefined, '   ']) {
    const [l] = montarFichaEpi({ colaborador: COLABORADOR, entregas: [{ ...ENTREGA, user_agent: ua }] }).linhas;
    expect(l.aparelho).toBe('Não registrado');
  }
});

// Etapa 183 (T2) — o PDF desenha as duas linhas novas depois do hash (fonte 7, passo de 3 mm; aparelho recuado,
// quebrado por largura desde a Fase 5).
const ROTULO_CONFIRMACAO = 'Matrícula confirmada pelo colaborador: ';
const textosDoPdf = () => mockChamadas.filter(([n]) => n === 'text').map(([, t]) => String(t));

test('[RN-183.03] o PDF imprime a confirmacao da entrega e nenhum texto com a flag crua ("Matrícula ...: 1")', async () => {
  const carregarImagem = jest.fn().mockResolvedValue('data:image/png;base64,AAAA');
  await gerarFichaEpiPdf({ colaborador: { ...COLABORADOR, matricula: 'M-200' },
    entregas: [{ ...ENTREGA, confirmado_por_matricula: 1 }] }, { carregarImagem });
  const textos = textosDoPdf();
  expect(textos).toContain(`${ROTULO_CONFIRMACAO}Sim — digitou M-100 (confere com o cadastro)`);
  expect(textos.filter((t) => /Matr[ií]cula[^:]*:\s*1\b/.test(t))).toEqual([]);
  expect(textos.filter((t) => /:\s*1$/.test(t))).toEqual([]);
});

test('[RN-183.04] o aparelho longo sai com rotulo na 1a linha e o resto recuado, sem rotulo; a juncao e o texto inteiro', async () => {
  const carregarImagem = jest.fn().mockResolvedValue('data:image/png;base64,AAAA');
  await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [{ ...ENTREGA, user_agent: UA_200 }] }, { carregarImagem });
  const textos = mockChamadas.filter(([n]) => n === 'text');
  const i = textos.findIndex(([, t]) => String(t).startsWith('Aparelho: '));
  expect(i).toBeGreaterThan(-1);
  const seguintes = [];
  for (let k = i + 1; k < textos.length && textos[k][2] === 14 + 14; k += 1) seguintes.push(textos[k]); // recuo M + 14
  expect(seguintes.length).toBeGreaterThan(0);
  expect(String(textos[i][1]).slice('Aparelho: '.length) + seguintes.map(([, t]) => t).join('')).toBe(UA_200);
  seguintes.forEach(([, , , y], k) => expect(y).toBe(textos[i][3] + 3 * (k + 1))); // passo de 3 mm
});

test('[RN-183.05] entrega antiga (sem evidencia nova) -> as duas linhas, com "Não registrada" e "Não registrado"', async () => {
  const carregarImagem = jest.fn().mockResolvedValue('data:image/png;base64,AAAA');
  await gerarFichaEpiPdf({ colaborador: COLABORADOR,
    entregas: [{ ...ENTREGA, id: 2, confirmado_por_matricula: 1, user_agent: 'Tablet-Almox/2.1 (Android)' },
      { ...ENTREGA, user_agent: null, confirmado_por_matricula: null }] }, { carregarImagem });
  const textos = textosDoPdf();
  expect(textos).toContain(`${ROTULO_CONFIRMACAO}Não registrada`);
  expect(textos).toContain('Aparelho: Não registrado');
  expect(textos).toContain(`${ROTULO_CONFIRMACAO}Sim — digitou M-100 (confere com o cadastro)`);
  expect(textos).toContain('Aparelho: Tablet-Almox/2.1 (Android)');
});

// I2: a regua olha TODO y de text/line e o FUNDO da imagem (y + h). Casos: (a) a montagem que poe uma entrega de 3 linhas de aparelho
// comecando em y = 245 (6 sem imagem e aparelho curto = 6 x 25; 1 com imagem e 2 linhas = 45; a 1a comeca em 50) — com o limiar 245
// ela desenhava ate 288 (Fase 5: a altura agora e medida antes, e a quebra por largura da 4 linhas ao "w" de 300); (b) 8 entregas de aparelho de 300 caracteres com imagem; (c) as mesmas, sem imagem.
const conferirRodape = () => {
  const fora = [];
  for (const c of mockChamadas) {
    if (c[0] === 'text' && c[3] > 287) fora.push(['text', c[3], c[1]]);
    if (c[0] === 'line' && (c[2] > 287 || c[4] > 287)) fora.push(['line', c[2], c[4]]);
    if (c[0] === 'addImage' && c[4] + c[6] > 287) fora.push(['addImage', c[4], c[4] + c[6]]);
  }
  return fora;
};
const SEM_IMG = (i) => `/api/uploads/almoxarifado/sem-${i}.png`;
const carregarSoComImagem = async (url) => (String(url).includes('/sem-') ? null : 'data:image/png;base64,AAAA');

test('[RN-183.08] (a) entrega mais alta comecando em 245 -> nenhum text/line/addImage passa de 287 mm', async () => {
  const entregas = [
    ...Array.from({ length: 6 }, (_, i) => ({ ...ENTREGA, id: 10 + i, arquivo_url: SEM_IMG(i), user_agent: 'curto' })),
    { ...ENTREGA, id: 20, user_agent: 'z'.repeat(200) },
    { ...ENTREGA, id: 21, user_agent: 'w'.repeat(300) },
  ];
  await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas }, { carregarImagem: carregarSoComImagem });
  // a montagem e a que o teste diz: a divisoria da 7a entrega em 240 (200 + 40) -> a 8a comeca em 245
  expect(mockChamadas.filter(([n]) => n === 'addImage')).toHaveLength(2);
  expect(mockChamadas.filter(([n, , y1]) => n === 'line' && y1 === 240)).toHaveLength(1);
  expect(conferirRodape()).toEqual([]);
});

test('[RN-183.08] (b, c) 8 entregas de aparelho com 300 caracteres, com e sem imagem -> nada passa de 287 mm', async () => {
  for (const comImagem of [true, false]) {
    mockChamadas.length = 0;
    const entregas = Array.from({ length: 8 }, (_, i) => ({ ...ENTREGA, id: 30 + i, user_agent: 'q'.repeat(300),
      arquivo_url: comImagem ? ENTREGA.arquivo_url : SEM_IMG(i) }));
    await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas }, { carregarImagem: carregarSoComImagem });
    expect(conferirRodape()).toEqual([]);
  }
});

// Etapa 183 (T4, I3) — a fixture e o corpo REAL de GET /epi/ficha/:id, gravado pelo teste do servidor
// (server/tests/api/epiFichaConfirmacaoIntegracao.api.test.js, CRM_GRAVAR_FIXTURE=1), que tambem confere SEMPRE que as chaves dela sao
// as da resposta real. Se o servidor renomear `user_agent` ou `confirmado_por_matricula`, um dos dois lados cai.
test('[RN-183.01/03/04, integracao com o servidor] a ficha REAL da rota sai com "Sim — digitou M-100" e o aparelho do tablet', async () => {
  // eslint-disable-next-line global-require
  const fichaDaRota = require('./__fixtures__/fichaEpi.rota.json');
  const [l] = montarFichaEpi(fichaDaRota).linhas;
  expect(l.matriculaConfirmada).toBe('Sim — digitou M-100 (confere com o cadastro)');
  // Fase 5 (M2): o aparelho do servidor e um User-Agent real e longo (197 caracteres) — conferido INTEIRO, no descritor e no PDF.
  const UA_DO_TABLET = 'Mozilla/5.0 (Linux; Android 14; SM-X210 Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) '
    + 'Version/4.0 Chrome/129.0.6668.100 Safari/537.36 Tablet-Almox/2.1 (Android; GMP Industriais)';
  expect(l.aparelho).toBe(UA_DO_TABLET);
  await gerarFichaEpiPdf(fichaDaRota, { carregarImagem: async () => 'data:image/png;base64,AAAA' });
  const textos = textosDoPdf();
  expect(textos).toContain(`${ROTULO_CONFIRMACAO}Sim — digitou M-100 (confere com o cadastro)`);
  const linhas = linhasDoAparelho(mockChamadas.filter(([n]) => n === 'text'));
  expect(linhas.length).toBeGreaterThan(1);
  expect(linhas.join('')).toBe(UA_DO_TABLET);
  expect(textosFora()).toEqual([]);
});

// Etapa 183, Fase 5 (M1): a quebra era por CONTAGEM (110 caracteres) — 300 'W' na fonte 7 iam ate 283 mm (a folha tem 210). A regua
// mede cada texto com o jsPDF REAL, na fonte em que foi desenhado: x + largura <= 196 (margem direita).
// Etapa 185 (RN-185.06): a regua olhava SO a fonte 7; agora e TODA chamada text, em qualquer fonte (14 do titulo, 9 da tabela, 7 da
// evidencia) — a `textosForaDaFolha`. Os testes da 183 continuam chamando `textosFora`, que passou a ser ela.
const MARGEM_DIREITA = 196;
const novoMedidor = () => {
  // eslint-disable-next-line global-require
  const { jsPDF: JsPdfReal } = jest.requireActual('jspdf');
  return new JsPdfReal({ format: 'a4', orientation: 'portrait', unit: 'mm' });
};
const textosForaDaFolha = () => {
  const medidor = novoMedidor();
  let fonte = 16;
  const fora = [];
  for (const [nome, ...args] of mockChamadas) {
    if (nome === 'setFontSize') fonte = args[0];
    if (nome === 'text') {
      medidor.setFontSize(fonte);
      const fim = args[1] + medidor.getTextWidth(String(args[0]));
      if (fim > MARGEM_DIREITA + 1e-6) fora.push([String(args[0]).slice(0, 30), fonte, Number(fim.toFixed(1))]);
    }
  }
  return fora;
};
const textosFora = textosForaDaFolha;
const MATRICULA_88 = 'MATRICULA-MUITO-LONGA-'.repeat(4);
const linhasDoAparelho = (textos) => {
  const i = textos.findIndex(([, t]) => String(t).startsWith('Aparelho: '));
  const out = [String(textos[i][1]).slice('Aparelho: '.length)];
  for (let k = i + 1; k < textos.length && textos[k][2] === 14 + 14; k += 1) out.push(String(textos[k][1]));
  return out;
};

test('[Fase 5 M1] UA de 300 "W" e matricula de 88 caracteres: nenhuma linha da evidencia passa da margem; a juncao e o texto inteiro', async () => {
  const UA_W = 'W'.repeat(300);
  await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [{ ...ENTREGA, confirmado_por_matricula: 1, matricula: MATRICULA_88,
    user_agent: UA_W }] }, { carregarImagem: async () => 'data:image/png;base64,AAAA' });
  const textos = mockChamadas.filter(([n]) => n === 'text');
  expect(textos.length).toBeGreaterThan(5); // metade positiva: houve desenho
  expect(textosFora()).toEqual([]);
  const linhas = linhasDoAparelho(textos);
  expect(linhas.length).toBeGreaterThan(3); // 300 'W' nao cabem em 3 linhas de largura util
  expect(linhas.join('')).toBe(UA_W);
  // a confirmacao inteira, quebrada por palavra: a juncao (com espaco) e a frase do molde
  const iConf = textos.findIndex(([, t]) => String(t).startsWith(ROTULO_CONFIRMACAO));
  const conf = [];
  for (let k = iConf; !String(textos[k][1]).startsWith('Aparelho: '); k += 1) conf.push(String(textos[k][1]));
  expect(conf.length).toBeGreaterThan(1);
  expect(conf.join(' ').replace(/\s+/g, ' ')).toBe(`${ROTULO_CONFIRMACAO}Sim — digitou ${MATRICULA_88} (confere com o cadastro)`);
});

test('[Fase 5 M1] o pior caso (8 entregas de 300 "W" e matricula larga, com e sem imagem) nao passa do rodape nem da margem', async () => {
  for (const comImagem of [true, false]) {
    mockChamadas.length = 0;
    const entregas = Array.from({ length: 8 }, (_, i) => ({ ...ENTREGA, id: 40 + i, user_agent: 'W'.repeat(300),
      confirmado_por_matricula: 1, matricula: MATRICULA_88, arquivo_url: comImagem ? ENTREGA.arquivo_url : SEM_IMG(i) }));
    await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas }, { carregarImagem: carregarSoComImagem });
    expect(mockChamadas.filter(([n]) => n === 'addPage').length).toBeGreaterThan(0); // metade positiva: houve quebra de pagina
    expect(conferirRodape()).toEqual([]);
    expect(textosFora()).toEqual([]);
  }
});

// Etapa 183, Fase 5 (M3): a assinatura comeca ABAIXO da ultima linha de texto da sua entrega (desenhada por cima, ela cobriria o aparelho).
test('[Fase 5 M3] a imagem da assinatura comeca abaixo da ultima linha de texto da entrega', async () => {
  await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [{ ...ENTREGA, user_agent: UA_200, confirmado_por_matricula: 1 },
    { ...ENTREGA, id: 2, user_agent: 'W'.repeat(300) }] }, { carregarImagem: async () => 'data:image/png;base64,AAAA' });
  let ultimoTexto = null;
  const conferidas = [];
  for (const [nome, ...args] of mockChamadas) {
    if (nome === 'text') ultimoTexto = args[2];
    if (nome === 'line') ultimoTexto = null;
    if (nome === 'addImage') conferidas.push([args[3], ultimoTexto]);
  }
  expect(conferidas).toHaveLength(2);
  conferidas.forEach(([yImagem, yTexto]) => {
    expect(yTexto).not.toBeNull();
    expect(yImagem).toBeGreaterThan(yTexto);
  });
});

// Fase 5 (M1): com a quebra por largura a entrega pode ser MAIS alta que a de 3 linhas que o limiar fixo (y > 235) supunha. Montagem:
// 2 entregas curtas com imagem (42 cada) + 4 sem imagem (25 cada) poem a 7a em y = 234 (<= 235: o limiar antigo deixava comecar aqui);
// ela tem matricula e aparelho de 300 'W' (4+ linhas cada) e imagem — mais de 53 mm, entao so cabe na pagina seguinte.
test('[Fase 5 M1] entrega mais alta que o limiar antigo supunha, comecando em 234 -> vai para a pagina seguinte, nada passa de 287', async () => {
  const entregas = [
    ...Array.from({ length: 2 }, (_, i) => ({ ...ENTREGA, id: 50 + i, user_agent: 'curto' })),
    ...Array.from({ length: 4 }, (_, i) => ({ ...ENTREGA, id: 60 + i, arquivo_url: SEM_IMG(i), user_agent: 'curto' })),
    { ...ENTREGA, id: 70, confirmado_por_matricula: 1, matricula: 'W'.repeat(300), user_agent: 'W'.repeat(300) },
  ];
  await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas }, { carregarImagem: carregarSoComImagem });
  // a montagem e a que o teste diz: a divisoria da 6a entrega em 229 -> a 7a comeca em 234
  expect(mockChamadas.filter(([n, , y1]) => n === 'line' && y1 === 229)).toHaveLength(1);
  expect(conferirRodape()).toEqual([]); // a regua do rodape vem ANTES da contagem de paginas: e ela que o controle do limiar tem de derrubar
  expect(textosFora()).toEqual([]);
  expect(mockChamadas.filter(([n]) => n === 'addPage')).toHaveLength(1);
});

// ---------------------------------------------------------------------------------------------------------------------------------
// Etapa 185 (T1, B1208/B1215/B1216) — a linha da entrega quebra por LARGURA. Antes, cada celula era cortada por CONTAGEM de letras, em
// uma linha so: "Joao Almoxarife" ia a 198,6 mm (margem 196), "Primeira entrega" saia "Primeira entreg", o EPI de 70 letras perdia 34.
// As colunas sao LITERAIS aqui: e o contrato do plano — se o codigo mudar o layout sem mudar o plano, o teste tem de cair.
const COLUNAS_FICHA = [14, 32, 82, 102, 121, 131, 143, 168];
const CABECALHO_FICHA = ['Data', 'EPI', 'CA', 'Validade CA', 'Qtd', 'Tam.', 'Motivo', 'Entregue por'];
const limiteDaColuna = (i) => (i < 7 ? COLUNAS_FICHA[i + 1] - 1 : MARGEM_DIREITA); // folga de 1 mm antes da proxima coluna

// Emenda I1 da Fase 2: as celulas sao reconhecidas pela ORDEM das chamadas, nao por y (na pagina 2 o cabecalho esta em 18, abaixo do y
// do da pagina 1) nem so por x (o aviso "(imagem da assinatura indisponível)" sai em x = 14, a coluna Data). As celulas de uma entrega
// sao os text de fonte 9 entre a ultima `line` (o sublinhado do cabecalho ou a divisoria anterior) e o primeiro text de fonte 7 seguinte
// (o hash, "Entrega … registro"). O cabecalho da tabela sao os 8 text imediatamente antes da `line` que o sublinha. Uma funcao so,
// para as duas reguas.
const recortarTabela = () => {
  let fonte = 16;
  let pagina = 1;
  const cabecalhos = [];
  const entregas = [];
  let desdeALinha = []; // text de qualquer fonte desde a ultima line
  let aberto = null; // celulas da entrega em curso (null = nenhuma line ainda, ou ja fechada pelo hash)
  for (const [nome, ...args] of mockChamadas) {
    if (nome === 'setFontSize') fonte = args[0];
    else if (nome === 'addPage') pagina += 1;
    else if (nome === 'line') {
      const ultimos = desdeALinha.slice(-8);
      if (ultimos.length === 8 && ultimos.every((c, i) => c.t === CABECALHO_FICHA[i])) {
        cabecalhos.push({ pagina, linhaY: args[1], textos: ultimos });
      }
      desdeALinha = [];
      aberto = [];
    } else if (nome === 'text') {
      const c = { t: String(args[0]), x: args[1], y: args[2], fonte, pagina };
      desdeALinha.push(c);
      if (aberto && fonte === 7) {
        if (aberto.length) entregas.push({ celulas: aberto, hash: c });
        aberto = null;
      } else if (aberto && fonte === 9) aberto.push(c);
    }
  }
  return { cabecalhos, entregas };
};
// As linhas desenhadas de cada coluna (na ordem de COLUNAS_FICHA) da k-esima entrega.
const celulasDaEntrega = (k) => {
  const { celulas } = recortarTabela().entregas[k];
  return COLUNAS_FICHA.map((x) => celulas.filter((c) => c.x === x).map((c) => c.t));
};
// Toda celula (e todo titulo do cabecalho da tabela) que termina depois do limite da coluna, medida na fonte gravada; ou fora das colunas.
const celulasInvasoras = () => {
  const medidor = novoMedidor();
  const { cabecalhos, entregas } = recortarTabela();
  const fora = [];
  [...cabecalhos.flatMap((c) => c.textos), ...entregas.flatMap((e) => e.celulas)].forEach((c) => {
    const i = COLUNAS_FICHA.indexOf(c.x);
    if (i < 0) { fora.push([c.t.slice(0, 30), c.x, 'fora das colunas']); return; }
    medidor.setFontSize(c.fonte);
    const fim = c.x + medidor.getTextWidth(c.t);
    if (fim > limiteDaColuna(i) + 1e-6) fora.push([c.t.slice(0, 30), c.x, Number(fim.toFixed(2)), limiteDaColuna(i)]);
  });
  return fora;
};
const textosDoDescritor = (l) => [l.data, l.epi, l.ca, l.validadeCa, l.quantidade, l.tamanho, l.motivo, l.entreguePor];
const semEspaco = (s) => String(s).replace(/\s/g, '');

const LONGA = {
  ...ENTREGA, id: 80, entregue_por_nome: 'Maria Aparecida dos Santos Oliveira',
  material_codigo: 'EPI-MASC-SOLDA-07', material_nome: 'Mascara de solda automatica escurecimento DIN 9-13 com regulagem',
  ca_numero: 'W'.repeat(20), tamanho: 'Tamanho especial XGG',
};
const comImagem = async () => 'data:image/png;base64,AAAA';

test('[RN-185.01] celulas longas quebram em linhas: nenhuma passa da coluna seguinte (folga de 1 mm) nem da margem', async () => {
  await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [LONGA] }, { carregarImagem: comImagem });
  expect(celulasInvasoras()).toEqual([]);
  // metade positiva: houve quebra de verdade (a regua viu varias linhas)
  const colunas = celulasDaEntrega(0);
  expect(colunas[7]).toHaveLength(2);
  expect(colunas[7].join(' ')).toBe('Maria Aparecida dos Santos Oliveira');
  expect(colunas[1].length).toBeGreaterThanOrEqual(2);
  expect(textosForaDaFolha()).toEqual([]);
});

test('[RN-185.02] nenhuma letra e perdida: a juncao das linhas de cada celula e o texto do descritor; "Primeira entrega" inteiro', async () => {
  const doc = await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [LONGA, { ...ENTREGA, id: 81, motivo: 'PRIMEIRA_ENTREGA' }] },
    { carregarImagem: comImagem });
  expect(doc.linhas[1].motivo).toBe('Primeira entrega');
  [0, 1].forEach((k) => {
    const colunas = celulasDaEntrega(k);
    textosDoDescritor(doc.linhas[k]).forEach((texto, i) => expect([i, semEspaco(colunas[i].join(''))]).toEqual([i, semEspaco(texto)]));
  });
  expect(textosDoPdf()).toContain('Primeira entrega');
});

// Fase 5 da 185: a emenda M1 (aparar a direita cada linha da celula) nao tinha teste — tirar o aparar deixava a suite verde. Quando a
// palavra seguinte e maior que a coluna e e partida, o splitTextToSize devolve a linha com espaco no fim; medido cru, esse espaco passa
// da coluna. Caso achado por sonda: o EPI "EPI-MASC-SOLDA-07 — Mascara " + 18 W da 'EPI-MASC-SOLDA-07 — Mascara ' a 49,47 mm (util 49).
test('[Fase 5 da 185, emenda M1] linha partida antes de palavra longa sai aparada: nenhuma celula termina em espaco nem passa da coluna', async () => {
  const material = { material_codigo: 'EPI-MASC-SOLDA-07', material_nome: `Mascara ${'W'.repeat(18)}` };
  // metade positiva: o caso exercita a M1 — cru, o jsPDF devolve uma linha com espaco final que passa do util da coluna EPI
  const medidor = novoMedidor();
  medidor.setFontSize(9);
  const cruas = medidor.splitTextToSize(`${material.material_codigo} — ${material.material_nome}`, limiteDaColuna(1) - COLUNAS_FICHA[1]);
  expect(cruas.some((l) => /\s$/.test(l) && medidor.getTextWidth(l) > limiteDaColuna(1) - COLUNAS_FICHA[1])).toBe(true);

  await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [{ ...ENTREGA, ...material }] }, { carregarImagem: comImagem });
  const { entregas } = recortarTabela();
  const comEspacoNoFim = entregas.flatMap((e) => e.celulas).filter((c) => /\s$/.test(c.t)).map((c) => [c.x, c.t]);
  expect(comEspacoNoFim).toEqual([]);
  expect(celulasInvasoras()).toEqual([]);
  expect(celulasDaEntrega(0)[1].length).toBeGreaterThanOrEqual(2);
});

test('[RN-185.03] colunas novas; os textos comuns cabem em UMA linha por celula; nada de fonte 9 em x = 28', async () => {
  for (const motivo of ['TROCA', 'PRIMEIRA_ENTREGA']) {
    mockChamadas.length = 0;
    await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [{ ...ENTREGA, motivo, ca_numero: '45.678/2024', quantidade: 99999 }] },
      { carregarImagem: comImagem });
    const { cabecalhos, entregas } = recortarTabela();
    // cada celula e UM text (com as colunas antigas, "Joao Almoxarife" e "Primeira entrega" virariam 2) — antes da conferencia dos x
    expect(entregas[0].celulas.map((c) => c.t)).toEqual(['22/10/2026', 'EPI-LUV-01 — Luva de vaqueta', '45.678/2024', '31/03/2027',
      '99999', 'G', motivo === 'TROCA' ? 'Troca' : 'Primeira entrega', 'Joao Almoxarife']);
    expect(cabecalhos).toHaveLength(1);
    expect(cabecalhos[0].textos.map((c) => c.x)).toEqual(COLUNAS_FICHA);
    expect(entregas[0].celulas.map((c) => c.x)).toEqual(COLUNAS_FICHA);
    let fonte = 16;
    const em28 = [];
    for (const [nome, ...args] of mockChamadas) {
      if (nome === 'setFontSize') fonte = args[0];
      if (nome === 'text' && fonte === 9 && args[1] === 28) em28.push(args[0]);
    }
    expect(em28).toEqual([]);
  }
});

test('[RN-185.04] a linha cresce: a altura conta a celula mais alta — a 7a, comecando em 234, vai para a pagina seguinte', async () => {
  const entregas = [
    ...Array.from({ length: 2 }, (_, i) => ({ ...ENTREGA, id: 50 + i, user_agent: 'curto' })),
    ...Array.from({ length: 4 }, (_, i) => ({ ...ENTREGA, id: 60 + i, arquivo_url: SEM_IMG(i), user_agent: 'curto' })),
    { ...ENTREGA, id: 70, user_agent: 'curto', entregue_por_nome: 'W'.repeat(60) },
  ];
  await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas }, { carregarImagem: carregarSoComImagem });
  // a montagem e a que o teste diz: a divisoria da 6a entrega em 229 -> a 7a comecaria em 234 (com 7 linhas: 234 + 61 = 295 > 287)
  expect(mockChamadas.filter(([n, , y1]) => n === 'line' && y1 === 229)).toHaveLength(1);
  expect(conferirRodape()).toEqual([]); // a regua do rodape vem ANTES da contagem de paginas
  expect(celulasDaEntrega(6)[7]).toHaveLength(7);
  expect(mockChamadas.filter(([n]) => n === 'addPage')).toHaveLength(1);
  // Emenda M4: na pagina nova, o cabecalho da tabela e repetido (y = 18, sublinhado em 20) e a 7a entrega comeca em 25
  const iPagina = mockChamadas.findIndex(([n]) => n === 'addPage');
  const depois = mockChamadas.slice(iPagina + 1);
  const textosDepois = depois.filter(([n]) => n === 'text');
  expect(textosDepois.slice(0, 8).map(([, t, x, y]) => [t, x, y])).toEqual(CABECALHO_FICHA.map((h, i) => [h, COLUNAS_FICHA[i], 18]));
  expect(depois.find(([n]) => n === 'line').slice(1)).toEqual([14, 20, 196, 20]);
  const { entregas: recortadas } = recortarTabela();
  expect(recortadas[6].celulas[0]).toMatchObject({ pagina: 2, x: 14, y: 25 });
  expect(textosForaDaFolha()).toEqual([]);
  expect(celulasInvasoras()).toEqual([]);
});

test('[RN-185.04] celula de 3 linhas: as linhas em y, y+4, y+8 e o hash em y + 12', async () => {
  // Emenda M9: o texto de 3 linhas em 28 mm e nomeado (um de 2 linhas faria o teste virar +8).
  await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [{ ...ENTREGA, entregue_por_nome: 'Administrador do Sistema Geral da Empresa X' }] },
    { carregarImagem: comImagem });
  const [e] = recortarTabela().entregas;
  const y0 = e.celulas[0].y;
  expect(e.celulas.filter((c) => c.x === 168).map((c) => c.y)).toEqual([y0, y0 + 4, y0 + 8]);
  expect(e.hash.t.startsWith('Entrega ')).toBe(true);
  expect(e.hash.y).toBe(y0 + 12);
});

const NOME_90 = 'Maria Aparecida dos Santos Oliveira de Albuquerque Cavalcanti Pereira da Silva Junior Neto';

test('[RN-185.05] cabecalho da ficha quebra por largura: nome de 90 letras -> titulo em 2+ linhas, nada fora, a tabela vem depois', async () => {
  expect(NOME_90).toHaveLength(90);
  await gerarFichaEpiPdf({ colaborador: { ...COLABORADOR, nome: NOME_90, excluido: true }, entregas: [ENTREGA] },
    { carregarImagem: comImagem });
  expect(textosForaDaFolha()).toEqual([]);
  let fonte = 16;
  const titulo = [];
  for (const [nome, ...args] of mockChamadas) {
    if (nome === 'setFontSize') fonte = args[0];
    if (nome === 'text' && fonte === 14) titulo.push(args[0]);
  }
  expect(titulo.length).toBeGreaterThanOrEqual(2);
  expect(semEspaco(titulo.join(''))).toBe(semEspaco(`Ficha de EPI — ${NOME_90}`));
  const textos = mockChamadas.filter(([n]) => n === 'text');
  const iCab = textos.findIndex(([, t]) => t === 'Data');
  const anteriores = textos.slice(0, iCab);
  expect(textos[iCab][3]).toBeGreaterThan(Math.max(...anteriores.map(([, , , y]) => y)));
  // nenhuma linha do cabecalho da ficha cai no y de outra (nao se sobrepoem)
  const ys = anteriores.map(([, , , y]) => y);
  expect(new Set(ys).size).toBe(ys.length);
});

test('[RN-185.06] o pior caso (8 entregas: aparelho 300 "W", matricula 88, celulas longas; com e sem imagem) — nada fora da folha nem da coluna', async () => {
  for (const imagem of [true, false]) {
    mockChamadas.length = 0;
    const entregas = Array.from({ length: 8 }, (_, i) => ({ ...LONGA, id: 90 + i, user_agent: 'W'.repeat(300), confirmado_por_matricula: 1,
      matricula: MATRICULA_88, arquivo_url: imagem ? ENTREGA.arquivo_url : SEM_IMG(i) }));
    await gerarFichaEpiPdf({ colaborador: { ...COLABORADOR, nome: NOME_90 }, entregas }, { carregarImagem: carregarSoComImagem });
    expect(textosForaDaFolha()).toEqual([]);
    expect(celulasInvasoras()).toEqual([]);
    expect(conferirRodape()).toEqual([]);
    // metade positiva (emenda I1): o recorte viu as 8 colunas em todas as entregas, e celulas na pagina 2
    const { entregas: recortadas } = recortarTabela();
    expect(recortadas).toHaveLength(8);
    recortadas.forEach((_, k) => celulasDaEntrega(k).forEach((linhas) => expect(linhas.length).toBeGreaterThan(0)));
    expect(recortadas.some((e) => e.celulas.some((c) => c.pagina === 2))).toBe(true);
  }
});

/**
 * Etapa 361 (RN-361.04/07, B1785, B1789) — a troca prevista na ficha. O servidor manda `dias_uso` e `data_troca` (AAAA-MM-DD, dia de
 * Brasilia da entrega + dias); o descritor so formata, e "vencida" e a data anterior ao dia em que a ficha e gerada. Sem dias, o PDF sai
 * igual ao de antes (nenhuma linha a mais).
 */
describe('Etapa 361 — a troca prevista do EPI', () => {
  const COM_TROCA = { ...ENTREGA, dias_uso: 30, data_troca: '2026-11-22' };
  const textos = () => mockChamadas.filter(([n]) => n === 'text').map(([, t]) => t);

  test('[RN-361.04] com dias: troca dd/mm/aaaa, o texto com os dias, e vencida so depois do dia', () => {
    const antes = montarFichaEpi({ colaborador: COLABORADOR, entregas: [COM_TROCA], geradoEm: '2026-11-22T12:00:00Z' });
    expect(antes.linhas[0].troca).toBe('22/11/2026');
    expect(antes.linhas[0].trocaTexto).toBe('Troca prevista em: 22/11/2026 (30 dias de uso)');
    expect(antes.linhas[0].trocaVencida).toBe(false);
    expect(antes.temTroca).toBe(true);
    const depois = montarFichaEpi({ colaborador: COLABORADOR, entregas: [COM_TROCA], geradoEm: '2026-11-23T12:00:00Z' });
    expect(depois.linhas[0].trocaVencida).toBe(true);
  });

  test('[RN-361.04] um dia de uso fica no singular; sem data_troca nao ha troca (e temTroca false)', () => {
    const um = montarFichaEpi({ colaborador: COLABORADOR, entregas: [{ ...ENTREGA, dias_uso: 1, data_troca: '2026-10-23' }] });
    expect(um.linhas[0].trocaTexto).toBe('Troca prevista em: 23/10/2026 (1 dia de uso)');
    const sem = montarFichaEpi({ colaborador: COLABORADOR, entregas: [{ ...ENTREGA, dias_uso: null, data_troca: null }] });
    expect(sem.linhas[0].troca).toBeNull();
    expect(sem.temTroca).toBe(false);
  });

  test('[RN-361.07] o PDF imprime a troca prevista logo depois do registro, na fonte 7, dentro da folha', async () => {
    await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [COM_TROCA] }, { carregarImagem: async () => null });
    const t = textos();
    const i = t.indexOf('Troca prevista em: 22/11/2026 (30 dias de uso)');
    expect(i).toBeGreaterThan(-1);
    expect(String(t[i - 1])).toMatch(/^Entrega EPI-20261022-0001 · registro/);
    const chamada = mockChamadas.find(([n, s]) => n === 'text' && s === t[i]);
    expect(chamada[2]).toBe(14);
  });

  test('[RN-361.07] sem dias de uso o PDF e o de antes: nenhuma linha de troca e as mesmas chamadas', async () => {
    await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [ENTREGA] }, { carregarImagem: async () => null });
    const semDias = mockChamadas.map((c) => JSON.stringify(c));
    expect(semDias.some((c) => c.includes('Troca prevista'))).toBe(false);
    mockChamadas.length = 0;
    await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [{ ...ENTREGA, dias_uso: null, data_troca: null }] },
      { carregarImagem: async () => null });
    expect(mockChamadas.map((c) => JSON.stringify(c))).toEqual(semDias);
  });
});

/**
 * Etapa 362 (RN-362.04/11, B1796) — a devolucao na ficha. O servidor manda `devolvido_em` (instante ISO UTC da devolucao, ou null); o
 * descritor mostra o DIA DE BRASILIA ("Devolvido em: dd/mm/aaaa" no PDF), e a troca da entrega devolvida nao sai como vencida (o EPI nao
 * esta mais com o colaborador). Sem devolucao, o PDF sai igual ao de antes.
 */
describe('Etapa 362 — a devolucao do EPI na ficha', () => {
  const DEVOLVIDA = { ...ENTREGA, dias_uso: 30, data_troca: '2026-11-22', devolvido_em: '2026-11-25T01:30:00.000Z' };
  const textos = () => mockChamadas.filter(([n]) => n === 'text').map(([, t]) => t);

  test('[RN-362.04] devolvida: o dia de Brasilia (01h30Z de 25/11 e 24/11), o texto, e a troca passada NAO sai vencida', () => {
    const doc = montarFichaEpi({ colaborador: COLABORADOR, entregas: [DEVOLVIDA], geradoEm: '2026-12-01T12:00:00Z' });
    expect(doc.linhas[0].devolvidoEm).toBe('24/11/2026');
    expect(doc.linhas[0].devolvidoTexto).toBe('Devolvido em: 24/11/2026');
    expect(doc.linhas[0].troca).toBe('22/11/2026');
    expect(doc.linhas[0].trocaVencida).toBe(false);
    const naoDevolvida = montarFichaEpi({ colaborador: COLABORADOR, entregas: [{ ...DEVOLVIDA, devolvido_em: null }], geradoEm: '2026-12-01T12:00:00Z' });
    expect(naoDevolvida.linhas[0].devolvidoEm).toBeNull();
    expect(naoDevolvida.linhas[0].trocaVencida).toBe(true);
  });

  test('[RN-362.11] o PDF imprime "Devolvido em" na fonte 7, depois da troca, dentro da folha', async () => {
    await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [DEVOLVIDA] }, { carregarImagem: async () => null });
    const t = textos();
    const i = t.indexOf('Devolvido em: 24/11/2026');
    expect(i).toBeGreaterThan(-1);
    expect(t[i - 1]).toBe('Troca prevista em: 22/11/2026 (30 dias de uso)');
    const chamada = mockChamadas.find(([n, s]) => n === 'text' && s === t[i]);
    expect(chamada[2]).toBe(14);
    expect(textosForaDaFolha()).toEqual([]);
  });

  test('[RN-362.11] sem devolucao o PDF e o de antes: nenhuma linha "Devolvido" e as mesmas chamadas', async () => {
    await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [ENTREGA] }, { carregarImagem: async () => null });
    const antes = mockChamadas.map((c) => JSON.stringify(c));
    expect(antes.some((c) => c.includes('Devolvido'))).toBe(false);
    expect(antes.some((c) => c.includes('Entrega EPI-20261022-0001'))).toBe(true);
    mockChamadas.length = 0;
    await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [{ ...ENTREGA, devolvido_em: null }] }, { carregarImagem: async () => null });
    expect(mockChamadas.map((c) => JSON.stringify(c))).toEqual(antes);
  });

  test('[RN-362.11] a altura da entrega conta a linha da devolucao: com 0 a 20 entregas antes, nada passa do rodape (287 mm)', async () => {
    // As entregas sem imagem (passo de 25 mm) empurram as devolvidas com imagem por todas as posicoes da pagina — sem a linha na altura, a
    // devolvida que comeca entre 245 e 247 desenhava a imagem e a divisoria abaixo de 287.
    for (let k = 0; k <= 20; k += 1) {
      mockChamadas.length = 0;
      const antes = Array.from({ length: k }, (_, i) => ({ ...ENTREGA, id: 100 + i, arquivo_url: SEM_IMG(i), user_agent: 'curto' }));
      const devolvidas = Array.from({ length: 3 }, (_, i) => ({ ...DEVOLVIDA, id: 200 + i, user_agent: 'curto' }));
      // eslint-disable-next-line no-await-in-loop
      await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [...antes, ...devolvidas] }, { carregarImagem: carregarSoComImagem });
      expect([k, conferirRodape()]).toEqual([k, []]);
      expect(textos().filter((s) => s === 'Devolvido em: 24/11/2026')).toHaveLength(3);
    }
  });
});

/** Etapa 377 (RN-377.12) — a devolucao em partes na ficha e no PDF: quanto voltou e cada volta; a desfeita nao conta. */
describe('Etapa 377 — devolucao em partes na ficha', () => {
  const dev = (id, quantidade, dia, extra = {}) => ({ id, numero: `DEVEPI-${id}`, quantidade, devolvido_em: `${dia}T15:00:00.000Z`, desfeita_em: null, ...extra });
  const EM_PARTE = { ...ENTREGA, quantidade: 5, dias_uso: 30, data_troca: '2026-11-22', quantidade_devolvida: 2, devolvido_em: '2026-12-02T15:00:00.000Z',
    devolucoes: [dev(1, 2, '2026-12-01', { desfeita_em: '2026-12-01T16:00:00.000Z' }), dev(2, 2, '2026-12-02')] };
  const linha = (e) => montarFichaEpi({ colaborador: COLABORADOR, entregas: [e], geradoEm: '2026-12-10T12:00:00Z' }).linhas[0];

  test('[RN-377.12] em parte: a frase com a conta, a desfeita fora, e a troca passada continua vencida', () => {
    expect(linha(EM_PARTE)).toMatchObject({ devolvidoEm: null, devolvidoEmParte: '2 de 5 em 02/12/2026',
      devolvidoTexto: 'Devolvido: 2 de 5 (2 em 02/12/2026)', trocaVencida: true });
  });

  test('[RN-377.12] tudo, em duas vezes: as duas datas, e a troca nao sai vencida', () => {
    expect(linha({ ...EM_PARTE, quantidade_devolvida: 5, devolucoes: [dev(2, 2, '2026-12-02'), dev(3, 3, '2026-12-04')], devolvido_em: '2026-12-04T15:00:00.000Z' }))
      .toMatchObject({ devolvidoEm: '04/12/2026', devolvidoTexto: 'Devolvido: 5 de 5 (2 em 02/12/2026, 3 em 04/12/2026)', trocaVencida: false });
  });

  test('[RN-377.12] o PDF quebra a frase comprida dentro da folha', async () => {
    const muitas = Array.from({ length: 40 }, (_, i) => dev(i, 1, '2026-12-02'));
    await gerarFichaEpiPdf({ colaborador: COLABORADOR, entregas: [{ ...EM_PARTE, quantidade: 50, quantidade_devolvida: 40, devolucoes: muitas }] }, { carregarImagem: async () => null });
    const t = mockChamadas.filter(([n]) => n === 'text').map(([, s]) => s);
    expect(t.some((s) => s.startsWith('Devolvido: 40 de 50'))).toBe(true);
    expect(textosForaDaFolha()).toEqual([]);
  });
});
