# 02 — OS da ordem de produção, histórico do item, planilha dos relatórios, datas e situações

> **Status:** 🟢 entregue em 21/12/2026 (Etapa 374, `63196a94`, `1ad199bb` e `7aacdca1`); clique na tela feito na **Etapa 387** (29/12/2026): OS
> vinculada e *— Sem OS —*, histórico do item com o nome, as três planilhas com números, e a recusa de finalizar o apontamento de outro (RN-384.06)
> passaram. Nenhuma decisão pendente.
>
> **+ Etapa 392 (01/01/2027, `3dc783e9`): tirar a máquina da ordem de produção (RN-392.01; B1939).** Escolher *— Selecionar —* em **Máquina** e
> salvar tira a máquina; máquina que não existe ou desativada é recusada. **Clicado na tela na Etapa 396** (criar com *CAL-01*, *— Selecionar —* tira, *USI-01* volta, editar só a descrição mantém) — o status continua 🟢 no resto.

## Regras

- **RN-FB.11** O apontamento recusa quantidade negativa e item que não está mais na OS.
- **RN-384.06** Finalizar o apontamento ou a parada de outra pessoa: só o perfil Supervisor ou Administrador da Produção (`finalizaDeOutro` em
  `services/producao/producaoService.js`); quem iniciou finaliza o seu; o registro sem `usuario_id` segue livre. A conferência vai no `WHERE` do
  `UPDATE`, com `data_fim IS NULL` (dois finalizar juntos: um vale; antes a OP somava os dois). Recusas: 403 *"Só quem iniciou o apontamento, o
  supervisor ou o administrador da Produção pode finalizá-lo."* / *"Só quem iniciou a parada, o supervisor ou o administrador da Produção pode
  finalizá-la."*; 400 *"Apontamento já finalizado"* / *"Parada já finalizada"* (**B1921**).
- **RN-FB.12** A janela *Apontar produção* mostra o **histórico do item**, do mais novo para o mais antigo: quando, etapa, situação, percentual,
  quantidade, responsável e quem registrou. O registro de antes desta etapa não tem quem registrou.
- **RN-FB.13** A OS da ordem de produção se escolhe pelo número, entre as abertas (as 300 mais novas); a que já está na ordem continua na lista mesmo encerrada ou excluída. Dá
  para deixar sem OS. O servidor recusa OS que não existe.
- **RN-392.01** A máquina da ordem de produção segue a regra da OS: no `PUT`, ausente mantém, `null` ou vazio tira, e outro id só se for de uma
  máquina ativa — senão 400 *"Máquina não encontrada. Escolha uma da lista."*; a máquina já gravada continua aceita mesmo desativada depois. O `POST`
  recusa igual. *Até a Etapa 392 escolher vazio mantinha a antiga (`data.maquina_id ?? cur.maquina_id`) e o `POST` gravava qualquer número — a D (374) 4.*
- **RN-FB.14** Datas em `dd/mm/aaaa` e situação, prioridade e tipo por extenso, por um util só: `client/src/utils/rotulosFabrica.js`. O dia gravado sem
  hora é mostrado como está, sem passar pelo fuso.
- **RN-FB.15** Cada visão dos Relatórios (Produção, Eficiência, Paradas) vira planilha com o que está na tela; número vai como número, e o período
  fica no nome do arquivo.

## Contrato

- `GET /api/operacional/producao/item/:itemId/historico`: linhas de `status_fabricacao` com `colaborador_nome` e `usuario_nome` (coluna nova `usuario_id`).
- `GET /api/requisicoes-material/aux/ordens-servico` (já existia, basta estar logado): `id`, `numero_os`, `status` das abertas; sem cliente nem valor.
- `POST`/`PUT /api/producao/ops`: `os_id` inexistente → 400; no `PUT`, `null` tira a OS e o campo ausente mantém.
- `POST`/`PUT /api/producao/ops`: `maquina_id` inexistente, texto ou de máquina desativada → 400 *"Máquina não encontrada. Escolha uma da lista."*;
  no `PUT`, `null` ou `''` tira e ausente mantém (Etapa 392).

## Checklist

- [x] OS conferida e removível no servidor — `63196a94`
- [x] Quem registrou o apontamento — `1ad199bb`
- [x] Finalizar o de outra pessoa só pela supervisão; um finalizar só por registro — `42d4bd94` (Etapa 384, B1921)
- [x] Lista de OS, histórico no quadro, planilhas, datas e situações — `7aacdca1`
- [x] Tirar a máquina da ordem; máquina que não existe recusada (RN-392.01) — `3dc783e9` (teste `maquinaDaOp.api.test.js`, 4). A tela não mudou: já mandava `null`.
- [ ] Cliente e projeto da ordem com `null` continuam mantendo o valor: nenhuma tela os manda hoje (D (392) 2).
