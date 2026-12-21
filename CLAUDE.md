# CRM GMP Industriais — instruções do projeto

Stack: Express + SQLite (`server/`) e React CRA (`client/`). Rodar tudo: `npm run dev` na raiz.

## NÃO PARE. Terminou uma coisa, comece a próxima no mesmo turno.

O André roda este projeto em background e é o único responsável por ele. **Ele não quer ter de
pedir "continua" — e já teve de pedir várias vezes.** Tratar isto como opcional é o erro mais
caro que se comete aqui, porque desperdiça o tempo dele, não o meu.

**A regra:** ao terminar qualquer unidade de trabalho — uma task, uma revisão, um fix-round, uma
etapa inteira —, **escolha a próxima e comece, no mesmo turno.** Sem perguntar, sem oferecer
opções, sem esperar aval.

**Nunca encerre um turno com:**
- "Quer que eu siga para X?", "Devo continuar?", "Qual das opções você prefere?"
- uma lista de pendências apresentada como pauta de decisão
- "isso precisa da sua decisão" — **inclusive** em segurança, exposição de dado, mudança de
  contrato de API e escopo core vs. módulo. Escolha o caminho **reversível**, execute e registre
  na **letra B** de `docs/almoxarifado-novidades-por-etapa.md`, com o que foi escolhido e o que
  foi descartado. Ele arbitra depois lendo o documento, não no meio do fluxo.

**Como escolher a próxima etapa** (nesta ordem, sem consultar ninguém):
1. a "próxima tarefa detalhada" no fim do plano da etapa que acabou de fechar;
2. o que o fechamento nomeou como "o que falta para 🟢" da feature que você tocou;
3. o mapa `specs/<modulo>/README.md` do módulo em que ele está trabalhando — a feature 🔴/🟡
   de maior valor, medindo antes de prometer (Fase 0 da skill `desenvolver-etapa`, que vale
   para **todos** os módulos).

**Só pare em falha irrecuperável**, e mesmo aí pare **legível**: relatório preciso no plano
dizendo o que rodou, o que falta e por que travou.

**Única outra exceção: a skill pessoal `controle-horas`.** Ela mora fora do repositório
(`~/.claude/skills/controle-horas/`, só na máquina do André) e é consultada no começo de toda
etapa (`desenvolver-etapa`, Fase 0.0) e no fechamento (`fechar-etapa`, Passo 7½). Quando o
ponteiro dela disser **parar**, obedeça: faça o que ela mandar (em geral o relatório da semana)
e encerre o turno legível, sem começar etapa nova. O que ela mede é pessoal: **nenhum número
dela vai para commit, plano, spec ou documento versionado.** Se a skill não existir nesta
máquina, a regra "não pare" vale inteira.

**Se ele fizer uma pergunta ("terminou?", "tem mais tasks?"), responda em uma linha e continue
executando no mesmo turno** — a pergunta não é um pedido para parar.

> Enquanto agentes rodam em background o turno pode encerrar sozinho; ao ser reinvocado pela
> notificação, **retome de imediato** — integre o resultado e dispare o próximo passo.

## Ao terminar qualquer etapa/tarefa, ATUALIZE A DOCUMENTAÇÃO antes de dizer que acabou

> **Use a skill `fechar-etapa`** (`.claude/skills/fechar-etapa/SKILL.md`) — ela é a versão
> executável desta seção, com o formato exato do documento de apresentação, as regras do harness
> de sabotagem e o checklist final. O usuário não quer ter de revisar isto toda vez.

Esta é a regra mais importante deste arquivo, porque já falhou: código foi entregue e as specs
continuaram dizendo que a feature não existia. Uma sessão nova (ou outra máquina) lê os
documentos primeiro e é **ativamente enganada** por eles.

Documentação desatualizada é trabalho não terminado. Antes de reportar conclusão:

1. **`specs/<modulo>/<feature>/README.md`** — status no topo e o checklist marcado item por
   item, cada `[x]` com o hash do commit. Se um item ficou de fora, diga **por quê** ali (não
   deixe desmarcado sem explicação, senão parece esquecimento).
2. **`specs/<modulo>/README.md`** — a linha da feature no mapa de status.
3. **O guia de usuário do módulo** (ex.: `docs/almoxarifado-guia-etapas-e-testes.md`) — seção
   da etapa em linguagem de usuário, tabela "Antes → Agora", roteiro de teste manual clicável,
   e o que a etapa **não** cobre.
4. **`docs/superpowers/plans/`** — plano da etapa com as tasks feitas marcadas e a **próxima
   tarefa detalhada** (contrato de API que ela consome, pontos de atenção). É o que permite
   retomar sem reler o código.
5. **Se a spec estava errada, corrija a spec e diga que estava errada.** Já aconteceu duas
   vezes: a feature 07 afirmava "consumo baixa reserva" quando `reserva_id` era só uma coluna.
   Apagar a afirmação errada em silêncio faz o próximo confiar nela de novo.

Onde o desenvolvimento parou tem de ficar óbvio no cabeçalho do guia do módulo.

## Antes de fazer qualquer alteração: estimativa de tempo (obrigatório)

Desde 29/10/2026 a empresa recebe, **antes** de cada alteração, o descritivo e o tempo estimado
de cada tarefa, pelo WhatsApp. Use a skill `estimativa-de-tarefas`
(`.claude/skills/estimativa-de-tarefas/SKILL.md`) sempre que analisar ou planejar tarefas —
inclusive a etapa que você escolheu sozinho para emendar. Ela grava em `docs/estimativas/`, commita
antes do código e mostra o bloco pronto para copiar; no fechamento, o estimado × gasto. Mostrar a
estimativa **não** é pedir aval: mostre e siga.

## Toda semana tem de ter algo na tela — e um relatório para a empresa

Quem usa o sistema não é da área: semana só de motor parece semana parada. Ao planejar uma
etapa, inclua sempre que possível uma **fatia visível** (um aviso, um campo, um filtro) que
mostre o que foi feito por baixo. Toda sexta (ou quando pedirem horas/relatório), use a skill
`relatorio-semanal` (`.claude/skills/relatorio-semanal/SKILL.md`): ela mede as horas pelo git,
tira os prints e escreve em linguagem de usuário — **sem** spec, etapa, códigos (B476, C131),
commit, back-end nem menção a IA. O relatório fica em `docs/relatorios-semanais/AAAA-MM/AAAA-MM-DD_a_AAAA-MM-DD/` (pasta do mês, e dentro dela a semana de domingo a sábado), e cada mês fechado ganha um resumo com as horas do mês. Todo arquivo leva o período no nome (`relatorio-semanal_AAAA-MM-DD_a_AAAA-MM-DD.pdf`, `resumo-do-mes_AAAA-MM-DD_a_AAAA-MM-DD.pdf`), para ser encaminhado sem renomear — a skill diz quando fazer.

## Testes — rode antes de commitar, e cite o resultado real

```
cd server && npm run test:api          # suíte principal (tests/api/*.api.test.js)
cd server && npm run test:almoxarifado # serviço do almoxarifado
cd server && npm run test:validation && npm run test:safealter && npm run test:sqlite
cd client && CI=true npx react-scripts test --watchAll=false
cd client && CI=true npx react-scripts build   # CI=true faz warning virar erro
```

Convenções dos testes: o runner descobre apenas `server/tests/api/*.api.test.js`; cada arquivo
tem runner próprio (`test()`, contador, `process.exit`). O harness é
`server/tests/helpers/testApp.js` e roda o `requirePermission` **real** — `setUser` com usuário
sem perfil retorna 403.

**Cuidado com teste vazio.** Já aconteceu três vezes nesta base: varredura com caminho errado e
`2>/dev/null` engolindo o erro; `grep -c` combinado com `wc -l`; e backup testado depois de
fechar a conexão SQLite (o checkpoint apaga o `-wal`, então o teste passava provando nada).
Quando um teste passa de primeira, desconfie e rode um **controle positivo** que prove que ele
sabe falhar.

## Autorização do almoxarifado — duas camadas

Acesso ao módulo (`checkModulePermission`) permite **abrir** as telas. Perfil
(`services/almoxarifado/permissions.js`, `ACAO_PERFIS` + `requirePermission`) permite **agir**.
`getPerfilFromUser` faz fallback para `PRODUCAO` — então usuário sem perfil não é "sem acesso",
é chão de fábrica. Quem decide é sempre o backend; `GET /almoxarifado/minhas-permissoes` existe
só para a UI barrar antes do formulário, e falha **aberto** de propósito.

## Trava por material do almoxarifado — quem mexe em saldo livre passa por ela

Desde a Etapa 91, `services/almoxarifado/travaPorMaterial.js` (um `Map` só, em memória — premissa de
**um** processo, C132) serializa as seis portas que disputam o disponível de um material: as três que
**liberam** (nota, inspeção, não conformidade que aceita — do movimento do motor até a distribuição
para quem espera) e as três que **aprovam** (`/aprovar`, `/aprovar-valor`, aprovação automática —
`requisitionService.comTravaDaRequisicao`) — e, desde a Etapa 95 (B476 e Fase 5), a **separação** e a
**entrega**, pela mesma `comTravaDaRequisicao`, **por dentro** da trava por requisição. Regras que já custaram deadlock ou fila invertida:
a trava **não é reentrante**; vários materiais só por `comLockDosMateriais` (ordem crescente);
recálculo de status (76), aviso (75) e alerta de mínimo (`adiarParaDepoisDaSecao`) rodam **depois**
de soltar; quem reserva confere a seção (`materiaisForaDaSecao` → 409 `TRAVA_INCOMPLETA`). Porta
nova que ponha saldo no disponível **e distribua**, ou o leia para reservar — **inclusive para limitar o que
outra porta lê para reservar** (a separação lê o físico para limitar a caixa, e a aprovação desconta a caixa ao
reservar: sem a trava, duas separações do mesmo material separavam o mesmo livre, 10/10, Etapa 95; e a segunda
rodada da entrega lê o mesmo teto — só com a trava por requisição, ela e a separação de outra requisição levavam os
mesmos 4, 10/10, Fase 5 da 95) —, **tem de pegar a trava** — senão a C131 volta. Soltar reserva **sem distribuir** (liberação manual, expiração, os dois cancelamentos
de requisição) **não** pega: só aumenta o livre, e quem reserva sob a trava no pior caso vê menos do que
há, nunca mais (B441, Etapa 92). A separação e a entrega não pegavam até a Etapa 94; pegam desde a 95. Desde a
Etapa 97 (B494) o motor inteiro (`registrarMovimentacao` — saída avulsa, ajuste) e a reserva manual (`criarReserva`)
também pegam, por `naTravaDoMaterial` (não aninha fora de `comLockDosMateriais`). Esta linha dizia "saída avulsa e
reserva manual **não** pegam (D (91))" e estava errada desde a 97 — enganou o plano da 102 (G87, Etapa 104). Desde a Etapa 116 o ramo de **saída** do estorno (`cancelarMovimentacao`) roda inteiro sob `naTravaDoMaterial`, com o
controle de série relido no começo — e, desde a Etapa 117 (C235), **o livro e o desfazer também**: o `INSERT` da linha
`ESTORNO`, o `movimento_estorno_id` e, se algo falhar depois do crédito, o desfazer de séries, linha e físico rodam dentro
da seção, antes de soltar (fora dela, uma Saída do mesmo material cabia entre o crédito e o desfazer: físico −2). Quem
desfaz **subtraindo** o que acabou de creditar tem de desfazer sob a trava. Desde a Etapa 118 (C238, C243) isso vale para
**todos** os ramos do estorno: uma seção só vai do efeito ao livro (entrada, saída, ajuste, transferência, bloqueio,
desbloqueio), com o desfazer dos efeitos **e do claim** dentro dela — o ramo de entrada, que desfaz somando, entrou mesmo
assim, porque as séries dele trocavam fora da trava (uma devolução avulsa no meio deixava físico 4 com 2 séries). Desde a Etapa
248 (B1564, C525/C534) a liberação e a recriação das reservas da chegada rodam **dentro** da trava, depois do claim (esta linha
dizia que ficavam fora e estava errada desde a 248); fora fica só o recálculo. E o **bloquear/desbloquear
série** (`mudarStatusSerie`) pega a trava do material desde a 118 (RN-10): fora dela, bloquear uma série no meio do estorno
de entrada fazia o estorno pular a série e responder 200 com séries e estoque sem bater. A conferência devolução × estorno não usa a trava: vai no próprio comando, com `NOT EXISTS`
de devolução viva no claim do estorno e `INSERT … WHERE EXISTS` na devolução. A régua "viva" mora em
`services/almoxarifado/devolucaoViva.js` (Etapa 117) e é uma só para as cinco contas do que já voltou de uma saída; ela só
dá a devolução por morta quando o estorno da entrada **concluiu** (`movimento_estorno_id` gravado — o claim `cancelado = 1`
é provisório e volta a 0 se o estorno falhar).

Desde a Etapa 120 (B781) a **exclusão da requisição** também segura a trava por material dos itens
(`comTravaDaRequisicao`, por dentro da trava por requisição, como a separação e a entrega): ela valida as séries da entrega
(a guarda da 116 e a das séries que já voltaram, C251) e credita no estorno; validando fora, uma Entrada que reativava as
séries e o desligar da série no meio a faziam creditar sem série (físico 4 com 2 séries, 8/200). **Teste de corrida com
gancho:** o gesto concorrente disparado **de dentro** do gancho herda o contexto da seção (`AsyncLocalStorage`) e passa
direto pela trava (ou espera a si mesmo, se ele pegar `comLockDoMaterial`) — dispare-o do contexto do teste, com o gancho
só sinalizando e segurando o comando (molde: `exclusaoSerieQueVoltou.api.test.js` RN-15, e o (d4) de
`requisicaoGestosConcorrentes`).

Desde a Etapa 121 (B786) a **devolução para Estoque** também roda as pernas sob `naTravaDoMaterial` (Quarentena e Sucata já
rodavam, Etapa 97) e **relê dentro da seção** o controle de série (devolução com séries e o controle desligado no meio → 400)
e o que já voltou da saída citada (devoluções vivas, ela incluída, + as séries que voltaram por outra entrada, a régua
`seriesQueVoltaramSql` de `devolucaoViva.js`). A validação e o `INSERT … WHERE EXISTS` continuam **fora** da trava (a
conferência devolução × estorno vai no comando); fora da seção, uma Entrada das séries e o desligar entre o `INSERT` e as
pernas faziam o motor creditar sem série (físico 4 com 2 peças, 8/300). Molde: `devolucaoDoQueVoltou.api.test.js` RN-09d.

**Há outra trava, por requisição** (Etapa 93): `services/almoxarifado/travaPorRequisicao.js`
(`serializarNaRequisicao`) serializa os cinco gestos do almoxarife numa requisição — separar,
entregar e excluir (no serviço, valem para as duas rotas de exclusão) e liberar para retirada e
encerrar (no corpo das rotas). Desde a Etapa 377 (B1866, B1868) também os dois gestos do **solicitante** no rascunho:
**enviar** (rota `/enviar`, com `AND status = 'RASCUNHO'` no `UPDATE`) e **editar** (`editarRascunho`, serviço) — duas pessoas ou abas no mesmo
rascunho: uma vale, a outra recebe 409. **Não confunda os nomes:** `requisitionService.comTravaDaRequisicao` é a
trava **por material** dos itens da requisição (acima); `travaPorRequisicao.serializarNaRequisicao` é
a por requisição. Também não é reentrante (nenhuma das cinco chama outra; a rota de exclusão **não**
se embrulha nela, porque o serviço já pega), e a ordem é sempre **requisição → material**: nunca pegue
a por requisição de dentro de uma seção da por material. Aprovações, conferência e cancelamentos ficam
fora (B450) e conferem o status no `WHERE` da gravação. Gravação que perde depois de mexer em estoque
(a exclusão depois do estorno) **não** tenta de novo — estornaria de novo (B447/B452).

## Regra de negócio: almoxarifado é área física, não filial

Os almoxarifados são áreas de alocação dentro do **mesmo site** — o cliente tem uma filial só.
Saldo global por material é **correto e intencional**. Não proponha segregar saldo por
almoxarifado nem seletor de almoxarifado em movimentação/requisição como se fosse pendência.

## Regra de negócio: cadastro é do Compras; o Almoxarifado só movimenta

Pedido do setor de Compras (12/11/2026), **vale para toda alteração nova**: o Almoxarifado **não faz nenhum cadastro** no
sistema. Ele só (1) **consulta** os pedidos de compra emitidos pelo Compras, (2) registra a **entrada**, dando baixa nas
quantidades recebidas dos pedidos, (3) **libera** os materiais disponíveis e autorizados para retirada e (4) registra a
**saída** do estoque na retirada. Todo cadastro e controle ligado a compras — material, família e subfamília, categoria,
tipo de material, fornecedor, fornecedores do material e seus códigos — é do **Compras**, com as portas `/api/compras/...`
e o portão do Compras (`portaCompras`); no Almoxarifado a mesma informação aparece **só para consulta**.

- Feature nova de cadastro **nasce no Compras**. Não crie aba, botão ou rota de gravação de cadastro no Almoxarifado.
- O que ainda contraria a regra (13/11/2026): a sobra e a remessa a terceiros ainda criam material pelo Almoxarifado (Etapa 193, formato restrito) — a rever.
  **Desde a Etapa 254 (20/11/2026)** esse material nasce marcado *cadastro a completar* (`materiais_almoxarifado.cadastro_a_completar`) e
  aparece com aviso, filtro e selo em **Compras → Materiais** até o Compras salvar o cadastro (B1593 a B1595). A criação pelo Almoxarifado
  continua (esta linha dizia só "a rever"; o caminho reversível foi seguido sem resposta) — tirá-la ainda espera a compradora.
- Configurações **físicas** do almoxarifado (localizações, setores e áreas, perfis, regras de aprovação, motivos de
  movimentação) **não** são cadastro de compras e ficam no Almoxarifado.

## Commits

Mensagem em português, sem acento no corpo (o histórico é assim). Explique **por que**, não só o
quê: qual era o bug, qual a consequência, e o que foi decidido e descartado. Um commit por
assunto. Não use `git add -A` na raiz — há artefatos de runtime em `server/data/` e
`server/uploads/` que não devem ser versionados.
