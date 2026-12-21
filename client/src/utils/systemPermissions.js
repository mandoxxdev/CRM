export function parseAdminModulos(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function isTruthyFlag(value) {
  return value === 1 || value === true || value === '1';
}

export function isSuperAdmin(user) {
  return isTruthyFlag(user?.is_superadmin) || isTruthyFlag(user?.isSuperAdmin);
}

export function isSystemAdmin(user) {
  return isSuperAdmin(user) || String(user?.role || '').toLowerCase() === 'admin';
}

export function canManageUsers(user) {
  return isSystemAdmin(user);
}

export function canDeleteUsers(user) {
  return isSuperAdmin(user);
}

export function isModuleAdmin(user, module) {
  if (!module) return false;
  if (isSuperAdmin(user)) return true;
  return parseAdminModulos(user?.admin_modulos).includes(module);
}

export function canDeleteAlmoxRequisicao(user) {
  return isSuperAdmin(user) || isModuleAdmin(user, 'almoxarifado') || String(user?.role || '').toLowerCase() === 'admin';
}

export function hasAlmoxAdminPerfil(user) {
  return String(user?.perfil_almoxarifado || '').toUpperCase() === 'ADMINISTRADOR';
}

export function canConfigureModule(user, module) {
  if (!module) return false;
  // isSystemAdmin (e não só isSuperAdmin): role "admin" é administrador de sistema em
  // todo o resto do app (bypassModuleRestrictions, canManageUsers, módulo Admin). Só
  // aqui ele ficava de fora — um admin abria o módulo Administrativo pelo portão de
  // módulo e era devolvido para a seleção pelo portão da tela de configurações.
  if (isSystemAdmin(user)) return true;
  if (isModuleAdmin(user, module)) return true;
  if (module === 'almoxarifado' && hasAlmoxAdminPerfil(user)) return true;
  if (module === 'frota' && hasFrotaAdminPerfil(user)) return true;
  return false;
}

// Etapa 359 (G9 do Compras, RN-359.07; B1777, B147 do Compras): COPIA EXATA do `canConfigureModule` do SERVIDOR
// (server/services/systemPermissions.js) — sem o administrador do sistema sozinho, que o servidor recusa nas gravacoes de configuracao. A
// barra de modulos da tela de Configuracoes usa esta, para nao oferecer o modulo que o servidor recusa. O `canConfigureModule` acima continua
// aceitando o administrador do sistema de proposito (menu lateral, Propostas e as telas do almoxarifado somente leitura das Etapas 125/126 —
// B808/B811). `configurarModuloClienteServidor.api.test.js` le este arquivo e compara esta funcao com a do servidor.
export function podeConfigurarModulo(user, module) {
  if (!module) return false;
  if (isSuperAdmin(user)) return true;
  if (isModuleAdmin(user, module)) return true;
  if (module === 'almoxarifado' && hasAlmoxAdminPerfil(user)) return true;
  if (module === 'frota' && hasFrotaAdminPerfil(user)) return true;
  return false;
}

export function canAccessAdministrativoConfig(user) {
  return canConfigureModule(user, 'administrativo') || canConfigureModule(user, 'comercial');
}

export function canConfigureAlmox(user) {
  return canConfigureModule(user, 'almoxarifado');
}

// Etapa 125 (C259, RN-15; B808): quem o SERVIDOR deixa gravar a configuracao do almoxarifado — o `canConfigureAlmox` de
// server/services/systemPermissions.js (`denyUnlessAlmoxAdmin`), que NAO aceita o administrador do sistema sozinho. O
// `canConfigureAlmox` daqui aceita (abre a tela), e por isso o administrador do sistema via botoes que respondiam 403. Usado para
// esconder o que o servidor recusaria; quem decide continua sendo o servidor.
export function podeGravarConfigAlmox(user) {
  if (!user) return false;
  return isSuperAdmin(user) || isModuleAdmin(user, 'almoxarifado') || hasAlmoxAdminPerfil(user);
}

// Fora da tela do almoxarifado, quem abre a requisicao de outra pessoa — copia de `abreRequisicaoAlheia` do servidor
// (server/services/almoxarifado/permissions.js). Quem decide e o servidor; aqui so esconde o filtro que nao teria efeito.
export function abreRequisicaoAlheia(user) {
  return isSystemAdmin(user) || isModuleAdmin(user, 'almoxarifado')
    || ['ADMINISTRADOR', 'ALMOXARIFE', 'GESTOR'].includes(String(user?.perfil_almoxarifado || ''));
}

export function hasFrotaAdminPerfil(user) {
  return String(user?.perfil_frota || '').toUpperCase() === 'ADMIN_FROTA';
}

export function canConfigureFrota(user) {
  return canConfigureModule(user, 'frota');
}

export function canConfigureOperacional(user) {
  return canConfigureModule(user, 'operacional');
}

export function mergeUserPermissions(authUser, extra = {}) {
  if (!authUser && !extra?.id) return null;
  const base = authUser || {};
  const rawSuperadmin = extra.is_superadmin !== undefined
    ? extra.is_superadmin
    : base.is_superadmin;
  return {
    ...base,
    ...extra,
    role: extra.role ?? base.role,
    is_superadmin: isTruthyFlag(rawSuperadmin) ? 1 : 0,
    admin_modulos: extra.admin_modulos !== undefined
      ? parseAdminModulos(extra.admin_modulos)
      : parseAdminModulos(base.admin_modulos),
    // Etapa 127 (C264, RN-01..RN-05; B818): a chave PRESENTE vale, inclusive null — o servidor (/auth/me, /auth/login e o usuario
    // de /usuarios/:id/grupos) manda as duas SEMPRE, com null para quem nao tem perfil. Com `??` o null caia no valor antigo do
    // localStorage e quem perdia o perfil continuava vendo os botoes ate sair e entrar. So a chave ausente (o `{}` do boot e do
    // applyFreshUser) preserva — o mesmo de admin_modulos e is_superadmin.
    perfil_almoxarifado: extra.perfil_almoxarifado !== undefined ? extra.perfil_almoxarifado : (base.perfil_almoxarifado ?? null),
    perfil_frota: extra.perfil_frota !== undefined ? extra.perfil_frota : (base.perfil_frota ?? null),
  };
}

export function bypassModuleRestrictions(user) {
  return isSuperAdmin(user) || String(user?.role || '').toLowerCase() === 'admin';
}

/** Ghost user feature disabled — always false */
export function isGhostUser() {
  return false;
}

/** Ghost user feature disabled — always false */
export function shouldHideGhostUsers() {
  return false;
}

/** Ghost user feature disabled — no-op, returns all users */
export function filterVisibleUsers(users) {
  return users || [];
}

// Frota Etapa 1 (T7): o perfil do modulo Frota com a MESMA regua do servidor (server/services/frotas/permissions.js,
// getPerfilFromUser): superadmin, admin do modulo frota ou role admin -> ADMIN_FROTA; senao o perfil_frota gravado; senao
// MOTORISTA (sem perfil e chao de fabrica, nao "sem acesso"). So serve para a tela escolher o menu e o redirecionamento;
// quem decide o que pode continua sendo o servidor.
export const PERFIS_FROTA = Object.freeze({ ADMIN_FROTA: 'ADMIN_FROTA', MOTORISTA: 'MOTORISTA', CONSULTA: 'CONSULTA' });

export function perfilFrota(user) {
  if (!user) return PERFIS_FROTA.CONSULTA;
  if (isSuperAdmin(user)) return PERFIS_FROTA.ADMIN_FROTA;
  if (isModuleAdmin(user, 'frota')) return PERFIS_FROTA.ADMIN_FROTA;
  if (String(user.role || '').toLowerCase() === 'admin') return PERFIS_FROTA.ADMIN_FROTA;
  if (user.perfil_frota) return user.perfil_frota;
  return PERFIS_FROTA.MOTORISTA;
}
