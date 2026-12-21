# 02 — OS da ordem de produção, histórico do item, planilha dos relatórios, datas e situações

> **Status:** 🟡 entregue em 21/12/2026 (Etapa 374, `63196a94`, `1ad199bb` e `7aacdca1`). Falta o clique na tela.

## Regras

- **RN-FB.11** O apontamento recusa quantidade negativa e item que não está mais na OS.
- **RN-FB.12** A janela *Apontar produção* mostra o **histórico do item**, do mais novo para o mais antigo: quando, etapa, situação, percentual,
  quantidade, responsável e quem registrou. O registro de antes desta etapa não tem quem registrou.
- **RN-FB.13** A OS da ordem de produção se escolhe pelo número, entre as abertas (as 300 mais novas); a que já está na ordem continua na lista mesmo encerrada ou excluída. Dá
  para deixar sem OS. O servidor recusa OS que não existe.
- **RN-FB.14** Datas em `dd/mm/aaaa` e situação, prioridade e tipo por extenso, por um util só: `client/src/utils/rotulosFabrica.js`. O dia gravado sem
  hora é mostrado como está, sem passar pelo fuso.
- **RN-FB.15** Cada visão dos Relatórios (Produção, Eficiência, Paradas) vira planilha com o que está na tela; número vai como número, e o período
  fica no nome do arquivo.

## Contrato

- `GET /api/operacional/producao/item/:itemId/historico`: linhas de `status_fabricacao` com `colaborador_nome` e `usuario_nome` (coluna nova `usuario_id`).
- `GET /api/requisicoes-material/aux/ordens-servico` (já existia, basta estar logado): `id`, `numero_os`, `status` das abertas; sem cliente nem valor.
- `POST`/`PUT /api/producao/ops`: `os_id` inexistente → 400; no `PUT`, `null` tira a OS e o campo ausente mantém.

## Checklist

- [x] OS conferida e removível no servidor — `63196a94`
- [x] Quem registrou o apontamento — `1ad199bb`
- [x] Lista de OS, histórico no quadro, planilhas, datas e situações — `7aacdca1`
