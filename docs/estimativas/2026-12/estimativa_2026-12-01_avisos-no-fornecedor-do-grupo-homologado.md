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
| 1 | Avisos de CNPJ (digito errado, ja cadastrado) e de e-mail fora do formato no modal "Editar fornecedor" do grupo homologado (so aviso) | 45min | Etapa 306 aviso de e-mail (0,2 h com fechamento rateado); Etapa 305 aviso de CNPJ (0,1 h + fechamento) | 45min | Etapa 307, `docs/superpowers/plans/2026-12-01-compras-etapa307-avisos-no-fornecedor-do-grupo.md` | — | — | — | — |

Minimo de 45min por item (pedido do pacote).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Grupo=Etapa 307|avisos no fornecedor do grupo"`
