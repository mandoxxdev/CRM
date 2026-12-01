# Compras Etapa 307 — avisos de CNPJ e de e-mail no modal "Editar fornecedor" do grupo homologado

> Plano da etapa (01/12/2026). Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-01_avisos-no-fornecedor-do-grupo-homologado.md`
> (`b019e529`, 45min). Numeração unificada: continua da 306 (Compras).

## Por que esta

A "próxima tarefa detalhada" do plano da 306. Os avisos de CNPJ (305) e de e-mail (306) estão só na ficha do fornecedor (página e F2). A
outra porta de edição de cadastro — o lápis do cartão em **Compras → Fornecedores homologados → (grupo)** — grava CNPJ e e-mail sem aviso.

Medido (Fase 0, sobre `ed8847fe`):
- `client/src/components/FornecedoresDoGrupo.js` — modal *Editar fornecedor* (`:336-401`): CNPJ em texto livre (`editCnpj`, sem máscara,
  `type="text"`), e-mail `type="email"` (`editEmail`), o `<form>` **sem** `noValidate`; o `PUT /compras/fornecedores/:id` manda `cnpj` e
  `email` aparados (`:119-128`). A tela já carrega `GET /compras/fornecedores` em `todosFornecedores` (`:54`, todos os status, todos os grupos).
- Helpers prontos: `utils/cnpj.js` (`AVISO_CNPJ_INVALIDO`, `avisoCnpjDuplicado`, `cnpjSoComDigitos`, `fornecedoresComMesmoCnpj`,
  `nomeNoAvisoCnpj`, `validarCNPJ`, `somenteDigitos`) e `utils/email.js` (`emailsForaDoFormato`, `avisoEmailForaDoFormato`). A classe
  `.fornecedor-aviso-campo` mora em `compras/FornecedorForm.css`, que já chega a esta tela pelo `FornecedorModal` → `FornecedorFicha`
  (import estático); o import explícito entra para não depender disso.
- **A premissa do plano da 306 estava errada:** *"a suíte que `FornecedoresDoGrupo.js` nunca teve"* — `FornecedoresDoGrupo.test.js` existe
  desde a Etapa 103 (`98d4653f`, 8 cenários do grupo desativado, montados por um `Route` com o mesmo caminho). A lista "O que ainda NÃO existia
  em Compras depois da 40" do `specs/modulo-compras/README.md` repete a mesma frase e é corrigida no fechamento.
- Ponto de atenção medido: o `<input type="email">` dentro de um `<form>` sem `noValidate` faz o **navegador** recusar o envio de
  *"compras@"* (balão nativo) — o jsdom não faz isso. Hoje o modal já é assim (o navegador bloqueia alguns formatos, aceita outros como
  `a@x`). Ver RN-307.04.

## Decisões (letra B de `docs/compras-novidades-por-etapa.md`)

- **B107 — o aviso de CNPJ repetido do grupo usa a lista que a tela já carregou.** O modal compara com `todosFornecedores` (o
  `GET /compras/fornecedores` da carga da tela, recarregado depois de cada salvar/vincular/remover). **Descartado:** um `GET` novo a cada CNPJ
  válido, como na ficha — só pegaria um fornecedor cadastrado por outra pessoa enquanto a tela estava aberta, e o aviso não impede nada.
  Fase 2 (3): logo depois de salvar, o recarregar não é esperado — abrir outro fornecedor nessa fração de segundo compara com a lista de
  antes do salvar (o aviso pode citar ou deixar de citar o que acabou de mudar). Aceito: dura o tempo do recarregar e não bloqueia nada.
  Reversível: trocar `todosFornecedores` pela leitura da ficha.
- **B108 — o modal passa a ter `noValidate`.** Sem ele, o navegador recusa *"compras@"* com o balão dele, antes do aviso, e aceita *"a@x"*
  — duas réguas diferentes da ficha (que é `noValidate` desde a 34) e um bloqueio que a B106 diz que não existe. **Descartado:** manter o
  balão do navegador (bloqueio parcial e diferente da ficha). O único `required` do formulário (Razão social) já é conferido no `handleSaveEdit`
  com o toast *"Razão social é obrigatória"*. Reversível: tirar o atributo.

## Regras de negócio

- **RN-307.01 — CNPJ com dígito errado.** No modal *Editar fornecedor* da tela do grupo, abaixo do campo CNPJ, o aviso
  (`data-testid="aviso-cnpj-invalido"`, `role="status"`, classe `fornecedor-aviso-campo`) *"CNPJ inválido. Verifique os dígitos."* aparece
  quando o CNPJ é conferível (tem dígito e só dígitos, `.`, `/`, `-` e espaço — `cnpjSoComDigitos`) e não é válido, **e** tem 14 dígitos
  (aparece na hora, inclusive ao abrir) **ou** o usuário já saiu do campo (incompleto só depois de sair; digitar de novo esconde até sair).
  Com letra (texto livre antigo, "ISENTO") ou vazio: nada. Fase 2 (2): o campo do modal não tem máscara — com 15 dígitos ou mais o aviso
  só aparece depois de sair do campo (na ficha a máscara corta em 14). Aceito e declarado; a máscara no modal fica fora desta etapa.
- **RN-307.02 — CNPJ já cadastrado.** Com o CNPJ conferível (RN-307.01, Fase 2 (1)) e de 14 dígitos válidos (digitados ou já gravados ao abrir), o aviso (`data-testid="aviso-cnpj-duplicado"`,
  mesma classe e `role`) *"CNPJ já cadastrado em outro fornecedor: <nomes>. Confira antes de salvar."* cita os **outros** fornecedores de
  `todosFornecedores` com os mesmos 14 dígitos em qualquer máscara (o próprio, pelo `id`, fica fora), com `nomeNoAvisoCnpj` (razão social,
  senão fantasia, senão *"Fornecedor #id"*; *" (inativo)"* quando inativo), juntos por `, `. Fornecedor de outro grupo ou sem grupo conta (B107).
  Fase 2 (4): se a leitura da lista falhou na carga da tela, a lista fica vazia e não há aviso de repetido (como a ficha: falha = sem aviso).
- **RN-307.03 — e-mail fora do formato.** Abaixo do campo E-mail, o aviso (`data-testid="aviso-email-invalido"`, mesma classe e `role`)
  *"E-mail fora do formato: <pedaços>. Confira antes de salvar."* (a régua da RN-306.05: `emailsForaDoFormato`) aparece quando há pedaço fora
  do formato **e** o usuário não está digitando no campo: digitar esconde até sair; sair mostra; ao abrir a edição de um cadastro assim aparece
  sem passar pelo campo.
- **RN-307.04 — nada bloqueia.** Com qualquer aviso, o **Salvar** continua habilitado e o `PUT /compras/fornecedores/:id` leva o mesmo corpo
  de antes (CNPJ e e-mail aparados, como digitados). O formulário é `noValidate` (B108): *"compras@"* salva como os outros.
- **RN-307.05 — cada abertura começa limpa.** Abrir o modal de outro fornecedor (ou o mesmo de novo) zera "saiu do CNPJ" e "digitando o
  e-mail": os avisos são os do cadastro aberto. O zerar mora no `useEffect([editingFornecedor])` que já preenche o formulário — todo
  fechar (Salvar, Cancelar, ×, fundo) volta `editingFornecedor` a `null`, então reabrir o mesmo passa por `null → f` (Fase 2 (5)).

## Contratos

- Nenhuma rota nova; servidor inalterado. O `PUT` do modal não muda.
- `FornecedoresDoGrupo.js` importa os helpers de `./../utils/cnpj` e `./../utils/email` e `./compras/FornecedorForm.css`.

## Fluxo até o último gesto (pergunta 4 da Fase 2)

Grupo → lápis do cartão → modal com os avisos do cadastro gravado → editar CNPJ/e-mail (avisos acompanham) → **Salvar** → `PUT` igual ao de
antes → toast *"Fornecedor atualizado"* → modal fecha → `loadData` recarrega `todosFornecedores` (o próximo aviso de repetido vê o que acabou
de ser gravado) → abrir outro fornecedor: avisos do outro (RN-307.05). **Cancelar**/×/fundo: fecha sem gravar; reabrir começa limpo.

## Tasks

| # | Task | Tipo | Estado |
|---|---|---|---|
| T1 | Avisos no modal + `noValidate` + import do CSS; testes num arquivo novo `FornecedoresDoGrupoAvisos.test.js` montado pela rota real (`AppRoutes` + `MemoryRouter`, molde `CompararCotacoes.test.js`), RN-307.01 a 05 | tronco (executor único) | feita `b804f03b` (Fase 5 `99c6dc1a`) |
| T2 | Fechamento (novidades, spec/mapa corrigindo "nunca teve suíte", manual, guia, plano, estimado × realizado) | — | feita (commit de fechamento) |

Integração: os cenários entram pela URL `/compras/fornecedores-homologados/grupo/7` com o `AppRoutes` real → cartão → lápis → modal → Salvar →
`PUT` (corpo conferido inteiro).

## Fase 2 (revisor fresco, as quatro perguntas) — achados incorporados

1. **Importante — repetido sem "conferível":** a RN-307.02 dizia só "14 dígitos válidos"; um texto livre como *"CNPJ 11.222.333/0001-81"*
   avisaria repetido no modal e não na ficha. Fica: conferível **e** válido, como a ficha.
2. **Importante — campo sem máscara aceita mais de 14 dígitos:** declarado na RN-307.01 (15 dígitos só avisam ao sair).
3. **Menor — lista velha logo depois de salvar:** declarado junto da B107.
4. **Menor — falha da leitura da lista:** escrito na RN-307.02 e com cenário (307k); o (307j) prova o "conferível" do achado 1.
5. **Menor — onde zerar:** no `useEffect([editingFornecedor])`; conferido que todo fechar volta a `null`.
6. **Informativo:** literais, `data-testid`, `role` e classe iguais à ficha; a lista traz todos os status; B108 não abre brecha (o
   `required` da razão social já é coberto pelo toast; `maxLength` do telefone limita a digitação, não o envio); nada compartilhado com outras
   suítes.

## Execução (2026-12-01)

- **T1** — `b804f03b`. Os testes (307a)–(307k) num arquivo novo, `FornecedoresDoGrupoAvisos.test.js`, montado pela URL real com `AppRoutes`
  (molde `CompararCotacoes.test.js`), vermelhos antes da implementação (9/9 na primeira rodada; (307j) e (307k) vieram da Fase 2). Os campos
  CNPJ e E-mail do modal ganharam `data-testid` (`grupo-editar-cnpj`, `grupo-editar-email`). **13 sabotagens** por `perl` com âncora contada
  (= 1) e `md5sum` antes/depois/restaurado por cópia, **todas vermelhas**: incompleto avisando sem sair do campo, digitar sem esconder, os
  estados sem zerar ao abrir, repetido sem "conferível", o próprio na lista, aviso de e-mail durante a digitação, sair do e-mail sem efeito,
  sem `noValidate`, classe errada, salvar bloqueado pelo aviso, repetido comparando só com o grupo, "digitando" ligado ao abrir, régua de 15
  dígitos.
- **Divergência do plano:** a RN-307.05 mandava zerar no `useEffect([editingFornecedor])`; a Fase 5 mostrou que o efeito deixava o primeiro
  desenho do modal com o estado do anterior — o preenchimento foi para o clique do lápis (`abrirEdicaoFornecedor`), e o efeito saiu.

## Fase 5 (revisor fresco, adversarial, com sondas executadas) — achados

1. **Médio, reproduzido e corrigido — o "conferível" do aviso de inválido sem prova:** trocar `editCnpjConferivel` por "tem dígito" passava
   19/19 (nenhum cenário com letra **e** dígitos incompletos). O (307c) ganhou *"DE 123"* + sair do campo → sem aviso; a sabotagem fica
   vermelha.
2. **Baixo, reproduzido e corrigido — abrir outro fornecedor desenhava os avisos do anterior:** o preenchimento num efeito rodava depois do
   primeiro commit; com *"11.2"* e *"x"* deixados em A, abrir B (vazio) inseria os dois avisos de A e os tirava no mesmo clique (sem piscada
   visível no React 18, mas duas regiões `role="status"` anunciadas). Agora o preenchimento e o zerar rodam no clique. (307l) espiona
   `appendChild`/`insertBefore` no momento da inserção (um `MutationObserver` só via o estado final — a primeira versão do teste passava com o
   defeito). Sabotagens: o preenchimento adiado para depois da abertura → (307l) vermelho; sem o zerar → (307h), (307i) vermelhos.
- Conferido e certo pelo revisor: as regras seguem a ficha linha a linha (funções, frases, `role`, classe, condições); o próprio sai pelo `id`;
  lista que falha = sem repetido; o `PUT` igual; `noValidate` sem brecha; a suíte antiga continua verde; Vincular, Remover, Novo, F2 e foto
  não tocados.

## Verificação final (depois do último conserto, `99c6dc1a`)

- client `CI=true npx react-scripts test --watchAll=false --maxWorkers=2` **291/291 suítes, 3709/3709 testes**.
- `CI=true npx react-scripts build` **Compiled successfully**.
- **Servidor não rodado:** nada de `server/` mudou nesta etapa (`git diff ed8847fe HEAD -- server` vazio); as suítes do servidor ficam como
  na 304 (718/722 com as 4 aceitas de outro desenvolvedor; 44/44; 4/4; 3/3; 16/16).

## Próxima tarefa detalhada

A fila do Compras (`specs/modulo-compras/README.md`) segue sem item pedido executável: o **9** espera a compradora. Candidatos sem resposta de
negócio, medir antes de prometer (Fase 0):
- **Máscara de CNPJ no modal *Editar fornecedor* do grupo** (`FornecedoresDoGrupo.js`, campo `grupo-editar-cnpj`, hoje texto livre): a
  ficha usa `formatarCNPJ` ao digitar e `formatarCNPJCompleto` ao abrir (só mascara 14 dígitos sem letra — o texto livre antigo fica como
  está, F1 da 34). Com a máscara, o caso dos 15 dígitos da RN-307.01 deixa de existir. Pequeno (~30 min); sozinho não fecha 1h.
- **Cenário do selo "Inativo" no cartão do grupo** (o F3-cliente da Etapa 40, `data-testid="fornecedor-inativo"`): verificado só por build
  desde a 40 — entra em `FornecedoresDoGrupoAvisos.test.js` ou na suíte da 103 (mesmo molde de montagem).
- **Recusa de CNPJ ou de e-mail (B103/B106 virarem bloqueio)** continua **não** executável sem o Compras dizer o que fazer com os cadastros
  antigos.
- Pontos de atenção: a tela do grupo agora tem **duas** suítes — `FornecedoresDoGrupo.test.js` (Etapa 103, monta o componente num `Route` com
  o mesmo caminho) e `FornecedoresDoGrupoAvisos.test.js` (307, monta pelo `AppRoutes`). O modal é preenchido em `abrirEdicaoFornecedor`
  (no clique), não mais num efeito; quem abrir o modal por outro caminho tem de chamar essa função. O aviso de repetido usa
  `todosFornecedores` (B107).

### Retro

- Rodadas de correção até verde: 1 (Fase 5).
- Achados da revisão: Fase 2, 6 (2 importantes — repetido sem "conferível", campo sem máscara aceitando 15 dígitos —, 3 menores, 1
  informativo); Fase 5, 1 médio + 1 baixo, os dois reais e reproduzidos, 0 ruído.
- Paralelismo: nenhum galho (um executor); os revisores rodaram enquanto o executor escrevia testes e documentação.
- Sabotagens: 13 (T1) + 3 (Fase 5) — todas vermelhas no fim. Um teste nasceu vazio e foi pego antes do commit: a primeira versão do (307l)
  usava `MutationObserver` e passava com o defeito.
- Defeito que escapou: — (preencher na próxima etapa). Da 306: nenhum conhecido; a premissa "a tela nunca teve suíte" do plano dela estava
  errada (corrigida aqui).
