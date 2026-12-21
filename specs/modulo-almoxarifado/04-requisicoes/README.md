# 04 — Requisições de Materiais

> **+ Etapa 354 (2026-12-14, `4171803a`; B1761 a B1764): a OS da requisição é escolhida da lista de OS cadastradas nas duas telas (Nova Requisição e Solicitar Material) — o campo de texto saiu; o servidor liga à OS o texto que casa com uma só (integração, cópia); a requisição antiga com texto mostra *"⟨texto⟩ (digitada)"*, só leitura. **A seção da Etapa 172 dizia que o select obrigatório contrariaria a RN-A (P.O., 16/09); a decisão mudou em 14/12 (C426) — ver a nota lá** e a seção "Etapa 354" no fim. Continua 🟢.

> **+ Etapa 377 (2026-12-21, Almoxarifado 1):** plano `docs/superpowers/plans/2026-12-21-almoxarifado-etapa377-buscas-rascunho-acabamento.md`;
> novidades, seção "Etapa 377".
> - [x] **Editar rascunho** (`PUT /requisicoes/:id/rascunho`): só o solicitante ou o administrador do sistema, só em RASCUNHO conferido na gravação (409 *"… não é mais rascunho: não dá para editar …"*), tudo numa transação, as validações da criação; o envio do rascunho passa pela trava por requisição e o segundo envio simultâneo recebe 409 (B1866, B1868). Fecha a **D (354) 4** — `40b67880`

> **+ Etapa 302 (2026-12-01, `858b12a0`; B1706): a vírgula nas frases da separação e da entrega por endereço e por lote (*"em A-01 há 4,5 para esta entrega, mas …; sobra 2, que não cobre a quantidade (2,25)"*), no material crítico e na devolução à prateleira (D (301) 1)** — seção "Etapa 302" no fim. Continua 🟢.

> **+ Etapa 301 (2026-12-01, `82107453`; B1705): a recusa da entrega com vírgula — *"não é possível entregar 0,3 PC. Máximo: 0,2 (…)"*, os finais do disponível negativo e da inspeção e as frases do lote que não pode sair (D (300) 1)** — seção "Etapa 301" no fim. Continua 🟢.

> **+ Etapa 299 (2026-12-01, `cf0c6149`, Fase 5 `641323fb`): a fração com vírgula no detalhe, nas janelas de separação e de entrega, no *"Sai de"*, na devolução à prateleira, nas substituições, no aviso da *Parcialmente Atendida* e no formulário (D (298) 1; B1703)** — seção "Etapa 299" no fim. O status não muda.

> **+ Etapa 295 (2026-12-01, `d02c1273`, Fase 5 `06daad97`): a Fila de separação diz o projeto da OS só quando é do mesmo cliente da OS (D (294) 2; B1699)** — seção
> "Etapa 295" no fim. Continua 🟢.
>
> **+ Etapa 294 (2026-12-01, `aa92e277`, `00ecd1c7`, Fase 5 `835ca5b6`): o detalhe da requisição mostra o Projeto (o gravado, ou o da OS do mesmo
> cliente com "(da OS)"; D (260) 2; B1698)** — seção "Etapa 294" no fim. O item C202 do checklist estava desmarcado e errado desde a Etapa 101 (dito ali). Continua 🟢.

> **+ Etapa 271 (2026-11-27, `ae64f9a5`, `6c1c9021`): depois de uma exclusão interrompida, a Devolução conta o que a exclusão já devolveu
> (C553 resolvido; B1646, B1647)** — a regra mora na spec 12 (seção "Etapa 271"). Continua 🟢.

> **+ Etapa 260 (2026-11-23, `5ca40351`, `af583d26`, Fase 5 `682fb1ae`): o formulário ganha o campo Projeto (vem da OS cadastrada; o servidor
> confere o projeto com a OS — B1611)** — ver a seção "Etapa 260", no fim. Continua 🟢.

> **+ Etapa 259 (2026-11-20, `e1f4dc82`, Fase 2 `8b5de9df`, Fase 5 `d2d7943b`): a exclusão devolve a cada prateleira o que a entrega tirou dela** (D (257) 2; B1607-B1609) — ver a seção "Etapa 259", no fim. Continua 🟢.

> **+ Etapa 172 (2026-10-22, `c34eab10..ffbbaae4`): a requisição ganha OS cadastrada OPCIONAL (`os_id`) ao lado do texto livre da RN-A, e a cesta — que não enviava requisição nenhuma desde a RN-A de 16/09 (C428, provado por execução) — ganha o campo *Número da OS*** — ver a seção "Etapa 172", no fim. Continua 🟢.

> **+ Etapa 160 (2026-10-19, `d5cd52ea`): o seletor de material da Nova requisição apara o termo, mede o mínimo de 2 letras no aparado e não trava com material sem nome (C395)** — ver a seção "Etapa 160", no fim.

> **Status:** 🟢 — Etapa 3 entregue (2026-08-05); ciclo ponta a ponta rascunho→entrega→confirmação→encerramento · **Spec original:** seção 5
> **Etapa 114 (2026-10-15, plano `48277da8`, T1 `a113a657`, T2 `52435e81`, Fase 5 `071f6c7b`) — a requisição com item pendente de material inativo não é aprovada, enviada nem separada (C229).** `/aprovar` e a aprovação automática recusam dentro da seção da trava, antes de reservar (400 E1; a automática deixa PENDENTE); `/aprovar-valor` recusa na condição do `UPDATE` de `aprovarValor`, só na primeira aprovação (E1v); `/enviar` recusa (E2); a separação recusa a linha do item inativo (E3); o detalhe e a fila dizem 0 de separável/entregável. Ver a seção da Etapa 114 no fim.
> **Etapa 102 (2026-10-15, plano `5ae9ced3`, T1 `99043a57`, T3 `5746553b`, T4 `f18cae5d`) — material na caixa não se encerra, em status nenhum.** `PUT /api/almoxarifado/requisicoes/:id/encerrar` usa `recusaEncerrar(status, itens)` (`requisitionStateMachine.js`): todo status de `STATUS_COM_CAIXA` com caixa (régua da B524) → 400 E1, também na nova tentativa do compare-and-set; a *Entregue* encerra sempre (não retém caixa). A tela mostra a frase E1 no lugar do botão na *Parcialmente Atendida* com caixa (`podeEncerrar`). O sufixo da recusa de saldo por caixa perde *"entregue o que existe e encerre a requisição"* (B701). C204 resolvido.
> **Etapa 101 (2026-10-15, T1 `6dcced8e`, T2 `38e04309`, T3 `dfdad6b1`, T4 `f7139676`) — a *Em Separação* vazia tem saída e material com série só se pede inteiro.** A *Em Separação* com a caixa vazia **cancela** (nada entregue; as duas rotas, autorização de sempre) ou **encerra** (algo entregue); com material na caixa, as recusas M1/E1 dizem o que fazer; os cancelamentos entram na trava por requisição; a criação, o rascunho, a cópia e o envio recusam fração de material com série. **C195 e C202 resolvidos** — ver a seção "Etapa 101" no fim. Continua 🟢.
> **Etapa 99 (2026-10-15, `314837d6..3e14653a`: T1 `7353265d`, T2 `b8e16e4c`, T2b `c9087106`, T3 `3e14653a`) — a separação recusa o que não é separável e a conferência conta a caixa (regra na feature 05).** O que toca a requisição: `PUT /requisicoes/:id/separar` (e `/separacao`) recusa com 400 a forma inválida **antes** da alçada de valor e da reivindicação, então um payload inválido não muda o status (antes ia para *Em Separação*, ou gravava *Aguardando aprovação de valor*); `conferir-separacao` recusa a caixa vazia (*"Nenhum item separado"*). **Pendência declarada desta feature (C202, 2026-10-15):** a **criação** de requisição aceita fração de material com série (pedir 1,5 → 201) — ver a seção "Etapa 99" no fim. Continua 🟢.
> **Etapa 98 (2026-10-09, plano `d1679eaa`, Fase 2 `a16ea09f`, T0 `0aafb939`, T1 `9e0bb225`, T2 `672bb151`, T3 `55bc2165`, T4 `4941c9d9`, integração T5 `de77a6eb` + `a70107ca`, Fase 5 `084ded25`, `cc130a86`, `b7fc06a0`) — devolver da caixa à prateleira (regra na feature 05).** O que toca a requisição: a máquina ganha a seta `PRONTA_PARA_RETIRADA → EM_SEPARACAO` (B504 — só a devolução a grava, por compare-and-set); `PUT /api/almoxarifado/requisicoes/:id/devolver-separado` (gate `separar_emitir`); o detalhe `GET /api/almoxarifado/requisicoes/:id` ganha `devolucoes_caixa` (aditivo, em ordem de `id`: `{ id, item_id, material_id, material_codigo, quantidade, separado_antes, separado_depois, entregue, localizacao_planejada_codigo, lote_planejado_codigo, motivo, status_antes, status_depois, conferencia_limpa, usuario_id, usuario_nome, created_at }`) e o `quantidade_entregavel` passa a ser o que o **motor** deixa sair — com o disponível do material sem a reserva do item negativo e sem permitir negativo (flag do material **ou** a global, B514), 0 (antes podia mostrar 3, ou −1, para uma entrega que o motor recusava inteira — C190/C196, B509); `saldo_separavel`, `quantidade_separavel` e `saldo_atual` não mudam. O liberar para retirada exige caixa > 0 (separado − entregue), não separado > 0 — a mesma literal *"Nenhum item separado"* (B512, C199). Ver a seção "Etapa 98" no fim.
> **Etapa 95 (2026-10-09, plano `f0b94706`, Fase 2 `2bee899c`, T0 `f8edb54a`, T0b `35e274c5`, T2 `9237af2c`, T1 `5a2bfa9f`, T3 `c335cf40`, integração T4 `ed90a0aa` + Fase 5 `582844e8`, `6e0fae83`, `16cacc0e`, `42e08faf`) — a separação não aceita mais do que existe na prateleira (C169; regra na feature 05).** O que toca a requisição: o detalhe `GET /api/almoxarifado/requisicoes/:id` ganha, por item, `saldo_separavel` (o teto da separação) e `quantidade_separavel` (`min(pendente de separação, saldo_separavel)`) — **aditivo** (`5a2bfa9f`, B472), o mesmo número que a fila (`separavel`) e a porta aceitam; `saldo_atual` não muda de sentido (a entrega da tela o usa); a coluna crua `caixa_sem_reserva_outros`, que a consulta traz para o cálculo, **não** sai no JSON (`16cacc0e`). `quantidade_entregavel` muda só na segunda rodada (já entregou, a própria caixa menor que o pendente, material comum): a parte além da própria caixa segue o teto — a tela não oferece o que a entrega recusa (B477, `35e274c5`/`5a2bfa9f`). A entrega pega a trava por material dos itens, por dentro da trava por requisição (`582844e8`, B479). Continua 🟢.
> **Etapa 94 (2026-10-09, plano `2bfc82c2`, Fase 2 `23767283`, T0 `a758d39d`, T1 `7b66807f`, T2 `19e294fc`, T2c `9cafb842`, integração T3 `79a766e9` + Fase 5 `ad5fcd7f`, `c729b784`, `469fda3b`) — a alçada de valor vale até o começo da separação, e a máquina de estados sabe disso.** `requisitionStateMachine.TRANSICOES` ganha **seis** setas para `AGUARDANDO_APROVACAO_VALOR` — de `APROVADO`, `AGUARDANDO_ESTOQUE`, `AGUARDANDO_COMPRA`, `PARCIALMENTE_RESERVADA`, `TOTALMENTE_RESERVADA` e `EM_SEPARACAO` (B454, B462). Antes `requisitionValueApprovalService.verificarBloqueioLiberacao` gravava esse status **por fora da máquina**, de qualquer status (o **C68** da Etapa 47), inclusive com material separado ou entregue (C163). A `EM_SEPARACAO` com material separado fica de fora pelo predicado `alcadaDeValorAindaVale` (seta **e** nada separado nem entregue), não pela seta. A gravação confere o status lido: perdeu → **409** *"A requisição mudou de status enquanto a alçada de valor era conferida (agora ⟨status⟩); recarregue e confira antes de separar."* (V1, B456 — separar × cancelar ressuscitava a cancelada em *Aguardando aprovação de valor*, C164). Na prática a entrega deixa de responder o 403 de valor acima do limite (C168). Regra completa na feature 06.
> **Etapa 93 (2026-10-09, plano `63203631`, Fase 2 `ed48dc13`, T0 `fa4ae85c`, T1 `034076ff`, T2 `908ee2a1`, T3 `03c147cb`, T4 `8e0d7509`, T5 `2ac57af0`, integração T6 `9307a2cc` + Fase 5 `588c9862`, `2721c17c`, `c4d84b1f`, `2661bdd1`, `92d995a0`) — dois gestos na mesma requisição não passam um por cima do outro.** Uma trava por requisição (`services/almoxarifado/travaPorRequisicao.js`, `serializarNaRequisicao`; em memória, um processo — premissa C132; **não** é `requisitionService.comTravaDaRequisicao`, que é a trava **por material** da Etapa 91) envolve as cinco portas do almoxarife depois da aprovação: `separarRequisicao`, `entregarRequisicao`, `excluirRequisicao` (as duas rotas de exclusão passam pelo serviço), `PUT …/liberar-retirada` e `PUT …/encerrar` (B443). O segundo gesto **espera** o primeiro e lê o estado novo: duas entregas da mesma requisição não perdem mais a entrega do item (**C156**, 10/10 sem gancho antes — deixava sair material a mais); duas exclusões não estornam duas vezes (**C157**, 10/10 antes — estoque fantasma); a segunda exclusão responde 404 *"Requisição não encontrada"*. Defesa em profundidade para escritor fora da trava: a entrega confere o status no `UPDATE` final (perdeu → **200** com o status relido, B446) e grava o item **relativo** (M4); o encerramento confere o status (nova tentativa; perdeu de novo → 409 *"A requisição mudou enquanto era encerrada; recarregue e confira antes de encerrar."*, B448). **A exclusão não tem regra de status** — aceita qualquer requisição ativa, inclusive `ENTREGUE`/`ENCERRADA` (medido na Fase 0 da 93; esta spec nunca disse quais status se excluem — **omissão**, fica dito aqui). **O plano da 93 estava errado aqui e a correção fica à vista:** a B447 (Fase 2) punha `AND status=?` no `UPDATE` final da exclusão, com nova tentativa e a literal E409N; num processo só, `/aprovar-valor`, `/aprovar` e os cancelamentos mudam o status **fora** da trava, e a exclusão estornava, perdia o `UPDATE`, respondia 409 com o modal aberto e o segundo clique **estornava de novo** (achado A da Fase 5; q=6 para 4 reais). Agora (**B452**, `588c9862`) o `UPDATE` confere **só** `COALESCE(ativo,1)=1`: só perde quem já foi excluída por fora — com estorno feito → 409 *"A requisição mudou enquanto era excluída; o estorno pode já ter sido feito — confira o estoque e o histórico antes de excluir de novo."* (sem nova tentativa); sem estorno → o 404 de sempre; a nova tentativa e a E409N saíram; a trilha grava o status relido logo antes do `UPDATE`. A tela fecha o modal de exclusão e recarrega no 409 e no 404 (`2721c17c`; o 400 mantém o modal). A reprovação por valor (`/rejeitar-valor`, fora da trava) não grava mais `REJEITADO` por cima da exclusão: confere status e `ativo` e perde com o 400 de sempre *"Apenas requisições aguardando aprovação de valor podem ser reprovadas"* (`c4d84b1f`, emenda da B450). Consulta de produção **A44**. **Fica de fora (com o porquê):** reivindicar a exclusão antes do estorno (o conserto para mais de um processo — candidata da migração para Postgres); `verificarBloqueioLiberacao` gravando `AGUARDANDO_APROVACAO_VALOR` sem conferir a máquina; `/aprovar-valor`, a conferência e os dois cancelamentos fora da trava (B450 — sem corrida medida que feche); prazo para pegar a trava; os residuais M1/M2 (só com escritor fora da trava); C145, C147, C150, C139. **A feature continua 🟢.**
> **Etapa 92 (2026-10-08, `6a0b529c`, `dd7e84a7`, `0187982e`, `a4237edb`, `6ece630d`, integração `3f84ecaa` + Fase 5 `627dc667`, `f3b2b4fb`, `9f79c7ca`, `8d1a9050`) — quem pediu por outro módulo cancela a requisição reservada, e a separação não ressuscita a cancelada.** `PUT /api/requisicoes-material/:id/cancelar` aceita `CANCELAVEIS_OUTROS_MODULOS` (`requisitionStateMachine.js`: `PENDENTE`, `APROVADO`, `AGUARDANDO_ESTOQUE`, `AGUARDANDO_COMPRA`, `PARCIALMENTE_RESERVADA`, `TOTALMENTE_RESERVADA` — a lista da tela, conferida por teste contra `requisicaoLabels.STATUS_CANCELAVEIS_OUTROS_MODULOS`, B440), só para o solicitante, com *compare-and-set* contra o status lido e uma nova tentativa; a trilha grava o status trocado (**C149** e **C148 (2)** resolvidas, B434/B435). `PUT /api/almoxarifado/requisicoes/:id/cancelar` ganhou o mesmo *compare-and-set* com `validarTransicao` na releitura (**C153** — passava por cima da separação, 10/10; B437). A separação reivindica a requisição (`UPDATE … SET status='EM_SEPARACAO' WHERE id=? AND status IN (PODE_SEPARAR)`) antes de gravar — perdeu → 400 *"Requisição deve estar aprovada, aguardando estoque/compra, em separação ou parcialmente atendida para separar"* e nada gravado (D (91), B436; ver a spec 05). O desfazer da aprovação que perde não acusa falha quando a reserva já foi solta (**C148 (1)**, B438). A tela dos outros módulos mostra **Cancelar Requisição** só para quem pediu (**C152**, B439); a do almoxarifado, para quem pediu ou `isSystemAdmin` (B442). Respostas e literais de todas as rotas inalterados. **Fica de fora (com o porquê):** a exclusão administrativa e a liberação para retirada/entrega concorrentes com as gravações da separação depois da reivindicação (D (92) — **Etapa 93**); cancelar `AGUARDANDO_APROVACAO_VALOR` pelos outros módulos (a tela não oferece); redistribuir o material solto (B441); C145, C147, C150, C139. **A feature continua 🟢.**
> **Etapa 91 (2026-10-08, `78933bef`, `6eedb920` + Fase 5 `2d6987a7`, `723c58fd`, `d98b73c9`, `455eda9b`; trava `8a72c801`, liberações `e472f26c`, integração `22e79982`/`c53703c4`) — as três aprovações esperam a trava dos materiais, e o cancelamento pelos outros módulos solta a reserva.** `/aprovar`, `/aprovar-valor` e a aprovação automática (`POST /requisicoes` e `/enviar`) rodam `prepararPosAprovacao`, o `UPDATE` guardado e o `desfazerReservas` de quem perde dentro de `requisitionService.comTravaDaRequisicao` — a trava de **todos** os materiais da requisição, em ordem crescente, a mesma das liberações (nota, inspeção, NC): uma aprovação que cai no meio de uma liberação espera, e quem esperava fica com o material (**C131 resolvida**, B419). Auditoria e resposta ficam fora; corpos inalterados. Na automática, falha da trava → a requisição fica `PENDENTE` 201 (regra da Etapa 73). Quem reserva confere que a seção segura todos os materiais (`materiaisForaDaSecao`); senão 409 `TRAVA_INCOMPLETA` *"A requisição ganhou itens enquanto era aprovada (ainda está sendo gravada); tente aprovar de novo."*, refeito até 3 vezes (F1, B431). Achado ao medir (**C151**, pago em `78933bef`): sem a trava, dois `/aprovar` simultâneos da mesma requisição com saldo terminavam **8/8 em `AGUARDANDO_ESTOQUE` sem reserva**; com ela, 8/8 `TOTALMENTE_RESERVADA`. `PUT /api/requisicoes-material/:id/cancelar` virou `async` e, depois do `UPDATE` guardado de sempre (mesmos status aceitos, `PENDENTE`/`APROVADO`, só o solicitante, mesma resposta e mesmo 400 *"Requisição não encontrada ou não pode ser cancelada"*), solta as reservas por `reservationService.liberarReservasDaRequisicao` e grava a trilha `CANCELAMENTO` (`via: 'requisicoes-material'`), as duas best-effort (**C141 resolvida**, B426). ⚠️ **O plano da etapa afirmava "ler os materiais da requisição antes de pegar a trava é estável" — estava errado:** vale para troca de material, não para item **novo** (a requisição nasce `PENDENTE` antes dos itens); o certo é a conferência em quem reserva, acima. **Fica de fora (com o porquê):** a tela dos outros módulos mostra **Cancelar Requisição** para `AGUARDANDO_ESTOQUE`, `AGUARDANDO_COMPRA`, `PARCIALMENTE_RESERVADA` e `TOTALMENTE_RESERVADA`, que a rota recusa com 400 (**C149** — contrato da outra porta, B426; **Etapa 92**); o reenvio depois de o cliente desistir duplica a requisição com aprovação automática (**C147**, B432 — precisa de chave de idempotência); o log enganoso e o `antes` da trilha na corrida cancelamento × aprovação (**C148**); o `UPDATE` da separação para `EM_SEPARACAO` sem guarda de status (`requisitionService.separarRequisicao`) pode ressuscitar requisição cancelada (anterior à etapa, candidata — D (91)); a aprovação espera atrás de uma nota grande e a trava não tem prazo de aquisição (**C150**). **A feature continua 🟢.**
> **Etapa 73 (2026-10-02, `bd753746`, `c47621d9`, `6fc7122a`, `371aa7ec` + Fase 5 `5ea57d03`, `851ef2cf`) — a requisição que espera compra nasce com o status certo, em qualquer porta.** `AGUARDANDO_COMPRA` passa a valer para compra **vinculada a pedido** e ainda a caminho (C116, antes só `PENDENTE`); as três portas de aprovação (`/aprovar`, `/aprovar-valor`, aprovação automática) passam pelo mesmo pós-aprovação — a liberação por valor sem saldo vai a `AGUARDANDO_*` e a automática reserva (C122); o detalhe em espera diz *"Chegou material…"* com quanto dá para separar (o status não muda na chegada, B358); os itens gravam e voltam na ordem do pedido (B363, também a causa do G80). Continua 🟢. Falta (C121, Etapa 74): o que chega não é reservado para quem esperava.
> **Etapa 61 (2026-09-30, `6ba7429`, `d74e5a8` + fix-round `77d084c`) — a entrega de material com SÉRIE exige as séries, e a exclusão as devolve.** A entrega recebe `serie_ids` por item (N == quantidade, em estoque, de um lote só; o lote da saída vem das séries), validados antes de qualquer baixa; a de um clique de material serializado é recusada com *"… recebidas 0 — entregue escolhendo as series"*. A **exclusão** devolve **por saída**, **líquido das devoluções** (antes, excluir depois de devolver creditava o físico de novo — defeito antigo, valia também para material sem série) e com as séries daquela saída. Item "Registrar lote/série entregue por item" marcado.
> **Etapa 31 (2026-08-31, `1e6c9a9..67b6758`) — o NÚMERO deste documento mudou de forma, e só ele.** O `REQ-` era montado com os **últimos dígitos** do milissegundo mais um sorteio de 0 a 99, e por isso o carimbo **repetia** a cada **16,7 minutos** (era `slice(-6)`, o pior dos quatro). Agora vem do gerador único `services/almoxarifado/numeroDoc.js` (relógio inteiro em base36 + 8 aleatórios), com retry na colisão. **Nada mais desta feature mudou** — nem status, nem checklist, nem comportamento: o número passa de 12–14 caracteres só com dígitos para 20 com letras, os antigos **não** foram migrados e continuam legíveis (RN-05, testada). Furo **C41** das novidades.
> **Etapa 34 (2026-09-16, `746a106..054f727`) — o painel de detalhe da requisição ganhou ANEXOS.**
> Bloco "Anexos" no fim do painel, depois dos botões de ação, entidade `requisicao` com o `id` do
> **detalhe carregado** (não o da URL) — `d5578e6`, `a88d715`, `c5d9e99`. **Só no modo
> almoxarifado** (decisão **B71**): nas telas cross-módulo `/<modulo>/requisicoes-material` o bloco
> não aparece. Zero linhas de servidor. A frase "plugar aqui é uma linha", que esta spec repetia
> desde a Etapa 32, **estava errada** — ver a correção no item de checklist de anexos, que também
> registra o defeito **pré-existente** descoberto aqui (o clique carrega o detalhe 2x —
> **fechado na Etapa 35**, `6f6a8b0` + `d484458` + `2817054`).
> **Etapa 35 (2026-09-16, `6f6a8b0..2d5cd35`) — o clique na linha voltou a carregar o detalhe UMA
> vez, e fechar o painel passou a ser fechar.** NÃO é feature nova: são dois defeitos
> pré-existentes desta tela, achados pela revisão da Etapa 34. (1) Abrir o detalhe **pelo clique**
> disparava **dois** `GET /almoxarifado/requisicoes/:id` — latência dobrada e um piscar de
> "Carregando" a cada abertura pela lista —, porque `abrirDetalhe` chamava `syncSearchParams`, a
> URL mudava e o efeito de deep-link reabria o mesmo id. Fechado por **`6f6a8b0`** (flag de
> navegação interna) + **`d484458`** (cenário de integração dos quatro gestos). (2) O **✕** com o
> `GET` do detalhe em voo deixava a resposta morta reescrever `?id=` na URL com o painel já
> fechado, e o F5 do usuário reabria a requisição que ele havia fechado — **`2817054`**. Zero
> linhas de servidor no range (medido: `git diff --stat` do range restrito a `server/` vem vazio).
> Detalhe do conserto, das asserções que o travam e do que ficou de fora: no item de checklist de
> anexos, mais abaixo.
> **Etapa 47 (2026-09-30, `4f53292` em diante) — a requisição passou a poder exigir N aprovações de
> regra, e a travada por valor passou a ser cobrada.** O ciclo de status **não mudou**: a pendência
> de regra é tabela filha, e o status continua `PENDENTE` ou `AGUARDANDO_APROVACAO_VALOR` até o
> `/aprovar` ou o `/aprovar-valor` — que passam a ser **barrados** enquanto houver pendência aberta.
> As frases abaixo de que "a tabela configurável fica para demanda real" (em "O que já existe",
> "Dependências" e "Não entregue") **estavam certas quando escritas e ficaram erradas agora** — ver a
> feature 06. E o lembrete de hora em hora, que alcançava só `PENDENTE`, passou a alcançar
> `AGUARDANDO_APROVACAO_VALOR` (dos aprovadores de valor) e ganhou uma segunda fila, por pendência de
> regra; com pendência aberta, a fila por status não cobra.
> **Etapa 48 (2026-09-30, `d8631bd` em diante) — a urgência virou lista fechada.** O campo `urgencia`,
> que era texto livre no servidor, só aceita `NORMAL`, `URGENTE` e `CRITICO`: a criação (as duas rotas)
> recusa o resto com *"Urgência inválida: <valor>"*, e o `/enviar` do rascunho normaliza a caixa e recusa o
> que continuar fora. O passado não é reescrito. E a lista ganhou o painel *"Requisições aguardando sua
> aprovação"* (feature 06).
> **Última atualização:** 2026-09-30 (Etapa 48); antes: 2026-09-30 (Etapa 47); antes: 2026-09-16 (Etapa 35 — uma carga do detalhe por gesto e ✕ que descarta a
> resposta em voo; antes: 2026-09-16, Etapa 34 — anexos no painel; antes: 2026-08-11, auditoria
> spec×código)

## Objetivo

Fluxo completo: rascunho → aprovação → disponibilidade → reserva → separação → conferência → entrega → confirmação → encerramento, com os 15 status e 14 tipos da spec.

## O que já existe

- Tabelas `requisicoes_almoxarifado` + `itens_requisicao_almoxarifado` (com `quantidade_solicitada/atendida/separada/entregue` — entrega parcial funciona).
- Duas APIs: `/api/almoxarifado/requisicoes` (`routes/almoxarifado.js` — `GET`/`POST /requisicoes`, `GET /:id`, e as ações `/enviar`, `/aprovar`, `/rejeitar`, `/aprovar-valor`, `/rejeitar-valor`, `/separacao` (+alias `/separar`), `/liberar-retirada`, `/entregar`, `/confirmar-recebimento`, `/encerrar`, `/copiar`, `/cancelar`, `DELETE` administrativa) e `/api/requisicoes-material` (`routes/requisicoesMaterial.js`, cross-módulo com whitelist por setor e sanitização de campos).
- Fluxo implementado: criar → aprovar/rejeitar → separação → entregar (parcial ok) → cancelar; delete admin com estorno de estoque.
  > ⚠️ **Etapa 91 — este "→ cancelar" estava errado por omissão:** ele tratava o cancelamento como um gesto só, e eram dois com efeitos diferentes. O do almoxarifado (`PUT /api/almoxarifado/requisicoes/:id/cancelar`) soltava as reservas; o dos outros módulos (`PUT /api/requisicoes-material/:id/cancelar`) só mudava o status — a reserva ficava `ATIVA` presa a uma requisição cancelada (**C141**). O certo, desde `6eedb920`: os dois soltam as reservas. Continuam diferentes nos status aceitos — o dos outros módulos só aceita `PENDENTE`/`APROVADO` (**C149**, Etapa 92).
  > ⚠️ **Etapa 92 — a última frase acima deixou de valer:** a porta dos outros módulos aceita os seis status que a tela dela oferece (`dd7e84a7`, B434); continuam diferentes em `RASCUNHO` e `AGUARDANDO_APROVACAO_VALOR` (só pelo almoxarifado) e em **quem** cancela (outros módulos: só o solicitante; almoxarifado: solicitante ou `isSystemAdmin`). E o "→ cancelar" omitia uma segunda coisa, achada na medição da 92: **nenhum** dos dois cancelamentos conferia o status ao gravar — uma separação no mesmo instante ressuscitava a cancelada (D (91)) ou era sobrescrita pelo cancelamento do almoxarifado (C153). O certo, desde a 92: os dois gravam com *compare-and-set* e a separação reivindica antes de gravar.
- Aprovação por valor (`requisitionValueApprovalService.js`, limite configurável, aprovar-valor/rejeitar-valor).
- Notificações: e-mail ao almoxarifado na criação, e-mail a Compras para itens sem estoque, lembretes a cada 1 h (`requisitionReminderService.js`, log em `requisicao_lembretes_log`). **Etapa 47:** alcança também a travada por valor e cada pendência de regra — ver o cabeçalho.
- Disponibilidade em lote: `POST /requisicoes-material/disponibilidade` + badge no front.
- Front: `RequisicoesList.js` (1.080 L, ações completas), `RequisicaoForm.js` (industrial), `RequisicaoMaterialCesta.js` (administrativa), configurado para 10 módulos-origem (`requisicoesMaterialConfig.js`).
- Campos existentes: solicitante, departamento, setor, os_referencia (texto), urgencia (**lista fechada desde a Etapa 48**: NORMAL/URGENTE/CRITICO), prioridade, data_necessidade, justificativa, projeto_id, cliente_id, equipamento, valor_total; + Etapa 3: `tipo_requisicao`, `centro_custo_id`, `local_entrega`, `recebimento_confirmado_por/em`, `encerrado_por/em`.
- Testes de serviço: separação/entrega parcial em múltiplas rodadas, exclusão com estorno, lembretes, liberação por valor, filtro por setor.
- **Etapa 3 (2026-08-05) — item mais importante: entrega e estorno passaram a baixar/estornar estoque pelo motor (`stockService.registrarMovimentacao`)**, fechando o bypass de SQL cru anotado desde a Etapa 1 (`requisitionService.entregarRequisicao/excluirRequisicao`). Ganho: atomicidade (sem race condition entre entregas concorrentes do mesmo material), auditoria (toda baixa/estorno grava linha em `auditoria_log_almoxarifado`), saldo por localização (padrão do material, com bloqueio de localização respeitado) e vínculos estruturados na movimentação (`requisicao_id`, `projeto_id`, `centro_custo_id`; OS continua só como referência em texto — a requisição não tem `os_id`, só `os_referencia`). `maxEntregar` e o GET de detalhe passaram a calcular pelo **disponível** (físico − reservado/bloqueado/inspeção), não mais pelo físico — semântica nova de `saldo_atual` no front.
- **Etapa 4 (2026-08-06) — mudança que esta spec não contava (registrada na auditoria de 2026-08-11):** a entrega passou a **consumir a reserva da própria requisição**, dividindo a saída entre reserva e excedente sem reserva (`requisitionService.entregarRequisicao`); e separar/entregar somam o hold da própria requisição ao disponível — a própria reserva não barra mais a separação/entrega da requisição dona. Detalhes, decisões e testes na feature 07.
- Decisões de escopo confirmadas (ver `docs/superpowers/specs/2026-08-05-almoxarifado-etapa3-requisicoes-design.md`): aprovações ficam com regras fixas declarativas em código (tabela configurável fica para demanda real — ver feature 06 — **superado pela Etapa 47: a tabela existe**); tipo de requisição é campo único de fluxo operacional único (fluxos específicos de EPI/ferramenta vêm com as features donas); confirmação de recebimento não é status novo, são campos (`recebimento_confirmado_por/em`) setáveis pelo solicitante em ENTREGUE/PARCIALMENTE_ATENDIDA/ENCERRADA.

## Checklist

### Validações e correções (fazer primeiro — bugs conhecidos)
- [x] `POST /requisicoes-material` **não validava `quantidade > 0`** — corrigido (Etapa 3, Task 1): `RequisicaoSchema` (Zod) valida quantidade > 0 nas duas rotas via `requisitionCreateService`
- [x] Validar material ativo e existente em cada item (Etapa 3, Task 1)
- [x] **Recusar fração de material com série na criação (C202, declarado em 2026-10-15, Etapa 99)** — **feito na Etapa 101** (`38e04309`, B529): a criação, o rascunho, a cópia e o envio recusam. *Esta linha continuou desmarcada, dizendo "hoje pedir 1,5 → 201", até o fechamento da Etapa 294 — **estava errada desde a 101**; o texto de antes segue:* hoje pedir 1,5 → 201; a separação só leva inteiro desde `7353265d`. Fica de fora da 99 por ser outra porta (contrato de criação); a saída operacional é **Encerrar** a *Parcialmente Atendida* sem zerar o modal — ver a seção "Etapa 99" no fim.
- [x] Unificar as duas rotas de criação num serviço único (Etapa 3, Task 1): `requisitionCreateService.createRequisicao(db, user, payload, { modulo })` consumido por `routes/almoxarifado.js` e `routes/requisicoesMaterial.js`

### Status faltantes (spec 5.4)
- [x] `RASCUNHO` (Etapa 3, Task 2 — `salvar_rascunho: true` na criação; rota `POST /:id/enviar` para RASCUNHO→PENDENTE)
- [x] `AGUARDANDO_ESTOQUE` / `AGUARDANDO_COMPRA` (Etapa 3, Task 2 — setados automaticamente na aprovação quando nenhum item tem disponível > 0; COMPRA quando há solicitação de compra pendente, senão ESTOQUE). **Etapa 73 (`c47621d9`, C116): "pendente" virou "a caminho"** — a regra contava só a solicitação `PENDENTE`, e a requisição de material com a compra já **vinculada a pedido** nascia `AGUARDANDO_ESTOQUE`. Agora: `AGUARDANDO_COMPRA` quando algum material tem solicitação `PENDENTE` ou `VINCULADO` com `a_caminho > 0` dentro do horizonte (60 dias), pela `purchaseService.posicaoDasSolicitacoes` da Etapa 72 (pedido cancelado/rejeitado e material já completo no pedido não contam; pedido avulso do Compras sem solicitação também não). Vale nas **três** portas de aprovação desde `6fc7122a` (antes só o `/aprovar` calculava: a liberação por valor sem saldo ficava `APROVADO` e a aprovação automática não reservava nem calculava). O status **não** muda quando o material chega (B358) — o detalhe mostra *"Chegou material para esta requisição…"* (`371aa7ec`). **⚠️ Revisto na Etapa 74 (`63e377e1`): a frase anterior deixou de valer** — a nota que dá entrada **reserva** o que chegou para quem esperava e a requisição que ganhou vai a `PARCIALMENTE/TOTALMENTE_RESERVADA`. Setas novas na máquina (`5462b68c`): `AGUARDANDO_* → *_RESERVADA`, `PARCIALMENTE_RESERVADA → TOTALMENTE_RESERVADA` e as de volta para o estorno (`*_RESERVADA → AGUARDANDO_*/APROVADO/PARCIALMENTE_RESERVADA`). O recálculo só parte de {APROVADO, AGUARDANDO_*, *_RESERVADA} e só grava se `validarTransicao` aceitar (B378); `EM_SEPARACAO`/`PARCIALMENTE_ATENDIDA` ganham a reserva e mantêm o status. Ver a spec 07.
- [x] **As três aprovações seguram a trava de todos os materiais da requisição (Etapa 91, C131/C151)** — `78933bef` (`comTravaDaRequisicao` em volta de `prepararPosAprovacao` + `UPDATE` guardado + `desfazerReservas`), a conferência em quem reserva `2d6987a7` (reler dentro da trava — **medido insuficiente**) + `723c58fd` (`materiaisForaDaSecao` → 409 `TRAVA_INCOMPLETA`, até 3 tentativas), testes das mutações sobreviventes `d98b73c9`, comentário corrigido `455eda9b`. Testes: `aprovacaoEsperaTrava`, `travaRevisaoFase5`, `filaLiberacaoAprovacaoCorrida`, `filaTravaIntegracao`.
- [x] **O cancelamento pelos outros módulos solta as reservas e grava a trilha (Etapa 91, C141)** — `6eedb920`; teste `requisicaoCancelarOutrosModulosReserva`; integração com a janela do recálculo `c53703c4` (jornada B). **Fora:** cancelar por lá requisição já reservada (**C149** — Etapa 92) *(pago na Etapa 92 — item abaixo)*.
- [x] **A porta dos outros módulos cancela nos seis status da tela, e nenhum cancelamento passa por cima da separação (Etapa 92, C149 + C148 + C152 + C153 + D (91))** — a constante `CANCELAVEIS_OUTROS_MODULOS` e a reivindicação da separação `6a0b529c` (B436; RN-03, RN-09); a rota dos outros módulos com *compare-and-set* e uma nova tentativa `dd7e84a7` (B434/B435; RN-01, RN-02; o caso (d) da 91 em `TOTALMENTE_RESERVADA` foi **invertido**, com o motivo no teste — a regra mudou); o cancelamento do almoxarifado com *compare-and-set* `0187982e` (B437; RN-04); o desfazer da aprovação que perde `a4237edb` (B438; RN-05); a tela e as constantes `6ece630d` (B439/B440; RN-06, RN-07); a integração `3f84ecaa` (jornadas A–E e o par de serviço: o recálculo **real** da 76, a entrega da 77, a distribuição da 74 e o `/aprovar`); Fase 5: o botão do modo almoxarifado `627dc667` (B442; RN-06 (f)), o desfazer da RN-09 que não apaga a separação concorrente + W2 afirmado + teto do cancelamento do almoxarifado `f3b2b4fb` (RN-09 (d), RN-04 (c)), a leitura do desfazer dentro do `try` `9f79c7ca` (RN-05 (d)), o administrador que não cancela pelos outros módulos `8d1a9050` (RN-01 (c')). Testes: `separacaoNaoRessuscita` 33, `requisicaoCancelarOutrosModulosReserva` 43, `aprovarPerdedorReservaJaSolta` 4, `cancelarListaTelaRota` 4, `cancelarOutrosModulosIntegracao` 7, `RequisicoesList.test.js` +52. **Fora:** a exclusão administrativa durante a separação e as gravações depois da reivindicação contra *liberar-retirada*/*entregar* (D (92) — Etapa 93); `AGUARDANDO_APROVACAO_VALOR` pelos outros módulos (a tela não oferece); redistribuir o solto (B441).
- [x] **Dois gestos do almoxarife na mesma requisição acontecem um depois do outro (Etapa 93, C156 + C157 + C159 + C160 + D (92))** — a trava por requisição em separar, entregar e excluir `fa4ae85c` (B443; a exclusão devolve o status lido dentro da trava para a trilha — I2; o `[92 RN-09] (d)` reescrito com escritor fora da trava — B1); em liberar e encerrar `034076ff`; a entrega confere o status no `UPDATE` final e grava o item relativo `8e0d7509` (B446, M4); a exclusão e o encerramento conferem o `UPDATE` final `2ac57af0` (B447, B448); integração pela rota e pelo serviço `9307a2cc` (jornadas A–E, até assinatura/saldo/A44 vazia). Fase 5: **a conferência de status no `UPDATE` final da exclusão estava errada** (a exclusão não tem regra de status; 409 depois do estorno num processo só, e o segundo clique estornava de novo) — o `UPDATE` confere só `ativo`, a nova tentativa e a E409N saíram `588c9862` (B452), a tela fecha o modal no 409/404 `2721c17c`; `/rejeitar-valor` não atropela a exclusão `c4d84b1f` (emenda da B450); testes para as sabotagens que passavam verde `92d995a0`. Testes: `requisicaoGestosConcorrentes` 48, `requisicaoGestosConcorrentesIntegracao` 10, `RequisicoesList.test.js` (modal da exclusão no 409/404). **Fora:** reivindicar a exclusão antes do estorno (multi-processo); `verificarBloqueioLiberacao`; `/aprovar-valor`, conferência e cancelamentos fora da trava; prazo da trava; residuais M1/M2; C145, C147, C150, C139.
- [x] **A máquina de estados tem a seta para *Aguardando aprovação de valor* onde a alçada de valor ainda vale (Etapa 94, o C68 da 47 + C163 + C164)** — as seis setas e o predicado `alcadaDeValorAindaVale` `a758d39d` (B454, B462; `[94 RN-03]`: `validarTransicao(s, 'AGUARDANDO_APROVACAO_VALOR').ok` é verdade exatamente em `PENDENTE` + os seis, e o predicado exatamente nos seis — `PENDENTE` não separa); a gravação com `AND status = ?` e o 409 V1 `7b66807f` (B456; `[94 RN-04]`: cancelamento 200, separação 409, final `CANCELADO`, nenhuma notificação, `/aprovar-valor` depois → 400 *"Apenas requisições aguardando aprovação de valor podem ser liberadas"*); integração `79a766e9` (jornada E pela rota; jornada G: a `EM_SEPARACAO` vazia vai a *Aguardando* pela sexta seta). Fase 5 `ad5fcd7f` (B464 — a entrega numa *Em Separação* vazia não grava mais a alçada antes do 400 da própria entrega). **Fica de fora:** os cancelamentos na trava por requisição (B450); mais de um processo (C132 — o `AND status = ?` já vale para esse dia).
- [x] **O detalhe diz quanto cada item pode separar, e a segunda rodada da entrega não leva a caixa de outra requisição (Etapa 95, C169 + B472 + B477 + B479)** — `5a2bfa9f` (o detalhe `GET /api/almoxarifado/requisicoes/:id` ganha `saldo_separavel` e `quantidade_separavel`, aditivos, iguais ao `separavel` da fila — `[95 RN-03]`; sem a coluna da consulta o `normalizarItem` não os acrescenta e o cliente cai no `saldo_atual`); `16cacc0e` (a coluna crua `caixa_sem_reserva_outros` sai do JSON — fora do contrato); `35e274c5` (`maxEntregar` com o teto na segunda rodada: P3 → 400 *"… não é possível entregar 4 PC. Máximo: 0 (pendente: 4, disponível: 4)"*; a entrega da própria caixa continua por disponível + reserva; o `quantidade_entregavel` do detalhe acompanha — `[95 RN-03] (B477) P3 no detalhe…`); `582844e8` (a entrega pega a trava por material dos itens dentro da por requisição — entrega × separação de outra requisição do mesmo material passavam juntas e deixavam caixa fantasma, 10/10; `[95 Fase 5] entrega x separacao AO MESMO TEMPO…`). **Fica de fora:** a entrega fora da segunda rodada (B470); corrigir o legado com caixa acima do físico — não há gesto "devolver da caixa" (a **A46** lista; *Em Separação* com entregue > 0 sem físico não tem gesto limpo, **C174**); a caixa em requisição que voltou a *Pendente* não retém (**C175**).
- [x] **A requisição devolve da caixa à prateleira; a *Pronta* volta a *Em Separação*; o detalhe traz as devoluções e o entregável do motor (Etapa 98, B497 + C189 + C190)** — `0aafb939` (seta e tabela), `9e0bb225` (rota, serviço, `devolucoes_caixa`), `55bc2165` + `cc130a86` (`quantidade_entregavel` por `entregavelPeloMotor`; E190), `084ded25` (liberar exige caixa), `4941c9d9` (tela). Ver a seção "Etapa 98" no fim.
- [x] **`/encerrar` e `/rejeitar-valor` liberam as reservas da requisição** — Etapa 74 (`9af1691a`, B379). Defeito anterior: terminavam a requisição (ENCERRADA/REJEITADO) com a reserva ATIVA presa para sempre; livro: *"Liberação por encerramento de requisição"* / *"Liberação por rejeição de valor da requisição"*.
- [x] **Painel `GET /dashboard/requisicoes` lista `PARCIALMENTE/TOTALMENTE_RESERVADA` em `abertas`** — Etapa 74 (`00a5ff18`, B376). Antes a reservada sumia do cartão *Requisições Abertas*.
- [x] **Itens na ordem do pedido** — Etapa 73 (`bd753746`, B363): a criação gravava os itens com `Promise.all` e o `id` do item podia nascer trocado (quem pedia A e B via B e A no detalhe). Agora grava em laço sequencial e o detalhe das duas rotas (`/almoxarifado/requisicoes/:id` e `/requisicoes-material/:id`) ordena por `ir.id`. Itens gravados antes continuam na ordem em que foram gravados.
- [x] `PARCIALMENTE_RESERVADA` / `TOTALMENTE_RESERVADA` — **backend entregue na Etapa 4 (2026-08-05/06)**: `requisitionStateMachine` é dono das strings, e os status são gravados nas lanes `/aprovar` e `/aprovar-valor` junto com a reserva automática (ver feature 07). **Front só fechou em 2026-08-11 (`92fe236`)**: a Etapa 4 tinha deixado a tela de requisições sem esses status — badge cru, filtro sem as opções, botões "Iniciar Separação"/"Cancelar Requisição" invisíveis, stepper no fallback "Criar" — apesar de o item de front constar completo (ver nota na seção Frontend)
- [x] `PRONTA_PARA_RETIRADA` (Etapa 3, Task 2 — `PUT /:id/liberar-retirada`, exige ≥1 item separado)
- [x] `ENCERRADA` (Etapa 3, Task 5 — `PUT /:id/encerrar`, perfil `aprovar_requisicao`, bloqueia novas entregas e registra `encerrado_por/em`)
- [x] Máquina de estados explícita com transições válidas (Etapa 3, Task 2 — `requisitionStateMachine.js`, mesmo padrão do `movementRules`; transição inválida → 400) — **Etapa 94:** + as seis setas para `AGUARDANDO_APROVACAO_VALOR` (item acima). O diagrama "Máquina de estados" do desenho da Etapa 3 (`docs/superpowers/specs/2026-08-05-almoxarifado-etapa3-requisicoes-design.md`), de que `TRANSICOES` se diz "cópia literal", **estava atrasado** desde a Etapa 4 (sem as setas de reserva, nem as da 74) — posto em dia, à vista, no fechamento da 94

### Funcionalidades faltantes (spec 5.5)
- [x] Tipo de requisição (14 tipos — spec 5.1) como campo estruturado (Etapa 3, Task 1 — `tipo_requisicao`, campo único com fluxo operacional único; decisão de escopo: fluxos específicos de EPI/ferramenta vêm com as features donas)
- [x] Campos: centro de custo, local de entrega (Etapa 3, Task 1 — `centro_custo_id`, `local_entrega`)
- [ ] Campos: ordem de produção (vínculo estruturado — hoje só via `tipo_requisicao = ORDEM_PRODUCAO`), gestor responsável
- [x] Anexos (desenho/documento — `anexos_documento_almoxarifado` já existe) — **`d5578e6`** + **`a88d715`** + **`c5d9e99`** (Etapa 34, 2026-09-16): bloco **Anexos** inline no fim do painel de detalhe, **depois** dos botões de ação, entidade `requisicao` com `detalhe.id` (o id do detalhe **carregado**, não o `selectedId` da URL — abrir outra requisição com o painel antigo na tela penduraria o arquivo no registro errado). **Aparece só no modo almoxarifado** (`a88d715`, decisão **B71**): a mesma `RequisicoesList.js` roda em seis módulos (comercial, frota, compras, financeiro, fábrica, engenharia) que não têm permissão do módulo, e ali o bloco pedia `GET /api/almoxarifado/anexos` → 403 "Acesso negado ao módulo" em vermelho dentro do painel, formulário de upload morto e uma linha de auditoria de acesso negado **por painel aberto**. *Era fora da Etapa 3 — deixou de ser.*
      **Etapa 32 (`e708125..fd71958`): o MECANISMO existe, está testado, e falta SÓ o plug desta
      tela.** A entidade é `requisicao`, já no mapa fechado do serviço.
      A `anexos_documento_almoxarifado` era **órfã** — zero leitor, zero escritor, sem índice —,
      e virou `services/almoxarifado/anexoService.js` (mapa fechado de seis entidades,
      existência do registro-pai verificada, soft delete, auditoria) mais as rotas
      `POST/GET/DELETE /almoxarifado/anexos` e `GET /almoxarifado/anexos/:id/arquivo`, esta com
      **download autenticado** — o arquivo NÃO é servido estaticamente. No client existe o
      componente genérico `client/src/components/almoxarifado/AnexosDocumento.js`.
      **Plugar aqui é uma linha** — `<AnexosDocumento entidade="CHAVE" entidadeId={id} />` — mais
      dois cenários de teste. **Ponto de atenção medido na Etapa 32:** confira QUANDO o `id`
      existe nesta tela. Na inspeção o plug teve de ir para a aba Histórico, porque a linha só
      nasce **depois** da decisão — anexar antes penduraria o arquivo num id inexistente.

      **⚠️ Correção da Etapa 34 (2026-09-16, `746a106..054f727`).** O parágrafo acima dizia que
      **"plugar aqui é uma linha"**; isso **ESTAVA ERRADO**. O certo, medido no design `6ccaf40` e
      confirmado na execução: esta tela era uma das **duas** (com Recebimentos) que tinham painel
      onde plugar inline — as outras três (Materiais, Devoluções, item de remessa) não tinham casa
      nenhuma e precisaram de uma casca de modal (`AnexosModal`, `746a106`) e de um botão por
      linha. E nem aqui foi uma linha, por **dois** motivos que só a execução mostrou: (1) o corpo
      do painel vivia dentro do ternário de `loadingDetalhe` (era `RequisicoesList.js:876`; a
      citação por linha saiu na Etapa 35 — as linhas desta tela se deslocaram **duas** vezes só
      naquela etapa, então o que vale é o **nome**: o ternário de `loadingDetalhe` que envolvia o
      corpo do painel), então ele
      **desmonta a cada refetch** — foco da janela, que é exatamente o que acontece ao FECHAR o
      diálogo de escolher arquivo; troca de filtro; ação de workflow — e o arquivo recém-escolhido
      sumia, mais um GET de anexos extra; o bloco teve de sair do ternário (`c5d9e99`); (2) a tela
      roda em seis módulos sem permissão do almoxarifado, e o bloco precisou do gate por
      `warehouseMode` (`a88d715`, B71). O texto da Etapa 32 fica acima **de propósito** — o
      mecanismo que ele descreve continua exato; errada era só a estimativa do custo do plug.

      **Defeito PRÉ-EXISTENTE descoberto ao medir isto (não era da Etapa 34) — ✅ FECHADO NA
      ETAPA 35 (`6f6a8b0` + `d484458` + `2817054`).** Abrir o detalhe **pelo clique** carregava a
      requisição **duas vezes**: `abrirDetalhe` chama `syncSearchParams`, que reescreve `?id=` na
      URL, e isso reacendia o **efeito de deep-link**, que chamava `abrirDetalhe` de novo — dois
      `GET /almoxarifado/requisicoes/:id` por clique, desde que o deep-link existe. Régua vermelha
      medida antes do conserto: `Received length: 2`.

      **Como foi consertado** (`6f6a8b0`) — **flag de navegação interna por identidade de query**,
      não guarda de "mesmo id" no efeito: `navInternaRef` guarda a query **que a própria tela
      acabou de escrever**, e o efeito de deep-link só ignora o ciclo quando a query atual é
      **idêntica** à guardada (e aí desarma a flag). Para que a flag nunca seja armada à toa,
      `syncSearchParams` passou a devolver **`string | null`** — a query escrita, ou `null` quando
      não houve escrita nenhuma —, e só `abrirDetalhe` usa esse retorno; o efeito de filtros e
      `fecharDetalhe` continuam chamando `syncSearchParams` e **descartando** o retorno de
      propósito. O desarme mora **no consumo**, não dentro de `syncSearchParams`: a função tem três
      chamadores e desarmar ali seria decidir por conta de terceiros.
      **Descartado:** guarda de "mesmo id" no efeito (quebraria o refetch legítimo por troca de
      filtro) e `abrirDetalhe(id, { force: false })` no clique (a opção `force` é regra
      compartilhada por 17 call sites — `force: true` em todos, `force: false` em nenhum).
      E `fecharDetalhe` passou a **bumpar `detalheFetchSeqRef`** (`2817054`): sem o bump, a
      resposta do `GET` que já estava em voo quando o usuário apertou o ✕ repunha `detalhe` e
      reescrevia `?id=` na URL com o painel fechado — o F5 reabria a requisição fechada.

      **Quais asserções travam isto** (`client/src/components/almoxarifado/RequisicoesList.test.js`):
      (1) no cenário *"RN-02: sem detalhe aberto não consulta anexos; abrir a requisição
      consulta"*, o helper `cargasDoDetalhe()` com `expect(cargasDoDetalhe()).toHaveLength(1)` —
      era exatamente essa contagem que valia **2** antes; (2) o cenário de integração de **quatro
      passos** (`describe('Etapa 35: uma carga por gesto, e fechar é fechar')` → *"integração:
      clique, foco, troca de filtro e VOLTA do filtro — uma carga por gesto"*), que conta as cargas
      **por passo** (`0 → 1 → 2 → 3 → 4`) e é o único ponto que prova que a flag **desarma**: uma
      flag booleana armada pelo refetch por foco (que não escreve na URL) ficaria de pé e engoliria
      a troca de filtro seguinte, e nada mais na suíte reclamaria; (3) o cenário do ✕ —
      *"F1: o ✕ descarta a resposta em voo — nada de `id=` na URL depois de fechar"* —, com o `GET`
      do detalhe **deferido a mão** e a URL lida por uma sonda `useLocation` dentro do
      `MemoryRouter` (`window.location` não vê o histórico em memória).

      **O que ficou de fora, de propósito:** **back/forward do navegador** nesta tela continua
      **sem régua** — medi-lo exigiria histórico real, e o `MemoryRouter` da suíte não o fornece.
      Foi verificado por leitura que back/forward **não** produz transição interna (o
      `syncSearchParams` navega com `replace: true`), mas isso é raciocínio, não teste.
- [x] Copiar requisição anterior (Etapa 3, Task 5 — `POST /:id/copiar`, gera novo RASCUNHO fiel com os mesmos itens/tipo/vínculos, sem quantidades entregues)
- [ ] Importar itens de lista técnica / ordem de produção (depende da feature 22) — fora da Etapa 3
- [x] Confirmação de recebimento pelo solicitante (fecha o ciclo) (Etapa 3, Task 5 — `PUT /:id/confirmar-recebimento`, só o solicitante, sem bypass de admin; campos `recebimento_confirmado_por/em`)
- [x] Registrar lote/série entregue por item — **ENTREGUE: lote e endereço na Etapa 58 (`cec2b56`, `d18019f`), série na Etapa 61 (`6ba7429`, `d74e5a8` + fix-round `77d084c`)** — a entrega recebe por item `localizacao_origem_id`/`lote_id` e, para material com série, **exige** `serie_ids` (N == quantidade). **O texto abaixo dizia que a entrega estava "deliberadamente isenta"; para a SÉRIE isso estava errado — a isenção quebrava o invariante (físico baixava, série ficava em estoque); ver a correção na spec 10, pendência (a) de série.** Texto original: *a dependência caiu (2026-08-11): a feature 10 (lotes) foi entregue na Etapa 6 (2026-08-09/10), então o item ficou implementável. Atenção: a entrega por requisição está deliberadamente **isenta** de `controle_lote` (decisão do review final de 2026-08-10 — ver spec 10); registrar lote na entrega exigiria dar à tela um campo de lote*
- [x] Cancelar saldo não utilizado — coberto pelo encerramento (Etapa 3, Task 5: `ENCERRADA` bloqueia novas entregas a partir de ENTREGUE/PARCIALMENTE_ATENDIDA)
- [ ] Reprogramar saldo pendente (redistribuir/ajustar fino, além do cancelamento simples do encerramento) — fora da Etapa 3
- [ ] Assinatura digital na retirada (Etapa 15 — mobilidade; deixar campo previsto)
- [ ] Encerramento com e-mail de resumo — não implementado (`/encerrar` só audita e muda status, sem notificação)
- [ ] Rascunho nos módulos consumidores (rotas enviar/cancelar em /requisicoes-material + botões) — hoje exclusivo do almoxarifado

### Frontend
- [x] Novos status no `RequisicoesList.js` + `AlmoxPageHeader.js` (stepper `REQUISICAO_FLOW`) (Etapa 3, Task 6 — badges/filtros dos status e tipos novos, stepper com 6 passos). **Nota (2026-08-11): este item constava completo, mas ficou incompleto depois da Etapa 4** — os status `PARCIALMENTE/TOTALMENTE_RESERVADA` não entraram nas telas (badge cru, filtro sem as opções, botões "Iniciar Separação"/"Cancelar Requisição" invisíveis nesses status, stepper caindo no fallback "Criar"). Fechado em `92fe236`, com teste novo `client/src/components/almoxarifado/RequisicoesList.test.js` (badge, filtro, stepper, botões; controle positivo rodado)
- [x] Botão "copiar requisição" · confirmação de recebimento pelo solicitante (Etapa 3, Task 6)
- [ ] Anexos no form — fora da Etapa 3, e **continua desmarcado DE PROPÓSITO depois da Etapa 34**. Não é esquecimento: a 34 entregou o bloco de anexos no **painel de detalhe** (item "Anexos (desenho/documento)" acima, `d5578e6`), e anexar **durante a criação** foi cortado com motivo escrito — **RN-01 do design `6ccaf40`: o bloco só existe onde o registro já tem `id`**. No formulário a requisição ainda não foi gravada, então o arquivo seria pendurado num id inexistente. Fazer isso exige upload em duas fases (guardar o arquivo antes do registro e adotá-lo depois) ou um rascunho gravado antes do envio — **mudança de contrato do servidor**, etapa própria. Hoje o caminho é: gravar a requisição, abrir o detalhe, anexar

## Regras essenciais + testes de API exigidos

| Regra | Teste |
|-------|-------|
| Item com quantidade ≤ 0 é rejeitado (nas 2 rotas) | `[almoxarifado]`/`[requisicoes-material] quantidade 0 rejeitada — 400 (bug conhecido fechado)` + `quantidade negativa rejeitada — 400` (`requisicaoCriacao.api.test.js`) |
| Material inexistente/inativo é rejeitado | `[…] material inexistente/inativo — 400` (`requisicaoCriacao.api.test.js`) |
| Setor só requisita material da sua whitelist | regra mantida (whitelist em `requisicoesMaterialConfig.js`), coberta em `almoxarifado.test.js` (Filtro por setor); sem teste de API dedicado a "material fora do setor" nesta etapa |
| Transição de status inválida é rejeitada | `[separacao] RASCUNHO -> 400`, `[entregar] PENDENTE -> 400` (`requisicaoEstados.api.test.js`) |
| Entrega grava movimentação via motor (auditoria + disponível + localização) | `[entregar] grava movimentação SAIDA auditada e atualiza saldo por localização padrão` (`requisicaoEntregaMotor.api.test.js`) |
| Entrega bloqueada pelo disponível quando há reserva de terceiro | `[entregar] bloqueado pelo DISPONÍVEL quando há reserva de terceiro` (`requisicaoEntregaMotor.api.test.js`) |
| Entrega respeita localização bloqueada | `[entregar] localização padrão bloqueada → 400, saldo intacto` (`requisicaoEntregaMotor.api.test.js`) |
| Entregas concorrentes do mesmo material não estouram o saldo | `[entregar] entregas concorrentes de requisições distintas no mesmo material: só uma passa` (`requisicaoEntregaMotor.api.test.js`) |
| **Etapa 95** — a segunda rodada da entrega não leva a caixa sem reserva de outra requisição; entrega × separação do mesmo material uma depois da outra | `[95 RN-07] P3…`, `[95 RN-07] parcial…`, `[95 RN-07] controle…`, `[95 Fase 5] (T2) RN-07 com o irmao…`, `[95 Fase 5] entrega x separacao AO MESMO TEMPO…` (`separacaoTetoFisico.api.test.js`); `[95 T4 I5]` (`separacaoTetoFisicoIntegracao.api.test.js`) |
| **Etapa 95** — o detalhe traz `saldo_separavel`/`quantidade_separavel` iguais à fila, sem a coluna crua; sem caixa nenhuma `saldo_atual` e `quantidade_entregavel` como antes | `[95 RN-03]…`, `[95 RN-06 (d)] guarda…`, `[95 Fase 5] o detalhe nao expoe a coluna crua…` (`separacaoTetoFisico.api.test.js`) |
| **Etapa 98** — devolver à prateleira: recusas D-1…D7 tudo ou nada, 409 D409 com a trilha dos já escritos, *Pronta* → *Em Separação*, autorização `separar_emitir` | `[98 RN-01]`…`[98 RN-10]` (`devolverSeparado.api.test.js`), `[98 T5 C1]`…`[98 T5 C5]` (`devolverSeparadoIntegracao.api.test.js`) |
| **Etapa 98** — o detalhe e a fila dão entregável 0 quando o motor recusa (disponível negativo); a entrega recusa com E190 antes de qualquer baixa | `[98 RN-12]` (`entregaDisponivelNegativo.api.test.js`), `[98 T5 C4]`, `[98 T5 C4b]` |
| Delete/exclusão estorna estoque entregue pelo motor | `[excluir] estorna via motor: movimentação ENTRADA auditada e saldo restaurado` (`requisicaoEntregaMotor.api.test.js`) |
| Requisição acima do limite exige aprovação de valor | `Liberação por valor — acima do limite fica aguardando aprovação` (`almoxarifado.test.js`, suíte existente) |
| Encerramento bloqueia novas entregas e registra responsável | `[encerrar] perfil aprovar_requisicao (admin) em ENTREGUE -> 200 ENCERRADA, campos setados, auditado` + `[encerrar] PARCIALMENTE_ATENDIDA -> ENCERRADA e entregar depois -> 400` (`requisicaoCicloFinal.api.test.js`) |
| Confirmação de recebimento só pelo solicitante (sem bypass de admin) | `[confirmar-recebimento] outro usuário -> 403` + `admin que NÃO é o solicitante -> 403` + `pelo solicitante em ENTREGUE -> 200` (`requisicaoCicloFinal.api.test.js`) |
| Copiar gera RASCUNHO fiel (itens/tipo/vínculos), entregues zerados | `[copiar] gera novo RASCUNHO fiel (itens/tipo/vínculos), entregues zerados` (`requisicaoCicloFinal.api.test.js`) |
| Compat: fluxo criar→aprovar→separar→entregar continua verde | suítes existentes (`almoxarifado.test.js`, `test:api` completo — 22/22 arquivos) |

## Dependências

- 00 (harness) · 06 (motor de aprovações — segregação/emergencial/auditoria entregues na Etapa 3; regras configuráveis por tipo/valor/quantidade/projeto ficam para demanda real) · 07 (reservas para os status de reserva — Etapa 4) · 10 (lote/série na entrega).

## Entregue na Etapa 3 (2026-08-05)

Plano em `.superpowers/sdd/2026-08-05-almoxarifado-etapa3-requisicoes/` (8 tasks). Principais arquivos:

- Backend: `server/services/almoxarifado/requisitionCreateService.js` (criação unificada, Zod), `server/services/almoxarifado/requisitionStateMachine.js` (máquina de estados), `server/services/almoxarifado/requisitionService.js` (entrega/estorno via motor), `server/services/almoxarifado/schemas.js` (`RequisicaoSchema`, `EncerramentoSchema`), `server/routes/almoxarifado.js` e `server/routes/requisicoesMaterial.js` (rotas `/enviar`, `/liberar-retirada`, `/confirmar-recebimento`, `/encerrar`, `/copiar`, aprovar/rejeitar revisados para segregação).
- Frontend: `client/src/components/almoxarifado/RequisicoesList.js`, `RequisicaoForm.js`, `RequisicaoMaterialCesta.js`, `AlmoxPageHeader.js` (stepper), `requisicaoLabels.js` (labels compartilhados de tipo/status).
- Testes novos: `server/tests/api/requisicaoCriacao.api.test.js`, `requisicaoEstados.api.test.js`, `requisicaoEntregaMotor.api.test.js`, `requisicaoAprovacao.api.test.js`, `requisicaoCicloFinal.api.test.js`. Regressão completa verde: `test:api` (22/22 arquivos), `test:almoxarifado` (43), `test:validation` (4), `test:safealter` (3) + build do client.
- Não entregue nesta etapa (registrado como fora de escopo): anexos da requisição, assinatura digital (Etapa 15), importar de BOM/OP (feature 22), reserva automática e status de reserva (Etapa 4 — feature 07), lote/série na entrega (feature 10), tabela de regras de aprovação configurável + UI (feature 06 — fica para demanda real), transação atômica no loop de entrega com múltiplos itens (mid-loop partial failure documentado, não corrigido), encerramento com e-mail de resumo.

## Etapa 98 — devolver da caixa à prateleira (2026-10-09)

Plano: `docs/superpowers/plans/2026-10-09-almoxarifado-etapa98-devolver-da-caixa-a-prateleira.md`. Range
`6e61cb27..b7fc06a0`. A regra do gesto está na feature 05; o C190 visto da reserva, na 07.

**Entregue (o que toca a requisição):**
- [x] **A seta `PRONTA_PARA_RETIRADA → EM_SEPARACAO`** — `0aafb939` (B504). Nenhuma outra seta; `STATUS_COM_CAIXA`,
  `PODE_SEPARAR` e `PODE_ENTREGAR` não mudam (`[98 RN-00]`).
- [x] **O detalhe com `devolucoes_caixa`** — `9e0bb225` (B507, forma congelada na Fase 2, I-5).
- [x] **O `quantidade_entregavel` do detalhe pelo motor** — `55bc2165`: `entregavelPeloMotor` substitui só o argumento
  `estoque` de `maxEntregar`; `teto` e `saldo_atual` intactos. A consulta traz a regra do motor (`motor_permite_negativo`,
  insumo que não vai para o JSON).
- [x] **O liberar para retirada exige caixa > 0** — `084ded25` (B512): `ROUND(separado − COALESCE(entregue, atendida), 6) >
  1e-9`; a recusa é a de antes (*"Nenhum item separado"*). Sem isso, *Em Separação* com separado = entregue (entrega
  parcial + "separar de novo" vazio, com ou sem devolução) virava *Pronta* vazia e presa (C199 — **anterior** à 98).

**Fica de fora:** voltar ao status anterior à separação (B504 (i)); quem pediu cancelar a *Em Separação* vazia (C195); a
conferência confirmada sobre caixa vazia (C200 — `conferir-separacao` ainda conta `quantidade_separada > 0`).

**Status:** continua 🟢 — a etapa fecha um caminho de saída (o material perdido na caixa sem o administrador) e não abre
pendência de requisição.

## Etapa 99 — a separação recusa o que não é separável; a conferência conta a caixa (2026-10-15)

Plano: `docs/superpowers/plans/2026-10-09-almoxarifado-etapa99-separacao-recusa-o-inseparavel.md`. Range
`314837d6..3e14653a`. A regra está na feature 05.

**Entregue (o que toca a requisição):**
- [x] **A recusa de forma vem antes da alçada e da reivindicação** — `7353265d` (B516): quantidade negativa ou não
  numérica, item que não é da requisição, fração de material com série e `itens_separados` que não é lista → 400 com
  literal, e o status **não muda** (*Parcialmente Atendida* continua *Parcialmente Atendida*; com a alçada armada, nada
  de *Aguardando aprovação de valor* nem e-mail). Antes, 200 e a requisição ia para *Em Separação*.
- [x] **Conferir a caixa vazia é recusado** — `b8e16e4c` (B522): *"Nenhum item separado"*, a mesma régua do liberar
  (B512). O botão segue a caixa — `c9087106`.

**Pendência declarada (C202, 2026-10-15, Etapa 99) — a criação aceita fração de material com série.**
`requisitionCreateService` (as duas rotas de criação) aceita pedir 1,5 de um material com controle de série (sonda E7 da
Fase 0: **201**). A separação passou a levar só inteiro (Q3 *"⟨material⟩: material com controle de série exige
quantidade inteira na separação (informado: ⟨q⟩)"*), e a entrega já exigia inteiro: o 0,5 que sobra **nunca separa**.
Traçado até o último gesto (Fase 2, achado 4; provado pelo teste `[99 I2] o C202 ate o ultimo gesto`): pede 1,5,
separa e entrega 1 → *Parcialmente Atendida*; **Completar Entrega** abre o modal de separação pré-preenchido com 0,5 →
toast Q3 e a requisição continua *Parcialmente Atendida*. **A saída é fechar o modal e Encerrar** (quem tem
`aprovar_requisicao`). **Não zerar o modal:** zerado, sai `itens_separados: []` → 200 → *Em Separação* com a caixa
vazia, de onde não há seta para encerrar nem cancelar (C195) — presa. Não é regressão (antes separava 0,5 e travava na
entrega). **Por que fica de fora:** é outra porta (criação, contrato do solicitado), sem estado preso medido quando se
segue a orientação (encerra); recusar fração de série na criação muda o contrato de criação das duas rotas — etapa
própria desta feature.

**Status:** continua 🟢 — a etapa fecha a porta da separação; a criação com fração de série fica declarada acima.

*(**Atualização da Etapa 101 (2026-10-15):** a "Pendência declarada (C202)" acima está **resolvida** — a criação recusa a
fração de série (B529, `38e04309`); e o "de onde não há seta para encerrar nem cancelar (C195) — presa" **deixou de ser
verdade**: a *Em Separação* vazia cancela (nada entregue) ou encerra (algo entregue). Ver a seção abaixo.)*

## Etapa 101 — a *Em Separação* vazia tem saída; material com série só se pede inteiro (2026-10-15)

Plano: `docs/superpowers/plans/2026-10-15-almoxarifado-etapa101-em-separacao-vazia-tem-saida.md`. Range
`2935c7d2..HEAD` da branch `etapa-e101` (código: T1 `6dcced8e`, T2 `38e04309`, T3 `dfdad6b1`, T4 `f7139676`).

**Entregue:**
- [x] **RN-01/RN-02 — cancelar a *Em Separação* com a caixa vazia e nada entregue** — `6dcced8e` (B525): a máquina ganha
  `EM_SEPARACAO → CANCELADO`, **condicional** aos itens (`recusaSaidaDaSeparacao`, régua da caixa da B524); as duas rotas
  (`PUT /api/requisicoes-material/:id/cancelar`, só o dono; `PUT /api/almoxarifado/requisicoes/:id/cancelar`, dono ou
  admin do sistema) aceitam; com material na caixa → M1, com entrega → M2; quem não é dono pelos outros módulos continua
  com a recusa genérica (B530). Solta as reservas; trilha `CANCELAMENTO` com `dados_anteriores.status = EM_SEPARACAO`.
- [x] **RN-03/RN-04 — encerrar a *Em Separação* com a caixa vazia e algo entregue** — `6dcced8e` (B526):
  `EM_SEPARACAO → ENCERRADA` condicional; E1 (caixa) e E2 (nada entregue), também na nova tentativa do compare-and-set.
- [x] **RN-05 — os dois cancelamentos dentro da trava por requisição** — `6dcced8e` (B527, revisa a B450).
- [x] **RN-06 — a exceção do dono para liberar reserva não ganha a *Em Separação*** — `6dcced8e` (B528,
  `STATUS_CANCELAVEIS_SEM_CONDICAO`).
- [x] **RN-07 — a tela** — `dfdad6b1`: **Cancelar Requisição** e **Encerrar Requisição** na *Em Separação* vazia
  (`destinoDaSeparacaoVazia`, espelho conferido por teste contra o do servidor).
- [x] **RN-08/RN-09 — material com série só inteiro** — `38e04309` (B529): `createRequisicao` (duas rotas, rascunho,
  cópia) e `POST /requisicoes/:id/enviar` recusam com *"⟨material⟩: material com controle de série exige quantidade
  inteira na requisição (informado: ⟨q⟩)"*, `recusaFracaoDeSerie` única.
- [x] **RN-10 / integração pela rota e pelo serviço** — `f7139676`.

**Fica de fora (com o porquê):** o almoxarife cancelar (decisão de perfil — B525 (iii)); a *Parcialmente Atendida* com
material na caixa ainda encerra (C204 — contrato da 93; candidata à 102); aviso a quem separava (C205); o rascunho legado
com fração só sai cancelando (C206 — o rascunho não tem edição de itens).

**Status:** continua 🟢 — fecha a C195 e a C202 sem abrir pendência de requisição.

## Etapa 102 — material na caixa não se encerra, em status nenhum (2026-10-15)

Plano: `docs/superpowers/plans/2026-10-15-almoxarifado-etapa102-encerrar-com-caixa-recusa.md`. Branch `etapa-e102`
(plano `5ae9ced3`; código: T1 `99043a57`, T3 `5746553b`, T4 `f18cae5d`; Fase 5 `403e18d2`).

*(**Correção à vista:** a seção da Etapa 101 acima diz, no "Fica de fora", que *"a Parcialmente Atendida com material na
caixa ainda encerra (C204 — contrato da 93)"*. **Deixou de ser verdade nesta etapa.** E o contrato do encerramento desta
spec — *"a partir de ENTREGUE ou PARCIALMENTE_ATENDIDA"* — vale agora com a condição da caixa vazia na Parcialmente
Atendida.)*

**Entregue:**
- [x] **RN-01 — encerrar com material na caixa é recusado** — `99043a57` (B700): `recusaEncerrar`, E1 em todo status
  de `STATUS_COM_CAIXA` (com seta para `ENCERRADA`: *Em Separação* e *Parcialmente Atendida*); nada muda (status,
  reserva, trilha, `encerrado_por`).
- [x] **RN-02 — Entregue encerra sempre** — `99043a57` (não retém caixa; a devolução não a aceita).
- [x] **RN-03 — a nova tentativa confere a caixa** — `99043a57`.
- [x] **RN-04 — a *Em Separação* da 101 intacta** — `99043a57` (E1/E2/200).
- [x] **RN-05 — a saída é devolver ou entregar** — `99043a57`, `f18cae5d` (rota e serviço).
- [x] **RN-06 — o sufixo da recusa de saldo** — `99043a57` (B701).
- [x] **RN-07 — a tela** — `5746553b` (B702): `podeEncerrar` e `MSG_ENCERRAR_COM_CAIXA` em `requisicaoLabels.js`,
  paridade por tabela contra o servidor.
- [x] **RN-08 — sem trava nova** — o encerramento já estava na trava por requisição (93); provado pelas corridas
  entregar × encerrar e devolver × encerrar.
- [x] **Fase 5** — `403e18d2`: dois revisores, 0 defeito; 25 sabotagens (24 vermelhas, 1 equivalente); os dois testes
  que só as etapas anteriores seguravam (a nova tentativa relê os itens; o Encerrar fora do modo almoxarifado).

**Fica de fora (com o porquê):** a devolução automática no encerramento (B700 — reversível: a recusa não grava nada); a
*Entregue* legado com separado > entregue encerra (não retém caixa, sem gesto de devolução); as *Encerradas* antigas com
caixa ficam (B703, A53); o botão Encerrar não confere o perfil de aprovação antes do clique (anterior, inalterado).

**Status:** continua 🟢 — fecha a C204 sem abrir pendência de requisição.

## Etapa 114 — a requisição de material inativo não é aprovada, enviada nem separada (2026-10-15)

Plano: `docs/superpowers/plans/2026-10-15-almoxarifado-etapa114-requisicao-de-material-inativo.md` (design + plano
`48277da8`). Branch `etapa-e114` (código: T1 `a113a657`, T2 `52435e81`, Fase 5 `071f6c7b`).

*(**Correção à vista:** a C229 e a próxima tarefa do plano da Etapa 113 diziam que, depois da aprovação sem reserva, *"a
separação e a entrega recusam"*. **Estava errado quanto à separação:** medido na Fase 0, `PUT /separar` aceitava o item de
material inativo (200 `EM_SEPARACAO`) e só a entrega recusava, com o material já na caixa. Esta spec não dizia nada sobre
material inativo depois da criação — a criação já recusava (`requisitionCreateService`); o envio do rascunho não.)*

**Entregue:**
- [x] **RN-01 — o `/aprovar` recusa** — `a113a657` (B740): `reservarItensAprovacao` confere, dentro da seção da trava e
  antes de reservar qualquer item, os itens pendentes de material inativo (`requisicaoMaterialInativo.codigosInativosPendentes`)
  → 400 E1, PENDENTE, nenhuma reserva (nem do item ativo), sem auditoria.
- [x] **RN-02 — o `/aprovar-valor` recusa** — `a113a657`, `071f6c7b` (B741): `SEM_MATERIAL_INATIVO_SQL` no `UPDATE` de
  `aprovarValor`, **só com `data_aprovacao` nula** (Fase 5, I1: a já aprovada que volta à alçada na separação é liberada);
  releitura status → gate → E1v; o pós-aprovação desta porta roda com `recusarInativo: false`.
- [x] **RN-03 — a aprovação automática não aprova** — `a113a657`: o `MATERIAL_INATIVO` cai no `catch` → PENDENTE.
- [x] **RN-04 — o envio do rascunho recusa** — `a113a657` (E2), depois das recusas de hoje (dono, status, urgência, OS,
  série).
- [x] **RN-05 — a separação recusa o item inativo** — `a113a657` (E3, em `validarFormaDaSeparacao`, depois da quantidade
  inválida e antes da fração de série; tudo ou nada).
- [x] **RN-06 — item já entregue não conta** — `a113a657` (régua de 6 casas, JS e SQL; legado 1e-16 provado em `071f6c7b`).
- [x] **RN-07 — a ordem das recusas do `/aprovar`** — `a113a657`.
- [x] **RN-08 — o detalhe e a fila dizem 0** — detalhe `a113a657` (`normalizarItem`, campo novo `material_ativo`), fila
  `071f6c7b` (`listarFilaSeparacao`, Fase 5 M1).
- [x] **Integração** — `52435e81` (6 jornadas: reativar → aprovar → separar → entregar; Gestor rejeita; rascunho
  cancelado; reprovar a liberação; legado → reativar → entregar; legado misto → separar com 0 → entregar → encerrar).
- [x] **Fase 5** — `071f6c7b`: três revisores; I1 e M1 corrigidos; 33 sabotagens (18 vermelhas, 6
  inalcançáveis/equivalentes, 9 sem prova → 9 cenários); concorrência 7 × 30 rodadas sem achado.

**Fica de fora (com o porquê):** a requisição **já aprovada** cujo material foi inativado depois fica com o item pendente
(C230 — a família da C228, decisão do P.O.; a A61 lista); a tela não avisa antes do clique e o lembrete continua (D (114));
família inativa junto (C231). *(Resolvida na Etapa 124 — ver a seção "Etapa 124", no fim.)*

**Status:** continua 🟢 — fecha a C229.


## Etapa 120 — a exclusão não devolve de novo as séries que já voltaram (2026-10-16)

Plano: `docs/superpowers/plans/2026-10-16-almoxarifado-etapa120-o-lancamento-que-valeu-e-a-serie-que-voltou.md` (a etapa é do
motor — spec 03; esta parte foi achada na revisão do plano).

- [x] **A exclusão recusa quando as séries da entrega já voltaram por uma Entrada (C251, B780)** — `051094a3`. Antes: sem série
  vinculada à saída, `excluirSemTrava` tratava como dado legado e creditava a quantidade sem série — 200, físico 4 com 2 séries
  presentes, com a série **ligada** (anterior à etapa) e desligada. Agora lê `series_entrada_anterior_almoxarifado.saida_anterior_id`
  (B779) e recusa, antes da primeira ENTRADA: *"⟨material⟩: as séries desta entrega já voltaram ao estoque por uma Entrada —
  excluir a requisição devolveria o saldo de novo. Encerre a requisição em vez de excluir."* A devolução desfeita (as séries de
  volta a *Entregue* nessa saída) não conta (RN-16, RN-16b).
- [x] **A exclusão segura a trava por material dos itens (B781; Fase 5, revisor 2)** — `969914b0`: `excluirRequisicao` =
  `serializarNaRequisicao` → `comTravaDaRequisicao` → `excluirSemTrava` (a ordem da separação e da entrega). Validando fora da
  trava, a Entrada das séries e o desligar no meio faziam creditar sem série (8/200); só o desligar (desde a 116), 7/100. O (d4)
  de `requisicaoGestosConcorrentes` (Etapa 93) mudou: o `/aprovar-valor` não roda mais no meio da exclusão — espera e encontra
  a requisição cancelada (o corpo responde `status: 'CANCELADO'`).
- [ ] **Fora (declarado):** a Entrada de volta estornada com a série desligada faz a exclusão recusar (RN-14b — a C225; caminho:
  Ajuste); as séries que voltaram antes do deploy (sem a coluna) não são vistas (**A68**).

Testes: `exclusaoSerieQueVoltou.api.test.js` (7); `requisicaoGestosConcorrentes.api.test.js` (d4) ajustado. Continua 🟢.

## Etapa 124 — a recusa do material inativo diz qual família reativar (2026-10-16)

Plano: `docs/superpowers/plans/2026-10-16-almoxarifado-etapa124-a-familia-que-o-formulario-leu-e-a-reativacao-que-a-recusa-pede.md`.

- [x] **C231** — `efc4c4df`. As três leituras de itens (`carregarItensRequisicao`, `lerInativosPendentes`, a do envio) trazem
  `material_familia_inativa` (1 família raiz inativa, 2 subfamília inativa, 3 as duas; só família que existe; o legado com a
  subfamília no `familia_id` dá 0). Com algum material inativo pendente nesse caso, o trecho *"Reative o material em Materiais →
  Inativos (…)"* das quatro recusas (aprovar, aprovar-valor, envio, separação) vira *"Reative a família de ⟨cód⟩ em Configurações →
  Famílias (Administrador do almoxarifado) e depois o material em Materiais → Inativos (Administrador, Almoxarife ou
  Engenharia)"* (com *"a subfamília de"*, *"a família e a subfamília de"*; na separação, *"… do material"*). Sem família inativa, a
  literal da 114 byte a byte; `erroAprovar` continua com `materiais` = os códigos (B801).
- [x] **A trilha até o último gesto** — `efc4c4df` (rota) e `fa0fa1f9` (integração): o Almoxarife ouve 403 na família; o
  Administrador reativa a principal e a subfamília (`{nome, ativo: 1}`, o corpo da aba — `2105505e`); o *Reativar* do material
  (`{ativo: 1}`) passa; aprova.
- [x] **Fase 5** — `5b5e3998` (subfamília com `ativo` NULL; o mesmo material em dois itens com o primeiro entregue).
- [ ] **Fora:** o legado com a subfamília no campo Família (frase de antes; **A75**).

**A C231 estava errada num ponto — fica dito:** ela dizia que o Administrador reativa a família "em Configurações"; nenhuma tela
fazia isso até a Etapa 124 (a aba Famílias só mostrava as ativas). E a subfamília inativa dava o mesmo beco, que ela não citava.

**Status:** continua 🟢 — fecha a C231.

## Etapa 160 — os filtros e as buscas que não casavam (2026-10-19)

Plano: `docs/superpowers/plans/2026-10-19-almoxarifado-etapa160-filtros-da-fabrica-e-do-almoxarifado.md`. Consertos técnicos, sem regra de acesso nova e sem mexer em saldo: a medição chave por chave das telas do
Almoxarifado (nenhuma rota ignora uma chave que a tela manda; o defeito estava na comparação).

- [x] **RN-160.06 (C395)** — o seletor *"Buscar material por nome ou código..."* pela `casaBusca` (nome, código) — `d5cd52ea`, asserções `ff3e7d78`.

## Etapa 161 — a lista que mostrava o filtro anterior e a hora (2026-10-19)

Plano: `docs/superpowers/plans/2026-10-19-almoxarifado-etapa161-respostas-velhas-e-o-dia-local.md`. Consertos técnicos, sem regra de acesso nova e sem mexer em saldo; o status da feature não muda.

- [x] **RN-161.02 (C396)** — a lista de Requisições (as duas rotas — `requisicoes` e `requisicoes-material`; os ~20 chamadores com `await`): só a resposta do último pedido mexe na lista (a de um filtro anterior que chega depois, o erro dela e o fim do *carregando* dela são descartados; quem chama com `await` continua recebendo uma promessa que resolve) — `f2a10ffe`.
- [x] **RN-161.06 (C397)** — as datas da lista e do detalhe (criação, recebimento confirmado, conferência, separação) na hora de Brasília — `db960831`.

## Etapa 172 — a requisição com OS cadastrada (opcional) e a cesta com o número da OS (2026-10-22)

Plano: `docs/superpowers/plans/2026-10-22-almoxarifado-etapa172-requisicao-com-os-cadastrada-e-cesta-com-os.md` (RN-172.01 a 08 e as emendas
da Revisão da Fase 2, que prevalecem). O status da feature não muda (🟢).

**Bug que existiu (C428):** desde a RN-A (Etapa 33, `f8cdae33`, 16/09) o servidor exige `os_referencia` na criação, mas a
`RequisicaoMaterialCesta` — o fluxo de nova requisição dos módulos Comercial, Administrativo, admin e de qualquer módulo administrativo
(`usesCestaFlow`) — nunca teve campo de OS: **todo** *Enviar solicitação* voltava 400 *"Informe o número da OS: toda saída de material precisa
estar vinculada a uma OS"* num toast, sem onde preencher. Provado por execução na T0 (`c34eab10`), com o payload literal da cesta e usuário
só do Comercial; não havia 403 (a rota é cross-módulo).

### Contratos

- `POST /api/requisicoes-material` e `POST /api/almoxarifado/requisicoes` (criação e rascunho) — + `os_id` opcional: ausente/`null`/`''` = sem
  OS; inteiro positivo (número ou string de dígitos); o resto → 400 `Dados inválidos — os_id: OS inválida` (Zod, régua `osIdOpcional` da 171) /
  `OS inválida` (serviço direto). OS inexistente → 400 `OS #<id> não encontrada` (também sem a tabela `ordens_servico`). **Ordem (I6):** essas
  duas antes da `exigirOS`. Com OS: `os_referencia = numero_os` (C2, sobrescreve o digitado; vale no rascunho). OS fechada **aceita**.
- `os_referencia` continua obrigatório no envio e **livre** (RN-A intacta; `requisicaoExigeOS.api.test.js` verde sem mudança).
- `POST /api/almoxarifado/requisicoes/:id/copiar` — leva `os_id` se a OS ainda existir (fechada inclusive); excluída → só o texto; outro erro
  de banco na conferência → 500, nada gravado (Fase 5).
- `GET /api/requisicoes-material/aux/ordens-servico` — `authenticateToken` só (qualquer logado); `[{ id, numero_os, status }]`, abertas pela
  régua `STATUS_OS_FECHADA` (`LOWER(TRIM())`) **antes** do `LIMIT 300`, `ORDER BY id DESC`; sem a tabela → `[]`. **Sem `?incluir`** (removido
  na Fase 5 — ignorado). Registrada antes de `GET /:id`.
- Coluna `requisicoes_almoxarifado.os_id INTEGER` (safeAlter, sem FK). `GET /api/almoxarifado/requisicoes/:id` devolve `os_id`.

### Checklist

- [x] **T0** — prova por execução de que a cesta não enviava (`cestaEnviaRequisicao.api.test.js`) — `c34eab10`.
- [x] **RN-172.01/02/03, I6, C2** — coluna, Zod, `resolverOsDaRequisicao` antes da `exigirOS` — `f62bd21f`.
- [x] **RN-172.06, I2** — a cópia leva `os_id` só com a OS viva — `f62bd21f`; erro de banco propaga — `30f421c0`.
- [x] **RN-172.08, I4** — rota aux para quem requisita, só `id, numero_os, status` — `f62bd21f`; `?incluir` removido — `37c2732d`.
- [x] **RN-172.04/05** — casamento com a reserva da OS por `os_id` (feature 22/07) — `033f1164`.
- [x] **RN-172.07** — cesta com *Número da OS ** (obrigatório, mensagem junto do campo) e o seletor opcional *OS cadastrada* nas duas telas;
  `os_id` número ou `null` — `a2a049bd` (merge `8c5f15a1`); o teste da T0 acompanhou — `8a08523f`.
- [x] **Fase 5** — rascunho sem OS travado por teste no client — `c801e899`; regex de fonte redundantes fora — `ffbbaae4`.
- [ ] **Fora, declarado (letra D (172)):** não há edição de requisição (I1 — RN-172.06 vale só para a cópia); a saída da entrega **não** leva o
  `os_id` (I5 — *feita na Etapa 174, `4b8945a1`; a justificativa da I5 estava errada, ver feature 22*); a lista do almoxarifado (`/almoxarifado/aux/ordens-servico`) mostra OS fechada; OS excluída com requisição
  vinculada é tolerada (M2).

**Spec errada, dita:** a "próxima tarefa" da Etapa 171 pedia "select de OS na nova requisição" — **como obrigatório, contrariaria a RN-A**
(decisão do P.O. de 16/09: o número é **digitado**; `OS-QUE-NAO-EXISTE-9999`, `MANUT 22` e `OS-1714/A` são aceitos). Feito **opcional e ao
lado** do texto (B1103).

> ⚠️ **Mudou na Etapa 354 (14/12/2026, C426):** o André decidiu que a OS é escolhida da lista, como no pedido de compra. As duas telas não têm
> mais o texto livre; a RN-A continua no servidor (texto ainda aceito pela integração, ligado à OS quando casa com uma só — B1761). Ver a
> seção "Etapa 354".

## Etapa 259 — a exclusão devolve às prateleiras de onde a entrega tirou (D (257) 2) (2026-11-20)

Plano: `docs/superpowers/plans/2026-11-20-almoxarifado-etapa259-exclusao-devolve-prateleira.md`. Status não muda (🟢).

**Esta spec e o manual diziam (Etapa 58) que a exclusão devolve "por saída, ao endereço de onde saiu, se ainda aceita; senão a padrão". Para a
saída sem origem no livro (a parte automática da entrega, que baixa de várias prateleiras) isso não era verdade: tudo ia para a padrão
(padrão *A* 3, *B* 5, entrega de 6, excluir → *A* 6, *B* 2).** Desde a 259, com o registro de linhas baixadas da Etapa 257:

- [x] **RN-259.01** — uma ENTRADA por linha registrada (endereço da linha, lote da saída), na ordem do claim, até o líquido; a linha da padrão
  vai sem destino no livro, como antes; fatias com o mesmo endereço final viram uma — `e1f4dc82`.
- [x] **RN-259.02** — linha que não existe mais, de outro material/lote, sem endereço ou cujo endereço não aceita mais (inativo, bloqueado,
  tipo): a parte vai para o destino de hoje (B1607) — `e1f4dc82`. A conferência de lote e a de linha nula **não** têm cenário que as derrube
  (inalcançáveis: a linha nunca muda de lote; a conferência de material já cobre a linha nula) — ficam como defesa.
- [x] **RN-259.03** — devolução viva: o líquido na ordem do claim (B1608) — `e1f4dc82`.
- [x] **RN-259.04** — série: cada linha recebe primeiro as séries de endereço gravado igual (Fase 2, achado 2), também a linha que não aceita mais (a parte dela vai para o destino de hoje com as suas séries — Fase 5,
  achado 2); depois a repartição — `e1f4dc82`, `8b5de9df`, `d2d7943b`.
- [x] **RN-259.05** — saída sem registro e o ramo legado: como antes — `e1f4dc82`.
- [x] **RN-259.06** — recusas e mensagens iguais, menos a da padrão bloqueada quando nada vai para ela (Fase 2, achado 4) — `e1f4dc82`, `8b5de9df`.
- [x] **RN-259.07 / B1609** — a nova tentativa depois de uma falha no meio pula o que as ENTRADAs vivas da exclusão já creditaram, por material
  (sem série; com série a validação das séries já recusa) — `8b5de9df`.
- [x] ~~**C553** (Fase 5, achado 1; anterior com duas entregas): depois de uma falha inesperada no meio, a Devolução ainda aceita o que a
  exclusão já devolveu (a régua de `devolucaoViva.js` não conhece a ENTRADA parcial) — declarado; o caminho é excluir de novo logo.~~
  **Resolvido na Etapa 271** (`ae64f9a5`, `6c1c9021`; B1646): `exclusaoInterrompidaSql` nas quatro contas da devolução (spec 12, Etapa 271).
  A exclusão **não** usa a conta nova — ela já pula o que entrou (B1609); fica o residual da **D (271)** 1.
- [x] ~~**C552** (anterior): estornar pelo livro a entrada de uma devolução depois da exclusão tira as peças duas vezes — declarado.~~ **Resolvido na Etapa 262** (`7d5367ce`, B1618): o estorno é recusado (spec 12, Etapa 262).
- [ ] Entrega anterior à 257 (sem registro): como antes — declarado (D (259)).

Teste: `exclusaoDevolvePrateleira.api.test.js`. Quatro testes afirmavam a padrão como destino da parte automática (D (51)) e viraram:
`entregaAutomaticaPeloLoteIntegracao`, `entregaGuardaSemLote` (RN-207.06 controle), `origemSeparacaoEmDuasVezesIntegracao` (cenário 1,
controle) e `entregaAutomaticaPeloLote` (RN-197.10, só no protótipo da Fase 2 — com a padrão sem destino passou como estava).

## Etapa 260 — o projeto na requisição (2026-11-23)

Plano: `docs/superpowers/plans/2026-11-23-almoxarifado-etapa260-fornecedores-na-busca-projeto-e-fila-agrupada.md` (RN-260.03 a .06, B1611, B1613).

**O que estava errado nesta spec:** a lista de campos acima dizia `projeto_id` como campo existente, e era — mas só no banco: **nenhuma tela o
gravava** e o servidor o aceitava sem conferir nem se existia (medido na Fase 0 da 255 e da 260).

- [x] **RN-260.03** — `GET /api/almoxarifado/aux/projetos` (com cliente) e `GET /api/requisicoes-material/aux/projetos` (só id, nome,
  situação — B1613) — `5ca40351`.
- [x] **RN-260.04** — as duas aux de OS devolvem `projeto_id` — só o projeto do mesmo cliente da OS (Fase 5) — `5ca40351`, `682fb1ae`.
- [x] **RN-260.05** — o campo Projeto no formulário (trava quando vem da OS; o escolhido à mão volta ao destravar) — `af583d26`, `682fb1ae`.
- [x] **RN-260.06** — a criação confere: inexistente, não é o da OS, ou de outro cliente que o da OS → 400; inativo passa; a cópia leva o
  projeto só se ainda passa — `5ca40351`, `682fb1ae`.
- [ ] A cesta **Solicitação de material** com o projeto — **fora** (D (260): o pedido era o formulário).
- [x] O projeto no detalhe da requisição — **feito na Etapa 294** (`aa92e277`, `00ecd1c7`; seção abaixo). A edição depois de criada continua **fora** (D (260)).


Testes: `requisicaoProjeto.api.test.js` (19; 16 sabotagens), `RequisicaoFormProjeto.test.js` (7; 15 sabotagens). `recebimentoComOs [M1]` passou
a semear por UPDATE a combinação que a rota agora recusa.

## Etapa 294 — o projeto no detalhe da requisição (D (260) 2) (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa294-saiu-de-no-extrato-e-projeto-na-requisicao.md` (RN-294.05 a .07, B1698). Continua 🟢.

- [x] **RN-294.05** — `GET /api/almoxarifado/requisicoes/:id` e `GET /api/requisicoes-material/:id` devolvem `projeto_nome` e `projeto_da_os`
  (aditivos): o projeto gravado; sem ele, o da OS cadastrada **só do mesmo cliente** (`projetosAux.projetoDaOsSql`, a régua da 260 — Fase 2,
  achado 1: a régua da Fila não confere o cliente); projeto que não existe mais → `null`; `projeto_id` continua o gravado; o helper
  (`requisitionService.projetoDoDetalhe`) nunca derruba o detalhe — `aa92e277`; Fase 5: a rejeição do helper não pendura as rotas (viram "sem
  projeto"), com teste de erro do banco e do helper rejeitando — `835ca5b6`.
- [x] **RN-294.06** — o detalhe mostra **Projeto** (*"Ponte"*, *"Galpão (da OS)"*, *"—"*) ao lado de *OS / Referência* — `00ecd1c7`.
- [x] **RN-294.07** — sem gate novo: o detalhe dos módulos continua só do dono ou do admin (403 a outro) — `aa92e277`.
- [x] A **Fila de separação** continua com a régua dela (projeto da OS sem conferir o cliente) — **fora** (D (294) 2). **Feito na Etapa 295** (`d02c1273`; seção abaixo).
- [ ] A edição do projeto depois de criada e a cesta **Solicitação de material** — **fora** (D (260)).

Testes: `projetoNoDetalheDaRequisicao.api.test.js` (7; 5 sabotagens + 2 da Fase 5), `RequisicoesDetalheProjeto.test.js` (Jest, 3; 2 sabotagens).

## Etapa 295 — o projeto da Fila de separação pela régua do mesmo cliente (D (294) 2) (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa295-projeto-da-fila-e-painel-inicial.md` (RN-295.01, .02, .07; B1699). Continua 🟢.

- [x] **RN-295.01** — `lerProjetosDaFila` (Etapa 255) lê o projeto da OS por `projetosAux.projetoDaOsSql` (a régua da 260): só quando o projeto existe
  e é do mesmo cliente da OS (sem cliente dos dois lados conta como igual). OS que aponta projeto apagado → sem projeto (antes: o id sem nome). O
  projeto gravado na requisição continua vencendo sem conferir cliente. Pela rota e pelo serviço — `d02c1273`.
- [x] **RN-295.02** — paridade com o detalhe (`GET /requisicoes/:id`, Etapa 294): o mesmo projeto, ou nenhum, nos cinco casos — `d02c1273`.
- [x] **RN-295.07** — sem gate novo; sem a coluna de cliente no projeto, a OS com cliente não casa — `d02c1273`.
- [ ] A edição do projeto depois de criada e a cesta **Solicitação de material** — **fora** (D (260)).

Testes: `filaProjetoMesmoCliente.api.test.js` (5; 4 vermelhos antes do conserto), `filaSeparacaoFiltros.api.test.js` (9, sem mudança).

## Etapa 299 — a vírgula nas telas de trabalho (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa299-virgula-nas-requisicoes-e-recebimentos.md` (B1703). Só tela; o status não muda.

- [x] **RN-299.01** — o detalhe: *"Saldo: 10,5 KG"*, Solicitado/Separado/Entregue/Pendente, *"separou 0,3 de 2,5"* (a soma de duas entradas), as substituições, o devolvido à prateleira e *"Na caixa: 0,3 PC"* — `cf0c6149`.
- [x] **RN-299.02** — as janelas de separação e de entrega (a linha do item, *"Em lote bloqueado/reprovado/vencido: 1,5 KG"*, *"Será entregue / Permanecerá pendente"* com a conta 0,3 − 0,1 = *"0,2"*), as opções do *"Sai de"* (*"A-01 (2,5)"*, *"(sobra 5,999999 de 6; 0,000001 para outras) — do lote podem sair 2,5 (0,5 bloqueada)"*) e o aviso/botão da *Parcialmente Atendida* — `cf0c6149`; o pendente somado arredondado uma vez para o plural ler o mesmo número (*"1 unidade pendente"*, não *"1 unidades"*) — Fase 5 `641323fb`.
- [x] **RN-299.03** — a **Nova requisição**: *"· Saldo: 2,5 KG"* no item e na busca — `cf0c6149` (o teste da busca em `641323fb`).
- [x] **RN-299.08** — o valor e o máximo dos campos e o que vai ao servidor não mudam; as frases que já passavam pela função de três casas (Fila, dicas da entrega) ficam — `cf0c6149`.
- [ ] Unificar as frases de três casas com as de seis — **fora** (D (299) 2): mudaria o arredondamento de dezenas de frases sem diferença visível.

Testes: `RequisicoesVirgula.test.js` (Jest, 7); `RequisicoesDevolverPrateleira.test.js` e `RequisicoesSaiDeSobra.test.js` passam a ler a vírgula. Sem teste próprio (conferidos pela leitura): *"Dá para separar agora"*, a frase das peças presas no lote e a da entrega direta que não cobre.

## Etapa 301 — a vírgula na recusa da entrega (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa301-virgula-na-entrega-inspecao-devolucao-e-recebimento.md` (B1705). Só texto; nenhum campo do JSON muda.

- [x] **RN-301.01** — a recusa da entrega, antes de mexer em qualquer peça e na releitura do laço: *"⟨material⟩: não é possível entregar 0,3 PC. Máximo: 0,2 (pendente: 0,2, disponível: 0,2)"*; o final do disponível negativo (*"(1,5 PC bloqueados)"*) e o da inspeção (*"— 0,5 un em inspeção (lote L1 0,3, sem lote 0,2) …"*) — `82107453` (testes puros em `9e3aa3f7`).
- [x] **RN-301.02** — as duas frases do lote que não pode sair (*"… entregar 2,5 un — faltam 0,5 un em lote que pode sair …"*) — `82107453`.
- [ ] A frase *"em ⟨prateleira⟩ há ⟨x⟩ para esta entrega, mas … sobra ⟨y⟩"* (entrega e separação por endereço) — **fora** (D (301) 1): outra família, com outros testes; a revisão do plano a achou.

Testes: `virgulaNaEntregaEInspecao.api.test.js` (as partes, puras), `quantidadeArredondadaRequisicao` (pela rota), `entregaDisponivelNegativo` (a releitura do laço, pelo gancho), `entregavelDeIrmaos` (o helper passa a vírgula).

## Etapa 302 — a vírgula nas frases por endereço e por lote (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa302-virgula-no-resto-das-mensagens.md` (B1706). Só texto; nenhum campo do JSON muda.

- [x] **RN-302.01** — *"em ⟨prateleira⟩ há 4,5 (já contando 0,5 desta entrega) para esta entrega, mas 2,5 já está separado dali para outra requisição (⟨n⟩); sobra 2, que não cobre a quantidade (2,25)"* (entrega e separação, com a guarda dos irmãos), a da própria requisição, *"no lote L1 há 4,5 UN, mas só 1,5 pode sair …"*, a do só lote sem prateleira livre, o material crítico (*"— 0,3 excede o separado ainda não entregue (0,2)"*), a devolução à prateleira (*"Na caixa: 0,25 (separado: 1,25, entregue: 1)"*) e o *"(informado: 1,5)"* da série na separação e na requisição — `858b12a0`.
- O item da Etapa 301 que ficou de fora (a frase *"em ⟨prateleira⟩ há ⟨x⟩ …"*, D (301) 1) **foi resolvido aqui**.

Testes: `virgulaNoRestoDasMensagens.api.test.js` (as frases, puras); `entregaSaiDeGuardaDoIrmao`, `entregaSaiDeRespeitaSeparado`, `separacaoSeparadoDeOutras`, `loteEscolhidoPecaPresa`, `quantidadeArredondadaRequisicao`, `requisicaoSerieInteira`, `separacaoFormaDaEntrada(Integracao)`, `separacaoVaziaSaidaIntegracao`, `requisicaoMaterialInativoFase5` passam a ler a vírgula.

## Etapa 354 — a OS da requisição escolhida da lista (2026-12-14)

Plano: `docs/superpowers/plans/2026-12-14-almoxarifado-etapa354-os-da-lista-na-requisicao.md`. Commit `4171803a`. Fonte: C426 (resposta do André, 14/12).

- [x] **RN-354.01** — sem `os_id` e com texto que casa (a régua `chaveDaOs` da 171: maiúscula, espaços, prefixo *OS*) com **exatamente uma** OS cadastrada: a requisição grava o `os_id` dela e o `numero_os` como texto — nas duas rotas, no rascunho e na cópia (B1761). `4171803a`
- [x] **RN-354.02** — nenhuma ou mais de uma: o texto como veio, `os_id` NULL; sem texto, a RN-A de hoje no envio. `4171803a`
- [x] **RN-354.03** — sem a tabela `ordens_servico`: como a 02; OS fechada casa (RN-172.02). `4171803a`
- [x] **RN-354.04** — Nova Requisição e Solicitar Material: só o select *OS \** ("Escolha a OS"), sem campo de texto (B1762). `4171803a`
- [x] **RN-354.05** — enviar sem OS: *"Escolha a OS da lista: toda saída de material precisa estar vinculada a uma OS"*; o rascunho continua sem OS. `4171803a`
- [x] **RN-354.06** — a lista que não carregou: *"Não foi possível carregar as OS cadastradas — recarregue a página para escolher a OS."* (B1763). `4171803a`
- [x] **RN-354.07** — o detalhe da requisição antiga mostra *"⟨texto⟩ (digitada)"*; com `os_id`, só o número (B1764). `4171803a`
- [x] **RN-354.08** — integração: pedido com OS → nota → requisição só com o texto da OS → OS renumerada → aprovar converte da reserva da OS. `4171803a`

**Fora (D (354)):** o servidor não recusa o texto que não casa (134 suítes e a integração criam requisição só com texto); a OS não se edita depois de enviada (não há edição de requisição); o texto ambíguo (duas OS com a mesma chave) fica sem vínculo.

Testes: `requisicaoOsDaListaLigaTexto.api.test.js` (14, a consequência da B1761 inclusive), `Etapa354OsDaLista.test.js` (10); atualizados `requisicaoOsIdCasaReservaDaOs` (o texto que casa agora liga — era `os_id` NULL), `requisicaoComOsCadastrada` (a tabela ausente simulada também na busca pelo texto), `Etapa172RequisicaoOS`, `RequisicaoForm`, `RequisicaoMaterialCesta`, `RequisicaoFormProjeto`, `RequisicoesDetalheProjeto`.
