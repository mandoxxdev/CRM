# Estimativa 01/12/2026 — avisos de CNPJ e de e-mail no modal "Editar fornecedor" do grupo homologado

Etapa 307 (Compras; numeracao unificada, continua da 306). A "proxima tarefa detalhada" do plano da 306.

Medido antes (Fase 0, sobre `ed8847fe`):
- `client/src/components/FornecedoresDoGrupo.js` (496 linhas): o modal *Editar fornecedor* (`:336-401`) tem CNPJ em texto livre
  (`editCnpj`, sem mascara) e e-mail `type="email"` (`editEmail`); grava pelo `PUT /compras/fornecedores/:id` sem aviso nenhum.
- Os helpers ja existem: `utils/cnpj.js` (`AVISO_CNPJ_INVALIDO`, `avisoCnpjDuplicado`, `cnpjSoComDigitos`, `fornecedoresComMesmoCnpj`,
  `nomeNoAvisoCnpj`, `validarCNPJ`, `somenteDigitos`) e `utils/email.js` (`emailsForaDoFormato`, `avisoEmailForaDoFormato`); a classe
  `.fornecedor-aviso-campo` mora em `compras/FornecedorForm.css` (ja carregado nesta tela pelo `FornecedorModal` -> `FornecedorFicha`).
- A tela ja le `GET /compras/fornecedores` (`todosFornecedores`) — a lista que o aviso de duplicado precisa.
- **A premissa "a suite que `FornecedoresDoGrupo.js` nunca teve" estava errada:** `FornecedoresDoGrupo.test.js` existe desde a Etapa 103
  (`98d4653f`, 8 cenarios do grupo desativado). Os cenarios novos entram nele.
- Unico outro candidato do plano da 306 (recusa de CNPJ/e-mail) precisa da resposta do Compras; por isso o pacote fica com um item so.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Avisos de CNPJ (digito errado, ja cadastrado) e de e-mail fora do formato no modal "Editar fornecedor" do grupo homologado (so aviso) | 45min | Etapa 306 aviso de e-mail (0,2 h com fechamento rateado); Etapa 305 aviso de CNPJ (0,1 h + fechamento) | 45min | Etapa 307, `docs/superpowers/plans/2026-12-01-compras-etapa307-avisos-no-fornecedor-do-grupo.md` | horas.js, grupo "Grupo" | 0,2 h | 30min | `b804f03b`, `99c6dc1a` (plano `dab176f7`, fechamento `6b6cf1d0`) |

Minimo de 45min por item (pedido do pacote).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Grupo=Etapa 307|avisos no fornecedor do grupo"`

## Fechamento (01/12/2026)

Execucao medida pelo horas.js depois do commit de fechamento `6b6cf1d0`: Grupo 0,2 h (plano, Fase 5 e fechamento incluidos). Arredondado
para cima no minimo de 30min por tarefa: 30min. Estimado 45min (o minimo do pacote): como na 305 e na 306, as suites da tela, as sabotagens e
as revisoes rodaram dentro das sessoes curtas medidas entre commits.
Conclusao para o WhatsApp: `conclusao_2026-12-01_avisos-no-fornecedor-do-grupo-homologado.txt`.
