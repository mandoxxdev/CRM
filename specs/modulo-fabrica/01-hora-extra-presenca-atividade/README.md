# 01 — Hora extra, presença e atividade: corrigir e rejeitar

> **Status:** 🟢 entregue em 21/12/2026 (Etapa 374, `1ad199bb` servidor e `7aacdca1` telas). **Etapa 379** (21/12/2026, `f1d7a2b3`, **B1905**): aprovar
> passou a ser de quem administra, e ninguém aprova a própria. **Etapa 381** (21/12/2026, `ddb19d0f`, **B1916**): o colaborador ligado ao usuário do
> sistema; a ligação vence o e-mail na regra da própria. **Etapa 384** (29/12/2026, `927f2fc6`, `7b4688ca`, `4e5a5095`, **B1920**): o valor só para
> quem administra, quem corrigiu não aprova, e-mail e exclusão do colaborador só por quem administra. **Etapa 385** (`5c15b45f`, `27914c88`, **B1922**):
> a atividade concluída não muda de situação; o valor 0 continua 0. 🟢 desde a **Etapa 387** (29/12/2026): clique na tela feito, todos os passos
> passaram. A **B1839** foi respondida em 30/12/2026 (reabrir, com motivo: feature `03-reabrir-hora-extra`, Etapa 388) e a **B1841** também (os antigos ficam como estão). Dois roteiros estavam errados, não a tela: o 8 da 374 (desde a 379 quem não
> administra não vê **Aprovar**) e o 1 da 385 (a atividade concluída não tem **Editar** nem campo de situação na tela; a recusa do servidor foi
> conferida pela página).

Os três formulários de edição existiam, mas o da hora extra e o da presença chamavam rotas inexistentes, e o da atividade ignorava a troca do
colaborador, da OS e do início sem avisar (C408).

## Regras

- **RN-FB.01** Hora extra: colaborador da lista, data válida, horas maiores que zero e até 24, valor por hora não negativo. O total é horas × valor.
- **RN-FB.02** Corrigir, **aprovar** e rejeitar hora extra, e corrigir presença: só o administrador do sistema ou do Operacional. *(Esta linha dizia
  "Aprovar continua com quem tem o módulo" — valeu até a Etapa 379, que mudou a regra: RN-379.04, B1905.)* Recusa ao aprovar (403): *"Só o
  administrador do sistema ou do Operacional pode aprovar hora extra."*
- **RN-379.05** Ninguém aprova a própria hora extra — nem quem a **lançou** (`horas_extras.registrado_por`, gravado no `POST`), nem o **colaborador**
  dela. *(Esta linha dizia só "e-mail do colaborador igual ao do usuário" — valeu até a Etapa 381; desde ela, RN-381.01/02 abaixo.)* Vale para o administrador. Recusas (403): *"Você lançou esta hora
  extra e não pode aprová-la. Peça a outro gestor."* e *"Esta hora extra é sua e não pode ser aprovada por você. Peça a outro gestor."* A lista
  devolve `propria` (1/0, para quem pergunta; o e-mail do colaborador não sai) e a tela trava **Aprovar** com *"Você não pode aprovar a sua própria
  hora extra. Peça a outro gestor."*
- **RN-381.01** O colaborador tem o campo **Usuário do sistema** (`colaboradores.usuario_id`, nulo). Só o administrador do sistema ou do
  Operacional vê o campo, carrega a lista de usuários (`GET /api/usuarios`) e grava; dos demais o campo é ignorado no `POST`/`PUT` e a ligação não
  sai no `GET`. Vazio desliga; ausente mantém. Usuário que não existe (400): *"Usuário do sistema não encontrado. Escolha um da lista."* Um usuário
  liga a no máximo um colaborador (409): *"Este usuário já está ligado ao colaborador CARLA SOUZA."* — conferido no próprio comando
  (`INSERT … SELECT … WHERE NOT EXISTS`, `UPDATE … WHERE NOT EXISTS`), sem transação: de dois cadastros ao mesmo tempo só um liga.
- **RN-381.02** A própria hora extra = quem **lançou**, **ou** o colaborador **ligado** ao usuário, **ou** (colaborador sem ligação) o e-mail igual. A
  ligação vence o e-mail: ligado a outro usuário, o e-mail igual não vale. A lista não manda o e-mail nem a ligação.
- **RN-384.02** O valor da hora extra (`valor_hora_extra`, `valor_total`) sai da lista só para quem administra (`administraColaboradores`); para os
  demais a tela esconde a coluna **Valor Total** e o campo **Valor por Hora**, e o formulário não manda o valor. Desde `252417d7` (Segurança 1) o `POST`
  de quem não administra ignora `valor_hora_extra` (sem recusa, como CPF e salário): grava nulo e total zero; quem administra completa no `PUT`.
  (Esta linha dizia que o servidor ainda gravava o valor.)
- **RN-384.03** Quem corrigiu não aprova: a correção que muda algo grava `horas_extras.corrigido_por`, e o aprovar dele recebe 403 *"Quem corrigiu a
  hora extra não pode aprová-la. Peça a outro administrador."*, depois da conferência da versão (a tela velha recebe o 409 antes). Sem exceção (**B1920**).
- **RN-384.04** Colaborador: o e-mail (como CPF, salário e usuário) só quem administra grava — no `POST` dos demais nasce vazio, no `PUT` fica o
  gravado; a tela o trava com *"Só o administrador do sistema ou do Operacional muda o e-mail do colaborador."*. O `PUT` mexe só nos campos que vêm
  (ausente mantém; vazio limpa). `DELETE` só quem administra (403 *"Só o administrador do sistema ou do Operacional pode excluir um colaborador."*); com
  registros, 409 *"Este colaborador tem horas extras, presença ou atividades registradas e não pode ser excluído. Marque-o como inativo."*; outra falha,
  500 com a frase genérica. *(Até a 384, o `PUT` sem um campo o apagava, e a falha mostrava o texto do banco.)*
- **RN-385.02** A edição mostra o valor por hora 0 como 0 (era vazio, e salvar o apagava).
- **RN-FB.03** Rejeitar exige motivo (até 500 caracteres); o motivo e quem rejeitou aparecem na lista.
- **RN-FB.04** Só a hora extra **pendente** muda. O estado e a versão lida são conferidos no `WHERE` da gravação: o segundo de dois gestos é recusado (409).
  *(Desde a Etapa 388 há uma exceção: o administrador **reabre** a aprovada ou a rejeitada, com motivo, e ela volta a pendente — RN-388.01 a 07 em
  `../03-reabrir-hora-extra/README.md`. Esta linha não a citava porque a regra não existia.)*
- **RN-FB.05** Corrigir presença refaz as horas. Um registro por colaborador e dia. Ausente, férias e licença ficam sem horário.
- **RN-FB.06** Registrar de novo o mesmo dia **completa** o que está em branco (entrada de manhã, saída à tarde) e não troca o que já está gravado.
- **RN-FB.07** Horas do dia = saída − entrada − (retorno − saída do almoço); acima de 8 é hora extra. O turno pode passar da meia-noite, até 13 horas.
- **RN-FB.08** Toda correção, aprovação e rejeição fica em **Logs**, com o valor de antes e o de depois. Salvar sem mudar nada não registra.
- **RN-FB.09** Atividade **em andamento**: corrige colaborador, OS, início e horas previstas quem tem o módulo. O início não pode ser no futuro. A
  disponibilidade do colaborador antigo e do novo acompanha. Trocar a OS solta o item, que era da outra.
- **RN-FB.10** A finalizada não muda nesses campos. Finalizar com fim antes do início é recusado; finalizar de uma lista velha também.
- **RN-385.01** A situação é uma das três (`em_andamento`, `concluida`, `cancelada`; vazio = em andamento); outra, 400 *"Escolha a situação da
  atividade da lista (Em andamento, Concluída ou Cancelada)."*. A concluída ou cancelada não muda de situação: 409 *"Esta atividade já está concluída e
  não pode mudar de situação. Para continuar o trabalho, registre uma nova atividade."* (**B1922**). *(A Etapa 163 deixava o status vazio reabrir a
  concluída e gravava qualquer texto; os testes dela foram reescritos.)*

## Contrato

Tudo sob `/api/operacional`, com o módulo Operacional. Nos `PUT`, `updated_at` (o lido) é opcional; se vier e estiver velho, 409.

| Porta | Corpo | Observação |
|---|---|---|
| `POST /horas-extras`, `PUT /horas-extras/:id` | os campos (no `PUT`, os que mudam) | `PUT`: administrador |
| `PUT /horas-extras/:id/aprovar` | `updated_at` | administrador, e não a própria (Etapa 379; era quem tem o módulo) |
| `PUT /horas-extras/:id/rejeitar` | `motivo`, `updated_at` | administrador |
| `POST /controle-presenca`, `PUT /controle-presenca/:id` | os campos | `PUT`: administrador |
| `POST /atividades-colaboradores`, `PUT /atividades-colaboradores/:id` | os campos (no `PUT`, os que mudam) | quem tem o módulo |
| `POST /colaboradores`, `PUT /colaboradores/:id` (Etapa 381) | `usuario_id` (id, `''`/`null` desliga, ausente mantém) | só o administrador grava; 400 e 409 da RN-381.01 |

Rotas em `server/routes/operacionalPessoas.js`; regras em `server/services/operacional/`. Colunas novas: `horas_extras.motivo_rejeicao` e
`horas_extras.rejeitado_por` (e `horas_extras.registrado_por`, Etapa 379; a hora extra lançada antes fica com ele vazio — só a regra do colaborador vale para ela), criadas sozinhas na subida. Etapa 381: `colaboradores.usuario_id` (ALTER no callback do CREATE, `server/index.js`; a leitura e o 409 em
`server/services/operacional/colaboradorUsuario.js`).

## Checklist

- [x] Rotas, regras, registro em Logs — `1ad199bb`
- [x] Botões, janela de rejeição, formulários — `7aacdca1`
- [x] Aprovar só por quem administra, nunca a própria; `propria` na lista; botão travado — `f1d7a2b3` (Etapa 379)
- [x] Colaborador ligado ao usuário do sistema; a ligação na regra da própria — `ddb19d0f` (Etapa 381)
- [x] As buscas de Horas Extras e Atividades sem contar o acento — `02fe51f0` (Etapa 381, B1918)
- [x] Valor da hora extra só para quem administra — `927f2fc6` (Etapa 384)
- [x] Quem corrigiu não aprova (`corrigido_por`) — `7b4688ca` (Etapa 384, B1920)
- [x] E-mail e exclusão do colaborador só por quem administra; `PUT` mantém o ausente; falha genérica — `4e5a5095` (Etapa 384)
- [x] Situação da atividade da lista; a concluída não reabre — `5c15b45f` (Etapa 385, B1922)
- [x] Valor por hora 0 na edição — `27914c88` (Etapa 385)
- [x] O servidor ignorar o valor por hora mandado por quem não administra — `252417d7` (Segurança 1, 29/12/2026: o `POST` apaga o campo de quem não administra; o registro vale, sem valor). *Este item dizia "não feito (a tela não manda); próxima tarefa do plano da 384/385"; **estava errado** desde `252417d7` — corrigido na Etapa 393.*
- [x] Reabrir hora extra decidida — Etapa 388 (`239c0849` servidor, `ca746adf` tela; **B1839** respondida com a opção (b)), feature `03-reabrir-hora-extra`. *Este item dizia "aguarda a resposta à B1839"; **estava errado** desde a 388 — corrigido na Etapa 393.*
- [x] Refazer as horas dos registros antigos de presença — **não se faz, por decisão**: a **B1841** foi respondida em 30/12/2026 pelo André, opção (a), os antigos ficam como estão (podem já ter ido para a folha). *Este item dizia "aguarda a resposta à B1841"; **estava errado** desde 30/12 — corrigido na Etapa 393.*
