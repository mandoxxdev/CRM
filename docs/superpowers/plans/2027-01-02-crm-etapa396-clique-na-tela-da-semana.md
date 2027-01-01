# Etapa 396 — Clique na tela da semana (Etapas 389 a 395)

> **Situação:** FEITA em 01/01/2027 (item 15 de `docs/estimativas/2027-01/estimativa_2027-01-01_resto-da-semana.md`). Só conferência: nenhum
> código mudou. Os roteiros das Etapas 392 e 393 foram clicados quase inteiros; da separação, um cenário de cada uma das Etapas 389, 394 e 395.
> Resultado: **nenhum defeito de código**. Três roteiros do guia estavam errados no preparo ou no gesto (Divergências 1 a 3) e foram corrigidos
> no guia. As Etapas 390 e 391 e o resto da 394 e da 395 não foram clicados (ver "O que não foi clicado").

## Como foi feito

- `npm run dev` na raiz, subido às 06:45 de 01/01/2027 (o banco inicializou no boot; nenhuma suíte rodou com ele no ar). Parado no fim.
- Login pela API com o usuário de prints (`.env.local`); a sessão foi posta no `localStorage` de uma aba nova por um arquivo temporário em
  `client/public/`, apagado logo depois. Nenhuma senha digitada na tela.
- Para os perfis: **DIEGO RAMOS** (operador) e **FERNANDA LIMA** (compradora) ganharam acesso ao módulo Almoxarifado no banco local (aba de
  permissões, `POST /api/permissoes`); FERNANDA ficou com o perfil **Compras** do almoxarifado; DIEGO sem perfil (chão de fábrica).
- Dados de preparo pela API (prateleiras, materiais de teste `T396-*`, entradas, requisições pedidas por DIEGO RAMOS e aprovadas pelo usuário de
  prints, separações). Dois estados **não se montam pela tela** e foram postos direto no banco local, só nos materiais de teste: o saldo antigo sem
  lote num material com controle por lote (`T396-389`, `T396-394`, `T396-395`) e o *permite saldo negativo* do material (`T396-395`) — ver
  Divergências 1 e 3.
- Fila de avisos do almoxarifado conferida no fim: nenhuma linha nova depois do boot. As do boot (*Estoque sem consumo*) ficaram *PENDENTE* com
  *"SMTP não configurado"* — nada saiu.

## Cenários

| Roteiro | Passo | Feito | O que apareceu | Resultado |
|---|---|---|---|---|
| 392 | 1 Nova OP com *CAL-01* | sim | *"OP criada"*; a OP-2027-0001 na lista com *CAL-01* | passou |
| 392 | 2 Editar → *— Selecionar —*; depois *USI-01*; depois só a descrição | sim | *"OP atualizada"*; Máquina *—*; depois *USI-01*; editar só a descrição mantém *USI-01* | passou |
| 392 | 3 Remessa com prazo de ontem, enviada | sim | a tela aceitou 31/12/2026; *"Remessa enviada — o saldo saiu do disponível"*; selo *Vencida* ao lado de *Enviada* | passou |
| 392 | 4 Remessas a terceiros atrasadas | sim | REM-MYCTBX59IMZB9B16, JOÃO BATISTA SERRALHERIA, PAR-M16, *No terceiro* 2, *Saída* 01/01/27, *Prazo* 31/12/26, *Dias de atraso* 1; planilha com as mesmas colunas e a linha; retorno total → *"Retorno registrado"*, remessa *Encerrada*, nova consulta *"Nenhum registro encontrado"* | passou |
| 392 | 5 Requisições atrasadas | sim (com as já atrasadas do banco) | o cartão *Requisição atrasada* 6 e o relatório com as mesmas 6 (dias 73 a 65); planilha com 6 linhas | passou |
| 392 | 6 Empréstimo vencido | sim | FER-0101 emprestada a RICARDO ALVES MOREIRA com devolução 31/12/2026 (assinatura e matrícula na tela); **Alertas**: *Empréstimo de ferramenta vencido* 1; Detalhes com *Ferramenta, Patrimônio, Com quem, Retirada em, Devolução prevista* e *"Vencido há 1 dia"*; **Devolver** → *"Ferramenta devolvida"*; o cartão vai a 0 | passou |
| 392 | 7 Perfil sem `gerenciar_ferramentas` | sim (perfil Compras) | **Alertas** abre sem o cartão do empréstimo | passou |
| 393 | 1-2 Prateleiras *A-2*, *A-10*; material sem padrão; entradas 2, 1 e 3 sem destino | pela API | — | preparo |
| 393 | 3 Consultar | sim | T396-PINO: *A-2* 2, *A-10* 1 (nessa ordem), *Sem prateleira* 3; físico 6 nas três | passou |
| 393 | 4 Transferência de 1 de *A-2* para *A-10* pela tela | sim | *"Movimentação registrada"*; *A-2* 1, *A-10* 2, *Sem prateleira* 3 | passou |
| 393 | 5 *Sai de* da separação | não | — | — |
| 393 | 6 Material antigo | sim | ESC-001: *C-02* 1 e *Diferença do físico* 3, físico 4 | passou |
| 393 | 7 Exportar XLSX | sim | *Código, Material, Cliente, Prateleira, Lote, Quantidade, Físico total do material*; as mesmas linhas | passou |
| 393 | 8 Usuário sem perfil | sim (DIEGO RAMOS) | o relatório aparece e abre, com as mesmas linhas | passou |
| 389 | 1 Ligar o controle por lote (Compras → Materiais) com saldo sem lote | não dá | *"Ligar o controle por lote no material T396-389 exige a permissão "ajustar_estoque" (seu perfil: COMPRAS): há 5 sem lote atribuído. …"* — montado no banco | roteiro errado (Divergência 1) |
| 389 | 2-3 Dois itens (4 e 1), item 1 de *A-01* 3 e *X-01* 1, item 2 sem escolher; *P-389* bloqueada; entregar 1 e 1 | sim | a janela **Entregar escolhendo de onde sai…** só oferece o item 1 (o item 2, sem prateleira, fica com 0 — a regra (b) da 389); a entrega dos dois pela página (`PUT …/entregar`) → 400 *"BUCHA DE BRONZE TESTE ETAPA 389: Localização P-389 está bloqueada"*, nenhuma saída nova | passou — roteiro errado (Divergência 2) |
| 389 | 4 Desbloquear pela tela e entregar | sim | **Configurações → Localizações → Editar**, desmarcar *Localização bloqueada* → *"Localização atualizada"*; a janela passa a oferecer os dois itens; 1 e 1 → *"Entrega parcial registrada"* | passou |
| 389 | número do item sem prateleira | sim | bloqueada: o item 2 não aparece para entregar (*Pendente 1* no detalhe); desbloqueada: 1 | passou |
| 394 | 1-2 Fio em kg com lote: *L1* 1 em *X-394*, 0,5 em *A-01*, 0,5 sem lote em *B-01*; requisições de 0,5 e de 1; *X-394* bloqueada | pela API e pelo banco | — | preparo |
| 394 | 3 0,5 para entregar; 0,75 recusa; 0,5 sai | sim | a janela: *"Será entregue: 0,5 KG"* e o *Sai de* pede para escolher (*"a prateleira da separação está bloqueada"*); automático com 0,75 → *"FIO DE SOLDA MIG TESTE FRACAO 394: não é possível entregar 0,75 KG — faltam 0,25 KG em lote que pode sair. …"*, nada sai; com 0,5 → *"Entrega parcial registrada"*, sai 0,5 de *B-01* | passou (a Fila não foi aberta) |
| 394 | 4-5 A janela do irmão | não | — | — |
| 395 | 1 *Permite saldo negativo* ligado (Compras → Materiais) | não dá | o cadastro não tem esse campo (o `PUT` do Compras o ignora); na tela só existe a chave geral *Permitir Saída com Saldo Negativo* em **Configurações** — ligado no banco só no material de teste | roteiro errado (Divergência 3) |
| 395 | 2-3 Requisição de 3 separada de *A-01 — L1* 1 e *P-395* 1; *P-395* bloqueada; entregar 2 | sim | **Confirmar** → *"ARRUELA TESTE SALDO NEGATIVO 395: Localização P-395 está bloqueada"*; nada saiu (*A-01 — L1* 2, *P-395* 2); desbloqueada → sai 1 de *A-01 — L1* e 1 de *P-395* | passou |
| 395 | 4-5 O que sai junto | não | — | — |

## Divergências (roteiros do guia errados; nenhuma é defeito de código)

1. **Saldo sem lote em material com lote não se monta pela tela.** Os passos 1 das Etapas 389, 390 e 391 mandam dar entrada sem lote e depois
   *"Ligue o Controle por lote (Compras → Materiais)"*. O Compras recusa (o cadastro roda como perfil Compras, Etapa 192, e ligar o lote com saldo sem
   lote exige `ajustar_estoque`), e o Almoxarifado não edita cadastro desde a Etapa 193. É o saldo **antigo** de antes do controle: só existe no banco
   de quem já o tinha. Corrigido no guia (nota nas três seções).
2. **Passo 3 da 389: a janela não oferece o item 2.** Com a padrão bloqueada, o item sem prateleira fica com 0 para entregar (é a regra (b) da própria
   389), então a janela não deixa pedir 1 e 1. A recusa antes de baixar só se vê pela página ou por integração — conferida assim (400, nada saiu).
   Corrigido no guia.
3. **Passo 1 da 395: não há *Permite saldo negativo* no cadastro do material.** A coluna existe no banco e o motor a lê, mas nenhuma tela a grava; na
   tela há só a chave geral em **Configurações**. Corrigido no guia (use a chave geral num banco de teste).

## Observações (sem falha)

1. O roteiro da 395 diz que *"a janela avisa"*: ela mostra só a dica de sempre (*"1 UN sai de A-01 — lote L1 …; 1 UN de P-395, se ainda
   estiverem lá…"*); a recusa vem no **Confirmar**.
2. **Confirmar Entrega e Baixar Estoque** entrega direto, sem janela (foi clicado sem querer numa das requisições da 389: entregou o item 1 inteiro,
   de *A-01* e *X-01*, e deixou o item 2, que tinha 0 para entregar — coerente com a regra).
3. Depois dessa entrega, o detalhe mostrou *Saldo: 0 UN* no item 1 e *Saldo: 1 UN* no item 2, do mesmo material. Não investigado.
4. A lista de prateleiras da **Nova Movimentação** ordena *A-10* antes de *A-2* (texto); o relatório ordena como número.
5. Os downloads do Chrome caíram em Downloads com extensão `.tmp` (conteúdo xlsx certo), como na Etapa 387.

## O que não foi clicado

- 390 e 391 inteiros (o preparo deles tem o mesmo passo 1 da Divergência 1).
- 393 passo 5, 394 passos 4 e 5 (a janela do irmão), 395 passos 4 e 5 (o que sai junto).
- A **Fila de Separação** em nenhum dos cenários da separação (os números foram vistos na janela e no detalhe).

## Dados deixados no banco local

OP-2027-0001 (*EIXO TESTE CLIQUE SEMANA B*, *USI-01*); remessa REM-MYCTBX59IMZB9B16 (encerrada); o empréstimo e a devolução da FER-0101;
prateleiras *A-2*, *A-10*, *P-389*, *X-01*, *P-395*, *X-394* (todas desbloqueadas no fim); materiais T396-PINO, T396-389, T396-395 e T396-394
com entradas; requisições REQ-MYCTQXLG1HKLNAL7 (pendente, do usuário de prints, sem quem aprove), REQ-MYCTR49KBQWX7GS3, REQ-MYCTT3R63A3HSWZD,
REQ-MYCTV27TPV2C9HNK, REQ-MYCTV29WS1RK8ARA, REQ-MYCTX2LL0FLO5WIZ e REQ-MYCTX2NXEA65E2ZU; o acesso ao Almoxarifado de DIEGO RAMOS e FERNANDA LIMA
(ela com o perfil Compras).

## Próxima tarefa detalhada

Nada ficou pendente desta estimativa. O que faltou clicar (acima) entra quando o clique da separação for a etapa; o preparo deles precisa do saldo
antigo no banco (Divergência 1). A próxima etapa sai do mapa do módulo em que o André estiver (`specs/<modulo>/README.md`, Fase 0 da
`desenvolver-etapa`).
