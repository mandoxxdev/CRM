/**
 * Item 9 (29/12/2026) — o backup volta inteiro.
 *
 * Os outros testes de backup provam a regua (o que entra e o que fica de fora do zip, backupExposicao) e a copia do boot
 * (dbRecoveryBackup). Nenhum baixava o zip da rota de verdade e o ABRIA numa pasta limpa. Este sobe o servidor real
 * (indexReal), grava dados com a conexao aberta (o que ainda esta so no -wal tem de voltar), poe um arquivo em uploads/,
 * baixa GET /api/backup, extrai o zip numa pasta vazia e compara: tabela por tabela, a quantidade de linhas; o registro
 * marcado; o arquivo enviado, byte a byte; e o segredo de assinatura fora do zip.
 *
 * O zip e lido aqui mesmo (diretorio central + zlib.inflateRawSync): o servidor nao tem biblioteca de descompactar, e
 * instalar uma so para o teste traria dependencia nova para provar o que o zlib do Node ja faz.
 */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const sqlite3 = require('sqlite3');
const { subirIndex } = require('../helpers/indexReal');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${e.message}`); }
}

/** Le um zip (sem zip64): devolve [{ nome, dados }]. */
function lerZip(buf) {
  let fimCentral = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) { fimCentral = i; break; }
  }
  if (fimCentral < 0) throw new Error('zip sem diretorio central');
  const total = buf.readUInt16LE(fimCentral + 10);
  let p = buf.readUInt32LE(fimCentral + 16);
  const saida = [];
  for (let n = 0; n < total; n += 1) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('entrada central invalida');
    const metodo = buf.readUInt16LE(p + 10);
    const tamComp = buf.readUInt32LE(p + 20);
    const lenNome = buf.readUInt16LE(p + 28); const lenExtra = buf.readUInt16LE(p + 30); const lenCom = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const nome = buf.toString('utf8', p + 46, p + 46 + lenNome);
    const lnLocal = buf.readUInt16LE(local + 26); const leLocal = buf.readUInt16LE(local + 28);
    const ini = local + 30 + lnLocal + leLocal;
    const comp = buf.subarray(ini, ini + tamComp);
    if (!nome.endsWith('/')) saida.push({ nome, dados: metodo === 0 ? Buffer.from(comp) : zlib.inflateRawSync(comp) });
    p += 46 + lenNome + lenExtra + lenCom;
  }
  return saida;
}

const abrir = (arquivo) => new sqlite3.Database(arquivo);
const todos = (db, sql, p = []) => new Promise((ok, no) => db.all(sql, p, (e, r) => (e ? no(e) : ok(r))));
const fechar = (db) => new Promise((ok) => db.close(ok));
const TOKEN = 'token-do-backup-de-teste-0123456789';

(async () => {
  console.log('\n━━ backupVoltaInteiro ━━');
  const s = await subirIndex({ BACKUP_TOKEN: TOKEN });
  const restaurado = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-restaurado-'));
  try {
    // O servidor termina de criar tabelas depois do login abrir: comparar antes disso compara um banco que ainda esta mudando.
    for (let i = 0; i < 150 && !/Schema almoxarifado v3 inicializado/.test(s.log()); i += 1) await s.pausa(200);
    let antes = -1;
    for (let i = 0; i < 30; i += 1) {
      const { n } = await s.get("SELECT COUNT(*) n FROM sqlite_master WHERE type = 'table'");
      if (n === antes) break;
      antes = n; await s.pausa(1000);
    }
    // Dado com a conexao do servidor aberta: parte dele ainda esta so no -wal quando o zip sai.
    await s.run("INSERT INTO configuracoes (chave, valor, tipo, categoria, descricao) VALUES ('teste_backup_marca', 'volta-inteiro', 'text', 'teste', 'marca do teste')");
    const pastaUp = path.join(s.pasta, 'uploads', 'cotacoes');
    fs.mkdirSync(pastaUp, { recursive: true });
    const conteudo = crypto.randomBytes(4096);
    fs.writeFileSync(path.join(pastaUp, 'anexo-de-teste.bin'), conteudo);

    const r = await s.pedir('GET', '/api/backup', { headers: { Authorization: 'Bearer ' + TOKEN }, bruto: true, ms: 60000 });
    let entradas = [];

    await test('a rota devolve o zip (200, comeca com PK)', async () => {
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.body.subarray(0, 2).toString('latin1'), 'PK');
      entradas = lerZip(r.body);
      for (const e of entradas) {
        const destino = path.join(restaurado, e.nome);
        fs.mkdirSync(path.dirname(destino), { recursive: true });
        fs.writeFileSync(destino, e.dados);
      }
    });

    await test('o zip leva o banco e os anexos, e deixa o segredo de assinatura de fora', async () => {
      const nomes = entradas.map((e) => e.nome.replace(/\\/g, '/'));
      assert.ok(nomes.includes('database.sqlite'), 'faltou database.sqlite: ' + nomes.join(', '));
      assert.ok(nomes.includes('uploads/cotacoes/anexo-de-teste.bin'), 'faltou o anexo');
      assert.ok(!nomes.some((n) => n.endsWith('.runtime-secrets.json')), 'o segredo foi para o zip');
    });

    await test('restaurado numa pasta limpa: cada tabela com a mesma quantidade de linhas do original', async () => {
      const orig = abrir(path.join(s.pasta, 'database.sqlite'));
      const rest = abrir(path.join(restaurado, 'database.sqlite'));
      try {
        const tabelas = (await todos(orig, "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")).map((t) => t.name);
        assert.ok(tabelas.length > 50, `poucas tabelas no original (${tabelas.length}): o servidor nao subiu inteiro`);
        const diferentes = [];
        for (const t of tabelas) {
          const [a] = await todos(orig, `SELECT COUNT(*) n FROM "${t}"`);
          const [b] = await todos(rest, `SELECT COUNT(*) n FROM "${t}"`).catch(() => [{ n: 'sem tabela' }]);
          if (a.n !== b.n) diferentes.push(`${t}: ${a.n} x ${b.n}`);
        }
        assert.deepStrictEqual(diferentes, []);
        const marca = await todos(rest, "SELECT valor FROM configuracoes WHERE chave = 'teste_backup_marca'");
        assert.deepStrictEqual(marca.map((m) => m.valor), ['volta-inteiro']);
      } finally { await fechar(orig); await fechar(rest); }
    });

    await test('o anexo volta igual, byte a byte', async () => {
      const volta = fs.readFileSync(path.join(restaurado, 'uploads', 'cotacoes', 'anexo-de-teste.bin'));
      assert.ok(volta.equals(conteudo));
    });

    await test('com muita gravacao ao mesmo tempo o download termina (antes ficava pendurado)', async () => {
      let parar = false; let n = 0;
      const gravar = (async () => {
        while (!parar) {
          n += 1;
          await s.run("INSERT INTO configuracoes (chave, valor, tipo, categoria, descricao) VALUES (?, 'v', 'text', 'teste', 'carga')", ['carga_' + n]).catch(() => {});
        }
      })();
      try {
        for (let i = 0; i < 2; i += 1) {
          const z = await s.pedir('GET', '/api/backup', { headers: { Authorization: 'Bearer ' + TOKEN }, bruto: true, ms: 30000 });
          assert.strictEqual(z.status, 200);
          assert.ok(lerZip(z.body).some((e) => e.nome === 'database.sqlite'));
        }
        assert.ok(n > 50, 'a carga nao gravou o bastante para valer (' + n + ')');
      } finally { parar = true; await gravar; }
    });

    await test('sem o token certo nao baixa (401)', async () => {
      const x = await s.pedir('GET', '/api/backup', { headers: { Authorization: 'Bearer outro-token-qualquer-0123456789' } });
      assert.strictEqual(x.status, 401);
    });
  } finally {
    await s.parar();
    try { fs.rmSync(restaurado, { recursive: true, force: true }); } catch (_) { /* windows segura o arquivo */ }
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
