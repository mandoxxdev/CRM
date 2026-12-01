# Compras Etapa 306 — imprimir a comparação de cotações e aviso de e-mail no fornecedor

> Plano da etapa (01/12/2026). Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-01_imprimir-comparacao-e-aviso-de-email.md`
> (`59d1d64a`, 1h30 = 45min + 45min). Numeração unificada: continua da 305 (Compras).

## Por que esta

Os dois candidatos sem resposta de negócio que a "próxima tarefa detalhada" do plano da 305 nomeou; cada um sozinho fica abaixo de 1h.

- **(1) Imprimir a comparação** — medido (Fase 0, sobre `8f0f896a`): `CompararCotacoes.js` desenha a tabela inteira a partir de
  `montarComparacao` (client). O PDF do pedido é gerado **no servidor** (`GET /api/compras/pedidos/:id/documento.pdf`, template
  `pedidoDocumentoHtml.js` + Puppeteer), mas a comparação é montada **na tela** — levá-la ao servidor duplicaria a regra do destaque. O molde de
  impressão de tela que já existe é o de **Frota → Relatórios** (`FrotasRelatorios.js`: `window.print()` + `@media print` em `Frotas.css`).
  Ponto de atenção medido: `.main-content` (`Layout.css:480/537`) tem `height: calc(100vh - 70px)` e `overflow-y: auto`, e `.layout` tem
  `max-height: 100vh; overflow-y: hidden` — sem desfazer isso na impressão, a folha sai cortada na altura da tela. E o CSS de um módulo
  carregado sob demanda continua na página depois que se sai da tela — por isso as regras de impressão valem só com a classe no `<html>`
  que a tela põe enquanto está aberta.
- **(2) Aviso de e-mail** — medido: `FornecedorFicha.js` tem `fornecedor-email` com `type="email"`, mas o `<form>` é `noValidate` (o
  navegador não confere nada); o servidor não confere formato de propósito (`schemas.js:280`, "sem `.email()`"). Molde: o aviso de CNPJ da 305
  (`role="status"`, classe `.fornecedor-aviso-cnpj`, que vira genérica). Nenhum helper de e-mail no client. Só tela.

## Decisões (letra B de `docs/compras-novidades-por-etapa.md`)

- **B105 — a comparação é impressa pelo navegador, não por um PDF do servidor.** O botão **Imprimir** abre a janela de impressão do
  navegador com a folha preparada (paisagem, só a tabela); quem quer PDF escolhe *Salvar como PDF* nela — o mesmo molde de Frota →
  Relatórios. **Descartado:** um `GET /api/compras/cotacoes/comparacao.pdf` no molde do pedido de compra (Puppeteer + template) — a conta da
  comparação (`montarComparacao`, destaque, unidades diferentes) mora na tela e teria de ser duplicada no servidor, com o risco de a folha e a
  tela discordarem. Reversível: a rota pode nascer depois consumindo a mesma conta movida para um módulo compartilhado.
- **B106 — e-mail: vários endereços separados por `;` ou `,` são aceitos; o aviso nunca bloqueia.** Cada pedaço é conferido sozinho e o aviso
  cita só os que não conferem. **Descartado:** aceitar um endereço só (acusaria cadastros antigos com dois e-mails, que o documento do pedido
  imprime como estão) e recusar no salvar (mesmo motivo da B103: travar o cadastro antigo sem o Compras decidir). Reversível: virar bloqueio é
  `setErro` no `handleSubmit` + `.email()` no `FornecedorSchema`.

## Regras de negócio

### Item 1 — imprimir

- **RN-306.01 — o botão.** Na tela **Comparar cotações**, o botão **"Imprimir"** (`data-testid="btn-imprimir-comparacao"`,
  `className="btn-secondary"`, ícone `FiPrinter`, `title="Imprimir a comparação ou salvar em PDF"`) aparece **nas mesmas condições** do
  **Exportar Excel** (só com a tabela; não com a mensagem de erro nem no "Carregando..."). Clicar chama `window.print()` **uma vez**. Nada vai
  ao servidor, nenhum toast.
- **RN-306.02 — a hora da impressão.** Acima da tabela, uma linha **só da folha impressa** (`data-testid="comparar-impresso-em"`, classe
  `comparar-so-impressao`, escondida na tela): *"Impresso em DD/MM/AAAA às HH:MM"* (hora local). A hora é a do clique no **Imprimir** e também
  a do `beforeprint` da janela (quem imprime pelo Ctrl+P ganha a hora certa). A atualização é síncrona (`flushSync`), para entrar na folha.
- **RN-306.03 — a folha.** Com a tela aberta, o `<html>` tem a classe `imprimir-comparacao-cotacoes` (sai ao sair da tela, junto com o
  ouvinte do `beforeprint`, no mesmo `useEffect`). Só com ela, em `@media print` (`CompararCotacoes.css`), tudo com `!important` (Fase 2, 5):
  - somem `.sidebar`, `.mobile-topbar`, `.orion-version-badge`, `.mobile-menu-toggle`, `.sidebar-overlay`, `.bim`, `.Toastify` e tudo com
    `.comparar-sem-impressao` (a barra de botões — Imprimir, Exportar, Voltar — e a frase "Só consulta");
  - `html`, `body`, `#root`, `.layout` e `.layout .main-content` perdem altura fixa, rolagem, margem, respiro e largura presa
    (`display: block`, `height: auto`, `max-height: none`, `overflow: visible`, `margin: 0`, `padding: 0`, `max-width: none`, `width: auto`,
    `transition: none`) — `index.css` prende os três primeiros em 100vh com `overflow: hidden` (Fase 2, 4); a filha de `.main-content` perde a
    caixa de 1600px com 40px de respiro do `apple-desktop.css` (seletor `> *:not(#comparar-cotacoes-nunca)`, o único que supera os nove
    `:not` de lá); o `.table-container` e a tabela perdem a rolagem e a entrada animada (`animation: none`, `opacity: 1`);
  - `.comparar-so-impressao` aparece;
  - a tabela sai em letra 10px (`html.… .layout .comparar-cotacoes .data-table td`, para vencer o `font-size: 13.5px !important` do
    `apple-desktop.css`), texto preto, borda fina, o cabeçalho repetido em cada folha, o rodapé uma vez só no fim (`tfoot` como grupo comum),
    linha sem quebrar no meio quando o navegador deixa, o destaque do menor preço com o fundo (`-webkit-print-color-adjust` e
    `print-color-adjust: exact`, as duas grafias) e os links como texto;
  - página **A4 deitada** (`@page comparacao-cotacoes { size: A4 landscape; margin: 10mm }` + `page: comparacao-cotacoes` no `body` — página
    com nome, para não deitar a impressão de outras telas; nenhum `@page` sem nome).
  Sem a classe no `<html>` nenhuma dessas regras vale (o CSS fica na página depois que se sai da tela).
- **RN-306.04 — o conteúdo é o da tela.** A folha mostra a mesma tabela (cabeçalho de cada cotação, preços, *não cotado*, *menor preço*,
  rodapé) — nenhum dado novo, nada recalculado.

### Item 2 — aviso de e-mail

- **RN-306.05 — o formato.** `utils/email.js`: `emailsForaDoFormato(texto)` separa o texto por `;` ou `,`, apara cada pedaço, ignora os
  vazios e devolve os que **não** casam `^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$` (um `@`, nada de espaço, domínio com ponto, sem ponto no começo,
  no fim ou repetido). Vazio / só espaços / só separadores → `[]`.
- **RN-306.06 — o aviso.** Na ficha do fornecedor (página e F2), abaixo do campo E-mail, o aviso (`data-testid="aviso-email-invalido"`,
  `role="status"`, classe `fornecedor-aviso-campo`) *"E-mail fora do formato: <pedaços>. Confira antes de salvar."* (`<pedaços>` juntos por
  `, `, como digitados, aparados) aparece quando há pedaço fora do formato **e** o usuário não está digitando nele: digitar esconde até sair do
  campo; sair mostra; ao abrir a edição de um cadastro antigo assim, ou quando a consulta do CNPJ preenche o e-mail, aparece sem precisar
  passar pelo campo. **Fase 2 (1):** digitar e apertar Enter salva sem sair do campo — o aviso não chega a aparecer antes do salvar; aceito
  (não bloqueia de todo jeito, e ao reabrir a edição ele aparece). Pedaço repetido ("x; x") é citado duas vezes, como digitado.
- **RN-306.07 — nada bloqueia.** Com o aviso, o Salvar continua habilitado e o corpo do POST/PUT é o mesmo de antes (o e-mail como digitado).
  Servidor inalterado.
- **RN-306.08 — a classe dos avisos.** `.fornecedor-aviso-cnpj` vira `.fornecedor-aviso-campo` (os dois de CNPJ e o de e-mail) — só o nome.

## Contratos

- Nenhuma rota nova; servidor inalterado.
- `client/src/utils/email.js` (novo): `emailsForaDoFormato(texto) → string[]`, `avisoEmailForaDoFormato(pedacos: string[]) → string`.
- `CompararCotacoes.js` exporta `LITERAL_IMPRESSO_EM(data: Date) → 'Impresso em DD/MM/AAAA às HH:MM'` e `CLASSE_IMPRESSAO =
  'imprimir-comparacao-cotacoes'`; importa `./CompararCotacoes.css`.

## Fluxo até o último gesto (pergunta 4 da Fase 2)

- Imprimir: aba Cotações → marcar → **Comparar cotações** → tabela → **Imprimir** → janela do navegador (Imprimir / Salvar como PDF) → volta
  à tela, igual. Sair da tela (Voltar, menu) → a classe sai do `<html>`; imprimir outra tela depois não herda nada. Trocar de comparação pela URL
  → o botão some no "Carregando..." e volta com a tabela nova (mesma condição do Exportar).
- E-mail: digitar *"compras@acme"* → sair → aviso → Salvar → grava (POST/PUT como antes) → a página navega / o F2 fecha. Edição de cadastro
  antigo com *"a@x.com; errado"* → aviso só com *"errado"* → Salvar → PUT igual.

## Tasks

| # | Task | Tipo | Estado |
|---|---|---|---|
| T1 | Botão Imprimir, linha "Impresso em", classe no `<html>`, `CompararCotacoes.css`; testes em `CompararCotacoes.test.js` (RN-306.01 a 04, pela URL, `window.print` espionado; CSS lido do arquivo) | tronco | feita `d946ced2` (Fase 5 `9bc078a3`) |
| T2 | `utils/email.js` + aviso na `FornecedorFicha.js` + classe renomeada; testes em `email.test.js` e `FornecedorForm.test.js` (RN-306.05 a 08, pela página) | galho (arquivos e regra disjuntos de T1) — rodou em sequência, executor único | feita `15be1446` |
| T3 | Fechamento (novidades de compras, mapa, manual, guia, plano, estimado × realizado) | — | feita (commit de fechamento) |

Integração: T1 entra pela URL com `AppRoutes` (rota real → tela → botão → `window.print`); T2 pela página real `/compras/fornecedores/editar/:id`
e `/novo` (aviso → POST/PUT inalterado). Os dois itens não se cruzam.

## Fase 2 (revisor fresco, as quatro perguntas) — achados incorporados

1. **Importante — a folha sairia cortada na 1ª página:** `index.css` prende `html`, `body` e `#root` em `100vh` com `overflow: hidden`;
   o plano só soltava `.layout` e `.main-content`. Fica: os cinco soltos. Por isso a classe foi para o `<html>` (sem `:has()`, que o
   `postcss-preset-env` do CRA poderia reescrever).
2. **Importante — regras que já existem ganhariam das de impressão:** o `overflowX: auto` inline do `.table-container`, o
   `margin-left: var(--ds-sidebar) !important` e o `font-size: 13.5px !important` do `apple-desktop.css`, a largura presa
   (`calc(100vw - 280px)`). Fica: tudo `!important` com seletor mais comprido, `width: auto` e `padding: 0`.
3. **Menor — nome de página dentro de `flex`:** o `page:` foi para o `body` (e `.layout` vira `block` na impressão).
4. **Menor — Enter salva sem sair do campo de e-mail:** o aviso não aparece antes; aceito e escrito na RN-306.06.
5. **Menor — no app instalado do iPhone o `window.print()` pode não fazer nada:** aceito, declarado (o botão é para o computador; o
   Exportar Excel continua lá).
6. **Menor — e-mail no formato `Fulano <a@x.com>` ou separado por `/`:** é acusado; aceito — é aviso, e a base local não tem nenhum (2
   fornecedores com e-mail, os dois limpos). O `:not(#comparar-cotacoes-nunca)` e o reset de `.Toastify` vieram desta leitura (F8).
7. **Informativo:** T1 e T2 independentes de verdade; o F2 usa a mesma ficha e o mesmo CSS; o corpo do POST/PUT não muda; `flushSync` no
   `beforeprint` é seguro (não roda durante render); ninguém mais usa `.fornecedor-aviso-cnpj`.

## Execução (2026-12-01)

- **T2** — `utils/email.js` (`emailsForaDoFormato`, `avisoEmailForaDoFormato`), o aviso na `FornecedorFicha.js` (página e F2) e a classe
  `.fornecedor-aviso-campo` (os dois de CNPJ e o de e-mail). Testes (306e1)–(306e5) e (306f1)–(306f5), vermelhos antes da implementação.
  **8 sabotagens** por `perl` com âncora contada (`grep -cF` = 1) e `md5sum` antes/depois/restaurado por cópia, **todas vermelhas**: aviso
  durante a digitação, sair do campo sem efeito, "digitando" ligado ao abrir, classe antiga, separar só por `;`, pedaço vazio acusado,
  domínio sem ponto aceito, pedaço sem aparar.
- **T1** — botão **Imprimir**, a linha *"Impresso em …"*, a classe no `<html>` e `CompararCotacoes.css`. Testes (306t1)–(306t5); o (306t2) é
  só ausência e passou de primeira — a sabotagem que mostra o botão sempre o derruba (e o (305t2) junto). **16 sabotagens**, todas vermelhas:
  botão sem `print`, `print` duas vezes, classe que não entra, classe que não sai, ouvinte que não sai, ouvinte que não entra, frase "Só
  consulta" na folha, hora que não aparece, botão sem tabela; no CSS: `#root` solto, `@page` sem nome, regra sem a classe, `width` presa,
  `page:` fora do `body`, prefixo `-webkit-` ausente, linha da hora visível na tela.
- **Prova da folha no Chrome de verdade** (o jsdom não aplica `@media print`): uma página com o CSS real (`index.css`, `apple-desktop.css`,
  `Layout.css`, `CompararCotacoes.css`), 6 cotações e 60 materiais, impressa pelo Puppeteer do servidor com `preferCSSPageSize`. Com a
  classe: **3 folhas A4 deitadas**, sem menu nem botões, o cabeçalho repetido em cada folha, a tabela começando na margem (x = 0), letra 10px,
  o rodapé só no fim. Sem a classe: menu na folha, tabela a 276px da margem, altura presa em 800px (a folha cortada). Ela pegou três coisas
  que os testes não pegavam e entraram antes do commit: a entrada animada da tabela (opacidade 0,38 no meio da animação), o respiro de 40px
  da caixa de 1600px e o rodapé repetido no pé de cada folha. (A primeira medida da margem, 236px, era a `transition` de `margin-left` do
  `Layout.css` no meio — por isso `transition: none`.) Script fora do repositório, descrito aqui para ser refeito.

- **Fase 5** — um revisor adversarial com sondas executadas (cópia do teste com a tela mutada; Chrome via Puppeteer com o CSS **do build**,
  na ordem certa e invertida). Achados:
  1. **Médio, reproduzido e corrigido — o teste da hora não provava o `flushSync`:** tirá-lo (no navegador a linha *"Impresso em"* some da
     folha, porque o `print()` monta a folha antes de o React desenhar) passava, porque o `act` do teste aplica o estado antes das
     asserções. Agora o mock do `print` (306t1) e um ouvinte do `beforeprint` registrado depois do da tela (306t3) conferem se a linha já está
     no DOM **naquele momento**. Sabotagens: `flushSync` fora do clique, fora do `beforeprint`, `print()` antes da hora — as três vermelhas.
  2. **Baixo, reproduzido e corrigido — o (306t5) lia só o primeiro `@media print`:** um segundo bloco sem a classe (esconderia o menu e
     deitaria a folha em todas as telas) passava. Agora lê todos e recusa `page:` e `.sidebar` fora deles; a sabotagem (bloco extra) fica
     vermelha.
  3. **Baixo, reproduzido sob condição trocada e corrigido — esconder o menu dependia da ordem de carga:** `html.… .sidebar` e o
     `html .layout .sidebar { display: flex !important }` do `apple-desktop.css` têm a mesma especificidade; só vencia porque o CSS da tela
     carrega depois. Agora `html.… .layout .sidebar`; a sabotagem (voltar ao seletor curto) fica vermelha.
  Conferido e certo pelo revisor: folha A4 deitada com o CSS do build (6 × 60 → 5 folhas, tabela na largura da folha, 10px); outras telas
  imprimem como antes mesmo com os 104 pedaços de CSS carregados; a linha da hora escondida na tela; classe e ouvinte saem juntos (StrictMode
  incluído); o e-mail bate com as RN palavra por palavra; nenhum `fornecedor-aviso-cnpj` sobrou.

- **Verificação final** (depois do último conserto, `9bc078a3`, cada suíte sozinha): client `CI=true npx react-scripts test --watchAll=false
  --maxWorkers=2` **290/290 suítes, 3697/3697 testes**; `CI=true npx react-scripts build` **Compiled successfully** (o pedaço de CSS da tela
  leva `@page comparacao-cotacoes`, `page:`, o `:not(#…)` e as duas grafias de `print-color-adjust`). **Servidor não rodado:** esta etapa não
  mexeu em nada de `server/` (`git diff 8f0f896a HEAD -- server` vazio), então `test:api`, `test:almoxarifado`, `test:validation`,
  `test:safealter` e `test:sqlite` ficaram como na 304 (718/722 com as 4 aceitas de outro desenvolvedor; 44/44; 4/4; 3/3; 16/16).

## Próxima tarefa detalhada

A fila do Compras (`specs/modulo-compras/README.md`) segue sem item pedido executável: o **9** espera a compradora. Candidatos sem resposta de
negócio, medir antes de prometer (Fase 0):
- **Os avisos de CNPJ e de e-mail nos modais da tela do grupo homologado + a suíte que `FornecedoresDoGrupo.js` nunca teve.** Medido nesta
  etapa: os modais *Editar fornecedor* (`FornecedoresDoGrupo.js:362`, `type="email"`, `editEmail`) gravam o e-mail e o CNPJ sem aviso nenhum —
  os helpers já existem (`utils/email.js` `emailsForaDoFormato`/`avisoEmailForaDoFormato`; `utils/cnpj.js` `AVISO_CNPJ_INVALIDO`,
  `fornecedoresComMesmoCnpj`) e a classe `.fornecedor-aviso-campo` mora em `FornecedorForm.css` (importar lá). Ponto de atenção: o arquivo não
  tem teste (lista "O que ainda NÃO existia depois da 40"); o primeiro cenário tem de montar a tela pela rota real do grupo.
- **Recusa de CNPJ ou de e-mail (B103/B106 virarem bloqueio)** **não** é executável sem o Compras dizer o que fazer com os cadastros antigos.
- Pontos de atenção herdados: a folha impressa é a própria tela — mudança visual na tabela da comparação aparece no papel; regra nova de
  impressão vai em `CompararCotacoes.css`, **sempre** com `html.imprimir-comparacao-cotacoes` na frente e `!important` (o (306t5) recusa sem a
  classe). Para conferir a folha de verdade: página com o CSS real impressa pelo Puppeteer do servidor (`emulateMediaType('print')` +
  `pdf({ preferCSSPageSize: true })`), como descrito acima — o jsdom não aplica `@media print`.

### Retro

- Rodadas de correção até verde: 1 (Fase 5).
- Achados da revisão: Fase 2, 7 (2 importantes — a folha cortada pelo `index.css` e as regras `!important` de fora —, 4 menores, 1
  informativo); Fase 5, 1 médio + 2 baixos, todos reais e reproduzidos, 0 ruído. A prova no Chrome pegou mais 3 que nenhum teste pegava
  (animação de entrada, respiro de 40px, rodapé repetido).
- Paralelismo: nenhum galho em paralelo (T2 independente, mas curto; um executor só). Os revisores rodaram enquanto o executor escrevia.
- Sabotagens: 8 (T2) + 16 (T1) + 5 (Fase 5) — todas vermelhas no fim.
- Defeito que escapou: — (preencher na próxima etapa). Da 305: nenhum conhecido.
