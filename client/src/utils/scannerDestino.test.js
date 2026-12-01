/**
 * RN-01 — Scanner so navega para caminho /almoxarifado/...; qualquer outro conteudo
 * e exibido, nunca navegado (parseQrDestino devolve null).
 *
 * Achado da revisao do plano (C3): new URL('javascript:alert(1)') faz parse SEM lancar —
 * o parse NAO filtra protocolo. O cenario com javascript: e o controle de que a
 * implementacao filtra ['http:','https:'] explicitamente.
 *
 * Executar: cd client && CI=true npx react-scripts test scannerDestino --watchAll=false
 */
import { parseQrDestino, corrigirCaixaDoLink, destinoDoTextoLido, AVISO_CAIXA } from './scannerDestino';

const ORIGIN = 'https://crm.gmpindustriais.com.br';

describe('parseQrDestino (RN-01)', () => {
  test('URL do mesmo origin com caminho /almoxarifado devolve path + query', () => {
    expect(
      parseQrDestino(`${ORIGIN}/almoxarifado/lotes?material_id=3&aba=LOTES&lote=L1`, ORIGIN)
    ).toBe('/almoxarifado/lotes?material_id=3&aba=LOTES&lote=L1');
  });

  test('origin ALHEIO com path do modulo devolve o mesmo resultado (etiqueta de outro ambiente)', () => {
    expect(
      parseQrDestino('http://localhost:3000/almoxarifado/lotes?material_id=3&aba=LOTES&lote=L1', ORIGIN)
    ).toBe('/almoxarifado/lotes?material_id=3&aba=LOTES&lote=L1');
  });

  test('URL http/https fora do modulo nao navega', () => {
    expect(parseQrDestino('https://evil.com/phishing', ORIGIN)).toBeNull();
    expect(parseQrDestino(`${ORIGIN}/clientes`, ORIGIN)).toBeNull();
  });

  test('javascript: nao navega (controle do filtro explicito de protocolo)', () => {
    expect(parseQrDestino('javascript:alert(1)', ORIGIN)).toBeNull();
  });

  test('protocolo nao-http com path do modulo nao navega', () => {
    // new URL parseia sem lancar; so o filtro explicito de protocolo barra
    expect(parseQrDestino('ftp://host/almoxarifado/lotes', ORIGIN)).toBeNull();
  });

  test('texto solto, vazio e nao-string devolvem null', () => {
    expect(parseQrDestino('texto solto', ORIGIN)).toBeNull();
    expect(parseQrDestino('', ORIGIN)).toBeNull();
    expect(parseQrDestino(null, ORIGIN)).toBeNull();
    expect(parseQrDestino(undefined, ORIGIN)).toBeNull();
  });

  test('query preservada byte a byte (encoding intacto)', () => {
    const query = '?codigo=ABC%20123&obs=a%2Bb&x=1';
    expect(parseQrDestino(`${ORIGIN}/almoxarifado/materiais${query}`, ORIGIN)).toBe(
      `/almoxarifado/materiais${query}`
    );
  });

  test('caminho raiz do modulo sem query tambem navega', () => {
    expect(parseQrDestino(`${ORIGIN}/almoxarifado`, ORIGIN)).toBe('/almoxarifado');
  });

  test('prefixo SEM barra nao navega (achado Important da revisao da etapa)', () => {
    // startsWith('/almoxarifado') sozinho deixava tudo isso passar — e o App nao tem
    // rota catch-all na raiz, entao navegar para esses paths dava tela branca.
    expect(parseQrDestino('https://x.com/almoxarifado-admin/dump', ORIGIN)).toBeNull();
    expect(parseQrDestino('https://x.com/almoxarifadoX/foo', ORIGIN)).toBeNull();
    expect(parseQrDestino('https://x.com/almoxarifado%2F..%2Fadmin', ORIGIN)).toBeNull();
  });
});

/**
 * Etapa 279 — RN-279.04: o leitor USB manda o link com as letras trocadas. INVERTIDA (Caps Lock): o texto todo
 * e invertido de volta, byte a byte. MAIUSCULAS (leitor que forca maiusculas): corrige a ESTRUTURA (caminho e
 * nomes dos parametros); os valores de texto livre ficam como chegaram. Depois, a RN-01 decide.
 */
describe('corrigirCaixaDoLink (RN-279.04)', () => {
  const destinoDe = (texto) => {
    const c = corrigirCaixaDoLink(texto);
    return c ? parseQrDestino(c.link) : null;
  };

  test('INVERTIDA (Caps Lock): o link volta byte a byte, valores inclusive', () => {
    const c = corrigirCaixaDoLink('HTTP://LOCALHOST:3000/ALMOXARIFADO/MAPA?LOC=5&CODIGO=a-01');
    expect(c).toEqual({ link: 'http://localhost:3000/almoxarifado/mapa?loc=5&codigo=A-01', forma: 'INVERTIDA' });
    expect(destinoDe('HTTP://LOCALHOST:3000/ALMOXARIFADO/LOTES?MATERIAL_ID=3&ABA=series&SERIE=sn-1x'))
      .toBe('/almoxarifado/lotes?material_id=3&aba=SERIES&serie=SN-1X');
  });

  test('MAIUSCULAS: caminho e nomes baixam, valores intactos — e a RN-01 navega', () => {
    const c = corrigirCaixaDoLink('HTTP://LOCALHOST:3000/ALMOXARIFADO/LOTES?MATERIAL_ID=3&ABA=SERIES&SERIE=SN-1');
    expect(c).toEqual({ link: 'http://localhost:3000/almoxarifado/lotes?material_id=3&aba=SERIES&serie=SN-1', forma: 'MAIUSCULAS' });
    expect(destinoDe('HTTP://LOCALHOST:3000/ALMOXARIFADO/MAPA?LOC=5&CODIGO=A-01')).toBe('/almoxarifado/mapa?loc=5&codigo=A-01');
  });

  test('MAIUSCULAS em retalho e material: so o nome do parametro muda (numero nao tem caixa)', () => {
    expect(destinoDe('HTTPS://CRM.X.COM.BR/ALMOXARIFADO/SOBRAS?SOBRA_ID=12')).toBe('/almoxarifado/sobras?sobra_id=12');
    expect(destinoDe('HTTPS://CRM.X.COM.BR/ALMOXARIFADO/MATERIAIS?MATERIAL_ID=7')).toBe('/almoxarifado/materiais?material_id=7');
  });

  test('MAIUSCULAS: query cortada so no primeiro "=", par sem "=", "&&", "?" vazio e fragmento', () => {
    expect(corrigirCaixaDoLink('HTTP://H/ALMOXARIFADO/LOTES?LOTE=A=B&&ABA&X=%2F#FRAG').link)
      .toBe('http://h/almoxarifado/lotes?lote=A=B&aba&x=%2F');
    expect(corrigirCaixaDoLink('HTTP://H/ALMOXARIFADO/MAPA?').link).toBe('http://h/almoxarifado/mapa');
  });

  test('link ja minusculo nao e tocado (null) e continua navegando byte a byte — %XX maiusculo nao conta', () => {
    const link = `${ORIGIN}/almoxarifado/lotes?material_id=3&aba=LOTES&lote=L1`;
    expect(corrigirCaixaDoLink(link)).toBeNull();
    expect(parseQrDestino(link)).toBe('/almoxarifado/lotes?material_id=3&aba=LOTES&lote=L1');
    expect(corrigirCaixaDoLink(`${ORIGIN}/almoxarifado/x%2Fy`)).toBeNull();
  });

  test('fora do modulo continua sem navegar depois de corrigir (RN-01), nas duas formas', () => {
    for (const texto of [
      'HTTP://X.COM/ALMOXARIFADO-ADMIN/DUMP',
      'HTTP://X.COM/ALMOXARIFADOX/FOO',
      'HTTPS://EVIL.COM/PHISHING',
      'JAVASCRIPT:ALERT(1)',
      'FTP://HOST/ALMOXARIFADO/LOTES',
      'HTTP://X.COM/ALMOXARIFADO%2F..%2FADMIN',
      'HTTP://X.COM/ALMOXARIFADO-ADMIN/DUMP?A=b',
      'HTTPS://EVIL.COM/PHISHING?Q=x',
      'jAVASCRIPT:ALERT(1)//HTTP://X/ALMOXARIFADO/',
      'TEXTO SOLTO',
      '',
    ]) {
      expect(corrigirCaixaDoLink(texto)).toBeNull();
    }
    expect(corrigirCaixaDoLink(null)).toBeNull();
    // metade positiva: o mesmo formato, do modulo, e corrigido
    expect(corrigirCaixaDoLink('HTTP://X.COM/ALMOXARIFADO').link).toBe('http://x.com/almoxarifado');
    expect(corrigirCaixaDoLink('HTTP://X.COM/ALMOXARIFADO/MAPA?CODIGO=b').link).toBe('http://x.com/almoxarifado/mapa?codigo=B');
  });
});

// Etapa 291: uma regra so para a camera, o campo do Scanner e o ouvinte de qualquer tela (RN-07, RN-291.04).
describe('destinoDoTextoLido (RN-291.04)', () => {
  test('link minusculo abre sem forma; Caps Lock e tudo maiusculo abrem corrigidos com a forma', () => {
    expect(destinoDoTextoLido('http://h/almoxarifado/mapa?loc=5&codigo=A-01')).toEqual({
      destino: '/almoxarifado/mapa?loc=5&codigo=A-01',
      forma: null,
    });
    expect(destinoDoTextoLido('HTTP://H/ALMOXARIFADO/MAPA?LOC=5&CODIGO=a-01')).toEqual({
      destino: '/almoxarifado/mapa?loc=5&codigo=A-01',
      forma: 'INVERTIDA',
    });
    expect(destinoDoTextoLido('HTTP://H/ALMOXARIFADO/MAPA?LOC=5&CODIGO=A-01')).toEqual({
      destino: '/almoxarifado/mapa?loc=5&codigo=A-01',
      forma: 'MAIUSCULAS',
    });
  });

  test('fora do modulo (RN-01) devolve null, com ou sem caixa trocada', () => {
    for (const texto of ['https://evil.com/x', 'HTTP://H/ALMOXARIFADO-ADMIN/X', 'javascript:alert(1)', 'texto', '', null]) {
      expect(destinoDoTextoLido(texto)).toBeNull();
    }
  });

  test('os avisos de caixa sao os textos congelados da Etapa 279', () => {
    expect(AVISO_CAIXA.INVERTIDA).toBe(
      'O leitor mandou o link com as letras invertidas (Caps Lock ligado?) e ele foi corrigido. Desligue o Caps Lock.'
    );
    expect(AVISO_CAIXA.MAIUSCULAS).toBe(
      'O leitor mandou o link todo em maiúsculas (Caps Lock ligado ou leitor configurado assim). A tela abriu, mas confira o lote, a série ou o código, que podem não bater.'
    );
  });
});
