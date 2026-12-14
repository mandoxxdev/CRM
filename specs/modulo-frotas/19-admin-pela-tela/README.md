# 19 — Administrador de Frota pela tela Perfis de acesso

> **Status:** 🟢 **entregue na Etapa 8** (2026-10-28), na `main`, `a8a8d885` (esquema) a `09a4a661` (integração), mais o fechamento. Pedido do André: "nas permissões do módulo, permitir setar como admin
> do módulo (além de motorista e consulta)".
> **Plano:** [`docs/superpowers/plans/2026-10-28-frotas-etapa8-admin-destinos-condutor.md`](../../../docs/superpowers/plans/2026-10-28-frotas-etapa8-admin-destinos-condutor.md)
> (RN-F8.01–11, 40) · **Design:** [`…/specs/2026-10-28-frotas-etapa8-admin-destinos-condutor-design.md`](../../../docs/superpowers/specs/2026-10-28-frotas-etapa8-admin-destinos-condutor-design.md) (seção A)
> · **Apresentação:** `docs/frotas/novidades-por-etapa.md` (Etapa 8) · **Manual:** `docs/frotas/manual-do-sistema.md` (3.8)

## O que é

Desde a Etapa 2 (feature 15), **Frota → Perfis de acesso** dá **Consulta** e **Motorista**; **Administrador de Frota** só vinha do
cadastro de usuário (checkbox "administra o módulo"), que é tela do administrador do sistema. O gestor da frota não conseguia fazer
um substituto administrador sem pedir ao TI. Agora o seletor tem a terceira opção, **Administrador de Frota**, e tirar é escolher
outra opção.

## Como funciona por baixo (e por quê)

A fonte do administrador **continua** sendo `usuarios.admin_modulos` (`["frota"]`): `getPerfilFromUser` e a tela leem isso antes de
qualquer linha de perfil. Gravar `ADMIN_FROTA` só em `perfil_frota_usuario` não serviria — `syncModuleAdminProfiles` roda em todo save
do cadastro de usuário e **apaga** essa linha quando `admin_modulos` não tem `frota` (medido na Fase 0). Então o `PUT` escreve `frota`
em `admin_modulos` (e a linha espelho, como o sync faria); tirar é o inverso. Superadmin e `role` admin continuam **forçados** (409):
isso não se mexe pelo Frota.

## Regras de negócio — checklist

| RN | Regra | Estado | Commit |
|---|---|---|---|
| RN-F8.01 | `classificarPerfilFrota`: `forcado` (superadmin, role admin) ≠ `admin_modulo` (só `admin_modulos` frota) | [x] | `bd546050` |
| RN-F8.02 | `PUT ADMIN_FROTA` escreve `frota` em `admin_modulos` + linha espelho; resposta `origem 'admin_modulo'` | [x] | `bd546050` |
| RN-F8.03 | `PUT` CONSULTA/MOTORISTA/`null` num `admin_modulo` tira `frota`, apaga o espelho e grava o pedido | [x] | `bd546050` |
| RN-F8.04 | `forcado` → 409 `PERFIL_FORCADO`, mensagem nova (só superadmin/administrador do sistema) | [x] | `bd546050` |
| RN-F8.05 | Mensagem de perfil inválido e `perfis` do `GET` com os três | [x] | `bd546050` |
| RN-F8.06 | O próprio perfil → 409 `PROPRIO_PERFIL`, inclusive administrador | [x] | `bd546050` |
| RN-F8.07 | Ida e volta pelo login real: `/perfis-usuario` 200 → 403; `/dashboard` 200 → 403 | [x] | `bd546050`, `09a4a661` |
| RN-F8.08 | O sync do núcleo rodado com a lista **atual** não desfaz; o `PUT /usuarios/:id` com a lista **velha** (cadastro aberto antes) desfaz — fixado e declarado (B81). *O plano dizia "o sync com a lista velha desfaz"; medido: sozinho ele só apaga a linha espelho — quem desfaz é a coluna reescrita* | [x] | `bd546050` |
| RN-F8.09 | Tela: três opções; `admin_modulo` com seletor; `forcado` com etiqueta | [x] | `85e031e4` |
| RN-F8.10 | Escolher Administrador pede confirmação; Cancelar não chama o servidor | [x] | `85e031e4` |
| RN-F8.11 | Texto de ajuda da tela | [x] | `85e031e4` |

## Spec que estava errada

- A feature **15** dizia (`README.md` e `permissions.js:53`): *"ADMIN_FROTA não: vem do cadastro de usuário (admin_modulos)"* como
  limite de desenho. **Deixa de ser verdade nesta etapa** — a tela passa a escrever o `admin_modulos`. A frase na 15 fica com a nota.
- `frotasPerfis.api.test.js` RN-F2.02/04 tratavam o admin do módulo (usuário 6) como `forcado`. Passa a `admin_modulo` (RN-F8.01);
  o teste muda **junto com a spec**, não antes.

## Etapa 356 (2026-12-14) — o menu de quem deixa de ser administrador muda sem recarregar (C22)

Plano: [`2026-12-14-frotas-etapa356-revisao-vigente-consumo-e-menu.md`](../../../docs/superpowers/plans/2026-12-14-frotas-etapa356-revisao-vigente-consumo-e-menu.md).

- [x] **RN-356.05** toda resposta de `/api/frotas/*` depois do `frotaAuth` leva o cabeçalho `X-Frota-Perfil` (`getPerfilFromUser` de quem
  pediu), exposto ao navegador (`Access-Control-Expose-Headers`) — inclusive o 403 do perfil — `62252d52`
- [x] **RN-356.06** o interceptor de `services/api.js` dispara `frota:perfil-do-servidor`; o `Layout` (`useRenovarPerfilFrota`) chama
  `refreshUser` quando o perfil diverge do menu, uma vez por perfil divergente; igual de novo zera a marca (B121) — `62252d52`
- [x] Integração: tirar o administrador pela rota de Perfis (e pelo serviço) → o pedido seguinte da pessoa, pelo login real, já leva o
  perfil novo no cabeçalho — `62252d52`

Testes: `frotasEtapa356.api.test.js`, `client/src/services/apiPerfilFrota.test.js`, `FrotasMenuSemRecarregar.test.js`. Fica: o menu muda
na resposta seguinte, não no instante (C32). *Até aqui esta spec não citava o C22; as novidades diziam "resolvido só para o Painel".*

## O que fica de fora

- Trilha de quem deu/tirou administrador (B26 continua: o Frota não tem trilha).
- Dar administrador a quem não tem acesso ao módulo Frota (o acesso continua no cadastro de usuário — B27).
