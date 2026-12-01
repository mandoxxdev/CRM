/**
 * Etapa 306 (RN-306.05) — o formato do e-mail da ficha do fornecedor. Só aviso (B106): quem usa é a tela, o servidor não confere.
 *
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false src/utils/email.test.js </dev/null
 */
import { emailsForaDoFormato, avisoEmailForaDoFormato } from './email';

describe('Etapa 306 — formato do e-mail', () => {
  test('(306e1) RN-306.05 enderecos comuns passam: subdominio, hifen, ponto, mais, maiuscula', () => {
    for (const ok of [
      'compras@acme.com.br', 'Joao.Silva+pedidos@mail.acme-ind.com', 'a@b.co', 'VENDAS@EMPRESA.COM', '  contato@tecnopar.com.br  ',
      'x_y-z@sub.dominio.ind.br',
    ]) {
      expect([ok, emailsForaDoFormato(ok)]).toEqual([ok, []]);
    }
  });

  test('(306e2) RN-306.05 fora do formato: sem @, sem dominio, sem ponto, espaco, dois @, ponto na ponta ou repetido', () => {
    for (const ruim of [
      'compras', 'compras@', '@acme.com', 'compras@acme', 'com pras@acme.com', 'a@b@acme.com', 'a@.acme.com', 'a@acme.com.',
      'a@acme..com', 'compras@acme .com',
    ]) {
      expect([ruim, emailsForaDoFormato(ruim)]).toEqual([ruim, [ruim.trim()]]);
    }
  });

  test('(306e3) RN-306.05 varios enderecos por ; ou ,: cada um sozinho, vazios ignorados, so os ruins voltam (aparados)', () => {
    expect(emailsForaDoFormato('a@x.com; b@y.com.br, c@z.com')).toEqual([]);
    expect(emailsForaDoFormato('a@x.com; errado ;; b@y ,')).toEqual(['errado', 'b@y']);
    expect(emailsForaDoFormato('a@x.com;')).toEqual([]);
  });

  test('(306e4) RN-306.05 vazio, so espaco, so separador, null: nada a avisar', () => {
    for (const vazio of ['', '   ', ';', ' , ; ', null, undefined]) {
      expect([vazio, emailsForaDoFormato(vazio)]).toEqual([vazio, []]);
    }
  });

  test('(306e5) RN-306.06 a literal do aviso cita os pedacos juntos por virgula', () => {
    expect(avisoEmailForaDoFormato(['compras@acme'])).toBe('E-mail fora do formato: compras@acme. Confira antes de salvar.');
    expect(avisoEmailForaDoFormato(['errado', 'b@y'])).toBe('E-mail fora do formato: errado, b@y. Confira antes de salvar.');
  });
});
