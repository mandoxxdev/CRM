/**
 * Etapa 356 (C22, RN-356.05/06): o perfil do Frota que o SERVIDOR aplicou a quem pediu, lido do cabecalho `X-Frota-Perfil` de qualquer
 * resposta de /api/frotas (sucesso ou erro). O interceptor de `services/api.js` chama `avisarPerfilFrota`; quem desenha o menu (o
 * `Layout`, por `useRenovarPerfilFrota`) ouve o evento e renova o usuario quando diverge. Valor fora dos tres perfis e ignorado.
 */
export const EVENTO_PERFIL_FROTA = 'frota:perfil-do-servidor';
const PERFIS = ['ADMIN_FROTA', 'CONSULTA', 'MOTORISTA'];

export function perfilFrotaDaResposta(response) {
  const h = response?.headers;
  if (!h) return null;
  const p = typeof h.get === 'function' ? h.get('x-frota-perfil') : (h['x-frota-perfil'] ?? h['X-Frota-Perfil']);
  return PERFIS.includes(p) ? p : null;
}

export function avisarPerfilFrota(response) {
  try {
    const perfil = perfilFrotaDaResposta(response);
    if (!perfil || typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent(EVENTO_PERFIL_FROTA, { detail: perfil }));
  } catch (_) { /* aviso de melhor esforco: nunca derruba a resposta */ }
}
