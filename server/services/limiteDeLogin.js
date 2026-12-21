/**
 * Freio do login. A senha certa nunca espera e nunca e recusada por causa dos erros de outra pessoa; o que custa tempo e ERRAR.
 *
 * COMO. Cada tentativa ocupa uma vaga, da entrada ate a resposta. A senha errada segura a vaga (e a resposta) por um tempo que cresce com as
 * falhas: nada nas 5 primeiras, depois 250 ms, 500 ms, 1 s, 2 s, ate 4 s. As vagas sao contadas duas vezes — por e-mail + endereco e por
 * endereco. Quando a espera chega ao maximo, a vaga fica presa mais um pouco (10 s): e o que limita o ritmo de quem erra sem parar. Sem vaga,
 * a resposta e 429 "aguarde alguns segundos": vale para aquele instante, nao e um castigo com prazo. As falhas sao esquecidas depois de 15 minutos sem errar, e o acerto zera as do e-mail.
 *
 * O NAVEGADOR CONHECIDO. O endereco nem sempre separa as pessoas (a empresa sai por um so; sem `x-forwarded-for` ele e o do proxy). Por isso
 * o login certo deixa no navegador uma marca assinada, daquele e-mail (cookie httpOnly): quem a tem usa vagas so suas, fora das do endereco.
 * Ela nao da acesso a nada — a senha continua sendo pedida —, so escolhe a fila.
 *
 * AS CONFERENCIAS DE SENHA (bcrypt) saem uma de cada vez, e o servidor atende outros pedidos entre elas. A fila anda em rodizio pelos
 * enderecos, com o navegador conhecido no seu proprio lugar do rodizio.
 *
 * O ENDERECO e o ULTIMO do `x-forwarded-for` (o que o proxy escreveu); sem o cabecalho, o da conexao. A memoria e deste processo e zera quando
 * o servidor reinicia.
 */
const crypto = require('crypto');

const ESQUECE_MS = 15 * 60 * 1000;
const FALHAS_SEM_ESPERA = 5;
const ESPERA_MAX_MS = 4000;
const VAGA_PRESA_MS = 10000;
const VAGAS_DO_EMAIL = 16; // por endereco, ou por navegador conhecido
const VAGAS_DO_ENDERECO = 40;
const FALHAS_DO_ENDERECO = 60; // a empresa inteira pode estar nele: a espera pelo endereco so comeca depois destas
const VAGAS_TOTAL = 2000; // fora o navegador conhecido
const MAX_CHAVES = 5000;
const MARCA_DIAS = 180;

function enderecoDoLogin(req) {
  const xff = String((req.headers && req.headers['x-forwarded-for']) || '').split(',').map((x) => x.trim()).filter(Boolean);
  return xff[xff.length - 1] || req.ip || (req.connection && req.connection.remoteAddress) || 'desconhecido';
}

const normalizar = (email) => String(email).trim().toLowerCase().slice(0, 200);

function criarLimiteDeLogin({ agora = Date.now, maxChaves = MAX_CHAVES } = {}) {
  const contas = new Map(); // chave -> { falhas, em, vagas (em uso) }
  let emUso = 0;

  function ler(chave) {
    let c = contas.get(chave);
    if (c) { contas.delete(chave); contas.set(chave, c); } // a usada agora vai para o fim
    if (c && c.falhas && agora() - c.em > ESQUECE_MS) c.falhas = 0;
    if (!c) {
      c = { falhas: 0, em: 0, vagas: 0 };
      // Cheio, sai a que esta ha mais tempo sem uso.
      if (contas.size >= maxChaves) for (const [k, v] of contas) if (!v.vagas) { contas.delete(k); break; }
      contas.set(chave, c);
    }
    return c;
  }

  /**
   * Chamar antes de conferir a senha. null = sem vaga (429). Senao { fila, errou(), acertou(), soltar() }: `errou()` conta a falha e diz
   * quantos ms segurar a resposta e quantos segurar a vaga; `soltar()` SEMPRE no fim.
   */
  function entrar(email, endereco, marca) {
    const quem = normalizar(email);
    const doEmail = marca ? null : ler(`e|${quem}`);
    const minha = ler(marca ? `m|${quem}|${marca}` : `a|${quem}|${String(endereco).slice(0, 100)}`);
    const doEndereco = marca ? null : ler(`i|${String(endereco).slice(0, 100)}`);
    if (minha.vagas >= VAGAS_DO_EMAIL) return null;
    if (doEndereco && (doEndereco.vagas >= VAGAS_DO_ENDERECO || emUso >= VAGAS_TOTAL)) return null;
    const usadas = [minha, doEndereco].filter(Boolean);
    usadas.forEach((c) => { c.vagas += 1; });
    if (doEndereco) emUso += 1;
    let solta = false;
    return {
      fila: marca ? `m|${marca}` : `i|${endereco}`,
      errou() {
        [minha, doEmail, doEndereco].filter(Boolean).forEach((c) => { c.falhas += 1; c.em = agora(); });
        const passou = Math.max(minha.falhas, doEmail ? doEmail.falhas : 0, doEndereco ? doEndereco.falhas - FALHAS_DO_ENDERECO : 0) - FALHAS_SEM_ESPERA;
        const respostaMs = passou > 0 ? Math.min(ESPERA_MAX_MS, 250 * 2 ** Math.min(passou - 1, 10)) : 0;
        return { respostaMs, vagaMs: respostaMs === ESPERA_MAX_MS ? VAGA_PRESA_MS : respostaMs };
      },
      acertou() { minha.falhas = 0; if (doEmail) doEmail.falhas = 0; },
      soltar() {
        if (solta) return;
        solta = true;
        usadas.forEach((c) => { c.vagas -= 1; });
        if (doEndereco) emUso -= 1;
      },
    };
  }

  return { entrar, tamanho: () => contas.size };
}

/** Uma tarefa de cada vez, em rodizio pelas filas. `fazer(fila, tarefa)` devolve a promessa da tarefa. */
function criarRodizio() {
  const filas = new Map();
  let andando = false;
  async function andar() {
    if (andando) return;
    andando = true;
    while (filas.size) {
      const [chave, fila] = filas.entries().next().value;
      filas.delete(chave);
      const { tarefa, ok, no } = fila.shift();
      if (fila.length) filas.set(chave, fila); // volta para o fim do rodizio
      try { ok(await tarefa()); } catch (e) { no(e); }
      await new Promise((r) => setImmediate(r)); // os outros pedidos passam aqui
    }
    andando = false;
  }
  return {
    fazer(chave, tarefa) {
      return new Promise((ok, no) => {
        if (!filas.has(chave)) filas.set(chave, []);
        filas.get(chave).push({ tarefa, ok, no });
        andar();
      });
    },
  };
}

/** A marca do navegador conhecido: um cookie por e-mail, assinado com o segredo do sistema. */
function criarMarcaDoNavegador(segredo) {
  const nome = (email) => `crm_nav_${crypto.createHash('sha256').update(normalizar(email)).digest('hex').slice(0, 16)}`;
  const assinar = (email, id) => crypto.createHmac('sha256', segredo).update(`navegador-conhecido|${normalizar(email)}|${id}`).digest('hex');
  return {
    /** O id da marca que o pedido traz, se ela e deste e-mail e esta no prazo; senao null. */
    ler(req, email) {
      const n = `${nome(email)}=`;
      const par = String((req.headers && req.headers.cookie) || '').split(';').map((x) => x.trim()).find((x) => x.startsWith(n));
      const m = par && /^([0-9a-z]{1,12}-[0-9a-f]{16})\.([0-9a-f]{64})$/.exec(par.slice(n.length));
      if (!m || !crypto.timingSafeEqual(Buffer.from(m[2]), Buffer.from(assinar(email, m[1])))) return null;
      return Date.now() - parseInt(m[1].split('-')[0], 36) < MARCA_DIAS * 86400000 ? m[1] : null;
    },
    /** O Set-Cookie de uma marca nova. */
    nova(req, email) {
      const id = `${Date.now().toString(36)}-${crypto.randomBytes(8).toString('hex')}`;
      const https = req.secure || /https/i.test(String(req.headers['x-forwarded-proto'] || ''));
      return `${nome(email)}=${id}.${assinar(email, id)}; Path=/api/auth; Max-Age=${MARCA_DIAS * 86400}; HttpOnly; SameSite=Lax${https ? '; Secure' : ''}`;
    },
  };
}

module.exports = { criarLimiteDeLogin, criarRodizio, criarMarcaDoNavegador, enderecoDoLogin };
