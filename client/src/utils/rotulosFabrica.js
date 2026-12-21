/**
 * Fabrica 1 (Etapa 374; RN-FB.14) — como as telas da Fabrica escrevem data e situacao. Um lugar so: `dd/mm/aaaa` e a palavra por extenso.
 *
 * O dia gravado sem hora (`2026-12-18`) e aquele dia: passar por `new Date()` o leria como meia-noite UTC, a vespera no Brasil. O texto que
 * nao e data aparece como esta gravado, em vez de sumir.
 */
import { rotuloDoStatus } from './coresStatus';
import { formatarDataDoBanco } from './dataLocal';
import { formatDateTimeBR } from './formatDate';

const VAZIO = '—';
const vazio = (v) => v === null || v === undefined || String(v).trim() === '';

// os que o rotulo comum (coresStatus) escreveria sem acento
const ROTULOS = {
  ferias: 'Férias', licenca: 'Licença', fabricacao: 'Fabricação', producao: 'Produção', nao_planejada: 'Não planejada',
};

/** 'em_uso' -> 'Em uso', 'ALTA' -> 'Alta', 'ferias' -> 'Férias'. Serve a situacao, prioridade e tipo. */
export function porExtenso(valor, semValor = VAZIO) {
  if (vazio(valor)) return semValor;
  const chave = String(valor).trim().toLowerCase();
  return ROTULOS[chave] || rotuloDoStatus(chave);
}

/** A coluna que guarda so o dia: `dd/mm/aaaa`. */
export function dia(valor, semValor = VAZIO) {
  if (vazio(valor)) return semValor;
  return formatarDataDoBanco(String(valor), String(valor), { soData: true });
}

/** O horario digitado na tela (`2026-12-18T07:30`, hora local) ou o instante com fuso: `dd/mm/aaaa hh:mm`. */
export function diaEHora(valor) {
  if (vazio(valor)) return VAZIO;
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(String(valor).trim());
  if (m) return `${dia(m[1])} ${m[2]}`;
  const texto = formatDateTimeBR(valor);
  return texto === VAZIO ? String(valor) : texto;
}

/** 2.5 -> '2,5h'; 8 -> '8h'; sem valor -> travessao. */
export function horas(valor) {
  return vazio(valor) || Number.isNaN(Number(valor)) ? VAZIO : `${Number(valor).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}h`;
}

/** Numero da planilha: o que nao e numero fica em branco, nunca vira texto nem zero inventado. */
export const numero = (v) => (vazio(v) || Number.isNaN(Number(v)) ? null : Number(v));

/** A lista do seletor com o que ja esta gravado no registro, quando ele saiu dela (colaborador inativo, OS encerrada ou excluida). */
export function comOGravado(lista, id, opcao) {
  if (vazio(id) || (lista || []).some((x) => String(x.id) === String(id))) return lista || [];
  return [{ id, ...opcao }, ...(lista || [])];
}

export const fraseDoErro = (e, padrao) => (e && e.response && e.response.data && e.response.data.error) || padrao;
