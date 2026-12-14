# Almoxarifado — Etapa 359: o Gestor lê a trilha do inventário (B33 b), a contagem dos setores só para quem administra (B41) e a regra de quem configura igual na tela e no servidor (G9)

> Fonte: a estimativa `docs/estimativas/2026-12/estimativa_2026-12-14_vencidas-trilha-setores-configuracao.md` (`32b5434c`, itens 3 a 5, 45 + 30 +
> 30 min) e a "próxima tarefa detalhada" do plano da Etapa 358. Itens **B33 (b)** e **B41** de `docs/almoxarifado-novidades-por-etapa.md`;
> **G9** de `docs/compras-novidades-por-etapa.md`. Letra B: **B1773** a **B1777** (almoxarifado) e **B147** (Compras, a G9).

## Medição (Fase 0, 14/12/2026)

**B33 (b).** A trilha é `GET /api/almoxarifado/auditoria` e `GET /api/almoxarifado/auditoria/opcoes` (`routes/almoxarifado/extended.js`), as duas
com `requirePermission('configurar')` — `configurar` = `[ADMINISTRADOR]`. A trilha do inventário são as linhas `entidade = 'conferencia'`, gravadas
pelas rotas da conferência (`routes/almoxarifado.js`: criação, contagem, conclusão, cancelamento). O Gestor (`inventario` e `ajustar_estoque`) conduz e
conclui o inventário e não vê o próprio registro. `auditoriaAtosEGate.api.test.js` prende GESTOR → 403 nomeando `configurar`. A tela
(`AuditoriaAlmoxarifado.js`) barra por `pode('configurar')`; o item de menu é `adminOnly` no `Layout` (área do mandoxxdev — não mexer).

**B41.** `GET /api/almoxarifado/setores-requisicao` tem só `auth` e devolve `qtd_permissoes` por setor (`sectorMaterialService.listSetores`).
Quem lê: `RequisicaoForm` (o campo Departamento — não usa a contagem) e a aba **Setores** de `ConfiguracoesAlmoxarifado` (*"N regra(s)"*). O gate
irmão (`/:id/permissoes`, B39) é `isSystemAdmin || canConfigureAlmox`, mensagem *"Acesso restrito — administrador do Almoxarifado ou Super
Administrador"*.

**G9.** A divergência é uma linha: o `canConfigureModule` do cliente (`client/src/utils/systemPermissions.js`) aceita `isSystemAdmin` (role
`admin`, sem ser super nem admin do módulo) — acrescentada pelo mandoxxdev em 28/07 —, e o do servidor (`server/services/systemPermissions.js`) não.
Consumidores do cliente: `Configuracoes.js` (`modulosConfiguraveis` — a barra de módulos da tela de Configurações, Etapa 36, a origem da G9),
`Layout` (menu, área do mandoxxdev), `ProtectedModuleConfigRoute`, `ProtectedAlmoxConfigRoute`, `MESLayout` e, por `canAccessAdministrativoConfig`,
`PropostasList` (área do mandoxxdev). No servidor, `canConfigureModule` guarda ~40 portas (as gravações de configuração do almoxarifado, o
`/api/configuracoes`). Precedente: **B808**/**B811** (Etapas 125/126) — "a tela segue o servidor; não alargar o servidor".

## Decisões (letra B)

- **B1773 — (B33 b) ação nova `ler_trilha_inventario` = [ADMINISTRADOR, GESTOR].** As duas rotas da trilha aceitam quem tem `configurar` (tudo, como
  antes) ou `ler_trilha_inventario` (só as linhas `entidade = 'conferencia'`: o filtro é forçado no servidor, e as opções dos filtros saem só dessas
  linhas). **Descartado:** dar `configurar` ao Gestor (abriria a configuração inteira); abrir a trilha inteira (era a opção 2 do B33 — expõe custo,
  requisição e controle de acesso).
- **B1774 — (B33 b) o Gestor que pede outra entidade recebe 403, não lista vazia.** *"Seu perfil lê só a trilha do inventário (conferências)"*. Numa
  trilha, lista vazia parece prova de que nada aconteceu (a regra da tela de auditoria). **Descartado:** ignorar o filtro e devolver as conferências.
- **B1775 — (B33 b) a entrada do Gestor é um botão "Histórico" na tela de Conferências**, que abre a tela de Auditoria já filtrada em Conferência.
  O menu lateral não muda (área do mandoxxdev). **Descartado:** mexer no item *Auditoria* do menu.
- **B1776 — (B41) a contagem some da lista para quem não administra.** Quem não passa no gate do mapa (`isSystemAdmin || canConfigureAlmox`) recebe
  os setores sem `qtd_permissoes`. A tela de requisição não usa o número; a aba administrativa continua com ele. **Descartado:** (1) deixar como
  está; (3) um campo próprio pedido só pela tela administrativa (mudança de contrato maior, sem ganho de exposição).
- **B1777 / B147 (Compras) — (G9) a barra de módulos da tela de Configurações segue a regra do servidor.** Função nova no cliente,
  `podeConfigurarModulo`, cópia exata do `canConfigureModule` do servidor (sem o administrador do sistema sozinho); `modulosConfiguraveis` passa a
  usá-la. Um teste do servidor lê o arquivo do cliente e compara as duas funções numa matriz de usuários × módulos. **Descartado:** (a) alargar o
  servidor (a B808 deixou essa decisão com o André); (b) trocar o `canConfigureModule` do cliente inteiro (mudaria o menu lateral, as Propostas e
  as telas do almoxarifado que as Etapas 125/126 deixaram somente leitura — áreas do mandoxxdev ou decisões já tomadas).

## Regras (RN-359.xx)

- **RN-359.01** — GESTOR, `GET /auditoria` sem filtro de entidade (ou com `entidade=conferencia`): 200, só linhas `entidade = 'conferencia'`.
- **RN-359.02** — GESTOR, `GET /auditoria?entidade=<outra>`: 403 `{ error: 'Seu perfil lê só a trilha do inventário (conferências)' }`.
- **RN-359.03** — GESTOR, `GET /auditoria/opcoes`: `entidades` = só Conferência; `acoes` e `usuarios` só das linhas de conferência.
- **RN-359.04** — os outros perfis sem `configurar` (ALMOXARIFE, COMPRAS, PRODUCAO, ENGENHARIA, CONSULTA, QUALIDADE, sem perfil): 403 de antes,
  nomeando `configurar`. ADMINISTRADOR: tudo, como antes.
- **RN-359.05** — tela de Auditoria para quem só tem `ler_trilha_inventario`: o filtro de entidade fica fixo em Conferência e o texto diz que é a
  trilha do inventário. Botão **Histórico** em Conferências (quem tem a ação) abre `/almoxarifado/auditoria?entidade=conferencia`; a tela começa
  com o filtro da URL.
- **RN-359.06** — `GET /setores-requisicao`: sem `qtd_permissoes` para quem não é `isSystemAdmin || canConfigureAlmox`; com, para quem é.
- **RN-359.07** — `podeConfigurarModulo(user, m)` do cliente = `canConfigureModule(user, m)` do servidor para todo usuário e módulo; a barra de
  módulos de Configurações usa essa função.

## Contrato (congelado)

- `GET /api/almoxarifado/auditoria` e `/auditoria/opcoes` — mesma forma; gate novo (acima); recusa nova RN-359.02.
- `GET /api/almoxarifado/setores-requisicao` — `qtd_permissoes` só para quem administra.
- `GET /api/almoxarifado/minhas-permissoes` — ganha `acoes.ler_trilha_inventario` (a lista de ações sai de `ACAO_PERFIS`).

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [x] **T1** (`4194c727`) — servidor B33 (b): ação `ler_trilha_inventario`, gate `requireAlgumaPermissao(['configurar', 'ler_trilha_inventario'])`
  e filtro forçado nas duas rotas. `trilhaInventarioGestor.api.test.js` 14/14 (vermelho antes: 5 falhas). A matriz de `auditoriaAtosEGate`
  trocou GESTOR 403 → 200 (a regra mudou; 19/19). Controle positivo: conceder a ação a ALMOXARIFE/QUALIDADE/PRODUCAO derruba os cenários desses
  perfis; `configurar` ao Gestor derruba; tirar o filtro forçado da lista, o das opções (com o parâmetro junto) e o do nome (com o parâmetro junto)
  e o `return` do 403 derrubam cada um o seu cenário. (A primeira rodada das sabotagens das opções caía por `SQLITE_RANGE` — parâmetro sobrando,
  não a asserção; refeita tirando a cláusula **e** o parâmetro, cai na asserção certa.)
- [x] **T2** (`4194c727`, rótulo em `a41903c2`) — tela: a Auditoria para quem só lê o inventário (filtro fixo em Conferência, texto *"Trilha do
  inventário"*, a URL `?entidade=` vira o filtro inicial) e o botão **Histórico** em Conferências. Jest: 3 cenários novos na Auditoria, 2 em
  Conferências; o "gate visual" antigo passou a negar as duas ações (negava só `configurar`, que era o gate inteiro). 4 sabotagens vermelhas.
- [x] **T3** (`13a42673`) — servidor B41: `setoresContagemSoAdmin.api.test.js` 8/8 (vermelho antes: os 4 sem administração). Sabotagens: dar o
  número a todos; tirar o `isSystemAdmin` (cai o administrador do sistema).
- [x] **T4** (`76ba06f7`) — G9: `podeConfigurarModulo` + `modulosConfiguraveis`; `configurarModuloClienteServidor.api.test.js` 4/4 (vermelho antes:
  a função não existia — o teste falha alto, nunca passa vazio); `Configuracoes.test.js` com o super no lugar do role admin e o cenário (a2).
  Sabotagens: o cliente aceitar role admin, o servidor aceitar, tirar o Frota da cópia, alinhar o `canConfigureModule` do cliente (o cenário
  congelado), a tela aceitar role admin — todas vermelhas.
- [x] **T5** — integração: em duas metades com o contrato no meio, como nesta base (tela e servidor não rodam juntos): a tela pede
  `entidade=conferencia` (Jest, RN-359.05) e o link do Histórico leva a `/almoxarifado/auditoria?entidade=conferencia`; a rota devolve só
  conferências para o Gestor com e sem o parâmetro (RN-359.01).
- [x] **T6** — revisão própria + fechamento + verificação final.

## Verificação final (358 e 359, uma suíte por vez)

Suítes medidas no fim das duas etapas (358 e 359): servidor **771/774** arquivos — os 2 de Propostas que já falhavam e o
`vencimentosFrotasFinanceiroNoDiaLocal`, que pedia o filtro *Pendente* para uma conta já vencida (a regra mudou na **B1770**; corrigido em
`60fa8189`, 17/17 depois) —, almoxarifado **44/0**, tela **322 suítes / 3975 testes**, build sem aviso.

## Divergências do plano

- **Rótulo da ação (`a41903c2`).** O plano não listava `client/src/utils/permissaoErro.js`; `permissaoErro.test.js` lê o `ACAO_PERFIS` do servidor
  e exige rótulo para cada ação — caiu ao rodar os vizinhos da G9. Rótulo *"consultar o histórico do inventário"*, commit próprio.
- **Revisão própria (Fase 5, feita por mim, sem agente):** um achado no próprio teste (as sabotagens das opções caíam por erro de parâmetro, não
  pela asserção — refeitas); nenhum no código.

## O que ficou de fora (e por quê)

- **A aba *Geral* de Configurações** continua aparecendo para o administrador do sistema e para quem tem a permissão do Administrativo, e o
  servidor recusa a gravação de `/api/configuracoes` a quem não é super/admin de módulo. A G9 pedia a barra de módulos; a *Geral* tem regra própria
  (`canAccessAdministrativoConfig`, que também decide as Propostas — área do mandoxxdev). Registrado em **D (359)** 3 do almoxarifado.
- **O `canConfigureModule` do cliente** continua aceitando o administrador do sistema (menu lateral, Propostas, as telas 125/126) — preso por teste.
- **O item *Auditoria* do menu** continua só de administrador (área do mandoxxdev): o Gestor entra pelo botão Histórico.

## Retro (4 números)

- Rodadas de correção até verde: 1 (o rótulo da ação nova, pego pelos vizinhos antes da verificação final).
- Achados da revisão: 1 real (a sabotagem das opções provava pelo motivo errado), 0 ruído.
- Paralelismo: nenhum (execução sequencial, pedido do André).
- Defeito que escapou: preencher na etapa seguinte. (Da 358 escapou 1, pego na verificação final desta — `60fa8189`, ver o plano da 358.)

## Próxima tarefa detalhada — item 7 da projeção da semana (`estimativa_2026-12-14_projecao-da-semana`, 1h30)

**Lista de motivos obrigatória também no estorno, no bloqueio, no desbloqueio e na devolução** (B1721, B1730; a resposta da projeção: *"incluir,
desligado"*). Hoje o *"obrigatório por tipo"* (Etapas 342/343, Configurações → Motivos de Movimentação) vale só para a Nova Movimentação, a entrada
e a saída rápidas de Materiais e a transferência (**B1721**: *"requisição, recebimento, inventário, estorno, devolução e as automáticas não
mudam"*). Desde as Etapas 344 a 347 o estorno, o bloqueio, o desbloqueio e a devolução **têm** onde escolher o motivo da lista (opcional) — o motivo
de B1721 (*"não têm onde escolher"*) deixou de valer para esses quatro.

- **O que fazer:** uma marcação própria por gesto (estorno, bloqueio, desbloqueio, devolução), **desligada** por padrão, na mesma aba; ligada, o
  gesto sem motivo da lista é recusado com a frase de B1721 adaptada (*"⟨gesto⟩ exige escolher o motivo da lista de motivos cadastrados"*) e a
  janela tira o *"Outro (digitar)"* (como a 343 fez na Nova Movimentação). O motivo de texto continua sendo pedido onde já era.
- **Medir antes:** onde a config dos tipos obrigatórios é gravada e lida (a rota da aba de motivos e o leitor que as telas chamam ao abrir — B1724);
  as quatro rotas (`cancelarMovimentacao`, bloquear/desbloquear lote e série, a devolução) e onde cada uma valida o motivo da lista hoje.
- **Pontos de atenção:** o estorno roda sob a trava por material (CLAUDE.md) — a recusa tem de vir **antes** do claim e do efeito, nunca dentro da
  seção depois de mexer em saldo; a devolução tem duas pernas (Estoque e Quarentena/Sucata) e o motivo dela é **complemento** do motivo de sempre
  (B1739 a B1743) — a obrigação é do complemento. Leitura que falha não muda a tela (B1724). B1730 (o relatório sem estornos) não muda.
