/**
 * Etapa 321 (RN-321.01 a 06, B128) — o rascunho do pedido de compra NOVO, guardado no navegador.
 *
 * Pedido do Compras (03/12/2026): "O pedido em preenchimento fica guardado enquanto se digita e volta se a tela for fechada sem
 * querer." Nada vai ao servidor: o rascunho mora no `localStorage` deste navegador, numa chave POR USUÁRIO
 * (`rascunho-pedido-compra:<id>`), para quem divide a máquina não abrir o pedido do outro. Só o pedido novo tem rascunho — a
 * edição já tem o pedido gravado no servidor.
 *
 * ⚠️ TODO acesso ao `localStorage` passa por `try/catch`: no navegador privado, com o armazenamento cheio ou bloqueado, ele
 * lança — e a tela tem de seguir funcionando, só sem rascunho. Rascunho ilegível (JSON quebrado, outra versão, sem itens em
 * lista) ou com mais de 7 dias é ignorado e apagado: devolver lixo ao formulário seria pior que não devolver nada.
 */
export const VERSAO_RASCUNHO = 1;
export const VALIDADE_RASCUNHO_DIAS = 7;
// 1 s depois da ÚLTIMA mudança: menos que isso é uma escrita por tecla; o que se perde ao fechar a aba no meio do segundo é salvo
// pelo `pagehide` do formulário.
export const DEBOUNCE_RASCUNHO_MS = 1000;
const VALIDADE_MS = VALIDADE_RASCUNHO_DIAS * 24 * 60 * 60 * 1000;

export const chaveDoRascunho = (usuarioId) => `rascunho-pedido-compra:${usuarioId}`;
const semUsuario = (usuarioId) => usuarioId == null || String(usuarioId).trim() === '';

export function apagarRascunho(usuarioId) {
  if (semUsuario(usuarioId)) return;
  try { window.localStorage.removeItem(chaveDoRascunho(usuarioId)); } catch (e) { /* sem armazenamento: nada a apagar */ }
}

/**
 * Etapa 379 (RN-379.08, B1908): ao sair do sistema, TODOS os rascunhos do pedido (de qualquer usuário desta máquina) — quem usar o
 * navegador depois não acha o pedido em preenchimento de ninguém. Só a chave do rascunho do pedido; as preferências da máquina ficam.
 * Coleta as chaves antes de apagar (apagar no meio do laço muda os índices).
 */
export function apagarTodosOsRascunhos() {
  try {
    const prefixo = chaveDoRascunho('');
    const chaves = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(prefixo)) chaves.push(k);
    }
    chaves.forEach((k) => window.localStorage.removeItem(k));
  } catch (e) { /* sem armazenamento: nada a apagar */ }
}

export function lerRascunho(usuarioId, agora = Date.now()) {
  if (semUsuario(usuarioId)) return null;
  let bruto = null;
  try { bruto = window.localStorage.getItem(chaveDoRascunho(usuarioId)); } catch (e) { return null; }
  if (!bruto) return null;
  let r = null;
  try { r = JSON.parse(bruto); } catch (e) { r = null; }
  const salvo = r && typeof r === 'object' ? Date.parse(r.salvo_em) : NaN;
  const valido = r && typeof r === 'object' && r.versao === VERSAO_RASCUNHO && Array.isArray(r.itens)
    && Number.isFinite(salvo) && agora - salvo <= VALIDADE_MS && salvo - agora <= VALIDADE_MS;
  if (!valido) {
    apagarRascunho(usuarioId);
    return null;
  }
  return r;
}

/** Grava; devolve `false` quando o navegador recusou (a tela não avisa: o rascunho é uma rede, não uma promessa). */
export function gravarRascunho(usuarioId, dados, agora = Date.now()) {
  if (semUsuario(usuarioId)) return false;
  try {
    window.localStorage.setItem(chaveDoRascunho(usuarioId), JSON.stringify({
      ...dados, versao: VERSAO_RASCUNHO, salvo_em: new Date(agora).toISOString(),
    }));
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * Há o que guardar? A data do pedido (nasce hoje) e o IPI padrão (nasce 0) sozinhos não contam: são o formulário vazio. Sem
 * conteúdo, o formulário APAGA o rascunho (quem tirou tudo o que tinha digitado não quer ver a faixa na próxima vez).
 */
export function rascunhoTemConteudo(d) {
  if (!d) return false;
  const preenchido = (v) => v !== '' && v != null;
  return Boolean(
    preenchido(d.fornecedorId) || preenchido(d.osId) || preenchido(d.previsaoEntrega)
    || String(d.observacoes || '').trim() !== ''
    || (Array.isArray(d.itens) && d.itens.length > 0)
    || Object.values(d.condicoes || {}).some(preenchido)
    || Object.values(d.encargos || {}).some(preenchido),
  );
}

/** `10/12 às 14:35`, no fuso de quem olha. */
export function quandoFoiSalvo(salvoEm) {
  const d = new Date(salvoEm);
  if (Number.isNaN(d.getTime())) return '';
  const dois = (n) => String(n).padStart(2, '0');
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)} às ${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

export const literalRascunho = (salvoEm) => `Há um rascunho de pedido não salvo, de ${quandoFoiSalvo(salvoEm)}.`;
export const LITERAL_RASCUNHO_AJUDA = 'Ele fica só neste navegador. Enquanto você não escolher, o que for digitado agora não é guardado.';
