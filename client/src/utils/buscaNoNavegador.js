/**
 * Etapa 160 (RN-160.06) — a busca que as telas fazem no navegador, sobre a lista que já carregaram.
 *
 * O termo e cada valor passam pela mesma forma: texto (nulo e não texto viram ''; número vira o texto dele), composto (NFC — o "ção"
 * colado de um PDF vem decomposto), aparado e em minúsculas pelo JavaScript (que baixa a letra acentuada: "SÃO" → "são"). O acento
 * conta, como nas buscas do servidor ("sao" não acha "SÃO" — B1013).
 *
 * Etapa 380 (continuação 2, B1913): as irmãs `normalizarBuscaSemAcento`/`casaBuscaSemAcento` tiram também as marcas (o acento, a cedilha,
 * o til), dos dois lados — a mesma régua das buscas do servidor do Almoxarifado (B1888: "oculos" acha "Óculos"). Usadas nos filtros
 * feitos na tela do Almoxarifado; fora dele `casaBusca` continua contando o acento (B1889).
 *
 * Continuacao 3 (Etapa 381, B1918): as duas telas do Operacional (Horas Extras e Atividades) passaram para `casaBuscaSemAcento`; nenhuma
 * tela usa mais `casaBusca` (fica, com o teste dela, para quem precisar que o acento conte).
 */

/** A forma comparável de um termo ou de um valor. */
export function normalizarBusca(x) {
  if (x === null || x === undefined) return '';
  if (typeof x !== 'string' && typeof x !== 'number') return '';
  return String(x).normalize('NFC').trim().toLowerCase();
}

/** true se o termo está vazio (só espaços, nulo, não texto) ou se algum dos valores o contém. */
export function casaBusca(termo, ...valores) {
  const t = normalizarBusca(termo);
  if (!t) return true;
  return valores.some((v) => normalizarBusca(v).includes(t));
}

/** A forma comparável sem acento: a de `normalizarBusca`, decomposta (NFD) e sem as marcas ("Ação" → "acao"). */
export function normalizarBuscaSemAcento(x) {
  return normalizarBusca(x).normalize('NFD').replace(/\p{M}/gu, '');
}

/** Como `casaBusca`, sem contar o acento ("valvula" acha "VÁLVULA", "óculos" acha "OCULOS"). */
export function casaBuscaSemAcento(termo, ...valores) {
  const t = normalizarBuscaSemAcento(termo);
  if (!t) return true;
  return valores.some((v) => normalizarBuscaSemAcento(v).includes(t));
}
