# 03 — Reabrir a hora extra aprovada ou rejeitada

> **Status:** 🟢 entregue, testado e clicado na tela em 30/12/2026 (Etapa 388, `239c0849` servidor e `ca746adf` tela, **B1839** respondida com a
> opção (b); os 9 passos do roteiro da seção da Etapa 388 de `docs/almoxarifado-guia-etapas-e-testes.md` passaram no navegador — tabela no plano da 388).
> Dizia *"🟡 falta só o clique na tela"* até o clique. Esta linha do mapa dizia *"🔴 não existe (B1839)"* até a 388.

Hora extra aprovada ou rejeitada não mudava mais (RN-FB.04): a aprovada por engano ficava aprovada, e o único caminho era lançar outra. O André
respondeu a **B1839** em 30/12/2026: o administrador reabre, com motivo no histórico.

## Regras

- **RN-388.01** Só o administrador do sistema ou do Operacional reabre (`administraColaboradores`, a régua do aprovar desde a Etapa 379). Os demais
  (quem só tem o módulo, o administrador de outro módulo) recebem 403 *"Só o administrador do sistema ou do Operacional pode reabrir hora extra."*, nada
  gravado. Sem o módulo Operacional, o portão do módulo recusa antes (403 com `modulo`).
- **RN-388.02** Motivo obrigatório, de 5 a 500 caracteres, sem os espaços das pontas. Vazio, só espaços ou menos de 5: 400 *"Informe o motivo da
  reabertura (pelo menos 5 caracteres)."*; mais de 500: 400 *"O motivo da reabertura pode ter no máximo 500 caracteres."*; outro tipo (número): 400
  *"O motivo da reabertura tem um formato inválido."*. O mínimo de 5 é o dos cancelamentos com motivo (pedido de compra, não conformidade); a rejeição
  só pede que não seja vazio.
- **RN-388.03** Só a aprovada ou a rejeitada reabre. A pendente (também a antiga com situação vazia): 409 *"Esta hora extra está pendente e não precisa
  ser reaberta. Atualize a lista."*. O id que não existe (ou `12abc`): 404 *"Registro de horas extras não encontrado. Atualize a lista."*.
- **RN-388.04** A reaberta volta a **pendente** sem a decisão antiga: `aprovado_por`, `rejeitado_por` e `motivo_rejeicao` ficam vazios (a decisão
  antiga fica em **Logs**, no registro da aprovação ou da rejeição). Grava `reaberto_por`, `reaberto_em` e `motivo_reabertura` (a última reabertura; as
  anteriores ficam em Logs). Em Logs, ação `reabrir_hora_extra`: *"Hora extra de ⟨colaborador⟩ em ⟨dd/mm/aaaa⟩ (⟨horas⟩) reaberta (estava aprovada):
  "⟨motivo⟩"."* (ou *"estava rejeitada"*). A lista devolve `motivo_reabertura`, `reaberto_por`, `reaberto_em` e `reabridor_nome`.
- **RN-388.05** Depois de reaberta valem as regras de sempre: corrigir, aprovar e rejeitar (RN-FB.02 a 04); quem corrigiu não aprova (RN-384.03) — e
  **reabrir não apaga quem corrigiu**: a correção de antes da decisão continua valendo; ninguém aprova a própria (RN-379.05). Reabrir não é corrigir:
  quem reabriu pode aprovar depois, se não corrigiu nem é a própria. A mesma hora extra pode ser reaberta de novo (o motivo novo fica).
- **RN-388.06** O `UPDATE` confere no `WHERE` a situação (`status IN ('aprovado', 'rejeitado')`) e a versão lida (`updated_at`). A tela velha (versão
  que veio no corpo diferente da gravada): 409 *"Esta hora extra foi alterada enquanto estava aberta aqui. Atualize a lista e tente de novo."*. Duas
  reaberturas ao mesmo tempo: uma grava, a outra recebe 409 (essa frase, ou a da pendente, conforme chegou antes ou depois da leitura); um registro só
  em Logs.
- **RN-388.07** Tela (**Operacional → Horas Extras**): o botão **Reabrir** (ícone de seta circular) aparece só para quem administra, só nas aprovadas
  e rejeitadas. Abre a janela *Reabrir hora extra* com o colaborador, o dia e as horas, a frase *"Ela volta a pendente e precisa ser aprovada ou
  rejeitada de novo."* e o campo **Motivo da reabertura** (obrigatório, até 500). Sem `window.confirm`. Motivo com menos de 5 caracteres não sai da
  tela (a mesma frase do servidor); a recusa do servidor aparece dentro da janela, e o 409 recarrega a lista por trás. Feita: *"Hora extra reaberta.
  Ela voltou a pendente."*. Na pendente reaberta, embaixo da situação: *"Reaberta: ⟨motivo⟩ (⟨quem reabriu⟩)"*; a busca acha pelo motivo.

## Contrato

`PUT /api/operacional/horas-extras/:id/reabrir` — módulo Operacional + administrador. Corpo `{ motivo, updated_at? }`. 200
`{ message: 'Hora extra reaberta. Ela voltou a pendente.' }`. Recusas: 403, 400, 409 e 404 com as frases acima.

Rota em `server/routes/operacionalPessoas.js`; regra em `server/services/operacional/horasExtras.js` (`reabrir`). Colunas novas
`horas_extras.reaberto_por`, `reaberto_em`, `motivo_reabertura` (ALTER no callback do CREATE em `server/index.js`, nascem vazias). Tela:
`client/src/components/operacional/HorasExtras.js` e a janela `RejeitarHoraExtraModal.js` (que virou a janela de motivo das duas ações,
`ReabrirHoraExtraModal`).

## Checklist

- [x] Rota, regra, colunas, registro em Logs, concorrência — `239c0849`
- [x] Botão, janela com motivo, "Reaberta: …" na lista — `ca746adf`
- [x] Testes: `reabrirHoraExtra.api.test.js` 7/0 (novo), `fabricaPeloServidorReal.api.test.js` 7/0 (um novo, pelo `index.js` de verdade),
  `fabricaHoraExtraPresencaAtividade.api.test.js` 25/0; tela `Etapa374Fabrica.test.js` 37/37 (dois novos, dois ajustados) — `239c0849`, `ca746adf`
- [x] Controle positivo de cada RN (sabotagem → vermelho no cenário dela → restaurado com `md5sum`) — registrado no plano da 388
- [x] Clique na tela — `0822dd62` (30/12/2026): os 9 passos do roteiro passaram no navegador (tabela no plano da 388). *Este item dizia "não feito"; **estava errado** desde `0822dd62`, que pôs o status em 🟢 mas não marcou esta linha — corrigido na Etapa 393.*

## Fora do escopo

- Reabrir em lote, ou por quem não administra.
- Guardar todas as reaberturas em colunas: a linha guarda a última; as outras estão em Logs.
- Avisar o colaborador (e-mail ou aviso) de que a hora extra dele foi reaberta.
