/**
 * Limite de tentativas do login. So FALHA conta; o acerto zera.
 *
 *   - e-mail + endereco: na 10a falha recusa com 429 por 5 minutos;
 *   - e-mail, de qualquer endereco: a partir da 6a falha a resposta espera um pouco mais a cada uma (250 ms, 500 ms, 1 s, 2 s, ate 4 s). Nunca recusa.
 *
 * A falha e contada na ENTRADA e devolvida no acerto: os pedidos simultaneos nao passam juntos antes de o primeiro ser conferido.
 *
 * PREMISSA DO ENDERECO: vale o ULTIMO do `x-forwarded-for`, o que o proxy da frente escreveu — os anteriores sao o que o cliente mandou.
 * Sem o cabecalho, o da conexao. Se um dia houver dois proxies na frente, o ultimo passa a ser o do proxy de dentro e as pessoas de um
 * mesmo e-mail dividem a conta (a recusa continua so daquele e-mail). A memoria e deste processo e zera quando o servidor reinicia.
 */
const MAX_FALHAS = 10;
const BLOQUEIO_MS = 5 * 60 * 1000;
const ESQUECE_MS = 15 * 60 * 1000;
const FALHAS_SEM_ESPERA = 5;
const ESPERA_MAX_MS = 4000;
const MAX_CHAVES = 5000;

function enderecoDoLogin(req) {
  const xff = String((req.headers && req.headers['x-forwarded-for']) || '').split(',').map((x) => x.trim()).filter(Boolean);
  return xff[xff.length - 1] || req.ip || (req.connection && req.connection.remoteAddress) || 'desconhecido';
}

function criarLimiteDeLogin({ agora = Date.now, maxChaves = MAX_CHAVES } = {}) {
  const porEndereco = new Map();
  const porEmail = new Map();

  function ler(mapa, chave) {
    const r = mapa.get(chave);
    if (r && agora() - r.em > ESQUECE_MS) { mapa.delete(chave); return null; }
    return r || null;
  }
  // Regravar poe a chave no fim: cheio, sai a que esta ha mais tempo sem falhar.
  function somar(mapa, chave) {
    const r = ler(mapa, chave) || { falhas: 0, ate: 0, em: 0 };
    r.falhas += 1; r.em = agora();
    mapa.delete(chave);
    if (mapa.size >= maxChaves) mapa.delete(mapa.keys().next().value);
    mapa.set(chave, r);
    return r;
  }
  const devolver = (mapa, chave) => {
    const r = mapa.get(chave);
    if (r) { r.falhas -= 1; if (r.falhas <= 0) mapa.delete(chave); }
  };

  /** Chamar antes de conferir a senha. { recusadoPorMs } ou { esperarMs, acertou(), naoContar() }. Sem chamar nada, fica como falha. */
  function tentar(email, endereco) {
    const quem = String(email).trim().toLowerCase().slice(0, 200);
    const chave = `${quem}|${String(endereco).slice(0, 100)}`;
    const atual = ler(porEndereco, chave);
    if (atual && atual.ate > agora()) return { recusadoPorMs: atual.ate - agora() };
    const r = somar(porEndereco, chave);
    if (r.falhas >= MAX_FALHAS) r.ate = agora() + BLOQUEIO_MS;
    const total = somar(porEmail, quem).falhas;
    const passou = total - FALHAS_SEM_ESPERA;
    return {
      esperarMs: passou > 0 ? Math.min(ESPERA_MAX_MS, 250 * 2 ** Math.min(passou - 1, 10)) : 0,
      acertou() { porEndereco.delete(chave); porEmail.delete(quem); },
      naoContar() { devolver(porEndereco, chave); devolver(porEmail, quem); if (r.falhas < MAX_FALHAS) r.ate = 0; },
    };
  }

  return { tentar, tamanho: () => [porEndereco.size, porEmail.size] };
}

module.exports = { criarLimiteDeLogin, enderecoDoLogin, MAX_FALHAS, BLOQUEIO_MS, ESQUECE_MS, ESPERA_MAX_MS };
