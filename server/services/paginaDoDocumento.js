/**
 * A aba do Chromium que transforma um documento nosso em PDF so desenha o que ja esta no HTML (texto, estilo e imagem em `data:`).
 *
 *  - `soODocumento(page)`: qualquer endereco de fora (rede, arquivo) e recusado; o documento nao espera por ele.
 *  - `semScript(page)`: o documento nao roda script. ⚠️ `page.evaluate` continua valendo, mas temporizador, evento e
 *    `requestAnimationFrame` nao disparam dentro dele (medido): nao espere por eles numa aba destas.
 *
 * Chamar antes do `setContent`. A proposta nao usa: ela pagina por script e busca imagens no proprio servidor.
 */
const PERMITIDOS = /^(data:|about:blank)/i;

async function soODocumento(page) {
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const url = r.url();
    if (PERMITIDOS.test(url)) return r.continue().catch(() => {});
    console.warn(`[PDF] endereco de fora ignorado no documento: ${url.split(/[?#]/)[0].slice(0, 120)}`);
    return r.abort().catch(() => {});
  });
}

const semScript = (page) => page.setJavaScriptEnabled(false);

module.exports = { soODocumento, semScript };
