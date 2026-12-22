# Frota — novidades por etapa

> Documento de apresentação do desenvolvimento do módulo Frota: o que cada etapa mudou, com o cenário exato para mostrar ao vivo.
> Para quem **usa** o sistema (sem número de etapa nem histórico), o documento é o
> [`manual-do-sistema.md`](manual-do-sistema.md). Guia com roteiro de teste: [`README.md`](README.md).
>
> **Onde estamos:** **Etapa 380 (no portal, o km ou horímetro muito maior que o último pergunta antes de gravar — C16) entregue** em 2026-12-21, na `main`
> (`ae2986ee`, mais o fechamento), com a decisão **B1915** e os cenários na seção da Etapa 380 de [`almoxarifado-novidades-por-etapa.md`](../almoxarifado-novidades-por-etapa.md).
> Antes: **Etapa 376 (a viagem que não voltou, filtros por veículo e período, datas, todos os alertas e consumo alto da máquina — C4, C19 e C34)
> entregue** em 2026-12-21, na `main` (`b6243887` servidor, `38455801` tela, mais o fechamento). As decisões agora usam a numeração única do projeto: **B1856** a
> **B1861**, em [`almoxarifado-novidades-por-etapa.md`](../almoxarifado-novidades-por-etapa.md), junto da seção com os cenários. Antes: **Etapa 357 (o km menor pergunta também nas telas do escritório e o consumo esperado da máquina — B36/D10, D12)
> entregue** em 2026-12-14, na `main` (`83078b2f` e `57eb42bf` a pergunta, `ced43dbc` e `16e7d00b` a máquina, mais o fechamento) —
> B122–B126, C33–C34, E38–E39; D10 e D12 resolvidas. Antes: **Etapa 356 (a revisão antiga para de alertar, o "Novo Checklist" sai da tela, o consumo em Meus registros e o menu
> sem recarregar — C412, C5, D13, C22) entregue** em 2026-12-14, na `main` (`dfafd27d` revisão, `513fbe8e` checklist, `826ca7d0` consumo,
> `62252d52` menu, mais o fechamento) — B118–B121, C32, E37; C5, C22 e D13 resolvidos. Antes: **Etapa 328 (o portal do motorista lê a lista de veículos de novo ao abrir a Saída — D22) entregue** em 2026-12-10, na
> `main` (`7adddbca` tela e testes, mais o fechamento) — B117; a D22 saiu das limitações. Antes: **Etapa 327 (o status da manutenção conferido ao salvar — D21) entregue** em 2026-12-10, na `main` (`c3cf0193`
> servidor e tela, `4fa6079d` fechamento) — A10, B115–B116; a D21 saiu das limitações. A numeração passou a ser a única do projeto (a etapa
> seguinte à 14 da Frota é a 327, depois da 326 do Almoxarifado). Antes: **Etapa 14 (concluir a manutenção libera o veículo) entregue** em 2026-12-01, na `main` (`4ae311f8` estimativa,
> `10ee838d` plano, `75fc4862` servidor, `7f945514` tela, `c36ea96c` Fase 5, mais o fechamento) — A9, B111–B114, C31, D20–D22, E35–E36.
> Antes: **Etapa 13 (salvar o cadastro do veículo não volta mais o Status — C29) entregue** em 2026-12-01, na `main`
> (`d2609b48` estimativa, `d4e545d5` plano, `f3f622ef` servidor, `4b28a337` tela, `e72122c3` Fase 5, mais o fechamento) — B109–B110,
> E33–E34. Antes: **Etapa 12 (km, datas dos relatórios e CEP conferidos — E11, E15 e C28) entregue** em 2026-11-30, na `main`
> (`25ca98f1` estimativa, `151446bf` plano, `34270890` servidor, `d91bd389` tela, `693d7289` Fase 5, mais o fechamento) — B105–B108, C30, E31–E32. Antes:
> **Etapa 11 (o km do cadastro do veículo não volta e a foto de tela aberta há muito tempo abre — C15 e C17) entregue**
> em 2026-11-30, na `main` (`a0bb673c` estimativa, `933fce6d` plano, `020e199c` servidor, `51032062` tela, `6210ba7d` Fase 5, mais o
> fechamento) — B101–B104, C29. Antes: **Etapa 10 (Voltar no topo dos formulários do portal) entregue** em 2026-10-30, na `main` (`79aad18f`) — reclamação
> do motorista de rolar até o fim para voltar. Antes: **Etapa 9 (endereço do destino com CEP ou à mão, destino da lista na Viagem do gestor, endereço da GMP na origem)
> entregue** em 2026-10-29, na `main` (`d7ba0b09` a `70e9aa76`, mais o fechamento) — pedido do André ao não achar a lista na tela do gestor
> (B89–B99, C27–C28, D19, E27–E28); no mesmo dia saiu o botão **?** de ajuda (`d5a9d565`). Antes: **Etapa 8 (administrador pela tela,
> destinos, condutor, saída da GMP, abastecimento sem foto) entregue** em 2026-10-28, na `main` (`a8a8d885` a `d38f0a71`, mais o fechamento) — os cinco pedidos da empresa daquele dia (B76–B84, C22–C23, E25).
> Antes: Etapa 7 (pequena, 2026-10-28) e Etapa 6 (tratar a pendência do registro, 2026-10-23, `492a0d87` a `8fa7ece2`). **O módulo está
> pronto para uso**; o que sobra depende do André ou é pequeno (B72; "Onde estamos e o que vem a seguir", no fim). Antes, em 2026-10-23: Etapa 5 (foto da avaria e do cupom), Etapa 4 (relatórios fechados), Etapa 3 (km e horímetro no portal), Etapa 2 (perfil Consulta/Motorista
> pela tela) e Etapa 1 (portal do motorista).

## ⚠️ Leia antes de apresentar

### A — consultas para rodar em produção ANTES do deploy

O módulo nunca foi usado (o banco local tem 0 linhas em todas as tabelas de frota). Se o de produção também estiver vazio, as duas
consultas abaixo voltam vazias e não há nada a fazer. Rode mesmo assim: custa um minuto.

**A1 — usuário ligado a dois motoristas ativos.**

```sql
SELECT usuario_id, COUNT(*) FROM frotas_motoristas
WHERE ativo = 1 AND usuario_id IS NOT NULL
GROUP BY usuario_id HAVING COUNT(*) > 1;
```

- **Nenhuma linha (o esperado):** nada a fazer. No primeiro boot depois do deploy o sistema cria a trava do banco que impede o mesmo
  usuário em dois motoristas.
- **Alguma linha:** o sistema sobe normalmente, mas **sem** essa trava (ele escreve no log *"Frotas: indice unico do vinculo
  usuario-motorista nao criado"* e segue — B21). O portal usa o motorista de **menor número** daquele usuário. Para arrumar: em
  **Frota → Motoristas**, abra os motoristas desse usuário e, em todos menos um, troque **Usuário de acesso (portal do motorista)**
  para **— nenhum —**. Depois **reinicie o servidor**: a trava nasce no boot.

**A2 — viagens "em andamento" em dobro (mesmo veículo ou mesmo motorista).**

```sql
SELECT 'veiculo' AS por, veiculo_id AS id, COUNT(*) FROM frotas_viagens
WHERE status = 'em_andamento' GROUP BY veiculo_id HAVING COUNT(*) > 1
UNION ALL
SELECT 'motorista', motorista_id, COUNT(*) FROM frotas_viagens
WHERE status = 'em_andamento' AND motorista_id IS NOT NULL GROUP BY motorista_id HAVING COUNT(*) > 1;
```

- **Nenhuma linha (o esperado):** nada a fazer.
- **Alguma linha:** a regra nova "uma viagem em andamento por veículo e por motorista" vale para os gestos **novos**; as duplicadas
  antigas ficam. Efeito: o **Retorno** do portal fecha a **mais nova** do motorista, e o gestor que tentar salvar uma delas mantendo
  "em andamento" recebe *"Este veículo já está em uso (saída sem retorno)."*. Para arrumar: em **Frota → Viagens**, edite a mais antiga,
  ponha o **KM retorno** e o status **concluida** e salve (mudar para concluída não passa por essa conferência).

**A3 — perfis do Frota gravados à mão (Etapa 2).** Até a Etapa 2 a única saída para dar Consulta era SQL (C2); um valor digitado com a
caixa errada não vale como perfil nenhum.

```sql
SELECT p.usuario_id, u.nome, p.perfil, u.admin_modulos, u.is_superadmin, u.role
FROM perfil_frota_usuario p LEFT JOIN usuarios u ON u.id = p.usuario_id
WHERE p.perfil NOT IN ('CONSULTA', 'MOTORISTA')
   OR (p.perfil = 'ADMIN_FROTA' AND COALESCE(u.admin_modulos, '') NOT LIKE '%"frota"%');
```

- **Nenhuma linha (o esperado):** nada a fazer.
- **Linha com perfil fora da lista (ex.: `consulta` minúsculo):** essa pessoa hoje não faz nada no Frota e lê só o que é dela (B33). Depois
  do deploy, em **Frota → Perfis de acesso** a linha dela mostra *"consulta (valor inválido — escolha outro)"*: escolha **Consulta** ou
  **Motorista (padrão)**.
- **Linha `ADMIN_FROTA` de quem não administra o módulo:** essa pessoa age como **administradora** do Frota sem estar marcada no cadastro.
  Se não deve ser, troque em **Frota → Perfis de acesso** (aparece como *"Administrador de Frota (gravado à parte)"*). As linhas de
  superadmin e de `role` admin podem aparecer aqui e são inofensivas (eles são administradores de qualquer jeito).

**A4 — máquinas por horímetro com horas gravadas no km (Etapa 3).** Até a Etapa 3 o portal gravava o número do painel da máquina no
**km** (A10). Depois do deploy ele grava no horímetro; o que já estava gravado fica como estava.

```sql
SELECT v.id, v.placa, v.km_atual, v.horimetro_atual,
  (SELECT COUNT(*) FROM frotas_abastecimentos a WHERE a.veiculo_id = v.id AND a.km_abastecimento IS NOT NULL) AS abastecimentos_com_km,
  (SELECT COUNT(*) FROM frotas_checklists c WHERE c.veiculo_id = v.id AND c.km IS NOT NULL) AS registros_com_km,
  (SELECT COUNT(*) FROM frotas_viagens vi WHERE vi.veiculo_id = v.id AND vi.km_saida IS NOT NULL) AS viagens_com_km
FROM frotas_veiculos v
WHERE v.tipo_medicao = 'horimetro';
```

- **Nenhuma linha, ou todas com km 0 e contagens 0 (o esperado — o banco local tem zero máquinas):** nada a fazer.
- **Máquina com `km_atual` maior que zero:** é o horímetro que foi parar no km. Em **Frota → Veículos**, edite a máquina: ponha o
  número certo em **Horímetro Atual** e **0** em **KM Atual**. Sem isso o portal mostra *"Último registrado neste veículo: (o horímetro
  velho) h"* e só pergunta quando o motorista digitar menos que ele.
- **Abastecimentos com km na máquina:** esses abastecimentos têm km/L calculado com horas (número sem sentido) e entram no relatório de
  consumo e no alerta de consumo baixo. Para tirá-los da conta, em **Frota → Abastecimentos** edite cada um: copie o KM para **Horímetro
  no abastecimento (máquina)** e apague o **KM no abastecimento**. Registros e viagens antigos podem ficar (só aparecem na lista).

**A5 — usuários com `role` em maiúsculas (Etapa 3, E5).** Depois do deploy, quem tem `role` "Admin" (ou outra caixa) passa a ser
**administrador do Frota** — como já era no resto do sistema.

```sql
SELECT id, nome, role FROM usuarios WHERE role <> lower(role);
```

- **Nenhuma linha (o esperado; no banco local, só `admin` e `usuario`):** nada a fazer.
- **Alguma linha com "Admin":** essa pessoa já era administradora do sistema; no Frota ela era tratada como Motorista e via o menu de
  administrador sem conseguir usar. Agora ela usa. Se ela **não** devia ser administradora, troque o `role` dela no cadastro de usuário.

**A6 — multas com status fora da lista (Etapa 4, B53).** Desde a Etapa 4 o sistema só aceita pendente, pago ou contestado. Uma multa
gravada antes com outro texto (só por API ou SQL) continua somando no custo como se não fosse contestada.

```sql
SELECT id, veiculo_id, status_pagamento, valor FROM frotas_multas
WHERE status_pagamento IS NULL OR status_pagamento NOT IN ('pendente', 'pago', 'contestado');
```

- **Nenhuma linha (o esperado; o banco local tem zero multas):** nada a fazer.
- **Alguma linha:** em **Frota → Multas**, edite a multa e escolha o status certo.

**A7 — abastecimentos com litros zero ou negativos (Etapa 4).** O lançamento e a correção passaram a recusar; um gravado antes entra
no total de litros do relatório de consumo.

```sql
SELECT id, veiculo_id, data_abastecimento, litros FROM frotas_abastecimentos WHERE litros IS NULL OR litros <= 0;
```

- **Nenhuma linha (o esperado):** nada a fazer. **Alguma linha:** corrija os litros em **Frota → Abastecimentos** (ou exclua o lançamento).

**A8 — pendências antigas que vão aparecer no painel (Etapa 6).** Até aqui o alerta de pendência sumia sozinho em 7 dias; agora fica
até alguém tratar (B61). Esta consulta mostra quantas pendências antigas, nunca tratadas, vão aparecer no painel no primeiro dia.

```sql
SELECT c.id, c.data_checklist, v.placa FROM frotas_checklists c JOIN frotas_veiculos v ON v.id = c.veiculo_id
WHERE c.status_geral = 'PENDENCIA' AND v.ativo = 1 AND date(c.data_checklist) < date('now', '-7 days')
ORDER BY c.data_checklist;
```

- **Nenhuma linha (o esperado; o módulo não foi usado):** nada a fazer.
- **Algumas linhas:** depois do deploy, em **Frota → Checklist Diário**, trate cada uma (*"Conferido — já resolvido"*, por exemplo) ou
  deixe no painel até resolver. Não há tratamento em lote.

**A9 — manutenções esquecidas "Em andamento" (Etapa 14).** Até aqui concluir não liberava o veículo, e o gestor podia ter liberado à mão
deixando a manutenção em andamento. Depois do deploy, essa manutenção segura o veículo quando outra dele for concluída (C31).

```sql
SELECT m.id, m.data_manutencao, m.descricao, v.placa, v.status AS status_do_veiculo
FROM frotas_manutencoes m JOIN frotas_veiculos v ON v.id = m.veiculo_id
WHERE m.status = 'em_andamento' ORDER BY v.placa, m.data_manutencao;
```

- **Nenhuma linha (o esperado; o módulo não foi usado):** nada a fazer.
- **Linhas com o veículo `ativo`:** a manutenção foi esquecida em andamento. Depois do deploy, em **Frota → Manutenções**, edite-a
  para **Concluída** (o veículo continua ativo).
- **Linhas com o veículo `manutencao`:** o carro está mesmo na oficina; concluir a manutenção o libera.

**A10 — manutenções com status fora da lista (Etapa 327).** Até aqui o servidor gravava qualquer texto no status da manutenção (só por
chamada direta; a tela sempre mandou um dos três). Depois do deploy, esses textos continuam gravados e editáveis, mas não podem ser
trocados por outro texto fora da lista.

```sql
SELECT status, COUNT(*) FROM frotas_manutencoes
WHERE status IS NULL OR status NOT IN ('agendada', 'em_andamento', 'concluida')
GROUP BY status;
```

- **Nenhuma linha (o esperado; o módulo não foi usado):** nada a fazer.
- **Alguma linha:** em **Frota → Manutenções**, abra cada uma (o Status aparece como *"(texto) (fora da lista)"*, com o aviso
  *"Status gravado fora da lista: …"*), escolha **Planejada**, **Em andamento** ou **Concluída** e salve. Atenção: escolher **Em
  andamento** põe o veículo em manutenção.

### B — decisões tomadas sem consulta (todas reversíveis). O André arbitra lendo aqui.

| # | Etapa | Escolhido | Descartado | Por quê |
|---|---|---|---|---|
| B1 | F1 | Registro de saída/retorno/inspeção **reaproveita** a tabela `frotas_checklists` (colunas novas) | tabela nova `frotas_registros_uso` | a tela de Checklist do gestor, o painel ("checklists hoje") e o relatório continuam lendo o mesmo lugar; desfazer é só parar de usar as colunas |
| B2 | F1 | Os **12 itens do papel** substituem os 7 antigos na tela do motorista; os 7 legados continuam gravados por mapeamento | manter os 7 | o formulário real é a fonte de verdade; a seção 3 (imagem cortada) entra quando chegar a página inteira |
| B3 | F1 | Saída com Falha **abre a viagem mesmo assim** e vira alerta "alto" no painel do gestor | bloquear a saída | "não libere veículo inseguro" é decisão do gestor; travar no sistema pararia trabalho por item leve (ex.: limpeza). Mudar é uma linha |
| B4 | F1 | Viagem do portal nasce **em andamento**, sem aprovação | exigir aprovação | a planilha não tem aprovação; a aba Instruções diz que o gestor aprova **despesas**, não saídas |
| B5 | F1 | Mapa de avarias como **lista** (vista + R/A/T/Q/O + descrição) | desenho clicável | utilizável já; o desenho pode vir depois sobre os mesmos dados |
| B6 | F1 | Motorista **não** vê painel/custos, nem lança multa e documento | deixar como estava | A6: com o motorista logado, ele veria CPF/CNH dos colegas e os custos |
| B7 | F1 | Identificação do veículo pela **placa** | apelido V01/C01 | a placa já é única; apelido é um campo a mais, fácil de pôr depois |
| B8 | F1 | Saída **consome** uma viagem já `aprovada` do mesmo veículo e motorista (vira "em andamento") | criar outra viagem ao lado | duas viagens abertas para o mesmo carro deixariam o retorno sem saber qual fechar |
| B9 | F1 | Saída com veículo **em manutenção** é recusada (inspeção e retorno passam) | aceitar | "não libere veículo inseguro"; o gestor tira o status de manutenção quando liberar |
| B10 | F1 | Checklist da tela antiga do gestor continua, com a régua dos 7 itens (algum "não" = PENDÊNCIA) | tirar o "Novo Checklist" do gestor | não quebra quem já usa; o portal é o caminho novo |
| B11 | F1 | Na planilha exportada, datas saem como **texto `AAAA-MM-DD`** (o que o banco guarda) | célula de data do Excel | evita o Excel trocar dia/mês e o fuso; trocar por data de verdade é uma linha por coluna |
| B12 | F1 | Na aba Viagens e KM, **Saída** = só a hora (o dia está em Data); **Retorno** = a hora, ou dia e hora se voltou em outro dia | data e hora completas nas duas | a planilha deles tem Data numa coluna e Saída/Retorno em outra; repetir o dia poluía |
| B13 | F1 | "Uma viagem em andamento por veículo e por motorista" garantida por uma **fila em memória** (`filaDeViagens.js`) nas rotas que abrem/fecham viagem | índice único parcial no banco | o índice falharia na migração se já houver viagens em dobro no banco de produção; a fila é a mesma premissa de um processo do almoxarifado (C132). Ver **C1** |
| B14 | F1 | Na tela antiga do gestor, item **não enviado** fica gravado **vazio** (nulo), não "OK" | gravar 1 como antes | A3: o vazio é o que o registro diz de verdade; a tela do gestor manda os 7, então nada muda para quem usa |
| B15 | F1 | O portal aceita km e litros como **texto numérico** (`"1050"`) além de número | só número | o celular manda o que o campo tem; recusar "1050" seria erro só de formato |
| B16 | F1 | Na lista de veículos do portal, os **em manutenção aparecem** (com o status), para inspeção; só a saída é recusada | esconder | o motorista pode precisar inspecionar o carro na oficina; a tela mostra o status |
| B17 | F1 (Fase 5) | RN-F1.20 no `PUT /viagens`: só barra a **troca** para aprovada/cancelada; mandar o **mesmo** status passa | barrar qualquer `status: 'aprovada'` vindo do motorista | o formulário do gestor manda o objeto inteiro: o motorista editando a própria viagem já aprovada mandaria `aprovada` e levaria 403 sem ter mudado nada. Chamada interna sem usuário também passa |
| B18 | F1 (Fase 5) | Retorno antes da saída também recusado no **`POST /viagens`** (além do portal e do `PUT`); se uma das datas não tem hora, compara só o dia; no `PUT`, data `null` no corpo **não** apaga a gravada (como antes) | só portal e `PUT`; `null` apagando a data | a mesma régua nos três lugares; o front manda `null` em campo vazio, então `null` apagar a data mudaria o que já funcionava |
| B19 | F1 (Fase 5) | `/usuarios-vinculaveis` devolve também o usuário **desativado** que segue ligado, com `ativo: false` (os demais `ativo: true`); a tela mostra ele **só** no form do motorista que o tem, com "(inativo)" | resposta sem mudança e o front buscar o usuário à parte | campo novo e aditivo; sem ele o select escondia um vínculo que existe e o salvar quebrava |
| B20 | F1 (Fase 5) | "Data no futuro" olha só o **dia** (hoje de Brasília); horário adiante no mesmo dia passa | recusar também hora futura | o achado era o alerta preso por semanas (dia); celular com relógio alguns minutos adiantado não deve travar o registro |
| B21 | F1 (Fase 5) | Índice único do vínculo usuário-motorista: se o banco já tem duplicata, o boot **loga e segue** sem o índice | derrubar o boot / apagar a duplicata | não parar o sistema; a conferência do serviço continua valendo para os gestos novos. Refazer o vínculo duplicado e reiniciar cria o índice (ver **A1**) |
| B22 | F1 (fechamento) | Na rota antiga do gestor (os 7 itens sim/não), **avaria conta** para a situação: com avaria o registro sai **PENDÊNCIA** e vira alerta. Corrigido em `4ba85d16` | deixar como estava (com os 7 OK e uma avaria, saía OK e sem alerta) | o fix-round da Fase 5 tinha registrado a falha e deixado sem mudar; no fechamento ela foi corrigida, porque contradizia a RN-F1.02 e a planilha (a coluna Avarias é um item "Não conforme"). Hoje a tela antiga não tem campo de avaria, então só chega por API |
| B23 | F1 (fechamento) | **A8 (km menor que o atual passa calado) ficou fora** da Etapa 1 | incluir na etapa | o mapa do levantamento dizia que A8 entraria na primeira etapa; o plano revisado não o incluiu. Com o km/L agora contado pela **ordem do km** (A1/A2), um km digitado errado não apaga mais o consumo, mas ainda é aceito sem aviso e entra na conta. Fica aberto (ver **C6**) |
| B24 | F1 (fechamento) | **Próxima etapa = dar o perfil Consulta/Motorista pela tela** | começar por foto da avaria, seção 3 do formulário, horímetro (A10) ou multa no período (A7) | é o que trava o uso real no primeiro dia: hoje todo não-administrador com acesso ao Frota vira Motorista (ver **C2**), então quem só acompanha (financeiro, diretoria) perde o painel. A seção 3 depende de receber a folha inteira; foto e horímetro são melhoria, não bloqueio |
| B25 | F2 | **Administrador de Frota não se dá pela tela Perfis de acesso** — só pelo cadastro de usuário ("administra o módulo Frota"); a tela mostra o administrador com a etiqueta e sem seletor, e o servidor recusa com 409 | oferecer "Administrador de Frota" no seletor | o cadastro de usuário reescreve essa linha a cada salvar (concede ou apaga); dado por aqui, sumiria sozinho no próximo salvamento. Mesma decisão do almoxarifado |
| B26 | F2 | **Sem trilha de auditoria** de quem mudou o perfil; fica só a data da última mudança na linha | gravar na trilha do almoxarifado; criar trilha do Frota | o Frota não tem trilha; gravar na do almoxarifado misturaria módulos na tela de auditoria de lá. Criar uma trilha é etapa própria |
| B27 | F2 | A lista mostra **todos os usuários ativos e não ocultos**, tenham ou não acesso ao módulo Frota | listar só quem tem acesso ao Frota | quem tem acesso ao módulo é decidido por grupos e permissões do cadastro de usuário (régua do portão de módulo); copiá-la aqui duplicaria regra. O perfil sozinho não abre o módulo (ver **D7**) |
| B28 | F2 | **Consulta vê o mesmo que o gestor** (painel, custos, CPF/CNH dos motoristas, documentos com valor, planilha), sem gravar nada | esconder CPF/CNH e valores do Consulta | é o que "Consulta" quer dizer desde a Etapa 1 (`ver_painel` e `relatorios`); esconder dado pessoal seria um terceiro tipo de escopo. Mudar é uma régua no serviço |
| B29 | F2 | O seletor oferece só **Motorista (padrão)** e **Consulta**; "Motorista" gravado explicitamente aparece como o padrão | oferecer "Motorista" e "Motorista (padrão)" lado a lado | as duas opções têm o mesmo efeito e confundiriam o gestor; a API ainda aceita `MOTORISTA` |
| B30 | F2 | Mudar para Consulta quem está **com saída sem retorno** é aceito; a tela **avisa** na linha | recusar a mudança | recusar travaria o gestor justamente quando ele quer tirar o acesso; o aviso diz como resolver (fechar a viagem em Viagens ou voltar o perfil) |
| B31 | F2 | Ninguém muda **o próprio** perfil por esta tela (409) | permitir | só quem é administrador por uma linha sobrando chega a isso; rebaixar a si mesmo tiraria o acesso à própria tela no ato |
| B32 | F2 | **C7**: o motorista que abre **Documentos** pelo endereço vê a lista **vazia** | responder "sem permissão" | as outras listas dele já vêm só com o que é dele (ou vazias sem vínculo); "sem permissão" apareceria como erro na tela |
| B33 | F2 (Fase 5) | Perfil gravado com valor **fora da lista** (ex.: `consulta` minúsculo, por SQL) lê como Motorista (só o que é dele) | tratar a caixa (`consulta` = `CONSULTA`) | tratar a caixa mudaria quem **ganha permissão**; ler como Motorista só fecha o que ele via sem poder. A tela mostra o valor como inválido e o gestor corrige com um clique |
| B34 | F2 (fechamento) | **Próxima etapa = km e horímetro confiáveis no portal (A8 + A10)** | foto da avaria/cupom; multas no período (A7); seção 3 do formulário | com o portal no ar, km digitado errado entra calado na conta do consumo (A8) e numa máquina por horímetro o número vai para o km (A10) — estraga o dado desde o primeiro dia. Foto exige anexo, que o módulo não tem; a seção 3 depende da folha inteira; A7 é relatório |
| B35 | F3 | O portal compara a leitura sempre com a **atual do veículo** (o maior número já registrado); lançamento atrasado (abastecimento de ontem) **pergunta** e o motorista confirma | comparar com o lançamento anterior **pela data**; ou só valer para lançamento de hoje | a régua pela data precisaria cruzar registros, viagens e abastecimentos e ainda erraria com o lançamento fora de ordem; a pergunta custa um toque e mostra o número do veículo. Mudar é uma função (`conferirMenorQueAtual`) |
| B36 | F3 | **DESFEITA na Etapa 357 (B122)** para abastecimento, manutenção e viagem ao criar. *Dizia:* As telas do **gestor** (abastecimento, manutenção, viagem, veículo) **não** perguntam | o mesmo aviso com "confirmar" no gestor | é o escritório quem lança atrasado e corrige o erro do motorista; editar uma linha antiga sempre teria km menor que o atual e perguntaria toda vez |
| B37 | F3 (Fase 2) | **MUDOU na Etapa 357 (B122):** quem chamar a rota do gestor ao criar passa pela pergunta, o motorista também (o teste foi invertido). *Dizia:* O motorista que chamar as rotas do gestor direto (`POST /api/frotas/abastecimentos`) **não** passa pela pergunta — fixado em teste | aplicar a régua nessas rotas quando quem chama é Motorista | as telas do gestor não estão no menu dele; é qualidade de dado, não segurança (ele só grava em nome dele). Ver **D10** |
| B38 | F3 (Fase 2) | Horímetro aceita número (com ponto decimal) ou texto numérico com ponto; **vírgula como texto** (`"1234,5"`) é recusada com *"Informe o horímetro atual"* | aceitar vírgula | o campo da tela é numérico (o celular manda ponto); aceitar vírgula só no horímetro deixaria o km diferente. B15 continua valendo para inteiros |
| B39 | F3 (Fase 2) | Os formulários do gestor mostram **KM** e **Horímetro (máquina)** para qualquer veículo; o servidor **não** recusa km digitado numa máquina | esconder o km na máquina; recusar km em máquina | a tela genérica não muda de campo pelo veículo escolhido; recusar travaria o fechamento de viagens antigas gravadas em km. Ver **C13** |
| B40 | F3 (Fase 2) | O alerta de revisão da máquina avisa **faltando 50 h** (o do carro, 500 km) | 500 h (a mesma régua do km) | 500 horas é quase meio ano de empilhadeira; 50 h fica perto da proporção dos 500 km do carro |
| B41 | F3 | Colunas de horímetro **no fim** das abas da planilha | ao lado das colunas de KM | não desloca as colunas que a empresa já usa (nem fórmulas de quem cola a exportação). O commit `c0af44e8` cita esta decisão como "B36" por engano — a decisão é esta |
| B42 | F3 | E5: o servidor do Frota passou a ignorar a caixa do `role` (como o núcleo e a tela) | a tela passar a comparar `=== 'admin'` como o servidor fazia | quem tem "Admin" já é administrador do sistema inteiro no núcleo; rebaixá-lo só no Frota deixava o módulo diferente do resto. Ver **A5** |
| B43 | F3 | A mensagem nova traz o número **no formato brasileiro e com unidade** (`1.800 km`, `1.234,5 h`), com até 6 casas (Fase 5: com 2, um km 1.800,004 aparecia como `1.800` recusando 1800); a do retorno menor que a saída (Etapa 1) continua com o número cru (`(1700)`) | reformatar também a mensagem antiga | mudar a antiga quebraria o texto que o roteiro e os testes da Etapa 1 conferem; só a nova nasceu formatada |
| B45 | F4 | Multas entram no período pela **data da infração** | data de vencimento; data de pagamento | o custo de um veículo num mês é o que aconteceu com ele naquele mês; o vencimento e o pagamento são do financeiro. Mudar é uma expressão (`diaDaMultaSql`) |
| B46 | F4 | Multa **sem** data da infração entra pelo **dia em que foi lançada** (dia de Brasília) | ficar fora de todo período fechado (e aparecer só em "tudo") | o campo é opcional no formulário; sem isso a multa sumiria de qualquer relatório mensal e o custo sairia menor sem aviso. A tela avisa na nota embaixo do título |
| B47 | F4 | No consumo, **Total litros, Total gasto e Abastecimentos** contam **todos** os abastecimentos do período; a lista sai **por placa** | manter "só as linhas com km/L" e a ordem pelo km/L | o primeiro abastecimento de cada carro (e todo abastecimento de máquina) sumia dos totais; com km/L e L/h na mesma tabela, ordenar por um dos dois não faz sentido. Muda o significado da resposta — nenhuma outra tela a consome |
| B48 | F4 (Fase 2) | Linha com km **e** horímetro mostra os dois consumos (*"10,50 km/L · 5,00 L/h"*) | usar só a régua da medição do veículo (sugerido no plano da Etapa 3) | o km/L sempre olhou só o km da linha (B39); escolher pela medição esconderia um número que o gestor digitou |
| B49 | F4 (Fase 2) | Os dois relatórios da tela mostram **só veículos ativos**; a planilha mantém o histórico dos excluídos | relatório de consumo com os excluídos (como era); planilha só com ativos | o custo por veículo sempre foi só dos ativos; com os dois iguais, a tela fecha com ela mesma. A planilha é o histórico (as abas de lançamento nunca filtraram) e a conferência é pelas placas da aba Cadastro Frota |
| B50 | F4 | Multa **contestada não soma** no custo por veículo (como no painel); na aba Multas ela aparece com o Status | somar como antes | contestada não é custo até ser julgada; o painel já não somava. Só nisso a régua é a do painel (o painel soma todo o tempo e os documentos) |
| B51 | F4 | Litros por hora **calculado na leitura** (nada gravado) | duas colunas novas com recálculo do vizinho, como o km/L | sem estado gravado não há vizinho esquecido (os bugs A1/A2 do km/L eram isso); a frota é pequena e a conta é por veículo. Se pesar, gravar é uma migração |
| B52 | F4 (Fase 2) | Aba Multas **sem** a coluna de data de pagamento | coluna "Pagamento" | o formulário de multas não tem esse campo: a coluna sairia sempre vazia |
| B53 | F4 (Fase 5) | Status de multa fora de pendente/pago/contestado é **recusado** (400) | aceitar e normalizar a caixa ("Contestado" → contestado) | normalizar mudaria em silêncio o que alguém mandou; a tela só manda os três. Multa já gravada com status torto (só por API ou SQL) continua somando no custo — consulta **A6** |
| B54 | F4 (fechamento) | **Próxima etapa = foto da avaria e do cupom** no portal (D1) | cadastro inicial dos 4 veículos da planilha; seção 3 do formulário; alerta de consumo da máquina (D12) | é o que mais falta no dia a dia e não depende de ninguém: a planilha da empresa tem os 4 veículos só com "V01..C01" e o tipo (sem placa, modelo, ano — o cadastro depende do André mandar), e a seção 3 depende da folha inteira. O alerta da máquina precisa de um "consumo esperado em L/h" que ninguém informou |
| B55 | F5 | Fotos: **até 3** por lançamento, **JPEG, PNG ou WEBP**, **abaixo de 10 MB** | 1 foto só; 5 MB (o que o plano da Etapa 4 sugeria); aceitar GIF/PDF | 3 cobre avaria + painel + placa (ou o cupom e o verso); 10 MB é o teto que o almoxarifado já usa e a foto do celular é reduzida antes (B57). Mudar é uma constante (`LIMITE_FOTOS`, `LIMITE_BYTES`). Medido: a biblioteca de upload recusa ao **atingir** o limite, então 10 MB exatos já são recusados — vale para todo o sistema |
| B56 | F5 | O endereço de cada foto vale **2 horas** (até 2,5 com o arredondamento) | 15 min (o do almoxarifado); 12 h (o das fotos da proposta); servir pela rota com login | é a vida de uma lista aberta no celular ou na mesa; a lista relida assina de novo. Servir pela rota com login custaria uma consulta por miniatura. Ver **C17** |
| B57 | F5 (Fase 2) | A tela **reduz** no celular a foto acima de 1 MB e **converte** o que não é JPEG/PNG/WEBP (HEIC do iPhone): lado maior 1.600, JPEG 0,8. A conversão **tira os metadados** (inclusive a localização GPS); a foto de até 1 MB em JPEG/PNG/WEBP sobe como está, **com** eles | subir sempre a original; reconverter todas (tiraria o GPS de todas, mas pioraria a foto pequena) | a foto do celular tem 3–8 MB: reduzida, sobe rápido na rede ruim do pátio e não estoura o teto. Se a empresa não quiser GPS nas fotos, reconverter todas é uma linha (`precisa = true`) |
| B58 | F5 (Fase 2) | Na lista do gestor, **só a primeira** foto em miniatura (com *"+1"*/*"+2"* em link) e carregamento sob demanda | as 3 miniaturas | cada miniatura é um pedido ao servidor e o sistema limita 500 pedidos por endereço a cada 15 min — a fábrica inteira sai pelo mesmo endereço. Ver **C18** |
| B59 | F5 | **Remover foto** existe no **Meus registros** do motorista; o gestor não tem botão (apaga o lançamento ou pede ao motorista) | botão também na lista do gestor | a lista do gestor é a tela genérica de cadastro; mexer nela para um botão por foto ficou para depois (**D14**). O servidor já aceita o gestor remover |
| B60 | F5 (fechamento) | **Próxima etapa = tratar a pendência do registro**: o gestor marca a falha/avaria como tratada (com o que foi feito), o alerta sai do painel e o motorista vê | cadastro dos 4 veículos e seção 3 do formulário (dependem do André); alerta de consumo da máquina (D12, depende de alguém informar o consumo em L/h); botão de remover foto do gestor (D14, pequeno) | hoje o alerta de pendência **some sozinho em 7 dias**, tratada ou não, e não há onde dizer "consertado": o gestor perde o fio do que já resolveu. Não depende de ninguém e fecha o ciclo da foto (avaria → foto → tratada) |
| B61 | F6 | A pendência **não tratada fica no painel** até alguém tratar (sem a janela de 7 dias) | manter a janela de 7 dias; janela maior (30 dias) | a janela fazia uma falha de freio sumir sem ninguém ter visto; com o botão de tratar, o painel passa a ser a lista do que falta resolver. No primeiro dia aparecem as pendências antigas não tratadas — consulta **A8**. Voltar a janela é uma linha (`getAlertas`) |
| B62 | F6 | Tratar é uma **marca à parte**: a situação continua **PENDÊNCIA** | trocar a situação para OK ao tratar | a situação é o que o motorista viu na hora (e a planilha e os relatórios a usam); apagar isso perderia o histórico da falha. A etiqueta vira **PENDÊNCIA · tratada** |
| B63 | F6 (Fase 2, Fase 5) | O motorista **não recebe a descrição da manutenção** ligada ao tratamento. O **Meus registros** mostra o que foi feito e quando; quem tratou chega para ele pelos dados (e aparece se ele abrir a lista Checklist Diário pelo endereço, que mostra só os registros dele) | mostrar a descrição da manutenção para ele; esconder também quem tratou | ele só vê as manutenções que ele mesmo lançou; a descrição de uma manutenção do gestor seria a única exceção. Quem tratou não é segredo (o nome do gestor). *A primeira versão desta linha dizia "e não quem" — a revisão mostrou que o nome chega a ele; estava forte demais* |
| B64 | F6 (Fase 2) | A manutenção é **opcional** e só pode ser **do mesmo veículo** — conferido no instante de tratar. Excluída depois, só o trecho *"(manutenção: …)"* some | manutenção obrigatória; travar a exclusão da manutenção ligada | nem toda pendência vira manutenção (às vezes é "conferido, sem defeito"); travar a exclusão mexeria na tela de Manutenções por um detalhe. O texto do tratamento continua |
| B65 | F6 (Fase 2) | Veículo **excluído** não gera o alerta de pendência (como o de consumo) | manter o alerta do veículo excluído | sem a janela de 7 dias, a pendência de um carro vendido ficaria no painel para sempre. O registro continua na lista Checklist e pode ser tratado lá |
| B66 | F6 (Fase 2) | Registro de **antes do portal** (sem a situação nova) não tem o botão, mesmo aparecendo PENDÊNCIA na lista | calcular a situação dele na hora | ele nunca gerou o alerta (o alerta só olha a situação nova), então não há o que tirar do painel; o banco não tem nenhum (o módulo não foi usado) |
| B67 | F6 | **Desfazer** apaga o tratamento; tratar de novo grava por cima — fica **só o último** | histórico de tratamentos (tabela própria) | é o caso "marquei o registro errado"; histórico é tabela e tela a mais por um caso raro. Ver **D17** |
| B68 | F6 | Só o **Administrador de Frota** trata e desfaz (a mesma permissão de excluir lançamentos) | o motorista marcar "resolvido"; o Consulta tratar | quem decide que o carro está seguro é o gestor; o Consulta só lê (como em todo o módulo) |
| B69 | F6 (T2) | Com o texto vazio, **Marcar como tratada** fica apagado (o servidor recusa do mesmo jeito: *"Descreva o que foi feito"*) | deixar clicar e mostrar a mensagem do servidor | evita um clique que não faz nada; a mensagem existe para quem chama direto |
| B70 | F6 (Fase 5) | No painel, entre os alertas de pendência, **a mais antiga vem primeiro** | a mais nova primeiro (como era) | o painel corta em 15: com a mais nova primeiro, a falha mais atrasada era justamente a que sumia do painel |
| B71 | F6 (Fase 5) | Depois de *"Esta pendência já foi tratada"* ou *"Registro não encontrado"* a janela fecha e a lista (ou o painel) recarrega; com erro de internet, a janela fica aberta | manter a janela aberta sempre | o 409/404 quer dizer que a tela está velha; sem recarregar, o botão continuava lá e cada tentativa dava o mesmo erro |
| B72 | F6 (fechamento) | **Depois da Etapa 6, o módulo está pronto para uso; não abrir etapa grande nova.** O que sobra depende do André ou é pequeno (backlog no plano da Etapa 6) | inventar uma Etapa 7 de valor baixo | o ciclo do motorista (registrar → foto → alerta → tratar → ver) está fechado; cadastro dos 4 veículos e seção 3 do formulário dependem de dados dele; o resto é ajuste pequeno |
| B73 | F7 | **A Etapa 7 é o item pequeno do backlog (D14), numerado como etapa** — plano, spec e fechamento como as outras, mas uma task só de código e nada no servidor | fazer o botão "por fora", sem plano nem registro; ou esperar o André decidir o que vem | é o único item do backlog que não depende dele; numerar mantém a trilha (plano, spec, retro). Não contraria o B72: não é etapa **grande** |
| B74 | F7 | **Só o Administrador de Frota** vê **Remover foto** nas listas; o Motorista (que também pode apagar as dele pelo servidor) continua removendo em **Meus registros** | botão também para o motorista na lista do gestor | um caminho por perfil; a lista do gestor não é a tela do motorista. Mudar é tirar uma condição na coluna |
| B75 | F7 | **A janela guarda a própria lista de fotos e só recarrega a lista da tela ao Fechar** (e quando a última foto sai). Removeu 3 fotos: 3 confirmações, 1 janela, 1 recarga | recarregar a lista a cada remoção (como a Etapa 6 faz ao tratar) | recarregar troca a tabela inteira por "Carregando..." e **fecharia a janela** a cada foto — o gestor abriria a janela 3 vezes para remover 3 fotos. Achado da revisão do plano (Fase 2) |
| B76 | F8 | **Administrador de Frota pela tela Perfis de acesso escreve `frota` em `admin_modulos` do usuário** (a mesma fonte do checkbox "administra o módulo" do cadastro de usuário) e qualquer Administrador de Frota pode dar e tirar | gravar só na tabela de perfil do Frota; exigir administrador do sistema para dar | o sincronismo do núcleo apaga a linha de perfil em todo save do cadastro de usuário — a gravação só na tabela sumiria ao trocar um telefone (medido). Exigir administrador do sistema contraria o pedido ("permitir setar como admin do módulo" **na tela do módulo**). Alcance: só o item `frota`; reversível pela mesma tela ou pelo cadastro |
| B77 | F8 | **Tirar a foto só do formulário do portal e do + Foto de Meus registros**; o servidor continua aceitando foto de abastecimento e a coluna **Fotos** da lista do gestor fica | tirar a coluna e recusar no servidor | o pedido foi sobre o **campo**; o caminho de legado (foto antiga, foto pela API) custa zero e voltar atrás é restaurar um bloco da tela |
| B78 | F8 | **Só o portal exige o condutor** em carro liberado para funcionários; o formulário de Viagens do gestor aceita condutor opcional | exigir também no gestor | o escritório lança atrasado e nem sempre sabe quem dirigiu; na saída, ao vivo, quem registra sabe |
| B79 | F8 | ~~**No formulário de Viagens do gestor o Destino continua texto livre**~~ — **desfeita na Etapa 9 (B89)**: o André procurou a lista justamente nesta tela e não achou. Dizia: a lista de destinos alimenta o portal (seletor + "+ Novo destino") e tem tela própria (Frota → Destinos) | seletor também no gestor | o escritório digita o que a nota diz; o motorista é quem precisa de lista rápida. Mudar é trocar um campo da config |
| B80 | F8 | **Condutor, origem e destino não se apagam pela tela de Viagens do gestor** (desde a Etapa 9 a origem não é mais campo e o destino é lista: a regra continua — vazio mantém) (campo vazio = mantém o gravado); corrige-se digitando outro valor | tratar vazio como "limpar" | é o comportamento de hoje para origem/destino (a página converte vazio em nulo e o servidor mantém); mudar só para o condutor criaria dois comportamentos no mesmo formulário |
| B81 | F8 | **O cadastro de usuário aberto ANTES de dar Administrador pela tela do Frota desfaz o Administrador ao salvar** (ele manda a lista de módulos que carregou). Fixado em teste e declarado, não corrigido | o núcleo mandar só o que mudou | mexer no formulário de usuário do núcleo é fora do módulo; a janela é "duas telas abertas ao mesmo tempo" e o gesto é repetível pela tela do Frota. Molde do C9 |
| B82 | F8 | **"+ Novo destino" com o nome de um destino desativado cria outro ativo** (o índice único vale só entre ativos); reativar o antigo depois dá *"Destino já cadastrado"* | recusar e mandar reativar | o motorista não vê desativados e não pode reativar (é do gestor); recusar o deixaria sem destino na hora da saída. O gestor vê os dois em **Mostrar: Todos** |
| B83 | F8 (G1) | **Ao tirar o Administrador pela tela, o sistema só reescreve `admin_modulos` e grava o perfil pedido**; não apaga a linha espelho `ADMIN_FROTA` em separado (o perfil novo a sobrescreve; "voltar ao padrão" a apaga inteira). Dar Administrador a quem já é → 200, sem mudar nada | o DELETE da linha espelho prescrito no plano | a sabotagem que removia esse DELETE **não derrubou teste nenhum** — era código sem efeito observável; código morto confunde a próxima sessão |
| B84 | F8 (G2) | **`destino_id` só inteiro positivo** (`'12.5'`, `0`, `-1`, `'abc'` → *"Destino não encontrado"*); condutor que não é texto conta como ausente; **Excluir destino já desativado responde 200** (idempotente); a lista de destinos vem em ordem alfabética sem distinguir caixa | 400 "inválido" separado do 404; recusar o segundo Excluir | uma mensagem só para "não achei esse destino" é o que o motorista entende; o segundo Excluir não tem o que desfazer |
| B85 | F8 (Fase 5) | **Na tela Destinos, "Excluir" pergunta *"Confirma a exclusão deste registro?"* e avisa *"Registro excluído"***, mas desativa (a página genérica não tem texto por tela) | dar à página genérica textos por tela | o manual diz "Excluir desativa" e **Mostrar: Todos** devolve; mudar a página genérica mexe em todas as telas do Frota |
| B86 | F8 (Fase 5) | **Destino com acento: a duplicidade e a ordem só ignoram maiúscula em letra sem acento** ("Área Norte" e "área norte" cabem os dois; acentuados vão para o fim da lista) | coluna-chave sem acento e minúscula com o índice nela | o SQLite só sabe ignorar caixa de A–Z; a chave exige migração e normalização em três lugares. O gestor junta os repetidos pela tela Destinos |
| B87 | F8 (Fase 5) | **A viagem aprovada que já tem condutor ainda pede o condutor na Saída** do carro liberado (o motorista digita de novo; se digitar outro, vale o novo) | aceitar o condutor da aprovada | quem sai é quem sabe quem está dirigindo agora; aprovar com condutor é raro (o gestor quase não aprova viagem — B4) |
| B88 | F8 (Fase 5) | **A busca das listas não escapa `%` e `_`** (buscar "%" traz tudo) | escapar | é o comportamento de todas as listas do Frota desde antes da etapa; não grava nada errado |
| B89 | F9 | **A Viagem do gestor escolhe o destino da lista** (com "+ Novo destino" e o mesmo endereço do portal); desfaz a B79 | manter texto livre | o André procurou a lista na tela do gestor e não achou: a B79 tinha deixado a lista só no celular. A API ainda aceita o destino em texto (integração antiga), a tela não manda mais |
| B90 | F9 | **Endereço obrigatório em destino novo** — rua, número (ou S/N), bairro, cidade e estado — **inclusive no "+" do motorista**; CEP e complemento opcionais | endereço opcional (como na Etapa 8) | o André pediu "cadastro de endereço mais rigoroso"; o CEP fica opcional porque o motorista na rua pode não saber. Custo: o "+" ficou mais longo no celular |
| B91 | F9 | **O sistema não consulta o CEP ao gravar nem confere CEP × cidade**: a busca é só ajuda para preencher; vale o que a pessoa confirmou | validar no gravar | consultar o correio no gravar faria a Saída depender de um serviço de fora (fora do ar = ninguém sai); CEP errado se corrige pela tela Destinos |
| B92 | F9 | **Destino antigo (só nome / endereço texto) continua como está**; o gestor completa ao editar. Reativar ou renomear sem tocar no endereço passa; preencher **qualquer** campo do endereço exige o endereço inteiro | obrigar a completar antes de reativar | a revisão do plano mostrou que, sem isso, um destino antigo desativado nunca mais voltava pela tela (o formulário mandava os campos vazios e levava *"Informe a rua…"*) |
| B93 | F9 | **O CEP troca rua, bairro, cidade e estado — inclusive deixando em branco o que o correio não tem**; número e complemento nunca | só preencher os vazios (como o cadastro de fornecedor) | trocar o CEP de um destino tem de trocar a rua junto; com "só os vazios", um CEP de cidade inteira deixava a rua da cidade antiga. Na Fase 5, a busca ao sair do campo passou a rodar **só quando o CEP mudou** (senão um Tab apagava a rua digitada à mão) |
| B94 | F9 | **O endereço da origem vem de Configurações → Empresa** (o mesmo do pedido de compra), lido na hora; a viagem guarda só "GMP" | cadastrar a GMP como destino; gravar o endereço em cada viagem | um lugar só para o endereço da empresa; se ela mudar, as viagens antigas passam a mostrar o endereço novo (aceito) |
| B95 | F9 | **A origem "fixa" é da tela**: a API continua aceitando outra origem em texto (de quem pode registrar viagem, inclusive o Motorista) e a grava | recusar origem diferente de GMP | compatibilidade com quem lança pela API e com viagens antigas que saíram de outro lugar (a tela as mostra como *"Origem gravada: …"* e mantém). Achado da revisão de permissões, declarado |
| B96 | F9 | **Edição de viagem pela API sem `destino_id` mas com um destino em texto diferente do gravado: grava o texto e desliga a viagem da lista** (fica sem destino cadastrado) | manter o vínculo antigo | senão a viagem diria "Obra X" apontando para o cadastro "Obra Y". A tela nunca manda texto — só a API antiga cai aqui |
| B97 | F9 | **Destino renomeado: a viagem mantém o nome que tinha; a lista da edição mostra o nome novo** (escolher a mesma opção não renomeia) | renomear a viagem junto | é a regra da Etapa 8 ("a viagem guarda o nome da hora"); o descompasso da tela de edição foi achado da Fase 5; **desde 2026-10-29 (`054bc81b`) a edição avisa os dois nomes** (*"Esta viagem guarda o nome da época: … O destino hoje se chama …; salvar não muda o nome gravado."*) — a regra não mudou |
| B98 | F9 | **Na Viagem do gestor não dá para tirar o destino**: a opção vazia da edição é **Manter o destino gravado** | permitir limpar | é a regra do condutor (B80); limpar sem querer apagaria o destino de uma viagem antiga digitada |
| B100 | 30/10 (`5f967566`) | **Enter no CEP busca também na tela Destinos** (a Fase 5 da Etapa 9 tinha deixado o Enter salvar ali; no uso real, CEP + Enter salvava sem rua e dava *"Informe a rua (logradouro) do destino"*). Nos outros campos da tela Destinos o Enter segue salvando | manter o Enter salvando no CEP | ninguém aperta Enter no CEP querendo salvar; achado ao tirar os prints do relatório da semana |
| B99 | F9 | **A tela continua mandando a origem** (GMP na nova, a gravada na editada) e o servidor também grava GMP quando ela não vem ou está vazia | só o servidor decidir | os dois caminhos chegam no mesmo resultado; a tela mandando mantém o ajuste da Etapa 8 (viagem antiga sem origem ganha GMP ao salvar) mesmo com servidor antigo |
| B101 | F11 | **Esta etapa é a 11.** O pedido de 30/11 a chamou de "Etapa 10", contando pelo último plano (Etapa 9); a **Etapa 10** da Frota já existia (Voltar no topo, `79aad18f`, 30/10, plano junto com a Etapa 192 do Compras) | renumerar a Etapa 10 | os documentos e commits da 10 já citam esse número |
| B102 | F11 | **C15: o campo de km/horímetro que o gestor não mexeu não é gravado**; mexido sobre um número que mudou com o cadastro aberto → aviso (409) com o número de agora, nada gravado; salvar de novo grava o do gestor | (a) recusar sempre que o km mudou com o cadastro aberto (o molde do almoxarifado, Etapas 124-126); (b) o cadastro só subir o km (como o portal); (c) tirar o km do formulário | (a) o km muda o dia todo pelo portal: o gestor levaria aviso ao trocar a cor; (b) e (c) impediriam o gestor de corrigir o número errado para cima (C16). Reversível: só vale quando a tela manda o que leu (`leituras_lidas`); sem isso, o de antes |
| B103 | F11 | **C17: o clique na miniatura sempre pede o endereço novo** (um pedido a mais por clique), sem olhar a validade do endereço da lista | pedir só quando o endereço da lista já venceu | o relógio do celular pode não bater com o do servidor; um pedido por clique não pesa no limite (C18) |
| B104 | F11 | **Endereço de foto de outro motorista → "Foto não encontrada" (404)**, igual a foto que não existe | 403 *"Você só pode…"* (como no envio) | não confirmar que a foto existe; quem pede não a veria na lista |
| B105 | F12 | **O km de todas as telas do gestor passa a ser conferido** (Veículos, Abastecimentos, Viagens, Checklist, Manutenções — km e próxima revisão), não só Abastecimentos e Viagens, que a E11 citava | conferir só as duas telas citadas | a medida achou pior no cadastro do veículo: texto torto **apagava** o km; na manutenção, a próxima revisão gravava negativo |
| B106 | F12 | **"130,5" (com vírgula) é recusado** com *"KM inválido"*, não lido como 130,5 | aceitar vírgula como decimal | é a régua do portal e do horímetro; "1.800,5" × "1,800.5" seria ambíguo; o formulário do gestor manda número. Reversível: uma função só |
| B107 | F12 | **Relatórios e planilha recusam data torta e período invertido** (aviso com a mensagem; a tela nem pede) | ignorar a data torta e trazer tudo | o relatório sairia com o total de tudo e a linha "Período: …" diria outra coisa |
| B108 | F12 | **CEP da empresa sem 8 números sai da linha "Saindo de: GMP"**; em Configurações o campo aceita só números, formata e avisa *"CEP incompleto: digite os 8 números."* | (a) recusar o CEP incompleto ao gravar em Configurações; (b) mostrar como foi digitado (o de antes) | (a) a tela de Configurações salva a cada tecla: recusaria o CEP pela metade enquanto se digita; (b) "CEP 123" na origem é informação errada |
| B109 | F13 | **C29: o Status que o gestor não mexeu não é gravado**; mexido sobre um Status que mudou com o cadastro aberto (manutenção em andamento lançada no meio) → aviso (409) com o Status de agora, nada gravado; salvar de novo grava o do gestor. O mesmo caminho do km (B102) | (a) gravar sempre o Status do formulário (o de antes); (b) recusar sempre que o Status mudou com a janela aberta | (a) é o C29: a manutenção lançada no meio sumia sem ninguém ver; (b) o gestor que só troca a cor não precisa de aviso. Reversível: só vale quando a tela manda o que leu (`leituras_lidas.status`) |
| B110 | F13 | **Status fora da lista (ativo, manutencao, inativo, vendido) passa a ser recusado** com *"Status inválido"* ao gravar o veículo (cadastro novo e edição), só no Status que **seria gravado** | (a) aceitar qualquer texto (o de antes); (b) recusar também o Status antigo igual ao gravado | (a) o selo da lista e os filtros não conhecem outro texto; só chegava por chamada direta; (b) travaria a edição do resto de um veículo antigo. Reversível: uma função só |
| B111 | F14 | **Concluir, voltar para Planejada ou excluir a última manutenção em andamento devolve o veículo a ativo** — só se ele ainda está **manutencao** (o Status trocado à mão para inativo/vendido fica). Era o caminho reversível escrito na Etapa 13 | (a) não mexer (o gestor troca à mão, como antes); (b) perguntar na tela "liberar o veículo?" | (a) é o furo: o motorista travado no portal sem ninguém ver; (b) o gestor que quer revisar antes troca o Status para manutencao à mão depois — e a pergunta a cada conclusão seria um clique a mais no caso comum. Reversível: são dois comandos no serviço |
| B112 | F14 | **Só veículo ativo entra em manutenção** (ao criar ou editar para Em andamento); inativo e vendido ficam | manter o de antes (qualquer um virava manutencao) | com a B111, um vendido que recebesse manutenção voltaria a **ativo** ao concluir — reaparecendo no portal |
| B114 | F14 | **Só o gestor (quem altera o cadastro do veículo) libera o veículo pela manutenção**; o motorista conclui a dele, mas o veículo fica em manutenção até o gestor concluir ou liberar (achado da Fase 5) | o motorista liberar a que lançou | ele desfazia o "manutencao" posto à mão pelo gestor (criar em andamento + concluir) e saía pelo portal. Ele continua pondo em manutenção, como antes |
| B113 | F14 | **Só a transição mexe no veículo**: editar uma manutenção sem mudar o Status dela (o custo) não o põe nem tira da manutenção | recalcular o Status do veículo a cada gravação | recalcular re-prenderia o veículo que o gestor liberou à mão com a manutenção ainda em andamento |
| B115 | 327 | **O status da manutenção só aceita `agendada`, `em_andamento` e `concluida`** (aparados) ao criar e ao trocar; outro → 400 *"Status da manutenção inválido. Use agendada (Planejada), em_andamento (Em andamento) ou concluida (Concluída)."*, nada gravado. **O igual ao gravado passa** (uma manutenção antiga com outro texto continua editável sem trocar o status); vazio no criar = Concluída, vazio na edição mantém o gravado | (a) recusar também o igual ao gravado; (b) converter os textos antigos no boot; (c) a mensagem só com os nomes da tela | (a) travaria corrigir o custo de uma manutenção antiga; (b) não se sabe o que cada texto queria dizer (A10 os acha); (c) a recusa só chega a quem chama a API direto, que manda o código — a frase traz o código e o nome. Reversível: uma função só |
| B116 | 327 | **A tela mostra o status antigo fora da lista** como opção *"(texto) (fora da lista)"* com o aviso *"Status gravado fora da lista: "(texto)". Escolha Planejada, Em andamento ou Concluída; sem mexer, ele fica como está."*; escolher um da lista tira a opção antiga (para voltar, Cancelar) | (a) o select ficar em "Selecione..." (o de antes); (b) recusar abrir a edição | (a) escondia o valor real e parecia vazio; (b) travaria corrigir a linha. É o "aviso quando vier outro valor" da estimativa — a tela nunca manda outro valor, então o aviso é sobre o que **está gravado** |
| B117 | 328 | **O portal relê a lista de veículos ao tocar em Saída e ao voltar para a aba com a Saída aberta**; o formulário abre na hora com a lista que havia e troca quando a nova chega (falha de rede: fica a de antes). Se o veículo já escolhido entrou em manutenção ou sumiu da lista, a escolha zera com *"O veículo escolhido ficou indisponível (entrou em manutenção ou já saiu com outro motorista). Escolha outro."* | (a) reler a cada X segundos; (b) segurar o formulário até a lista chegar; (c) só reler, sem zerar a escolha | (a) pedidos o dia todo no celular, sem ganho sobre "ao abrir" e "ao voltar"; (b) a rede do pátio é lenta e o servidor confere no Salvar de qualquer jeito; (c) o motorista preencheria os 12 itens para levar a recusa no fim. Reversível: só tela |
| B118 | 356 | **C5: o botão "Novo Checklist" sai da tela Checklist Diário**; a rota da API (`POST /api/frotas/checklists`) **fica**. "Novo Checklist" não era item de menu nem endereço próprio — era o botão de criar da tela (uma janela). Os registros antigos continuam na lista, no Tratar pendência, nas Fotos e na planilha; o subtítulo diz *"Registros de saída, retorno e inspeção feitos pelo Portal do motorista"* | (a) trazer os 12 itens e as avarias para a tela do gestor; (b) apagar a rota da API | (a) duplicaria o portal, que já é o caminho completo; (b) irreversível para quem chama a API (e os testes da Etapa 1 a usam). Reversível: voltar o botão é tirar uma linha da configuração da tela |
| B119 | 356 | **C412: vale a revisão mais recente de cada veículo** — a manutenção com próxima revisão (km ou data) de data maior; no empate, a lançada por último. **A planejada perde para a feita**: uma revisão cadastrada com antecedência (Planejada) não cala o alerta da última feita; sem nenhuma feita, vale a planejada mais recente. Manutenção sem próxima revisão (uma corretiva) não entra na conta. Vale para o alerta e para o cartão *Manutenção vencida* | (a) a última lançada (pelo número, sem olhar a data); (b) só as concluídas; (c) a planejada mais nova também vale | (a) o lançamento atrasado de uma revisão antiga voltaria a valer; (b) a revisão "Em andamento" (o carro está na oficina) não contaria; (c) o alerta sumiria antes de o carro ir à oficina. Reversível: uma expressão só no servidor |
| B120 | 356 | **D13: o consumo de Meus registros é o mesmo cálculo da lista do gestor** — km/L o gravado; L/h calculado com o abastecimento anterior **da máquina**, mesmo que lançado por outro motorista ou pelo gestor; o formato também é o do gestor (*"Consumo: 10,00 km/L"*, *"2,50 L/h"*); sem consumo calculado (o primeiro abastecimento), a linha não aparece | (a) calcular só com os abastecimentos do próprio motorista; (b) mostrar *"Consumo: -"* | (a) daria um número diferente do que o gestor vê, para o mesmo abastecimento; (b) ruído no celular. Reversível: só leitura |
| B121 | 356 | **C22: toda resposta do Frota leva o perfil que o servidor aplicou** (cabeçalho), e a tela renova o usuário quando ele diverge do menu — **uma vez por perfil diferente**, em qualquer tela do Frota, sem recarregar. O Painel e o portal continuam com a comparação deles | (a) pedir o perfil ao servidor a cada troca de tela; (b) pôr o perfil no corpo das respostas | (a) um pedido a mais por tela, e nada muda entre uma troca e outra; (b) as listas são vetores — mudaria o formato de todas. Reversível: um passo no servidor e um ouvinte na tela |
| B122 | 357 | **B36 desfeita: as telas do gestor perguntam o km/horímetro menor ao CRIAR** (Abastecimentos, Viagens, Manutenções), com a mesma frase e o mesmo `code` do portal; **Confirmar mesmo assim** grava. Vale para quem chamar a rota do gestor, inclusive o motorista (a B37 também muda) | (a) manter sem pergunta (a B36 antiga); (b) perguntar só para o motorista | (a) um dígito errado do escritório passava calado para o km/L e para a revisão (pedido D10); (b) duas regras para a mesma tela. Reversível: uma opção por rota (`createOpcoes`) |
| B123 | 357 | **Editar (PUT) não pergunta** | perguntar também ao editar | corrigir uma linha antiga sempre teria leitura menor que a atual e perguntaria toda vez — a razão da B36 antiga continua valendo para a edição |
| B124 | 357 | **Na viagem vale a última leitura**: o km/horímetro do retorno, se veio; senão o da saída. Na manutenção, o km da manutenção (a **próxima revisão** é futura e não conta). No abastecimento, o km contra o km atual e o horímetro contra o horímetro atual, o km primeiro | conferir a saída e o retorno | uma viagem antiga concluída (saída 1500, retorno 1900, carro em 1800) é legítima e não deve perguntar; o que o carro "anda para trás" é a última leitura |
| B125 | 357 | **D12: alerta "Consumo baixo — PLACA" quando o L/h de um abastecimento fica abaixo de 50% do esperado** — uma função só (`consumoMaquinaAbaixoDoEsperado`, limiar `LIMIAR_CONSUMO_MAQUINA = 0.5`), abastecimentos dos últimos 60 dias (a janela do km/L), máquina ativa, severidade **médio**, um alerta por abastecimento. Sem o esperado, nada | (a) alertar também acima do esperado; (b) limiar de 70% ou 80%, como o km/L do carro; (c) um alerta só por máquina | (a) o pedido era o "muito abaixo" (horímetro ou litro digitado errado, combustível que não foi para a máquina); acima fica pendente; (b) o L/h da máquina varia muito com o serviço do dia — 50% só pega o absurdo; (c) mostra a data de cada um, como o alerta de km/L. Reversível: trocar uma constante |
| B126 | 357 | **O campo numérico do cadastro aceita casa decimal** (`step="any"`) no **Consumo esperado (L/h)** e também no **Consumo esperado (km/L)** | só no campo novo | sem isso o navegador recusava *4,5* no campo número; o km/L tinha o mesmo defeito (8,5 km/L era barrado). Reversível: um atributo |
| B44 | F3 (fechamento) | **Próxima etapa = relatórios fechados**: multas no período (A7), a máquina no relatório (horímetro e consumo em litros por hora) e a aba de multas na planilha | foto da avaria/cupom; seção 3 do formulário | deixa a feature 10 (Relatórios) 🟢 sem infraestrutura nova; foto exige anexo (guardar arquivo, tamanho, quem vê), que é etapa própria; a seção 3 depende da folha inteira |

### C — furos conhecidos em operação

- **C1 — "uma viagem em andamento por veículo" vale para um servidor só.** A regra é garantida por uma fila em memória (B13). Com o
  sistema rodando em **um** processo (como hoje), duas saídas simultâneas do mesmo carro não passam. Se um dia o servidor rodar em
  vários processos ao mesmo tempo, duas saídas no mesmo segundo podem abrir duas viagens. Mesma premissa da trava do almoxarifado.
- **C2 — ninguém recebia o perfil Consulta ou Motorista pela tela (resolvido na Etapa 2).** Até a Etapa 2, todo mundo com acesso
  ao Frota que não era administrador virava Motorista, e quem só acompanha a frota perdia o painel. Agora o gestor dá o perfil em
  **Frota → Perfis de acesso**. O conselho antigo de gravar o perfil direto no banco **não vale mais** — e um valor digitado com a caixa
  errada não vale como perfil (ver **A3**).
- **C3 — a seção 3 do formulário de papel ("Transmissão e itens específicos") não existe no sistema.** A imagem recebida está cortada
  no título dessa seção. O motorista que precisar registrar algo dela usa **Observações**.
- **C4 — viagem esquecida aberta trava o carro. Desde a Etapa 376 (2026-12-21, `b6243887`) o painel avisa depois de 24 horas** (B1856), com **Ver viagem**; a trava
  continua até alguém concluir. Se o motorista não registra o **Retorno**, o carro some da lista da **Saída** de todos
  (e quem tentar recebe *"Este veículo já está em uso (saída sem retorno)."*), e o motorista não consegue sair com outro carro
  (*"Você já tem uma saída sem retorno. Registre o retorno primeiro."*). O gestor resolve em **Frota → Viagens**: editar a viagem,
  pôr **KM retorno**, status **concluida**, salvar.
- **C5 — RESOLVIDO na Etapa 356 (2026-12-14, `513fbe8e`).** O botão **Novo Checklist** saiu da tela **Checklist Diário** (B118); os
  registros antigos continuam na lista e na planilha. *Dizia:* a tela antiga "Novo Checklist" do gestor continua com os 7 itens sim/não e sem avarias. Ela grava, aparece na lista e na
  planilha (com os 5 itens que têm par no papel), mas não tem os 12 itens nem avarias. O caminho completo é o portal.
- **C6 — km menor que o atual passava calado (resolvido na Etapa 3, A8).** No portal, um km menor que o do veículo agora **para e
  pergunta**; o motorista confirma ou corrige. Desde a Etapa 357 as telas do gestor também perguntam ao criar (B122); editar não pergunta (B123). Um km **confirmado** errado continua
  entrando no km/L pela ordem do km.
- **C7 — o motorista lia a lista de Documentos se digitasse o endereço (resolvido na Etapa 2).** Abrindo `/frota/documentos` à
  mão, ele via os documentos de todos os veículos, com valor. Agora a lista dele vem vazia (B32). Veículos continuam legíveis (sem dado
  pessoal); as outras listas só trazem o que é dele.
- **C8 — avisos com gênero trocado (corrigido no fechamento).** O portal mostrava *"Retorno registrada"*; agora mostra *"Retorno registrado"* (*"Saída registrada"* e *"Inspeção registrada"* não mudam).
- **C9 — dar e tirar o "administra o módulo Frota" apaga o Consulta.** Se alguém está como **Consulta** e o administrador marca, no
  cadastro de usuário, que ele administra o módulo Frota, ele vira administrador; ao desmarcar depois, ele **volta ao padrão
  (Motorista)**, não ao Consulta. Depois de tirar o administrador, confira em **Frota → Perfis de acesso** e dê o Consulta de novo.
- **C10 — superadmin com Consulta gravado de antes.** Um superadmin é administrador em tudo, então a tela não deixa mudar o perfil dele
  (409). Se um dia havia um Consulta gravado para ele, essa linha fica lá: quando ele deixar de ser superadmin, volta a ser Consulta, não
  Motorista.
- **C11 — desde a Etapa 356 o menu se acerta na resposta seguinte de qualquer tela do Frota** (B121): tirar o Administrador, o Consulta
  ou dar um perfil, a pessoa vê o menu novo assim que a tela dela fala com o servidor (abrir outra tela do Frota, Atualizar, Salvar),
  sem recarregar. *Dizia:* quem teve o perfil mudado vê o menu novo ao recarregar a página ou ao abrir o painel. O servidor aplica o perfil novo no
  **próximo pedido** (sem sair e entrar de novo). O menu e os botões que ela vê se acertam quando ela **recarrega a página** (F5), ou
  sozinhos quando ela abre **Frota** (o **Dashboard Frota** e o **Meu painel** percebem a mudança e renovam a tela — Fase5-2). Numa outra
  tela do Frota que já estava aberta, até lá, um botão que ela não pode mais usar responde *"Sem permissão para esta operação"*.
- **C12 — usuário oculto não aparece em Perfis de acesso.** A lista esconde os usuários marcados como ocultos (como no almoxarifado).
- **C13 — o gestor pode digitar horas no km de uma máquina.** Os formulários de Viagens e Abastecimentos têm os dois campos (B39). Horas
  no **KM** de uma máquina sobem o km dela e, no abastecimento, entram no km/L. Use **Horímetro … (máquina)** e deixe o KM vazio.
- **C14 — máquinas com horas no km de antes da Etapa 3.** O que o portal gravou antes continua no km (consulta **A4**).
- **C15 — RESOLVIDO na Etapa 11 (2026-11-30, `020e199c`, `51032062`).** Salvar o cadastro só grava o km/horímetro que o gestor mexeu;
  mexido sobre um número que mudou com o cadastro aberto avisa *"O KM atual deste veículo mudou para … km enquanto o cadastro estava
  aberto. Confira o número e salve de novo."* (B102). *Dizia:* salvar o cadastro do veículo regrava o km e o horímetro do formulário. Se
  um motorista lançou um número maior enquanto o gestor estava com o cadastro aberto, salvar o cadastro volta ao número que estava no
  formulário (e o portal passa a perguntar menos).
- **C16 — RESOLVIDO no portal na Etapa 380 (2026-12-21, `ae2986ee`): o km muito maior que o último pergunta** (mais de 2.000 km ou 200 h acima, **B1915**),
  com *"KM muito maior que o último registrado no veículo: … Confira o hodômetro antes de salvar."* e **Confirmar mesmo assim**. Continua valendo: se alguém
  **confirma** o número errado, o carro passa a ele e todo lançamento certo depois pergunta o menor; o gestor corrige o **KM Atual** em **Veículos**. As telas
  do escritório não fazem esta pergunta. *Dizia:* "O sistema não pergunta por número **muito maior** que o atual."
- **C17 — RESOLVIDO na Etapa 11 (2026-11-30, `020e199c`, `51032062`, `6210ba7d`).** O clique na miniatura (e no "+N") pede um endereço
  novo da foto na hora (B103); a miniatura que não carregou pede um novo, uma vez. Continua vencendo: o Ctrl+clique / "abrir em nova aba"
  (usa o endereço da lista). *Dizia:* a foto de uma tela aberta há mais de 2 horas não abre. O endereço de cada foto vence (B56). Na
  lista do gestor ou no Meus registros aberto desde cedo, clicar na miniatura abre uma página vazia. Recarregar a tela (F5, ou sair e
  entrar no painel) resolve.
- **C18 — muitas fotos na tela contam no limite de pedidos.** O sistema aceita 500 pedidos por endereço de rede a cada 15 minutos (a
  fábrica toda costuma sair pelo mesmo). Cada miniatura que aparece é um pedido. Por isso a lista do gestor mostra só a primeira foto de
  cada linha (B58); se alguém receber *"Muitas requisições. Tente novamente mais tarde."*, é este limite. Desde a Etapa 11, cada
  **clique** numa foto é mais um pedido (o endereço novo), e a miniatura vencida que não carregou custa até 3 (a imagem, o endereço novo,
  a imagem de novo) — uma vez só por miniatura.
- **C19 — RESOLVIDO na Etapa 376 (2026-12-21, `b6243887`, `38455801`): o botão Ver todos (N).** *Dizia:* o painel mostra só os 15 alertas mais graves. Sem a janela de 7 dias, as pendências não tratadas se acumulam e podem
  ficar fora dos 15 (atrás de documento e CNH vencidos). O cartão **Alertas ativos** conta todos; a lista **Checklist Diário** mostra
  todas as pendências, com o botão de tratar.
- **C20 — para corrigir o texto de um tratamento**, use **Desfazer tratamento** e trate de novo (não há editar).
- **C21 — a janela de fotos do gestor mostra o que a lista tinha quando ela abriu.** Se outra pessoa removeu uma foto nesse meio tempo, ela
  ainda aparece; ao tentar remover, *"Foto não encontrada"* e ela some da janela. A lista por trás só se atualiza ao **Fechar** (B75).
- **C22 — RESOLVIDO na Etapa 356 (2026-12-14, `62252d52`) para todas as telas do Frota** (B121): qualquer resposta do Frota leva o
  perfil do servidor e o menu renova sozinho, uma vez, quando ele mudou. Antes: **RESOLVIDO em 2026-10-29 (`1b5d087d`) para o Painel:** o Painel do Frota devolve o perfil de quem abre e, se mudou, renova o menu
  sozinho (ao abrir ou no Atualizar; com o Painel aberto há menos de 45 s, só no Atualizar). Nas outras telas do gestor continua o abaixo
  até abrir o Painel ou recarregar. *Dizia:* quem deixa de ser Administrador de Frota pela tela continua vendo o menu de administrador até recarregar a página. O servidor
  já recusa tudo no pedido seguinte (Perfis de acesso abre com *"Sem permissão para esta operação"*, salvar dá erro); só a tela demora a
  perceber, porque o painel responde normalmente a quem virou Consulta e nada manda renovar o usuário. Quem **vira** Administrador no
  portal vê o menu novo na hora (o portal percebe a diferença).
- **C24 — dar Administrador de Frota a quem não tem acesso ao módulo Frota grava, mas não abre o módulo para ele.** O acesso ao módulo
  continua no cadastro de usuário (D7 vale também para o Administrador). Confira a permissão de módulo antes.
- **C25 — uma linha "Administrador de Frota" gravada à parte (sem a marca no cadastro de usuário, herança antiga) também dá e tira
  Administrador pela tela.** A tela já não cria essas linhas; o banco de produção nunca usou o módulo (0 linhas). Se aparecer alguém
  assim, escolha o perfil dele de novo na tela.
- **C26 — dois administradores podem tirar um ao outro ao mesmo tempo** e o módulo fica sem administrador de módulo; o administrador do
  sistema continua com acesso total e dá de novo.
- **C23 — o motorista que digitar o endereço `/frota/destinos` na mão vê os botões Novo/Editar/Excluir**: Novo funciona (ele pode cadastrar
  destino), Editar e Excluir dão *"Sem permissão para esta operação"*. O item não está no menu dele; ele cadastra pelo "+ Novo destino" da
  saída.

- **C27 — destino desativado no mesmo instante em que uma viagem é salva com ele** pode ficar gravado na viagem (a fila serializa só as
  viagens, não o cadastro de destinos). O efeito é o mesmo de desativar um segundo depois: a viagem guarda o nome; nada se perde.
- **C28 — RESOLVIDO na Etapa 12 (2026-11-30, `34270890`, `d91bd389`).** O CEP sem 8 números sai da linha da origem, e o campo **CEP** de
  Configurações → Empresa aceita só números, formata (00000-000) e avisa *"CEP incompleto: digite os 8 números."* (B108). *Dizia:* o CEP
  da empresa em Configurações aparece como foi digitado se não tiver 8 números ("CEP 123" sai assim na linha da origem). Com 8 números,
  sai com traço.
- **C31 — uma manutenção esquecida "Em andamento" segura o veículo** (Etapa 14). Antes desta etapa, concluir não liberava, e o gestor
  liberava o veículo à mão — deixando a manutenção **Em andamento**. Uma manutenção nova desse veículo, quando concluída, não o libera
  (a esquecida ainda está em andamento) e aparece *"O veículo (placa) continua em manutenção: há outra manutenção em andamento dele."*.
  Para arrumar: na lista de **Manutenções**, a coluna **Status** mostra a esquecida; edite para **Concluída**. A consulta A9 acha as
  esquecidas antes do deploy.
- **C30 — o CEP da empresa gravado torto antes da Etapa 12 continua assim no pedido de compra** (o Compras monta o endereço da empresa
  com o CEP como está). A Frota já não mostra; Configurações mostra o aviso. Para arrumar: em **Configurações → Empresa**, apague o CEP e
  digite os 8 números.
- **C29 — RESOLVIDO na Etapa 13 (2026-12-01, `f3f622ef`, `4b28a337`).** Salvar o cadastro só grava o Status que o gestor **mexeu**; o
  mexido sobre um Status que mudou com a janela aberta avisa *"O status deste veículo mudou para Manutenção enquanto o cadastro estava
  aberto. Confira e salve de novo."* e não grava nada (B109). *Dizia:* salvar o cadastro do veículo ainda regrava o Status do formulário
  (achado da revisão da Etapa 11; já era assim antes). Uma manutenção **em andamento** lançada com o cadastro aberto põe o veículo em
  **manutencao**; salvar o cadastro (só trocando a cor) o volta a **ativo**.
- **C32 — o menu muda na resposta seguinte, não no mesmo instante** (Etapa 356). Se a pessoa está com uma tela do Frota parada, o menu
  velho fica até ela clicar em algo que fale com o servidor (outra tela do Frota, Atualizar, Salvar). Um item que ela não pode mais usar
  responde *"Sem permissão para esta operação"* — e essa própria resposta já acerta o menu. Telas fora do Frota não acertam o menu do
  Frota.
- **C33 — editar uma linha pelo gestor grava qualquer km, sem pergunta** (Etapa 357, B123). Corrigir um número antigo para outro
  número errado passa calado, como antes. A pergunta é só ao criar.
- **C34 — RESOLVIDO na Etapa 376 (2026-12-21, `b6243887`): o alerta Consumo alto** (B1858). Continua valendo que sem o esperado não há alerta. *Dizia:* o alerta de consumo baixo da máquina só olha para baixo (Etapa 357, B125). Um L/h muito **acima** do esperado (vazamento,
  combustível desviado) não alerta. E só vale com o **Consumo esperado (L/h)** preenchido no cadastro: sem ele, nada.

### D — limitações declaradas (cortes de escopo)

- **D19 — destino sem mapa, distância ou rota** (Etapa 9): o endereço é texto estruturado; a planilha continua com o **nome** do destino,
- **D20 — o "manutencao" posto à mão sai ao concluir** (Etapa 14): o sistema não distingue o Status que o gestor pôs à mão do que a
  manutenção pôs; o gestor concluir a última em andamento do veículo o devolve a ativo (o motorista não libera — B114). Quem quer o carro parado depois da oficina troca o Status
  de novo.
- **D21 — RESOLVIDA na Etapa 327 (2026-12-10, `c3cf0193`).** O status da manutenção só aceita os três da lista ao criar e ao trocar
  (B115); o antigo fora da lista aparece na tela com aviso (B116). *Dizia:* "o status da manutenção é texto livre fora da tela: a tela
  oferece Planejada, Em andamento e Concluída; uma chamada direta com outro valor grava, e ele conta como 'não em andamento'."
- **D22 — RESOLVIDA na Etapa 328 (2026-12-10, `7adddbca`).** Abrir a Saída e voltar para a aba com ela aberta releem a lista de
  veículos (B117). Continua: com a aba aberta e à vista, a lista não muda sozinha (o Salvar recusa e relê); o painel do gestor tem o
  atraso de até 30 segundos de sempre. *Dizia:* "o portal não se atualiza sozinho: o motorista com a Saída aberta antes da conclusão vê
  o carro indisponível até voltar e abrir de novo."
  sem o endereço; a origem não é cadastro de endereço (vem de Configurações → Empresa).

- **D1 — sem foto (resolvido na Etapa 5).** *Dizia: "sem foto nem anexo. Nem da avaria, nem do cupom do abastecimento"* — o portal tem
  **Tirar foto** no registro e no abastecimento, e o gestor vê na lista.
- **D2 — mapa de avarias é lista, não desenho** (B5): o motorista escolhe *onde* (lado esquerdo, lado direito, em cima, frente,
  traseira), *o que é* (risco, amassado, trinca, quebrado, outro) e uma descrição opcional.
- **D3 — A7 e a aba de multas (resolvidos na Etapa 4).** *Dizia: "o relatório de custo por veículo não filtra multas pelo período; a
  planilha não tem aba de multas"* — deixou de ser verdade: multas pela data da infração (B45, B46) e aba **Multas** no fim.
- **D4 — A10: máquina por horímetro (resolvido na Etapa 3).** O portal pedia "KM atual" para qualquer veículo e gravava como km; agora a
  máquina por horímetro pede **Horímetro atual** e grava em horas (sobe o horímetro, não toca no km).
- **D5 — sem apelido V01/C01** (B7): o veículo é identificado pela placa.
- **D6 — o motorista não corrige nem apaga o que lançou pelo portal.** "Meus registros" é só leitura; correção é com o gestor, nas telas
  de cadastro.
- **D7 — dar um perfil não dá acesso ao módulo.** Perfis de acesso lista todos os usuários ativos (B27). Dar **Consulta** a quem não tem o
  módulo **Frota** no cadastro de usuário não abre nada: o acesso ao módulo continua sendo dado lá.
- **D8 — sem registro de quem mudou o perfil** (B26): só a data da última mudança fica guardada.
- **D9 — consumo da máquina (resolvido na Etapa 4, menos o alerta).** *Dizia: "o abastecimento em horas fica sem litros por hora; o
  relatório de consumo e o alerta de consumo baixo não olham a máquina"* — o litros por hora existe (lista, relatório, planilha); o
  **alerta** da máquina veio na Etapa 357 (D12).
- **D10 — RESOLVIDA na Etapa 357 (2026-12-14, `83078b2f` servidor, `57eb42bf` tela).** Criar abastecimento, viagem ou manutenção pela
  tela do gestor com km/horímetro menor que o atual mostra o aviso e o **Confirmar mesmo assim** (B122). *Dizia:* a pergunta do km menor
  é só do portal (B36, B37). As rotas e telas do gestor gravam qualquer km. Editar continua sem pergunta (C33).
- **D11 — custo por veículo só com o km (resolvido na Etapa 4).** A coluna virou **KM / Horímetro** (*"125 h"* na máquina).
- **D12 — RESOLVIDA na Etapa 357 (2026-12-14, `ced43dbc` servidor, `16e7d00b` tela).** O cadastro do veículo tem **Consumo esperado
  (L/h, máquina)**; com ele preenchido, o painel mostra *"Consumo baixo — PLACA"* para o abastecimento com L/h abaixo de 50% do
  esperado (B125). *Dizia:* sem alerta de consumo baixo da máquina. O alerta compara km/L com o "consumo esperado (km/L)" do cadastro;
  não existe "consumo esperado em L/h". Pôr é um campo no cadastro e um ramo no alerta.
- **D13 — RESOLVIDA na Etapa 356 (2026-12-14, `826ca7d0`).** Cada abastecimento de **Meus registros** mostra *"Consumo: 10,00 km/L"*
  (carro) ou *"Consumo: 2,50 L/h"* (máquina), o mesmo número da lista do gestor (B120). *Dizia:* "Meus registros" do motorista não
  mostra consumo (nem km/L, nem L/h). Só o gestor e o Consulta veem consumo.
- **D14 — o gestor não removia uma foto pela lista (resolvido na Etapa 7).** *Dizia: "Remove o motorista, em Meus registros; ou o gestor
  exclui o lançamento inteiro"* — desde a Etapa 7 o gestor tem **Remover foto** na coluna **Fotos** de **Checklist Diário** e
  **Abastecimentos** (B74, B75). Continua fora: saber **quem** removeu (sem trilha).
- **D15 — a foto é do registro, não de cada avaria.** Um registro com duas avarias tem até 3 fotos no total, sem dizer qual é de qual.
  A tela antiga **Novo Checklist** e o formulário de abastecimento do gestor não mandam foto; a planilha e os relatórios não levam foto.
- **D16 — o tratamento é do registro inteiro**: um registro com falha nos freios e uma avaria é tratado de uma vez, com um texto só.
- **D17 — sem histórico de tratamentos** (B67): fica só o último; desfazer apaga.
- **D18 — o motorista não é avisado** quando a pendência dele é tratada: ele vê ao abrir **Meus registros**.

### E — verificações não executadas e regras não confirmadas

- **E1 — o rodapé fixo do formulário (botões Voltar/Salvar e "Faltam N de 12 itens") não foi conferido num celular de verdade.** Ele está
  marcado para ficar grudado no fim da tela ao rolar; os testes automáticos não medem isso.
- **E2 — o teste manual no navegador não foi feito por quem escreveu este fechamento.** O roteiro do guia
  ([`README.md`](README.md#roteiro-de-teste-manual-portal-do-motorista)) foi escrito lendo o código e as mensagens literais; ninguém o
  percorreu clicando. Faça antes de apresentar.
- **E3 — verificação final da Etapa 1, rodada em 2026-10-23 na ponta da etapa:** `npm run test:api` **547/547 arquivos OK**; `test:almoxarifado` **44/44**; `test:validation` **4/4**; `test:safealter` **3/3**; `test:sqlite` **16/16**; tela **191 suítes, 2578/2578 testes**; `build` com `CI=true` **compilou sem aviso**. Depois disso só mudou o texto do aviso do retorno (C8), e os testes do Frota na tela foram rodados de novo: **37/37**. Os testes do Frota no servidor: 9 arquivos, **82 passaram, 0 falharam**.
- **E4 — o roteiro da Etapa 2 não foi percorrido clicando no navegador** por quem escreveu este fechamento. Foi escrito lendo o código e as
  mensagens; o servidor de verdade foi exercitado por um revisor (login real, pasta de dados vazia), e as telas pelos testes
  automáticos. Faça o roteiro do guia antes de apresentar.
- **E5 — `role` "Admin" com maiúscula (resolvido na Etapa 3, B42).** *O texto abaixo era verdade até a Etapa 2:* o servidor do Frota só
  reconhecia o administrador do sistema escrito `admin` (minúsculo); o menu da tela ignorava a caixa. Um usuário gravado como `Admin` (a API de usuários aceita; a tela de usuários grava minúsculo) é Motorista no
  servidor e vê o menu de administrador na tela (e leva *"Sem permissão para esta operação"* ao usar). No banco local, medido: só `admin`
  e `usuario`. Para conferir em produção: `SELECT id, nome, role FROM usuarios WHERE role <> lower(role);`.
- **E6 — perfil fora da lista na tela.** Desde a Fase 5 o servidor lê esse usuário como Motorista (B33), mas o menu da tela dele ainda
  é o do gestor (as telas abrem vazias ou respondem *"Sem permissão para esta operação"*). Só se chega a isso gravando por SQL (ver **A3**).
- **E7 — verificação final da Etapa 2, rodada em 2026-10-23 na ponta da etapa (depois de `805aaa3c`):** `npm run test:api` **549/549
  arquivos OK**; `test:almoxarifado` **44/44**; `test:validation` **4/4**; `test:safealter` **3/3**; `test:sqlite` **16/16**; tela **193
  suítes, 2605/2605 testes**; `build` com `CI=true` **compilou sem aviso** ("Compiled successfully."). Frota no servidor: 11 arquivos,
  **102 passaram, 0 falharam** (`frotasPerfis` 17, `frotasPerfisIdaEVolta` 3); Frota na tela: 7 arquivos, **64/64**.
- **E8 — o almoxarifado tem a mesma comparação exata do `role`** (`=== 'admin'` em `services/almoxarifado/permissions.js`). Um "Admin"
  maiúsculo é administrador do sistema e não é administrador do almoxarifado. Fora do Frota; não mexido (o almoxarifado está pausado).
- **E9 — o roteiro da Etapa 3 não foi percorrido clicando no navegador** por quem escreveu este fechamento. Foi escrito lendo o código e
  as mensagens; as telas foram exercitadas pelos testes automáticos e o servidor por um revisor com sondas. Faça o roteiro do guia
  (*"Roteiro de teste manual (km e horímetro)"*) antes de apresentar.
- **E11 — RESOLVIDO na Etapa 12 (2026-11-30, `34270890`):** o km das telas do gestor recusa texto e negativo com *"KM inválido"*, nada
  gravado (B105, B106). *Dizia:* **o km das telas do gestor aceita texto torto desde a Etapa 1.** `"130,5"` ou `"abc"` em **KM** (abastecimento, viagem) viram
  "não é número" e o km fica vazio, sem erro. O horímetro passou a recusar (*"Horímetro inválido"*, Fase 5 da Etapa 3); o km não foi
  mexido para não mudar o comportamento da Etapa 1 nesta etapa. O formulário manda número, então só chega por chamada direta à API.
- **E12 — verificação final da Etapa 3, rodada em 2026-10-23 na ponta da etapa (depois de `a7427207`):** `npm run test:api` **551/551 arquivos OK**; `test:almoxarifado` **44/44**; `test:validation` **4/4**; `test:safealter` **3/3**; `test:sqlite` **16/16**; tela **196 suítes, 2637/2637 testes**; `build` com `CI=true` **"Compiled successfully."**. Frota no servidor: 13 arquivos, **136 passaram, 0 falharam**; Frota na tela: 10 arquivos, **96/96**. Numa rodada anterior
  (interrompida, código de antes da Fase 5) dois arquivos de fora do Frota caíram com `connect EADDRINUSE` (porta efêmera ocupada com
  revisores rodando sondas em paralelo); na rodada final, sem eles, 551/551.
- **E13 — verificação final da Etapa 4, rodada em 2026-10-23 na ponta da etapa (depois de `bcb498a0`):** `npm run test:api` **553/553 arquivos OK**; `test:almoxarifado` **44/44**; `test:validation` **4/4**; `test:safealter` **3/3**; `test:sqlite` **16/16**; tela **197 suítes, 2654/2654 testes**; `build` com `CI=true` **"Compiled successfully."**. Frota no servidor: 15 arquivos `frotas*`, **152 passaram, 0 falharam** (+ `vencimentosFrotasFinanceiroNoDiaLocal` 17/17); Frota na tela: 11 arquivos, **113/113**. A suíte `test:api` rodou sozinha, depois que os revisores terminaram.
- **E14 — o roteiro da Etapa 4 não foi percorrido clicando no navegador** por quem escreveu este fechamento. Foi escrito lendo o código e
  os textos da tela; a tela foi exercitada pelos testes automáticos e o servidor por um revisor com sondas. Faça o roteiro do guia
  (*"Roteiro de teste manual (relatórios)"*) antes de apresentar.
- **E15 — RESOLVIDO na Etapa 12 (2026-11-30, `34270890`, `d91bd389`):** data torta e período invertido são recusados com mensagem
  (B107). *Dizia:* **data do período fora do formato.** A tela manda só datas do calendário (`AAAA-MM-DD`). Uma data torta por chamada direta à
  API (`?data_inicio=outubro`) não é recusada: compara como texto e o resultado sai vazio ou inteiro. Datas invertidas (início depois
  do fim) dão tabelas vazias, e o texto do período mostra as duas como foram digitadas.
- **E16 — o roteiro da Etapa 5 não foi percorrido clicando no navegador, nem num celular de verdade** por quem escreveu este
  fechamento. A câmera (`capture`), a redução da foto, o HEIC do iPhone e a rotação da foto em Android antigo não foram conferidos num
  aparelho; o servidor de verdade foi exercitado por um revisor (pasta de dados vazia, ataques de tipo, tamanho, caminho e assinatura) e
  as telas pelos testes automáticos. Faça o roteiro do guia (*"Roteiro de teste manual (fotos)"*) num celular antes de apresentar.
- **E17 — dá para saber se um lançamento ou uma foto existe.** Mandar foto num registro de outro motorista responde *"Você só pode
  alterar os seus próprios registros"*; num número que não existe, *"Registro não encontrado"*. Revela só que o número existe (os
  números são sequenciais), não o conteúdo — é a mesma ordem das outras telas do Frota. Achado da revisão; mantido.
- **E18 — atrás de um proxy (nginx, Coolify) com limite de tamanho menor que 10 MB**, a recusa da foto grande pode chegar como página do
  proxy, e a tela mostraria o aviso genérico de internet. Não medido (a foto sobe reduzida, então só a que não pôde ser reduzida chega
  perto do limite).
- **E19 — verificação final da Etapa 5, rodada em 2026-10-23 na ponta da etapa (depois de `ab234a44`), sem revisores rodando:** `npm run test:api` **555/555 arquivos OK**; `test:almoxarifado` **44/44**; `test:validation` **4/4**; `test:safealter` **3/3**; `test:sqlite` **16/16**; tela **198 suítes, 2687/2687 testes**; `build` com `CI=true` **"Compiled successfully."**. Frota no servidor: 17 arquivos `frotas*`, **173 passaram, 0 falharam**; Frota na tela: 12 suítes, **146/146**. As duas primeiras rodadas do `test:api` deram 548/555 e 554/555 (réguas de fonte de fora do Frota: caminho literal no `app.use` e o inventário das pastas de `/api/uploads`) — corrigidas em `e755ce7e` e `ab234a44`.
- **E20 — o roteiro da Etapa 6 não foi percorrido clicando no navegador** por quem escreveu este fechamento. Foi escrito lendo o código e
  os textos; o servidor de verdade foi exercitado por um revisor (pasta de dados vazia, perfis, corridas, cache do painel) e as telas pelos
  testes automáticos. Faça o roteiro do guia (*"Roteiro de teste manual (tratar a pendência)"*) antes de apresentar.
- **E21 — o limite de 1.000 do texto do tratamento conta como o navegador conta**: um emoji vale 2. A tela e o servidor contam igual (a
  caixa de texto para de aceitar no mesmo ponto em que o servidor recusaria).
- **E22 — Verificação final da Etapa 6, rodada em 2026-10-23 na ponta da etapa (depois de `8fa7ece2`), sozinha (sem revisores com servidor ativo):** `npm run test:api` **557/557 arquivos OK**; `test:almoxarifado` **44/44**; `test:validation` **4/4**; `test:safealter` **3/3**; `test:sqlite` **16/16**; tela **199 suítes, 2711/2711 testes**; `build` com `CI=true` **"Compiled successfully."**. Frota no servidor: 19 arquivos `frotas*`, **197 passaram, 0 falharam** (`frotasPendencia` 22, `frotasPendenciaIntegracao` 2); Frota na tela: 13 suítes, **170/170** (`FrotasPendencia` 24). Uma rodada antes, logo depois da T1: 556/556.
- **E23 — o roteiro da Etapa 7 não foi percorrido clicando no navegador** por quem escreveu este fechamento (o banco local tem 0 veículos).
  Foi escrito lendo o código e os testes de tela, que simulam o servidor (os textos literais e o recarregar são conferidos neles).
- **E24 — verificação final da Etapa 7, rodada em 2026-10-28 depois de `7bfcec6e`, sozinha:** `npm run test:api` **557/557 arquivos OK**
  (nada em `server/` mudou); `test:almoxarifado` **44/44**; `test:validation` **4/4**; `test:safealter` **3/3**; `test:sqlite` **16/16**;
  tela **200 suítes, 2725/2725 testes**; `build` com `CI=true` **"Compiled successfully."**. Frota na tela: 14 suítes, **184/184**
  (`FrotasRemoverFotoGestor` 14). Controle positivo: 8 sabotagens, cada uma derrubou a asserção que a nomeia.
- **E26 — verificação final da Etapa 8, rodada em 2026-10-28 depois de `a1afa278`, sozinha:** `npm run test:api` **562/562 arquivos OK**;
  `test:almoxarifado` **44/44**; `test:validation` **4/4**; `test:safealter` **3/3**; `test:sqlite` **16/16**; tela **202 suítes,
  2774/2774**; `build` com `CI=true` **"Compiled successfully."**. Frota: servidor 24 arquivos, 251 cenários; tela 16 suítes, 233/233.
  Controle positivo em cada galho e na Fase 5 (cada sabotagem derrubou a asserção que a nomeia).
- **E25 — o roteiro da Etapa 8 (guia, "Roteiro de teste manual (Etapa 8…)") não foi clicado num navegador.** Foi escrito lendo o
  código e os testes de tela, que simulam o servidor. O caminho servidor inteiro foi provado pela rota com login real
  (`frotasEtapa8Integracao`). O "+ Novo destino" e o campo de condutor não foram vistos num celular de verdade.
- **E27 — verificação final da Etapa 9, rodada em 2026-10-29 depois de `70e9aa76`, sozinha:** `npm run test:api` **565/565 arquivos OK**;
  `test:almoxarifado` **44/44**; `test:validation` **4/4**; `test:safealter` **3/3**; `test:sqlite` **16/16**; tela **204 suítes,
  2818/2818**; `build` com `CI=true` **"Compiled successfully."**. Controle positivo em cada parte (servidor 9, tela 8, integração 2,
  Fase 5 com teste vermelho antes da correção); a revisão de força dos testes rodou 50 sabotagens e achou 2 que passavam (corrigidas).
- **E28 — o roteiro da Etapa 9 (guia, "Roteiro de teste manual (Etapa 9…)") não foi clicado num navegador**, e a busca de CEP **não foi
  feita contra o correio de verdade** nesta etapa (os testes simulam a resposta; o serviço de CEP é o mesmo do cadastro de fornecedor,
  em uso desde as Compras). O Enter do bloco "+ Novo destino" não foi visto num celular de verdade (o "Ir" do teclado).
- **E10 — o teclado do celular no campo de horímetro** (`inputMode="decimal"`, com vírgula ou ponto conforme o aparelho) não foi
  conferido num celular de verdade.
- **E29 — o roteiro da Etapa 11 (guia, "Roteiro de teste manual (Etapa 11…)") não foi clicado num navegador.** O servidor foi provado
  pela rota (portal → cadastro → aviso → salvar de novo; foto com o relógio adiantado 3 horas) e as telas pelos testes automáticos, que
  simulam o servidor. A aba nova aberta antes do pedido não foi vista num celular de verdade (navegadores de celular podem tratar a aba
  em branco de outro jeito).
- **E30 — verificação final da Etapa 11, rodada em 2026-11-30 depois de `6210ba7d`, sozinha:** `npm run test:api` **693/697 arquivos OK**
  (as 4 que falham são de propostas e listas, de outra frente, e já falhavam antes desta etapa); `test:almoxarifado` **44/44**;
  `test:validation` **4/4**; `test:safealter` **3/3**; `test:sqlite` **16/16**; tela **267 suítes, 3480/3480**; `build` com `CI=true`
  **"Compiled successfully."**. Controle positivo: servidor 3 sabotagens, tela 5 — cada uma derrubou o cenário que a nomeia.
- **E31 — o roteiro da Etapa 12 (guia, "Roteiro de teste manual (Etapa 12…)") não foi clicado num navegador.** O servidor foi
  provado pela rota e pelo serviço; as telas (Relatórios e Configurações) pelos testes automáticos, que simulam o servidor. O teclado
  numérico do campo CEP de Configurações não foi visto num celular.
- **E32 — verificação final da Etapa 12, rodada em 2026-11-30/12-01, cada suíte sozinha:** `npm run test:api` **696/700 arquivos OK** (rodado sozinho, depois de `693d7289`) — as 4 que falham são as aceitas, de outra frente (`propostaBilingueTemplate`, `propostaPdfExigeLogin`, `listasNotificacoesPortao`, `propostaModeloPortao`); `test:almoxarifado` **44/44**, `test:validation` **4/4**, `test:safealter` **3/3**, `test:sqlite` **16/16** (rodados depois de `d91bd389`; a `693d7289` só mexe no Frota); tela **269 suítes, 3486/3486** (sozinha, depois de `693d7289`); `build` com `CI=true` **"Compiled successfully."**. Etapa: servidor `frotasKmDatasECep` **17/17**; os 30 arquivos de Frota do servidor saem com 0; tela `FrotasEtapa12` **3/3**, `Configuracoes.cep` **3/3**. Controle positivo: servidor 13 sabotagens, tela 8 — todas vermelhas no cenário que as nomeia.
- **E33 — o roteiro da Etapa 13 (guia, "Roteiro de teste manual (Etapa 13…)") não foi clicado num navegador.** O servidor foi provado
  pela rota (o motorista lança a manutenção → o gestor salva a cor → muda o Status → aviso → salva de novo) e pelo serviço (gancho no
  meio da gravação); a tela pelos testes automáticos, que simulam o servidor.
- **E35 — o roteiro da Etapa 14 (guia, "Roteiro de teste manual (Etapa 14…)") não foi clicado num navegador.** O servidor foi provado
  pela rota (gestor lança → portal recusa a saída → gestor conclui → a saída passa; o motorista não libera; formulário velho → 409) e com
  gancho entre a leitura e a gravação; a tela pelos testes automáticos, que simulam o servidor.
- **E36 — verificação final da Etapa 14, rodada em 2026-12-01 depois de `c36ea96c`, cada suíte sozinha:** `npm run test:api` **717/721
  arquivos OK** — as 4 que falham são as aceitas, de outra frente (`propostaBilingueTemplate`, `propostaPdfExigeLogin`,
  `listasNotificacoesPortao`, `propostaModeloPortao`); `test:almoxarifado` **44/44**, `test:validation` **4/4**, `test:safealter` **3/3**,
  `test:sqlite` **16/16**; tela **287 suítes, 3626/3626**; `build` com `CI=true` **"Compiled successfully."**. Etapa: servidor
  `frotasFimDaManutencao` **19/19**; tela `FrotasEtapa14` **7/7**. Controle positivo: servidor 13 sabotagens (12 vermelhas; 1
  inalcançável, declarada), tela 11, todas vermelhas.
- **E34 — verificação final da Etapa 13, rodada em 2026-12-01 depois de `e72122c3`, cada suíte sozinha:** `npm run test:api` **697/701
  arquivos OK** — as 4 que falham são as aceitas, de outra frente (`propostaBilingueTemplate`, `propostaPdfExigeLogin`,
  `listasNotificacoesPortao`, `propostaModeloPortao`); tela **270 suítes, 3490/3490**; `build` com `CI=true` **"Compiled successfully."**.
  `test:almoxarifado`, `test:validation`, `test:safealter` e `test:sqlite` **não foram rodados** (a etapa só mexe no Frota; os 32 arquivos
  de Frota do servidor saem com 0). Etapa: servidor `frotasStatusDoCadastro` **20/20**; tela `FrotasEtapa13` **4/4**. Controle positivo:
  servidor 12 + 4 (Fase 5) sabotagens, tela 5 — todas vermelhas no cenário que as nomeia.

---
- **E37 — o roteiro da Etapa 356 (guia, "Roteiro de teste manual (Etapa 356…)") não foi clicado num navegador.** Foi escrito lendo o
  código e as mensagens; os testes automáticos cobrem cada regra (servidor e tela), não o clique. Faça antes de apresentar.
- **E38 — o roteiro da Etapa 357 (guia, "Roteiro de teste manual (Etapa 357…)") não foi clicado num navegador.** Mesma razão da E37:
  os testes cobrem cada regra pela rota e pela tela, não o clique.
- **E39 — verificação final das Etapas 356 e 357:** ver a seção da Etapa 357 ("Verificação"). `test:validation`, `test:safealter` e
  `test:sqlite` não foram rodados (as duas etapas só mexem no Frota e no menu).

## Etapa 1 — Portal do motorista (2026-10-23)

Hoje o motorista preenche um formulário de papel a cada saída, retorno ou inspeção, e alguém do escritório passa tudo a limpo numa
planilha de Excel. Agora o motorista entra no sistema pelo celular, toca em **Saída**, **Retorno**, **Inspeção** ou **Abastecimento**
e preenche **o mesmo formulário do papel** — KM, horário, combustível, os 12 itens (OK / N/A / Falha) e as avarias. A saída abre a
viagem, o retorno fecha e calcula o km rodado. Se ele marca uma Falha ou uma avaria, o gestor vê um alerta no painel. O motorista só vê
o que é dele: nem CPF dos colegas, nem custos da frota. E o gestor aperta **Exportar planilha** e recebe um Excel com as mesmas abas da
planilha de hoje, já preenchidas. É a troca do "papel + digitar de novo" por "preenche uma vez, sai pronto".

De quebra, a etapa corrigiu os defeitos que o portal exporia no primeiro dia: o consumo (km/L) que sumia ao editar um abastecimento ou
ao lançar um atrasado, o checklist sem itens que saía aprovado, a viagem concluída que podia ser "aprovada" de novo, e o km de volta
menor que o de ida virando km rodado negativo.

### Antes → Agora

| Antes | Agora |
|---|---|
| O motorista entrava nas mesmas telas do gestor (tabelas com os dados de todos, menu inteiro) | O motorista tem **Meu painel**: botões grandes Saída / Retorno / Inspeção / Abastecimento e a lista "Meus registros". O menu dele mostra só **Meu painel**, **Solicitar Material** e **Minhas Requisições**; abrir **Frota** leva direto ao painel dele |
| O motorista cadastrado não era ligado ao login | No cadastro do motorista há **Usuário de acesso (portal do motorista)**; um usuário só pode estar em **um** motorista ativo |
| Checklist com 7 itens sim/não (pneus, óleo, luzes, freios, extintor, documentos, limpeza) | No portal, os **12 itens do papel**, cada um **OK / N/A / Falha**, mais combustível (Vazio, ¼, ½, ¾, Cheio), KM, horário e a lista de avarias |
| Situação do checklist: aprovado sim/não | Três situações, como na planilha: **OK**, **PENDÊNCIA** (alguma Falha ou avaria), **INCOMPLETO** (faltou item) |
| Checklist sem nenhum item enviado saía **aprovado** (A3) | Sai **INCOMPLETO** (não aprovado) |
| Viagem e checklist eram coisas separadas | **Saída** grava o registro **e** abre a viagem (em andamento); **Retorno** grava o registro e fecha a viagem, com km rodado |
| Nada impedia duas viagens abertas para o mesmo carro | **Uma** viagem em andamento por veículo e por motorista |
| km de volta menor que o de ida gravava km rodado negativo (A5) | Recusado, no portal e na tela de Viagens: *"KM do retorno (10000) menor que o KM da saída (10050). Confira o hodômetro."* |
| Volta com data/hora antes da saída era aceita | Recusada: *"Data/hora do retorno anterior à saída (2026-10-23 08:00)."* |
| "Aprovar" funcionava em viagem de qualquer status, até concluída (A4) | Só viagem **solicitada**: *"Só é possível aprovar viagem solicitada"*. O motorista não aprova nem cancela a própria viagem |
| Falha no checklist não avisava ninguém | Alerta **"Checklist com pendência — placa"** no painel do gestor por 7 dias, com o que falhou e quem registrou (*desde a Etapa 6, fica até o gestor tratar — B61*) |
| Editar um abastecimento (até só a observação) apagava o km/L (A1) | O km/L é refeito pela mesma conta e não some |
| Abastecimento lançado atrasado ficava sem km/L e não refazia o seguinte (A2) | O km/L conta do abastecimento **anterior em km** do mesmo carro; lançar, editar ou apagar refaz o do **seguinte** |
| Editar litros ou valor de um abastecimento mantinha o preço por litro antigo | O preço por litro é refeito (valor ÷ litros) |
| Motorista lia CPF/CNH dos colegas, custos e lançamentos de todos, e editava o lançamento de outro (A6) | Motorista só vê e só altera o que é dele; painel, alertas, multas e documentos são do gestor |
| Nada saía em Excel | **Exportar planilha** (no painel e em Relatórios): 6 abas no formato da planilha da empresa |
| Os testes antigos do Frota não rodavam na suíte (A9) | Rodam com o resto, mais 8 arquivos novos de teste do Frota |

### As regras, com o cenário exato

**Preparação (gestor).** Entre como administrador. Em **Frota → Veículos → Novo Veículo**: placa `ABC1D23`, tipo Caminhonete, medição
Quilometragem, km 10000. Em **Frota → Motoristas → Novo Motorista**: nome *Ana Teste*, e em **Usuário de acesso (portal do motorista)**
escolha um usuário de teste (vamos chamá-lo de *ana*) que tenha acesso ao módulo **Frota** e **não** seja administrador. Salvar.

**1. Sem vínculo, o portal avisa e não grava.** Entre com um usuário que tem acesso ao Frota, não é administrador e **não** está ligado a
motorista nenhum. Abra **Frota**: cai em **Meu painel** com *"Seu usuário não está ligado a um motorista. Peça ao gestor da frota para
fazer o vínculo."*. Nenhum botão de registro aparece. (O administrador que abrir **Portal do motorista** sem estar ligado vê o mesmo aviso.)

**2. Um usuário, um motorista.** Como gestor, crie outro motorista e escolha o mesmo usuário *ana*. A lista mostra *ana* com
"(ligado a Ana Teste)"; ao salvar: *"Este usuário já está ligado ao motorista Ana Teste"*. Para desfazer um vínculo, escolha
**— nenhum —** e salve.

**3. O menu do motorista.** Entre como *ana*. O menu do Frota mostra só **Meu painel**, **Solicitar Material** e **Minhas Requisições**.
A tela diz *"Olá, Ana Teste"* e mostra os botões **Saída**, **Inspeção** e **Abastecimento**.

**4. Os 12 itens são obrigatórios na tela.** Toque **Saída**. O botão **Salvar** fica apagado e o rodapé diz *"Faltam 12 de 12 itens."*.
Marque os itens um a um: a contagem desce; com os 12 marcados, **Salvar** acende.

**5. Saída com uma Falha abre a viagem mesmo assim.** Veículo `ABC1D23`, KM 10050, horário 08:00, combustível ½, destino *Obra X*.
Marque 11 itens **OK** e **Pneus e estepe** como **Falha**. Salvar → *"Saída registrada"*. O painel mostra *"Você está com o veículo
ABC1D23 desde DD/MM/AAAA às 08:00, destino Obra X."*; o botão **Saída** some e aparece **Retorno**. Em **Meus registros**, a saída com a
etiqueta **PENDÊNCIA**.

**6. O gestor vê o alerta.** Entre como gestor → **Dashboard Frota**: na lista de alertas, *"Checklist com pendência — ABC1D23"*, com
*"Falha: Pneus e estepe · Ana Teste"* e *"Registrado em DD/MM/AAAA"*. Uma avaria no lugar da Falha dá *"1 avaria(s) · Ana Teste"*.
O alerta fica por 7 dias contados da data do registro. *(Isto valeu até a Etapa 5; **mudou na Etapa 6**: o alerta fica até o gestor tratar a pendência — B61.)*

**7. O carro em uso some da saída.** Com outro motorista ligado, toque **Saída**: `ABC1D23` não está na lista. Pelo servidor (duas telas
abertas ao mesmo tempo, por exemplo), a recusa é *"Este veículo já está em uso (saída sem retorno)."*; o mesmo motorista tentando uma
segunda saída: *"Você já tem uma saída sem retorno. Registre o retorno primeiro."*.

**8. Retorno com km menor é recusado.** Como *ana*, toque **Retorno**: o cartão mostra *"Veículo: ABC1D23 · saiu com 10.050 km"*.
KM 10000, os 12 itens OK. Salvar → a mensagem em vermelho no topo do formulário: *"KM do retorno (10000) menor que o KM da saída (10050).
Confira o hodômetro."*. Nada é gravado.

**9. Retorno antes da saída é recusado.** No mesmo formulário, KM 10120 e horário 07:00 (antes das 08:00 da saída, mesmo dia) →
*"Data/hora do retorno anterior à saída (AAAA-MM-DD 08:00)."* (a data sai no formato AAAA-MM-DD).

**10. Data no futuro é recusada.** Ponha a data de amanhã → *"Data no futuro"*. Horário adiantado no **mesmo** dia passa (B20).

**11. Retorno certo fecha a viagem.** KM 10120, horário depois das 08:00, data de hoje → *"Retorno registrada"*. O cartão da viagem some
e volta o botão **Saída**. Como gestor, em **Viagens**, a viagem está **concluida** com KM rodado **70**.

**12. Veículo em manutenção não sai.** Como gestor, edite `ABC1D23` e ponha o **Status** em **manutencao** (é assim que a lista escreve). Como *ana*, **Saída**: o carro aparece
como *"ABC1D23 — … (em manutenção — indisponível)"* e não pode ser escolhido. Pelo servidor: *"Veículo em manutenção. Fale com o gestor
da frota."*. Na **Inspeção** ele pode ser escolhido normalmente. (Volte o status para **ativo**.)

**13. Inspeção não abre viagem.** **Inspeção** com os 12 itens OK → *"Inspeção registrada"*, situação **OK** em Meus registros, sem
cartão de viagem.

**14. Campos obrigatórios do registro.** Sem KM → *"Informe o KM atual"*. Sem veículo (saída ou inspeção) → *"Escolha o veículo"*.

**15. Abastecimento e o km/L.** **Abastecimento**: `ABC1D23`, KM 10200, 40 litros, R$ 240 → *"Abastecimento registrado"*. Outro: KM
10600, 40 litros. Como gestor, em **Abastecimentos**, o segundo mostra Km/L **10** ((10600 − 10200) ÷ 40).

**16. Abastecimento atrasado refaz o seguinte.** Como *ana*, abastecimento com a data de **ontem**, KM 10400, 20 litros. Ele mostra
Km/L **10** ((10400 − 10200) ÷ 20), e o de KM 10600 passa a **5** ((10600 − 10400) ÷ 40). Apagar o de 10400 (gestor) volta o de 10600
para 10.

**17. Editar a observação não apaga o km/L.** Como gestor, edite o abastecimento de KM 10600 e mude só a observação: o Km/L continua.
Edite os litros de 40 para 50 sem mexer no valor: o preço por litro passa a ser valor ÷ 50.

**18. Campos obrigatórios do abastecimento.** Sem veículo → *"Veículo, litros e data são obrigatórios"*. Sem KM → *"Informe o KM atual"*.
Sem litros (ou 0) → *"Informe os litros"*. Valor negativo → *"Valor inválido"*.

**19. O motorista só vê o que é dele.** Como *ana*, digite o endereço `/frota/motoristas`: só *Ana Teste* aparece. `/frota/abastecimentos`
e `/frota/viagens`: só os dela. Abrir `/frota` leva ao **Meu painel** (o painel do gestor responde *"Sem permissão para esta
operação"* para o motorista). Pelo servidor, alterar o lançamento de outro motorista: *"Você só pode alterar os seus próprios
registros"*; aprovar ou cancelar a própria viagem: *"Só o gestor da frota pode aprovar ou cancelar viagem"*.

**20. Aprovar só viagem solicitada.** Como gestor, em **Viagens**, o botão de aprovar (✓) só aparece nas linhas **solicitada**. Aprovar uma
que já mudou de status (por exemplo, com duas telas abertas) → *"Só é possível aprovar viagem solicitada"*.

**21. Km de volta menor também na tela do gestor.** Em **Viagens**, edite a viagem concluída e ponha **KM retorno** 10000 →
*"KM do retorno (10000) menor que o KM da saída (10050). Confira o hodômetro."*.

**22. A planilha.** Como gestor, **Dashboard Frota → Exportar planilha** (ou **Relatórios**, que usa o período da tela). Baixa
`controle-de-frota-AAAA-MM-DD.xlsx` com as abas **Cadastro Frota**, **Viagens e KM**, **Checklist**, **Abastecimentos**,
**Manutenções** e **Documentos**. Na aba Checklist, a saída do cenário 5 tem *Pneus e estepe* = **Não conforme** e Status Geral
**PENDÊNCIA**; em Viagens e KM, a viagem com KM Percorrido 70; em Abastecimentos, a coluna *KM desde Abastec. Anterior* e o *Consumo
km/L*. Documento com status **renovado** não aparece na aba Documentos.

### O que esta etapa não cobre

- **Perfil Consulta/Motorista pela tela** (C2) — é a Etapa 2.
- **Seção 3 do formulário** ("Transmissão e itens específicos", C3) — a imagem recebida está cortada.
- **Foto da avaria e do cupom** (D1), **desenho clicável** das avarias (D2).
- **Horímetro** para máquinas (A10, D4), **multas no período** do relatório (A7, D3), **apelido V01/C01** (D5).
- **Aviso de km menor que o atual** (A8, C6).
- **O motorista corrigir o próprio lançamento** pelo portal (D6).

---

## Etapa 2 — Perfil do Frota pela tela (2026-10-23)

Até aqui, quem tinha acesso ao Frota e não era administrador entrava como **Motorista**: a pessoa do escritório que só acompanha a frota
abria o módulo e caía no "Meu painel" do motorista, sem painel e sem relatório. A única saída era torná-la administradora (que libera
tudo, até excluir) ou mexer no banco. Agora o gestor abre **Frota → Perfis de acesso**, acha a pessoa e escolhe **Consulta** (vê o
painel, os alertas, as listas e os relatórios, exporta a planilha, mas não grava nada) ou **Motorista (padrão)**. Vale no próximo clique
dela — não precisa sair e entrar de novo. De quebra, quem está como Consulta deixa de ver os botões de cadastrar e editar que o sistema
ia recusar, e o motorista que digitava o endereço de **Documentos** deixa de ver os documentos de todos os carros.

### Antes → Agora

| Antes | Agora |
|---|---|
| Só dava para tornar alguém **Administrador de Frota**; todo o resto virava Motorista (C2) | **Frota → Perfis de acesso**: **Consulta** ou **Motorista (padrão)** para cada usuário, pela tela |
| Quem só acompanha a frota abria o Frota e caía no portal do motorista | Com **Consulta**, abre o **Dashboard Frota**, os alertas, as listas e **Relatórios**, e exporta a planilha |
| Para dar Consulta: SQL no banco | Um clique no seletor; mensagem *"Perfil definido: Consulta"* |
| Consulta via **Novo**, **Editar**, **Aprovar** e **Excluir** nas telas de cadastro e levava *"Sem permissão para esta operação"* ao salvar | Consulta vê as telas **só para leitura**: os botões não aparecem |
| Nada avisava ao ligar um motorista a um usuário que não pode registrar | No cadastro do motorista, escolher um usuário que está como Consulta mostra o aviso de que ele não vai registrar no portal |
| O motorista via os documentos de todos os veículos (com valor) digitando `/frota/documentos` (C7) | A lista dele vem vazia |

### As regras, com o cenário exato

**Preparação.** Entre como administrador. Tenha três usuários de teste com acesso ao módulo **Frota** no cadastro de usuário, **sem**
marcar "administra o módulo Frota": *bia* (vai ser Consulta), *ana* (motorista, ligada ao motorista *Ana Teste* como na Etapa 1) e um
terceiro qualquer. Abra **Frota**: no menu do administrador há o item novo **Perfis de acesso** (logo depois de **Relatórios**).

**1. A tela.** **Frota → Perfis de acesso**: título *"Perfis de acesso"*, *"Quem vê o painel e quem registra no portal"*, e os textos
*"Ter acesso ao módulo Frota (no cadastro de usuário) permite abrir as telas; o perfil abaixo diz o que a pessoa faz dentro delas."* e
*"Quem não tem perfil definido entra como Motorista."*. Uma linha por usuário ativo: **Usuário**, **Perfil no Frota**, **O que isso
permite**, **Motorista ligado** (o nome do motorista, ou *"—"*). A busca filtra por nome ou e-mail.

**2. Administrador não tem seletor.** A sua própria linha (e a de qualquer administrador do sistema, superadmin ou quem administra o
módulo Frota) mostra a etiqueta **Administrador** e *"Para dar outro perfil, remova a condição de administrador no cadastro de
usuário."*. Pelo servidor, tentar dar Consulta a um administrador: *"Este usuário já é administrador (superadmin, administrador do
sistema ou administrador do módulo Frota) e tem acesso total à frota. Remova essa condição no cadastro de usuário antes de definir
outro perfil."*.

**3. Dar Consulta.** Na linha de *bia*, troque **Motorista (padrão)** por **Consulta** → *"Perfil definido: Consulta"*. **O que isso
permite** passa a dizer *"Vê o painel, os alertas, as listas e os relatórios, e exporta a planilha. Não registra nem altera nada."*.

**4. Vale no próximo clique dela.** Em outro navegador (ou janela anônima), entre como *bia* **antes** do passo 3: **Frota** leva ao
**Meu painel** com *"Seu usuário não está ligado a um motorista. Peça ao gestor da frota para fazer o vínculo."*. Depois do passo 3,
**recarregue a página** (F5): **Frota** abre o **Dashboard Frota**, o menu mostra Veículos, Motoristas, … e **Relatórios** — sem
**Perfis de acesso**. (Sem recarregar: ao clicar em **Frota** ela cai primeiro no **Meu painel**, que percebe a mudança e troca o menu
 sozinho; aí o **Dashboard Frota** aparece no menu — C11.)

**5. Consulta só lê.** Como *bia*, abra **Veículos**: a lista aparece, mas **sem** o botão **Novo Veículo** e **sem** a coluna **Ações**
(editar, excluir). O mesmo em Motoristas, Viagens (sem o ✓ de aprovar), Abastecimentos etc. **Relatórios → Exportar planilha** funciona.

**6. Voltar ao padrão.** Como gestor, na linha de *bia*, escolha **Motorista (padrão)** → *"Perfil removido — o usuário volta ao padrão
(Motorista)"*. *bia* recarrega e volta ao **Meu painel**.

**7. Aviso de quem está ligado a um motorista.** Dê **Consulta** a *ana* (ligada a *Ana Teste*). A linha dela mostra *"Ligado ao motorista
Ana Teste: como Consulta, não registra no portal."*. Se ela estiver com uma **saída sem retorno**, aparece também *"Tem saída sem retorno:
como Consulta, não consegue registrar o retorno. Feche a viagem em Frota → Viagens ou volte o perfil para Motorista."* — o sistema aceita
a mudança e só avisa (B30). Volte *ana* para **Motorista (padrão)**.

**8. Aviso no cadastro do motorista.** Com *bia* como Consulta, abra **Frota → Motoristas → Novo Motorista** e escolha *bia* em **Usuário de
acesso (portal do motorista)**: abaixo do campo, *"Este usuário está com o perfil Consulta no Frota: ele vê o painel, mas não consegue
registrar no portal. Para ele registrar, mude o perfil em Frota → Perfis de acesso."*. O aviso não impede salvar. (Cancele.)

**9. Só o administrador abre a tela.** Como *bia* (Consulta), digite o endereço `/frota/perfis`: no lugar da tabela, *"Sem permissão para
esta operação"*. Como *ana* (Motorista), o mesmo.

**10. Documentos do motorista.** Como *ana*, digite `/frota/documentos`: a lista vem **vazia** (antes mostrava os documentos de todos os
carros, com valor). Como gestor ou *bia*, os documentos aparecem.

**11. Recusas pelo servidor** (para quem testa a API): perfil fora da lista (inclusive `ADMIN_FROTA`) → *"Perfil inválido. Use CONSULTA,
MOTORISTA ou vazio para voltar ao padrão."*; usuário inexistente ou desativado → *"Usuário não encontrado"*; mudar o próprio perfil →
*"Você não pode mudar o seu próprio perfil por esta tela."*; quem não é administrador da frota → *"Sem permissão para esta operação"*.

### O que esta etapa não cobre

- **Administrador de Frota pela tela de Perfis** — continua no cadastro de usuário (B25).
- **Quem mudou o perfil** — sem trilha; só a data da última mudança (B26, D8).
- **Filtrar a lista por quem tem acesso ao módulo** — dar um perfil não dá acesso (B27, D7).
- **Lembrar o Consulta depois de dar e tirar o administrador** (C9).
- **Esconder do Consulta o CPF/CNH dos motoristas e os valores** (B28).
- O que já estava fora da Etapa 1 e continua: seção 3 do formulário, foto, horímetro (A10), km menor que o atual (A8), multas no período
  (A7).

---

## Etapa 3 — km e horímetro confiáveis no portal (2026-10-23)

O motorista digita o km do painel no celular, e um dedo escorregado (900 em vez de 1.900) entrava calado: o carro continuava com o
maior, mas o abastecimento ficava com o número errado e estragava a conta de km por litro dele e do vizinho. E numa empilhadeira (que
se mede por horas, não por km) o portal pedia "KM atual" e jogava as horas no km da máquina. Agora o portal mostra, embaixo do campo,
**o último número registrado** daquele veículo; se o motorista digita um número **menor**, ele avisa na hora e, ao salvar, **para e
pergunta** — o motorista confere o painel e corrige, ou toca **Confirmar mesmo assim** (um abastecimento de ontem lançado hoje é normal).
Na máquina, o campo vira **Horímetro atual**, as horas vão para o horímetro (o km não muda) e o consumo em km/L não conta a máquina. O
gestor ganhou os campos de horímetro nas Viagens e nos Abastecimentos, e a planilha exportada traz as horas.

### Antes → Agora

| Antes | Agora |
|---|---|
| km menor que o do veículo entrava sem aviso (C6) | O Salvar para: *"KM menor que o atual do veículo (1.800 km). Confira o hodômetro antes de salvar."* e o botão **Confirmar mesmo assim** |
| O motorista não sabia qual era o último km do carro | Embaixo do campo: *"Último registrado neste veículo: 1.800 km"*; digitando menor, *"Menor que o último registrado. Confira o painel antes de salvar."* |
| Máquina por horímetro: o portal pedia "KM atual" e gravava as horas no km (D4) | O campo vira **Horímetro atual (horas no painel)**; as horas vão para o **Horímetro Atual** do veículo; o km não muda |
| As horas da máquina entravam no km/L | O abastecimento em horas fica **sem km/L** (não distorce o consumo de ninguém) |
| O gestor só tinha campos de km para fechar a viagem esquecida de uma máquina | **Horímetro saída (máquina)** e **Horímetro retorno (máquina)** em Viagens; **Horímetro no abastecimento (máquina)** em Abastecimentos; listas mostram "125 h" |
| O alerta de revisão da máquina comparava com o km | Compara com o **horímetro** (avisa faltando 50 h) |
| A planilha não tinha horímetro | Colunas novas **no fim**: Cadastro Frota (Horímetro Atual), Viagens e KM (Horímetro Inicial/Final), Checklist e Abastecimentos (Horímetro) |
| Usuário com `role` "Admin" (maiúscula) era Motorista no Frota e via o menu de administrador (E5) | É administrador da frota, como no resto do sistema |

### As regras, com o cenário exato

**Preparação.** Como administrador, em **Frota → Veículos**, tenha um carro *AAA1A11* com **Medição = Quilometragem** e **KM Atual
1800**, e uma máquina *EMP0001* com **Medição = Horímetro** e **Horímetro Atual 120**. *ana* é motorista ligada (como na Etapa 1).

**1. O último registrado.** Como *ana*, **Inspeção** → escolha *AAA1A11*: embaixo de **KM atual (o que está no painel)** aparece
*"Último registrado neste veículo: 1.800 km"*.

**2. km menor: o aviso enquanto digita.** Digite **900**: aparece *"Menor que o último registrado. Confira o painel antes de salvar."*.
Digite **1800**: o aviso some.

**3. km menor: o Salvar pergunta.** Volte a **900**, marque os 12 itens e **Salvar**: no topo, em vermelho, *"KM menor que o atual do
veículo (1.800 km). Confira o hodômetro antes de salvar."* e o botão **Confirmar mesmo assim**. Nada foi gravado (Meus registros não
mudou).

**4. Confirmar.** Toque **Confirmar mesmo assim**: *"Inspeção registrada"*. Em **Veículos**, o carro continua com **1.800 km** (o km do
veículo nunca desce).

**5. Mudar o número desarma.** Repita até o passo 3 e, em vez de confirmar, troque o km para **950**: o botão some; o Salvar pergunta de
novo (com o 950).

**6. O abastecimento atrasado.** **Abastecimento** → *AAA1A11*, KM **1700**, 30 litros, data de ontem → **Salvar**: a mesma pergunta;
**Confirmar mesmo assim** → *"Abastecimento registrado"*. O km/L dele e o do abastecimento seguinte (em km) são refeitos pela ordem do km.

**7. Recusas que não se confirmam.** Com uma saída em 1.800, um **Retorno** com **1700**: *"KM do retorno (1700) menor que o KM da saída
(1800). Confira o hodômetro."* — sem botão de confirmar.

**8. A máquina.** **Inspeção** → *EMP0001*: o campo vira **Horímetro atual (horas no painel)** e embaixo *"Último registrado neste
veículo: 120 h"*. Digite **125,5** (o teclado do celular tem vírgula; no campo, 125.5 vale) e salve: *"Inspeção registrada"*; em **Meus
registros** aparece *"· 125,5 h"*. Em **Veículos**, *EMP0001* mostra **125,5 h** e o km não mudou. Sem o número: *"Informe o horímetro
atual"*. Menor que o do veículo: *"Horímetro menor que o atual do veículo (125,5 h). Confira o painel antes de salvar."*.

**9. Saída e retorno da máquina.** **Saída** com *EMP0001* em **126**; o cartão do **Retorno** diz *"saiu com 126 h"*. Retorno com
**125**: *"Horímetro do retorno (125 h) menor que o da saída (126 h). Confira o painel."*. Retorno com **130**: registrado.

**10. O gestor e a máquina.** Em **Frota → Viagens**, a viagem da *EMP0001* mostra em **KM rodado** *"4 h"*. Uma viagem esquecida aberta
de máquina se fecha preenchendo **Horímetro retorno (máquina)** (deixe o KM vazio) e status **concluida**. Em **Abastecimentos**, a
coluna KM mostra as horas (*"125 h"*) e o km/L fica vazio.

**11. A planilha.** **Exportar planilha**: no fim das abas aparecem as colunas novas, preenchidas só na máquina (as de KM dela ficam
vazias).

**12. O alerta de revisão da máquina.** Lance para *EMP0001* uma manutenção com **Próxima revisão (KM) = 170**: o painel mostra o alerta
de manutenção (faltam 40 h, menos que 50). Para o carro, a régua continua 500 km.

**13. Número torto.** No portal, KM ou horímetro com espaço, letras ou vírgula como texto: *"Informe o KM atual"* / *"Informe o horímetro
atual"*. Nas telas do gestor, horímetro com vírgula, letras ou negativo: *"Horímetro inválido"* — e nada é gravado (antes, o horímetro
gravado era apagado sem aviso).

### O que esta etapa não cobre

- **A pergunta nas telas do gestor** — o escritório lança atrasado e corrige o que o motorista errou; continua sem pergunta (B36). *Desde a Etapa 357 o gestor pergunta ao criar (B122).*
- **O motorista que chamar a rota do gestor direto** (ela não está no menu dele) não passa pela pergunta (B37, D10). *Desde a Etapa 357 passa (B122).*
- **Consumo da máquina em litros por hora** (D9) e **horímetro no relatório de custo por veículo** (D11).
- **Conferir se o número digitado no km de uma máquina é de horas** — o gestor tem os dois campos (B39, C13).
- **Corrigir dados antigos** de máquina que já tinham horas no km (consulta **A4**).
- O que já estava fora: seção 3 do formulário, foto, multas no período (A7), apelido V01/C01, o motorista corrigir o que lançou.

---

## Etapa 4 — Relatórios fechados (2026-10-23)

No fim do mês o escritório abre **Frota → Relatórios** para saber quanto cada veículo custou e quanto consumiu. Até aqui, o custo de
outubro somava **as multas de todos os anos** (só manutenção e combustível respeitavam o período); a empilhadeira, que abastece em horas,
**sumia** do consumo; com só a data inicial preenchida a tela mostrava tudo enquanto a planilha baixava o filtrado; e a planilha não
tinha multas. Agora as duas tabelas e a planilha usam **o mesmo período** (com uma data ou com as duas), as multas entram pela **data da
infração**, a máquina aparece com as **horas** e o consumo em **litros por hora**, a tela diz qual período aplicou e soma tudo numa linha
**Total** — e essa soma bate com a planilha.

### Antes → Agora

| Antes | Agora |
|---|---|
| Custo por veículo de outubro somava as multas de qualquer data (A7) | Multas pela **data da infração**; sem ela, pelo **dia em que foi lançada** |
| Multa contestada somava no custo (no painel, não) | Contestada **não soma** no custo, como no painel |
| Só a data inicial (ou só a final): a tela ignorava o período; a planilha filtrava | As duas tabelas e a planilha filtram com uma data só |
| O consumo nunca recebia o período | Consumo no mesmo período do custo |
| A tela não dizia qual período estava valendo | *"Período: 01/10/2026 a 31/10/2026"* (ou *"a partir de"*, *"até"*, *"tudo"*), também na impressão |
| Sem total geral | Linha **Total** (Manutenção, Combustível, Multas, Total) |
| Máquina por horímetro aparecia com o km (normalmente 0) (D11) | Coluna **KM / Horímetro**: *"125 h"* na máquina, *"1.800 km"* no carro |
| Máquina sumia do consumo; sem litros por hora (D9) | Coluna **L/h (máquina)**: *"5,00 L/h"*; também na lista de Abastecimentos e na planilha |
| Total litros / gasto / abastecimentos do consumo contavam só os abastecimentos com km/L (o primeiro sumia) | Contam **todos** os abastecimentos do período |
| Veículo excluído aparecia no consumo (e não no custo) | Os dois relatórios mostram só veículos ativos; a planilha guarda o histórico |
| Erro ao carregar virava "Sem dados" calado | Aviso com a mensagem; só a tabela que falhou fica vazia |
| A planilha não tinha multas (D3) | Aba **Multas** no fim; **Horas desde Abastec. Anterior** e **Consumo L/h** no fim de Abastecimentos |

### As regras, com o cenário exato

**Preparação.** Como administrador, tenha o carro *AAA1A11* (km) e a máquina *EMP0001* (Medição = Horímetro, Horímetro Atual 100).

**1. Multas no período.** Em **Frota → Multas**, lance para *AAA1A11*: uma de **R$ 100** com data da infração **10/03/2025**, uma de
**R$ 200** com **05/10/2026**, uma de **R$ 500** com **06/10/2026** e status **contestado**, e uma de **R$ 50** sem data da infração
(lançada hoje). Em **Relatórios**, período **01/10/2026 a 31/10/2026**: a coluna Multas do *AAA1A11* mostra **R$ 200,00** (mais os
R$ 50 se hoje for dia de outubro de 2026). Sem datas: **R$ 350,00** (todas menos a contestada).

**2. Uma data só.** Limpe a data final: aparece *"Período: a partir de 01/10/2026"* e as tabelas mostram de 01/10 em diante. **Exportar
planilha** baixa o mesmo período.

**3. A máquina em litros por hora.** Em **Frota → Abastecimentos**, lance para *EMP0001*: **Horímetro no abastecimento (máquina) 120**,
40 litros; depois **130**, 50 litros. A coluna **Km/L** do segundo mostra *"5,00 L/h"* (50 L ÷ 10 h). Lance um de **125** h com 20 litros:
ele mostra *"4,00 L/h"* e o de 130 passa a *"10,00 L/h"* (a conta é pela ordem do horímetro). Exclua o de 125: o de 130 volta a
*"5,00 L/h"*.

**4. O relatório da máquina.** Em **Relatórios**, sem datas: na tabela **Consumo médio**, *EMP0001* aparece com **Km/L** *"-"* e
**L/h (máquina)** *"5,00 L/h"*, **Abastecimentos 2**, **Total litros 90,0 L**. Na tabela de custos, a coluna **KM / Horímetro** mostra
*"130 h"*.

**5. A soma bate com a planilha.** Com um período escolhido, some na planilha a coluna **Valor Total R$** da aba Abastecimentos (só as
placas da aba Cadastro Frota): é o valor da coluna **Combustível** na linha **Total** da tela. A aba **Multas** sem as linhas
*Contestado* soma o **Multas** do Total.

**6. Linha com km e horas.** Um abastecimento com **KM** e **Horímetro** preenchidos mostra os dois consumos: *"10,50 km/L · 5,00 L/h"*.

**7. Litros que não valem.** Em **Abastecimentos**, edite um lançamento e ponha **0** (ou um número negativo) em Litros → **Salvar**:
*"Informe os litros"* e nada muda. (Antes o zero e o negativo eram gravados e entravam no total de litros do relatório.)

**8. Status da multa.** A tela só oferece pendente, pago e contestado. Por chamada direta, qualquer outro texto (até *"Contestado"* com
maiúscula) recebe *"Status de pagamento inválido"* — antes era gravado e somava no custo como se não fosse contestado.

### O que esta etapa não cobre

- **Alerta de consumo baixo da máquina** — continua só em km/L; não há "consumo esperado em L/h" no cadastro (D12). *Veio na Etapa 357.*
- **Consumo em "Meus registros" do motorista** — a tela dele não mostra consumo (D13).
- **Período com data digitada à mão fora do formato** — a tela só manda datas do calendário; uma data torta por chamada direta compara
  como texto (E15).
- O que já estava fora: seção 3 do formulário, foto, apelido V01/C01, o motorista corrigir o que lançou.

---

## Etapa 5 — Foto da avaria e do cupom (2026-10-23)

O motorista marcava *"Lado esquerdo: amassado"* sem poder mostrar o amassado, e o abastecimento entrava sem o cupom — o escritório
continuava pedindo a foto pelo WhatsApp e guardando onde dava. Agora, no **Meu painel**, o formulário de Saída, Retorno e Inspeção e o
de Abastecimento têm **Tirar foto**: abre a câmera do celular, cabem até 3 fotos, e elas sobem logo depois que o lançamento é salvo. O
motorista vê as dele em **Meus registros** (e manda de novo a que falhou, ou tira a errada); o gestor e o Consulta veem a foto na lista
**Checklist Diário** e **Abastecimentos**, ao lado do lançamento. Ninguém de fora abre a foto: o endereço vale só por 2 horas e só sai
para quem pode ver aquele lançamento.

### Antes → Agora

| Antes | Agora |
|---|---|
| A avaria era só texto ("Lado esquerdo: Amassado") | **Tirar foto** no formulário: até 3 fotos por registro |
| O cupom do posto ficava no bolso do motorista | **Foto do cupom** no Abastecimento |
| A foto ia pelo WhatsApp, separada do lançamento | A foto fica **no lançamento**: o gestor vê na coluna **Fotos** de Checklist Diário e Abastecimentos |
| — | **Meus registros** mostra as fotos de cada lançamento, com **+ Foto** (mandar a que faltou) e **Remover foto** |
| — | Foto grande ou do iPhone (HEIC) é reduzida no próprio celular antes de subir |
| — | Sem internet na hora: o lançamento fica salvo e um aviso diz qual foto não foi |
| — | Excluir um registro ou abastecimento apaga as fotos dele |
| — | O colega não vê a foto do outro; o Consulta vê todas; a planilha e os relatórios não mudam |

### As regras, com o cenário exato

**Preparação.** Como administrador: o carro *AAA1A11*; dois usuários com acesso ao Frota ligados a motoristas, *Ana* e *Bruno*
(**Frota → Motoristas**, **Usuário de acesso**). Um celular, ou o navegador do computador (que abre a escolha de arquivo no lugar da câmera).

**1. A foto da avaria.** Como *Ana*, **Meu painel → Inspeção**, *AAA1A11*, KM, os 12 itens, uma avaria (Lado esquerdo, Amassado). No grupo
**Fotos** está escrito *"Até 3 fotos (avarias, painel…). Elas sobem depois que o registro for salvo."*. **Tirar foto** → a miniatura
aparece com **Remover foto**.

**2. O limite de 3.** Tire mais duas: **Tirar foto** apaga e a dica vira *"Limite de 3 fotos."*. (Pelo servidor, a quarta foto de um
lançamento é recusada com *"Este lançamento já tem 3 fotos"* — mesmo que quatro cheguem ao mesmo tempo.)

**3. Salvar sobe as fotos.** **Salvar** → *"Inspeção registrada"*; o formulário fecha quando a última foto termina de subir, e enquanto
sobe **Remover foto** e **Voltar** ficam apagados. Em **Meus registros** a inspeção mostra as miniaturas; tocar abre a foto.

**4. O cupom.** **Abastecimento**, grupo **Foto do cupom** (*"Até 3 fotos. Elas sobem depois que o abastecimento for salvo."*) → **Tirar
foto** → **Salvar** → *"Abastecimento registrado"*.

**5. Mandar depois, tirar a errada.** Em **Meus registros**, **+ Foto** no lançamento → *"Foto enviada"* (o botão some com 3 fotos).
**Remover foto** → *"Remover esta foto?"* → *"Foto removida"*.

**6. Sem internet na hora.** Se a foto não sobe, o lançamento **continua salvo** e aparece *"Salvo, mas 1 foto não foi enviada: Confira a
internet e tente de novo em Meus registros."* (com duas: *"Salvo, mas 2 fotos não foram enviadas: …"*; com recusa do servidor, a
mensagem dele no lugar).

**7. Arquivo que não é foto.** No computador, **+ Foto** com um PDF → *"Formato de imagem não suportado"*. O servidor confere o tipo
declarado **e** o começo do arquivo: um arquivo com nome `.jpg` que por dentro não é foto também é recusado. Foto de 10 MB ou mais (que
não pôde ser reduzida): *"Arquivo grande demais (máximo 10 MB)"*.

**8. O gestor vê.** Como administrador, **Frota → Checklist Diário**: a coluna **Fotos** da inspeção da Ana mostra a primeira foto e
*"+2"*; clicar abre em outra aba. **Abastecimentos**: a foto do cupom. Sem foto: *"-"*.

**9. Cada um vê o que é seu.** Como *Bruno*: nada da Ana em lugar nenhum; mandar foto num registro da Ana (só por chamada direta) →
*"Você só pode alterar os seus próprios registros"*. Como **Consulta**: as fotos de todos, sem poder mandar (*"Sem permissão para esta
operação"*).

**10. Excluir leva as fotos; o endereço vence.** Copie o endereço de uma foto, exclua a inspeção em **Checklist Diário** e abra o
endereço: página não encontrada. Um endereço copiado também deixa de abrir depois de cerca de 2 horas (C17).

### O que esta etapa não cobre

- **O gestor remover uma foto pela lista** (D14) — remove o motorista, ou o gestor exclui o lançamento.
- **Foto por avaria** (D15) — as fotos são do registro inteiro.
- **Foto pela tela antiga Novo Checklist e pelo formulário de abastecimento do gestor**; **foto na planilha e nos relatórios**.
- O que já estava fora: seção 3 do formulário, desenho das avarias, apelido V01/C01, o motorista corrigir o que lançou.

---

## Etapa 6 — Tratar a pendência do registro (2026-10-23)

Quando o motorista marca **Falha** num item (freio, pneu…) ou uma avaria, o gestor recebe o alerta *"Checklist com pendência —
(placa)"* no painel. Até aqui o ciclo parava aí: não havia onde dizer "consertado", e o alerta **sumia sozinho depois de 7 dias**,
consertado ou não. Uma falha de freio de 8 dias atrás saía do painel sem ninguém ter mexido; uma avaria consertada ontem continuava
gritando por uma semana. Agora o gestor toca **Tratar pendência**, escreve o que foi feito (e, se quiser, liga a manutenção do
conserto), e o alerta sai do painel na hora. A lista do gestor, o **Meus registros** do motorista e a planilha mostram que foi tratada,
quando e por quem. O que ninguém tratou **fica no painel**.

### Antes → Agora

| Antes | Agora |
|---|---|
| Não havia onde dizer que a falha foi resolvida | **Tratar pendência** na linha do registro (Checklist Diário) e no próprio alerta do painel |
| O alerta sumia sozinho em 7 dias, resolvido ou não | O alerta **fica até alguém tratar**; tratado, sai na hora |
| — | O tratamento guarda **o que foi feito**, quem, quando e (opcional) a **manutenção** do conserto |
| A etiqueta era só **PENDÊNCIA** | **PENDÊNCIA · tratada**, com *"Tratada em … por …: …"* embaixo |
| O motorista não sabia se alguém viu a falha dele | **Meus registros** mostra *"Tratada em …: (o que foi feito)"* |
| — | A planilha ganha **Pendência tratada em**, **Tratada por** e **O que foi feito** no fim da aba Checklist |
| — | Tratou o registro errado? **Desfazer tratamento** devolve o alerta |
| A pendência de um veículo excluído ficava no painel até os 7 dias | Veículo excluído não gera mais o alerta (o registro continua na lista) |

### As regras, com o cenário exato

**Preparação.** Como administrador: o carro *AAA1A11* e a motorista *Ana* ligada a um usuário (**Frota → Motoristas**, **Usuário de
acesso**). Um usuário com perfil **Consulta**.

**1. Nasce a pendência.** Como *Ana*, **Meu painel → Inspeção**, *AAA1A11*, KM, os 12 itens com **Freios** em **Falha** → **Salvar**.
Em **Meus registros**, a etiqueta **PENDÊNCIA**.

**2. O alerta.** Como administrador, **Frota → Dashboard Frota**: *"Checklist com pendência — AAA1A11"*, *"Falha: Freios / freio de
estacionamento · Ana"*, *"Registrado em (hoje)"*, e o botão **Tratar pendência**. Como **Consulta**: o mesmo alerta, **sem** o botão.

**3. Tratar.** (Opcional: antes, em **Manutenções**, lance *"Troca das pastilhas"* para *AAA1A11*.) No alerta (ou em **Checklist
Diário**, na linha da inspeção), **Tratar pendência** → janela *"Tratar pendência — AAA1A11"*. Com o texto vazio, **Marcar como tratada** fica
apagado (por chamada direta, o servidor responde *"Descreva o que foi feito"*). Escreva *"Pastilhas trocadas"*, escolha a manutenção em **Manutenção (opcional)** (só aparecem as
do mesmo carro) → **Marcar como tratada** → *"Pendência tratada"*. O alerta sai do painel.

**4. A marca na lista.** **Checklist Diário**: a linha mostra **PENDÊNCIA · tratada** e *"Tratada em (dia) às (hora) por (seu nome):
Pastilhas trocadas (manutenção: Troca das pastilhas)"*, e o botão **Desfazer tratamento**. Como **Consulta**: o mesmo texto, sem botão.
A situação continua **PENDÊNCIA** (é o que a motorista viu); "tratada" é uma marca à parte.

**5. A motorista vê.** Como *Ana*, **Meus registros**: **PENDÊNCIA · tratada** e *"Tratada em (dia) às (hora): Pastilhas trocadas"*.

**6. Duas telas ao mesmo tempo.** Abra a mesma pendência em duas abas e trate nas duas: a segunda recebe *"Esta pendência já foi
tratada"* (só um tratamento grava). Excluído o registro com a janela aberta: *"Registro não encontrado"*.

**7. Desfazer.** **Desfazer tratamento** → confirme *"Desfazer o tratamento desta pendência? O alerta volta para o painel."* →
*"Tratamento desfeito"*; o alerta volta ao painel.

**8. Não some mais sozinho.** Uma pendência de 8 dias (ou 2 meses) atrás que ninguém tratou **continua** no painel. O painel mostra os
15 alertas mais graves; com muitos abertos, a lista **Checklist Diário** é onde ver todos.

**9. A planilha.** **Exportar planilha**: aba **Checklist**, últimas colunas **Pendência tratada em** (*2026-10-23 14:05*), **Tratada
por** e **O que foi feito**; vazias nos registros não tratados.

**10. Quem pode.** Só o Administrador de Frota trata e desfaz. Motorista e Consulta (por chamada direta) → *"Sem permissão para esta
operação"*. Registro **OK** ou **INCOMPLETO** não tem o botão (por chamada direta: *"Este registro não tem pendência"*).

### O que esta etapa não cobre

- **Tratar cada falha separadamente**: o tratamento é do registro inteiro (todas as falhas e avarias dele de uma vez).
- **Registros de antes do portal** (gravados sem a situação nova): aparecem como PENDÊNCIA na lista se tinham algum "não", mas não têm
  o botão — e nunca geraram o alerta (B66; o banco não tem nenhum).
- **Avisar o motorista** quando a pendência é tratada (notificação): ele vê ao abrir **Meus registros**.
- **Histórico** de tratamentos: desfazer apaga o tratamento; um novo tratamento grava por cima. Fica só o último.
- O que já estava fora: seção 3 do formulário, desenho das avarias, apelido V01/C01, o motorista corrigir o que lançou.

---

## Etapa 7 — O gestor remove uma foto pela lista (2026-10-28)

Desde a Etapa 5 o motorista fotografa a avaria e o cupom, e o gestor vê a miniatura nas listas **Checklist Diário** e
**Abastecimentos**. Mas uma foto errada (o cupom de outro carro, uma foto do chão) ficava lá: o gestor só podia **excluir o lançamento
inteiro** (perdendo km, horário e itens) ou ligar para o motorista pedir que removesse em Meus registros. Agora, na coluna **Fotos**, o
gestor toca **Remover foto**, vê todas as fotos daquele lançamento numa janela e remove a que quiser, com confirmação. Nada muda para o
motorista nem por baixo: o servidor já aceitava o gestor apagar desde a Etapa 5 — faltava o botão.

### Antes → Agora

| Antes | Agora |
|---|---|
| A coluna **Fotos** só mostrava a 1ª miniatura e *"+1"*/*"+2"* | Para o gestor, ao lado disso, o botão **Remover foto** |
| Para tirar uma foto errada, o gestor excluía o lançamento inteiro ou pedia ao motorista | Janela *"Fotos de (placa)"* com **todas** as fotos do lançamento e **Remover foto** em cada |
| — | Removeu a última? A janela fecha sozinha e a coluna volta a *"-"* |
| — | Fechou a janela depois de remover? A lista recarrega e mostra o que sobrou |

### As regras, com o cenário exato

**Preparação.** Como *Ana* (motorista ligada a um usuário), uma **Inspeção** de *AAA1A11* com **3 fotos** e um **Abastecimento** com
**1 foto** (roteiro da Etapa 5). Um usuário com perfil **Consulta**.

**1. O botão.** Como administrador, **Frota → Checklist Diário**: na linha da inspeção da Ana, a coluna **Fotos** mostra a 1ª miniatura,
*"+2"* e o botão **Remover foto**. A linha sem foto mostra só *"-"*, sem botão. O mesmo em **Frota → Abastecimentos**.

**2. Quem vê.** Como **Consulta**: a miniatura e o *"+2"*, **sem** o botão. Como *Ana*, abrindo a mesma lista: idem — ela remove as dela
em **Meus registros**.

**3. A janela.** **Remover foto** → janela *"Fotos de AAA1A11"*, com as **3** miniaturas (cada uma abre a foto em outra aba), um
**Remover foto** embaixo de cada e o botão **Fechar**. Na lista continua só uma miniatura por linha: as outras só carregam na janela.

**4. Cancelar não faz nada.** **Remover foto** na 2ª → *"Remover esta foto?"* → **Cancelar**: a foto fica, nada é enviado. **Fechar** sem
ter removido nada: a lista **não** recarrega.

**5. Remover.** De novo **Remover foto** na 2ª → **OK** → *"Foto removida"*; a janela passa a mostrar **2** fotos. A lista atrás **ainda não
mudou** (a janela segue aberta). **Fechar** → a lista recarrega: a coluna mostra a miniatura e *"+1"*.

**6. A última.** No **Abastecimento** da Ana (1 foto): **Remover foto** → **Remover foto** na janela → **OK** → *"Foto removida"*; a janela
**fecha sozinha**, a lista recarrega e a coluna mostra *"-"*.

**7. Duas telas.** Abra a janela da inspeção em duas abas. Na primeira, remova a 1ª foto. Na segunda (que ainda mostra 3), remova a
mesma: *"Foto não encontrada"* — e a foto some da janela do mesmo jeito, porque já não existia. Se era a última, a janela fecha e a lista
recarrega.

**8. Sem internet.** Desligue a rede e remova: *"Não foi possível remover a foto. Confira a internet e tente de novo."*; a janela fica
como estava e nada recarrega.

**9. O motorista não muda.** Como *Ana*, **Meus registros**: as miniaturas, **+ Foto** e **Remover foto** continuam iguais à Etapa 5.

### O que esta etapa não cobre

- **Remover foto na tela do celular do gestor** fora das duas listas (painel, alerta): só pelas listas **Checklist Diário** e
  **Abastecimentos**.
- **Saber quem removeu** uma foto (não há trilha): a foto some, e pronto.
- **Remover pela janela de edição** do lançamento (o lápis): a janela de fotos é a da coluna **Fotos**.
- O que já estava fora das fotos: foto por avaria (D15), foto na tela antiga **Novo Checklist** e no formulário do gestor, planilha e
  relatórios sem foto.

---

## Etapa 8 — Administrador pela tela, destinos cadastrados, condutor, saída da GMP e abastecimento sem foto (2026-10-28)

Cinco pedidos da empresa, feitos de uma vez. (1) O gestor da frota não conseguia fazer um **substituto administrador** sem pedir ao TI:
agora **Perfis de acesso** dá e tira **Administrador de Frota**. (2) O **Abastecimento** pedia foto do cupom e o cupom não vai pelo
sistema: o campo saiu. (3) Toda saída é **da GMP**: o portal parou de perguntar "Saindo de onde". (4) Há **carros do setor** que
qualquer funcionário pega para trabalho externo — o veículo ganha a marca **Liberado para funcionários** e, nele, a Saída pede **quem
vai dirigir**; o nome vai para a viagem e para a planilha. (5) O motorista pediu para cadastrar o destino **na hora**, sem depender do
sistema: o campo "Indo para onde" virou uma **lista** com o botão **+ Novo destino**, e o gestor ganhou a tela **Destinos**.

### Antes → Agora

| Antes | Agora |
|---|---|
| Em **Perfis de acesso** só havia **Motorista (padrão)** e **Consulta**; Administrador de Frota só no cadastro de usuário (tela do TI) | O seletor tem **Administrador de Frota**, com confirmação ao dar; tirar é escolher outro perfil. É a mesma marca do cadastro de usuário, vista de duas telas |
| Administrador do módulo aparecia como "Administrador", sem seletor | Só **superadmin** e **administrador do sistema** ficam sem seletor |
| **Abastecimento** com **Tirar foto** ("Foto do cupom") e **+ Foto** em Meus registros | Sem foto no abastecimento (Saída, Retorno e Inspeção continuam com foto) |
| **Saindo de onde** digitado em todo formulário de Saída | **Saindo de: GMP**, fixo; a viagem grava "GMP" sozinha |
| **Indo para onde** digitado à mão, de um jeito a cada vez ("Cliente X", "cliente x", "Cl. X") | **Lista de destinos** + **+ Novo destino** (nome e endereço) que o próprio motorista alimenta; nome repetido escolhe o que existe |
| Ninguém sabia quem dirigiu o carro do setor | Veículo **Liberado para funcionários** → a Saída pede **Quem vai dirigir (condutor)**; o nome aparece no cartão do motorista, na lista de Viagens e na planilha (coluna Condutor) |
| — | Tela **Frota → Destinos** para o gestor corrigir, desativar e reativar; "Excluir" desativa, as viagens antigas guardam o nome |

### As regras, com o cenário exato

**Preparação.** Um veículo *BBB2B22*; a motorista *Ana* ligada ao login dela; os usuários *Fabio* e *Bruno* com acesso ao módulo Frota e
sem perfil; o superadmin.

**1. Dar Administrador.** Como administrador, **Frota → Perfis de acesso**: na linha do *Fabio*, o seletor mostra **Motorista (padrão)**,
**Consulta** e **Administrador de Frota**. Escolha **Administrador de Frota** → *"Dar Administrador de Frota a Fabio? A pessoa passa a fazer
tudo no módulo, inclusive dar perfis."* → **Cancelar**: nada é gravado. De novo → **OK** → *"Perfil definido: Administrador de Frota"*. Na
tela de usuários do sistema, o *Fabio* aparece marcado em "administra o módulo Frota".

**2. O novo administrador faz tudo.** Como *Fabio*: **Frota** → **Meu painel** (o menu vira o do gestor) → **Perfis de acesso** → dá
**Consulta** ao *Bruno* → *"Perfil definido: Consulta"*. Tentar mudar a si mesmo é recusado: *"Você não pode mudar o seu próprio perfil por
esta tela."* — por isso sempre sobra pelo menos um administrador.

**3. Tirar.** Como administrador, na linha do *Fabio* escolha **Consulta** (sem pergunta) → *"Perfil definido: Consulta"*. O *Fabio* já não
grava nada no clique seguinte; o menu dele muda ao abrir o **Painel** ou recarregar a página (C22, resolvido para o Painel em 2026-10-29).

**4. Superadmin não se mexe.** Na linha do superadmin: etiqueta **Administrador** e *"Superadmin ou administrador do sistema: não se altera
por esta tela."*. Pela API: *"Este usuário é superadmin ou administrador do sistema e tem acesso total à frota. Isso não se altera por esta
tela."*.

**5. Abastecimento sem foto.** Como *Ana*, **Abastecimento**: não há **Tirar foto** nem "Foto do cupom"; salve; em **Meus registros** o
abastecimento aparece sem **+ Foto**. A **Saída** continua com **Tirar foto**.

**6. Carro liberado.** Como administrador, **Veículos → editar BBB2B22 → Liberado para funcionários → Salvar**: na lista, a coluna Condutor
mostra *"Funcionários"*.

**7. Saída: origem fixa, destino novo e condutor.** Como *Ana*, **Saída → BBB2B22**: aparece **Saindo de: GMP** e o campo **Quem vai dirigir
(condutor)**. Em **Indo para onde (destino)**, **+ Novo destino** → **Adicionar** sem nome → *"Informe o nome do destino"*; *Obra Beta* →
**Adicionar** → *"Destino adicionado"*, já selecionado. Marque os 12 itens, deixe o condutor vazio → **Salvar** → *"Informe quem vai
dirigir (condutor)"*. *Carlos* → **Salvar** → *"Saída registrada"*; o cartão: *"Você está com o veículo BBB2B22 desde …, destino Obra
Beta, condutor Carlos."*.

**8. Km menor e sem condutor.** Repita a saída com um km menor que o do veículo e sem condutor: a resposta é *"Informe quem vai dirigir
(condutor)"* — **não** a pergunta do km menor. Só com o condutor preenchido vem *"KM menor que o atual…"* e **Confirmar mesmo assim**.
(Senão o motorista confirmava o km, levava a recusa do condutor e tinha de confirmar de novo.)

**9. Destino repetido.** Como *Bruno* (ligado a um motorista), **Saída → + Novo destino → *obra beta*** → *"Esse destino já existia —
selecionado."* (maiúsculas não contam).

**10. O gestor vê.** **Viagens**: Origem *GMP*, Destino *Obra Beta*, Motorista *Ana*, **Condutor *Carlos***; a busca por *Carlos* acha.
**Exportar planilha → Viagens e KM**: Condutor = *Carlos*. **Destinos**: *Obra Beta*, cadastrado por *Ana*, **Ativo**.

**11. Renomear e desativar.** **Destinos → editar *Obra Beta* → *Obra Beta II***: a viagem da Ana continua *"Obra Beta"*. **Excluir** →
some da lista; **Mostrar: Todos** → **Desativado**; **Editar → Status Ativo** reativa. Se a *Ana* estava com a Saída aberta com esse
destino escolhido e salva depois de o gestor desativar: *"Destino não encontrado"* e a tela avisa *"O destino escolhido foi desativado.
Escolha outro."*, com a lista já atualizada.

**12. Carro comum.** Desmarque **Liberado para funcionários**: na Saída o campo de condutor não aparece (e o que estava digitado é
descartado ao trocar de veículo).

**13. Duas telas abertas (B81).** O administrador do sistema estava com o cadastro de usuário do *Fabio* aberto **antes** do passo 1 e
salva depois: o Administrador dado no passo 1 **some** (a tela dele manda a lista de módulos que carregou). Dê de novo pela tela do Frota.

### O que esta etapa não cobre

- **Saber quem deu ou tirou** um perfil (não há trilha); o menu de quem **deixa** de ser administrador só muda ao recarregar (C22).
- **Destinos:** acento conta como letra diferente ("Sao Paulo" ≠ "São Paulo"); o formulário de **Viagens** do gestor continua com destino
  em texto (B79); sem mapa; cadastrar de novo o nome de um desativado cria outro (B82).
- **Condutor:** texto livre, não lista de funcionários; obrigatório só na Saída do portal (B78); não há condutor no Retorno nem na Inspeção.
- **Foto do abastecimento:** o servidor e a coluna Fotos do gestor ficaram (B77) — só o portal parou de pedir.

---

## Etapa 9 — Endereço do destino (CEP ou à mão), destino da lista na Viagem do gestor e o endereço da GMP na origem (2026-10-29)

O André abriu **Frota → Viagens → Nova Viagem** e não achou a lista de destinos da Etapa 8: ela só existia no celular do motorista, e
naquela tela Origem e Destino continuavam sendo digitados. Ele pediu também um **endereço de verdade** para o destino — com o CEP
preenchendo a rua, ou à mão para quem não sabe o CEP — e, no meio da etapa, que a **origem** mostrasse o endereço da GMP. Agora o
destino é sempre escolhido de uma lista com endereço completo, nas três telas onde ele aparece, e a origem mostra de onde a viagem sai.

### Antes → Agora

| Antes | Agora |
|---|---|
| **Nova Viagem** (gestor): Origem e Destino digitados | **Saindo de: GMP — (endereço da GMP)**, fixo; **Destino** escolhido da lista, com **+ Novo destino** |
| "+ Novo destino": Nome e **Endereço (opcional)** num campo só | Nome + **CEP** (com **Buscar**) + Rua, Número, Complemento, Bairro, Cidade, Estado; obrigatórios rua, número, bairro, cidade e estado |
| Tela **Destinos**: Nome e Endereço em texto | O mesmo formulário com CEP; destino antigo mostra *"Endereço antigo: …"* para completar |
| Lista do motorista só com o nome ("Obra Beta") | Nome e cidade: *"Obra Beta — São Bernardo do Campo/SP"* |
| Portal: "Saindo de: GMP" | "Saindo de: GMP" e, embaixo, o endereço cadastrado em **Configurações → Empresa** |
| Botão **?** de ajuda flutuando no canto da tela (abria o guia "Dashboard Executivo") | Retirado de todas as telas (pedido do André; não era mais usado) |

### As regras, com o cenário exato

**Preparação.** Em **Configurações → Empresa**: endereço *Av. Angelo Demarchi 130, Batistini*, cidade *São Bernardo do Campo*, estado *SP*,
CEP *09844-100*. Um veículo *BBB2B22*; a motorista *Ana* ligada ao login dela.

**1. A origem mostra a GMP.** Como *Ana*, **Saída → BBB2B22**: *"Saindo de: GMP"* e, embaixo, *"Av. Angelo Demarchi 130, Batistini, São
Bernardo do Campo/SP, CEP 09844-100"*. Apague o CEP em Configurações e recarregue: a linha termina em *"/SP"*.

**2. CEP que preenche.** **+ Novo destino** → Nome *Obra Beta* → CEP *09844100* → **Buscar**: Rua, Bairro, Cidade e Estado se preenchem
(Número e Complemento continuam em branco). Número *130* → **Adicionar** → *"Destino adicionado"*; a lista mostra *"Obra Beta — São
Bernardo do Campo/SP"*, já escolhido.

**3. Sem CEP, à mão.** **+ Novo destino** → Nome *Cliente Zeta*, sem CEP, Rua *Rua A*, Número *S/N*, Bairro *Centro*, Cidade *Diadema*,
Estado *SP* → **Adicionar** → aceito. Repita sem o bairro → *"Informe o bairro do destino"*.

**4. CEP errado.** CEP *0984* → **Buscar** → *"CEP deve ter 8 dígitos"*. CEP *00000000* → **Buscar** → *"CEP não encontrado — preencha o
endereço à mão"*. Sem internet → *"Não foi possível consultar o CEP — preencha o endereço à mão"*. Em todos, os campos continuam
digitáveis.

**5. Nome repetido sem endereço.** **+ Novo destino** → Nome *obra beta*, nada mais → **Adicionar** → *"Esse destino já existia —
selecionado."* (não pede o endereço: o destino já existe).

**6. Enter não grava a Saída.** Com o bloco "+ Novo destino" aberto, tecle Enter no Nome: nada acontece; Enter no CEP: busca o CEP. A
Saída só grava pelo **Salvar**.

**7. Viagem do gestor.** Como administrador, **Frota → Viagens → Nova Viagem**: a linha *"Saindo de: GMP — Av. Angelo Demarchi 130,
Batistini, São Bernardo do Campo/SP, CEP 09844-100"* (não há campo de origem); **Destino** → *Obra Beta — São Bernardo do Campo/SP*;
salve. Na lista: Origem *GMP*, Destino *Obra Beta*. **+ Novo destino** com *Obra Beta* → *"Esse destino já estava cadastrado —
selecionamos ele."*.

**8. Viagem antiga.** Edite uma viagem anterior a esta etapa, com destino digitado: aparece *"Destino gravado: (o texto). Escolha da lista
só se quiser trocar."* e o seletor mostra **Manter o destino gravado**; salve sem mexer → continua igual. Se ela saiu de outro lugar,
aparece *"Origem gravada: (o texto)"* e a origem é mantida.

**9. Destino desativado.** **Destinos → Excluir** *Obra Beta*. Edite a viagem do passo 7: o destino aparece como *"Obra Beta (desativado)"*;
mude só o km → salva. Com uma **Nova Viagem** aberta e *Obra Beta* escolhida antes de desativar → **Salvar** → *"Destino não
encontrado"*; a lista se atualiza e a escolha fica vazia.

**10. Destino antigo.** **Destinos → Mostrar: Todos** → edite um destino cadastrado na Etapa 8 (só nome e endereço texto): aparece
*"Endereço antigo: (o texto)"* acima dos campos vazios. Status **Ativo** → **Salvar** → reativado, sem pedir endereço. Preencha só o CEP
e salve → *"Informe a rua (logradouro) do destino"* (começou a completar, tem de completar).

**11. Busca.** **Destinos**, buscar *09844100* (sem traço) ou *Batistini* → acha *Obra Beta*.

### O que esta etapa não cobre

- Mapa, distância ou rota; o endereço na planilha (a coluna Destino continua com o nome) — D19.
- Conferir se o CEP é da cidade digitada (B91); acento continua contando na duplicidade do nome (B86).
- A origem pela API continua aceitando outro lugar (B95); na tela ela é fixa.
- Renomear um destino não renomeia as viagens que já o usaram (B97).

---

## Etapa 10 — Voltar no topo dos formulários do portal (2026-10-30)

O motorista reclamou: para desistir de uma Saída, Retorno, Inspeção ou Abastecimento no celular, tinha de rolar a tela inteira — os
12 itens, as fotos, as observações — até o botão **Voltar** do rodapé. Agora o formulário tem um **← Voltar** também no topo, ao lado do
título.

### Antes → Agora

| Antes | Agora |
|---|---|
| "Voltar" só no rodapé do formulário | **← Voltar** no topo, ao lado do título, e o Voltar do rodapé continua |

### As regras, com o cenário exato

- **RN-F10.01 — os dois Voltar fazem o mesmo.** No celular, entre como motorista → **Saída** → toque **← Voltar** no topo: volta ao
  painel sem gravar nada. Vale para **Retorno**, **Inspeção** e **Abastecimento**. Enquanto o Salvar está gravando ("Salvando…"), os
  dois Voltar ficam apagados.

### O que esta etapa não cobre

- As telas do **gestor** (os formulários em janela) não mudaram: lá o Cancelar já fica visível.

## Etapa 11 — O km do cadastro não volta e a foto de tela aberta há muito tempo abre (2026-11-30)

Dois furos que ficaram anotados (C15 e C17). O primeiro apagava trabalho do motorista: com o cadastro de um veículo aberto no
escritório, o motorista lançava o km da saída no celular; quando o gestor salvava o cadastro (para trocar a cor, o setor), o km voltava
ao número velho — e o portal passava a perguntar menos, porque o "último registrado" tinha descido. Agora salvar o cadastro só grava o
km e o horímetro que o gestor **mexeu**. O segundo era a foto: o endereço de cada foto vale cerca de 2 horas, e a lista aberta desde cedo
abria uma página vazia ao clicar na miniatura. Agora o clique pega um endereço novo na hora.

### Antes → Agora

| Antes | Agora |
|---|---|
| Salvar o cadastro do veículo voltava o km/horímetro ao número de quando a janela abriu | O campo que o gestor **não mexeu** não é gravado: o número lançado pelo motorista fica |
| O gestor que corrigia o km enquanto o motorista lançava outro apagava o lançamento sem saber | O sistema avisa o número de agora e pede para conferir; salvar de novo grava o do gestor |
| Clicar na foto de uma lista aberta há mais de 2 horas abria uma página vazia | O clique busca um endereço novo e abre a foto |
| A miniatura que demorava a aparecer (lista longa, aberta há horas) ficava quebrada | Ela busca o endereço novo uma vez e aparece |

### As regras, com o cenário exato

**Preparação.** Como administrador: o carro *KMC0001* com **KM Atual** 1.800; um motorista (*Ana*) ligado a um usuário. Duas janelas do
navegador: uma do gestor, outra da Ana (ou o celular dela).

**1. O km do motorista fica (RN-F11.02).** Gestor: **Frota → Veículos** → **Editar** o *KMC0001* (a janela mostra KM Atual 1800) e
**deixe aberta**. Ana: **Meu painel → Abastecimento**, *KMC0001*, km **2500**, litros → **Salvar**. Gestor: troque só a **Cor** →
**Salvar** → *"Registro atualizado"*; a lista mostra **2.500 km**. (Antes voltava a 1.800.) Vale igual para o **Horímetro Atual** de uma
máquina.

**2. O gestor mexeu e o número mudou no meio (RN-F11.04).** Repita: gestor abre a edição (1800), Ana lança **2600**, o gestor troca o
**KM Atual** para **1900** → **Salvar** → aviso *"O KM atual deste veículo mudou para 2.600 km enquanto o cadastro estava aberto. Confira o
número e salve de novo."*; a janela fica aberta com o 1900 digitado e nada é gravado (nem a cor). Se o gestor confere e quer mesmo 1900,
**Salvar** de novo grava 1.900. Numa máquina, *"O horímetro atual deste veículo mudou para … h enquanto o cadastro estava aberto. Confira
o número e salve de novo."*. Se os dois mudaram, aparece o do km.

**3. A correção do número errado continua (RN-F11.03).** Com o KM Atual em 18.000 por engano (C16), o gestor abre, digita **1800** e
salva → grava 1.800 (ninguém lançou nada no meio, então não há aviso).

**4. Digitar o mesmo número que o motorista passa (RN-F11.05).** Gestor abre (1800), Ana lança 2500, o gestor digita **2500** → salva sem
aviso.

**5. A foto abre (RN-F11.11).** Abra **Checklist Diário** (ou **Meus registros** da Ana) e deixe a tela parada por mais de 2 horas (ou
teste no dia seguinte sem recarregar). Clique na miniatura → a foto abre numa aba nova. Ctrl+clique (ou o botão do meio) continua
abrindo o endereço antigo — esse ainda vence. Foto removida por outra pessoa nesse meio tempo → a aba fecha e aparece *"Foto não
encontrada"*; sem internet, *"Não foi possível abrir a foto. Confira a internet e tente de novo."*. Navegador que bloqueia janelas
novas: *"O navegador bloqueou a nova aba. Permita abrir janelas deste site e tente de novo."*.

**6. Quem vê a foto (RN-F11.10).** O endereço novo segue a mesma regra das listas: o gestor e o Consulta pegam o de qualquer foto; o
motorista, só o das dele. Pedido de foto de outro motorista responde *"Foto não encontrada"* (o mesmo de uma foto que não existe).

### O que esta etapa não cobre

- O km digitado errado **para cima** pelo portal continua fazendo o portal perguntar para todo mundo (C16); o gestor corrige no cadastro.
- As telas de Viagens, Abastecimentos e Manutenções do gestor continuam subindo o km do veículo como antes (só sobem — nunca descem).
- Ctrl+clique e "abrir em nova aba" usam o endereço da lista, que ainda vence em 2 horas.

## Etapa 12 — km, datas dos relatórios e CEP conferidos (2026-11-30)

Três conferências que ficaram anotadas (E11, E15 e C28). Nenhuma aparece no uso normal — o formulário do escritório manda número, o
calendário manda data certa —, mas cada uma deixava um número errado entrar calado: um km digitado com vírgula virava "vazio" (e, no
cadastro do veículo, **apagava** o km); escolher a data inicial depois da final mostrava as tabelas vazias como se não houvesse gasto; e
um CEP incompleto da empresa aparecia assim na linha de onde as viagens saem.

### Antes → Agora

| Antes | Agora |
|---|---|
| km com vírgula ou letras ("130,5", "abc") nas telas do escritório era aceito e o km ficava vazio; no cadastro do veículo, apagava o km | Recusado com *"KM inválido"*; nada é gravado e o número de antes fica |
| km negativo (na próxima revisão da manutenção, por exemplo) era gravado | Recusado com *"KM inválido"* |
| Apagar o km da viagem ou da manutenção ao editar (chamada direta) gravava **0** | Mantém o número gravado (como o formulário já fazia) |
| Horímetro torto no cadastro do veículo virava 0 | Recusado com *"Horímetro inválido"* |
| Relatórios com a data inicial depois da final: tabelas vazias, sem explicação | Aviso *"A data inicial (30/11/2026) é depois da data final (01/11/2026). Corrija o período."*; as tabelas ficam as do último período |
| **Exportar planilha** com o período invertido baixava uma planilha vazia | Mostra o mesmo aviso e não baixa |
| Data torta por chamada direta ("outubro", "2026-02-30") comparava como texto | Recusada: *"Data inicial inválida. Use o formato AAAA-MM-DD."* (ou *"Data final…"*) |
| CEP da empresa em Configurações era texto livre; "CEP 123" saía assim na linha "Saindo de: GMP" | O campo aceita só números e formata (09844-100), com aviso enquanto incompleto; CEP sem 8 números não aparece na origem |

### As regras, com o cenário exato

**1. km torto no escritório (RN-F12.01/02).** O formulário só deixa digitar número; o cenário é de chamada direta (ou de um navegador
que deixe passar). Ex.: `POST /api/frotas/abastecimentos` com `km_abastecimento: "130,5"` → *"KM inválido"* e nada gravado. Vale para
**KM Atual** (veículo), **KM no abastecimento**, **KM saída**, **KM retorno**, **KM rodado**, o **KM** do checklist do escritório, **KM na
manutenção** e **Próxima revisão (KM)**. Ponto decimal vale (`"130.5"`); zero vale; vazio = não informado.

**2. Número antigo não trava a edição (RN-F12.03).** Um registro gravado antes desta etapa com km negativo (só por chamada direta) abre
no formulário com esse número; salvar mudando outro campo (a descrição, o destino) grava normalmente. Trocar o km por outro número torto
é recusado.

**3. Vazio na edição mantém (RN-F12.04).** Na edição de **Viagens** e **Manutenções**, km vazio mantém o gravado. Em **Abastecimentos**,
apagar o km apaga (o de antes). No **Novo Veículo**, km vazio vira 0.

**4. Período invertido em Relatórios (RN-F12.06/08).** **Frota → Relatórios**: data inicial **30/11/2026** → as tabelas recarregam
(*"Período: a partir de 30/11/2026"*). Data final **01/11/2026** → aparece embaixo das datas *"A data inicial (30/11/2026) é depois da
data final (01/11/2026). Corrija o período."*; as tabelas e a linha *"Período: a partir de 30/11/2026"* não mudam; **Filtrar período** e
**Atualizar** não fazem nada. **Exportar planilha** → o mesmo texto em aviso vermelho, sem download. Troque a final para **15/12/2026** →
o aviso some e as tabelas recarregam (*"Período: 30/11/2026 a 15/12/2026"*). O mesmo dia nas duas datas vale. O aviso não sai na
impressão.

**5. Data torta por chamada direta (RN-F12.05).** `GET /api/frotas/relatorios/consumo?data_inicio=outubro` → *"Data inicial inválida.
Use o formato AAAA-MM-DD."*; `data_fim=2026-02-30` → *"Data final inválida. Use o formato AAAA-MM-DD."*. Vale também para o custo por
veículo e para a planilha.

**6. CEP da empresa (RN-F12.09/10).** **Configurações → Empresa → CEP**: digite `0984a4` → o campo mostra **09844** e, embaixo,
*"CEP incompleto: digite os 8 números."*; continue até **09844-100** → o aviso some. Colar *"CEP: 09820000"* vira **09820-000**. Com um CEP
incompleto gravado, o portal (**Saída**) e a **Nova Viagem** do escritório mostram o endereço da GMP **sem** o CEP; com os 8 números,
*"…, CEP 09844-100"*.

### O que esta etapa não cobre

- O **pedido de compra** (Compras) continua usando o CEP da empresa como está gravado; um CEP torto de antes só some ao ser redigitado
  em Configurações (C30).
- Configurações continua salvando a cada tecla: um CEP incompleto **fica gravado** (com o aviso); quem o lê na Frota o deixa de fora.
- O km com **vírgula** não é convertido (B106); a pergunta do km menor nas telas do escritório continua só no portal (B36).

## Etapa 13 — Salvar o cadastro do veículo não volta mais o Status (2026-12-01)

O furo que sobrou da Etapa 11 (C29). Com o cadastro de um veículo aberto no escritório, alguém lança uma manutenção **em andamento**
para ele — o veículo passa para **manutencao** na hora. Quando o gestor salvava o cadastro (para trocar a cor, o setor), o Status voltava
a **ativo**, e o veículo parado na oficina aparecia como disponível. Agora o Status segue a mesma regra do km: salvar só grava o Status
que o gestor **mexeu**.

### Antes → Agora

| Antes | Agora |
|---|---|
| Salvar o cadastro do veículo voltava o Status ao de quando a janela abriu (a manutenção lançada no meio sumia) | O Status que o gestor **não mexeu** não é gravado: o **manutencao** fica |
| O gestor que mudava o Status enquanto alguém lançava uma manutenção gravava por cima sem saber | O sistema avisa o Status de agora e pede para conferir; salvar de novo grava o do gestor |
| Qualquer texto no Status era aceito (só por chamada direta; a tela oferece os quatro) | Recusado com *"Status inválido"* |

### As regras, com o cenário exato

**Preparação.** Como administrador: o carro *STA0001* com **Status** ativo. Duas janelas do navegador (ou duas abas), ambas como gestor.

**1. O Status da manutenção fica (RN-F13.02).** Janela 1: **Frota → Veículos** → **Editar** o *STA0001* (Status **ativo**) e **deixe
aberta**. Janela 2: **Frota → Manutenções** → **Nova Manutenção**, veículo *STA0001*, uma descrição, **Status em andamento** → **Salvar** (a lista de
Veículos passa a mostrar **manutencao**). Janela 1: troque só a **Cor** → **Salvar** → *"Registro atualizado"*; a lista mostra
**manutencao**. (Antes voltava a **ativo**.)

**2. O gestor mexeu e o Status mudou no meio (RN-F13.04).** Repita com o Status de volta em **ativo**: janela 1 abre a edição, janela 2
lança a manutenção em andamento, janela 1 troca o **Status** para **inativo** → **Salvar** → aviso *"O status deste veículo mudou para
Manutenção enquanto o cadastro estava aberto. Confira e salve de novo."*; a janela fica aberta com **inativo** escolhido e nada é gravado
(nem a cor). Se o gestor confere e quer mesmo **inativo**, **Salvar** de novo grava. Se o km também mudou no meio, aparece o aviso do km
(um de cada vez).

**3. Fim da manutenção (RN-F13.03).** Com o veículo em **manutencao** (ninguém lançando nada), o gestor abre, escolhe **ativo** e salva
→ grava sem aviso.

**4. Escolher o mesmo que mudou passa (RN-F13.05).** Janela 1 abre (ativo), janela 2 lança a manutenção, janela 1 escolhe **manutencao**
→ salva sem aviso.

**5. Status fora da lista (RN-F13.07, chamada direta).** `PUT /api/frotas/veiculos/:id` ou `POST /api/frotas/veiculos` com
`status: "parado"` → *"Status inválido"*, nada gravado. Um veículo antigo com um Status fora da lista continua editável sem trocar o
Status.

### O que esta etapa não cobre

- **Concluir a manutenção não devolve o veículo a ativo** — o gestor troca o Status à mão (como antes). *(Resolvido na Etapa 14, abaixo.)*
- O Status dos outros cadastros (motorista, documento, multa) continua como antes: ninguém os muda com a janela aberta.

## Etapa 14 — Concluir a manutenção libera o veículo (2026-12-01)

Lançar uma manutenção **em andamento** põe o veículo em manutenção — e o portal não deixa o motorista sair com ele. Mas concluir essa
manutenção (ou excluí-la) **não liberava** o veículo: ele ficava "em manutenção" até alguém lembrar de trocar o Status no cadastro, e
enquanto isso o motorista recebia *"Veículo em manutenção. Fale com o gestor da frota."* e o painel contava um carro parado a mais. Agora
o veículo sai da manutenção sozinho quando a última manutenção em andamento dele termina, e a tela diz o que aconteceu com o veículo.

### Antes → Agora

| Antes | Agora |
|---|---|
| Concluir a manutenção em andamento deixava o veículo em **manutencao** (o motorista travado no portal) | O veículo volta a **ativo** — se não sobra outra manutenção em andamento dele |
| Excluir a manutenção em andamento deixava o veículo em **manutencao** | Volta a **ativo** (mesma regra) |
| Editar uma manutenção Planejada para **Em andamento** não mexia no veículo | Põe o veículo em manutenção, como ao criar |
| Trocar o veículo de uma manutenção em andamento deixava o antigo preso e o novo livre | O antigo volta, o novo entra |
| Lançar manutenção em andamento num veículo **vendido** ou **inativo** o punha em **manutencao** | O vendido e o inativo ficam como estão |
| A lista de Manutenções não mostrava o Status; o formulário mostrava *agendada*, *em andamento*, *concluida* | Coluna **Status** e o formulário com **Planejada**, **Em andamento**, **Concluída** |
| Salvar só dizia *"Registro atualizado"* | Mais o aviso do veículo: *"voltou para Ativo"*, *"entrou em manutenção"* ou *"continua em manutenção: há outra…"* |

### As regras, com o cenário exato

**Preparação.** Como administrador: o carro *STA0001* **ativo**, um segundo carro *STA0002*, e um motorista ligado a um usuário.

**1. Concluir libera (RN-F14.01).** **Frota → Manutenções** → **Nova Manutenção**: *STA0001*, "Freio", **Status Em andamento** →
**Salvar** → *"Registro criado"* e *"O veículo STA0001 entrou em manutenção."*. O motorista, no portal, abre **Saída**: o carro aparece
*"(em manutenção — indisponível)"*. **Editar** a manutenção → **Concluída** → **Salvar** → *"Registro atualizado"* e *"O veículo STA0001
voltou para Ativo."*. O motorista volta e abre a **Saída** de novo: o carro está disponível.

**2. Outra em andamento segura (RN-F14.02 e 12).** Duas manutenções **Em andamento** para o *STA0001*. Concluir a primeira → *"O veículo
STA0001 continua em manutenção: há outra manutenção em andamento dele."* (a coluna **Status** mostra qual). Concluir a segunda →
*"voltou para Ativo"*.

**3. Excluir libera (RN-F14.06).** Uma manutenção **Em andamento** → lixeira → confirmar → *"Registro excluído"* e *"O veículo STA0001
voltou para Ativo."*. Excluir uma **Planejada** não mexe no veículo.

**4. Trocar o veículo (RN-F14.07).** Uma **Em andamento** do *STA0001* → **Editar** → veículo *STA0002* → **Salvar** → *"O veículo
STA0001 voltou para Ativo."* e *"O veículo STA0002 entrou em manutenção."*.

**5. Só ativo entra; o Status trocado à mão fica (RN-F14.03 e 05).** Ponha o *STA0002* (sem manutenção em andamento) como **vendido**
em **Veículos**; lance uma **Em andamento** para ele → só *"Registro criado"*; o carro continua **vendido**, e concluir não o reativa.
Com o *STA0001* em manutenção, troque o Status dele para **inativo** em **Veículos**; concluir a manutenção → continua **inativo**.

**6. Editar sem mudar o Status não mexe (RN-F14.08).** Com uma **Em andamento** e o carro liberado à mão (**ativo** em **Veículos**),
corrija só o **Custo** da manutenção → *"Registro atualizado"*, sem aviso; o carro continua **ativo**.

**7. Só o gestor libera (RN-F14.11).** Como o motorista (usuário sem perfil de gestor), lance pela tela de **Manutenções** uma
**Em andamento** e conclua-a: a manutenção fica **Concluída**, mas o carro continua **manutencao** (sem aviso) — quem libera é o gestor,
concluindo ou trocando o Status no cadastro.

**8. Formulário aberto antes (RN-F14.13).** Duas janelas do gestor com a mesma manutenção **Em andamento** aberta para edição. Na
janela 1, **Concluída** → **Salvar** (*"voltou para Ativo"*). Na janela 2, mude só o **Custo** → **Salvar** → *"O status desta manutenção
mudou enquanto ela estava aberta. Feche, abra de novo e confira."*; nada gravado (a manutenção continua Concluída e o carro ativo).

### O que esta etapa não cobre

- Um veículo posto em **manutencao** à mão volta a ativo quando o gestor conclui a última manutenção em andamento dele (D20).
- O status da manutenção continua aceitando texto fora da lista por chamada direta (D21).
- O portal aberto antes da conclusão continua mostrando o carro indisponível até o motorista voltar e abrir de novo (D22).

## Etapa 327 — O status da manutenção conferido ao salvar (2026-12-10)

A tela de Manutenções sempre ofereceu três status — **Planejada**, **Em andamento** e **Concluída** —, mas o sistema gravava qualquer
texto que chegasse por outro caminho (uma integração, uma chamada direta). Um *"em andamento"* escrito com espaço, por exemplo, não punha
o veículo em manutenção e aparecia cru na lista. Agora o sistema só aceita os três; o que já estiver gravado com outro texto continua
abrindo e salvando, e a tela avisa.

### Antes → Agora

| Antes | Agora |
|---|---|
| Por chamada direta, qualquer texto no status gravava (*"cancelada"*, *"Concluida"*, *"em andamento"*) | Recusado: *"Status da manutenção inválido. Use agendada (Planejada), em_andamento (Em andamento) ou concluida (Concluída)."*, nada gravado |
| *" em_andamento "* (com espaço) gravava com espaço e **não** punha o veículo em manutenção | Grava *em_andamento* e põe o veículo em manutenção |
| Editar com o status vazio gravava o status vazio | Mantém o status gravado |
| A manutenção antiga com outro texto abria com o Status em **"Selecione..."** (o valor real escondido) | O select mostra *"(texto) (fora da lista)"* e o aviso *"Status gravado fora da lista: …"* |

### As regras, com o cenário exato

**Preparação.** Como administrador, um carro *STA0001* **ativo**.

**1. A tela continua igual (RN-327.01).** **Frota → Manutenções** → **Nova Manutenção**: *STA0001*, "Freio", **Status Em andamento** →
**Salvar** → *"Registro criado"* e *"O veículo STA0001 entrou em manutenção."*. O select tem só **Planejada**, **Em andamento** e
**Concluída** — pela tela não há como mandar outro valor.

**2. Outro valor é recusado (RN-327.01/02).** Só por chamada direta à API (ferramenta de teste ou integração):
`POST /api/frotas/manutencoes` com `{"veiculo_id": <id>, "descricao": "Freio", "status": "cancelada"}` → **400** *"Status da manutenção
inválido. Use agendada (Planejada), em_andamento (Em andamento) ou concluida (Concluída)."*; nada aparece na lista. O mesmo ao editar
uma manutenção trocando o status para *"finalizada"* — nem o custo mandado junto é gravado, e o veículo não sai da manutenção.

**3. A manutenção antiga continua editável (RN-327.03, B115).** Uma manutenção gravada antes com outro texto (para simular, só pelo banco
de teste: `UPDATE frotas_manutencoes SET status = 'Finalizada' WHERE id = <id>`). Na lista, a coluna **Status** mostra *Finalizada*.
**Editar** → o Status mostra *"Finalizada (fora da lista)"* e, embaixo, *"Status gravado fora da lista: "Finalizada". Escolha Planejada,
Em andamento ou Concluída; sem mexer, ele fica como está."*. Mude só o **Custo** → **Salvar** → *"Registro atualizado"*; o status continua
*Finalizada*.

**4. Trocar para um da lista (RN-327.04, B116).** Na mesma manutenção, **Editar** → escolha **Concluída**: a opção antiga e o aviso somem
→ **Salvar** → *"Registro atualizado"*; a coluna mostra **Concluída**.

### O que esta etapa não cobre

- Os textos antigos não são convertidos sozinhos: a consulta **A10** os acha; quem arruma é o gestor, abrindo e escolhendo um dos três.
- Depois de escolher um status da lista na edição, a opção antiga some; para voltar a ela, **Cancelar** e abrir de novo.
- O portal aberto antes da conclusão continua mostrando o carro indisponível até o motorista voltar e abrir de novo (D22 — resolvida na
  Etapa 328, logo abaixo).

## Etapa 328 — O portal do motorista com a lista de veículos atualizada (2026-12-10)

O motorista costuma abrir o portal no começo do dia e deixar o celular com a tela aberta. Se, nesse meio-tempo, o gestor punha um carro
em manutenção, a **Saída** ainda o oferecia como livre: o motorista escolhia, respondia os 12 itens e só no **Salvar** recebia *"Veículo
em manutenção. Fale com o gestor da frota."*. O contrário também: o carro liberado pelo gestor continuava *"indisponível"* até o motorista
sair e entrar de novo. Agora a Saída lê a lista de veículos de novo toda vez que é aberta, e também quando o motorista volta para a tela.

### Antes → Agora

| Antes | Agora |
|---|---|
| A **Saída** usava a lista de veículos lida quando o painel abriu (podia ser de horas antes) | Tocar em **Saída** lê a lista de novo; o formulário abre na hora e a lista se atualiza assim que chega |
| Com a Saída aberta, desbloquear o celular ou voltar para a aba não mudava nada | Voltar para a tela com a Saída aberta lê a lista de novo |
| O carro já escolhido que entrou em manutenção ficava escolhido até o **Salvar** recusar | A escolha zera e aparece *"O veículo escolhido ficou indisponível (entrou em manutenção ou já saiu com outro motorista). Escolha outro."* |
| O carro liberado pelo gestor continuava *"(em manutenção — indisponível)"* | Aparece disponível na próxima abertura da Saída |

### As regras, com o cenário exato

**Preparação.** Como administrador, o carro *STA0001* **ativo** e um motorista ligado a um usuário; o motorista com o portal aberto no
celular (ou noutra janela), na tela inicial.

**1. Abrir a Saída lê de novo (RN-328.01).** Com o portal do motorista parado na tela inicial, o gestor lança em **Frota → Manutenções**
uma manutenção **Em andamento** para o *STA0001* (*"O veículo STA0001 entrou em manutenção."*). O motorista, **sem recarregar a página**,
toca em **Saída** → o *STA0001* aparece *"(em manutenção — indisponível)"* e não pode ser escolhido. O gestor conclui a manutenção
(*"voltou para Ativo"*); o motorista toca em **← Voltar** e em **Saída** de novo → o carro está disponível.

**2. O escolhido que ficou indisponível (RN-328.02/03).** O motorista abre a **Saída** e escolhe o *STA0001*. Troca de aba (ou bloqueia
o celular). O gestor lança uma manutenção **Em andamento** para o *STA0001*. O motorista volta para a aba → o campo **Veículo** volta
para *"Escolha o veículo…"* e aparece *"O veículo escolhido ficou indisponível (entrou em manutenção ou já saiu com outro motorista).
Escolha outro."*. Escolher outro carro tira o aviso.

**3. Quem decide continua sendo o servidor (RN-328.05).** Se a lista não chegou a ser lida (sem internet na hora de abrir), o formulário
abre com a lista de antes; o **Salvar** com o carro em manutenção recusa com *"Veículo em manutenção. Fale com o gestor da frota."* e
nada é gravado.

### O que esta etapa não cobre

- Com a Saída aberta **e à vista**, a lista não se atualiza sozinha (só ao abrir a Saída, ao voltar para a tela ou depois de uma recusa
  do Salvar).
- O **Abastecimento** e a **Inspeção** continuam com a lista do painel (a inspeção pode ser feita com o carro em manutenção; o
  abastecimento não confere manutenção).

## Etapa 356 — A revisão que vale, o "Novo Checklist" fora, o consumo em Meus registros e o menu sem recarregar (2026-12-14)

Quatro ajustes pequenos que o uso real pediu. Depois de registrar a revisão nova de um carro, o painel continuava acusando a revisão
**antiga** como vencida, para sempre. A tela **Checklist Diário** ainda oferecia o formulário antigo de 7 itens, sem avarias, ao lado do
registro completo do portal. O motorista não via quanto o carro fez por litro. E quem perdia o Administrador de Frota continuava com o
menu de administrador até recarregar a página.

### Antes → Agora

| Antes | Agora |
|---|---|
| Registrada a revisão nova, a antiga continuava no painel como *Manutenção — placa* crítica, e contava no cartão *Manutenção vencida* | Vale só a revisão mais recente de cada veículo; a antiga para de alertar |
| Uma revisão **Planejada** contava como as outras | A planejada não cala a última revisão feita |
| **Checklist Diário** tinha o botão **Novo Checklist** (7 itens sim/não, sem avarias) | O botão saiu; o subtítulo diz *"Registros de saída, retorno e inspeção feitos pelo Portal do motorista"*; os registros antigos continuam |
| **Meus registros** mostrava litros, km e valor do abastecimento | Mostra também *"Consumo: 10,00 km/L"* (carro) ou *"Consumo: 2,50 L/h"* (máquina) |
| Quem deixava de ser administrador via o menu velho até recarregar (só o Painel e o portal acertavam) | O menu se acerta na resposta seguinte de qualquer tela do Frota |

### As regras, com o cenário exato

**Preparação.** Como administrador da Frota: o carro *REV0001* com **KM Atual** 12000; o carro *CON0001* e a máquina *MAQ0356*
(Medição **Horímetro**, Horímetro Atual 100); um motorista ligado ao usuário da Ana; um segundo usuário (Fabio) marcado como
**Administrador de Frota** em **Frota → Perfis de acesso**.

**1. A revisão antiga para de alertar (RN-356.01).** Em **Frota → Manutenções**, **Nova Manutenção** para o *REV0001*: data 01/06/2026,
**Próx. revisão KM** 10000, status Concluída. No **Dashboard Frota**, **Atualizar** → aparece *Manutenção — REV0001* entre os alertas, e
o cartão **Manutenção vencida** conta 1. Lance outra para o *REV0001*: data 01/12/2026, **Próx. revisão KM** 20000. **Atualizar** → o
alerta some e o cartão volta a 0 (a nova vale: faltam 8.000 km).

**2. A data manda, não a ordem de lançamento (RN-356.01).** Lance agora uma terceira para o *REV0001* com data **01/05/2026** e
**Próx. revisão KM** 10000 (um lançamento atrasado). **Atualizar** → nada alerta: a de dezembro continua valendo.

**3. A planejada não cala a feita (RN-356.02).** Para outro carro com 12000 km, uma revisão **Concluída** de 01/06/2026 com próxima em
10000 (alerta) e depois uma **Planejada** de 20/12/2026 com próxima em 20000 → o alerta da feita **continua**.

**4. O "Novo Checklist" saiu (RN-356.03).** Abra **Frota → Checklist Diário** → não há botão **Novo Checklist**; o subtítulo é
*"Registros de saída, retorno e inspeção feitos pelo Portal do motorista"*; os registros antigos (os da tela antiga também) continuam na
lista, com **Tratar pendência** e **Fotos**. Abra **Abastecimentos** → o **Novo Abastecimento** continua.

**5. O consumo em Meus registros (RN-356.04).** Como a Ana, no portal: dois **Abastecimentos** no *CON0001* (km 1000 com 30 L; km 1400 com
40 L). Em **Meus registros** → o de 40 L mostra *"Consumo: 10,00 km/L"*; o primeiro não mostra linha de consumo. Na máquina: o gestor
lança em **Abastecimentos** um com **Horímetro** 100 e 15 L; a Ana lança pelo portal um com 108 h e 20 L → *"Consumo: 2,50 L/h"* — o
mesmo número da coluna **Km/L** da lista do gestor.

**6. O menu sem recarregar (RN-356.05/06).** Fabio entra numa janela e abre **Frota → Veículos** (o menu dele tem **Perfis de acesso**).
Noutra janela, o administrador muda o perfil do Fabio para **Consulta**. Fabio, **sem recarregar**, clica em **Abastecimentos** no menu →
o menu perde **Perfis de acesso**. (Se ele clicar direto em **Perfis de acesso** antes, aparece *"Sem permissão para esta operação"* e o
menu se acerta na mesma hora.)

### O que esta etapa não cobre

- O menu muda na resposta seguinte de uma tela do Frota, não no mesmo instante (C32).
- A rota de criar checklist pela API continua (B118); só a tela saiu.
- O alerta de consumo baixo da máquina (D12) e a pergunta do km menor nas telas do gestor (B36) — feitos na Etapa 357.

## Etapa 357 — O km menor pergunta também nas telas do escritório, e o consumo esperado da máquina (2026-12-14)

Dois buracos de dado que o uso pediu. No portal, um km menor que o do carro já parava e perguntava; pelo escritório, o mesmo número
errado entrava calado e bagunçava o km/L e a revisão. E a máquina mostrava os litros por hora de cada abastecimento, mas não havia com o
que comparar: um horímetro digitado errado passava sem aviso.

### Antes → Agora

| Antes | Agora |
|---|---|
| **Novo Abastecimento**, **Nova Viagem** e **Nova Manutenção** gravavam qualquer km/horímetro, mesmo menor que o atual do veículo | Aparece o aviso *"KM menor que o atual do veículo (1.800 km). Confira o hodômetro antes de salvar."* com o botão **Confirmar mesmo assim** |
| Só o portal perguntava | O portal e o escritório perguntam com a mesma frase; **editar** uma linha continua sem pergunta |
| O cadastro do veículo tinha só o **Consumo esperado (km/L)**, e o campo recusava casa decimal (8,5) | Tem também **Consumo esperado (L/h, máquina)**; os dois aceitam decimal |
| Consumo baixo só alertava no carro (km/L) | A máquina com o esperado preenchido alerta *"Consumo baixo — PLACA"* quando um abastecimento fica abaixo da metade do esperado |

### As regras, com o cenário exato

**Preparação.** Como administrador da Frota: o carro *KMG0001* com **KM Atual** 1800; a máquina *MAQ0357* (Medição **Horímetro**,
Horímetro Atual 125); um motorista ligado ao usuário da Ana.

**1. O escritório lança um km menor (RN-357.01/02/06).** **Frota → Abastecimentos → Novo Abastecimento**: *KMG0001*, 10 L, **KM** 900,
**Salvar** → o formulário continua aberto com o aviso *"KM menor que o atual do veículo (1.800 km). Confira o hodômetro antes de
salvar."* e o botão **Confirmar mesmo assim**; nada foi gravado. Clique em **Confirmar mesmo assim** → *Registro criado*; o carro
continua com 1800 km.

**2. Mexer no formulário desfaz a pergunta.** Repita o passo 1 até o aviso; troque os litros para 12 → o aviso some; **Salvar** pergunta
de novo.

**3. A máquina pergunta pelo horímetro.** **Novo Abastecimento** para a *MAQ0357* com **Horímetro** 100 → *"Horímetro menor que o atual
do veículo (125 h). Confira o painel antes de salvar."*

**4. Viagem e manutenção (RN-357.01, B124).** **Nova Viagem** do *KMG0001*, status **Concluída**, KM saída 1500 e KM retorno 1900 →
grava sem pergunta (vale o retorno). **Nova Viagem** só com KM saída 1000 → pergunta. **Nova Manutenção** com **KM** 1000 → pergunta;
com **Próx. revisão KM** baixo e sem KM → não pergunta.

**5. Editar não pergunta (RN-357.03).** Abra um abastecimento da lista, troque o KM para 1700, **Salvar** → *Registro atualizado*, sem
aviso.

**6. O consumo esperado da máquina (RN-357.07).** **Frota → Veículos**, edite a *MAQ0357*: **Consumo esperado (L/h, máquina)** 4 →
salva. Apagar o campo e salvar → fica vazio (sem alerta).

**7. O alerta de consumo baixo (RN-357.08).** Com o esperado em 4: o gestor lança um abastecimento da *MAQ0357* com **Horímetro** 125 e
30 L; a Ana, pelo portal, um com 135 h e 8 L. O gestor lança um atrasado com 130 h e 12 L (pergunta; **Confirmar mesmo assim**). No
**Dashboard Frota**, **Atualizar** → *"Consumo baixo — MAQ0357"*, *"Abastecimento de DD/MM/AAAA: 1,60 L/h (esperado 4,00 L/h)"* (o de
135 h: 8 L em 5 h). O de 130 h (12 L em 5 h = 2,40 L/h) não alerta: a metade de 4 é 2. Apague o esperado no cadastro → o alerta some.

### O que esta etapa não cobre

- Editar uma linha pelo escritório continua gravando qualquer km (C33, B123).
- Consumo **acima** do esperado na máquina não alerta (C34, B125). *Alerta desde a Etapa 376.*
- A pergunta não vale para o cadastro do veículo (o KM Atual do cadastro tem a regra própria da Etapa 11) nem para o checklist pela API.

### Verificação

Final das Etapas 356 e 357 (2026-12-14, depois de `16e7d00b`), uma suíte por vez: `npm run test:api` **768/770 arquivos OK** — as 2
falhas são das Propostas e já existiam (`propostaBilingueTemplate` 7/1, `propostaPdfExigeLogin` 3/1); `test:almoxarifado` **44/44**;
tela **321 suítes, 3.963/3.963 testes**, rodada em duas metades (`src/components/`: 273 suítes / 3.438; o resto: 48 / 525) porque a rodada
inteira foi parada pelo sistema por falta de memória; `CI=true npx react-scripts build` **"Compiled successfully."**. Etapa 357:
servidor `frotasEtapa357` **9/9** e os 38 arquivos de Frota **38/38**; tela `FrotasEtapa357` **5/5** e os vizinhos (frotas, Layout, api)
**34 suítes / 351 testes**. Controle positivo: servidor 10 sabotagens, tela 7 — todas vermelhas no cenário que as nomeia.
`test:validation`, `test:safealter` e `test:sqlite` não foram rodados (E39).

## Etapa 376 — A viagem que não voltou, filtros, datas, todos os alertas e consumo alto (2026-12-21)

A seção completa (Antes → Agora, cenários com as mensagens, decisões **B1856** a **B1861**) está em
[`almoxarifado-novidades-por-etapa.md`](../almoxarifado-novidades-por-etapa.md), "Etapa 376". O roteiro de teste está no guia ([`README.md`](README.md)).

## Etapa 378 — O filtro no Checklist Diário e em Multas, e a planilha de um veículo só (2026-12-21)

A seção completa (Antes → Agora, cenários com as mensagens, decisões **B1883** a **B1885**) está em
[`almoxarifado-novidades-por-etapa.md`](../almoxarifado-novidades-por-etapa.md), "Etapa 378". O roteiro de teste está no guia ([`README.md`](README.md)).

| Antes | Agora |
|---|---|
| **Checklist Diário** e **Multas** só com a busca | Veículo, **De** e **Até**, como em Abastecimentos, Viagens e Manutenções |
| A planilha sempre com todos os veículos | **Relatórios → Planilha de**: a planilha de uma placa só (`controle-de-frota-(placa)-(data).xlsx`) |

**Cenário.** O gestor quer as multas do caminhão no trimestre: em **Multas**, escolhe a placa e as datas; a multa lançada sem data da infração entra pelo dia em
que foi lançada. Depois, em **Relatórios**, **Planilha de** → a placa → **Exportar planilha**: o arquivo traz só aquele veículo nas abas de lançamento.

## Onde estamos e o que vem a seguir

- **Feito:** Etapa 1 — portal do motorista (vínculo usuário ↔ motorista, escopo do motorista, km/L pela ordem do km, uma viagem em
  andamento por carro e por motorista, alerta de pendência, exportação no formato da planilha; A1–A6 e A9 corrigidos). Etapa 2 — perfil
  **Consulta**/**Motorista** pela tela **Frota → Perfis de acesso**, Consulta só leitura nas telas de cadastro, aviso no cadastro do
  motorista, e o C7 (documentos do motorista). Etapa 3 — o portal mostra o último km/horímetro do veículo e pergunta antes de gravar um
  número menor (A8); a máquina por horímetro grava em horas (A10); o gestor e a planilha ganharam o horímetro; o "Admin" maiúsculo (E5).
  Etapa 4 — relatórios fechados: multas no período (A7), a máquina com horas e litros por hora, o mesmo período na tela e na planilha
  (com uma data só), linha Total que bate com a planilha, aba Multas. A7 era o último achado do levantamento ainda aberto.
  Etapa 5 — foto da avaria e do cupom pelo celular (D1), no lançamento, em Meus registros e nas listas do gestor.
  Etapa 6 — tratar a pendência do registro: o gestor marca o que foi feito, o alerta sai do painel (e não some mais sozinho), o motorista vê.
  Etapa 7 (pequena, 2026-10-28) — o gestor remove uma foto pela lista (D14), sem mexer no servidor.
  Etapa 8 (2026-10-28) — os cinco pedidos da empresa: Administrador de Frota pela tela, abastecimento sem foto, saída da GMP, carro
  liberado para funcionários com condutor, destinos cadastrados pelo motorista (+ Novo destino) e a tela Destinos.
  Etapa 9 (2026-10-29) — endereço do destino (CEP ou à mão) nas três telas, destino da lista na Viagem do gestor (desfaz a B79),
  o endereço da GMP na origem; e o botão de ajuda "?" retirado.
  Etapa 10 (2026-10-30) — Voltar no topo dos formulários do portal.
  Etapa 11 (2026-11-30) — salvar o cadastro do veículo não volta mais o km/horímetro lançado pelo motorista (C15); a foto abre mesmo com
  a tela aberta há mais de 2 horas (C17).
  Etapa 12 (2026-11-30) — o km das telas do escritório recusa texto (E11), os relatórios recusam período invertido ou torto (E15), o CEP
  da empresa é conferido (C28).
  Etapa 13 (2026-12-01) — salvar o cadastro do veículo não volta mais o Status (C29).
  Etapa 14 (2026-12-01) — concluir ou excluir a manutenção em andamento libera o veículo; coluna Status nas Manutenções.
  Etapa 327 (2026-12-10) — o status da manutenção só aceita Planejada, Em andamento e Concluída; o antigo fora da lista aparece com aviso.
  Etapa 328 (2026-12-10) — o portal lê a lista de veículos de novo ao abrir a Saída e ao voltar para a tela.
  Etapa 356 (2026-12-14) — a revisão antiga para de alertar (C412), o "Novo Checklist" sai da tela (C5), o consumo em Meus registros
  (D13) e o menu sem recarregar (C22).
  Etapa 357 (2026-12-14) — o km/horímetro menor pergunta também nas telas do escritório (B36/D10) e o consumo esperado da máquina com
  alerta de consumo baixo (D12).
  Etapa 376 (2026-12-21) — alerta da viagem aberta há mais de 24 horas (C4), filtro por veículo e período, datas em dia/mês/ano, **Ver todos** os alertas (C19) e
  consumo alto da máquina (C34).
  Etapa 378 (2026-12-21) — o filtro por veículo e período no Checklist Diário e em Multas, e a planilha de um veículo só (Relatórios → Planilha de).
- **O módulo está pronto para uso** (B72). O ciclo do motorista está fechado: registrar → foto → alerta → tratar → ele vê. Não há etapa
  grande nova planejada.
- **Depende do André:** as placas, modelos e km dos 4 veículos da planilha (V01, V02, V03, C01) para o cadastro inicial; a folha inteira
  do formulário (seção 3); o número do consumo esperado de cada máquina em litros por hora (o campo existe desde a Etapa 357; sem ele, a
  máquina não alerta).
- **Backlog pequeno** (sem etapa própria): a pergunta do km **muito maior** também nas telas do escritório, se a **B1915** for respondida com "sim" (no portal saiu na
  Etapa 380, C16). O filtro no Checklist e em Multas e a
  planilha por veículo saíram na Etapa 378. O alerta de consumo
  **acima** do esperado (C34) saiu na Etapa 376. A pergunta do km menor nas telas do
  gestor (B36) saiu na Etapa 357. A tela antiga "Novo Checklist" (C5) saiu na Etapa 356. O D14 (remover foto pela lista) saiu daqui na Etapa 7. Detalhe no fim do plano
  [`2026-10-28-frotas-etapa7-remover-foto-pela-lista.md`](../superpowers/plans/2026-10-28-frotas-etapa7-remover-foto-pela-lista.md).
- **Antes de apresentar:** percorrer os roteiros do guia clicando (E2, E4, E9, E14, E16, E20) e rodar as consultas A1–A8 em produção.
