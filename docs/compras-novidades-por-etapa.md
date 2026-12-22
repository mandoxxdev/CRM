# Compras e cadastros — novidades por etapa (documento de apresentação)

> **Para que serve:** este é o documento para **apresentar à empresa** o que mudou no sistema, em
> linguagem de usuário — cada etapa diz o que dá para ver na tela, o que mudou por baixo e um
> roteiro curto para demonstrar ao vivo. Pedido do André em 2026-10-06. O equivalente do
> almoxarifado é `docs/almoxarifado-novidades-por-etapa.md`.
>
> **Onde o desenvolvimento está:** **2026-12-21 — Etapa 380:** o Excel dos pedidos diz quanto chegou e quanto falta **de cada item** (**B1914**); os avisos de
> campo errado dos formulários do Compras dizem o campo como a tela mostra (*"Dados inválidos — Data da cotação: …"*, **B1911**, no documento do Almoxarifado).
> **Próxima:** fim de `docs/superpowers/plans/2026-12-21-crm-etapa380-continuacoes-2.md`. Antes: **2026-12-21 — Etapa 379:** quem fez a solicitação de compra não a aprova (**B1906**); **Sair** apaga o rascunho do pedido
> (**B1908**); a cotação que não gera pedido diz a situação por extenso (**B1909**); sem permissão nenhuma, nenhum módulo (**B1904**, responde a B63). Antes:
> **2026-12-21 — Etapa 378 (Compras):** caixa **Falta receber** na lista de pedidos e o recebido no Excel da lista (**B1878**,
> **B1879**). **Próxima:** quanto chegou e quanto falta de cada item no Excel (plano da 375) — *feita na Etapa 380*. Antes: **2026-12-21 — Etapa 375 (Compras) fechada:** a lista e o pedido aberto mostram quanto já chegou; a solicitação aprovada
> vira pedido com **Gerar pedido**; o recebimento avisa do pedido não aprovado; a comparação mostra o pedido de cotação; o número da OS vem sugerido (**B1846** a
> **B1855**; a **B1852** pede resposta). Antes: **2026-12-14 — Etapa 367 (Compras): pedido de cotação.** Em **Compras → Cotações → Pedidos de cotação** o comprador dá um nome e um
> prazo à compra que está cotando e liga a ele as cotações que recebe; a aba filtra pelo pedido e **Comparar as cotações deste pedido** abre
> todas de uma vez (até 6). Prazo vencido marcado. Nada é enviado ao fornecedor (B150; seção "Etapa 367" abaixo). Antes: **2026-12-14 — Etapa 364 (almoxarifado) fechou a B141 (3):** a reserva de **outro** departamento ou OS
> sobre um lote bloqueado deixa de contar duas vezes — a requisição que espera recebe o material bom da nota nova (B149; detalhes em
> `docs/almoxarifado-novidades-por-etapa.md`, Etapa 364). Antes: **2026-12-14 — Etapa 361 (almoxarifado) pôs os Dias de uso do EPI no cadastro do Compras:** em **Compras → Materiais**, o
> material EPI ganha *Dias de uso do EPI* ao lado do CA; a ficha do colaborador mostra a data de troca e a central de alertas avisa (B148;
> detalhes em `docs/almoxarifado-novidades-por-etapa.md`, Etapa 361). Antes: **2026-12-14 — Etapa 359 (almoxarifado) fechou a G9:** em **Configurações**, a barra de módulos segue a
> regra do servidor — o administrador do sistema que não é Super Administrador nem administrador de módulo vê só a **Geral** (B147; detalhes em
> `docs/almoxarifado-novidades-por-etapa.md`, Etapa 359 e B1777). Antes: **2026-12-14 — Etapa 351 concluída (item 4 da estimativa de 14/12, linha 9 do mapa respondida pelo André):**
> a **ferramenta nova** passa a exigir o **número de série** e o **código de patrimônio**, que é o número de controle da etiqueta; as já
> cadastradas sem série continuam, com o selo *Completar*, uma faixa com a contagem e o filtro *Sem número de série*. O cadastro da ferramenta
> continua no **Almoxarifado → Ferramentas** (B146; detalhes em `docs/almoxarifado-novidades-por-etapa.md`, Etapa 351 e B1751). A estimativa
> de 14/12 está toda feita. Antes: **2026-12-14 — Etapa 350 concluída (item 3 da estimativa de 14/12, D-339 respondida pelo André):** a

> **planilha de importação do pedido** aceita as colunas opcionais **Unidade de compra** (kg, pç, m) e **Peso** (kg): preenchidas, o pedido
> nasce com elas, conferidas como na tela (pç/m exigem o peso); valor que não dá para entender, ou pç/m sem peso, manda a linha para *Linhas
> ignoradas* com o motivo; vazias, a unidade sugerida de antes. A cotação não mudou (B145). Próximo: item 4 da estimativa de 14/12 (nº de
> série e de controle obrigatórios na ferramenta nova, linha 9 do mapa, Etapa 351). Antes: **2026-12-14 — Etapa 349 concluída (itens 1 e 2 da estimativa de 14/12, respostas do André):** no
> **recebimento pelo pedido**, o item comprado numa unidade diferente da do estoque já vem com a quantidade **convertida pelo peso** no campo
> (chapa em PC comprada em 350 kg, com 7 kg/PC no cadastro → **50**; barra em KG comprada em 12 pç com 480,5 kg → **480,5**), editável, e o
> aviso diz de onde veio a conta; o pedido baixa na unidade em que foi comprado e fecha quando chega o convertido. Material em **par, caixa,
> litro** etc. comprado em pç passa a avisar (B144). Próximo: item 3 da estimativa de 14/12 (colunas opcionais de unidade de compra e peso
> na planilha de importação, D-339, Etapa 350). Antes: **2026-12-12 — Etapa 339 concluída:** o pedido **gerado da cotação** e o **importado de planilha** nascem

> com a **unidade de compra** sugerida pela unidade do material (KG → kg, M → m, o resto → pç); em pç ou m o peso fica vazio e é pedido ao
> salvar pela tela (B143). Não resta pendência do Compras fora do que espera resposta (D-330 conversão, D-338, D-339 e o nº de série/controle,
> linha 9 do mapa). Antes: **2026-12-12 — Etapa 338 concluída:** no **recebimento pelo pedido**, a linha do item comprado numa unidade
> diferente da do estoque (ex.: chapa estocada em peça comprada em 350 kg) mostra *"Comprado em kg (350 kg) — o estoque conta em PC: confira a
> quantidade em PC antes de salvar."* — não bloqueia e não converte (B142; a conversão continua na D-330). Próximo: o pedido gerado da
> cotação e o importado de planilha nascerem com a unidade de compra (a outra metade da D-330). Antes: **2026-12-12 — Etapa 337 concluída:** a **chegada da nota** e o **Ajustar** da separação passam a contar a
> reserva do departamento que está sobre **outro lote bloqueado** — a requisição do departamento que esperava recebe o material bom que a nota
> nova trouxe (antes ficava esperando e a peça virava mais reserva do departamento). O defeito tinha sido deduzido pela leitura; foi medido
> pela rota antes do conserto e se reproduziu (B141). Próximo: o recebimento avisar quando o item do pedido foi comprado numa unidade
> diferente da do estoque (D-330, sem converter). Antes: **2026-12-12 — Etapa 336 concluída (a RN-PC.18 fechou):** a nota de um item que a requisição da OS ou do
> departamento já usou na **aprovação** pode ser **estornada**: a reserva da requisição passa a guardar de que nota veio cada parte, e o estorno
> solta só a parte daquela nota, só o necessário (antes era recusado com *"…reservado para requisições… — libere as reservas antes de
> estornar"*) (B140). Próximo: a chegada e o *Ajustar* contarem a reserva do departamento sobre outro lote bloqueado (o abono do lote impedido, B139 (4)). Antes: **2026-12-12 — Etapa 335 concluída:** **liberar um lote bloqueado** passa a reserva da **OS de um
> destino** e a reserva do **departamento** de um item dividido à requisição desse destino que já esperava (antes só a OS do pedido) — as OS
> antes dos departamentos, o lote como teto de todos, o que ninguém pediu continua reservado para o destino (B139). Próximo: o estorno da nota
> depois que a requisição usou a reserva da OS ou do departamento na aprovação (limite da B137, o último da RN-PC.18). Antes: **2026-12-12 — Etapa 334 concluída:** a **inspeção** e a **não conformidade** de um item dividido seguem a
> divisão do pedido — o que a inspeção aprova (e a NC aceita depois) vai à OS, depois ao departamento, o resto livre, como a chegada direta;
> a nota seguinte conta o que a inspeção liberou (B138). Próximo: liberar o lote bloqueado passar a reserva do departamento e a da OS de um
> destino à requisição dele (pendência da B136). Antes: **2026-12-12 — Etapa 333 concluída (item 5 da estimativa de 12/12, o último dela):** a **requisição do
> departamento usa a reserva do departamento** na aprovação, e o Almoxarifado **ajusta a separação** de um item dividido (tela Reservas →
> **Ajustar**: passa a quantidade de uma OS para um departamento, ou o contrário, ou para o estoque, com motivo) (B137). Próximo: a
> inspeção e a não conformidade de item dividido seguirem a divisão (pendência da B136; mapa do Compras, linhas 43 e 44). Antes: **2026-12-12 — Etapa 332 concluída (item 4 da estimativa de 12/12):** o **recebimento do item
> dividido** reparte o que chega: a parte de cada OS fica com a OS, a de cada departamento vira a **reserva do departamento** (nova; a
> requisição do departamento que já esperava leva primeiro) e o resto fica livre para a fila (B136). Próximo: item 5 da estimativa de 12/12
> (a requisição do departamento usa a reserva do departamento; o Almoxarifado ajusta a separação entre destinos). Antes: **2026-12-12 — Etapa 331 concluída (item 3 da estimativa de 12/12):** tela nova **Compras →
> Departamentos** — a lista de departamentos do pedido de compra e da requisição começa com os do sistema (os módulos e os setores de
> fábrica) e o Compras cadastra os extras, renomeia o que cadastrou (se ainda não foi usado) e desativa/reativa (B135). Próximo: item 4 da
> estimativa de 12/12 (recebimento do item dividido: OS primeiro, depois departamento, depois estoque — RN-PC.18, 1ª parte). Antes: **2026-12-12 — Etapa 330 concluída (item 2 da estimativa de 12/12):** cada item do pedido de compra tem a
> **unidade de compra** (kg, pç ou m), com quantidade e preço nela, e o **peso total (kg)**, obrigatório em pç e m (em kg é a própria
> quantidade); o documento do fornecedor mostra a unidade e o peso; pedidos antigos continuam como estavam (B134). Próximo: item 3 da
> estimativa de 12/12 (tela Compras → Departamentos, RN-PC.20). Antes: **2026-12-12 — Etapa 329 concluída (item 1 da estimativa de 12/12):** o pedido de compra **aprovado** que muda o
> valor, a quantidade ou o fornecedor **volta para Pendente** e precisa ser aprovado de novo; a tela avisa antes de salvar e o histórico diz
> por que voltou (B133; resposta do Compras de 12/12, que muda a B127). Próximo: item 2 da estimativa de 12/12 (unidade de compra — kg, peça
> ou metro — e peso obrigatório, RN-PC.19). Antes: **2026-12-10 — Etapa 309 concluída (2ª parte, item 2 da estimativa de 09/12):** na tela de um grupo
> de fornecedores homologados, a janela **Editar fornecedor** formata o CNPJ sozinha enquanto se digita, igual à ficha do fornecedor (B113);
> e a busca de fornecedor pelo CNPJ (Compras → Fornecedores e o recebimento do almoxarifado) acha o CNPJ digitado só com números (B132).
> Próximo: item 3 da estimativa de 09/12 (Almoxarifado: entrega com lote, saldo negativo e prateleira padrão bloqueada). Antes: **2026-12-10 — Etapa 324 entregue (item 17 da estimativa, 1ª parte):** no pedido de compra, um item
> pode ser **dividido entre destinos** — várias OS, um departamento e o estoque geral —, cada parte com a sua quantidade e o seu custo
> (em *detalhes* do item, **Dividir entre destinos**; a linha mostra *dividido (n)*); a soma tem de fechar com a quantidade do item, e o
> fornecedor continua vendo um item só (B131). O recebimento ainda não separa por destino. Próximo: item 18 (a divisão no recebimento;
> depende de resposta, D-324). Antes: **2026-12-10 — Etapa 323 entregue (item 16 da estimativa):** o cadastro do material (Compras →
> Materiais e a janela **+ Novo material** do pedido) ganhou o campo **IPI (%)**, e o item novo do pedido de compra já nasce com essa
> alíquota, marcada *do cadastro*; continua trocável no item, e o material sem IPI segue o IPI do pedido (B130; quem pode trocar é
> pergunta, D-323). Próximo: itens 17 e 18 (um item dividido entre várias OS, departamento ou estoque geral). Antes: **2026-12-10 — Etapa 322 entregue (item 15 da estimativa):** o botão **Copiar** (na lista de pedidos
> e no pedido aberto) cria um pedido de compra novo com o fornecedor, os itens e as condições de um anterior; nada é gravado até **Salvar
> pedido**, e o que não pode mais ser usado (fornecedor inativo, material inativo, OS fechada) fica de fora com aviso (B129). Próximo: item 16
> (IPI sugerido pelo cadastro do material). Antes: **2026-12-10 — Etapa 321 entregue (item 14 da estimativa):** o **Novo Pedido** de compra fica
> guardado neste navegador enquanto se digita; ao reabrir depois de fechar sem querer, uma faixa pergunta se continua ou descarta o
> rascunho; salvar o pedido apaga o rascunho (B128). Próximo: item 15 (copiar um pedido anterior). Antes: **2026-12-10 — Etapa 320 entregue (item 13 da estimativa):** só o **administrador do Compras** (ou do sistema) põe o pedido de compra
> em *Aprovado* ou *Rejeitado*; quem não aprova não vê as duas opções e, por fora, leva a recusa; o pedido rejeitado abre com o aviso para
> corrigir e voltar a *Pendente* (B127; quem aprova ainda é pergunta, D-320). Próximo: item 14 (rascunho salvo sozinho). Antes: **2026-12-10 — Etapa 319 entregue (item 12 da estimativa):** cada pedido de compra
> mostra o **histórico de alterações** no próprio formulário — o que mudou, quem mudou, a data e a hora; criar, editar e excluir passam a
> deixar registro, e salvar sem mudar nada não deixa (B126). Próximo: item 13 (aprovação só por quem tem autorização). Antes: **2026-12-10 — Etapa 318 entregue (item 11 da estimativa):** o pedido de compra novo ganha
> **número só com dígitos, em sequência** (`000001`, `000002`…), continuando depois dos pedidos que já existiam; os antigos mantêm o número
> `PC-…` e a busca os acha; número entregue não volta, nem de pedido excluído (B125). Próximo: item 12 (histórico de alterações do
> pedido). Antes: **2026-12-10 — Etapa 317 entregue (item 10 da estimativa):** o pedido de compra se **cancela com motivo**, sem apagar: o botão
> **Cancelar** da lista guarda o motivo, quem e quando, e o pedido continua na lista; a lixeira saiu da tela e *Cancelado* saiu do select
> (B124). Próximo: item 11 (numeração só com números). Antes: **2026-12-10 — Etapa 316 entregue (item 9 da estimativa):** o pedido de compra diz **quais** itens estão sem quantidade ou sem preço,
> antes de salvar: sem quantidade não salva, sem preço salva e só avisa; "destino" fica sem aviso (item sem OS vai para o estoque, B123).
> Próximo: item 10 (cancelamento com motivo, sem apagar o pedido). Antes: **2026-12-10 — Etapa 315 entregue (item 8 da estimativa):** o pedido de compra ganha o botão **+ Novo material**:
> cadastra o material numa janela sem sair do pedido, e ele volta já incluído como item; fornecedor, itens, quantidades e valores ficam como
> estavam; o botão só aparece para quem cadastra material no Compras (B122). Próximo: item 9 (avisos de preço e quantidade faltando antes de
> salvar). Antes: **2026-12-10 — Etapa 314 entregue (item 7 da estimativa):** a OS passa a dizer **de onde veio** —
> **Venda**, **Avulsa** ou **Interna (da empresa)** —, com o campo na Fábrica e na janela **+ Nova OS** do pedido, e a coluna **Origem** na
> lista de OS; a OS antiga sem proposta aparece como *Não informada* (B121). Próximo: item 8 (**+ Novo material** no pedido). Antes:
> **2026-12-10 — Etapa 313 entregue (item 6 da estimativa):** o pedido de compra ganha o botão
> **+ Nova OS**: cadastra a OS numa janela sem sair do pedido, e ela volta já escolhida no pedido e nos itens que o acompanhavam; fornecedor,
> itens, quantidades e valores ficam como estavam (B120). Próximo: item 7 (origem da OS: venda, avulsa ou interna). Antes:
> **2026-12-10 — Etapa 312 entregue (item 5 da estimativa):** a OS de cada item do pedido de compra é
> uma **lista das OS cadastradas**, já vindo com a OS do pedido e trocável item a item; o item antigo com OS digitada mostra o texto como
> opção só dele (B119). Antes: **2026-12-10 — Etapa 311 entregue (item 4 da estimativa):** o pedido de compra só aceita **OS cadastrada**
> ou *Estoque (sem OS)* — a opção de digitar a OS saiu; o pedido antigo com OS digitada continua mostrando o texto, só para leitura (B118).
> Antes: **2026-12-10 — Etapa 310 entregue (as 3 prioridades do pedido de 10/12):** o documento do pedido de
> compra sai em **A4 deitada**, no modelo enviado pelo Compras (total em destaque, Vl. IPI, peso no fim, **sem ICMS** quando zerado, um local de
> entrega só); o pedido ganha a **Prévia** (formulário e lista); e o cadastro de material no Compras ganha a seção **Anexos** (até 50 MB; o
> Almoxarifado só consulta e baixa) — B114 a B117, A13. A **Etapa 309** entregou o histórico de preços na ordem certa (B112); a máscara de
> CNPJ do grupo (B113) ficou pausada pela prioridade nova. Próximos: os itens 4 a 19 da estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (spec
> `specs/modulo-compras/pedido-de-compra-melhorias/README.md`).
> Antes: **2026-12-01 — Etapa 308 entregue:** no pedido de compra e na cotação, embaixo do valor unitário de
> cada item, aparece o **último preço comprado** do material (com o pedido e a data), o botão **Usar** e um aviso quando o digitado é mais
> que o dobro ou menos que a metade dele — sem impedir o salvar (B109 a B111).
> Antes: **2026-12-01 — Etapa 307 entregue:** a janela **Editar fornecedor** da tela do grupo homologado mostra os mesmos avisos
> da ficha — CNPJ com dígito errado, CNPJ já cadastrado em outro fornecedor e e-mail fora do formato —, sem impedir o salvar (B107, B108).
> Antes: **2026-12-01 — Etapa 306 entregue:** a tela **Comparar cotações** ganha o botão **Imprimir** (folha
> limpa, A4 deitada, com a hora da impressão; *Salvar como PDF* pela janela do navegador), e a ficha do fornecedor **avisa** o e-mail fora do
> formato — sem impedir o salvar (B105, B106). Antes: **2026-12-01 — Etapa 305 entregue:** a tela **Comparar cotações** ganha o botão **Exportar Excel**
> (duas folhas, preços como números), e a ficha do fornecedor **avisa** o CNPJ com dígito errado e o CNPJ que já é de outro fornecedor —
> sem impedir o salvar (B103, B104). Antes: **2026-12-01 — Etapa 304 entregue:** na aba **Cotações** dá para marcar de 2 a 6 cotações e
> **compará-las lado a lado** — uma coluna por cotação, uma linha por material, o menor preço unitário destacado, *"não cotado"* e o total
> no rodapé; só consulta (B99 a B102). Antes: **2026-12-01 — Etapa 303 entregue:** o **pedido de compra**, a **cotação** e a **importação de planilha**
> recusam fornecedor **inativo** novo; a lista do pedido e da cotação mostra só os ativos, e o gravado que ficou inativo aparece marcado
> *(inativo)*, com aviso, e continua salvando (B97, B98). Antes: **2026-11-30 — Etapa 281 entregue:** na lista de cotações a **lixeira** só aparece na cotação que ainda não
> gerou pedido, como o **Gerar pedido** (B96). Antes: **2026-11-25 — Etapa 263 entregue:** a ficha do fornecedor (Novo, Editar e a janela do F2) mostra,
> troca e tira a **foto** — a mesma do grupo homologado (B94) —, e o cadastro de material perde **Aplicação**, **Especificações Técnicas** e
> **Descrição**, com o texto antigo só para leitura (B95). Antes: **2026-11-23 — Etapa 260 entregue:** a busca de **Compras → Materiais** (e de Almoxarifado →
> Materiais) acha o material pelos fornecedores cadastrados nele — nome, fantasia, código do fornecedor e descrição comercial —, e a lista
> mostra esses fornecedores embaixo do nome (B93). Antes: **2026-11-20 — Etapa 254 entregue:** o material criado pela sobra e pela remessa a terceiros chega ao
> **Compras → Materiais** marcado *cadastro a completar*, com aviso, filtro e selo, até o Compras salvar (B92). Antes: **2026-10-30 — Etapa 193 entregue** (`19c69056` a `262c6bd5`, na `main`): o **cadastro de
> material passa a ser só do Compras** (o Almoxarifado consulta) e cada **item do pedido ganha a sua OS** (texto, só justificativa —
> substitui o plano de 25 h de várias OS). A12, B74–B81, C (lote/série com saldo sem tela). Antes: **2026-10-30 — Etapa 192 entregue** (`ad99f567` a `3a293902`, na `main`): **CPF** e
> **maiúsculas** no fornecedor, **OS digitada** e **NCM preenchido** no pedido, **Compras → Materiais** para o administrador do Compras
> (A11, B64–B73). **Várias OS no mesmo pedido** ficou só planejada (25 h). Antes: **2026-10-07 — unificação.** A branch `desenvolvimento-almoxarifado`
> (Etapas 0–77 do almoxarifado) foi mesclada na `main`; daqui em diante **só existe a `main`**
> (decisão do André; detalhes e perdas em **B18**). O lote de Compras (Etapas 33–38, seções abaixo)
> continua valendo, com uma exceção: a Etapa 33 ficou sem objeto e a Etapa 32 da `main` saiu.
> **2026-10-08 — Etapa 78 entregue:** o pedido de compra sai em **PDF no formato do documento da
> GMP** (botão "Documento (PDF)" na lista e no formulário). Antes de emitir o primeiro, preencha os
> dados da empresa (**A4**).
> **2026-10-08 — Etapa 79 entregue:** o PDF e o preview da proposta passaram a **exigir login**
> (A5 fechado, B34).
> **2026-10-08 — Etapa 80 entregue:** os PDFs (proposta e pedido de compra) passam por uma **fila**
> — acabou o PDF que falhava "do nada" e o Chromium que vazava memória (B32 resolvido, B35).
> **2026-10-08 — Etapa 81 entregue:** o **PDF da OS**, o **contrato**, as **cotações** e os
> **comprovantes de viagem** deixaram de abrir sem login; os arquivos públicos (fotos, logos) não
> executam mais código (B36).
> **2026-10-08 — Etapa 82 entregue:** imagens do **chat**, **fotos da proposta** e **avatares** só
> abrem com endereço assinado que vence (B37); uploads de imagem por base64 recusam formato fora da
> lista.
> **2026-10-08 — Etapa 83 entregue:** todos os uploads de imagem decidem o formato pelo **tipo real**
> da imagem; formato errado mostra **"Formato de imagem não suportado"** em vez de "Erro interno do
> servidor" (B38).
> **2026-10-08 — Etapa 84 entregue:** o login e o chat deixaram de aceitar o token **no endereço**
> (`?token=`), que vazava em log e histórico (B39).
> **2026-10-08 — Etapa 85 entregue:** arquivo grande demais mostra **"Arquivo grande demais (máximo
> N MB)"** em vez de "Erro interno do servidor" (B40).
> **2026-10-08 — Etapa 86 entregue:** erros do **almoxarifado, chat, frotas, produção** e demais
> módulos chegam à tela como **mensagem em português**, não mais como página HTML de erro (B41).
> **2026-10-08 — Etapa 87 entregue:** o **PDF da OS** usa o mesmo Chromium dos outros PDFs — sai
> **igual** e cerca de **10× mais rápido** (4,7 s → 0,45 s); nunca mais de um Chromium aberto (B42).
> **2026-10-08 — Etapa 88 entregue:** o PDF da OS numera **cada página** ("Página 2 de 6") e não corta
> mais um item no meio (B43).
> **2026-10-08 — Etapa 89 entregue:** número de OS com barra, aspas ou acento não quebra mais o PDF
> (B44).
> **2026-10-08 — Etapa 90 (só medição):** o PDF e as telas da OS mostram o cliente **abreviado de
> propósito** (3 letras + código) — não mudei nada; ficou a pergunta **D-90**.
> **2026-10-15 — Etapa 100 entregue (frente Compras):** "Remover grupo" dos fornecedores homologados
> funciona (G1); material novo com subfamília no lugar da família é recusado e o antigo é corrigível
> pela tela (G10); o Excel de pedidos leva IPI % e encargos e reimporta com o mesmo total (G13). G11 já
> estava corrigida desde a 38; G15 avaliada e mantida como dívida. Decisões **B45–B48**, consulta
> **A6**. Próxima de Compras: a definir.
> **2026-10-15 — Etapa 103 entregue (frente Compras):** grupo de fornecedores desativado **volta pela tela**
> (botão "Reativar") e **não recebe mais fornecedor** — a tela dele avisa e o servidor recusa; família que
> tem material **não muda de nível** (virar subfamília, trocar de família principal ou virar raiz). Decisões
> **B49–B52**, consulta **A7**. Próxima de Compras: a definir (candidatas no plano da 103).
> **2026-10-15 — Etapa 105 entregue (frente Compras/cadastros):** família com material ativo **não se inativa
> mais pela API** (a mesma regra e a mesma mensagem do "Inativar" da tela), subfamília não se reativa sob família
> principal inativa; e o banco passa a entrar em **WAL já no primeiro boot** — a medição mostrou que o aviso do G12
> **não** era inofensivo: o banco ficava sem WAL em todo boot (G12 estava errado). Decisões **B53–B55**, consulta
> **A8**. Próxima de Compras: candidatas no plano da 105.
> **2026-10-15 — Etapa 107 entregue (frente Compras/dívidas do core):** instalação nova **não semeia mais as categorias
> do almoxarifado em dobro** — o G16 dizia que o banco nascia completo; **estava errado**: em 6 de 14 primeiros boots as
> 27 categorias entravam duas vezes e o índice de nome único nunca era criado; e as **quatro** barras de abas desenhadas à
> mão (Administração, Minha Conta, OS comercial, Almoxarifado → Configurações) passam a ser a barra de Configurações — o
> G8 listava seis, **estava errado** em três (Compras/Financeiro e Operacional não têm barra). Decisões **B56–B58**,
> consulta **A9**. Próxima de Compras: candidatas no plano da 107.
> **2026-10-15 — Etapa 109 entregue (frente Compras/core):** vincular fornecedor a um grupo no mesmo instante em que alguém
> clica "Remover grupo" **não grava mais o vínculo depois da desativação** — a medição mostrou que o B52 exagerava o efeito
> (o estado que sobrava era o mesmo de vincular um instante antes, que sempre foi permitido) e que a corrida **parecida** da
> família (inativar x cadastrar material) é a grave: 30 de 30 deixam família inativa com material ativo (medida, não
> corrigida — é da área da Etapa 108). E a lista de módulos do sistema passa a ter **uma fonte no cliente e uma no
> servidor**, com um teste que falha se divergirem — o G7 dizia quatro listas; **estava errado**: eram cinco com nome e
> mais dez parciais. Decisões **B59–B61**. Próxima de Compras: candidatas no plano da 109.
> **2026-10-15 — Etapa 111 entregue (frente Compras/core):** a tela **Logs de Auditoria** passa a mostrar o **nome** do
> módulo também nas negações que vêm do servidor (Almoxarifado, Engenharia / Projetos, Frota e TODOLIST iam com a chave
> crua) e o filtro de módulo dela oferece os 11 módulos (eram 6); o "Carregando …" da engenharia diz "Cálculos de
> Engenharia". O nome do módulo e o "rota → módulo" saem de uma fonte só; a regra do usuário **sem nenhuma permissão**,
> que é diferente em três lugares, foi medida e congelada para decisão (**B63**). O G17 dizia dez listas; **estava
> errado** — eram catorze pontos. Decisões **B62–B63**, consulta **A10**. Próxima de Compras: candidatas no plano da 111.
> O que sobra para o P.O.: **D-37** (categoria depende de família?) e **D-35** (significado de
> A/B/C). Design do lote:
> `docs/superpowers/specs/2026-10-06-crm-lote-compras-outubro-design.md`; índice do módulo:
> `specs/modulo-compras/README.md`.

## ⚠️ Leia antes de apresentar — o que exige decisão ou ação sua

### A. Para rodar em produção antes do deploy
- **A1** — nada a limpar. (As etapas desta noite não exigem limpeza de dado; a Etapa 33 deixa a coluna
  `itens_pedido_compra.data_entrega` no banco, sem leitor — pode ser apagada numa migração futura.)
- **A2** — **Consulta, não ação:** fornecedores com CNPJ fora do padrão de 14 dígitos
  (`SELECT id, razao_social, cnpj FROM fornecedores WHERE LENGTH(REPLACE(REPLACE(REPLACE(cnpj,'.',''),'/',''),'-','')) <> 14 AND cnpj IS NOT NULL AND cnpj <> ''`).
  A tela nova **preserva** esses valores como estão (achado F1 da revisão, corrigido antes do
  push); a consulta é só para você saber quantos existem e decidir se vale normalizar à mão.
- **A3** — O deploy desta versão em banco **já existente** não exige nada. Em banco **novo** o
  primeiro boot deixou de falhar nos `ALTER` de `fornecedores` (F3 — estava assim desde a Etapa 32
  para `grupo_id`/`planilha_*`/`foto`; o container local mostrou o erro).
- **A4 (Etapa 78) — Ação sua antes de emitir o primeiro pedido em PDF:** preencher
  **Configurações → Geral → Empresa** — CNPJ, CEP, telefone, e-mail (o seed deixa vazios) e a
  **Inscrição Estadual** nova (hoje a IE `799.890.695.115` só existe fixa no template da proposta).
  Sem isso o cabeçalho do pedido sai com "—" nesses campos.
- **A5 — ✅ RESOLVIDO na Etapa 79 (`b786f506`):** `GET /api/propostas/:id/pdf` **e também**
  `/premium` (o HTML da proposta — a medição da 79 achou a segunda) respondiam sem login; com ids
  sequenciais, qualquer um com o endereço do servidor baixava todas as propostas. Agora exigem
  login. **Ação sua só se** alguém da empresa abria a proposta por um link cru salvo (favorito,
  e-mail): esse link passa a pedir login — o sistema nunca gerou esse link, então não deve haver.

- **A6 (Etapa 100) — Consulta, não ação:** materiais gravados com a subfamília no lugar da família
  (`SELECT m.id, m.codigo, m.nome, m.familia_id FROM materiais_almoxarifado m JOIN familias_material_almoxarifado f ON f.id = m.familia_id WHERE f.parent_id IS NOT NULL`).
  Zero linhas: nada a fazer. Com linhas: abra cada um em **Materiais → editar**, escolha a família
  principal e a subfamília e salve (se a subfamília estiver inativa o campo fica travado — reative a
  sub antes). Nada quebra se ficarem como estão: só não aparecem no filtro pela família principal.
- **A7 (Etapa 103) — Consulta, não ação:** o que a mudança de nível de família pela API pode ter deixado
  antes da 103. (a) Famílias em **três níveis**:
  `SELECT f.id, f.codigo, f.nome FROM familias_material_almoxarifado f JOIN familias_material_almoxarifado p ON p.id = f.parent_id WHERE p.parent_id IS NOT NULL`.
  (b) Materiais cuja subfamília **não é filha** da família gravada:
  `SELECT m.id, m.codigo, m.nome, m.familia_id, m.subfamilia_id FROM materiais_almoxarifado m JOIN familias_material_almoxarifado s ON s.id = m.subfamilia_id WHERE s.parent_id IS NULL OR s.parent_id <> m.familia_id`.
  (c) Famílias com pai que não existe (`parent_id = 0` gravado por `'0'`):
  `SELECT f.id, f.codigo, f.nome, f.parent_id FROM familias_material_almoxarifado f LEFT JOIN familias_material_almoxarifado p ON p.id = f.parent_id WHERE f.parent_id IS NOT NULL AND p.id IS NULL`.
  Zero linhas nas três: nada a fazer (nenhuma tela produz esses casos — só a API). Com linhas: corrigir à mão
  no banco, caso a caso (a tela não muda o nível de família).
- **A8 (Etapa 105) — Consulta, e uma mudança que o deploy faz sozinho:** em que modo está o banco de produção.
  Com o servidor parado (ou numa cópia do arquivo), `sqlite3 database.sqlite "PRAGMA journal_mode;"` — ou, sem
  abrir conexão, o byte 18 do arquivo: `2` = WAL, `1` = rollback. Medido aqui: banco criado pelo código atual
  ficava em **`delete`** (rollback) em todo boot (G12). (a) **`wal`**: nada muda no deploy. (b) **`delete`**: o
  primeiro boot da versão nova **passa o banco para WAL** (B53) — aparecem `database.sqlite-wal` e
  `database.sqlite-shm` ao lado do arquivo; quem copia o banco à mão (backup fora do sistema) passa a copiar os
  **três** com o servidor parado, ou usar o backup do próprio sistema, que já copia os três. Voltar ao modo antigo,
  se preferir: `PRAGMA journal_mode = DELETE;` com o servidor parado — mas o boot seguinte põe WAL de novo (é o
  que o código sempre quis: "WAL mode: Habilitado para melhor concorrência").
- **A9 (Etapa 107) — Consulta, e só age se der linha:** o banco de produção nasceu com categorias (ou tipos de material)
  em dobro? (G16 — acontecia no **primeiro** boot de uma instalação nova, em 6 de 14 medidos.)
  `SELECT 'categoria' AS cadastro, nome, COUNT(*) AS vezes FROM categorias_material_almoxarifado GROUP BY nome HAVING COUNT(*) > 1 UNION ALL SELECT 'tipo', nome, COUNT(*) FROM tipos_material_almoxarifado GROUP BY nome HAVING COUNT(*) > 1`.
  Outro sinal, sem abrir o banco: o log de **todo** boot mostra *"Nao foi possivel criar idx_categorias_almox_nome …
  ha categorias com nome repetido"*. (a) **Zero linhas:** nada a fazer — o deploy desta versão não muda nada. (b) **Com
  linhas:** a versão nova não cria duplicata nova, mas não desfaz a antiga. Veja quais cópias estão em uso:
  `SELECT c.id, c.nome, (SELECT COUNT(*) FROM materiais_almoxarifado m WHERE m.categoria_id = c.id OR m.subcategoria_id = c.id) AS materiais, (SELECT COUNT(*) FROM familias_material_almoxarifado f WHERE f.categoria_id = c.id) AS familias, (SELECT COUNT(*) FROM setor_material_permitido p WHERE p.categoria_id = c.id) AS permissoes FROM categorias_material_almoxarifado c WHERE c.nome IN (SELECT nome FROM categorias_material_almoxarifado GROUP BY nome HAVING COUNT(*) > 1) ORDER BY c.nome, c.id`.
  Se as cópias de **id maior** têm 0 nas três colunas (o normal: o seed em dobro nasce sem uso), apague-as com o
  servidor parado (`DELETE FROM categorias_material_almoxarifado WHERE id IN (…)`) e suba de novo — o aviso some e o
  índice é criado (enquanto ele não existe, **Configurações → Categorias aceita nome repetido** — a recusa *"Já existe uma
  categoria com este nome"* é feita por ele). Se alguma estiver em uso, não apague: me chame (é preciso repassar os vínculos para a cópia que fica).
  Mesmo raciocínio para tipos (`materiais_almoxarifado.tipo_material_id`).
- **A10 (Etapa 111) — Consulta, não ação (opcional):** quantas linhas antigas do log de auditoria têm o módulo cru no
  lugar do nome (os 403 do servidor de Almoxarifado, Engenharia / Projetos, Frota, TODOLIST e a combinação das duas
  engenharias gravavam a chave). A versão nova grava o nome nas linhas **novas**; as antigas ficam como estão (a tela
  Logs mostra a chave nelas, como hoje).
  `SELECT modulo, nome_modulo, COUNT(*) AS linhas FROM logs_auditoria WHERE tipo = 'acesso_negado' AND (nome_modulo IS NULL OR nome_modulo = modulo) GROUP BY modulo, nome_modulo ORDER BY linhas DESC`.
  (a) **Zero linhas ou não importa:** nada a fazer. (b) **Quer o histórico uniforme:** com o servidor parado,
  `UPDATE logs_auditoria SET nome_modulo = CASE modulo WHEN 'almoxarifado' THEN 'Almoxarifado' WHEN 'engenharia_projetos' THEN 'Engenharia / Projetos' WHEN 'frota' THEN 'Frota' WHEN 'todolist' THEN 'TODOLIST' WHEN 'engenharia|engenharia_projetos' THEN 'Cálculos de Engenharia ou Engenharia / Projetos' ELSE nome_modulo END WHERE tipo = 'acesso_negado' AND nome_modulo = modulo`
  — só muda o texto exibido; o filtro da tela filtra pela chave (`modulo`), que não muda.
- **A11 (Etapa 192) — Ação sua para a tela Compras → Materiais:** no **cadastro de usuário**, marque **administrador do módulo
  Compras** em quem administra o Compras (ou dê a ele o perfil Almoxarife ou Engenharia no Almoxarifado). Sem isso, a tela mostra *"Seu
  acesso não permite cadastrar material…"*. Consulta para ver quem já é: `SELECT id, nome, admin_modulos FROM usuarios WHERE admin_modulos LIKE '%compras%'`.
- **A12 (Etapa 193) — o cadastro de material só no Compras tem uma chave de volta:** com `ALMOX_CADASTRO_MATERIAL=liberado` no
  ambiente do servidor (vale maiúscula ou espaço; qualquer outro valor não libera), as rotas de cadastro do Almoxarifado voltam a gravar
  como antes, sem instalar versão nova; o servidor avisa no início. A **tela** do Almoxarifado continua só de consulta. Não ligue sem
  necessidade: deixe sem a variável.
- **A13 (Etapa 310) — conferir o limite de tamanho do proxy antes de anunciar os anexos de 50 MB:** o servidor aceita até 50 MB por anexo
  do material, mas o proxy na frente dele (Coolify) pode ter um limite menor e recusar o arquivo antes de ele chegar — o usuário veria um
  erro genérico. O repositório não tem esse limite escrito em lugar nenhum. Teste depois do deploy: anexe um PDF de 20 a 40 MB num
  material pelo Compras; se falhar com erro de rede ou 413, suba o limite do proxy para pelo menos 50 MB.

### B. Decisões que eu tomei e você pode reverter
- **B1 — Esta frente vive em `main`, e `main` tem OUTRO pedido de compra.** A branch
  `desenvolvimento-almoxarifado` (Etapas 38–41) reescreveu o pedido de compra sem saber que `main`
  já tinha a Etapa 32. Os dois gravam nas mesmas tabelas com colunas diferentes. Escolhi
  implementar o lote contra `main` (é o que a empresa vê). **Descartado:** fazer na branch (ninguém
  veria até o merge do módulo). **Pendente para o merge:** escolher um dos dois pedidos — a
  reconciliação não é feita aqui.
- **B2 — Etapa 34: o `PUT` de fornecedor muda de "substitui tudo" para "chave ausente não mexe; vazio/nulo limpa".**
  Efeito colateral bom, achado pela revisão do plano: em `main` o botão **"Remover do grupo"** (tela
  Fornecedores homologados → grupo) mostrava "removido" e **não removia** — o servidor tratava
  `grupo_id: null` como "não mexer". Agora remove de verdade (provado por teste).
  Necessário para o modal antigo do grupo (que manda só 7 campos) não apagar cidade/CEP/telefone
  do vendedor. Provado por teste nos dois sentidos. **Descartado:** manter substituição total e
  ensinar o modal a mandar 13 campos (mais frágil).
- **B3 — Etapa 34: o telefone do vendedor é coluna NOVA (`telefone_vendedor`).** A coluna `celular`
  já existia (Etapa 32, impressa no documento do pedido) e **não** foi reaproveitada — o rótulo
  mentiria. **Descartado:** renomear `celular`.
- **B4 — Etapa 35 muda a tela de material em `main`; a branch do almoxarifado tem a mesma tela.**
  O commit é candidato a `cherry-pick` para a branch; o manual do sistema precisa da mesma edição
  lá (a versão de lá é mais nova).
- **B5 — Etapa 35: a classe ABC ganhou legenda SEM fonte no projeto.** Nenhum documento define
  A/B/C; usei a definição usual (curva de Pareto: A = poucos itens, maior valor; C = muitos itens,
  baixo valor) e marquei "classificação manual". Ver D-35.
- **B6 — Etapa 34: consulta de CEP é um proxy novo para a ViaCEP (`GET /api/cep/:cep`).** O P.O.
  falou em "biblioteca do CNPJ"; não é biblioteca, é o proxy `GET /api/cnpj/:cnpj` do comercial
  (BrasilAPI → ReceitaWS), e ele **já devolve o endereço** — a Etapa 34 usa os dois.
- **B8 — Etapa 36: as telas de configuração do Almoxarifado e da Produção foram EMBUTIDAS em
  abas de `/configuracoes`, não movidas.** As rotas antigas (`/almoxarifado/configuracoes`,
  `/fabrica/configuracoes`) e os itens de menu continuam — é o que atende o administrador do
  almoxarifado que não tem o módulo Administrativo (ele não chega a `/configuracoes`). Reverter =
  apagar a aba. **Descartado:** mover as 11 abas do almoxarifado (quebraria o acesso desse perfil).
- **B9 — Etapa 36: quem vê qual aba.** A aba de um módulo aparece para quem já pode configurar
  aquele módulo (a mesma régua do item "Configurações" do menu de cada módulo); **Geral** aparece
  sempre para quem entra na tela — um admin do almoxarifado que recebeu o módulo Administrativo
  vê Geral (SMTP, backup) + Almoxarifado, exatamente o que já via nas 7 abas antigas. Módulo sem
  tela de configuração (Compras, Financeiro, Engenharia, Projetos, Frota) ganha uma aba que diz
  "ainda não tem configurações próprias" — é o lugar onde elas vão nascer.
- **B10 — Etapa 36: as abas "Template de proposta", "Opções por família" e "Variáveis técnicas"
  saíram de Geral e foram para a aba Comercial** (operam propostas e famílias de produto). O
  botão "Configurar template" da lista de propostas continua abrindo a aba certa. Reverter = uma
  linha no mapa `ABAS_POR_MODULO`.
- **B11 — Etapa 36: a aba interna das configurações do almoxarifado passou a ficar na URL
  (`?tab=`).** Antes, recarregar a página voltava para "Tipos de Material" (achado da revisão do
  plano). Vale também na rota antiga.
- **B12 — Etapa 36: o botão Voltar do navegador volta de MÓDULO, não de aba.** Trocar de módulo
  entra no histórico; trocar de aba interna não (senão cada aba viraria um passo do Voltar).
  Reverter = uma linha (`push` ↔ `replace`).
- **B13 — Etapa 37: a árvore é desenhada na própria aba Famílias** (cartão da raiz com as
  subfamílias dentro), e "Nova subfamília" é um botão no cartão da raiz, com o pai travado.
  **Descartado:** um seletor de "família pai" no formulário de família nova — permitiria promover
  ou rebaixar famílias por engano; o servidor cobre esses casos e a tela não precisa expô-los.
- **B14 — Etapa 37: mover uma subfamília para outra raiz, ou transformar raiz ↔ subfamília,
  continua só pela API.** A tela não oferece; o PUT preserva o vínculo. Reversível quando houver
  um caso real.
- **B15 — Etapa 37: o servidor ganhou três toques para a subfamília ser honesta** — contagem de
  itens por subfamília (era sempre 0), itens ao expandir a subfamília (era vazio) e o filtro de
  Materiais por subfamília (devolvia nada) — e **uma correção de defeito**: inativar uma
  subfamília com itens passava, e os itens dela ficavam ineditáveis; agora é recusado com a mesma
  mensagem que a família raiz já recebia. **Descartado:** entregar só a tela e deixar "0 itens"
  numa subfamília cheia.
- **B16 — Etapa 37 (revisão): material cuja subfamília foi inativada antes desta versão volta a
  ser editável.** O servidor passou a revalidar a subfamília só quando ela **muda**; o cadastro
  mostra "(subfamília inativa)" e deixa manter ou limpar. **Descartado:** apagar o vínculo em
  silêncio ao editar (era o único jeito de salvar antes — e apagava dado sem avisar).
- **B17 — Etapa 38: o número da frase "1 CX contém [12] UN" é obrigatório quando há unidade de
  compra** (o servidor já exigia; a tela agora diz "Obrigatório."), e voltar para "na própria
  unidade" **limpa** o número gravado (antes ficava um número órfão escondido). **Descartado:**
  tornar o número opcional (mudaria a regra do servidor sem pedido).
- **B18 — Unificação (2026-10-07): o almoxarifado inteiro entrou na `main`, e o pedido de compra
  que sobreviveu é o da branch (Etapas 38–41), não o da Etapa 32 da `main`.** Você pediu "todas
  as melhorias do almoxarifado para a `main`, e daqui em diante só `main`". Os dois pedidos
  gravavam nas mesmas tabelas com colunas diferentes, e o recebimento contra pedido do
  almoxarifado (Etapas 37, 42, 71, 72) só entende o da branch. **O que a `main` perde:** o
  formulário da Etapa 32 — IPI por item, frete, condições de pagamento, via de transporte,
  snapshot fiscal do fornecedor no pedido, lançamento em lote. **O que ganha no lugar:** pedido
  gerado da cotação, importação por planilha, atraso por pedido, status automático pelo
  recebimento, e o recebimento fechando/reabrindo o pedido. A Etapa 33 (entrega no pedido)
  fica sem objeto — o pedido da branch nunca teve entrega por item. As colunas da Etapa 32
  continuam no banco, sem leitor. **A ficha do fornecedor da Etapa 34 fica** (vence a da Etapa 40
  da branch). **Reverter:** `git revert -m 1` do commit de merge devolve a `main` de antes; o
  histórico da branch continua existindo. Se os campos de IPI/frete/condições fizerem falta,
  viram pedido para o pedido da branch (etapa própria) — não há como ter os dois.
  **Atualização (mesmo dia):** fizeram falta — a Etapa 32 nascia do documento real que a GMP
  emite ao fornecedor (PDF do ERP, pedido 28433). A **Etapa 39** porta esse conteúdo para o pedido
  atual (B19–B23).
- **B19 — Etapa 39: as regras de ciclo de vida são as do pedido atual.** Número gerado (`PC-…`),
  7 status, status automático pelo recebimento, edição bloqueada após recebimento. **Descartado:**
  número digitado pelo comprador e o enum de 4 status da Etapa 32 (o recebimento, a cotação e a
  importação já geram o número).
- **B20 — Etapa 39: as colunas voltam com os mesmos nomes da Etapa 32** (produção já as tem no
  banco); `data_entrega` por item **não** volta (Etapa 33).
- **B21 — Etapa 39: o snapshot fiscal do fornecedor é reescrito quando o fornecedor do pedido
  muda** (a Etapa 32 nunca reescrevia — um pedido editado para outro fornecedor imprimiria o fiscal
  do antigo) e também quando o pedido antigo ainda não tinha snapshot. `celular` entra no snapshot.
- **B22 — Etapa 39: o painel do pedido no recebimento mostra fornecedor e condições, não preços
  nem totais** — mantém a decisão da Etapa 42 (quem recebe não vê preço).
- **B23 — Etapa 39: `observacoes` do pedido também fica fora do painel do recebimento** (a rota
  tem o gate do módulo, que alcança produção; o alerta de pedido já classifica a observação como
  "negociação com o fornecedor"). Reverter = uma chave na projeção. `tabela_preco` também fica
  fora do painel (a palavra "preço" não entra na tela de quem recebe).
- **B24 — Etapa 39: no `PUT` do pedido, encargo ausente mantém o gravado e `''` zera** (mesma
  regra dos outros campos do cabeçalho; a Etapa 32 zerava sempre).
- **B25 — Etapa 39: `peso_unitario` do item fica `NULL` quando o material não tem peso** (não
  inventa 0); NCM e peso enviados vazios pela tela significam "o do material".
- **B26 — Etapa 78: o documento do pedido é um PDF gerado no servidor**, pelo mesmo Chromium que
  gera a proposta. **Descartado:** PDF no navegador (o documento vai ao fornecedor e tem de sair
  igual em qualquer máquina) e `window.print` (sem controle de página).
- **B27 — Etapa 78: o download exige login (Bearer) e o módulo Compras**, como todo PDF do app.
  **Descartado:** token na URL (`?token=`), que o app rejeita de propósito (vaza em histórico/logs).
- **B28 — Etapa 78: os dados da empresa no cabeçalho vêm de Configurações → Geral → Empresa**, que
  ganhou o campo **Inscrição Estadual**. Antes a IE da GMP estava fixa no código do template da
  proposta. **Descartado:** copiar o bloco fixo.
- **B29 — Etapa 78: a nota legal do rodapé (ICMS) não foi inventada** — é um campo novo em
  Configurações ("Nota legal do pedido de compra"); vazio, o bloco não é impresso. O texto exato
  que o ERP imprime hoje é a **D-78**.
- **B30 — Etapa 78: o servidor passou a expor o cabeçalho `Content-Disposition` para o navegador**
  (`cors exposedHeaders`), senão em desenvolvimento por IP o nome do arquivo não chegava. O client
  tem fallback `pedido-compra-⟨número⟩.pdf` de qualquer jeito.
- **B31 — Etapa 78: o valor unitário sai com as casas necessárias (mínimo 2, até 6), não com 3
  fixas como o ERP** — a Etapa 32 mediu que com 3 casas fixas `quantidade × unitário` **não fecha**
  com o total da linha em 6 das 24 linhas do pedido real; no papel da GMP a conta fecha.
  ⚠️ **O plano dizia "até 4" e estava errado:** o total da linha usa o preço gravado inteiro, e o
  campo aceita qualquer número de casas — com 1,23456 × 1000 o papel mostrava 1,2346 e 1.234,56 (a
  revisão pegou; corrigido em `6e5267b6`). A quantidade também vai até 6 casas (0,0004 saía "0").
- **B32 — ✅ RESOLVIDO na Etapa 80:** o Chromium compartilhado era reciclado a cada 20 PDFs sem
  fila — um PDF gerado nesse instante falhava com "Target closed". A medição da 80 achou mais
  três corridas (erro de um derrubando o outro, Chromium aberto em dobro e nunca fechado, e o
  fechamento por ociosidade no meio de uma geração).
- **B45 — Etapa 100 (G1): desativar o grupo NÃO desliga os fornecedores dele.** O `grupo_id` fica;
  reativar o grupo no banco devolve o grupo inteiro. **Descartado:** `grupo_id = NULL` em todos os
  fornecedores no "Remover grupo" (irreversível — ninguém lembraria quem era de qual grupo).
  Consequência conhecida: `FornecedoresDoGrupo` aberto por um endereço antigo ainda vincula
  fornecedor ao grupo desativado (**fechado na Etapa 103**, B52), e o cadastro de **Variáveis técnicas** que aponta para um grupo
  desativado continua oferecendo os fornecedores dele (a lista mostra "Grupo #N").
- **B46 — Etapa 100 (G1): a ficha do fornecedor mostra "Grupo desativado (#N)".** **Descartado:**
  devolver grupos inativos em `GET /compras/grupos` (mudaria as três telas que o consomem). A opção só
  aparece depois de a lista de grupos carregar — se a lista falhar, nada é marcado como desativado.
- **B47 — Etapa 100 (G10): só o valor NOVO é recusado.** Material antigo com a subfamília no lugar da
  família continua editável (o servidor só revalida a família quando ela muda), a tela de edição libera
  o campo para corrigir, e os atalhos de Sobras/Remessas montam o par certo sozinhos. **Descartado:** o
  servidor "consertar" sozinho (`familia_id` = principal, `subfamilia_id` = sub) — conflita quando o
  pedido traz outra subfamília e esconde de quem chama que o dado chegou torto. A mensagem da recusa é
  **"A família escolhida é uma subfamília — escolha a família principal e use a subfamília no campo Subfamília"**.
- **B48 — Etapa 100 (G13): IPI ou encargo ilegível na planilha vira AVISO, não recusa.** A linha entra
  com IPI 0 (ou sem aquele encargo), como já era com a data. **Descartado:** recusar a linha (perderia o
  item comprado por uma célula fiscal). Encargos valem **por pedido gerado** (ordem + fornecedor): se a
  planilha repete o frete em linhas de dois fornecedores da mesma ordem, os dois pedidos ficam com o
  frete. A coluna "IPI" **sozinha** não é lida (na planilha de fornecedor costuma ser o IPI em R$); só
  "IPI %" e variações com "%"/"percentual". Vale o valor da **primeira** linha do pedido; linha seguinte
  com valor diferente ganha o aviso **"Frete diferente do da primeira linha do pedido (vale o da
  primeira)"** (idem ICMS-ST e Desconto). `%` só é aceito no IPI e `R$` só nos encargos ("10%" no
  Desconto vira aviso, não R$ 10); "1.500" é mil e quinhentos, como na coluna de preço. **Não coberto:**
  desconto maior que os produtos dá total negativo (o pedido manual já aceitava).
- **B49 — Etapa 103 (G10b): família que tem material NÃO muda de nível.** Virar subfamília, trocar de família
  principal ou virar raiz é recusado enquanto houver material ligado a ela (pela família ou pela subfamília),
  **contando os inativos**. **Descartado:** mover os materiais junto (mudaria a família de muitos itens sem
  ninguém ver, e não há volta pela tela); contar só os ativos, como o "Inativar" faz (o material inativo
  reativado depois voltaria a ser o caso errado do G10). Nenhuma tela muda o nível de uma família — a recusa
  só aparece para quem usa a API. Numeração: o doc de Compras tem **série própria** de B (B1–B48 até a 100;
  os números B45–B48 também existem no doc do almoxarifado, com outro conteúdo) — esta etapa continua a série
  daqui; a Etapa 102 (em paralelo) numera no doc do almoxarifado, na faixa B53x, sem colisão.
- **B50 — Etapa 103 (G10b): família com subfamília INATIVA não vira subfamília.** A ativa já era recusada; a
  inativa passava e, reativada depois, deixava três níveis no banco. **Descartado:** aceitar e conferir o
  nível só na hora de reativar a subfamília (deixaria o banco num estado proibido esperando alguém reativar).
- **B51 — Etapa 103: reativar o grupo é um botão próprio, não um campo "ativo" na edição do grupo.** Rota
  própria e a lista com os desativados só quando a tela pede. **Descartado:** "ativo" no salvar do grupo (o
  salvar exige o nome e é o do modal de edição — editar e reativar ficariam misturados); devolver os
  desativados sempre (B46 já tinha descartado: mudaria a ficha do fornecedor e as Variáveis técnicas).
- **B52 — Etapa 103: só o grupo que MUDA é conferido.** Vincular fornecedor a grupo desativado (ou que não
  existe) é recusado; salvar um fornecedor que **já está** num grupo desativado, repetindo o grupo, continua
  funcionando — a ficha dele (B46) e a edição dentro da tela do grupo. **Descartado:** recusar sempre
  (travaria salvar a ficha de quem ficou num grupo desativado). **Muda uma regra da Etapa 34**, que dizia
  "o número do grupo grava sem conferir se o grupo existe". **Não coberto:** a conferência e a gravação não
  são uma operação só — um grupo desativado no mesmo instante em que alguém vincula ainda recebe o vínculo.
- **B53 — Etapa 105 (G12): banco existente em modo `delete` passa a WAL no próximo boot.** O pedido era "WAL no
  primeiro boot sem mudar nada em banco existente"; a medição mostrou que o banco existente criado pelo código
  atual **também** está sem WAL (todo boot perdia a mesma corrida), então as duas metades se contradizem. Escolhido:
  WAL em todo boot, novo ou existente — é o que o código anunciava desde sempre, e banco que já está em WAL não muda
  nada (provado). **Descartado:** WAL só em banco novo (deixaria produção no modo de rollback, com leitura e
  escrita se bloqueando e o checkpoint de recuperação sem efeito, para preservar um estado que ninguém escolheu).
  Reversível: `PRAGMA journal_mode = DELETE` e reverter o commit. Ver **A8**.
- **B54 — Etapa 105 (G10c): o PUT recusa com a mensagem do "Inativar" da tela, palavra por palavra** —
  *"Não é possível remover: família possui N item(ns) ativo(s)"*, inclusive o "remover" (a ação é inativar).
  Escolhido: quem reproduz pela API vê o mesmo texto que a tela mostra. A recusa já existente de **subfamília
  ativa** no PUT (*"Não é possível inativar: família possui subfamília(s) ativa(s)"*) ficou com o texto dela —
  **não** unificada com a do DELETE (*"…possui N subfamília(s) ativa(s)"*). **Descartado:** reescrever as duas para
  "inativar" (mudaria a mensagem da tela, que está no manual) e unificar a de subfamília (troca de contrato sem
  ganho: nenhuma tela mostra a mensagem do PUT). As duas regras só valem na **transição** ativa → inativa: uma
  família que já estava inativa continua editável mesmo com item ativo dentro (legado).
- **B55 — Etapa 105: o campo "ativo" da família só aceita 0/1.** `1`, `'1'`, `true`, `'true'` gravam 1;
  `0`, `'0'`, `false`, `'false'`, `null` gravam 0; qualquer outra coisa (`2`, `'sim'`, `''`) é recusada com
  *"Ativo inválido: use 0 ou 1"*. Antes o valor era gravado cru — `'false'` virava texto e a família sumia **das
  duas** listas (ativas e inativas). **Descartado:** aceitar qualquer coisa e só interpretar (o banco continuaria
  recebendo texto). Nenhuma tela manda esse campo para família.
- **B56 — Etapa 107 (G16): o schema do almoxarifado roda uma vez por conexão de cada vez, em vez de tirar uma das duas
  chamadas do boot.** Quem pede o schema com uma montagem em andamento espera **a mesma**; terminada (bem ou mal), o
  próximo pedido monta de novo — uma falha não fica guardada, e a nova tentativa automática de 400 ms depois continua
  valendo. **Descartado:** tirar uma das duas chamadas (a primeira é a que corre antes das rotas; a segunda é a que tem a
  nova tentativa — tirar qualquer uma muda a ordem ou perde a tentativa, e o próximo módulo que pedir o schema reabre a
  corrida); `INSERT OR IGNORE` em cada semente (só cobre tabela com nome único — categorias e tipos não têm, e
  continuariam em dobro). Reversível: reverter o commit `1fff24f4`.
- **B57 — Etapa 107 (G8): das seis barras de abas que o G8 listava, migrei as quatro que existem e apaguei o código
  morto das outras.** Compras/Financeiro tinham uma lista de abas que nada desenhava (a navegação é pelo menu) e um CSS de
  barra sem elemento; Operacional, só o CSS. **Descartado:** criar barras de abas nessas telas (seria tela nova, não
  unificação). Os **botões de alternância** de outras telas (Ferramentas, Inspeções, Lotes, Reposição, Sobras, Relatórios
  da Produção, Veículos, Dashboard, Atividades, Colaboradores, Aprovações) e o menu vertical de seções do formulário de OS
  do Operacional **ficaram como estão** — não são barras de abas; virar aba mudaria o desenho delas.
- **B58 — Etapa 107 (G8): o visual unificado muda quatro coisas pequenas, de propósito.** (1) Os rótulos das abas da OS
  comercial saem da caixa alta (eram `PROPOSTAS APROVADAS`); (2) no celular as barras rolam de lado em vez de quebrar em
  duas linhas (a da Administração quebrava); (3) a aba ativa das Configurações do Almoxarifado sai do azul-claro fixo para
  o azul do sistema; (4) as setas do teclado (← → Home End) trocam de aba — na OS isso recarrega a lista, como o clique —
  e a tecla Tab passa a entrar só na aba ativa (as outras se alcançam pelas setas; antes o Tab passava por todas — é o
  padrão de acessibilidade de abas, o mesmo de Configurações desde a Etapa 36; achado da revisão final).
  A correção de contraste da aba ativa no celular, que só valia para a OS, passou a valer para todas (inclusive
  Configurações) e deixou de pintar o contador da aba ativa de azul sobre azul. **Descartado:** manter variações por tela
  (seria o CSS próprio de volta). Reversível tela a tela: um commit por barra.
- **B59 — Etapa 109 (B52): o vínculo novo é gravado só se o grupo está ativo no próprio comando que grava.** A
  conferência continua antes (é ela que dá a mensagem no caso comum) e a gravação passou a ser condicional — conferir e
  gravar viram uma coisa só. Numa corrida de verdade (o "Remover grupo" clicado no mesmo instante), quem perde agora recebe
  *"Grupo desativado — reative o grupo em Fornecedores homologados antes de vincular fornecedores"* e **nada** é gravado
  (no PUT, nem os outros campos da ficha). **O que a medição mostrou de diferente do B52:** a corrida não deixava estado
  proibido — o banco ficava igual a "vinculou um instante antes e depois desativou", e desativar nunca desvinculou (B45). O
  que estava errado era a ordem: o vínculo chegava ao banco depois de o "Remover grupo" já ter respondido. **Descartado:**
  trava em memória (premissa de um processo e mais código, sem ganho sobre um comando só) e gravar e desfazer (o vínculo
  apareceria por um instante). Reversível: reverter `083384ea`.
- **B60 — Etapa 109 (G7): unifiquei as listas de módulos sem mudar quem vê o quê — as três divergências que mexem em
  permissão ficaram como estavam, presas num teste.** (1) **TODOLIST:** o cadastro de usuário oferece "Administrador do
  módulo" e o servidor descarta ao salvar (recarregando, o botão volta desligado) — nenhuma regra usa "admin do TODOLIST",
  mas alinhar seria passar a gravar uma permissão que hoje não se grava. (2) **Admin:** o servidor aceita admin de módulo
  do Admin; a tela não oferece o botão (só pela API). (3) **Relatórios:** dá para marcar no cadastro e a linha é gravada,
  mas nenhuma tela, rota ou checagem usa — tirar mudaria o que o salvar do usuário grava. Decida se (1) deve sumir da
  tela ou passar a valer, se (2) deve aparecer, e se (3) deve sair; o teste
  `modulosClienteServidor.api.test.js` cai de propósito quando alguém alinhar um dos lados, para este item ser atualizado.
  **Mudança visível, uma só:** o cartão de engenharia do cadastro de usuário (e o painel de permissões dos grupos, na
  mesma tela) dizia "Engenharia" e passou a dizer **"Cálculos de Engenharia"**, o nome do módulo em todo o resto
  (seleção de módulos, badges, rota). **Descartado:** criar `GET /api/modulos` (D-36d) — contrato novo sem consumidor que
  precise dele: o cliente precisa de ícone e cor, que o servidor não tem; um teste que lê a lista do cliente basta.
- **B61 — Etapa 109: a corrida da família (inativar x cadastrar material) foi medida e NÃO corrigida.** 30 de 30 rodadas,
  nas duas ordens, terminam com **família inativa e material ativo dentro dela** — esta sim um estado que as duas regras
  proíbem ("Inativar" recusa família com material ativo; o cadastro recusa família inativa). Fechar exige mexer no cadastro
  e na edição de material, que é a área da Etapa 108 do almoxarifado em paralelo; deixei para a próxima etapa (é a
  primeira candidata do plano da 109).
  **Fechada na Etapa 110 do almoxarifado (`96f28b29`)** — gravação condicional dos dois lados; ver a C218 em
  `docs/almoxarifado-novidades-por-etapa.md`.
- **B62 — Etapa 111 (G17): o nome do módulo nas telas e no log saiu de uma fonte só — três mudanças pequenas de texto,
  uma divergência de nome mantida.** (1) **Log de auditoria:** o 403 de uma rota do servidor em Almoxarifado, Engenharia /
  Projetos, Frota e TODOLIST gravava a **chave** (`almoxarifado`) na coluna Módulo; agora grava o nome, o mesmo que a
  tela de acesso negado já gravava. A combinação das duas engenharias (rotas de materiais de escritório) grava
  *"Cálculos de Engenharia ou Engenharia / Projetos"* — escolhido por mim; **descartado:** escolher um dos dois (o 403
  vale para os dois módulos). Linhas antigas não mudam (**A10**). (2) **Logs de Auditoria → filtro de módulo:** tinha 6
  opções; agora tem as 11 (entram Cálculos de Engenharia, Engenharia / Projetos, Almoxarifado, Frota, TODOLIST) e
  "Admin" passa a **"Administração"**, o nome da coluna. (3) **"Carregando …" da engenharia:** dizia "Carregando
  Engenharia..."; agora *"Carregando Cálculos de Engenharia..."*, como em todo o resto. **Mantido:** o Admin chama-se
  **"Administração"** no acesso negado, no log, no carregamento e no filtro, e **"Admin"** no cartão da seleção de
  módulos e no cadastro de usuário. Alinhar a "Admin" mudaria o log (linhas novas com outro nome que as antigas);
  alinhar a "Administração" mudaria o cartão. Decida se quer um nome só. Reversível: um commit por tela.
- **B63 — Etapa 111 (G17): o usuário "sem nenhuma linha de permissão" vê coisas diferentes em três lugares — medido,
  congelado num teste, NÃO alinhado (decisão sua, perto do G9).** *(**Respondida na Etapa 379, B1904:** os três lugares agora concordam — sem
  permissão nenhuma, nenhum módulo; quem dependia da regra ganha o Comercial gravado na subida. O texto abaixo é o de antes.)* Hoje: (a) a **seleção de módulos** libera só
  Comercial; (b) o **portão de rota** do navegador libera Comercial **e Frota** — digitando `/frota` no endereço a casca
  do módulo abre (splash e menu) e cada tela responde "Acesso negado ao módulo" do servidor, gravando uma linha de frota
  no log a cada chamada; (c) o **servidor** libera Comercial só a quem **não está em grupo ativo nenhum** — quem está num
  grupo sem a linha de Comercial não ganha Comercial no servidor, mas a seleção e o portão do navegador mostram
  Comercial liberado (se o grupo não tiver linha nenhuma). E o inverso: quem tem permissão **direta** só de Compras, sem
  grupo, é barrado do Comercial no navegador e liberado no servidor (só uma rota de comercial confere módulo hoje, a
  lista de OS do comercial). Decida a regra: "sem linha → só Comercial" nos três (tira Frota do portão; muda quem entra
  na casca de Frota), "sem linha → nada", ou deixar. Os três lugares agora leem listas com nome
  (`MODULOS_LIBERADOS_SEM_PERMISSAO_PORTAO`, `…_SELECAO` no navegador, `MODULOS_LIBERADOS_SEM_GRUPO` no servidor) e o
  teste `modulosClienteServidor.api.test.js` cai de propósito se alguém mexer em uma delas. **Descartado:** alinhar
  nesta etapa — mudaria quem acessa o quê sem decisão.
- **B44 — Etapa 89: só o nome do arquivo do PDF da OS é limpo; o número da OS fica como foi digitado.**
  Com `/`, `"` ou `:` no número, o Windows recusava o nome do arquivo e o usuário via "Erro ao gerar
  PDF" (o PDF até era gerado). Agora o arquivo vira `OS_OS_1_2_A_<hora>.pdf` e o documento continua
  mostrando `OS 1/2 "A"`. Acento perde só a marca ("Manutenção" → `Manutencao`). Descartado: proibir esses
  caracteres no cadastro da OS (mudaria dado e tela; OS antigas já podem tê-los).
- **B43 — Etapa 88: o rodapé "Página X de Y" do PDF da OS vem do navegador que gera o PDF.** Antes era
  um texto no fim do documento com o total **estimado** pela quantidade de itens ("Página 1 de 1" num
  PDF de 3 páginas, só na última). Agora sai em toda página com os números reais, 10px cinza
  centralizado. Para caber o rodapé, cada página perdeu 10 mm embaixo — efeito colateral bom: um item
  que não cabe mais inteiro no fim da página começa na seguinte, em vez de ser cortado no meio.
  Medido: OS de 3 e de 12 itens mantiveram o total de páginas (3 e 6). Descartado: corrigir a
  estimativa (continuaria estimativa); paginar em JS como a proposta (muito maior). PDFs já gerados
  antes continuam com o texto antigo até serem gerados de novo.
- **B42 — Etapa 87: o PDF da OS entrou na fila do Chromium compartilhado com as mesmas configurações
  de página.** Saíram a interceptação de requisições (só registrava no log), a espera de "rede parada"
  e a espera fixa de 2 s — o HTML da OS já leva logo e fotos embutidos. Resultado medido: arquivo
  idêntico byte a byte (tirando a data) e de 4,7 s para 0,45 s. Também: fechar o Chromium tem prazo
  de 10 s (antes podia travar a fila para sempre) e o logo da OS passa a ir embutido também em
  produção (lá o arquivo só existe no `client/build`). Descartado: reaproveitar o gerador do pedido de
  compra (mudaria o PDF do pedido). Aceito: em desenvolvimento, a mensagem de erro detalhada do PDF da
  OS perdeu os prefixos por etapa.
- **B41 — Etapa 86: os módulos montados por último passam por um "bloco" (Router) que fica antes do
  tratamento de erro.** Parte do almoxarifado e o chat registram as rotas depois que o servidor já
  está no ar — por isso mover o tratamento para o fim não bastaria. Escolhido: um Router dos módulos
  montado antes dos três tratadores. Mensagens: só aparece ao usuário texto escrito pelo **nosso**
  código (ex.: "Certificado deve ser PDF ou imagem"); erro de biblioteca vira mensagem em português
  ("JSON inválido no corpo da requisição", "Requisição grande demais", "Upload inválido", "Arquivo não
  encontrado"); 401/403 vindos de biblioteca viram 500 (o client trataria 401 como sessão expirada).
  Descartado: mover os tratadores para o fim; repetir os tratadores no fim. **Escolha pequena para
  você arbitrar:** na edição de material, depois que a foto sobe com sucesso o campo de arquivo é
  limpo (para o "Salvar" não enviar de novo) — uma linha para desfazer.
- **B40 — Etapa 85: arquivo acima do limite → 413 com o limite na mensagem.** 413 (e não 400) para as
  telas de família/grupo **não** reenviarem o mesmo arquivo grande por base64. O limite vem do próprio
  upload (cada um tem o seu: 5, 10, 15, 20 ou 40 MB) — sem limite conhecido, a mensagem sai sem
  número. Efeito: as telas de **produto** e **proposta** já tinham um aviso próprio de "arquivo grande"
  que nunca aparecia (o servidor dava 500) — agora aparece, com os mesmos números do servidor.
  **Fora:** os módulos montados por último (almoxarifado, chat…) — próxima etapa.
- **B39 — Etapa 84: o login e o socket do chat só aceitam o token no cabeçalho.** O `?token=` no
  endereço vazava o token em log de proxy, histórico do navegador e `Referer`; ninguém no sistema o
  usava (medido: telas, scripts, integrações). Pedido só com `?token=` recebe "Envie o token no
  cabeçalho Authorization" e um aviso no log (sem o token). Descartado: aceitar por um tempo com
  aviso (como o backup, Etapa 21 — lá havia rotina automática provável; aqui não). O **backup**
  continua aceitando `?token=` com o seu token próprio.
- **B38 — Etapa 83: os 14 uploads de imagem decidem a extensão pelo tipo real; formato errado vira
  400 com mensagem clara.** SVG continua aceito **só no logo da empresa** (pode já haver logo vetorial
  em produção; tem CSP própria). Descartado: recusar SVG também no logo da empresa. Efeito colateral
  aceito: ao recusar foto de família/grupo, a tela tenta de novo pelo outro caminho (base64), que
  recusa com a mesma mensagem — duas tentativas, mesma mensagem. Passam a ser recusados formatos de
  navegador muito antigo (`pjpeg`, `x-png`), `apng` e os do Citrix; passa a ser aceito o `.jfif` do
  Windows (gravado `.jpg`). A mensagem clara vale também para os 4 uploads convertidos na 82.
- **B37 — Etapa 82: imagens do chat, fotos da proposta e avatares com endereço assinado, validade
  pela vida da tela.** Chat **8 h**, fotos da proposta **12 h**, avatar **24 h** (o mesmo do login);
  cada pasta com chave própria (assinatura de uma não abre outra). O banco não muda — a assinatura é
  feita na hora de devolver o endereço. Descartado: 15 min para todas (o chat carrega a imagem só
  quando rola até ela; com 15 min, conversa aberta há uma hora mostraria imagem quebrada); trocar
  todo `<img>` por download com login (muito mais telas mexidas). **Limites aceitos:** editor de
  proposta aberto há mais de 12 h perde as fotos na próxima repaginação (recarregar resolve); no
  chat, a imagem vencida é renovada sozinha, uma vez por falha. Formatos: só jpeg/png/gif/webp por
  base64 e nos 4 uploads convertidos; `image/pjpeg` (IE antigo) passou a ser recusado; HEIC já era.
- **B36 — Etapa 81: PDF da OS e contrato só saem por rota com login; cotações e comprovantes perderam
  o endereço público (ninguém usava).** Escolhido: só login (`authenticateToken`), o mesmo das rotas
  vizinhas — **descartado** exigir o módulo Operacional no PDF da OS (a ficha da OS já abre só com
  login, `GET /ordens-servico/:id`; mudar seria outra etapa). Contrato: só baixa o que está em uso
  em algum modelo; **limite conhecido:** modelos copiados por "salvar como" guardam o contrato
  antigo, que continua baixável por quem tem login. Fotos de produto/família/grupo, logos e
  similares **continuam públicas** (são mostradas por `<img>` em muitas telas) mas passam a ir com
  `nosniff` + CSP `sandbox` — um `.html` disfarçado não roda mais como página do CRM; para o
  logo, a CSP libera estilos (SVG com `<style>`) e segue bloqueando script (cabeçalho medido; a
  renderização do SVG não foi vista num navegador). Link antigo salvo de PDF de OS
  (`/uploads/ordens-servico/...`) passa a abrir a tela inicial do sistema em vez do PDF.
- **B35 — Etapa 80: uma fila serial (um PDF por vez no Chromium compartilhado).** Escolhido por ser
  a menor mudança que elimina as quatro corridas de uma vez. Custo medido: com 16 downloads
  simultâneos o mais lento levou ~9 s (antes ~3 s — mas antes eram 29–33 Chromium abertos e 7 PDFs
  com erro). Também: uma geração travada segura a fila no máximo ~60 s por passo
  (`protocolTimeout`, antes 180 s). Descartado: contar abas em uso e adiar a reciclagem (mais
  estado para errar, não resolve o Chromium em dobro); pool de navegadores (memória). **Fora do
  escopo:** a rota de PDF da **OS** abre um Chromium próprio por pedido (não causa as corridas,
  mas pode somar um segundo Chromium); a fila não tem limite de tamanho nem desiste quando quem
  pediu já fechou a aba — aceitável com poucos usuários simultâneos.
- **B34 — Etapa 79: o PDF e o preview da proposta exigem só login, o mesmo que a tela da
  proposta** (`GET /api/propostas/:id`). Quem já via a proposta continua vendo. Descartado:
  exigir também o módulo Comercial (`checkModulePermission`) — mudaria quem tem acesso hoje e não
  era o furo. Descartado: manter a rota aberta "para link direto" — nenhum lugar do sistema gera
  esse link; os 7 botões já mandam o login. Fora do escopo, registrado: o `authenticateToken`
  aceita `?token=` na URL (token em log de proxy); fica para uma etapa de segurança.
- **B33 — Etapa 78: o botão "Documento (PDF)" do formulário imprime o pedido SALVO, não o que está
  na tela.** Se você mudou um preço e não salvou, o PDF sai com o valor antigo. Escolhido porque o
  documento enviado ao fornecedor tem de ser o que está gravado (o mesmo que a lista e o
  recebimento enxergam). Descartado: gerar o PDF a partir da tela sem salvar (o fornecedor
  receberia um pedido que não existe no sistema). Reversível: dá para desabilitar o botão enquanto
  houver alteração não salva, se confundir alguém.
- **B64 — Etapa 192: CPF ou CNPJ, nunca os dois.** *"Preencha o CPF ou o CNPJ, não os dois."* — conferido no estado final da
  gravação (também quando duas pessoas editam ao mesmo tempo). **Descartado:** aceitar os dois (fornecedor é pessoa física **ou**
  jurídica; apertar depois, com dado misturado gravado, seria pior que afrouxar agora).
- **B65 — Etapa 192: o CPF é conferido também pelo servidor; o CNPJ continua conferido só pela tela.** Coluna nova, sem legado — dá
  para exigir certo desde o começo. O CNPJ tem legado fora do padrão (A2).
- **B66 — Etapa 192: maiúsculas em 7 campos, e-mail fora.** Razão social, nome fantasia, inscrição estadual, contato, endereço,
  cidade e estado. **Descartado:** e-mail em maiúsculas (é o normal em minúsculas e alguns servidores de e-mail diferenciam).
- **B67 — Etapa 192: os fornecedores antigos não foram convertidos.** Passam a maiúsculas quando a ficha é salva — inclusive ao
  **vincular ou remover do grupo**, que salva a ficha. **Descartado:** converter todos de uma vez (irreversível). Se quiser converter,
  peça: é uma consulta só.
- **B68 — Etapa 192: a tela mostra maiúsculas pelo estilo do campo e envia já convertido.** **Descartado:** trocar o texto a cada
  tecla (o cursor pulava para o fim ao corrigir no meio).
- **B69 — Etapa 192: o CPF fica congelado no pedido emitido**, como o CNPJ e o nome. **Descartado:** ler o CPF vivo (o documento de
  um pedido já enviado mudaria quando a ficha mudasse). Pedido emitido antes do CPF existir continua sem ele.
- **B70 — Etapa 192: OS digitada é só texto, uma por pedido, até 60 caracteres.** Não reserva material, não entra no encerramento nem
  na trava de exclusão da OS. OS da lista e digitada juntas: *"Escolha a OS da lista ou digite, não os dois."*. **Descartado:**
  limpar a outra em silêncio. Com **várias OS** (planejado), a OS digitada iria para cada item.
- **B71 — Etapa 192: "quem administra o Compras" é o administrador do módulo Compras do cadastro de usuário.** Ele cadastra e edita
  material **só** pelas telas do Compras. **Descartado:** dar o perfil COMPRAS às ações de material do Almoxarifado (todo comprador
  passaria a **excluir** material e trocar foto dentro do Almoxarifado, porque a mesma permissão guarda essas ações).
- **B72 — Etapa 192: pelo Compras nunca se mexe em estoque.** Saldo inicial (*"Saldo inicial é lançado no Almoxarifado."*), ligar
  lote/série em material com saldo e trocar o dono de material com histórico são recusados pelo Compras **para todos**, inclusive o
  administrador do sistema (que faz isso no Almoxarifado). Achado da revisão: alguém com o módulo Compras e um perfil antigo do
  Almoxarifado lançava saldo sem ter o módulo Almoxarifado. **Descartado:** confiar no perfil do Almoxarifado dentro do Compras.
- **B73 — Etapa 192: no Compras o Proprietário do material é só leitura** (*"O proprietário é definido no Almoxarifado."*); material
  novo pelo Compras é estoque da GMP. **Descartado:** abrir a lista de clientes ao comprador (mostra nomes de clientes a quem não os via).
- **B74 — Etapa 193: o Almoxarifado ainda cria material em dois fluxos da operação** — a **sobra/retalho** e a **remessa para terceiros**
  —, mas só com código, nome, unidade, família, subfamília, categoria e proprietário (o mais vem do Compras). Qualquer outro campo é
  recusado: *"O cadastro de material é feito em Compras → Materiais. Pelo Almoxarifado, o material novo da sobra ou da remessa leva só
  código, nome, unidade, família, subfamília, categoria e proprietário (veio também: …)"*. **Descartado:** tirar a criação desses fluxos
  (o almoxarife não registraria o retalho) e aceitar o cadastro completo (seria uma porta lateral à regra "só o Compras").
- **B75 — Etapa 193: "só o Compras" vale para todos.** Quem cadastra é o **administrador do módulo Compras** e os administradores do
  sistema. Almoxarife, Engenharia e o perfil Administrador **do Almoxarifado** deixaram de cadastrar (na 192 entravam pela tela do
  Compras). **Descartado:** manter esses perfis (o pedido foi "apenas o compras").
- **B76 — Etapa 193: a ficha do Almoxarifado é o mesmo formulário, todo desligado** (botão **Ver**). **Descartado:** uma ficha de leitura
  separada (cada campo novo teria de ser posto em dois lugares). Endereços antigos de editar levam à ficha; o de novo leva à lista.
- **B77 — Etapa 193: o Compras passou a ter o Proprietário** (cliente dono do material) com uma lista só de nome dos clientes, e foto e
  inativar/reativar com as mesmas regras do Almoxarifado. **Descartado:** abrir a lista completa de clientes ao comprador.
- **B78 — Etapa 193: estoque mínimo, máximo e ponto de pedido continuam também no Almoxarifado** (Configurações → Estoques mínimos):
  são parâmetros de reposição, da operação. O formulário do Compras também os tem; se um mudar com o outro aberto, o Compras recebe o
  aviso de conflito. **Descartado:** tirar do Almoxarifado (quem acompanha o mínimo é o almoxarife).
- **B79 — Etapa 193: pelo Compras não se desliga o controle por série ou por lote de um material que já teve série ou lote**
  (*"Não é possível desligar o controle por número de série do material X: ele já tem séries registradas. …"*). Achado da revisão:
  desligado, um estorno de saída antiga e a exclusão de requisição ficavam travados para sempre, sem ninguém poder religar.
  **Descartado:** deixar o Compras religar com saldo sem identificar (é ajuste de estoque, e o Compras não mexe em estoque — B72).
- **B80 — Etapa 193: a OS de cada item é só texto, até 60 caracteres, e só justifica a compra.** Não separa material, não entra no
  recebimento nem no encerramento da OS; a OS do **cabeçalho** do pedido continua como estava (lista ou digitada). Sugestão do usuário
  aceita no lugar do plano de várias OS (25 h).
- **B81 — Etapa 193: importação de planilha:** a coluna **OS do item** vira a OS do item; uma planilha de fora com coluna **OS** também.
  Uma exportação antiga do próprio sistema (que tem a coluna OS do **pedido**) não copia essa OS para os itens.
- **B82 — 04/11/2026: Compras → Materiais com a mesma lista do Almoxarifado, mas só com os botões de cadastro.** Ficam só no
  Almoxarifado: entrada e saída rápida, requisitar, extrato, ver no mapa, etiqueta, plano de inspeção e anexos — são operação do
  almoxarifado, falam com rotas que o comprador pode não alcançar, e o perfil do Compras não movimenta estoque. **Descartado:** trazer
  os botões para o Compras (o servidor recusaria a maior parte deles para o comprador). Se o Compras precisar dos anexos (ficha
  técnica), abrir uma porta de anexos no Compras.
- **B82 — 04/11/2026: Compras → Materiais com a mesma lista do Almoxarifado, mas só com os botões de cadastro.** Ficam só no
  Almoxarifado: entrada e saída rápida, requisitar, extrato, ver no mapa, etiqueta, plano de inspeção e anexos — são operação do
  almoxarifado, falam com rotas que o comprador pode não alcançar, e o perfil do Compras não movimenta estoque. **Descartado:** trazer
  os botões para o Compras (o servidor recusaria a maior parte deles para o comprador). Se o Compras precisar dos anexos (ficha
  técnica), abrir uma porta de anexos no Compras.
- **B83 — 12/11/2026 (Etapa 212): o fornecedor do material é uma linha do catálogo do fornecedor.** "Vários fornecedores por material"
  virou a coluna `itens_fornecedor.material_id`: a linha da lista de itens do fornecedor (código, descrição, unidade, preço) que é
  aquele material da GMP. **Descartado:** uma tabela nova só do vínculo — duplicaria código, descrição e preço do catálogo, e as duas
  listas iam divergir. Consequência: remover o fornecedor pelo material **apaga** a linha do catálogo dele (é a mesma linha).
- **B84 — 12/11/2026 (Etapa 212): o "Fornecedor Principal" antigo vira linha só quando o nome bate com UM fornecedor, e uma vez só.**
  No primeiro boot, o texto (sem caixa, sem acento, espaços aparados) é comparado com a razão social e o nome fantasia; batendo com um
  só, vira a primeira linha (com o "Código no Fornecedor"). Ambíguo ou sem par fica como está, e a ficha mostra o texto para vincular à
  mão. Roda uma vez (marca `migracao_fornecedor_principal_212` em `configuracoes_almoxarifado`): sem a marca, o vínculo que a
  compradora removesse voltava a cada reinício. **Nada é apagado:** os dois campos continuam gravados, só saíram da tela.
  **Descartado:** criar fornecedor novo a partir do texto (cadastro sem CNPJ, duplicado com grafia diferente).
- **B85 — 12/11/2026 (Etapa 212): pela lista de itens do fornecedor, a linha que é de um material só muda ou sai por quem cadastra
  material.** As rotas do catálogo aceitam todo o módulo Compras; sem a guarda, quem não pode cadastrar material mudaria o preço ou
  apagaria o vínculo por lá. Recusa: *"Este item está vinculado a um material da GMP; só quem cadastra material o altera ou exclui
  (Compras → Materiais)."* A linha solta (sem material) continua como sempre.
- **B86 — 12/11/2026 (Etapa 213): o código do fornecedor no pedido é foto do momento em que a linha foi salva.** Cada linha de
  cotação e de pedido grava o código do vínculo material × fornecedor (Etapa 212) do fornecedor do cabeçalho. O pedido impresso diz
  o código com que foi emitido, mesmo que o vínculo mude depois; editar e salvar o pedido refaz. **Descartado:** ler o vínculo ao vivo
  na leitura (um pedido antigo mudaria de código sozinho) e um campo digitável por linha (o código já é cadastrado no material;
  digitar de novo abriria divergência — fica para quando a compradora pedir).
- **B87 — 13/11/2026 (Etapa 214): o histórico de preços é a leitura das cotações e dos pedidos do material.** Mostra o preço que
  de fato foi cotado e comprado, com o número do documento, sem cadastro novo — e já traz o que existia antes da etapa. Fora:
  cotação cancelada; pedido cancelado ou rejeitado. A cotação rejeitada entra, marcada "(rejeitada)": foi preço cotado.
  **Descartado:** guardar cada mudança do preço digitado no vínculo do fornecedor (preço digitado não é cotado nem comprado).
- **B88 — 13/11/2026 (Etapa 211): famílias e subfamílias só se cadastram em Compras → Famílias; o Almoxarifado consulta.** Pedido do
  Compras (o cadastro é dele). As gravações pelo Almoxarifado respondem *"O cadastro de famílias é feito em Compras → Famílias."* para
  todos, inclusive o Super Administrador. **Reversível:** a variável `ALMOX_CADASTRO_MATERIAL=liberado` devolve as três gravações ao
  administrador do almoxarifado, como era. **Escolhido também:** quem tem o módulo Compras mas não o administra vê em Compras →
  Famílias só o aviso de quem pode, **sem a árvore** — a leitura das famílias pelo Compras é a mesma de Compras → Materiais, que já
  era só de quem cadastra. **Descartado:** abrir a leitura das famílias a todo o módulo Compras (a página mostraria a árvore sem os
  botões); fica para quando a compradora pedir. O perfil Administrador do almoxarifado, que via os botões na aba, passou a só
  consultar.
- **B89 — 13/11/2026 (Etapa 215): categorias e tipos de material só se cadastram no Compras; o Almoxarifado consulta.** Mesmo molde
  das famílias (B88): telas **Compras → Categorias** e **Compras → Tipos de Material**, de quem cadastra material; pelo Almoxarifado,
  gravar responde *"O cadastro de categorias é feito em Compras → Categorias."* / *"O cadastro de tipos de material é feito em Compras →
  Tipos de Material."* para todos. **Reversível** pela mesma chave `ALMOX_CADASTRO_MATERIAL=liberado`. **Descartado:** uma tela só com
  as duas listas em abas (duas entradas no menu deixam as mensagens apontarem um lugar exato). Consequência: o perfil Administrador
  do almoxarifado, que gravava as duas abas, passou a só consultar.
- **B90 — 13/11/2026 (Etapa 216): o Tipo de Material vem da lista do cadastro, e a restrição de endereço compara sem acento e sem
  caixa.** A localização guarda os tipos permitidos como chaves (`consumivel`, `componente_pneumatico`) e o material passa a guardar o
  nome do cadastro (`Consumível`, em maiúsculo desde a 210). Comparar por igualdade exata faria a restrição recusar o tipo certo — e já
  recusava os tipos digitados em maiúsculo depois da 210. Agora os dois lados são comparados normalizados. **Descartado:** trocar a lista
  da localização pela do cadastro (mexe na tela de localizações e nos dados gravados — etapa própria se pedirem). Consequência: as duas
  listas continuam diferentes (a da localização tem *chapa*, *tubo*…; a do cadastro *EPI*, *Consumível*…); só os nomes iguais casam.
- **B91 — 18/11/2026 (Etapa 238): Nº e Validade do CA só aparecem para material EPI, e esconder não apaga.** O formulário de material
  decide "é EPI" pelas mesmas marcas da Entrega de EPI: o tipo escolhido marcado como EPI em Compras → Tipos de Material, o tipo *EPI*,
  a categoria *EPIs* ou o material já ligado a um tipo de EPI. Fora disso os dois campos somem, **mas o CA gravado continua no material e
  vai no salvar como estava**. **Descartado:** apagar o CA ao trocar o tipo para um que não é EPI (altera dado sem pedir — um EPI mal
  classificado perderia o CA); mostrar os campos sempre que já houver CA gravado (o pedido é que não ocupem espaço). Consequência: um
  EPI cadastrado com o tipo errado não mostra o CA; corrigido o tipo, o campo volta com o valor. **Reversível:** mostrar sempre é tirar
  uma condição da tela.
- **B92 — 20/11/2026 (Etapa 254): o material da sobra e da remessa continua sendo criado pelo Almoxarifado, mas chega ao Compras marcado
  "cadastro a completar".** O pedido (item 27 da estimativa de 18/11) esperava a compradora; seguido o caminho reversível. A marca nasce na
  criação pelo Almoxarifado e sai em qualquer salvar do cadastro pelo Compras (só reativar ou inativar não tiram); material antigo não é
  marcado. **Descartado:** tirar a criação desses fluxos (o almoxarife não registraria o retalho na hora — B74); exigir NCM ou custo para
  tirar a marca (mudaria o que o cadastro exige). Detalhe e decisões vizinhas: **B1593** a **B1595** em `docs/almoxarifado-novidades-por-etapa.md`.
  **Reversível.**
- **B93 — 23/11/2026 (Etapa 260): a lista de materiais busca e mostra os fornecedores do material; o texto antigo do Fornecedor
  Principal fica na busca e só aparece na lista, marcado *"(cadastro antigo)"*, quando não há fornecedor vinculado.** A migração da Etapa 212
  só converteu o texto que batia com um fornecedor só; tirá-lo da lista esconderia a única informação daquele material. **Descartado:** tirar
  o texto antigo de tudo. Detalhe: **B1610** em `docs/almoxarifado-novidades-por-etapa.md`. **Reversível.**
- **B94 — 25/11/2026 (Etapa 263): tirar a foto do fornecedor é pela própria ficha, sem rota nova, e o arquivo tirado fica na pasta.** O
  pedido foi reusar as rotas de foto do grupo homologado. **Escolhido:** o salvar da ficha manda `foto: null` quando **Tirar foto** está marcado;
  sem a chave, nada muda (é o que o grupo homologado manda); qualquer outro valor é recusado (*"Para trocar a foto, envie a imagem"*), para a
  ficha nunca apontar para o arquivo de outro fornecedor. O arquivo tirado **não** é apagado (dá para recuperar). **Descartado:** rota nova
  para tirar; apagar o arquivo junto (irreversível). Vizinha: **B1620** em `docs/almoxarifado-novidades-por-etapa.md`. **Reversível.** `9bf903a8`.
- **B95 — 25/11/2026 (Etapa 263): Aplicação, Especificações Técnicas e Descrição saem do cadastro de material; o texto antigo fica só para
  leitura e continua na busca.** Responde os itens 23 e 25 da estimativa de 23/11. Detalhe, escolhido e descartado: **B1619** em
  `docs/almoxarifado-novidades-por-etapa.md`. **Reversível.** `6e9d07ca`.
- **B96 — 30/11/2026 (Etapa 281): a lixeira da cotação segue só o critério de pedido do "Gerar pedido", não o de status.** A lixeira
  some da cotação que já gerou pedido; a rejeitada ou cancelada **sem** pedido continua com lixeira, porque o servidor aceita excluí-la
  (o "Gerar pedido" some nelas por outra regra: não geram pedido). O 409 do servidor fica, para lista desatualizada. **Descartado:**
  lixeira desabilitada com dica (botão que não faz nada; a coluna **Pedido** já diz por quê) e um atalho "excluir o pedido" na linha da
  cotação (ação nova e destrutiva, sem pedido de ninguém). **Reversível** (uma condição na tela). `1344dfa2`, `3618a5fc`.
- **B97 — 01/12/2026 (Etapa 303): o pedido e a cotação recusam fornecedor inativo novo; o que já está gravado continua.** Criar um pedido
  ou cotação para fornecedor inativo, ou trocar para ele, é recusado (*"Fornecedor inativo — reative-o em Compras → Fornecedores antes de
  usá-lo no pedido"* / *"… na cotação"*); salvar o pedido ou a cotação que **já era** dele passa, e a tela o mostra marcado *(inativo)* com
  aviso. Era declarado desde a Etapa 40 (D5) como "pedido pode citar fornecedor inativo"; o **Gerar pedido** (Etapa 41) e o vínculo
  fornecedor × material (Etapa 212) já recusavam — a regra só foi estendida. **Descartado:** recusar também o mesmo fornecedor (travaria a
  correção de um pedido antigo; reativar o fornecedor só para isso seria pior); só avisar na tela sem recusar no servidor (a importação de
  planilha passaria calada). **Reversível** (uma guarda no servidor e o filtro da lista). `7b6884a2`, `aaae225b`, `6c091805`.
- **B98 — 01/12/2026 (Etapa 303): na importação de planilha, o fornecedor inativo vai para *Linhas ignoradas* e, com cadastro duplicado,
  o ativo é o escolhido.** A ordem do fornecedor inativo sai em *Linhas ignoradas* com a frase do pedido; as outras entram. Achado da revisão
  do plano: quando o CNPJ ou o nome batem com dois cadastros (o antigo inativado e um novo ativo), o sistema escolhia o **mais antigo** — com
  a recusa nova, a linha iria para *Ignorados* mandando reativar o cadastro errado. Agora o ativo vem primeiro; sem duplicata nada muda. A
  coluna *Fornecedor_id*, quando vem, continua valendo como está escrita. **Descartado:** manter o mais antigo (o caso que muda é justamente
  o que passaria a falhar sempre). **Reversível** (a ordem de uma consulta). `7b6884a2`.
- **B99 — 01/12/2026 (Etapa 304): comparar cotações sem criar um "processo de cotação".** O comprador marca de 2 a 6 cotações na aba
  Cotações e abre **Comparar cotações**; nada é gravado. A lista do que não existia em Compras dizia que comparar exigia um "processo de
  cotação com N fornecedores — entidade nova": isso vale para **agrupar** as cotações de um mesmo pedido de preço (quem foi convidado, quando
  fecha, quem aprova), não para comparar as que o comprador escolhe. **Descartado:** criar o "pedido de cotação" agora (cadastro novo do
  Compras com regras que só a compradora sabe — fica para quando ela pedir); comparar sozinho "todas as cotações em análise do material"
  (misturaria pedidos de preço diferentes sem o comprador escolher). **Reversível** (uma tela de consulta). `b799ac77`, `63c20ef1`, `22e43391`.
  **Atualização (14/12/2026, Etapa 367):** o "pedido de cotação" descartado aqui foi feito na versão simples — **B150**.
- **B100 — 01/12/2026 (Etapa 304): o destaque "menor preço" tem três cuidados.** (1) Só destaca quando duas ou mais cotações têm preço para
  o material; (2) unidades diferentes entre as que têm preço (ou dentro da mesma cotação) tiram o destaque e a linha avisa *"Unidades
  diferentes — compare com cuidado"*; (3) preço zero ou vazio aparece como *"sem preço"* e fica fora da disputa (o preço é opcional no item, e
  destacar o zero como o mais barato enganaria). Empate destaca todas; cotação vencida, rejeitada ou cancelada também disputa (o comprador a
  marcou) e a coluna mostra o selo ou o status. **Descartado:** destacar o menor **total** (cotações com itens diferentes não se comparam pelo
  total); converter unidades (não há tabela de conversão). **Reversível.** `b799ac77`, `22e43391`.
- **B101 — 01/12/2026 (Etapa 304): o mesmo material em duas linhas da mesma cotação vira uma célula.** Mostra o menor preço maior que zero
  entre as linhas, a soma das quantidades e *"(2 linhas)"*; se as linhas estão em unidades diferentes, não soma (mostra *"UN / CX"*) e a
  linha fica sem destaque. **Descartado:** uma linha da tabela por item (desalinharia a comparação por material). **Reversível.**
  `b799ac77`, `22e43391`.
- **B102 — 01/12/2026 (Etapa 304): a seleção da aba sobrevive à busca e ao filtro.** A revisão do plano mandou podar a seleção a cada carga
  da lista (para o limite de seis não estourar); a revisão do código mostrou que a busca é feita no servidor e a poda desmarcava as outras ao
  buscar a próxima cotação. **Escolhido:** a seleção fica, na ordem em que foi marcada; o limite conta também as escondidas; excluir tira.
  **Descartado:** a poda. **Reversível.** `22e43391`.
- **B103 — 01/12/2026 (Etapa 305): CNPJ com dígito errado ou já cadastrado só avisa, não impede salvar.** A ficha do fornecedor (Novo,
  Editar e a janela do F2) mostra abaixo do campo *"CNPJ inválido. Verifique os dígitos."* ou *"CNPJ já cadastrado em outro fornecedor:
  ⟨nomes⟩. Confira antes de salvar."*. **Descartado:** recusar no salvar (tela ou servidor) e o `UNIQUE` de CNPJ — há cadastros antigos com
  CNPJ em texto livre ("ISENTO", estrangeiro, 11 dígitos) e com duplicata; travar o salvar deles sem o Compras dizer o que fazer com as
  duplicatas impediria editar qualquer outro campo desses fornecedores. CNPJ com letra (texto livre antigo) não é conferido. **Reversível:**
  virar recusa é trocar o aviso por erro no salvar e pôr a recusa no servidor (com a consulta das duplicatas antes do deploy). `60fe851e`.
- **B104 — 01/12/2026 (Etapa 305): a planilha da comparação tem duas folhas e três colunas por cotação.** *Comparação* (uma linha por
  material: preço unitário, quantidade e unidade de cada cotação, o menor preço e quem o fez) e *Cotações* (o cabeçalho de cada uma). Preço,
  quantidade e total saem como número. **Descartado:** uma folha só com o cabeçalho das cotações em linhas de título acima da tabela (quebra
  o filtro e a ordenação do Excel, que pedem uma linha de títulos só) e exportar a tabela da tela como está (o preço sairia como texto
  "R$ 1,50"). Sem cores na planilha: o destaque vira as colunas *Menor preço* e *Fornecedor do menor preço*. **Reversível.** `9c48dc53`,
  `979e3960`.
- **B105 — 01/12/2026 (Etapa 306): a comparação é impressa pelo navegador, não por um PDF do sistema.** O botão **Imprimir** abre a janela
  de impressão com a folha preparada (A4 deitada, só a tabela, a hora da impressão); quem quer PDF escolhe *Salvar como PDF* nela — o mesmo
  caminho de **Frota → Relatórios**. **Descartado:** um PDF gerado no servidor, como o do pedido de compra — a conta da comparação (o
  destaque, as unidades diferentes) mora na tela e teria de ser duplicada, com o risco de a folha e a tela discordarem. **Reversível:** o PDF
  do servidor pode nascer depois, com a conta movida para um lugar comum às duas. `d946ced2`, `9bc078a3`.
- **B106 — 01/12/2026 (Etapa 306): e-mail fora do formato só avisa; vários e-mails por `;` ou `,` são aceitos.** A ficha do fornecedor
  (Novo, Editar e a janela do F2) mostra abaixo do campo *"E-mail fora do formato: ⟨endereços⟩. Confira antes de salvar."*, citando só os
  que não conferem. **Descartado:** aceitar um endereço só (acusaria os cadastros com dois e-mails, que o documento do pedido imprime como
  estão) e recusar no salvar (o mesmo motivo da B103: travaria cadastro antigo sem o Compras decidir). O formato é o comum (um `@`, sem
  espaço, domínio com ponto): *"Fulano <fulano@x.com>"* é acusado — é só aviso. **Reversível:** virar recusa é trocar o aviso por erro no
  salvar e pôr a conferência no servidor. `15be1446`.
- **B107 — 01/12/2026 (Etapa 307): na janela Editar fornecedor do grupo homologado, o aviso de CNPJ repetido usa a lista que a tela já
  carregou.** A tela do grupo já lê todos os fornecedores ao abrir (e de novo a cada salvar, vincular ou remover); o aviso compara com ela.
  **Descartado:** uma leitura nova a cada CNPJ completo, como na ficha — só pegaria o fornecedor que outra pessoa cadastrou com a tela
  aberta, e o aviso não impede nada. Logo depois de salvar, abrir outro fornecedor antes de a lista recarregar compara com a de antes do
  salvar (uma fração de segundo). **Reversível:** trocar pela leitura da ficha. `b804f03b`.
- **B108 — 01/12/2026 (Etapa 307): a janela Editar fornecedor do grupo deixa de usar a conferência do navegador.** Sem isso, o navegador
  barrava *"compras@"* com o balão dele, antes do aviso, e deixava passar *"a@x"* — uma régua diferente da ficha (que nunca usou a do
  navegador) e um bloqueio que a B106 diz que não existe. **Descartado:** manter o balão (bloqueio parcial e diferente da ficha). A razão
  social vazia, único campo obrigatório da janela, continua recusada pela própria tela (*"Razão social é obrigatória"*). **Reversível.**
  `b804f03b`.
- **B109 — 01/12/2026 (Etapa 308): o "último preço" embaixo do valor unitário é o de PEDIDO de compra, não o de cotação.** Entra a linha
  de pedido mais recente do material com preço maior que zero, de pedido que não está cancelado nem rejeitado (pendente, em análise,
  aprovado, enviado e recebido contam — a mesma régua do histórico de preços do material). **Descartado:** só pedidos recebidos (o aprovado
  ainda não entregue é o preço mais atual combinado) e incluir cotações (oferta, inclusive rejeitada, não é preço pago). **Reversível:** a
  condição da consulta. `3d6ac9d0`.
- **B110 — 01/12/2026 (Etapa 308): o aviso de preço fora do comum é "mais que o dobro ou menos que a metade", só na mesma unidade, e não
  bloqueia.** **Descartado:** um percentual pequeno (20 a 30%) — avisaria a cada reajuste e o aviso deixaria de ser lido; recusar o salvar
  (o preço pode mesmo dobrar). Compra anterior em outra unidade não é comparada e não oferece **Usar**. **Reversível:** o limite é uma
  constante da tela. `74535f6c`.
- **B111 — 01/12/2026 (Etapa 308): a leitura do último preço tem porta própria, a do pedido de compra (módulo Compras).** O histórico de
  preços do material (Etapa 214) fica na porta de quem cadastra material; o comprador comum não o alcança. **Descartado:** abrir a porta do
  histórico (ele traz também as cotações — decisão separada). Quem abre o pedido já vê os pedidos com preço na aba Pedidos: nada novo é
  exposto. **Reversível.** `3d6ac9d0`.
- **B112 — 10/12/2026 (Etapa 309): o histórico de preços do material tira a linha com preço gravado como texto que não é número** (`'12,50'`,
  `''` — aparecia "R$ NaN"). **Descartado:** mostrar "-" no lugar (o quadro só existe para mostrar preço). Preço vazio (NULL) e zero continuam
  aparecendo (pedido sem preço fechado é caso real). **Reversível:** uma condição da leitura. `76e3628d`.
- **B113 — 10/12/2026 (Etapa 309, 2ª parte): a máscara de CNPJ da janela do grupo é a da ficha, sem diferença.** Ao digitar só ficam
  números (até 14), **inclusive** quando o campo abriu com texto antigo (*ISENTO*): a primeira tecla apaga as letras, como na ficha desde a
  Etapa 34. Ao abrir, 14 números abrem mascarados e o resto como está. O salvar leva o texto do campo (mascarado). Esta linha dizia
  "planejada, não entregue" (pausa de 10/12) — entregue depois da Etapa 324. **Descartado:** mascarar só quando o texto não tem letra (as
  duas telas divergiriam). **Reversível:** três linhas da tela. `b0b35a3a`.
- **B114 — 10/12/2026 (Etapa 310): o ICMS-ST sai do documento do pedido só quando é zero.** O pedido do Compras foi "não precisamos do campo
  ICMS". **Descartado:** tirar a linha de vez — um pedido antigo com ICMS-ST gravado teria o total geral sem fechar no papel. O campo do
  formulário continua (tirar dele é outra decisão). **Reversível.** `54f8dec1`.
- **B115 — 10/12/2026 (Etapa 310): a coluna Origem do modelo enviado (0 - Nacional) ficou fora do documento.** O cadastro de material não
  tem esse campo e ninguém pediu para criar. Se o Compras quiser, é um campo novo no material e uma coluna no documento.
- **B116 — 10/12/2026 (Etapa 310): a prévia é do pedido GRAVADO.** No formulário, a janela avisa *"A prévia mostra o pedido salvo. O que
  ainda não foi salvo não aparece."*. **Descartado:** montar a prévia do que está na tela sem salvar (seria uma segunda montagem do documento,
  que pode divergir do PDF). A "emissão definitiva depois da aprovação" do pedido de melhorias fica para o item da aprovação. `c52895ab`.
- **B117 — 10/12/2026 (Etapa 310): anexo do material é cadastro — só o Compras inclui e remove; o Almoxarifado consulta e baixa.** Até aqui
  a lista do Almoxarifado deixava incluir e remover anexo de material (contra a regra de 12/11). Limite de **50 MB** só para o material (o
  geral continua 10 MB) e, além de PDF e imagem, **planilha (xlsx) e documento (docx)**. **Descartado:** subir o limite de todos os anexos
  (os outros não pediram) e aceitar qualquer tipo de arquivo (executável no disco do servidor). A mesma chave de volta do cadastro (A12)
  devolve ao Almoxarifado o incluir e o remover. `cf9ea92a`.
- **B118 — 10/12/2026 (Etapa 311): a OS digitada saiu do pedido de compra; o pedido antigo guarda o texto, só para leitura.** Pedido do
  Compras de 03/12 ("utilizar exclusivamente as OS cadastradas"). Escolhido: o servidor recusa OS digitada nova com *"A OS digitada não é
  mais aceita: escolha uma OS cadastrada ou Estoque (sem OS)."* (pedido novo, ou texto diferente do gravado na edição); o pedido antigo salva
  com o mesmo texto, ou troca para uma OS cadastrada / Estoque, e aí perde o texto de vez. Na tela, a opção antiga fica na lista até salvar,
  para poder voltar atrás. **Descartado:** apagar os textos antigos (o Compras pediu que o pedido antigo continue mostrando o que foi digitado)
  e converter o texto antigo para a OS cadastrada de mesmo número (casaria errado quando o texto não é exatamente o número). A OS de cada
  item continua texto livre até o item 5. **Reversível:** voltar a aceitar é tirar uma linha do servidor e a opção da tela. `422fd0dc`.

- **B119 — 10/12/2026 (Etapa 312): a OS de cada item só entre as cadastradas, guardada como o número da OS.** Item 5 do pedido do Compras
  de 03/12. Escolhido: o item continua guardando **texto** (`itens_pedido_compra.os_texto` = o `numero_os`), e o servidor só aceita texto
  novo igual ao número de uma OS cadastrada **aberta** (a mesma régua da lista de OS do pedido) ou da OS do **cabeçalho** do pedido, mesmo
  fechada; fora disso *"OS do item não cadastrada: ⟨texto⟩. Escolha uma OS da lista."*. Na edição, um texto que **já estava** num item do
  pedido passa (por pedido, não por linha: o salvar substitui as linhas). Na tela, item novo nasce com a OS do cabeçalho e trocar a OS do
  cabeçalho leva os itens que estavam com a anterior (o item trocado à mão fica). Na importação, OS do item não cadastrada vira **aviso** e
  a linha entra sem OS. **Descartado:** coluna `os_id` no item (migração, e documento, lista, busca, export e importação mudando juntos sem
  ganho para o pedido do cliente); recusar a planilha inteira (sem o aviso, a recusa derrubava o grupo todo — medido); casar o texto antigo
  por posição do item (reordenar recusaria o texto antigo); reescrever todos os itens ao trocar a OS do cabeçalho (apagaria a troca feita à
  mão). **Reversível:** tirar a conferência é uma chamada no servidor; a tela volta ao campo de texto pelo histórico. `77bcd5cf`.

- **B120 — 10/12/2026 (Etapa 313): "+ Nova OS" no pedido com formulário curto, e o botão para quem edita o pedido.** Item 6 do pedido do
  Compras de 03/12. Escolhido: janela nova `client/src/components/compras/NovaOsModal.js` (a mesma mecânica do F2 do fornecedor: portal,
  Tab preso, Esc, foco que volta) com **número** (sugerido pelo próximo número), **tipo**, **data de abertura** (hoje) e **descrição**
  opcional, gravando na porta de sempre, `POST /api/operacional/ordens-servico` — nenhuma mudança no servidor. Salva, a OS entra no topo da
  lista, fica escolhida no cabeçalho e os itens que acompanhavam o cabeçalho a recebem (regra da 312, `mudarOsDoCabecalho` com o número
  dado por quem cadastrou); fornecedor, itens, quantidades e valores não mudam e o pedido não é salvo. A recusa do servidor aparece dentro da
  janela, que fica aberta. A carga da lista de OS passa a **juntar** em vez de trocar (`juntarListaCarregada`, a do fornecedor), para uma
  resposta atrasada não apagar a OS recém-cadastrada. **Descartado:** reaproveitar o `OSForm` da Fábrica, como a estimativa previa (≈1100
  linhas, carrega clientes, projetos e usuários do Operacional, 32 campos detalhados e chama `onClose()` sem o id — mudá-lo mexeria no fluxo
  da Fábrica para o pedido usar quatro campos); esconder o botão por grupo de permissão na tela (a tela não tem os grupos à mão, e quem
  decide é o servidor — ver o achado); recarregar a lista com `?incluir=<id>` depois de salvar (uma ida a mais ao servidor para o que a tela
  já sabe). **Achado, sem mudança (para arbitrar):** a porta de criação de OS deixa passar **qualquer usuário logado** — o portão
  (`server/index.js`, `app.post('/api/operacional/ordens-servico')`) consulta os grupos `operacional`/`comercial` mas chama `next()` nos dois
  ramos, com e sem grupo; "respeitar quem pode cadastrar OS" hoje é respeitar todo mundo. Apertar muda quem cria OS no Comercial e na
  Fábrica e fica fora desta etapa (o botão do pedido seguirá o servidor sem mudança na tela). **Achado 2:** o próximo número
  (`GET /api/operacional/ordens-servico/proximo-numero`) exige o módulo Operacional; o comprador sem ele vê o campo vazio com *"Não foi
  possível sugerir o próximo número — digite o número da OS."*. **Reversível:** tirar o botão e a janela (dois arquivos da tela). `88d6194c`.

- **B121 — 10/12/2026 (Etapa 314): origem da OS numa coluna nova, com padrão por proposta e o legado sem adivinhação.** Item 7 do pedido de
  03/12 (*"Considerar OS originadas de vendas, OS avulsas e OS internas da empresa."*). Escolhido: coluna `ordens_servico.origem` (TEXT,
  `venda` | `avulsa` | `interna`), no `CREATE` e por `ALTER` na subida (`server/index.js`, logo depois das `osMigrations`); a regra mora em
  `server/services/osOrigem.js`. `POST /api/operacional/ordens-servico` sem origem: **`venda` se veio `proposta_id`, senão `avulsa`** (o
  Comercial e qualquer cliente antigo da porta continuam funcionando sem mandar nada); `PUT` sem origem (ausente, `null` ou `''`) **não toca**
  a coluna; valor fora dos três → 400 *"Origem da OS inválida: use venda, avulsa ou interna."* antes de gravar (caixa e espaços são
  tolerados). **Legado:** no callback do `ALTER`, `UPDATE ... SET origem = 'venda' WHERE origem IS NULL AND proposta_id IS NOT NULL` (roda a
  cada subida, idempotente: só toca linha sem origem); **sem proposta fica `NULL`** e as telas mostram *Não informada* — quem sabe se uma OS
  antiga era avulsa ou interna é a Fábrica, editando a OS. Telas: campo **Origem** no `OSForm` (nova começa em *Avulsa*; a antiga sem origem
  mostra *Não informada* e salva `''`, que o servidor mantém), coluna **Origem** na lista da Fábrica, o mesmo campo na janela **+ Nova OS**
  do pedido (começa em *Avulsa*) e `origem: 'venda'` no corpo do `OSComercialForm` (uma linha, sem refatorar a área de Propostas).
  **Descartado:** derivar `avulsa` para todo o legado sem proposta (afirmaria algo que ninguém informou — e `interna` seria indistinguível
  depois); começar a Nova OS da Fábrica sem padrão, obrigando a escolher (mais um clique em toda OS, e o servidor já tem o padrão); mostrar a
  origem no rótulo do select de OS do pedido de compra (`GET /api/compras/aux/ordens-servico` é lido por testes com esquema próprio da
  tabela e o rótulo já mostra número e cliente — fica para quando o Compras pedir). **Reversível:** a coluna pode ficar sem uso; tirar o
  campo das três telas e a validação do servidor volta ao comportamento anterior. `8b819133`.

- **B122 — 10/12/2026 (Etapa 315): "+ Novo material" no pedido com formulário curto, botão só para quem cadastra, e o material vira item.**
  Item 8 do pedido do Compras de 03/12. Escolhido: janela nova `client/src/components/compras/NovoMaterialModal.js` (a mecânica da
  `NovaOsModal`/F2: portal, Tab preso, Esc, foco que volta) com **família** (só as raiz, `GET /compras/materiais/aux/familias`), **código**
  (sugerido por `GET /compras/materiais/aux/proximo-codigo?familia_id=`; enquanto igual ao sugerido vai com `codigo_auto: true`, e o
  servidor regera se a colisão vier de um cadastro simultâneo; digitado à mão vai como está e trocar a família não o apaga), **nome**,
  **categoria** (obrigatória como no formulário completo, Etapa 26 RN-07: vazia o servidor gravaria `OUTROS`), **unidade**, **NCM** e
  **peso**, gravando em `POST /api/compras/materiais/cadastro` (porta do Compras, regra "cadastro é do Compras") — nenhuma mudança no
  servidor. Salvo, o material entra no **topo da busca** e vira **item** pelo mesmo `adicionarMaterial` do **+** (quantidade 1, IPI do
  pedido, NCM/peso do cadastro, OS do cabeçalho — Etapa 312); o resto do pedido não muda e o pedido não é salvo. A recusa do servidor
  (400, 403 formatado por `formatarErroPermissao`) aparece dentro da janela, que fica aberta. **Botão:** só com `acoes.criar_material`
  de `GET /compras/materiais/aux/minhas-permissoes` (hoje: admin do Compras ou do sistema, `cadastroDeMaterial.pode`); resposta sem a
  chave, atrasada ou com falha → o botão aparece (**falha aberta**, como o `minhas-permissoes` do almoxarifado) e o 403 do servidor é dito
  na janela. A lista de unidades saiu do `MaterialAlmoxarifadoForm` para `rotasCadastroMaterial.js` (`UNIDADES_MATERIAL`), para não haver
  segunda cópia. **Descartado:** embutir o `MaterialAlmoxarifadoForm` com `onSalvo/onCancelar` (≈1290 linhas; `useParams`/`useNavigate`,
  navega para a lista ao salvar e não devolve o registro, sobe a foto depois do POST, e as seções *Fornecedores do material* e *Anexos*
  exigem o material gravado — tornar tudo isso opcional mexeria na tela mais testada do Compras para o pedido usar sete campos); só pôr o
  material na busca sem criar o item (o comprador abriu a janela para pôr o material no pedido — um clique a mais sem ganho); esconder o
  botão enquanto as permissões não respondem (com a consulta falhando, ninguém veria o botão). **Achado (sem mudança):** só quem administra
  o Compras cadastra material — o comprador comum não verá o botão; se o Compras quiser o atalho para todos os compradores, é mudar quem
  cadastra material, não esta tela. **Reversível:** tirar o botão e a janela (um arquivo novo e ~40 linhas do pedido). `a93f1c65`.

- **B123 — 10/12/2026 (Etapa 316): avisos de preço e quantidade que nomeiam o item; quantidade recusa, preço só avisa; sem aviso de "destino".**
  Item 9 do pedido do Compras de 03/12 (*"o pedido avisa os itens sem preço, sem quantidade ou sem destino"*). Escolhido: abaixo da tabela
  de itens do `PedidoCompraForm`, enquanto o pedido é montado, *"Itens sem quantidade: ⟨códigos⟩ — a quantidade deve ser um número maior
  que zero."* e *"Itens sem preço: ⟨códigos⟩."* (o aviso fixo do custo médio continua), com o campo do item marcado (`aria-invalid` e borda
  vermelha na quantidade, borda âmbar no preço). **Quantidade** vazia, zero ou negativa é **recusa local** no salvar, com a mesma frase em
  `role="alert"` e sem chamar o servidor — ele recusa de qualquer jeito (`QTD_ITEM_PEDIDO_INVALIDA`), mas com `itens.N.quantidade`, que
  diz a posição e não o material. **Preço** vazio ou zero é **só aviso**: o salvar segue, porque pedido sem preço fechado é caso real e o
  servidor aceita (decisão antiga, aviso do custo médio). O pedido já recebido (só status) não mostra os avisos. Nenhuma mudança no
  servidor. **"Destino" fica sem aviso (a linha do .txt da estimativa fica como foi mandada):** desde a Etapa 312 o item com OS *—* vai
  para o estoque e é escolha válida — o item novo nasce com a OS do cabeçalho, e *—* num pedido com OS só aparece por troca manual ou em
  pedido antigo (de antes da OS por item); um aviso ali acusaria só escolhas deliberadas e todo pedido antigo aberto para editar. O aviso de
  destino passa a fazer sentido com a divisão do item entre destinos (itens 17 e 18), onde a soma das partes pode não fechar.
  **Descartado:** janela de confirmação no salvar listando os itens sem preço (trava, a cada pedido, quem compra sem preço de propósito);
  recusar o item sem preço (contraria a decisão do custo médio); aviso de "item sem OS num pedido com OS". **Reversível:** os avisos e a
  recusa são ~40 linhas do `PedidoCompraForm`; tirar a recusa local devolve a palavra ao 400 do servidor. `8bbf7a17`.

- **B124 — 10/12/2026 (Etapa 317): cancelar com motivo por uma porta só; aceito com recebimento; cotação e solicitação continuam ligadas; DELETE sem botão.**
  Item 10 do pedido do Compras de 03/12. Escolhido: colunas `cancelado_motivo`, `cancelado_por`, `cancelado_por_nome`, `cancelado_em` em
  `pedidos_compra` (ALTER no callback do CREATE; primeiro boot conferido em pasta vazia) e a rota `POST /api/compras/pedidos/:id/cancelar`
  `{ motivo }` — motivo com pelo menos 5 caracteres sem os espaços das pontas (*"Informe o motivo do cancelamento (pelo menos 5
  caracteres)."*), 409 *"Pedido de compra ⟨número⟩ já está cancelado"* (o `UPDATE` só pega pedido ainda não cancelado: dois cancelamentos
  juntos não sobrescrevem o motivo), trilha `STATUS_MANUAL_ALTERADO` com o motivo (a mesma da troca manual, para a Auditoria mostrar as duas
  juntas) e `fechado_automaticamente_de` limpo como na troca manual. **As outras portas** (`POST`, `PUT`, `PATCH …/status`) recusam
  **mudar** para `cancelado` com *"Para cancelar, use o botão Cancelar e informe o motivo."*; reescrever o `cancelado` gravado passa (o
  formulário de um pedido cancelado manda o status que leu). **Com recebimento o cancelamento é aceito**, como a troca manual de status
  sempre foi: só o cabeçalho muda, e o almoxarifado já trata pedido cancelado com nota (não ressuscita o status, o estorno não reabre).
  **Cotação e solicitação da Reposição continuam ligadas** ao pedido cancelado: o pedido existe, a Reposição já tira o cancelado do "a
  caminho" (D3 da solicitação) e soltar o vínculo apagaria o histórico — a consequência é que a cotação de um pedido cancelado não gera outro
  pedido (comprar de novo = **Novo Pedido**). **DELETE:** continua no servidor, com as regras de antes, sem botão na tela (a lixeira da lista
  deu lugar ao **Cancelar**). Tela: janela `CancelarPedidoModal` (mecânica da `NovaOsModal`), *Motivo: …* embaixo do status na lista (quem e
  quando no `title`), *Cancelado* fora do select do formulário (só no pedido já cancelado, que abre com a faixa). **Descartado:** recusar o
  cancelamento com recebimento (tiraria um gesto que o almoxarifado e os testes do estorno exercitam); soltar a cotação e a solicitação como o
  DELETE fazia; apagar a rota DELETE; aceitar `{ status: 'cancelado', motivo }` no `PATCH` (duas portas para o mesmo gesto); o cancelamento no
  documento impresso (fica para quando pedirem — o documento de um pedido cancelado sai como antes). **Achado:** 13 arquivos de teste punham
  `cancelado` pelo `POST`/`PUT`/`PATCH`; passaram a cancelar pela rota nova (ou a usar `rejeitado` onde o cancelado não era o assunto).
  **Reversível:** tirar a recusa das três portas e voltar a lixeira na lista; as colunas podem ficar sem uso. `65650363`.

- **B125 — 10/12/2026 (Etapa 318): número do pedido sequencial de 6 dígitos só para os pedidos novos; os antigos mantêm o `PC-…`; contador que não volta.**
  Item 11 do pedido do Compras de 03/12 (*"numeração exclusivamente numérica, automática e sequencial… o identificador técnico poderá
  permanecer oculto… sequência inicial considerando os pedidos existentes, sem duplicidades"*). Escolhido: o próprio `numero` do pedido
  novo vira `000001`, `000002`… (um campo só para o resto do sistema — recebimento, avisos, busca, documento, PDF — sem tocar em nenhuma
  tela), tirado de um contador `numeracao_sequencial` (`chave = 'pedido_compra'`, criado pelo serviço na primeira vez) por um `UPDATE …
  RETURNING` atômico: `ultimo = MAIOR(ultimo, maior número só de dígitos gravado, quantos pedidos têm número que não é só de dígitos) + 1`.
  O segundo termo faz a sequência **continuar depois dos pedidos existentes** (com 40 `PC-…`, o primeiro novo é `000041`) e deixa 1 a 40
  livres para numerar os antigos se o Compras quiser. O contador não volta: o número de pedido excluído não é reaproveitado (medido: sem
  ele, 3 arquivos de teste que excluem e geram de novo da cotação recebiam o mesmo número). Falha ao gravar devolve o número só se ninguém
  pegou outro depois. O `UNIQUE` de `numero` continua de cinto, com o retry da Etapa 31. **Descartado:** renumerar os `PC-…` existentes pela
  ordem de criação, como a RN-PC.11 da spec dizia — `recebimentos_material_almoxarifado.pedido_compra_numero` guarda o número como
  **texto** e o papel impresso/enviado ao fornecedor ficaria com outro número que o do sistema; coluna nova `numero_seq` só para exibir
  (exigiria trocar o número em cada tela, aviso, documento e no recebimento); `MAX(numero)+1` sem contador (reaproveitava o número do
  último pedido excluído); começar do `000001` ignorando os antigos. **Spec corrigida:** a RN-PC.11 dizia que os existentes "recebem número
  pela ordem de criação" — não recebem; a regra foi reescrita dizendo isso. **Reversível:** voltar `criarPedido` ao `inserirComNumeroUnico`
  (os números de 6 dígitos ficam válidos); renumerar os antigos depois é um script que também regrava o texto no recebimento.
  **D-318 (para o Compras):** os pedidos antigos `PC-…` devem ganhar número da sequência (`000001` a `000040`, pela ordem de criação), com
  o código antigo guardado e buscável? Hoje não ganham; os números estão reservados para isso.

- **B126 — 10/12/2026 (Etapa 319): histórico do pedido pelos verbos genéricos `CRIACAO`/`EDICAO`/`EXCLUSAO`, diferença em frase gravada na hora, sem histórico retroativo.**
  Item 12 do pedido do Compras de 03/12 (*"cada pedido mostra o que mudou, quem mudou, a data e a hora"*). Escolhido: criar, editar e
  excluir gravam trilha na mesma `auditoria_log_almoxarifado` (entidade `pedido_compra`) com os verbos que o vocabulário da Auditoria já
  rotula (*Criação*, *Edição*, *Exclusão*); a edição fotografa o pedido antes do `UPDATE` e depois da gravação pela **mesma** leitura
  (`historicoDoPedido.fotoDoPedido`) e grava só a diferença, com a chave já legível (*"Item ALM-0907 — quantidade"*) e o valor no formato da
  tela (R$, DD/MM/AAAA, rótulo do status) — a tela de Auditoria e o painel do pedido mostram a mesma frase; item casado pelo material (e
  pela ordem, se o mesmo material aparece duas vezes). Trilha **depois** do ato, por `registrarAuditoriaDoAto` (falha vira aviso no log, a
  resposta segue). Rota `GET /api/compras/pedidos/:id/historico` com o gate das outras rotas de pedido, lendo também a troca de status,
  o cancelamento e as trilhas automáticas do recebimento, em português. **Descartado:** verbos novos `CRIACAO_PEDIDO`/`EDICAO_PEDIDO`/
  `EXCLUSAO_PEDIDO` (partiriam o filtro *Criação* da Auditoria em dois — RN-06 da Etapa 22: o mesmo ato, o mesmo verbo); gravar a foto
  inteira e calcular a diferença na leitura (cada leitura refaria a conta e um formato mudado depois reescreveria o passado); diferença
  calculada na tela (o `PUT` também é chamado por fora); reconstruir o histórico antigo (não há de onde: o pedido guarda só o estado
  atual). **Não registrado:** ordem dos itens, peso, código do fornecedor e o retrato fiscal do fornecedor. **Reversível:** tirar as três
  chamadas de `pedidoCompraService` e o bloco do formulário; as linhas gravadas ficam na Auditoria. `257df5cd`.

- **B127 — 10/12/2026 (Etapa 320): aprovar/rejeitar o pedido de compra só pelo administrador do Compras ou do sistema, pelas portas que já
  existem.** Item 13 do pedido do Compras de 03/12 (*"só quem tiver a autorização aprova o pedido; pedido recusado volta para correção"*).
  Ninguém respondeu **quem aprova** (D-320). Escolhido: a mesma régua de quem cadastra material no Compras (Etapa 193) —
  `admin_modulos` com `'compras'` (`isModuleAdmin`, que também aceita o superadmin) ou administrador do sistema (`isSystemAdmin`), em
  `services/compras/aprovacaoDoPedido.js` (`podeAprovarPedido`). As três portas que gravam status (`POST`, `PUT`, `PATCH /status`) recusam
  com **403** *"Só quem aprova pedidos de compra (administrador do Compras) pode aprovar ou recusar."* **mudar** para `aprovado`/`rejeitado`
  a quem não passa, antes de qualquer escrita (molde: `assertNaoCancelaSemMotivo` da 317). Reescrever o status gravado passa (o formulário
  do pedido aprovado manda `aprovado` de volta; sem isso só quem aprova editaria o pedido aprovado); sair de `aprovado`/`rejeitado` passa
  (o rejeitado volta para `pendente` pelo comprador = "volta para correção"). Cotação → pedido e importação chamam `criarPedido` sem status
  (nascem `pendente`); o recebimento grava `recebido` direto — nada disso passa pela régua. `minhas-permissoes` do Compras ganha
  `aprovar_pedido` (fora de `ACOES_DO_CADASTRO`, que segue sendo a porta do cadastro); a tela esconde *Aprovado*/*Rejeitado* de quem não
  aprova (menos o status gravado) e falha aberta. O histórico (319) rotula *Pedido aprovado*/*Pedido rejeitado*. **Descartado:** rotas
  próprias `POST /:id/aprovar` e `/rejeitar { motivo }` com botões (o desenho sugerido no plano da 319 — maior, e o select já é o gesto da
  tela; fica para quando a empresa disser quem aprova); motivo obrigatório na recusa (vai em *Observações*, que o histórico já registra);
  editar o pedido aprovado devolvê-lo a `pendente` (bloquearia correções simples; ver D-320) **— isto dizia "descartado"; mudou em 12/12/2026 por resposta do Compras (pergunta 7): desde a Etapa 329 o aprovado que muda valor, quantidade ou fornecedor volta a `pendente` (B133)**; marca d'água "não aprovado" na prévia/PDF (o
  documento já mostra a *Situação*, e o template tem invariantes de paginação). **Reversível:** trocar `podeAprovarPedido` (outra régua) ou
  tirar as três chamadas de `assertSoQuemAprova`. `3519425d`.

- **B128 — 10/12/2026 (Etapa 321): o rascunho do pedido de compra novo fica só no navegador, por usuário, e a volta pergunta.** Item 14
  do pedido do Compras de 03/12 (*"o pedido em preenchimento fica guardado enquanto se digita e volta se a tela for fechada sem querer"*).
  Escolhido: `localStorage` (chave `rascunho-pedido-compra:<id do usuário>`, `client/src/components/compras/rascunhoDoPedido.js`), gravado
  1 s depois da última mudança e no `pagehide`, só no **Novo Pedido** puro; ao abrir com rascunho, a faixa pergunta **Continuar rascunho** /
  **Descartar rascunho** e, enquanto ela está na tela, nada é gravado por cima; salvar com sucesso e Descartar apagam; rascunho ilegível,
  de outra versão ou com mais de 7 dias é ignorado e apagado; armazenamento recusado = tela normal sem rascunho. O status **não** é
  guardado (nasce *Pendente*; *Aprovado* guardado esbarraria na régua da Etapa 320). Fornecedor inativo/fora da lista e OS fechada
  (cabeçalho e item) ficam de fora com aviso. **Descartado:** rascunho no servidor (tabela e rota para o que é do navegador no fechamento da
  aba; não seguiria o usuário de máquina só por isso); rascunho na **edição** (o pedido já está gravado; perde-se só a edição em curso — fica
  para pedido); rascunho no pedido aberto pela **Reposição** (o vínculo da solicitação vem na URL e sumiria ao repor num Novo Pedido puro);
  repor sem perguntar; vários rascunhos por usuário; gravar ao desmontar a tela. **Reversível:** tirar `rascunhoDoPedido.js` e o bloco do
  formulário; nada no servidor. `95a0a4d1`.

- **B129 — 10/12/2026 (Etapa 322): copiar o pedido de compra é da tela; o servidor só diz se o material ainda está ativo.** Item 15 do
  pedido do Compras de 03/12 (*"um botão cria um pedido novo a partir de um anterior, com fornecedor, itens e condições"*). Escolhido:
  ícone **Copiar** na linha da lista e **Copiar pedido** no pedido aberto, os dois para `/compras/pedidos/novo?copiar=<id>`; o formulário lê a
  origem pelo `GET /:id`, a põe no formato do rascunho (B128) e reusa a mesma reposição — fornecedor inativo vazio com aviso, OS do pedido
  ou do item que fechou fora com aviso; OS digitada antiga fora com aviso. Não vêm da origem: número, datas (hoje; previsão vazia), status
  (*Pendente*), cancelamento, cotação/solicitação, recebido e código do fornecedor do item. Nada é gravado até **Salvar pedido** (`POST`
  normal). Servidor: `obterPedido` acrescenta `itens[].material_ativo` (0|1, `COALESCE(ativo, 1)`; material apagado = 0) e a cópia deixa
  esses itens de fora, com aviso — **aditivo**; `criarPedido` continua sem recusar material inativo (mudar isso afetaria importação e
  cotação). `App.js` ganhou `key` nas rotas `novo` e `editar/:id`: sem ela o React Router reaproveitava o formulário e o estado do pedido
  aberto vazava na cópia. Cópia × rascunho: no `?copiar=` a faixa do rascunho não aparece e nada é gravado até a origem chegar; depois, a
  cópia **substitui** o rascunho guardado (um por usuário). **Descartado:** rota `POST /:id/copiar` que gravasse direto (pedido sem
  conferência e número gasto se o comprador desistir); copiar as datas; copiar a OS digitada antiga (recusada desde a Etapa 311); oferecer o
  rascunho na cópia; vários rascunhos. **Reversível:** tirar os dois links e o bloco `copiarId` do formulário; o `material_ativo` é só
  leitura. `6cd265bd`.

- **B130 — 10/12/2026 (Etapa 323): o IPI mora no cadastro do material e o pedido só sugere.** Item 16 do pedido do Compras de 03/12
  (*"o material ganha o IPI no cadastro, e o pedido já sugere essa alíquota, que continua podendo ser trocada"*). Escolhido: coluna
  `materiais_almoxarifado.ipi_percentual` (`REAL`, NULL = sem IPI no cadastro; 0 = isento, e vale como sugestão), por `safeAlter` junto das
  outras colunas do material; `MaterialSchema` aceita 0 a 100 com até 2 casas (fora disso 400 *"IPI deve estar entre 0 e 100, com até 2
  casas decimais"*); grava só pela porta do Compras (a do Almoxarifado já recusa: cadastro é do Compras) e entra no `campos_lidos` (409 de
  quem mudou por outro). A busca do pedido (`GET /api/compras/materiais`) devolve o campo; o item novo — pela busca, pela janela **+ Novo
  material** e pela pré-carga da Reposição — nasce com o IPI do cadastro, senão com o do pedido (como antes). A linha mostra *do cadastro*
  enquanto o item estiver com ele. Clicar numa ficha de **IPI dos itens** continua valendo **para todos**, inclusive os que vieram do
  cadastro (é um gesto explícito de "vale para todos"; o pedido já avisava que dá para mudar item a item). Cópia (B129) e rascunho (B128)
  levam o IPI que o item tinha, sem consultar o cadastro. A cotação não tem IPI por item: nada a sugerir lá. **"Ajuste autorizado":**
  nenhuma trava de perfil nesta etapa — qualquer comprador troca o IPI do item, como hoje (D-323). **Descartado:** travar a troca do IPI a
  um perfil (o Compras não tem perfis e ninguém disse quem autoriza); a ficha do pedido poupar os itens do cadastro (o comprador que clica
  "vale para todos" esperaria todos); atualizar o IPI dos pedidos abertos quando o cadastro muda (o pedido é o documento enviado);
  sugerir na importação por planilha e na cotação → pedido (trazem o IPI delas). **Reversível:** a coluna é opcional; tirar o campo das
  duas telas e o `ipiDoCadastro` do formulário do pedido volta ao IPI do pedido. `6f8b377e`.

- **B131 — 10/12/2026 (Etapa 324): um item do pedido dividido entre destinos — só no Compras, sem mexer no recebimento.** Item 17 do pedido
  do Compras de 03/12 (*"rateio de item por destino"*: 100 kg a R$ 20 → OS 1897 40 kg R$ 800, OS 1898 30 kg R$ 600, estoque geral 30 kg R$
  600). Escolhido: tabela filha `itens_pedido_compra_destinos` (`tipo` `os`/`setor`/`estoque`, `os_id` + foto do número, `setor` pelo
  nome, `quantidade`, `ordem`), criada junto de `itens_pedido_compra` no `initSchema` (nada a migrar: item sem linha = como antes). O custo
  de cada parte é **calculado** na leitura (quantidade × preço do item), não gravado. Regras no serviço, antes de qualquer escrita: soma =
  quantidade do item, parte > 0, OS aberta (ou a do cabeçalho, ou a já gravada num destino do pedido — a régua da OS do item, Etapa 312),
  estoque geral uma vez, destino sem repetir, item dividido sem a OS do item. **"Departamento"** = a lista de
  `setores_requisicao_almoxarifado` (Engenharia, Produção…, a mesma do campo Departamento da requisição), lida pelo Compras numa rota nova
  `GET /api/compras/aux/setores`; o nome é gravado (como `requisicoes.departamento`). **O plano da 323 e a spec diziam "os setores já
  cadastrados" apontando `setores_almoxarifado` — estava errado:** aquela tabela são as áreas físicas do almoxarifado (Bancada, Corredor A,
  Área Externa), não departamentos. O `PUT` substitui linhas e destinos; `PUT` e excluir apagam os destinos antes das linhas (a DDL tem `ON
  DELETE CASCADE`, e o serviço apaga mesmo assim, para a conexão sem o `PRAGMA`). O documento do fornecedor e a prévia não mudam (uma linha
  por item); o histórico (B126) cita *Item X — destinos*; cópia (B129) e rascunho (B128) levam a divisão (OS que fechou tira a divisão do
  item, com aviso — tirar só a parte deixaria a soma errada). Na tela a OS do item some no item dividido (a coluna diz *dividido (n)*), e
  trocar a OS do cabeçalho não o mexe. **Descartado:** imprimir os destinos no documento (pedido explícito: o fornecedor vê um item só);
  gravar o custo; `setores_almoxarifado` como departamento; deixar OS do item e destinos juntos; mexer no recebimento nesta etapa (item 18).
  **Reversível:** a tabela é nova e ninguém do almoxarifado a lê; tirar o `EditorDeDivisao` e a chave `destinos` do payload volta ao item
  de uma OS. `49a83eef`.
- **B132 — 10/12/2026 (Etapa 309, 2ª parte): a busca de fornecedor pelo CNPJ ignora a pontuação.** Achado da revisão do plano da 309
  (ponto médio 1): a lista do Compras (`GET /api/compras/fornecedores?search`) e a do recebimento
  (`GET /api/almoxarifado/recebimentos-aux/fornecedores?search`) comparavam o CNPJ cru com `LIKE` — os 14 números não achavam o gravado
  com máscara, e a máscara do grupo (B113) faz mais cadastros serem gravados assim. Escolhido: a coluna entra também sem `.`, `/`, `-` e
  espaço (`semPontuacaoSql` em `services/buscaSemCaixa.js`), ao lado da coluna crua (o termo mascarado continua achando); no recebimento
  o CPF ganhou o mesmo (o Compras já achava o CPF só por números desde a Etapa 192; o recebimento não). **Descartado:** gravar uma coluna
  só com os números (migração e mais um lugar para divergir); tirar a pontuação também do termo (o termo com letra e ponto, como
  *"S.A."*, deixaria de casar com a razão social). O manual (14c.1) já dizia que a busca achava "CNPJ ou CPF com ou sem pontos" — estava errado para o CNPJ até
  aqui; corrigido junto. **Reversível:** uma expressão na lista de colunas de cada busca. `b0b35a3a`.
- **B133 — 12/12/2026 (Etapa 329): o pedido aprovado que muda valor, quantidade ou fornecedor volta para *Pendente* — para todos.**
  Resposta do Compras de 12/12 (pergunta 7), que **muda** a decisão da B127 (lá a volta estava descartada). Escolhido: o servidor compara,
  antes de gravar, o pedido gravado com o que chegou — fornecedor, itens (incluído, retirado, trocado), quantidade por material (a ordem
  das linhas não conta) e o valor total **recalculado** dos dois lados, em centavos (o total gravado não é usado: pedido antigo com total
  desatualizado voltaria só por editar a observação). Mudou → grava *Pendente* no mesmo comando da edição e a linha *Pedido voltou para
  aprovação* com o motivo; a tela avisa antes (faixa + aviso do que mudou) e no salvar. Decisões além da resposta: (1) **quem aprova também
  volta** — a tela manda o status gravado de volta em todo salvar e o servidor não distingue "quero manter aprovado" de eco; ele aprova de
  novo num gesto; (2) o pedido gravado **Enviado** (ou *Recebido* marcado à mão, sem recebimento) também volta: sem isso, passar o aprovado
  para *Enviado* e depois editar escapava da regra (achado da revisão do plano); (3) status escolhido *Pendente*, *Em análise* ou
  *Rejeitado* é respeitado, sem a linha da volta; (4) pedido com recebimento continua recusado antes (nada muda no recebimento).
  **Descartado:** a volta só para o comprador (o aprovador editaria o valor sem rastro de nova aprovação); comparar o `valor_total`
  gravado; um `UPDATE` de status separado depois das linhas (sem transação, uma falha no meio deixaria aprovado com valores novos);
  pergunta de confirmação na tela (o aviso já está na tela antes do clique). **Não feito, achados da revisão:** o recebimento não exige
  pedido aprovado e o comprador passa *Pendente* → *Enviado* sem aprovação — ambos de antes desta etapa e fora do pedido de 12/12.
  **Reversível:** tirar a chamada de `reaprovacaoDoPedido.motivoDaVolta` em `atualizarPedido` (e as duas faixas da tela). `1632217b`.
- **B134 — 12/12/2026 (Etapa 330): unidade de compra (kg, pç, m) e peso total do item do pedido — colunas novas; o item antigo fica como
  estava.** Resposta do Compras de 12/12 (pergunta 1). Escolhido: duas colunas **novas** no item, `unidade_compra` (`kg`, `pc`, `m`; o
  rótulo é *pç*) e `peso_total` (kg do item inteiro). Quantidade e preço passam a ser na unidade de compra; o total continua quantidade ×
  preço. Item em **kg**: o peso é a quantidade (a tela preenche e trava; o servidor grava a quantidade, qualquer peso que venha). Item em
  **pç** ou **m** sem peso: a tela avisa e recusa, e o servidor recusa com *"Itens sem peso: ⟨códigos⟩ — informe o peso total (kg) de cada
  item."*, antes de gravar. **Como o pedido antigo se comporta:** a linha **sem** unidade de compra é do jeito antigo (unidade do material,
  peso opcional) — no `PUT` ela continua aceita sem peso; a linha **com** unidade de compra (incluída agora, ou a antiga em que o comprador
  escolheu kg, pç ou m) exige o peso. A tela mostra a linha antiga com a unidade de antes, *"KG (antiga)"*. Quem garante que todo item
  **novo** nasce com unidade de compra é a **tela** (o **+** da busca, a janela de material novo, a Reposição, a cópia e o rascunho dão a
  unidade do material: KG → kg, M/MT/METRO → m, o resto → pç). Decisões além da resposta: (1) trocar a unidade de compra no pedido
  *Aprovado* conta como mudança de **quantidade** e o devolve para aprovação (B133); mudar só o peso não devolve; (2) o documento do
  fornecedor mostra **Peso (kg)** = peso total quando o pedido tem alguma linha com unidade de compra, e continua **Peso Un (kg)** no
  pedido todo antigo (reimprimir um pedido já emitido não muda o que ele dizia); a coluna **Un** mostra kg/pç/m; (3) a cópia de um pedido
  antigo dá a unidade do material às linhas sem unidade de compra (a cópia é pedido novo) e o peso fica a informar; (4) o peso unitário
  (`peso_unitario`, do cadastro) continua nos *detalhes* do item, sem mudança. **Descartado:** reaproveitar `unidade` (é a do estoque, a
  que o recebimento do almoxarifado lê — trocá-la mudaria a conferência); reaproveitar `peso_unitario` (a resposta fala do peso do item);
  exigir a unidade de compra no servidor em todo `POST`/`PUT` (a cotação, a importação de planilha e os chamadores diretos criam pedido sem
  ela — quebrariam, e 60 arquivos de teste também); casar a linha antiga por material no `PUT` (o servidor não recebe o id da linha, e a
  tela já distingue a antiga); calcular o peso em pç a partir do peso unitário do cadastro (sugestão que pode errar o peso real; o
  comprador digita). **Reversível:** tirar a chamada de `aplicarUnidadeDeCompra` em `resolverItens` (e a coluna/aviso da tela); as colunas
  ficam vazias. `3990d6a4`.
- **B135 — 12/12/2026 (Etapa 331): Compras → Departamentos — quem renomeia e quem desativa; o usado não renomeia.** Resposta do André de
  12/12 (pergunta 5): a lista começa com os módulos e ganha tela para setores extras. Escolhido: a lista continua a de
  `setores_requisicao_almoxarifado`, com uma coluna `extra` (1 = cadastrado pelo Compras). **Ligado a módulo** (9): não renomeia nem
  desativa — é o departamento padrão da requisição feita no módulo. **Do sistema sem módulo** (Caldeiraria, Usinagem, Elétrica, Montagem,
  Qualidade): desativa e reativa, não renomeia — a rotina de início do servidor e as permissões padrão os acham pelo nome. **Do Compras:**
  renomeia se **ainda não foi usado** (nenhuma requisição com ele em departamento/setor, nenhum destino de item de pedido), desativa e
  reativa. Nome repetido comparado **sem maiúscula/minúscula e sem acento**, contra ativos e desativados. O departamento novo nasce com
  tipo de uso **"ambos"** (a requisição com ele não filtra material por administrativo/industrial). A rotina de início não toca no do
  Compras (mesmo que uma versão futura do sistema traga um departamento de mesmo nome). Desativado → requisição nova/cópia e pedido novo
  recusam com mensagem que nomeia o departamento (antes: "materiais não permitidos" / "não cadastrado"). **Descartado:** propagar o nome
  novo às requisições e pedidos antigos (reescreve o histórico; irreversível); renomear deixando os antigos com o nome velho (o destino e a
  requisição antigos passariam a apontar para um nome fora da lista, e o filtro de material da requisição o trata como desconhecido);
  travar por inteiro os cinco de fábrica; comparação exata de nome ("Pintura" e "pintura" lado a lado); tipo de uso pelo nome (cairia em
  "administrativo" e bloquearia material industrial, sem tela para trocar); quem grava ser o comprador comum (a régua é a do cadastro de
  material: administrador do Compras ou do sistema). **Furo pequeno conhecido:** renomear no instante exato em que uma requisição com o nome
  antigo está sendo gravada pode deixar essa requisição com o nome velho (a conferência de uso vai no próprio comando, mas a requisição
  confere o nome antes e grava depois). **Reversível:** liberar o renomear do usado é tirar a conferência de uso de `renomear`
  (`services/compras/departamentosService.js`); tirar a tela é tirar as quatro rotas e o item de menu — a coluna `extra` fica.
  `f63694f1`.
- **B136 — 12/12/2026 (Etapa 332): a chegada do item dividido — o que foi escolhido onde a resposta de 12/12 não dizia.** Respostas usadas:
  OS primeiro (André), o departamento fica reservado só para ele (pergunta 4), separação lógica (pergunta 2 sem resposta). Escolhido:
  (1) **reserva do departamento** = reserva MANUAL com o nome do departamento (`reservas_material_almoxarifado.setor_destino`), a marca da
  nota e sem prazo — o molde da reserva da OS; (2) **a requisição do departamento que já esperava leva primeiro** (como a fila da OS),
  e só o resto vira reserva — sem isto ela ficava pior do que antes (a fila geral lhe daria o material) até a etapa do consumo (achado da
  revisão do plano); (3) **departamento desativado ou que não existe mais → a parte vai para o livre** (descartado: reservar mesmo assim —
  prende saldo que nenhuma requisição nova pode usar, porque a requisição com o desativado é recusada); (4) **OS do destino encerrada →
  livre**, como a do cabeçalho; (5) **excedente** acima da soma dos destinos → **estoque geral** (descartado: a OS do cabeçalho — o item
  foi dividido de propósito, e a conta do "já reservado para a OS" ficava errada com a fila geral levando parte da mesma nota); (6) cada
  nota preenche **o que ainda falta** a cada destino do **mesmo item** (a parte menos o que as notas vivas já lhe deram — a parte de cada
  item por destino fica gravada na chegada, `recebimento_itens_destinos_almoxarifado`; sem as que passaram por inspeção e sem as estornadas
  de vez) — mudado na revisão final: a primeira versão contava pela posição, e o estorno da 1ª nota abria um buraco que a reentrega pulava
  (a OS nunca recebia a parte dela); descartado: a posição na ordem de entrada; (7) **material de cliente** não reserva para departamento (vai
  livre); (8) **transferir** a reserva do departamento é recusado (o ajuste entre destinos é a próxima etapa; descartado: apagar o
  departamento na transferência — mudaria o dono sem a regra do ajuste); (9) a reserva do departamento pode ficar sobre **lote bloqueado**
  (a posse, como a da OS); (10) a OS de um **destino** que encerra devolve o que soltou à **fila geral** (antes da correção iria para a OS do
  cabeçalho); (11) **o estorno solta só a reserva dos destinos do item estornado**, até a parte dele (revisão final: com dois itens do
  mesmo material na nota, o estorno de um soltava a reserva de departamento do outro); o item sem divisão não solta reserva de departamento
  nem a da OS de destino de outro item da nota (se a OS do pedido for também destino de outro item, a reserva dela fica — caso não medido).
  **Fica para depois (pendências registradas):** inspeção e não conformidade de item dividido liberam como hoje (OS do
  cabeçalho ou fila geral), sem seguir a divisão (**feito na Etapa 334, B138**); a reserva da OS de um destino sobre lote bloqueado não passa sozinha à requisição dessa
  OS quando o lote é liberado (a 230 faz isso só com a OS do cabeçalho) (**feito na Etapa 335, B139**, também a do departamento); a saída avulsa pode consumir a reserva do departamento indicando-a
  (como já pode a da OS); o alerta "Reserva parada" vai aparecer para ela depois de 30 dias (como para a da OS). **Reversível:** tirar o
  desvio `divisao.has(materialId)` em `reservarChegadaParaQuemEspera` volta ao comportamento anterior; as reservas criadas se liberam pela
  tela; a tabela nova só é lida pela chegada e pelo estorno. `44ae2851`, revisão final `a52a84c8`.
- **B137 — 12/12/2026 (Etapa 333): a requisição do departamento usa a reserva do departamento, e o ajuste da separação — o que foi
  escolhido.** (a) **Aprovação:** a requisição cujo **Departamento** casa com o da reserva (sem diferença de maiúscula, acento e espaços —
  a mesma régua da chegada) converte a reserva do departamento, no molde da OS: as mais antigas primeiro, **OS antes do departamento** (a
  requisição com os dois), o que não foi usado volta como reserva do departamento (mesmo nome, mesma nota, sem prazo); nas três portas de
  aprovação, dentro da mesma trava. Descartado: converter só por departamento **ativo** (o nome gravado na requisição vale — desativar o
  departamento depois não deve prender o material da requisição que já existe). (b) **Ajuste da separação** (tela Reservas → **Ajustar**):
  (1) **perfil novo** *ajustar a separação* = **Administrador e Almoxarife** — descartado reaproveitar *reservar para outra OS*
  (Administrador e Gestor): deixava de fora o almoxarife, que é quem separa; descartado *reservar* (Requisitante e Engenharia também
  reservam); (2) só a reserva **que a chegada criou** para uma OS ou um departamento se ajusta (MANUAL com a marca da nota); a manual
  comum e a de requisição são recusadas com o caminho (Transferir ou Liberar); (3) os destinos possíveis são **os da divisão do mesmo item
  do pedido** e o estoque — descartado deixar qualquer OS/departamento (aí o ajuste viraria uma transferência sem a regra do pedido, e o
  estorno da nota não acharia a reserva); (4) **a fila do destino leva primeiro** (achado da revisão do plano: a requisição do destino já
  aprovada não tem outro caminho para receber — a conversão só acontece na aprovação); (5) **para o estoque só libera** (não distribui à
  fila, não mexe na parte gravada — como Liberar; descartado: distribuir, que faria o ajuste escolher quem leva sem que o almoxarife veja);
  (6) **a parte gravada do item acompanha** o ajuste (−q na origem, +q no destino, item a item, até a parte de cada item), para o estorno da
  nota soltar também a reserva nova e a próxima nota **repor** o destino que cedeu — descartado: não mexer na parte (o estorno não acharia a
  reserva nova; a próxima nota mandaria de novo para quem já recebeu); por isso a recusa *"Só ⟨x⟩ desta reserva veio de itens que têm ⟨…⟩"*
  quando a nota tem o mesmo material em duas linhas do pedido; (7) **livre negativo recusa antes de soltar** (achado da revisão do plano: a
  reserva nova seria recusada e a recriação da origem também — a origem sumia); (8) **Transferir** a reserva da OS que veio da divisão passa
  a ser recusado (use Ajustar): trocar a OS por fora deixava o estorno sem achá-la — descartado: atualizar a parte gravada na
  transferência (Transferir não sabe de item nem de divisão); a reserva da OS de compra **sem** divisão continua se transferindo;
  (9) auditoria `AJUSTE_DESTINO` com de/para, quantidade, reserva criada, requisições atendidas e o motivo. **Pendências tratadas:** o alerta
  *Reserva parada* da reserva do departamento ganhou a linha *Departamento* (barato, feito); a **saída avulsa** que cita a reserva do
  departamento continua consumindo-a, como a da OS (a tela Movimentações não oferece citar reserva — é só integração; mexer só no
  departamento faria as duas regras divergirem). **Fica para depois:** o **estorno da nota depois da conversão** (a reserva da requisição não
  leva a marca da nota — é assim com a da OS desde a 171; o estorno pode ser recusado por falta de disponível); **cancelar** a requisição
  devolve ao livre, não ao departamento (como a da OS); liberar o **lote bloqueado** não converte a reserva do departamento nem a da OS de um
  destino (só a da OS do cabeçalho, 230); a soma das partes iguais do mesmo destino na divisão (`partesDaDivisao`) é defensiva e **não tem
  teste que a derrube** (a conta da nota seguinte dá o mesmo com ou sem ela). **Reversível:** tirar `reservasDoSetorParaRequisicao` de
  `reservasPropriasParaRequisicao` volta a aprovação ao comportamento da 332; tirar a rota `ajustar-destino` e o botão some o ajuste (as
  reservas criadas se liberam pela tela). `c4c10b35`; revisão final `6c27420b` (o ajuste que falha depois de a fila do destino levar algo desfaz também a fila; o item da nota já estornado não recebe o −q/+q da parte).
- **B138 — 12/12/2026 (Etapa 334): a inspeção e a não conformidade do item dividido seguem a divisão — o que foi escolhido.** (1) O que a
  inspeção **aprova** e o que a NC **aceita** de um item cuja linha do pedido é dividida vai pela mesma divisão da chegada (OS → departamento
  → livre, cada destino com o que lhe falta), com a parte de **cada liberação** gravada no item; descartado: repartir o item inteiro na
  chegada e prender as partes até a inspeção (o reprovado prenderia a OS e o departamento de um material que pode nunca entrar). (2) **O que
  está em inspeção e o reprovado não aceito não contam** como entregue ao destino: a nota seguinte sem inspeção atende antes, e a liberação
  depois continua de onde a divisão está — descartado: contar o retido como entregue (a OS ficaria esperando um material que pode ser
  devolvido ao fornecedor). (3) **Sem o desconto de retomada** da chegada: a decisão da inspeção/NC é tomada uma vez; o desconto (as reservas
  que a nota já fez para o destino) zerava a segunda linha da mesma OS na mesma nota (medido no teste RN-334.07). **Limite registrado:**
  retomar a distribuição da **chegada** (só pelo serviço, por dentro — não há botão) depois que a inspeção de outro item da mesma nota
  reservou para o mesmo destino desconta também essas reservas e pode reservar de menos. (4) Teto, lote impedido e filas: os de hoje (o
  lote do item impedido → as filas não recebem; as reservas de OS/departamento ficam com a posse, como na chegada). (5) A redistribuição da
  **OS encerrada** continua sem seguir a divisão (vai à fila geral, RN-332 achado 4). Duas guardas defensivas sem teste que as derrube pela
  rota (as portas reais não as alcançam): o item de outro material (provada pelo serviço) e a OS encerrada com item (nenhuma porta passa o
  item). **Reversível:** tirar o desvio `partesDaLiberacao` em `reservarLiberacaoParaQuemEspera` volta ao comportamento da 333; as partes
  gravadas só são lidas pela chegada, pelo estorno e pelo ajuste. `50024666`.
- **B139 — 12/12/2026 (Etapa 335): liberar o lote passa a reserva da OS de um destino e a do departamento à requisição deles — o que foi
  escolhido.** (1) **Quais reservas:** as de OS (de qualquer destino, não só a do pedido) e as de departamento que estão **com a marca de uma
  nota do lote** liberado — como a Etapa 230 já fazia com a OS do pedido; descartado: converter qualquer reserva de OS/departamento do
  material (a reserva de outra nota pode estar sobre outro lote ainda bloqueado). (2) **Ordem e teto:** todas as OS antes de todos os
  departamentos (a ordem da divisão), nota a nota, cada destino pela ordem da primeira reserva; o livre do lote é um teto só para todos.
  Descartado: a ordem de prioridade das requisições misturando destinos (a requisição do departamento mais antiga passaria à frente da OS,
  contra a regra da divisão). (3) **Departamento desativado depois** continua passando a reserva à requisição dele (o nome gravado manda,
  como a aprovação da Etapa 333); descartado: soltar para a fila geral (a chegada faz isso, mas ali a reserva ainda não existia — aqui ela
  é do departamento e a requisição dele já espera). (4) **Abono do lote impedido para o departamento:** na liberação do lote, a fila do
  departamento conta as reservas do departamento como se estivessem no lote ainda bloqueado (até o bloqueado), como a da OS desde a Etapa
  230 — sem isso, com outro lote do material ainda bloqueado e outra reserva do mesmo departamento, a requisição não recebia nem o que o lote
  liberado trouxe. **Só na liberação do lote:** a chegada e o *Ajustar* continuam sem o abono do departamento (limite; o mesmo caso com a
  chegada de uma nota quando outro lote já está bloqueado; **feito na Etapa 337, B141**). (5) A reserva que a requisição recebe **leva a marca da nota** (o estorno da
  nota a acha) — o plano da 334 dizia que ela perdia a marca: estava errado para a liberação do lote (quem perde a marca é a conversão na
  **aprovação**, B137). (6) A parte gravada do item não muda (o destino é o mesmo). **Reversível:** trocar
  `converterReservasDosDestinosNoLoteLiberado` pelo laço antigo da 230 volta ao comportamento da 334; tirar `abonoDoSetor` tira o abono.
  `5383fc3e`.
- **B140 — 12/12/2026 (Etapa 336): a reserva que a aprovação cria ao usar a reserva da OS ou do departamento é repartida por nota — o que
  foi escolhido.** (1) **Repartir, não reescrever o estorno:** a reserva da requisição nasce **uma por nota** de onde vieram as peças
  convertidas (com a marca da nota), e o que veio do estoque livre numa reserva sem marca, por último. O estorno da nota já sabia soltar a
  reserva de requisição com a marca (só o necessário, só de quem não separou, recriada se o estorno for recusado — Etapa 74), então não mudou.
  Descartado: uma reserva só com a marca da nota mais antiga (o estorno da outra nota continuaria recusado, e o da marcada soltaria até a parte
  que veio do livre) e ensinar o estorno a achar a reserva da requisição pelo livro da conversão (mais leitura no motor, e as outras contas que
  já leem a marca — a cota da liberação do lote, a contagem por destino da inspeção — continuariam sem ver a conversão). (2) **A resposta das
  três portas de aprovação não muda de forma:** continua uma entrada por item (`reserva_id` = a primeira parte, `quantidade` = a soma); quando
  há mais de uma parte, entra o campo novo `partes` (a lista das reservas com a nota de cada uma). Nenhuma tela lia essa resposta; descartado:
  uma entrada por parte (quebraria quem conta uma entrada por item). (3) **A aprovação que perde** solta todas as partes; volta a ser reserva da
  OS/departamento só o que veio da nota cuja parte foi solta (a parte que não soltou segura o dela — senão hold em dobro). (4) **A parte que
  falha ao ser criada** desfaz as partes já criadas do item e devolve tudo à OS/departamento (o item fica sem reserva, como hoje quando a
  reserva única falha). (5) **Efeito colateral aceito:** a requisição que usou a reserva de duas notas aparece com **duas linhas** na tela
  Reservas (uma por nota) — o que a chegada de duas notas já mostrava. (6) A requisição que **já separou** continua não perdendo a reserva no
  estorno (regra da Etapa 74): o estorno dessa nota é recusado com a mensagem de hoje. (7) **As reservas feitas antes desta etapa não foram
  migradas:** continuam sem a marca, e o estorno daquelas notas segue recusado até alguém liberar a reserva à mão; descartado: remarcar pelo
  livro da conversão (a reserva única de antes pode misturar duas notas e o livre, e repartir uma reserva viva exigiria soltar e recriar fora
  de qualquer gesto do usuário). **Reversível:** trocar `partesPorNota(…)` por uma parte
  só sem marca em `reservarItensAprovacao` volta ao comportamento da 335 (as reservas já criadas com a marca continuam válidas). `bb627d0d`.
- **B141 — 12/12/2026 (Etapa 337): a chegada da nota e o *Ajustar* contam a reserva do departamento sobre outro lote bloqueado — o que foi
  escolhido.** O defeito tinha sido **deduzido** pela leitura no plano da 336; a etapa **mediu antes** e ele se reproduziu: com a reserva da
  *Pintura* de uma nota sobre o lote *L1* bloqueado, a nota seguinte de 4 no lote *L2* bom virava mais reserva da Pintura (8) e a requisição
  da Pintura que esperava ficava com 0; o *Ajustar* da reserva da OS para a Pintura fazia o mesmo. (1) **O mesmo abono da liberação do lote
  (B139 (4)):** as reservas do departamento (de todas as notas, pelo nome sem caixa/acento) contam como se estivessem no lote ainda
  bloqueado, até o bloqueado — agora também na chegada e no *Ajustar*. (2) **O teto da fila continua o da nota** (o que ela trouxe fora de
  lote bloqueado): o abono não deixa a requisição levar peça de outra entrada (provado: com 10 de uma Entrada avulsa no estoque e a nota
  trazendo 2 bons e 2 bloqueados, a requisição leva 2). (3) **Só o próprio departamento abona** (como a OS e a aprovação): a reserva da
  *Solda* sobre o lote bloqueado continua tirando da fila da Pintura — limite geral do abono, mantido; descartado: abonar a reserva de
  qualquer dono (a fila de um departamento passaria a contar a posse de outro como se fosse dela). *(Desde a Etapa 364 este item (3) está
  **resolvido** pela **B149**: a posse de outro dono abona quando a nota dela está num lote bloqueado.)* (4) O abono pode **superestimar** quando a
  reserva do departamento está sobre o lote bom e o bloqueado é de outro: o pior caso é a fila levar o que a nota trouxe, que ela levaria sem
  o abono (o teto do item 2); a conta é a mesma aceita para a OS desde a Etapa 230. **Reversível:** tirar `abonoDoSetor` dos dois pontos
  (`distribuirParaSetor` e o ramo do departamento de `distribuirAjusteParaDestinoSobTrava`) volta ao comportamento da 336. `5533cb6c`.
- **B142 — 12/12/2026 (Etapa 338): o recebimento avisa quando o item foi comprado numa unidade diferente da do estoque — o que foi
  escolhido.** A D-330 (converter ou não) continua sem resposta; o aviso é o caminho reversível. (1) **A régua de "unidade diferente" é por
  classe**, a mesma da sugestão da tela do pedido: a unidade do estoque vira **kg** (KG), **m** (M, MT, MTS, METRO, METROS) ou **pç**
  (qualquer outra: UN, PC, PAR, CX, L, G, M²…); avisa quando a unidade de compra não é essa classe. Assim o item que o comprador deixou na
  unidade sugerida nunca avisa (UN em pç, PC em pç, KG em kg, M em m) e avisa a chapa PC comprada em kg, a barra KG comprada em pç ou m, o
  cabo M comprado em kg, o material G comprado em kg e o M² comprado em m. **Descartado:** comparar o texto (`pc` × `UN` avisaria quase todo
  item novo — aviso em tudo ensina a ignorar) e uma tabela de equivalências (PAR = pç? CX = pç? — é a pergunta da conversão). **Limite:** um
  material em L, CX, PAR etc. comprado em pç **não** avisa; se "pç" ali não for "uma unidade do estoque", o aviso não pega (D-338).
  (2) **A unidade do estoque é a do material agora**, não a gravada na linha no dia do pedido (a unidade ao lado do campo continua a da
  linha, como antes). (3) **Quem decide é o servidor** (a rota de itens do pedido no recebimento devolve `unidade_difere`); a tela só mostra.
  (4) **Não bloqueia e não converte:** a quantidade sugerida, o botão e o que entra no estoque não mudam. (5) Linha **sem** unidade de
  compra (pedido antigo, cotação, planilha) não avisa. (6) **O preço continua fora** da rota (régua da Etapa 42; testado também com usuário
  sem perfil). **Reversível:** tirar o bloco do aviso da tela (e, se quiser, os quatro campos da rota) volta ao comportamento da 337.
  `b7db8a77`, `3a4e0e3b`. **Não verificado:** o build de produção do client (`CI=true npx react-scripts build`) foi interrompido por falta de
  memória na máquina, antes de terminar e sem erro; o Jest completo passou (302/302). Rodar o build antes do deploy. **Atualizado depois do fechamento (`344334b5`):** rodado de novo,
  sozinho na máquina, o build terminou sem erro.
- **B143 — 12/12/2026 (Etapa 339): o pedido gerado da cotação e o importado de planilha nascem com a unidade de compra — o que foi
  escolhido.** A segunda pergunta da D-330 ("cotação e planilha devem exigir unidade de compra e peso?") não teve resposta; seguiu-se o
  caminho reversível sugerido no plano da 338. (1) **Unidade sugerida**, a mesma da tela do pedido e da régua do aviso da 338: KG → kg (peso
  = quantidade); M, MT, MTS, METRO, METROS → m; qualquer outra (UN, PC, CX, PAR…) → pç. (2) **pç e m nascem sem peso e sem recusa** só
  nesses dois caminhos — a isenção é passada pelo próprio sistema ao criar o pedido, **nunca** por um campo que alguém possa mandar; o
  salvar da tela (novo e edição) continua recusando com *"Itens sem peso: ⟨códigos⟩ — informe o peso total (kg) de cada item."*.
  **Consequência:** o pedido gerado/importado com item em pç ou m **não salva pela tela de edição até alguém informar o peso** (antes
  salvava, porque nascia no jeito antigo). Aprovar pela lista não exige o peso. (3) **Reaprovação não dispara**: o pedido nasce *Pendente*;
  aprovado, informar o peso sem trocar a unidade não o devolve para aprovação (testado). (4) O **aviso do recebimento** não aparece nesses
  pedidos ao nascer (a unidade sugerida é sempre da família da unidade do estoque); aparece se o comprador trocar a unidade. (5) O
  **documento** do pedido gerado passa a sair com *Peso (kg)* e *—* no peso vazio (antes *Peso Un (kg)* com o peso unitário do material).
  **Descartado:** (a) dar à **cotação** colunas de unidade de compra e peso — maior (tela da cotação, comparativo e banco mudam), e fica
  aberto na D-339; (b) **exigir o peso** também nesses caminhos — derrubaria o *Gerar pedido* de toda cotação e mandaria as linhas da planilha
  para *Linhas ignoradas*; (c) **deixar como estava** — o pedido escapava da regra do peso para sempre; (d) um **campo no envio** do pedido
  ("sugerir") — qualquer chamador pularia a regra do peso. **Reversível:** tirar o `{ sugerirUnidadeDeCompra: true }` das duas chamadas
  (`gerarPedidoDaCotacao` e `importarPedidos`) volta ao comportamento da 338. `f00378a6`.
- **B144 — 14/12/2026 (Etapa 349): D-330 e D-338 respondidas pelo André (14/12/2026), caminho reversível — o que foi escolhido.** Pedido
  dele: *"vamos responder por nós mesmos. Faça de um jeito que a gente consiga entregar e que, se precisar mudar, fique fácil."*
  (1) **D-338 — quem conta como peça é uma lista:** UN, UND, UNID, UNIDADE, UNIDADES, PC, PÇ, PCS, PÇS, PECA, PEÇA, PECAS, PEÇAS (sem caixa,
  aparadas). Unidade de estoque fora dela (PAR, CX, L, G, M², JG, BR, ROLO, SACO…) comprada em **pç** passa a **avisar** no recebimento. A
  unidade **sugerida** no pedido (tela, cotação e planilha) não muda: PAR e CX continuam sugeridos em pç. Medido antes no banco local: UN
  17, PC 9, PAR 1, KG 1. **Descartado:** tirar PAR/CX da família pç (mudaria a sugestão da cotação e da planilha, B143, sem ninguém pedir).
  (2) **D-330 — converte pelo peso, numa função só** (`conversaoPeloPeso`, `server/services/compras/unidadeDeCompra.js`): quilos por unidade
  de compra (1 em kg; peso total ÷ quantidade em pç/m) ÷ quilos por unidade do estoque (1 em KG; o **Peso Unitário (kg)** do cadastro do
  material). Faltou um dos dois → **não converte**, fica só o aviso da 338. Ex.: PC comprado em 350 kg com 7 kg/PC → 50; KG comprado em 12 pç
  com 480,5 kg → 480,5; PAR comprado em 10 pç com 5 kg e 1 kg/PAR → 5. **Descartado:** um fator gravado no cadastro (outro campo para o
  Compras preencher — o material tem *fator de conversão* sem uso) e o peso unitário copiado na linha do pedido (o André disse "o peso do
  cadastro").
  (3) **A conversão vale para o saldo, não só para o campo.** Medido na Fase 0: o saldo do pedido no recebimento misturava a quantidade
  comprada (kg) com a recebida (peças); só sugerir no campo faria o **salvar recusar** a barra em KG (480,5 contra um saldo de 12 — o teste
  vermelho mostrou o 400 de excedente) e o pedido da chapa em kg **nunca fechar**. Por isso, na linha com conversão, o recebimento enxerga o
  saldo na unidade do estoque (é dele que saem a sugestão, a esperada, a barreira de excedente e o rateio) e a entrada física **baixa no
  pedido a quantidade ÷ fator** (50 PC → 350 kg); o estorno desconta do mesmo jeito. O pedido continua contando na unidade em que foi
  comprado, e o fechamento automático, as listas de pendentes e a tela do Compras não mudaram. **Descartado:** (a) só preencher o campo; (b)
  gravar a linha do pedido na unidade do estoque (mudaria o fechamento, as listas e a tela do Compras).
  (4) **Peça arredonda para cima** ao inteiro: 350 kg a 7,3 kg/PC = 47,95 → 48 (recebidos os 48, o pedido baixa 350,4 kg e fecha). Outras
  unidades: 6 casas. **Descartado:** o mais próximo (sobra de menos de meia peça deixaria o pedido aberto com nada a receber).
  (5) **O preço** herdado do pedido vira por unidade do estoque (R$ 10/kg com 7 kg/PC → R$ 70/PC; o total é o mesmo). A rota de itens do
  recebimento continua sem preço.
  (6) **Nada é gravado sem a pessoa ver:** a sugestão só preenche o campo, editável, e o aviso diz a conta (*"a quantidade sugerida foi
  convertida pelo peso (7 kg por PC no cadastro do material)"*). **Reversível:** `conversaoPeloPeso` devolvendo sempre `null` volta ao
  comportamento da 338 (só o aviso); `ehUnidadeDePeca` devolvendo `true` para toda a família pç volta a régua da 338. `13340f2a`, `55fcede0`.
  **Limites (D):** o fator é lido na hora — mudar o peso do cadastro entre a entrada e o estorno faz o estorno descontar um pouco diferente;
  um **recebimento já aberto antes desta etapa** numa linha convertida guarda a quantidade esperada antiga (na unidade de compra) e a
  conferência compara a contagem com ela — feche ou recrie esses documentos antes; um material com duas linhas do mesmo pedido em unidades
  de compra diferentes continua somando as duas no fechamento do pedido (dívida da 330).
- **B144b — 14/12/2026: perguntas 2 e 6 da spec `pedido-de-compra-melhorias` respondidas pelo André, sem código.** Pergunta 2 (o
  Almoxarifado separa fisicamente na chegada?): **não — a separação continua lógica** (reserva por destino), como está. Pergunta 6 (quem
  aprova o pedido?): **o administrador do Compras** (ou do sistema), como está (B127, D-320). Registrado na spec.
- **B145 — 14/12/2026 (Etapa 350): D-339 respondida pelo André (14/12/2026), caminho reversível — a planilha de importação do pedido aceita
  unidade de compra e peso.** Resposta: só a **planilha** ganha as colunas, **opcionais**; a cotação continua com a unidade sugerida (B143).
  O que foi escolhido:
  (1) **Nomes aceitos** (sem diferenciar maiúscula de minúscula, espaços das pontas ignorados; nenhum tem acento): unidade —
  `unidade de compra`, `unidade compra`, `unidade_compra`, `un compra`, `un. compra`, `unid compra`, `unid. compra`; peso — `peso`,
  `peso total`, `peso_total`, `peso (kg)`, `peso total (kg)`, `peso kg`. **Não** são lidas, de propósito: `Unidade` (no *Exportar Excel*
  da aba Pedidos ela é a unidade do **estoque** — lê-la trocaria PC do estoque por unidade de compra pç e exigiria o peso no reimport) e
  `peso unitário` (é o peso de uma peça, não o total). Valores: **kg**; **pç**, pc, peça, peças (com ou sem acento); **m**, mt, metro,
  metros. Peso: número maior que zero (`12,5`, `12.5`, `1.500` = mil e quinhentos, `12,5 kg`).
  (2) **Valor inválido recusa a linha** (vai para *Linhas ignoradas* com o motivo, como as outras recusas da importação), e as outras linhas do
  mesmo pedido entram. Motivos: `unidade de compra pç sem peso — informe o peso total (kg) na coluna Peso` (ou `m`); `unidade de compra não
  reconhecida: "caixa" (use kg, pç ou m)`; `peso não reconhecido: "abc" (informe o peso total em kg, maior que zero)`. **Descartado:** aviso
  com a unidade sugerida (sugestão do plano da 349) — o pedido nasceria numa unidade que a planilha disse que não era, e unidade e peso mudam
  o que se recebe (a conversão da 349).
  (3) **Validadas como na tela:** pç/m exigem o peso (a tela recusa *Itens sem peso*); kg tem peso = quantidade (um peso válido na célula é ignorado; um inválido recusa a linha, como em qualquer unidade).
  (4) **Célula vazia ou coluna ausente = Etapa 339** (unidade sugerida, peso não exigido). Só o peso preenchido, numa linha de unidade
  sugerida pç/m, é gravado.
  (5) **O *Exportar Excel* da aba Pedidos não ganhou as colunas.** **Descartado:** exportá-las — o reimport de um pedido gerado da cotação ou
  importado em pç **sem** peso passaria a mandar essas linhas para *Linhas ignoradas*, quando hoje entram. A tela não mostra modelo nem ajuda
  das colunas da planilha (medido), então nada mudou na tela.
  **Reversível:** apagar a chamada `unidadeEPesoDaLinha` em `importarPedidos` volta à 339; trocar `return { motivo }` por aviso muda a regra
  (2). `83356e91`.
- **B146 — 14/12/2026 (Etapa 351): linha 9 do mapa respondida pelo André (14/12/2026), caminho reversível — nº de série e nº de controle
  (etiqueta) obrigatórios na ferramenta nova; as antigas com aviso.** A pergunta (pedido de 12/11, img4 não salva) era *"Teremos um campo
  para informar o número de série do equipamento e nosso número de controle (etiqueta)? Campos obrigatórios."* O que foi escolhido:
  (1) **O lugar não mudou:** o cadastro da ferramenta mora no **Almoxarifado → Ferramentas** (patrimônio emprestável e calibrável, como uma
  configuração física), não no cadastro de material do Compras — os campos foram exigidos onde ele está. **Limite:** se a empresa entender
  ferramenta como cadastro do Compras, mudar o lugar é etapa própria.
  (2) **O número de controle da etiqueta é o código de patrimônio** que já existia (único e já obrigatório); o rótulo diz isso.
  **Descartado:** um campo novo de número de controle, que seria um segundo código da empresa ao lado do patrimônio.
  (3) **Série obrigatória só na criação;** a antiga sem série edita sem ela e se completa; a série gravada não se apaga. Sem unicidade da série.
  Decisão inteira, com as frases: **B1751** de `docs/almoxarifado-novidades-por-etapa.md`. **Reversível.** `fd9a40eb`, `111eee1f`.
- **B147 — 14/12/2026 (Etapa 359, item 5 da estimativa de 14/12): a G9 fechada pelo caminho reversível — a barra de módulos da tela de
  Configurações segue a regra do servidor.** O administrador do sistema (role *admin*) que não é Super Administrador nem administrador de
  módulo deixa de ver, em **Configurações**, os módulos cujas gravações o servidor recusa; fica com a aba **Geral**. A tela ganhou uma função
  própria, cópia exata da do servidor, e um teste compara as duas em 16 usuários × 16 módulos. **Não mudou:** a regra do cliente que decide o
  menu lateral, as Propostas e as telas do almoxarifado somente leitura das Etapas 125/126 continua aceitando o administrador do sistema —
  presa por teste. **Descartado:** alargar o servidor (decisão sua desde a B808 do almoxarifado); trocar a regra do cliente inteira (mexeria no
  menu e nas Propostas, áreas do Matheus). **Limite:** a aba **Geral** tem regra própria e continua aparecendo para quem o servidor recusa ao
  gravar (**D (359)** 3 de `docs/almoxarifado-novidades-por-etapa.md`). Decisão inteira: **B1777** de lá. **Reversível.** `76ba06f7`.
- **B149 — 14/12/2026 (Etapa 364, item 3 da estimativa de 14/12 à noite — fecha a B141 (3)): a reserva de outro dono sobre o lote bloqueado conta uma
  vez — o que foi escolhido.** **Medido antes** (o próprio teste da 337 travava o limite, e três cenários novos pela rota ficaram vermelhos):
  pedido *Solda* 4 / *Pintura* 4, a nota 1 no *L1* bloqueado vai para a Solda, a nota 2 no *L2* bom — a requisição da Pintura ficava com **0** e a
  *Departamento Pintura* com 4; o mesmo com a reserva de uma **OS** sobre o L1 e a fila da Pintura, e com a reserva da Pintura e a fila da OS.
  (1) Na fila da OS e na do departamento (chegada, *Ajustar*, liberação do lote), a reserva de posse de **outro** dono (OS ou departamento) **cuja
  nota trouxe o material num lote hoje bloqueado, reprovado ou vencido** conta como se estivesse no lote impedido, somada ao abono do próprio dono,
  até o impedido. Agora: a requisição da Pintura leva **4**. (2) **Pela nota da reserva**, não por qualquer posse: a de nota com lote bom continua
  tirando (o que a 337 recusou fica recusado). (3) **Consequência medida:** numa nota com um lote bom e outro bloqueado dividida OS 4 / Pintura 4, a
  requisição da Pintura que esperava passa a levar os 4 bons já na chegada (a OS fica com a posse, que a aprovação dela converte sobre o bloqueado,
  como sempre — **B1381**); o *Ajustar* da posse da OS para a Pintura, depois, só tem o bloqueado a oferecer e vira posse da Pintura. O teste da 337
  (RN-337.03) foi reescrito para isso. (4) A fila geral continua sem abono. **Reversível:** tirar o bloco "de outro dono" de `distribuirSemLock`.
  `3ff0d0e3`.
- **B148 — 14/12/2026 (Etapa 361, item 2 da estimativa de 14/12): os dias de uso do EPI ficam no cadastro do material, no Compras.** Resposta do
  André (14/12): o prazo de troca é cadastro, então mora em **Compras → Materiais**, ao lado do Nº e da Validade do CA, só para material EPI —
  *"Dias de uso do EPI"*, inteiro de 1 a 3650, vazio = sem prazo. O Almoxarifado mostra o campo só para leitura e não o grava (a porta de
  criação da sobra/remessa recusa a chave). Medido: o EPI já era cadastrado só pelo Compras — não há limite a registrar. **Descartado:** o prazo
  no Tipo de Material (luva e capacete têm prazos diferentes). O uso do campo (a data de troca na ficha e o alerta) é do Almoxarifado: **B1783**
  a **B1789** de `docs/almoxarifado-novidades-por-etapa.md`. **Reversível.** `e0fae98c`, `a3824c49`.
- **21/12/2026 — quem só tem Compras cria a OS pelo **+ Nova OS** do pedido** (antes dava erro): decisão **B1820**, em
  `docs/almoxarifado-novidades-por-etapa.md`. O número não vem sugerido para ele.
- **B150 — 14/12/2026 (Etapa 367, item 28 da projeção da semana — reabre a B99): o pedido de cotação, versão simples — o que foi escolhido.**
  A B99 deixou o "pedido de cotação" para quando a compradora pedisse; foi decidido fazer a versão simples, **reversível**. (1) **O que é:**
  um nome (obrigatório, até 120), um prazo (opcional) e uma observação, em **Compras → Cotações → Pedidos de cotação**; cada cotação liga a um
  (ou a nenhum) na criação e na edição. **Nada é enviado ao fornecedor**, e não há "quem foi convidado" nem "quem aprova". (2) **Excluir só
  sem cotação ligada** (409 com a contagem). **Descartado:** desligar as cotações ao excluir — perderia a informação sem volta; recusar é
  o caminho que não apaga nada. Consequência: com uma cotação que já gerou pedido de compra ligada, o pedido de cotação só sai depois de excluir
  o pedido de compra (que libera a cotação) e desligá-la. (3) **Portão:** o do módulo Compras, o mesmo da cotação — é documento de compra,
  quem lança cotação cria o pedido dela. **Descartado:** a porta do cadastro (`portaCompras`, só administrador do Compras) — travaria o
  comprador que já lança cotações. (4) **Prazo vencido só marca** (selo e *"— prazo vencido"* nos seletores); o pedido continua aceitando
  cotação (cotação que chega atrasada é cotação). **Descartado:** fechar o pedido no prazo. (5) **Mais de 6 cotações no pedido:** *Comparar
  as cotações deste pedido* abre as **6 cadastradas por último** e avisa como escolher outras. **Descartado:** recusar (o comprador ficaria
  sem comparar nada) e escolher pelo menor valor total (cotações com itens diferentes não se comparam pelo total — Etapa 304). (6) **Nome
  repetido** recusado sem diferenciar maiúsculas (só letras sem acento — G (367)). (7) A tela abre por um botão da aba **Cotações**; o
  **menu lateral não ganhou item** (não é desta frente). (8) No `PUT` da cotação, a chave ausente **mantém** o pedido de cotação (o resto do
  `PUT` substitui tudo): um cliente antigo não desliga sem querer. **Reversível:** apagar a tabela, a coluna e as telas não toca em cotação,
  pedido de compra nem comparação. `9c357cc1`, `91127a0b`, `09feb1fe`, `ce9aab19`.


*(Da Etapa 375 em diante, as decisões do Compras seguem a numeração única do sistema.)*

- **B1846 (NOVA, da Etapa 375) — recebido: soma com uma unidade, itens completos com várias.** 40 kg mais 3 pç não é número nenhum. **Descartado:**
  percentual (esconde qual item falta) e converter tudo para kg (nem todo item tem peso). `d20b362d`.
- **B1847 (NOVA, da Etapa 375) — completo é por material.** O mesmo material em duas linhas conta junto, como no recebimento; o excesso de um não paga a falta
  de outro; frete e serviço ficam fora. O status *Recebido* posto à mão não muda o número: só a entrada no Almoxarifado conta. `d20b362d`.
- **B1848 (NOVA, da Etapa 375) — a solicitação guarda o pedido.** Uma solicitação, um pedido vivo; cancelado ou excluído, gera outro. Nada é gravado até o
  **Salvar pedido**. **Descartado:** gravar o pedido no clique (nasceria sem fornecedor). `d20b362d`.
- **B1849 (NOVA, da Etapa 375) — item sem material no cadastro, o comprador escolhe.** O pedido exige material do cadastro, e o de escritório é outra lista.
  Vem escolhido só o que tem o mesmo nome (sem acento e sem caixa) de **um** material ativo. O que ficar sem material não entra e não trava o pedido.
  **Descartado:** criar o material sozinho; aceitar item só com texto (não teria como ser recebido). `d20b362d`.
- **B1850 (NOVA, da Etapa 375) — a decisão da solicitação vale uma vez.** Só a pendente se aprova ou rejeita. **Descartado:** deixar trocar (apagaria a
  decisão de outra pessoa sem ninguém ver). `d20b362d`.
- **B1851 (NOVA, da Etapa 375) — receber pedido não aprovado: avisa, não bloqueia.** A carga está na porta. O *Enviado* não avisa: enviar não exige aprovação
  (D-320). `df922ffd`.
- **B1852 (NOVA, da Etapa 375) — quando avisar do pendente. Pede sua resposta.** Não há chave "usar aprovação"; o aviso liga sozinho se algum pedido foi aprovado
  ou recusado nos últimos 90 dias. Recusado e cancelado avisam sempre. **Pergunta:** serve assim, ou prefere uma chave em Configurações? `df922ffd`.
- **B1853 (NOVA, da Etapa 375) — o nome do pedido de cotação** vai no título quando todas as cotações são dele; senão, em cada coluna. `10c95178`.
- **B1854 (NOVA, da Etapa 375) — quem vê o próximo número da OS** é quem pode criar OS (Comercial, Operacional ou Compras; B1820). Só essa leitura. `b49797ef`.
- **B1855 (NOVA, da Etapa 375) — a sugestão não reserva o número.** Quem salva primeiro fica com ele; o outro é recusado com o próximo livre. Maiúsculas e espaços
  não fazem um número diferente. **Descartado:** reservar ao abrir a janela (deixaria buracos na sequência). `b49797ef`.
  **Reversíveis**, todas.
- **B1878 (NOVA, da Etapa 378) — "Falta receber" é filtro do servidor, com a régua da coluna Recebido.** Fica o pedido com algum item não completo, fora o
  cancelado e o rejeitado; o *Recebido* posto à mão com item faltando fica (B1847); pedido só com frete ou serviço não entra. Soma com **Só atrasados**, status e
  busca. **Descartado:** filtrar só na tela (o **Só atrasados** é do servidor, e os dois têm de somar igual) e tirar o status *Recebido* (esconderia a falta
  real). `7677bd7d`.
- **B1879 (NOVA, da Etapa 378) — o recebido no Excel é do pedido.** *Itens* e *Itens completos* como número, *Recebido* com o texto da tela; repetidos em cada
  linha de item, no fim, como o *Atrasado*. Sem o resumo: vazios e "-". **Descartado:** percentual (esconde qual item falta) e o recebido de cada item agora
  (vira a próxima tarefa — *feito na Etapa 380, **B1914***). `7677bd7d`. **Reversíveis**, as duas.
- **B1914 (NOVA, da Etapa 380) — o recebido e a falta de cada item no Excel são da linha do pedido.** Duas colunas no fim, **Recebido do item** e **Falta do
  item**, como número (a planilha soma), na unidade de compra, com até 3 casas; o que veio a mais deixa a falta em 0. A linha sem material (frete, serviço) e o
  pedido sem item ficam vazios. É o que foi lançado **naquela linha**: se o mesmo material está em duas linhas, cada uma mostra o seu, enquanto a coluna
  **Recebido** soma o material (**B1847**). **Descartado:** repartir o recebido do material entre as linhas (o sistema não sabe a qual linha a peça
  pertence) e um texto como *"1,25 de 3 kg"* (não soma na planilha). `10626137`. **Reversível.**
- **B1906 (NOVA, da Etapa 379) — quem fez a solicitação de compra não a aprova.** Aprovar recusa o solicitante com *"Você fez esta solicitação e não pode
  aprová-la. Peça a outra pessoa do Compras."* (403); o **administrador do sistema** aprova a própria. A conferência vai na própria gravação; a já decidida
  continua com o aviso de sempre. A tela trava o **Aprovar** da própria. **Descartado:** barrar também o **Rejeitar** da própria (rejeitar só desiste do
  pedido); estender ao pedido de compra (ali quem aprova já é o administrador do Compras, B127); liberar o administrador do Compras na própria (o pedido
  dizia "admin", lido como administrador do sistema — se for para liberar também o do Compras, é uma linha). `3cd3dc74`. **Reversível.**

### D. Dúvidas para você (ou para o P.O.)
- **D-35** — O que A, B e C significam **para a GMP**? A legenda atual é a definição genérica.
  Trocar é editar a constante `LEGENDA_ABC` em `MaterialAlmoxarifadoForm.js`.
- **D-35b — RESPONDIDA em 2026-10-07 pelo André: NÃO converte.** O time achou as legendas
  confusas e não entendeu como funcionava. Resposta na **Etapa 38**: a tela deixa de falar em
  "fator de conversão" e passa a perguntar em frase — *"Como é comprado: 1 CX contém [12] UN"* —
  com a nota "o estoque conta sempre em UN". Mesma coluna no banco; só muda como se pergunta.
- **D-36a — RESPONDIDA em 2026-10-07 pelo André: opção (ii), subfamílias na aba Famílias.**
  (Era: família × categoria — hoje a **família pertence a uma categoria** (`familia.categoria_id`)
  e a task 2 pedia o inverso.) Executada como **Etapa 37** — a aba *Famílias* ganha a árvore
  família → subfamília cadastrável; a pergunta "categoria depende de família?" fica para o P.O.
  como **D-37** abaixo, sem bloquear nada.
- **D-90** — Para você/P.O.: o PDF e as telas da OS mostram o cliente **abreviado** — 3 primeiras
  letras da razão social + o código ("Cliente: CLI (ID: 1)"). É assim desde o primeiro commit e é igual
  em `OSDetalhesForm`, `PreviewOSEditavel` e no PDF, então parece **proposital** (não expor o nome do
  cliente no chão de fábrica). Se for, nada a fazer; se a OS deve mostrar o nome inteiro, é uma troca
  pequena nos três lugares.
- **D-78** — Para o P.O.: qual é o **texto legal** que o pedido de compra do ERP imprime no rodapé
  (a nota sobre crédito de ICMS)? Cole em Configurações → Geral → Empresa → "Nota legal do pedido
  de compra". E o documento precisa do **código do fornecedor** ("3797 - TECNOPAR")? O cadastro não
  tem esse código; se precisar, é coluna nova.
- **D-37** — Para o P.O.: a categoria do material deve depender da família (lista de categorias
  diferente por família)? Hoje são independentes (categoria é um catálogo único; a família tem
  uma categoria "padrão" que nada usa). Se sim, é uma etapa de modelo de dados; se não, a árvore
  da Etapa 37 já atende.
- **D-36b** — (respondida pelo caminho reversível na Etapa 36, B8) Configurações por módulo:
  embutir a tela atual de configurações do almoxarifado numa aba "Almoxarifado" de
  `/configuracoes` — foi o que se fez; mover as abas foi descartado.
- **D-36c** — Quem vê a aba Almoxarifado dentro de Configurações: só admin do sistema ou também o
  administrador do almoxarifado?
- **D-318** — Para o Compras (Etapa 318, B125): os pedidos antigos `PC-…` devem ganhar número da sequência pela ordem de criação
  (`000001` em diante — os números estão reservados), com o código antigo guardado e buscável? Hoje mantêm o `PC-…`, porque o recebimento
  e o papel já enviado ao fornecedor citam esse código.

- **D-320** — Para o Compras (Etapa 320, B127): **quem aprova** o pedido de compra? Hoje é o administrador do Compras (a marca no cadastro
  do usuário) ou do sistema. E, depois de aprovado, **editar** o pedido (preço, quantidade, fornecedor) deve devolvê-lo para nova
  aprovação? Hoje não devolve: o pedido continua aprovado. **Respondida em 12/12/2026 (Compras, pergunta 7): devolve, quando muda valor, quantidade ou fornecedor — feito na Etapa 329 (B133); "Hoje não devolve" valia até a 328.** Quem aprova seguia sem resposta até 14/12/2026: **respondida pelo André (14/12/2026): o administrador do Compras (ou do sistema), como está** (B144b). Também não é obrigatório passar pela aprovação antes de *Enviado*.

- **D-323** — Para o Compras (Etapa 323, B130): o pedido diz *"IPI — sugerir alíquota do cadastro fiscal, com ajuste autorizado"*. **Quem**
  pode trocar o IPI sugerido no item? Hoje qualquer comprador que edita o pedido troca, como antes. Se for só um perfil (ou com motivo),
  dá para travar a troca quando ela diverge do cadastro.

- **D-324** — Para o Compras e o Almoxarifado (Etapa 324, B131; decide o item 18): (1) os **departamentos** do destino são os mesmos da
  requisição de material (Engenharia, Produção, Comercial…)? Ou é outra lista? (2) No **recebimento**, o almoxarifado precisa **separar
  fisicamente** cada parte (ex.: 40 kg reservados para a OS 1897, 30 kg para a 1898, 30 kg livres)? Hoje só a OS do cabeçalho do pedido
  reserva. (3) Se a nota vier **parcial** (ex.: 50 dos 100 kg), a quem vai a primeira parte — na ordem dos destinos, proporcional, ou o
  almoxarife escolhe? (4) O departamento recebe **reserva** ou o material entra livre no estoque?
- **D-330** — Para o Compras e o Almoxarifado (Etapa 330, B134): o item do pedido agora tem a **unidade de compra** (kg, pç ou m), mas o
  **recebimento** continua contando na unidade do **estoque** do material, sem converter. Ex.: chapa estocada em **peça** comprada em
  **kg** (350 kg): a entrada pelo pedido sugere 350 como se fossem peças. Precisa converter na entrada (pelo peso, ou por um fator do
  cadastro — o material já tem *unidade de compra* e *fator de conversão*, sem uso), ou o almoxarife confere e digita a quantidade em
  estoque? E o pedido gerado de **cotação** ou **importado de planilha** deve exigir unidade de compra e peso (hoje nascem no jeito antigo)?
  **Desde a Etapa 338 (B142)** a linha do recebimento **avisa** quando a unidade de compra é diferente da do estoque, com a unidade e o peso
  da compra — a pergunta da conversão continua aberta (o aviso não converte). **Desde a Etapa 339 (B143)** o pedido gerado de cotação e o
  importado de planilha nascem com a unidade de compra **sugerida** e exigem o peso ao salvar pela tela (a segunda pergunta, respondida
  pelo caminho reversível — se o Compras quiser outra coisa, ver B143). **Respondida pelo André em 14/12/2026 (caminho reversível, B144):
  converte pelo peso** (peso total do pedido e peso unitário do cadastro), como sugestão editável; sem peso, só o aviso — feito na Etapa 349.
- **D-338** — Para o Almoxarifado (Etapa 338, B142): material contado em **par, caixa, litro, rolo** etc. e comprado em **pç** — "1 pç" é
  "1 par/1 caixa"? Hoje o aviso trata pç como "uma unidade do estoque" e não avisa nesses casos; se não for, o aviso precisa de uma régua
  por unidade. **Respondida pelo André em 14/12/2026 (caminho reversível, B144): avisa** — só UN, UND, UNID, PC, PÇ, PCS, PEÇA (e plurais)
  contam como peça; feito na Etapa 349 ("Hoje o aviso trata pç…" valia até a 348).
- **D-339** — Para o Compras (Etapa 339, B143): a **planilha** de importação deve ganhar colunas de **unidade de compra** e **peso**? Hoje
  ela não tem: cada linha nasce com a unidade sugerida pela unidade do material e, em pç ou m, sem peso (o peso é pedido ao salvar o pedido
  pela tela). E a **cotação** deve ter unidade de compra e peso próprios (o fornecedor cota por kg e o pedido sairia por peça)? Hoje não tem.
  **Respondida pelo André em 14/12/2026 (caminho reversível, B145): só a planilha, com colunas opcionais; a cotação fica como está.** Feito na
  Etapa 350 ("Hoje ela não tem" valia até a 349).
### G. Dívidas conhecidas, declaradas
- **G1 — corrigido na Etapa 100 (`f8033192`).** O `DELETE` genérico de `/api/compras/:tipo/:id`
  sombreava `grupos` (400 'Tipo inválido'): o botão "Remover grupo" nunca removia. A rota de grupos subiu
  para cima do genérico. **Este item dizia também "em `main` ele mora no `index.js`, fora do harness —
  não há teste que o caracterize"; estava errado desde a extração da Etapa 38:** o genérico mora em
  `server/routes/compras.js` e `comprasPedidosRotas.api.test.js` (4) congelava o 400 — hoje prova o 200.
- **G2 — corrigido em 2026-10-07, depois da Etapa 38.** `GET /api/compras/fornecedores` era
  `SELECT *` e devolvia `planilha_dados` (a planilha de preços inteira em JSON) para quatro telas
  que não a leem (`Compras.js`, `PedidoCompraForm.js`, `FornecedoresDoGrupo.js`,
  `ItensFornecedor.js`). A lista saiu do `index.js` para o módulo de fornecedor com a mesma
  projeção nomeada do `GET /:id`; busca, filtro de status e ordenação iguais. Visível para o
  usuário só como velocidade (a lista e o formulário de pedido deixam de baixar as planilhas).
- **G3** `client/.env.production` tem `CI=false` e `DISABLE_ESLINT_PLUGIN=true`: o build de produção
  **não** cai por warning de lint — a regra "CI=true faz warning virar erro" do `CLAUDE.md` vale
  para o comando de verificação que rodamos, não para o deploy. `Compras.js` (8 warnings) e
  `MaterialAlmoxarifadoForm.js` (2) já tinham warnings antes do lote; os arquivos novos estão limpos.
- **G5 — corrigido em 2026-10-07 (madrugada), depois do fechamento do lote.** O primeiro boot em
  banco novo também falhava para `pedidos_compra` (os `ALTER` da Etapa 32 — `transportadora`,
  `snap_fornecedor_*` — rodavam soltos antes do `CREATE`; medido no log do container em volume
  novo). Mesma correção da Etapa 34: os `ALTER` rodam no callback do `CREATE`. Prova: container
  em volume novo sem **nenhum** erro de `fornecedores` nem de `pedidos_compra` no boot (antes eram
  5 + 5). Em banco já existente (produção) nunca aconteceu — nada a fazer no deploy.
- **G6 — corrigido em 2026-10-07 (prova com `node index.js` contra pasta de dados nova, sem
  Docker).** A classe de defeito do G5 existia em outros módulos: `os_itens.codigo_produto`
  (Operacional), `propostas` (migração de "aceita"), `familias_produto.clausulas_modelo_id`
  (Comercial) — e um **quarto, mais sério, que o log do container tinha escondido**: o **admin
  inicial não era criado no primeiro boot** (`no column named is_superadmin`), ou seja, numa
  instalação nova ninguém conseguia entrar até reiniciar o servidor. Os quatro passaram a rodar
  no callback do `CREATE` da própria tabela (ou a tratar "banco novo" como "nada a migrar").
  Medido: antes 3 `no such table` + 1 `no column named`; depois **0 e 0**, "Admin inicial criado"
  no primeiro boot, segundo boot sem erro. Em banco existente (o seu `npm run dev`) nada muda.
  Fica um aviso pré-existente e inofensivo: `WAL mode unavailable: cannot change into wal mode
  from within a transaction` (o `PRAGMA` roda dentro de uma transação; o WAL entra no boot
  seguinte) — **G12**.
  **G12 — esta descrição estava errada; corrigido na Etapa 105 (`1ace8b88`, `d46126c9`).** Medido com o `journal_mode` lido
  depois do boot: o WAL **não** entrava no boot seguinte — 1º boot em `delete` em 6 de 7, e do 2º ao 6º boot sobre
  o mesmo banco continuou `delete` em 6 de 6. Não era inofensivo: o banco só virava WAL se algum boot ganhasse a
  corrida por sorte (o de desenvolvimento do André está em WAL; um de produção criado com o código atual pode não
  estar — **A8**). A causa não era transação nenhuma: o `PRAGMA` disputava a conexão com os `CREATE`/`SELECT` que
  os módulos enfileiram antes de o banco abrir. Agora ele sai antes de tudo — 6 de 6 boots novos em WAL (B53).
- **G7 — corrigido na Etapa 109 (`0c4da131`). Este item estava errado:** não eram quatro listas — eram
  **cinco** com chave e nome (faltava `UsuarioForm.todosModulos`, justamente a que grava a permissão) e mais **dez**
  parciais com outro propósito (G17). Agora: no servidor `services/modulosSistema.js` alimenta `MODULE_ADMIN_KEYS` e
  `DEFAULT_MODULOS_TIPO` (mesmos valores, mesma ordem); no cliente `constants/modulosMeta.js` alimenta a seleção de
  módulos e o cadastro de usuário; `modulosClienteServidor.api.test.js` lê a do cliente e falha se divergirem. As três
  divergências de permissão ficaram como estavam (B60).
  **(Original):** A lista de módulos do sistema existe em **quatro** lugares (`modulosMeta.js`,
  `TipoSelecao.todosModulos`, `MODULE_ADMIN_KEYS` no servidor, `DEFAULT_MODULOS_TIPO`). A Etapa 36
  usou a do cliente (`modulosMeta.js`) e **não** criou uma quinta; unificar é etapa própria.
- **G17 — feito na Etapa 111 (o que dava; o resto declarado). Este item estava errado na contagem:** não eram dez
  listas — eram **catorze** pontos (os mapas rota → módulo eram seis, não um; e o filtro de módulo da tela Logs não
  estava na lista). A frase "só 7 dos 11 — os outros vão para o log com a chave crua" estava **certa**. Agora: o nome do
  log do servidor sai de `services/modulosSistema.js` (`nome`); no cliente `NOMES_MODULO` (`constants/modulosMeta.js`)
  alimenta o acesso negado, o "Carregando …" e o filtro da tela Logs, e `moduloDaRota` alimenta o portão de rota, o
  prefetch e o menu lateral; o teste cruzado confere nomes servidor x cliente x `App.js`. A divergência de permissão do
  "sem nenhuma linha" ficou como estava, congelada (B63). **Fora, declarado:** splash (texto de desenho), prefetch de
  chunk, requisição por módulo e link do e-mail (almoxarifado), setores semeados (dado), árvore de rotas e menus,
  `isProtectedModuleRoute` do `App.js` e `ModuleSplash` (têm `/chat` e outro desenho), o Admin chamado "Admin" no cartão
  (B62).
  **(Original, Etapa 109, medido, não feito):** as listas parciais de módulo que ficaram fora do G7, cada uma com outro
  propósito: rótulos de carregamento (`ModuleLoading`), splash (`SplashScreen`), prefetch (`lazyModules`), nomes do
  "acesso negado" do cliente (`ProtectedModuleRoute`) e do log do servidor (`index.js`, só 7 dos 11 — os outros vão para
  o log com a chave crua), requisição de material por módulo e o link do e-mail de recebimento (10, sem TODOLIST — já
  presos um no outro por teste), setores semeados (9), rotas do `App.js`, menus do `Layout` (que chama o comercial de
  `crm`). Nomes diferentes do mesmo módulo entre elas (engenharia "Engenharia"/"Cálculos de Engenharia", admin
  "Admin"/"Administração"). E uma divergência de **permissão**, não de lista: sem nenhuma linha de permissão, a seleção
  libera só Comercial, o portão de rota do cliente libera Comercial **ou Frota**, e o servidor libera Comercial só se o
  usuário não estiver em grupo nenhum (da mesma família do G9).
- **G8 — corrigido na Etapa 107 (`c48efd13`, `1e49c8aa`, `617b122b`, `7af44575`, `6abdee95`, `c52024d9`).** As abas da
  Etapa 36 usam um componente `Tabs` reutilizável novo; as outras seis barras de
  abas do sistema (Admin, Compras/Financeiro, Minha Conta, OS comercial, Operacional, e a barra
  interna do almoxarifado) continuam cada uma com o próprio CSS. Migrar é etapa própria.
  **Esta lista estava errada em três das seis:** Compras/Financeiro e Operacional **não têm** barra de abas — só um
  array `tabs` que nada renderiza e CSS sem elemento (apagados, B57). As quatro reais (Administração, Minha Conta, OS
  comercial, Almoxarifado → Configurações) usam o `ui/Tabs`; o comportamento de cada uma foi preso em teste **antes** da
  migração (B58 lista o que mudou no visual).
- **G10** Material gravado **pela API** com a subfamília no lugar da família (`familia_id = <sub>`;
  nenhuma tela faz isso): a subfamília conta e lista, a raiz não, e o filtro de Materiais não o
  acha. Correção apontada: `validateFamiliaAtiva` recusar subfamília como família em material
  **novo** ("use a subfamília"). Não feito — sem consumidor real.
  **Corrigido na Etapa 100 (`4b091ff6`)** — recusa em material novo, legado editável e corrigível pela
  tela, atalhos de Sobras/Remessas acertam o par (B47, A6). (Este item citava o hash `f80331920`, que **não
  existe** — o commit do G10 é `4b091ff6`; corrigido na Etapa 103.)
  **G10b — corrigido na Etapa 103 (`2e3a09eb`):** `PUT /api/almoxarifado/familias/:id` que dava `parent_id` a
  uma família com materiais recriava o caso antigo. A medição achou mais três portas para estados errados
  (sub com material trocando de família principal ou virando raiz; raiz com subfamília **inativa** virando sub,
  que depois dava três níveis; `parent_id: 'abc'` virando raiz calado) — todas recusadas (B49, B50, A7).
- **G10c — corrigido na Etapa 105 (`80b15bc9`).** O texto abaixo é o de quando foi achado; a medição da 105
  confirmou e achou mais três portas: `ativo: 'false'` gravado como texto (a família sumia das duas listas e passava
  até com subfamília ativa), a recusa de subfamília ativa valendo também para família já inativa (renomear o
  legado dava 400), e o inverso — reativar subfamília sob família principal inativa (B54, B55).
  **(Original, Etapa 103):** `PUT /api/almoxarifado/familias/:id` com `ativo: 0` inativa
  família **com materiais ativos** — o `DELETE` ("Inativar" da tela) recusa com *"Não é possível remover:
  família possui N item(ns) ativo(s)"*, o `PUT` não confere (medido: 200, `ativo = 0`). Nenhuma tela manda
  `ativo` nesse `PUT` (a aba Famílias manda só nome, descrição e tipo de uso) — só a API. Correção apontada: a
  mesma contagem do `DELETE` quando `ativo` passa de 1 para 0.
- **G16 — corrigido na Etapa 107 (`1fff24f4`, `e6b69780`). O texto abaixo estava errado em dois pontos:** o banco **não** nascia
  sempre completo — em 6 de 14 primeiros boots as **27 categorias entravam em dobro** (categorias não têm nome único, as
  duas montagens simultâneas semeavam) e o índice de nome único da Etapa 26 **nunca** era criado (aviso em todo boot
  seguinte); e não era só o seed de setores — todo seed do schema é "conta e, se for zero, insere" (tipos de material
  também não têm nome único). Agora o schema monta uma vez por conexão de cada vez (B56): 8 de 8 boots novos limpos,
  27/27, índice criado. Banco que já nasceu em dobro: **A9**.
  **(Original, Etapa 105):** No primeiro boot em banco novo o log mostra, em parte dos boots,
  `Erro schema almoxarifado v3 (tentativa 1/3): SQLITE_CONSTRAINT: UNIQUE constraint failed: setores_almoxarifado.nome`
  (medido: 3 de 7 boots antes da 105, 5 de 6 depois — a ordem dos comandos mudou, a corrida é a mesma). A segunda
  tentativa passa (nenhum `tentativa 2/3` em 13 boots) e o banco nasce com os 8 setores do seed. Banco existente
  não é afetado. Causa (lida, não corrigida): o schema do almoxarifado (`initSchema`) roda **duas vezes ao mesmo
  tempo** no boot — uma chamada direta em `routes/almoxarifado.js` e outra, com retry, em
  `routes/almoxarifado/extended.js` — e as duas veem a tabela de setores vazia e semeiam. Correção apontada: uma
  chamada só, ou o seed com `INSERT OR IGNORE`. É do almoxarifado; registrado aqui porque a 105 o mediu.
- **G13** (Etapa 39) O export de pedidos para Excel passa a trazer "Valor Total" **com** IPI e
  frete, repetido em cada linha de item, e a reimportação ignora essa coluna — um pedido
  exportado e reimportado nasce com valor menor. Coluna "IPI %" no export fica para depois.
  **Corrigido na Etapa 100 (`cef3d856`; este item citava `f80331923`, hash que **não existe** — corrigido na
  Etapa 103):** o export leva `IPI %`, `Frete`, `ICMS-ST` e `Desconto` no fim e a
  importação os lê (B48) — o pedido reimportado tem o mesmo `valor_total` (vale para pedido da Etapa 39
  em diante; o legado do G15 reimporta recalculado).
- **G14** (Etapa 39) O documento impresso do pedido (PDF/HTML no formato do ERP) **ainda não
  existe** — a Etapa 32 deixou "a fazer" e a 39 porta só o conteúdo. É a **Etapa 78** (numeração unificada; o plano da 39 a chamava de "40").
- **G15** (Etapa 39, achado da revisão) Pedido criado **antes** da 39 com preço unitário de 3+
  casas (ex.: `0,105`) mostra dois totais até ser salvo de novo: a lista mostra o valor gravado cru
  (`0,315`) e a tela do pedido mostra o recalculado por linha (`0,33`); o primeiro salvar grava o
  recalculado. Só pedidos antigos com preço de 4 casas; nenhum pedido novo passa por isso. Se
  incomodar, a correção é devolver os totais gravados quando existem (uma condição em
  `relerPedido`).
  **Avaliada na Etapa 100 e NÃO feita:** o pedido anterior à 39 não tem `total_*` gravados, só o
  `valor_total` cru. Devolvê-lo faria o formulário, o **PDF enviado ao fornecedor** e o recebimento
  mostrarem linhas que somam `0,33` com total `0,315` — troca a divergência entre telas por uma
  divergência **dentro do documento**. Fica como está: o primeiro salvar grava o recalculado.
- **G18** (Etapa 308) O último preço é lido para até **200 materiais diferentes** por vez; um pedido com mais que isso fica sem o texto
  em todas as linhas (a leitura é recusada com *"No máximo 200 materiais por consulta"* e a tela segue sem ela). Pedido desse tamanho não foi
  visto; se aparecer, a tela passa a ler em partes.
- **G19** (Etapa 308, achado da revisão do plano) O **histórico de preços** do cadastro do material (Etapa 214) trata a data do pedido só
  quando ela é nula: o pedido antigo gravado com data **em branco** (o formulário de antes mandava texto vazio) vai para o fim da lista e
  aparece sem data. O último preço da 308 já trata os dois casos; o histórico fica como está até alguém pedir.
- **G11** `?familia_id=<id de subfamília>` digitado na URL de Materiais antes de a lista de famílias
  carregar manda só `familia_id` e devolve zero linhas até mexer no filtro. Nenhum link do sistema
  gera essa URL. Correção: incluir `familias` nas dependências da busca (um GET a mais).
  **Já estava corrigido desde a Etapa 38 (`0c890f24`, RN-38.05) — este item estava desatualizado.** A
  Etapa 100 rodou o controle positivo do teste que o prende (`MateriaisAlmoxarifado.test.js`, sabotar a
  dependência derruba o cenário RN-38.05).
- **G9** `canConfigureModule` diverge entre cliente e servidor: o cliente aceita `role === 'admin'`,
  o servidor só superadmin/admin de módulo. A Etapa 36 não cria porta de servidor, então nada ficou
  mais frouxo — mas a divergência existe desde antes e precisa fechar quando o core ganhar perfis.
  **✅ Fechada na Etapa 359 (14/12/2026, `76ba06f7`, B147):** a barra de módulos da tela de Configurações (a origem deste item, Etapa 36)
  passou a usar uma cópia exata da regra do servidor, e um teste compara as duas. A regra do cliente que decide o menu e as Propostas
  continua diferente **de propósito** (presa por teste) — não é mais divergência esquecida, é a B147.
- **G4** O cadastro de fornecedor aceita CNPJ em texto livre (sem validação de dígitos no servidor,
  sem `UNIQUE`). A tela nova valida os dígitos só para **consultar**; gravar continua livre, de
  propósito (há CNPJ legado fora do padrão — A2). **Desde a Etapa 305** a ficha **avisa** o dígito errado e o CNPJ já cadastrado em
  outro fornecedor, sem recusar (B103); o servidor continua sem conferir e sem `UNIQUE`.
- **G (367)** — Pedido de cotação (Etapa 367, B150): (1) o nome repetido compara sem caixa **só nas letras sem acento** (`LOWER` do SQLite) —
  *"Aço"* e *"AÇO"* passam como diferentes; e não há `UNIQUE` no banco: duas pessoas salvando o mesmo nome no mesmo instante gravam dois
  (a tela trava o botão enquanto grava, o que cobre o duplo clique de uma pessoa). (2) `cotacoes.pedido_cotacao_id` **sem FK**: uma cotação
  ligada a um pedido apagado entre a conferência e a gravação (corrida rara; o excluir já é condicional no outro sentido) lê como "sem pedido"
  e o próximo salvar da cotação a limpa (cenário (11) de `comprasPedidoCotacao`). (3) A lista de cotações passou a ler a tabela de pedidos de cotação, que nasce no schema do
  almoxarifado (montado no boot sem esperar): num banco **novo**, uma abertura da aba Cotações no primeiro instante do boot, antes do schema
  terminar, responderia erro — o mesmo que já valia para abrir uma cotação (os itens moram no mesmo schema). Medido: o primeiro boot em pasta
  vazia cria a tabela, a coluna e o índice sem erro. Fechar os três junto com a migração para o Postgres.

---

<!-- Formato de cada seção de etapa (escrita no fechamento da etapa, SÓ dentro do próprio cabeçalho):
**Em uma frase.** · ### O que há de novo (visível para o usuário) · ### Por baixo do capô ·
### Antes → Agora (tabela) · ### Roteiro de teste manual (clicável) · ### O que a etapa NÃO cobre -->

## Etapa 380 — Recebido e falta de cada item no Excel dos pedidos (2026-12-21)

**Em uma frase.** A planilha da lista de pedidos passa a dizer, linha por linha, quanto já chegou e quanto falta de cada item — dá para filtrar no Excel o
que cobrar do fornecedor. *(Parte da Etapa 380, que também mexeu nos avisos de campo errado dos formulários, inclusive os do Compras: detalhes em
`docs/almoxarifado-novidades-por-etapa.md`, seção da Etapa 380, **B1911**.)*

| Antes | Agora |
|---|---|
| O Excel dizia *1 de 3 itens* e *40 de 100 kg* do pedido, sem dizer qual item faltava | Duas colunas no fim: **Recebido do item** e **Falta do item** (**B1914**) |
| *"Dados inválidos — data_cotacao: …"*, *"Dados inválidos — itens.0.quantidade: …"* | *"Dados inválidos — Data da cotação: …"*, *"Dados inválidos — Quantidade (item 1): …"* (**B1911**) |

**Para demonstrar:** (1) um pedido com um item de 3 kg recebido em 1,25 kg e um frete: **Compras → Pedidos → Exportar Excel** → na linha do item, *1,25* e
*1,75*; na do frete, as duas vazias. (2) Item que chegou a mais que o pedido: a falta fica *0*, nunca negativa. (3) **Cotações → Nova cotação**, sem linhas, *Valor total* negativo,
**Salvar** → *"Dados inválidos — Valor total: valor total da cotação não pode ser negativo"*.

**O que não cobre:** a importação de planilha não lê as colunas novas; com o mesmo material em duas linhas, cada uma mostra o que foi lançado nela
(**B1914**). Nenhum clique foi dado. Commits `10626137` (Excel) e `abd6a858` (avisos).

## Etapa 379 — Quem fez a solicitação não a aprova, rascunho que some ao sair e a cotação que diz a situação (2026-12-21)

**Em uma frase.** A solicitação de compra feita pelo próprio comprador precisa de outra pessoa para ser aprovada; **Sair** apaga do navegador o pedido em
preenchimento; e a cotação que não pode gerar pedido diz a situação por extenso. *(Parte da Etapa 379, que também mudou regras de acesso do sistema
inteiro: detalhes em `docs/almoxarifado-novidades-por-etapa.md`, seção da Etapa 379, **B1904** a **B1910**.)*

| Antes | Agora |
|---|---|
| O comprador aprovava a solicitação que ele mesmo fez | **Aprovar** travado na dele: *"Você fez esta solicitação e não pode aprová-la. Peça a outra pessoa do Compras."* (**B1906**) |
| O rascunho do pedido novo ficava no navegador depois de **Sair** | **Sair** apaga (**B1908**) |
| *"cotação rejeitado não pode gerar pedido"* | *"A cotação está "Rejeitada" e não pode gerar pedido"* (**B1909**) |
| Quem não tinha permissão nenhuma entrava no Comercial (**B63**) | Não entra em nada; quem dependia disso ganha o Comercial na subida (**B1904**) |

**Para demonstrar:** (1) com um comprador, faça uma solicitação e abra **Compras → Solicitações de Compra**: o **Aprovar** dela está travado, com a frase ao
parar o mouse; **Rejeitar** continua. Com outro comprador, aprove. (2) **Pedidos → Novo pedido**, preencha um item, espere alguns segundos, **Sair** e entre de
novo: o formulário volta vazio.

**O que não cobre:** a regra vale para a solicitação dos setores; o pedido de compra continua com a aprovação do administrador do Compras (B127). Nenhum
clique foi dado. Commits `3cd3dc74`, `fef013d8`, `eda73702`.

## Etapa 378 — "Falta receber" na lista de pedidos e o recebido no Excel (2026-12-21)

**Em uma frase.** O comprador marca **Falta receber** e a lista mostra só os pedidos que ainda esperam material; com **Só atrasados** junto, sai a lista de
quem cobrar do fornecedor. O Excel da lista leva quanto já chegou de cada pedido.

### Antes → Agora

| Antes | Agora |
|---|---|
| Para achar os pedidos com material faltando, era preciso olhar a coluna **Recebido** linha por linha | Caixa **Falta receber** ao lado de **Só atrasados** (**B1878**) |
| **Só atrasados** mostrava também o pedido atrasado que já tinha chegado inteiro | Com as duas caixas marcadas, só o atrasado que ainda falta receber |
| O **Recebido** não ia para o Excel | Três colunas no fim: **Itens**, **Itens completos** e **Recebido** (**B1879**) |

### Por baixo do capô
- O filtro é feito no servidor, no mesmo ponto do **Só atrasados**, com a mesma conta da coluna **Recebido**; por isso a tela e o filtro nunca discordam.

### As regras, com o cenário exato
1. **Falta receber.** Pedido de 100 kg com 40 recebidos (*40 de 100 kg*) aparece. Pedido com 2 itens, um completo e outro em parte (*1 de 2 itens (1 em
   parte)*), aparece. Pedido que chegou inteiro, ou com mais do que o pedido, não aparece.
2. **Cancelado e rejeitado** nunca aparecem, mesmo com item faltando: deles não se espera mais nada.
3. **Status *Recebido* posto à mão** com item faltando **aparece**: vale o que entrou pelo Almoxarifado, como na coluna (**B1847**).
4. **Com Só atrasados.** Previsão vencida e item faltando: aparece. Previsão vencida, tudo já chegou, status *Aprovado*: aparece só no **Só atrasados**
   sozinho, e some quando **Falta receber** é marcada junto.
5. **Excel.** Pedido de 2 itens com 40 de 100 kg: *Itens* 2, *Itens completos* 1, *Recebido* "40 de 100 kg", repetidos nas duas linhas do pedido. Pedido sem
   item de material: *Itens* e *Itens completos* vazios e *Recebido* "-". A importação de planilha não lê as três colunas.

### Roteiro de teste manual (≈3 min)
1. **Compras → Pedidos:** marque **Falta receber**. Somem os pedidos já recebidos inteiros, os cancelados e os rejeitados.
2. Marque também **Só atrasados**: ficam só os atrasados com material faltando. Desmarque **Falta receber** e compare.
3. **Exportar Excel:** confira as colunas **Itens**, **Itens completos** e **Recebido** no fim, iguais à coluna da tela.

### O que a etapa NÃO cobre
- O Excel traz o recebido **do pedido**, não de cada item (quanto chegou e quanto falta em cada linha): é a próxima tarefa do plano da 375.
- Nenhum clique foi dado: as regras foram provadas pela rota (5 cenários) e por testes de tela (3, mais 2 que acompanham a ordem das colunas). 4
  sabotagens, todas vermelhas.

Commits: `7677bd7d` e o fechamento. Spec: `specs/modulo-compras/recebido-solicitacao-e-avisos/`.

## Etapa 375 — Quanto já chegou do pedido, solicitação que vira pedido e avisos (2026-12-21)

**Em uma frase.** O comprador vê na lista quanto já chegou de cada pedido e transforma a solicitação aprovada em pedido sem digitar de novo; quem recebe
é avisado quando o pedido não foi aprovado.

### Antes → Agora

| Antes | Agora |
|---|---|
| A lista de pedidos não dizia quanto chegou | Coluna **Recebido**: *40 de 100 kg* ou *1 de 3 itens (1 em parte)* (**B1846**) |
| O pedido aberto também não | O total no alto e a coluna **Recebido** em cada item |
| Aprovar a solicitação só mudava a situação | **Gerar pedido** abre o pedido preenchido (**B1848**) |
| A solicitação não dizia no que deu | *Pedido 000123 (pendente)*, na fila, no detalhe e em *Minhas solicitações* |
| Uma tela velha trocava a decisão de outra pessoa | A decisão vale uma vez (**B1850**) |
| Quem recebia não sabia que o pedido não foi aprovado | Aviso ao escolher o pedido; não bloqueia (**B1851**) |
| A comparação não dizia de qual compra eram as cotações | Nome e prazo na tela, na impressão e na planilha (**B1853**) |
| O comprador abria **+ Nova OS** sem número | O próximo número já vem (**B1854**) |
| *Número de OS já existe* | A frase diz o próximo livre (**B1855**) |

### Por baixo do capô
- O recebido da lista inteira vem de uma consulta só. A solicitação guarda o pedido, e a conferência de "já virou pedido" é feita na gravação: dois
  cliques ao mesmo tempo dão um pedido só. A coluna nova nasce sozinha no primeiro início do servidor.

### As regras, com o cenário exato
1. **Recebido.** Pedido de 100 kg com 40 recebidos → *40 de 100 kg*. Com itens em kg e em pç: *1 de 3 itens (1 em parte)*. Sem item de material: *-*.
2. **Gerar pedido.** Compras → **Solicitações de Compra**, numa aprovada, o carrinho **Gerar pedido**. No alto do pedido: *"Itens da solicitação #12
   (Engenharia): escolha o fornecedor, confira e clique em Salvar pedido — nada foi gravado ainda."*.
3. **Item sem material no cadastro.** Fica no quadro **Itens da solicitação que ainda não estão no pedido**; **Escolher material** busca pelo nome, e o
   **+** põe o material com a quantidade da solicitação. O que ficar no quadro não entra no pedido.
4. **Unidade diferente:** *"Confira a quantidade de Caneta azul: a solicitação pede 3 cx e o material é controlado em UN."*.
5. **Duas vezes não:** *"A solicitação #12 já virou o pedido 000090. Para gerar outro, cancele esse pedido antes."*. Cancelado o pedido, o botão volta.
6. **Duas pessoas decidindo:** a segunda recebe *"A solicitação #12 já está aprovada. Atualize a tela."*, e a lista se atualiza.
7. **Aviso ao receber** (Almoxarifado → Recebimentos → Novo Recebimento → Pedido de compra). Pendente: *"Este pedido ainda não foi aprovado pelo Compras.
   Você pode receber, mas avise o Compras."*. Recusado: *"Este pedido foi recusado na aprovação do Compras. Você pode receber, mas confirme com o Compras
   antes."*. Cancelado: *"Este pedido foi cancelado pelo Compras. Você pode receber, mas confirme com o Compras antes."*.
8. **Comparar cotações** do mesmo pedido: *"Pedido de cotação: Chapas de dezembro — prazo 30/12/2026"*, com *(Prazo vencido)* se passou.
9. **Número repetido:** *"Já existe uma OS com o número OS-012. O próximo número livre é OS-013."*; o campo passa para OS-013, a não ser que o número tenha
   sido digitado à mão.

### Roteiro de teste manual (≈8 min)
1. **Compras → Pedidos:** confira a coluna **Recebido** num pedido já recebido em parte; abra-o e confira item por item.
2. Peça um material de escritório; em **Compras → Solicitações de Compra**, aprove e clique no carrinho. Escolha o material que faltar, o fornecedor e
   **Salvar pedido**.
3. Volte às solicitações: o pedido aparece embaixo da decisão, sem o carrinho. Cancele o pedido: o carrinho volta.
4. **Almoxarifado → Recebimentos → Novo Recebimento → Pedido de compra:** escolha um pedido *Pendente* e um *Aprovado*. O aviso só aparece no primeiro.
5. **Cotações:** compare duas do mesmo pedido de cotação; **Imprimir** e **Exportar Excel** (folha *Cotações*, duas últimas colunas).
6. Com um usuário que só tem Compras: pedido novo → **+ Nova OS**. O número vem preenchido.

### O que a etapa NÃO cobre
- O **Recebido** não vai no Excel da lista *(valeu até a Etapa 378, que o pôs no fim do Excel — B1879)*. O aviso aparece ao criar o recebimento, não nos já criados. O pedido *Enviado* sem aprovação não avisa.
- Pedido cancelado que volta a valer depois de a solicitação gerar outro fica sem a ligação.
- Nenhum clique foi dado: as regras foram provadas pela rota (15 cenários), pelo servidor de verdade (4) e por testes de tela (13). 23 sabotagens, todas
  vermelhas. **Não foram vistos** o quadro dos itens no celular nem a folha impressa.

Commits: `10c95178`, `b49797ef`, `df922ffd`, `d20b362d` e o fechamento. Spec: `specs/modulo-compras/recebido-solicitacao-e-avisos/`.

## Etapa 367 — Pedido de cotação: um nome e um prazo para as cotações da mesma compra (2026-12-14)

**Em uma frase.** O comprador dá um nome e um prazo à compra que está cotando (*"Rolamentos do motor W22 — dezembro"*, prazo 20/12), liga a
ele as cotações que recebe e, na aba Cotações, filtra e compara as do pedido com um clique — sem marcar uma por uma. Nada é enviado ao
fornecedor (B150).

### O que há de novo (visível para o usuário)
- **Compras → Cotações → botão *Pedidos de cotação*:** tela nova com o formulário *Nome / Prazo / Observação* e a lista (nome, prazo, quantas
  cotações, observação; *Ver cotações*, *Editar*, *Excluir*). Prazo anterior a hoje ganha o selo **Prazo vencido**.
- **Formulário da cotação:** campo *Pedido de cotação* (depois do *Status*), com *Nenhum* e os pedidos.
- **Aba Cotações:** seletor *Todos os pedidos de cotação*, coluna *Pedido de cotação* e, com um pedido escolhido, o botão **Comparar as
  cotações deste pedido**. *Nova Cotação* com o filtro ligado já nasce no pedido. O Excel da lista ganha a coluna no fim.

### Por baixo do capô
- Tabela nova de pedidos de cotação e a ligação na cotação; o filtro da lista de cotações por pedido; a exclusão só sem cotação ligada, feita
  de forma que uma ligação que chegue no meio vira recusa, nunca uma cotação apontando para nada.

### Antes → Agora
| Antes | Agora |
|---|---|
| As cotações da mesma compra ficavam soltas na lista | Ligadas a um pedido de cotação com nome e prazo |
| Para comparar, marcar de 2 a 6 cotações uma por uma | *Comparar as cotações deste pedido* abre todas de uma vez (até 6) |
| Nenhum prazo para receber os preços | Prazo no pedido, com o selo *Prazo vencido* |

### As regras, com o cenário exato
1. **Criar (RN-367.01).** Cotações → *Pedidos de cotação* → Nome *"Rolamentos W22"*, Prazo ontem → *Criar pedido de cotação* →
   *"Pedido de cotação criado"*; a linha mostra **Prazo vencido**. Nome vazio → *"Nome do pedido de cotação é obrigatório"*; o mesmo nome em
   maiúsculas → *"Já existe um pedido de cotação com o nome ROLAMENTOS W22"*.
2. **Prazo de hoje não vence (RN-367.05).** Editar → Prazo hoje → *Salvar alterações* → *"Pedido de cotação salvo"*, sem o selo.
3. **Ligar a cotação (RN-367.06).** *Ver cotações* → *Nova Cotação*: o campo *Pedido de cotação* já vem com *Rolamentos W22*; salve; a lista
   volta filtrada pelo pedido, com o nome na coluna.
4. **Comparar o pedido (RN-367.08).** Com uma cotação só, o botão *Comparar as cotações deste pedido* fica cinza e diz *"O pedido precisa de
   pelo menos 2 cotações para comparar"*. Com duas ou mais, abre a tela Comparar cotações com todas (mesmo com o filtro *Rejeitado* ligado).
   Com 8, abre 6 e avisa *"O pedido tem 8 cotações; a comparação abriu as 6 mais recentes. Para escolher outras, marque-as na lista e use
   "Comparar cotações"."*
5. **Excluir (RN-367.04).** *Excluir* do pedido com 2 cotações → confirme *"Excluir o pedido de cotação Rolamentos W22?"* → *"O pedido de
   cotação Rolamentos W22 tem 2 cotações ligadas — tire o pedido das cotações antes de excluir"*; nada muda. Troque as duas para *Nenhum* e
   exclua → *"Pedido de cotação excluído"*.

### Roteiro de teste manual (clicável)
1. Login → **Compras → Cotações** → botão **Pedidos de cotação** → crie *"Teste W22"* com prazo de ontem → confira o selo **Prazo vencido**.
2. **Ver cotações** da linha → **Nova Cotação** → número, fornecedor, um item → salvar; repita para uma segunda cotação (outro fornecedor).
3. Na aba filtrada, confira a coluna *Pedido de cotação* e clique **Comparar as cotações deste pedido** → a tela de comparação abre com as duas.
4. Volte a **Pedidos de cotação** → **Excluir** *"Teste W22"* → a recusa com *"tem 2 cotações ligadas"*.
5. Abra cada cotação, troque *Pedido de cotação* para *Nenhum*, salve; exclua o pedido → *"Pedido de cotação excluído"*.

### O que a etapa NÃO cobre
- Nada é enviado ao fornecedor (e-mail, portal, convite) e não há registro de quem aprova (B150).
- A cotação que já gerou pedido de compra não se edita — então não entra num pedido de cotação depois (nem sai dele sem excluir o pedido de
  compra).
- Sem item novo no menu lateral: a tela abre pelo botão da aba Cotações.
- Nome repetido com acento e corrida de duas pessoas: G (367).

## Etapa 361 — Dias de uso do EPI no cadastro do material (2026-12-14)

**Em uma frase.** O material EPI ganha, em **Compras → Materiais**, o campo **Dias de uso do EPI** — em quantos dias o EPI entregue deve ser
trocado; o Almoxarifado usa esse prazo na ficha do colaborador (data de troca) e na central de alertas (B148).

### O que há de novo (visível para o usuário)
- **Compras → Materiais → editar um EPI:** *Dias de uso do EPI* depois da *Validade do CA*, com a frase *"Dias de uso: em quantos dias o EPI
  entregue deve ser trocado. A ficha do colaborador mostra a data de troca e a central de alertas avisa quando ela chega. Vazio, sem prazo de
  troca."* Material que não é EPI não mostra o campo.
- **Almoxarifado → Materiais → Ver** de um EPI: o campo aparece, só para leitura.

### Por baixo do capô
- O cadastro grava o prazo (1 a 3650; fora disso *"Dados inválidos — epi_dias_uso: Dias de uso do EPI deve ser um número inteiro entre 1 e
  3650"*); quem abriu o cadastro antes de outra pessoa mudar o prazo recebe o aviso de campo mudado por outro, como nos outros campos.

### Antes → Agora
| Antes | Agora |
|---|---|
| O EPI não tinha prazo de troca | *Dias de uso do EPI* no cadastro (opcional) |
| A ficha do colaborador não dizia quando trocar | Data de troca por entrega, quando o EPI tem os dias (Almoxarifado) |

### Roteiro de teste manual (clicável)
O roteiro completo, com as frases, está em `docs/almoxarifado-novidades-por-etapa.md`, Etapa 361.

### O que a etapa NÃO cobre
- O prazo é por material, não por colaborador ou por função; mudar o prazo não muda as entregas já feitas (B1784 de lá).

## Etapa 351 — Número de série e número de controle obrigatórios na ferramenta nova (2026-12-14)

**Em uma frase.** A pergunta do pedido de 12/11 (*"número de série do equipamento e nosso número de controle (etiqueta) — campos
obrigatórios"*) foi respondida pelo André: na **ferramenta nova** os dois passam a ser obrigatórios; as já cadastradas sem série continuam
aparecendo, com aviso para completar. O cadastro da ferramenta continua no **Almoxarifado → Ferramentas** (B146).

### O que há de novo (visível para o usuário)
- **Almoxarifado → Ferramentas → Nova ferramenta:** *Número de série* com asterisco; sem ele, *"Informe o número de série da ferramenta"*.
  O campo do código diz *"Código de patrimônio (nº de controle da etiqueta)"*.
- Na lista, a ferramenta sem série mostra o selo **Completar**, uma faixa conta quantas são e a caixa **Sem número de série** mostra só elas.

### Por baixo do capô
- O servidor recusa a ferramenta nova sem série e não deixa apagar a série gravada; a antiga sem série edita sem ela.

### Antes → Agora
| Antes | Agora |
|---|---|
| Número de série opcional | Obrigatório na ferramenta nova; a gravada não se apaga |
| Nada dizia qual era o número de controle | *Código de patrimônio (nº de controle da etiqueta)* |
| Ferramenta sem série aparecia com "—" | Selo **Completar**, faixa com a contagem e filtro *Sem número de série* |

### Roteiro de teste manual (clicável)
O roteiro completo, com as frases, está em `docs/almoxarifado-novidades-por-etapa.md`, Etapa 351.

### O que a etapa NÃO cobre
- O cadastro da ferramenta não mudou de lugar (continua no Almoxarifado); sem campo novo de número de controle; série sem unicidade (B146).

## Etapa 350 — A planilha de importação do pedido aceita unidade de compra e peso (2026-12-14)

**Em uma frase.** Até aqui o pedido que vinha da **planilha** nascia sempre com a unidade de compra adivinhada pela unidade do estoque e,
em peça ou metro, sem peso — mesmo quando a planilha do comprador já dizia que a chapa foi comprada em quilos ou trazia o peso. Agora a
planilha pode ter duas colunas a mais, **Unidade de compra** e **Peso**: preenchidas, o pedido nasce com elas, conferidas como na tela;
vazias, nada muda.

### O que há de novo (visível para o usuário)
- **Compras → Pedidos → Novo Pedido → Importar planilha:** a planilha aceita as colunas **Unidade de compra** (kg, pç ou m) e **Peso** (peso total do
  item, em kg). Os nomes podem vir em maiúscula ou minúscula.
- Linha com valor que não dá para entender, ou em pç/m **sem** peso, aparece em **Linhas ignoradas** com o motivo; as outras linhas do
  mesmo pedido entram.

### Por baixo do capô
- A mesma regra da tela: pç e m exigem o peso; em kg o peso é a própria quantidade.
- O pedido importado em kg de um material contado em peça, com *Peso Unitário* no cadastro, já chega convertido no recebimento (Etapa 349).
- A cotação não mudou (B145).

### Antes → Agora
| Antes | Agora |
|---|---|
| Chapa (estoque PC) importada com `Unidade de compra` **kg**: nascia em **pç**, sem peso | Nasce em **kg** (peso = quantidade) e o recebimento converte pelo peso |
| Parafuso importado com `Unidade de compra` **pç** e `Peso` **9,2**: a coluna era ignorada, peso vazio | Nasce em **pç** com **9,2 kg** |
| Linha em **pç** sem peso: entrava sem peso (cobrado só ao salvar pela tela) | Vai para *Linhas ignoradas*: *"unidade de compra pç sem peso — informe o peso total (kg) na coluna Peso"* |
| Planilha sem as colunas | Igual: unidade sugerida pela do estoque, peso não exigido |

### As regras, com o cenário exato
- **Nomes de coluna aceitos** (maiúscula ou minúscula tanto faz): *Unidade de compra*, *Unidade compra*, *unidade_compra*, *Un compra*,
  *Un. compra*, *Unid compra*, *Unid. compra*; *Peso*, *Peso total*, *peso_total*, *Peso (kg)*, *Peso total (kg)*, *Peso kg*. A coluna
  *Unidade* (a do estoque, que o *Exportar Excel* traz) **não** é lida como unidade de compra.
- **Valores:** kg; pç, pc, peça, peças; m, mt, metro, metros. Peso maior que zero: `12,5`, `12.5`, `1.500` (mil e quinhentos), `12,5 kg`.
- **pç com peso 9,2** → o item nasce em pç com 9,2 kg. **kg com peso 999 e quantidade 12** → nasce em kg com peso 12 (o da célula, válido, é ignorado,
  como na tela).
- **pç sem peso** → *Linhas ignoradas*: *"unidade de compra pç sem peso — informe o peso total (kg) na coluna Peso"* (em metro: *"unidade de
  compra m sem peso — …"*).
- **Unidade "caixa"** → *"unidade de compra não reconhecida: "caixa" (use kg, pç ou m)"*. **Unidade "un"** → a mesma mensagem com "un".
- **Peso "abc", 0 ou -2** → *"peso não reconhecido: "abc" (informe o peso total em kg, maior que zero)"*.
- **Unidade vazia e peso 6,5** num material em PC → nasce em pç (sugerida) com 6,5 kg.
- Antes da unidade e do peso continuam valendo, nessa ordem: sem código, quantidade inválida, material não encontrado, fornecedor não
  encontrado.

### Roteiro de teste manual (clicável)
1. Monte uma planilha com as colunas **Pedido**, **CNPJ**, **Código**, **Quantidade**, **Preço**, **Unidade de compra**, **Peso**:
   - linha 1: um material em PC, quantidade 4, unidade **pç**, peso **9,2**;
   - linha 2: um material em PC com *Peso Unitário* 7 no cadastro, quantidade **350**, unidade **kg**;
   - linha 3: um material em PC, unidade **pç**, peso vazio;
   - linha 4: unidade **caixa**.
2. **Compras → Pedidos → Novo Pedido** (`/compras/pedidos/novo`) → botão **Importar planilha** (no alto, à direita) → escolha o arquivo.
3. Confira: 1 pedido importado; em *Linhas ignoradas*, a linha 3 com *"unidade de compra pç sem peso — …"* e a linha 4 com *"unidade de
   compra não reconhecida: "caixa" (use kg, pç ou m)"*.
4. Abra o pedido: linha 1 em **pç** com **9,2** kg; linha 2 em **kg** com **350** kg.
5. **Almoxarifado → Recebimentos → Novo Recebimento → Por Pedido de Compra** → o pedido: a chapa vem com **50** e o aviso da conversão.

### O que a etapa NÃO cobre
- A **cotação** continua sem unidade de compra e peso próprios (resposta da D-339).
- O **Exportar Excel** da aba Pedidos não ganhou as colunas (B145, (5)).
- A tela de importação não mostra modelo nem lista de colunas; os nomes aceitos estão aqui e no manual.


## Etapa 349 — O recebimento sugere a quantidade convertida pelo peso e avisa par, caixa e litro comprados em pç (2026-12-14)

**Em uma frase.** Desde a Etapa 338 o recebimento **avisava** que a chapa contada em peças tinha sido comprada em quilos, mas deixava a
conta para quem recebe — e, quando a pessoa digitava a quantidade certa em quilos para uma barra comprada em peças, o sistema recusava por
"passar do saldo do pedido". Agora a linha já vem com a quantidade **convertida pelo peso**, o aviso diz de onde veio a conta, o salvar
aceita e o pedido de compra fecha quando chega tudo. E o item contado em **par, caixa, litro** (e outras unidades que não são peça)
comprado em pç passa a avisar.

### O que há de novo (visível para o usuário)
- **Almoxarifado → Recebimentos → Novo Recebimento → Por Pedido de Compra:** na linha do item comprado em outra unidade, o campo de
  quantidade já vem com a conta feita (ex.: **50** para a chapa em PC comprada em 350 kg com 7 kg por peça no cadastro), e o aviso laranja
  diz: *"Comprado em kg (350 kg) — o estoque conta em PC: a quantidade sugerida foi convertida pelo peso (7 kg por PC no cadastro do
  material). Confira antes de salvar."*. O número pode ser trocado antes de salvar.
- Material em **PAR, CX, L** e outras unidades que não são peça, comprado em **pç**, passa a mostrar o aviso de unidade.
- Sem peso para converter (cadastro sem *Peso Unitário* ou item sem peso), o aviso é o de antes e o campo continua o saldo do pedido.

### Por baixo do capô
- A conta mora num lugar só: quilos por unidade de compra ÷ quilos por unidade do estoque (B144).
- O pedido continua contando na unidade em que foi comprado: entraram 50 peças de 7 kg → o pedido registra 350 kg recebidos e fecha. O
  estorno da entrada desconta os 350 kg e o pedido reabre.
- O preço que o recebimento herda do pedido vira por unidade do estoque (R$ 10/kg → R$ 70/peça).

### Antes → Agora
| Antes | Agora |
|---|---|
| Chapa em PC comprada em 350 kg: o campo vinha com **350** e o aviso mandava conferir | O campo vem com **50** (7 kg/PC no cadastro) e o aviso diz a conta |
| Barra em KG comprada em 12 pç / 480,5 kg: digitar 480,5 era recusado (*"maior que o saldo do pedido (12)"*) | O campo vem com **480,5** e o salvar aceita |
| Entraram 50 peças da chapa: o pedido ficava com 300 "kg" a receber, para sempre | O pedido registra 350 kg recebidos e fecha |
| Luva em PAR comprada em pç: sem aviso | Avisa (e converte se houver peso no pedido e no cadastro) |
| — | Sem peso, nada muda: só o aviso da 338 |

### As regras, com o cenário exato
- **Chapa (estoque PC, Peso Unitário 7 kg) comprada em 350 kg** → campo **50**; aviso *"Comprado em kg (350 kg) — o estoque conta em PC: a
  quantidade sugerida foi convertida pelo peso (7 kg por PC no cadastro do material). Confira antes de salvar."*. Digitar **51** e salvar →
  *"Quantidade recebida (51) maior que o saldo do pedido (50) para o material ⟨código⟩ — a autorização de excedente é de Compras ou do
  Administrador"*. Com **50** → registra; processada a nota, o pedido fica *Recebido*.
- **Barra (estoque KG) comprada em 12 pç com 480,5 kg** → campo **480,5**; aviso *"Comprado em pç (12 pç, 480,5 kg) — o estoque conta em KG:
  a quantidade sugerida foi convertida pelo peso (480,5 kg no pedido). Confira antes de salvar."*. Recebendo 120,125 kg, o pedido baixa 3 pç
  e a linha seguinte sugere 360,375.
- **Luva (estoque PAR, 1 kg por par) comprada em 10 pç com 5 kg** → campo **5**; aviso *"… a quantidade sugerida foi convertida pelo peso (5
  kg no pedido, 1 kg por PAR no cadastro do material). Confira antes de salvar."*.
- **Peça arredonda para cima:** 350 kg a 7,3 kg/PC → **48**.
- **Chapa sem Peso Unitário no cadastro, comprada em 70 kg** → campo **70** e o aviso de antes: *"Comprado em kg (70 kg) — o estoque conta em
  PC: confira a quantidade em PC antes de salvar."*.
- **Parafuso em UN comprado em pç** → sem aviso, sem conversão (UN, UND, PC, PÇ, PCS, PEÇA contam como peça).

### Roteiro de teste manual (clicável)
1. **Compras → Materiais**: um material em **PC** com *Peso Unitário (kg)* **7**; outro em **KG**; outro em **PAR**.
2. **Compras → Pedidos → Novo**: o PC com *Unidade de compra* **kg**, quantidade **350**; o KG em **pç**, quantidade **12**, *Peso total*
   **480,5**; o PAR em **pç** com peso. Salve e aprove.
3. **Almoxarifado → Recebimentos** (`/almoxarifado/recebimentos`) → **Novo Recebimento** → *Forma de recebimento*: **Por Pedido de
   Compra** → escolha o pedido.
4. Confira: PC com **50** e o aviso com *7 kg por PC no cadastro do material*; KG com **480,5** e *480,5 kg no pedido*; PAR com o aviso.
5. Troque o 50 por 51 e clique em **Registrar Recebimento**: recusa de excedente. Volte para 50 e registre.
6. Leve o recebimento até **Processar**: o estoque do PC sobe 50 e, em **Compras → Pedidos**, o pedido fica *Recebido*.

### O que a etapa NÃO cobre
- Sem *Peso Unitário* no cadastro (ou sem peso no item em pç/m), não há conversão: só o aviso (decisão do André).
- O recebimento **por nota fiscal**, sem pedido, não converte (não há unidade de compra).
- Recebimento criado **antes** desta etapa numa linha convertida guarda a esperada antiga (B144, limites).
- A planilha de importação ainda não tem colunas de unidade de compra e peso (D-339, próxima etapa) — feito na Etapa 350.


## Etapa 339 — O pedido gerado da cotação e o importado de planilha nascem com a unidade de compra (2026-12-12)

**Em uma frase.** Desde que o pedido passou a ter **unidade de compra** (kg, pç, m) e **peso total**, só o pedido feito pela tela seguia a
regra; o pedido criado pelo botão **Gerar pedido** da cotação e o que vinha da **planilha** nasciam no jeito antigo — sem unidade de compra,
com o peso opcional para sempre e o documento com *Peso Un (kg)*. Agora os dois nascem com a unidade de compra sugerida pela unidade do
material, como o item novo da tela, e o peso passa a ser pedido quando alguém salva o pedido.

### O que há de novo (visível para o usuário)
- **Compras → Cotações → Gerar pedido** e **Compras → Pedidos → Importar planilha**: cada item do pedido criado já aparece com a
  *Unidade de compra* preenchida — **kg** para material em KG (com o *Peso total* igual à quantidade, travado), **m** para material em
  M/MT/METRO, **pç** para os outros (UN, PC, CX, PAR…).
- Em **pç** ou **m** o *Peso total (kg)* vem **vazio** (a cotação e a planilha não trazem peso): o campo fica vermelho e salvar pede o peso
  com *"Itens sem peso: ⟨códigos⟩ — informe o peso total (kg) de cada item."*.
- O **documento** do pedido gerado sai com a coluna **Peso (kg)** e *—* onde o peso ainda não foi informado.

### Por baixo do capô
- O *Gerar pedido* e a importação deixaram de ser recusados por falta de peso: só esses dois caminhos têm a isenção, passada pelo próprio
  sistema; o salvar da tela continua exigindo o peso (B143).
- A unidade sugerida é a mesma régua do aviso de unidade do recebimento: por isso o pedido gerado **não** mostra aquele aviso ao nascer.

### Antes → Agora
| Antes | Agora |
|---|---|
| Pedido gerado da cotação: itens sem unidade de compra (*UN (antiga)* na lista) e peso opcional | Itens com a unidade sugerida (kg, pç ou m); em pç/m o peso é pedido ao salvar |
| Pedido importado de planilha: idem | Idem — nenhuma linha é recusada por falta de peso na importação |
| Documento do pedido gerado com *Peso Un (kg)* (o peso unitário do material) | Documento com *Peso (kg)* (o peso total do item) e *—* no peso vazio |
| — | Aprovar pela lista continua sem exigir o peso; informar o peso depois, sem trocar a unidade, **não** devolve o aprovado para aprovação |

### As regras, com o cenário exato
- **Cotação com chapa (KG) 35,5 a R$ 8,00, tubo (PC) 4, cabo (M) 6, parafuso (UN) 2 → Gerar pedido** → o pedido abre com *kg* (peso 35,5
  travado), *pç*, *m* e *pç*; os três últimos com o peso vazio e vermelhos.
- **No mesmo pedido, clicar em Salvar sem os pesos** → *"Itens sem peso: ⟨código do tubo⟩, ⟨código do cabo⟩, ⟨código do parafuso⟩ — informe o
  peso total (kg) de cada item."*; nada é gravado. **Com os pesos** → salva.
- **Planilha com quatro linhas (KG, PC, M, CX)** → *Importar* cria o pedido com *kg* (peso = quantidade), *pç*, *m* e *pç*; nenhuma linha
  em *Linhas ignoradas*.
- **Pedido novo pela tela, item em pç sem peso** → continua recusado com a mesma frase (nada mudou na tela).
- **Pedido gerado, aprovado pela lista e depois salvo com o peso, sem trocar a unidade** → continua *Aprovado* (não volta para aprovação).
- **Pedido gerado no Recebimento do almoxarifado** → sem aviso de unidade (a sugerida é da mesma família do estoque).

### Roteiro de teste manual (clicável)
1. **Compras → Materiais**: tenha um material em **KG** e outro em **PC**.
2. **Compras → Cotações → Nova**: um fornecedor ativo, os dois materiais (ex.: 10 kg e 4 peças), salve.
3. Na lista de cotações, clique em **Gerar pedido** (carrinho). A tela *"Editar pedido de compra"* abre.
4. Confira: o material KG com *Unidade de compra* **kg** e o *Peso total* = 10 (travado); o PC com **pç** e o peso vazio, em vermelho.
5. Clique em **Salvar pedido**: aparece *"Itens sem peso: ⟨código do PC⟩ — informe o peso total (kg) de cada item."*.
6. Digite o peso do PC (ex.: 18,5) e salve: grava. Abra o documento (**Imprimir**): coluna *Peso (kg)*.
7. **Compras → Pedidos → Novo → Importar planilha** com as mesmas colunas do *Exportar Excel* (código, quantidade, fornecedor): o pedido
   importado mostra as unidades sugeridas do mesmo jeito.

### O que a etapa NÃO cobre
- A **cotação** continua sem unidade de compra e peso próprios (D-339): se o fornecedor cotou em kg um material contado em peça, o
  comprador troca a unidade no pedido gerado.
- A **planilha** não tem coluna de unidade de compra nem de peso (D-339) — feito na Etapa 350.
- O **recebimento** continua sem converter kg/m para a unidade do estoque (D-330).
- Pedidos gerados ou importados **antes** desta etapa continuam no jeito antigo (não foram migrados).

## Etapa 338 — O recebimento avisa quando o item foi comprado numa unidade diferente da do estoque (2026-12-12)

**Em uma frase.** Desde que o pedido passou a ter **unidade de compra** (kg, pç, m), uma chapa estocada em **peça** e comprada em **350 kg**
aparecia no recebimento como *350 a receber*, sem nada dizendo que o número era em quilo — quem confere podia dar entrada de 350 peças.
Agora a linha avisa, em laranja, que foi comprada em outra unidade e pede para conferir a quantidade na unidade do estoque.

### O que há de novo (visível para o usuário)
- **Almoxarifado → Recebimentos → Novo Recebimento → Forma de recebimento: Por Pedido de Compra → escolher o pedido**: na linha do item
  comprado em outra unidade aparece, abaixo do código e do saldo, *"Comprado em kg (350 kg) — o estoque conta em PC: confira a quantidade em
  PC antes de salvar."* (pç ou m com peso: *"Comprado em pç (12 pç, 480,5 kg) — o estoque conta em KG: confira a quantidade em KG antes de
  salvar."*).
- O aviso **não bloqueia** (o botão *Registrar Recebimento* continua) e **não converte** (a quantidade sugerida continua a de antes).

### Por baixo do capô
- A lista de itens do pedido no recebimento passa a trazer a unidade de compra, o peso total, a unidade do estoque do material e se as duas
  são diferentes. Quem decide é o servidor; a tela só mostra.
- "Diferente" é pela **família** da unidade: quilo (KG), metro (M, MT, METRO) ou "peça" (todas as outras). Item deixado na unidade que o
  pedido sugere nunca avisa (B142).
- O preço continua **fora** dessa lista (quem só recebe material não vê o preço do pedido).

### Antes → Agora
| Antes | Agora |
|---|---|
| Chapa PC comprada em 350 kg: a linha dizia só *Saldo pendente: 350* e *PC* ao lado do campo | A linha avisa *"Comprado em kg (350 kg) — o estoque conta em PC: confira a quantidade em PC antes de salvar."* |
| Nada indicava o peso do item comprado por peça ou metro | O aviso traz a quantidade e o peso da compra (*"12 pç, 480,5 kg"*) |
| — | Item deixado na unidade sugerida (UN em pç, KG em kg) e pedido antigo continuam sem aviso |

### As regras, com o cenário exato
- **Material com unidade *PC*, pedido aprovado com 350 em *kg*** → no recebimento, a linha mostra *"Comprado em kg (350 kg) — o estoque conta
  em PC: confira a quantidade em PC antes de salvar."*; o campo vem com 350 (o saldo) e o botão continua habilitado.
- **Material *KG*, pedido com 12 em *pç* e peso 480,5** → *"Comprado em pç (12 pç, 480,5 kg) — o estoque conta em KG: confira a quantidade
  em KG antes de salvar."*
- **Já recebidos 50 dos 350 kg** → o campo vem com 300 (o que falta); o aviso continua falando de 350 kg (o que foi comprado).
- **Material *UN* em *pç*, *PC* em *pç*, *KG* em *kg*, *MT* em *m*, *PAR* em *pç*** → sem aviso.
- **Pedido antigo, de cotação ou importado de planilha (sem unidade de compra)** → sem aviso.
- **O material mudou de unidade depois do pedido** (era PC, passou a KG; comprado em kg) → sem aviso: vale a unidade do material agora.
- Nenhuma recusa nova; nenhuma mensagem de erro nova.

### Roteiro de teste manual (clicável)
1. **Compras → Materiais**: um material com unidade **PC** (ex.: uma chapa).
2. **Compras → Pedidos → Novo**: inclua a chapa, troque a *Unidade de compra* para **kg**, quantidade **350**; salve e aprove.
3. **Almoxarifado → Recebimentos → Novo Recebimento**; *Forma de recebimento*: **Por Pedido de Compra**; escolha o pedido.
4. Confira, na linha da chapa: *"Comprado em kg (350 kg) — o estoque conta em PC: confira a quantidade em PC antes de salvar."*
5. Num item com unidade **UN** comprado em **pç**, no mesmo pedido: nenhum aviso.
6. Digite a quantidade em peças e clique *Registrar Recebimento*: registra normalmente (o aviso não bloqueia).

### O que a etapa NÃO cobre
- **Não converte** kg ou metro para a unidade do estoque (D-330, depende de resposta): o almoxarife digita a quantidade na unidade do estoque.
- Material em **par, caixa, litro, rolo** etc. comprado em **pç** não avisa (pç é tratado como "uma unidade do estoque") — D-338.
- O recebimento **por nota fiscal** (materiais avulsos, sem pedido) não tem linha de pedido e não avisa.
- A unidade que aparece **ao lado do campo** continua a gravada na linha do pedido (a do dia do pedido).

## Etapa 337 — A requisição do departamento recebe a nota nova mesmo com outro lote bloqueado (2026-12-12)

**Em uma frase.** Quando uma nota de um item dividido chegava num **lote bloqueado** (por exemplo, sem o certificado), as peças ficavam
reservadas para o departamento; se depois chegasse outra nota do mesmo material num lote **bom**, a requisição do departamento que esperava
continuava esperando e as peças boas viravam mais reserva do departamento — agora a requisição recebe o que a nota nova trouxe, e o mesmo vale
para o **Ajustar** da separação.

### O que há de novo (visível para o usuário)
- **Almoxarifado → Recebimentos → processar** a nota de um item dividido com um departamento, quando outra nota do mesmo material está num
  lote bloqueado: a requisição do departamento que esperava passa a **Totalmente** (ou **Parcialmente**) **Reservada** com as peças da nota
  nova; a reserva *"Departamento ⟨nome⟩"* da nota bloqueada continua.
- **Reservas → Ajustar** (de uma OS para o departamento), com outro lote do material bloqueado: a quantidade passada vai primeiro à
  requisição do departamento que esperava (a janela mostra que passou para a requisição), em vez de virar uma reserva nova do departamento.

### Por baixo do capô
- Na conta do que pode sair, as reservas do próprio departamento passam a contar como se estivessem no lote bloqueado (até o tamanho dele) —
  antes eram contadas duas vezes (uma como reserva e outra como lote bloqueado). Liberar o lote já fazia essa conta desde a etapa anterior;
  a fila da OS, desde novembro.
- A requisição continua recebendo no máximo o que **a nota** trouxe fora de lote bloqueado — nunca peça de outra entrada.
- A reserva da requisição leva a nota de origem: o estorno da nota a solta e a requisição volta a esperar (B141).

### Antes → Agora
| Antes | Agora |
|---|---|
| Nota nova boa + reserva do departamento em lote bloqueado → a requisição do departamento continuava esperando | A requisição recebe o que a nota nova trouxe |
| As peças boas viravam mais reserva do departamento (8 em vez de 4) | A reserva do departamento fica só com o que está no lote bloqueado |
| **Ajustar** da OS para o departamento virava reserva nova, com a requisição esperando | A requisição do departamento leva primeiro |

### As regras, com o cenário exato
- **Pedido dividido: *Pintura* 8, material com controle de lote e de certificado. Requisição da *Pintura* de 4 aprovada (espera). Nota 1 de
  4 no lote *L1* (nasce bloqueado, sem certificado) → *Departamento Pintura* 4; a requisição continua esperando. Nota 2 de 4 no lote *L2*
  (bom)** → a requisição fica **Totalmente Reservada** com 4 (reserva *"Reserva na chegada do recebimento ⟨REC⟩ — requisição ⟨REQ⟩"*); a
  *Departamento Pintura* continua 4 (a da nota 1). Antes: requisição 0 e *Departamento Pintura* 8.
- **O mesmo, com 10 de uma Entrada avulsa no estoque e a nota 2 trazendo 2 no *L2* (bom) e 2 no *L1* (bloqueado)** → a requisição fica com
  **2** (*Parcialmente Reservada*): só o que a nota trouxe fora do lote bloqueado; a *Pintura* fica com 4 + 2.
- **Pedido dividido OS 4 / *Pintura* 4; a requisição da *Pintura* de 4 aprovada antes; uma nota com 4 no *L1* (bloqueado) e 4 no *L2* (bom)**
  → a OS fica com 4 e a *Pintura* com 4; a requisição espera. **Reservas → Ajustar** a reserva da OS: 4 para a *Pintura*, motivo → a
  requisição fica **Totalmente Reservada**; nenhuma reserva nova da *Pintura* (ela continua 4); a da OS sai.
- **A reserva da *Solda* sobre o lote bloqueado não conta para a *Pintura*** (pedido *Solda* 4 / *Pintura* 4, nota 1 no *L1* vai para a
  Solda, nota 2 no *L2* bom) → a requisição da Pintura continua esperando e a *Departamento Pintura* fica com 4 (limite, B141 (3)).
- **Estornar a entrada da nota 2** do primeiro cenário → feito; a requisição volta a esperar; a *Departamento Pintura* da nota 1 continua.
- Nenhuma mensagem nova.

### Roteiro de teste manual (clicável)
1. **Compras → Materiais**: um material com *Controle de lote* e *Requer certificado*.
2. **Requisições → Nova**: departamento *Pintura*, o material, 4; aprove → *Aguard. Estoque* (ou *Aguard. Compra*).
3. **Compras → Pedidos → Novo**: um item de 8 desse material, *Dividir entre destinos*: *Pintura* 8. Aprove.
4. **Almoxarifado → Recebimentos**: receba e processe 4 no lote *L1*. **Reservas**: *Departamento Pintura* 4; o lote *L1* está bloqueado.
5. **Compras → Materiais**: desmarque *Requer certificado* (o próximo lote nasce liberado).
6. **Recebimentos**: receba e processe mais 4 no lote *L2*. **Requisições**: a da *Pintura* está **Totalmente Reservada**; **Reservas**:
   *Departamento Pintura* continua 4.

### O que a etapa NÃO cobre
- A reserva de **outro** departamento ou de uma OS sobre o lote bloqueado continua tirando da fila do departamento (o abono é só do próprio
  dono, como na aprovação e na OS) — B141 (3).
- A conta é por material, não por lote: com a reserva do departamento sobre o lote **bom** e o bloqueado sendo de outro, a fila pode levar
  o que a nota trouxe (o mesmo que levaria sem a regra) — B141 (4).

## Etapa 336 — A nota cujo material a requisição já reservou na aprovação pode ser estornada (2026-12-12)

**Em uma frase.** Quando a requisição de uma OS ou de um departamento era aprovada usando as peças que uma nota tinha trazido para essa OS ou
esse departamento, aquela nota não podia mais ser estornada (o sistema mandava liberar as reservas à mão); agora o estorno solta a reserva da
requisição sozinho — só a parte que veio daquela nota e só o que for preciso — e a requisição volta a esperar a compra.

### O que há de novo (visível para o usuário)
- **Movimentações → estornar a entrada da nota** de um item comprado para uma OS ou dividido com um departamento, depois que a requisição da
  OS/do departamento foi aprovada: o estorno é feito; antes era recusado com *"Não é possível estornar: o material está reservado para
  requisições (⟨REQ⟩) — libere as reservas antes de estornar"*.
- **Reservas** → a reserva da requisição sai com o motivo *"Estorno da entrada do recebimento ⟨REC⟩"*; a requisição volta para *Aguard.
  Compra* (ou *Aguard. Estoque*), ou fica *Parcialmente Reservada* se ainda tiver peças de outra origem.
- **Reservas** → a requisição aprovada com peças de **duas notas** (ou de uma nota e do estoque livre) aparece com **uma linha por origem**.

### Por baixo do capô
- Na aprovação, a reserva da requisição guarda de que nota veio cada parte: uma reserva por nota, e a parte do estoque livre sem nota.
- O estorno solta só a parte daquela nota, só o que falta para o estorno caber, e a refaz se o estorno não acontecer — como já fazia com a
  reserva feita na chegada da nota.
- As três formas de aprovar (aprovar, liberar por valor, aprovação automática) fazem igual e respondem como antes (B140).

### Antes → Agora
| Antes | Agora |
|---|---|
| Estornar a nota depois da aprovação da requisição da OS/do departamento era recusado | O estorno é feito e a reserva da requisição é solta |
| A requisição continuava reservada com peças que iam sair | Volta a esperar a compra (ou fica parcialmente reservada) |
| Uma reserva por item, sem saber de que nota veio | Uma reserva por nota de origem (e uma para o estoque livre) |

### As regras, com o cenário exato
- **Pedido dividido: *Pintura* 4. Nota de 4 → reserva *Departamento Pintura* 4. Requisição da *Pintura* de 4 aprovada → *Totalmente
  Reservada*.** Estornar a entrada da nota → feito; a reserva da requisição sai com *"Estorno da entrada do recebimento ⟨REC⟩"*; a requisição
  volta a *Aguard. Compra*; o material fica 0 / 0 reservado.
- **Pedido com a OS ⟨n⟩ no cabeçalho, 10. Nota de 10 → reserva da OS 10. Requisição da OS de 6 aprovada (a OS fica com 4).** Estornar → feito;
  a reserva da OS (4) e a da requisição (6) saem; a requisição volta a esperar.
- ***Pintura* 4 (nota A) + 2 de uma Entrada avulsa; requisição da *Pintura* de 6 aprovada** → **Reservas** mostra duas linhas da requisição: 4
  e 2. Estornar a nota A → sai a de 4, a de 2 fica; a requisição fica *Parcialmente Reservada*.
- ***Pintura* 4 (nota A), requisição de 4 aprovada, depois uma Entrada avulsa de 2** → estornar a nota A solta só 2 (o que falta para o
  estorno caber); a requisição fica com 2, *Parcialmente Reservada*.
- **Notas A (3) e B (5) para a *Pintura*; requisição de 6 aprovada** → duas reservas: 3 (A) e 3 (B); a *Pintura* fica com 2 (B).
- **A requisição da *Pintura* já separou** → o estorno é recusado com *"Não é possível estornar: o material está reservado para requisições
  (⟨REQ⟩) — libere as reservas antes de estornar"* (quem separou não perde a reserva).
- Nenhuma mensagem nova.

### Roteiro de teste manual (clicável)
1. **Compras → Pedidos → Novo**: um item de 4 de um material sem lote, *Dividir entre destinos*: *Pintura* 4. Aprove.
2. **Almoxarifado → Recebimentos**: receba e processe a nota de 4. **Reservas**: *Departamento Pintura* 4.
3. **Requisições → Nova**: departamento *Pintura*, o material, 4; aprove → **Totalmente Reservada**.
4. **Movimentações** → a entrada de compra da nota → **Estornar** (com motivo) → feito.
5. **Reservas**: a da requisição está **Liberada** com *"Estorno da entrada do recebimento ⟨REC⟩"*; **Requisições**: a da *Pintura* voltou a
   *Aguard. Compra*.

### O que a etapa NÃO cobre
- A requisição que **já separou** continua segurando a reserva: o estorno dela é recusado (regra antiga, de propósito).
- As requisições aprovadas **antes** desta etapa com a reserva da OS/do departamento continuam com a reserva sem nota — o estorno daquelas
  notas segue recusado; libere a reserva à mão (tela **Reservas**) e estorne.
- A **chegada** e o **Ajustar** ainda não contam a reserva do departamento sobre outro lote bloqueado (B139 (4)) — próxima etapa
  (**feito na Etapa 337, B141**).

## Etapa 335 — Liberar o lote bloqueado entrega a reserva da OS e a do departamento à requisição deles (2026-12-12)

**Em uma frase.** Quando o material de um item dividido entre OS e departamentos chega num **lote bloqueado** (por exemplo, sem o
certificado do fornecedor), ele fica reservado para a OS e para o departamento; agora, ao **liberar o lote**, a requisição da OS e a do
departamento que já esperavam recebem essas peças na hora — antes só a OS do pedido recebia, e a requisição do departamento ficava
esperando com o material liberado na prateleira.

### O que há de novo (visível para o usuário)
- **Lotes e Séries** → liberar um lote (anexar o certificado, *Mudar status* para *Ativo*, liberar o vencimento ou corrigir a validade): a
  requisição da OS de um destino do item e a requisição do departamento passam a **Totalmente** (ou **Parcialmente**) **Reservada** com as peças
  do lote; a mensagem *"⟨q⟩ ⟨un⟩ reservado(s) para quem esperava este material (⟨n⟩ requisição(ões))."* conta também essas.
- **Reservas** → a reserva *"Departamento ⟨nome⟩"* (e a da OS) diminui ou sai da lista de ativas com o motivo *"Reserva do departamento ⟨nome⟩
  passada à requisição do departamento na liberação do lote ⟨L⟩"* (*"Reserva da OS ⟨número⟩ passada à requisição da OS na liberação do lote
  ⟨L⟩"*); a requisição ganha a reserva *"Reserva na liberação do lote ⟨L⟩ — requisição ⟨REQ⟩"*.

### Por baixo do capô
- As **OS** vêm antes dos **departamentos** (a ordem da divisão do pedido), e o livre do lote é um teto só para todos: o departamento recebe
  o que as OS deixaram.
- O que a requisição não puder levar volta a ser reserva do mesmo destino, com a mesma nota; sem ninguém do destino esperando, a reserva não
  é tocada; a divisão gravada do item não muda.
- O resto do lote vai para as outras requisições, como antes; as peças que continuam reservadas para a OS ou o departamento não vão.
- Com **outro** lote do material ainda bloqueado, as reservas do departamento contam como se estivessem nele (como as da OS já contavam):
  a requisição do departamento recebe o que o lote liberado trouxe (B139).
- Tudo dentro do mesmo bloqueio por material que a liberação do lote já usa.

### Antes → Agora
| Antes | Agora |
|---|---|
| Liberar o lote passava à requisição só a reserva da OS do pedido | Passa também a da OS de cada destino do item dividido e a do departamento |
| A requisição do departamento continuava *Aguard. Estoque* com o lote liberado | Fica reservada com as peças do lote |
| Com outro lote ainda bloqueado, a requisição do departamento não recebia nada | Recebe o que o lote liberado trouxe |

### As regras, com o cenário exato
- **Item de 10 dividido em OS ⟨n⟩ 6 / *Pintura* 4; material com controle de lote e de certificado; requisição da OS (4) e da *Pintura* (3)
  esperando.** Nota de 10 no lote *L1* → o lote nasce **Bloqueado**; reserva da OS 6, reserva *Departamento Pintura* 4, as requisições sem
  nada. **Lotes e Séries → L1 → Mudar status → Ativo** → a requisição da OS fica com 4 e a da *Pintura* com 3 (*Totalmente Reservada*); a
  reserva da OS fica 2 e a da *Pintura* 1; a tela diz *"7 PC reservado(s) para quem esperava este material (2 requisição(ões))."*.
- **A requisição da *Solda* espera, a reserva é da *Pintura*** → a da *Solda* não recebe nada.
- **A *Pintura* foi desativada em Compras → Departamentos depois** → a requisição da *Pintura* recebe assim mesmo (vale o nome gravado).
- **OS 6 no *L1* e *Pintura* 4 no *L2* (mesma nota); as duas requisições esperam 4; o *L2* já está ativo; liberar o *L1* (6)** → OS 4,
  *Pintura* 2 (a OS primeiro; o lote é o teto).
- **OS 4 / *Pintura* 3 / estoque 3; a OS espera 2, a *Pintura* 1, uma requisição sem OS 5** → liberar o lote: 2, 1 e **3** para a sem OS (as
  reservas que ficaram — OS 2 e *Pintura* 2 — não vão para ela).
- **Ninguém da *Pintura* esperando** → a reserva da *Pintura* fica como estava (a requisição sem OS não a leva).
- **Duas notas da *Pintura* (4 no *L1*, 4 no *L2*, os dois bloqueados); a *Pintura* espera 4; liberar o *L1*** → a requisição fica com 4; a
  reserva da nota do *L2* continua.
- Nenhuma mensagem nova.

### Roteiro de teste manual (clicável)
1. Um material com **Controle por lote** e **Requer certificado** marcados (o lote nasce bloqueado sem o certificado), sem *Material crítico*.
2. **Requisições → Nova**: departamento *Pintura*, o material, 3; aprove → *Aguard. Estoque* (ou *Aguard. Compra*).
3. **Compras → Pedidos → Novo**: um item de 10 desse material, *Dividir entre destinos*: uma OS aberta 6 e *Pintura* 4. Aprove.
4. **Almoxarifado → Recebimentos**: receba e processe a nota de 10 no lote *L1*. **Reservas**: reserva da OS 6 e *Departamento Pintura* 4; a
   requisição continua esperando.
5. **Lotes e Séries** → o material → *L1* → **Anexar certificado** (ou *Mudar status* → *Ativo*) → a mensagem de quanto foi reservado.
6. **Requisições**: a da *Pintura* está **Totalmente Reservada**; **Reservas**: a *Departamento Pintura* ficou com 1.

### O que a etapa NÃO cobre
- O **estorno da nota** depois que a requisição usou a reserva da OS ou do departamento **na aprovação** (a reserva da requisição feita na
  aprovação não leva a marca da nota) — limite da B137, próxima etapa. A reserva feita **na liberação do lote** leva a marca e o estorno a
  acha.
- A **chegada** e o **Ajustar** continuam sem o abono do departamento quando outro lote do material está bloqueado (B139 (4)) (**feito
  na Etapa 337, B141**).
- A reserva de OS ou de departamento de **outra nota** (que não pôs peças no lote liberado) não é tocada.

## Etapa 334 — A inspeção e a não conformidade do item dividido seguem a divisão (2026-12-12)

**Em uma frase.** Quando o material de um item dividido entre OS e departamentos passa pela **inspeção**, o que a inspeção aprova (e o que a
não conformidade aceita depois) agora vai para os mesmos destinos da chegada direta — **a OS primeiro, depois o departamento, o resto livre** —,
em vez de ir todo para a fila geral (ou para a OS do pedido).

### O que há de novo (visível para o usuário)
- **Inspeções** → decidir um item de material crítico cujo pedido foi dividido (ex.: OS 6 / *Pintura* 4): ao aprovar, a tela **Reservas**
  mostra a reserva da OS e a reserva *"Departamento Pintura"*, como se a nota tivesse entrado sem inspeção. A requisição da OS ou da Pintura
  que já esperava recebe primeiro.
- A inspeção que aprova só uma parte e a **não conformidade que aceita o resto depois** continuam a mesma divisão: a NC completa o que
  faltou (ex.: inspeção 7/3 → OS 6 + Pintura 1; a NC aceita 3 → Pintura 4).
- A **nota seguinte** do mesmo item do pedido conta o que a inspeção liberou: não manda de novo para a OS o que ela já recebeu.

### Por baixo do capô
- A parte de cada liberação fica gravada no item do recebimento (como a da chegada desde a Etapa 332): o **estorno** da entrada inspecionada
  acha a reserva do departamento que a inspeção criou, e o **Ajustar** da Etapa 333 vale para essas reservas sem mudança.
- Tudo dentro do mesmo bloqueio por material que a inspeção e a NC já usam: uma aprovação de requisição ao mesmo tempo não pega o que está
  sendo dividido.
- O que ainda está **em inspeção** (não decidido) e o reprovado que a NC não aceitou **não contam** como entregue ao destino: a nota seguinte,
  sem inspeção, atende os destinos antes; a inspeção que libera depois continua de onde a divisão está (B138).

### Antes → Agora
| Antes | Agora |
|---|---|
| A inspeção aprovava o item dividido e tudo ia para a OS do pedido ou para a fila geral | Vai para as OS do item, depois para os departamentos, o resto livre — como a chegada direta |
| O departamento do item inspecionado ficava sem a reserva dele | Ganha a reserva *Departamento ⟨nome⟩* |
| A NC que aceitava o reprovado do item dividido mandava para a fila geral | Continua a divisão de onde a inspeção parou |
| A nota seguinte não contava a nota inspecionada e repetia a OS | Conta o que a inspeção e a NC liberaram |
| O estorno da entrada inspecionada não tinha reserva de departamento para soltar | Solta a reserva do departamento e a da OS que a inspeção criou |

### As regras, com o cenário exato
- **Pedido: um item de 15 dividido em OS ⟨n⟩ 6 / Pintura 4 / estoque 5; material crítico; requisição da OS (2) e uma sem OS (3) esperando.**
  Nota de 15 → tudo fica **em inspeção** (nada reservado). **Inspeção: aprovado 15** → a requisição da OS recebe 2, reserva da OS 4, reserva
  *Departamento Pintura* 4, a requisição sem OS recebe 3 (do estoque).
- **Item OS 6 / Pintura 4, nota de 10: aprovado 7, reprovado 3** → OS 6, Pintura 1; a NC aberta pela reprovação, decidida **Aceitar sob
  desvio** → Pintura 4.
- **Aprovado 0, reprovado 10; a NC aceita os 10** → OS 6, Pintura 4 (a divisão começa do zero).
- **1ª nota de 5 inspecionada e aprovada (OS 5); 2ª nota de 5 de material que não passa mais por inspeção** → OS 6, Pintura 4.
- **1ª nota de 5 ainda em inspeção; 2ª nota de 5 sem inspeção** → a 2ª vai para a OS (5); quando a 1ª é aprovada → OS 6, Pintura 4.
- **Departamento desativado, OS encerrada** → a parte deles vai para a fila geral (como na chegada).
- **Lote do item bloqueado** (sem certificado) → a parte do departamento e da OS fica reservada para eles; ninguém da fila geral leva peça de
  outra entrada no lugar; a resposta da inspeção avisa que o lote continua bloqueado, como já avisava.
- **Estorno da entrada inspecionada (aprovada inteira)** → solta a reserva da OS e a do departamento; se o estorno for recusado (o material já
  saiu), elas voltam como eram. A entrada com **reprovado** continua sem estorno (*"Esta entrada teve ⟨n⟩ ⟨un⟩ reprovado(s) na inspeção — o
  reprovado sai pela não conformidade; esta entrada não pode ser estornada"*).
- Nenhuma mensagem nova: a inspeção e a NC respondem como antes.

### Roteiro de teste manual (clicável)
1. **Configurações do Almoxarifado**: *Exigir inspeção para materiais críticos no recebimento* ligado. Um material marcado como **Material
   crítico**.
2. **Compras → Pedidos → Novo**: um item de 10 desse material, *Dividir entre destinos*: uma OS aberta 6 e *Pintura* 4. Aprove.
3. **Almoxarifado → Recebimentos**: receba e processe a nota de 10. **Reservas**: nada do material (está em inspeção).
4. **Inspeções**: decida o item com **aprovado 7, reprovado 3** (encaminhamento *Devolver*). **Reservas**: OS 6 e *Departamento Pintura* 1.
5. **Não conformidades**: a NC da inspeção → **Aceitar sob desvio**, com justificativa. **Reservas**: *Departamento Pintura* 1 e outra de 3.
6. **Reservas → Ajustar** numa delas: *Passar para* mostra a OS do item — o ajuste vale como na Etapa 333.

### O que a etapa NÃO cobre
- Liberar um **lote bloqueado** ainda não passa a reserva do departamento (nem a da OS de um destino) para a requisição dele — próxima etapa.
  **Feito na Etapa 335 (B139).**
- Retomar a distribuição da **chegada** de uma nota (só existe chamando o serviço por dentro) depois que a inspeção de outro item da mesma nota
  já reservou para a mesma OS/departamento: a retomada desconta também as reservas da inspeção (limite, B138).
- O estorno da nota depois que a requisição usou a reserva do departamento (limite da Etapa 333, B137).

## Etapa 333 — A requisição do departamento usa a reserva do departamento, e o Almoxarifado ajusta a separação (2026-12-12)

**Em uma frase.** A reserva que a chegada do item dividido criou para um departamento (Etapa 332) agora **serve** a esse departamento: a
requisição dele, ao ser aprovada, usa primeiro essa reserva; e o Almoxarifado pode **ajustar a separação na mão** — passar parte da reserva
de uma OS para um departamento (ou o contrário, ou para outra OS do mesmo item, ou devolver ao estoque), com motivo e registro.

### O que há de novo (visível para o usuário)
- **Aprovar** a requisição do departamento *Pintura* usa a reserva *"Departamento Pintura"* do material (as mais antigas primeiro) antes do
  estoque livre, como a requisição da OS já usava a reserva da OS. A requisição com OS **e** departamento usa primeiro a da OS.
- **Almoxarifado → Reservas**: nas reservas que a chegada criou para uma OS ou um departamento, um botão novo **Ajustar** (setas em
  círculo). A janela mostra o saldo, **Passar para** (as OS e os departamentos do mesmo item do pedido, e *Estoque (livre)*; o destino que
  não pode receber aparece apagado com o motivo), **Quantidade** (vem com o saldo) e **Motivo**.
- Se a OS ou o departamento de destino tem requisição **esperando** o material, ela recebe primeiro (*"Separação ajustada! 1 requisição
  recebeu o material."*); o resto vira a reserva do destino.
- O alerta *Reserva parada* da reserva do departamento diz de qual departamento é.

### Por baixo do capô
- O ajuste solta a quantidade da reserva de origem e cria a do destino com a **mesma nota** — tudo dentro do mesmo bloqueio por material que
  a aprovação e a chegada usam, então uma aprovação ao mesmo tempo não pega o que estava "no meio do caminho".
- A divisão gravada do item acompanha o ajuste: o **estorno da nota** solta também a reserva que o ajuste criou, e a **nota seguinte** do
  mesmo item repõe o destino que cedeu (o pedido continua mandando).
- Para o estoque, o ajuste só devolve ao livre (como **Liberar**): não entrega à fila e a nota seguinte não repõe.
- **Transferir** a reserva da OS que veio da divisão do pedido passa a ser recusado (use **Ajustar**): trocar a OS por fora deixava o estorno
  da nota sem achá-la.

### Antes → Agora
| Antes | Agora |
|---|---|
| A reserva do departamento contava como material preso para a própria requisição do departamento | A requisição do departamento usa a reserva do departamento na aprovação |
| Mudar a separação de um item dividido: liberar e torcer para a fila acertar | **Ajustar**: passa a quantidade de um destino a outro do mesmo item, com motivo |
| A requisição da OS aprovada antes não recebia o que o almoxarife soltava para a OS | Recebe primeiro, no ajuste |
| Transferir a reserva da OS da divisão trocava a OS e o estorno da nota não a achava | Recusado, com o caminho (Ajustar) |

### As regras, com o cenário exato
- **Reserva *Departamento Pintura* 10; requisição da Pintura (4) aprovada** → a requisição fica com 4 reservados; a da Pintura com 6.
  Requisição da *Solda* (ou sem departamento) → não toca a da Pintura (espera, se não há livre).
- **Pedido OS 3 / Pintura 3, nota de 6; requisição da OS e da Pintura (5)** → usa os 3 da OS e 2 da Pintura (fica 1).
- **Ajustar a reserva da Pintura (4): Passar para a OS do item, 2, motivo "a OS precisa antes"** → Pintura 2, OS +2; na reserva da Pintura
  fica o motivo *"Ajuste da separação: 2 para a OS ⟨n⟩ — a OS precisa antes"*.
- **Requisição da Pintura aprovada com 4 de 6 (espera 2); ajustar a da OS, 3 para a Pintura** → a requisição recebe 2 (fica Totalmente
  Reservada) e 1 vira reserva da Pintura.
- Recusas (mensagens literais):
  - quantidade acima do saldo → *"A quantidade (4,5) é maior que a reservada nesta reserva (4)."*
  - sem motivo → *"Informe o motivo do ajuste."*; quantidade vazia ou zero → *"Informe a quantidade a passar (maior que zero)."*
  - destino igual → *"A reserva ⟨id⟩ já é do departamento Pintura — escolha outro destino."*
  - OS ou departamento fora do item → *"O destino escolhido não é um dos destinos deste item no pedido de compra — escolha uma OS ou um
    departamento da divisão, ou o estoque."*
  - OS do destino encerrada → *"A OS ⟨n⟩ está encerrada (⟨situação⟩) — não recebe mais reserva."*
  - departamento desativado → *"O departamento ⟨nome⟩ está desativado — não recebe mais reserva."*
  - material de cliente para departamento → *"O material ⟨código⟩ é de cliente — não pode ficar reservado para um departamento."*
  - reserva já usada (convertida, liberada, consumida) → *"A reserva ⟨id⟩ não está mais ativa (⟨status⟩) — atualize a lista."*
  - reserva que não veio de uma nota para OS/departamento (manual comum, de requisição) → *"A reserva ⟨id⟩ não veio de uma nota de compra
    para uma OS ou departamento — use Transferir ou Liberar."*
  - item com duas linhas: passar mais do que veio da linha que tem o destino → *"Só ⟨x⟩ desta reserva veio de itens que têm ⟨destino⟩ na
    divisão do pedido — passe no máximo ⟨x⟩."*
  - livre do material negativo (material separado de outras requisições acima do livre) → *"O livre do material ⟨código⟩ está negativo
    (⟨x⟩): há mais material separado para requisições do que livre — entregue ou devolva o separado antes de ajustar."*
  - **Transferir** a reserva da OS da divisão → *"A reserva ⟨id⟩ é da OS ⟨n⟩ pela divisão do pedido de compra — use Ajustar para
    passá-la a outro destino do item."*
- Quem ajusta: **Administrador** e **Almoxarife** (os outros perfis: a tela barra antes de abrir; o servidor responde 403).

### Roteiro de teste manual (clicável)
1. Monte o cenário da Etapa 332: pedido com um item de 10 dividido em uma OS aberta 6 e *Pintura* 4; receba e processe a nota de 10.
2. **Almoxarifado → Reservas**: a reserva *"Departamento Pintura"* (4) tem o botão **Ajustar**. Clique: *Passar para* lista a OS e *Estoque
   (livre)*. Escolha a OS, quantidade 2, motivo "teste" → **Ajustar** → a da Pintura fica 2 e a OS ganha uma reserva de 2.
3. Tente de novo com quantidade 5 → a mensagem *"A quantidade (5) é maior que a reservada nesta reserva (2)."*
4. **Requisições → Nova**: departamento *Pintura*, o material, 2; aprove → ela fica **Totalmente Reservada** e a reserva da Pintura some da
   lista de ativas (foi usada).

### O que a etapa NÃO cobre
- O **estorno da nota depois que a requisição usou a reserva** do departamento: a reserva da requisição não leva a marca da nota (como a da OS
  desde sempre), e o estorno pode ser recusado por falta de disponível — B137 (limite).
- **Cancelar** a requisição que usou a reserva do departamento devolve o material ao **estoque livre**, não ao departamento (como a da OS).
- Liberar um **lote bloqueado** não passa sozinha a reserva do departamento (nem a da OS de um destino) para a requisição dele — B136.
  **Feito na Etapa 335 (B139).**
- Inspeção e não conformidade de item dividido continuam sem seguir a divisão — B136. **Feito na Etapa 334 (B138).**

## Etapa 332 — O recebimento do item dividido: OS primeiro, depois departamento, depois estoque (2026-12-12)

**Em uma frase.** Quando chega o material de um item do pedido de compra **dividido entre destinos** (por exemplo 100 kg: OS 1897 40,
Pintura 30, estoque geral 30), o Almoxarifado não precisa mais decidir na mão: a parte de cada OS fica reservada para a OS (a requisição
da OS que já esperava leva primeiro), a parte de cada departamento fica **reservada para o departamento** (a requisição do departamento que
já esperava leva primeiro), e o resto fica livre para a fila de quem espera.

### O que há de novo (visível para o usuário)
- **Almoxarifado → Reservas** mostra a reserva nova com *"Departamento ⟨nome⟩"* na coluna **Origem / Destino**, com o recebimento
  embaixo (*"Recebimento REC-… · NF …"*). Ela não vence (sem prazo) e não tem o botão **Transferir**; **Liberar** devolve o material ao
  estoque, como nas outras.
- O extrato do material mostra a reserva com o motivo *"Compra para o departamento ⟨nome⟩"* (a da OS continua *"Compra para a OS ⟨número⟩"*).

### Por baixo do capô
- A chegada segue a ordem gravada no pedido: **todas as OS** (na ordem), depois **os departamentos** (na ordem), depois o **estoque geral**.
  Nota parcial: o que veio antes do mesmo item conta primeiro — a 2ª nota completa o que faltou, não repete. Se a entrada de
  uma nota for estornada, a reentrega volta a atender o destino que ela tinha atendido.
- OS encerrada ou departamento desativado: a parte deles fica livre (vai para a fila geral). Material de cliente não fica reservado para
  departamento (a entrega para uma requisição sem OS nem projeto seria recusada).
- O estorno da entrada solta a reserva do departamento daquela nota (como já soltava a da OS) — só a do item estornado:
  com dois itens do mesmo material na nota, estornar um não mexe na reserva do outro; se o estorno for recusado, ela volta.
- Tudo acontece na mesma "vez" da nota (o mesmo bloqueio por material que já protege a chegada), então uma aprovação ao mesmo tempo não
  pega o mesmo material.

### Antes → Agora
| Antes | Agora |
|---|---|
| O item dividido chegava como um item comum: tudo para a OS do cabeçalho do pedido (ou tudo livre) | Cada parte vai para o seu destino: OS → departamento → estoque geral |
| Não existia reserva para departamento | Reserva do departamento, na lista de reservas, sem prazo, liberável |
| Chegada parcial: a divisão não existia | A 1ª nota atende as OS primeiro; a 2ª completa o que faltou |

### As regras, com o cenário exato
- **Pedido 100: OS A 40 / Pintura 30 / estoque 30; requisição da OS A esperando 10; outra requisição esperando 5; nota de 100** → a
  requisição da OS A fica com 10 reservados, a **OS A** com 30 (*"Compra para a OS A"*), **Pintura** com 30 (*"Compra para o departamento
  Pintura"*), e a outra requisição com 5 do estoque geral.
- **O mesmo pedido, nota de 50 e depois outra de 50** → 1ª: OS A 40 + Pintura 10; 2ª: Pintura 20 + estoque 30.
- **Pintura 20 gravada antes de OS 20, nota de 20** → tudo para a OS (a OS vem primeiro, sempre).
- **Requisição do departamento Pintura esperando 12, nota com a parte da Pintura 30** → a requisição leva 12, a reserva da Pintura fica com 18.
- **Nota com mais do que o pedido (excedente autorizado)** → o que passou dos destinos fica no estoque geral.
- **OS do destino encerrada antes da chegada** → a parte dela vai para a fila geral. **Departamento desativado** → idem.
- **Transferir a reserva do departamento** (pela API; a tela não mostra o botão) → *"A reserva ⟨id⟩ é do departamento ⟨nome⟩ e não pode
  ser transferida para outra OS ou projeto — libere-a para voltar ao estoque."*
- **Estornar a entrada** → a reserva do departamento daquela nota é liberada com o motivo *"Estorno da entrada do recebimento ⟨número⟩"*.

### Roteiro de teste manual (clicável)
1. **Compras → Departamentos**: confira que *Pintura* existe (cadastre se preciso).
2. **Compras → Pedidos → Novo pedido**: um item de 100, **detalhes** → divida: OS (uma aberta) 40, Departamento *Pintura* 30, Estoque geral
   30. Salve.
3. **Almoxarifado → Recebimentos**: receba o pedido (100) e processe a nota.
4. **Almoxarifado → Reservas**: aparecem a reserva da OS (40, ou menos se havia requisição da OS esperando) e *"Departamento Pintura"* com 30,
   ambas com *"Recebimento REC-…"*. A de Pintura não tem **Transferir**.
5. **Liberar** a de Pintura → o material volta ao disponível.

### O que a etapa NÃO cobre
- A **requisição do departamento** ainda não usa a reserva do departamento que já existe (só a que chega enquanto ela espera): na aprovação,
  a reserva do departamento conta como material preso. É a próxima etapa (item 5), junto com o **ajuste manual** (passar quantidade
  reservada de um destino a outro do mesmo item).
- Material que passa por **inspeção** (ou não conformidade) na chegada não segue a divisão: ao ser liberado vai como hoje (a OS do cabeçalho
  ou a fila geral) — B136.
- A reserva da OS de um destino sobre lote bloqueado não passa sozinha para a requisição da OS quando o lote é liberado (só a da OS do
  cabeçalho passa) — B136.

## Etapa 331 — Tela Compras → Departamentos (2026-12-12)

**Em uma frase.** A lista de departamentos — a do campo **Departamento** da requisição e a do destino de um item dividido no pedido de
compra — ganhou uma tela no Compras: ela começa com os departamentos do sistema (os módulos e os setores de fábrica), e o Compras cadastra
os que faltam (ex.: *Pintura*, *Ferramentaria*), renomeia os que cadastrou e desativa/reativa.

### O que há de novo (visível para o usuário)
- Item novo no menu do Compras (e atalho no Início): **Departamentos**.
- A tela mostra todos os departamentos com a **Origem** — *Módulo do sistema* (Engenharia, Produção, Comercial, Compras, Financeiro,
  Administrativo, Almoxarifado, Manutenção, Engenharia / Projetos), *Do sistema* (Caldeiraria, Usinagem, Elétrica, Montagem, Qualidade) ou
  *Cadastrado no Compras* —, *· já usado* quando algum pedido ou requisição já o usou, e a **Situação** (Ativo/Desativado).
- Campo + **Cadastrar** para um departamento novo; **Renomear** só no cadastrado pelo Compras que ainda não foi usado; **Desativar** e
  **Reativar** em todos, menos nos ligados a um módulo.
- Departamento **desativado** some da lista do pedido de compra (destino do item dividido) e da requisição; o que já foi gravado com ele
  continua valendo (o pedido antigo mostra *"⟨nome⟩ (gravado)"* e salva).
- Quem não administra o Compras vê só o aviso *"Seu acesso não permite cadastrar departamentos. Peça a um administrador do sistema para
  marcar você como administrador do módulo Compras."*

### Por baixo do capô
- A lista é a mesma de sempre (a da requisição); o departamento cadastrado pelo Compras fica marcado como tal e a rotina que reaplica os
  departamentos do sistema a cada início do servidor não mexe nele, nem reativa um do sistema desativado.
- Requisição nova (ou cópia de uma antiga) e pedido novo com departamento desativado continuam recusados, agora com mensagem que nomeia o
  departamento (antes culpavam o material ou diziam "não cadastrado").
- Cada cadastro, renomeação e mudança de situação fica na trilha de auditoria com quem fez.

### Antes → Agora
| Antes | Agora |
|---|---|
| Os 14 departamentos do sistema, sem tela para mudar | Tela **Compras → Departamentos**: cadastrar, renomear, desativar, reativar |
| Setor como *Pintura* não existia na lista | O Compras cadastra; aparece no pedido e na requisição na hora |
| Departamento não saía da lista | Desativado sai das listas; o já gravado continua |
| Requisição com departamento fora da lista: *"Um ou mais materiais não são permitidos para este setor"* | Desativado: *"O departamento ⟨nome⟩ está desativado. Escolha outro departamento."* |

### As regras, com o cenário exato
- **Cadastrar "  Pintura   industrial "** → grava *Pintura industrial* (espaços aparados), origem *Cadastrado no Compras*.
- **Cadastrar vazio** → *"Informe o nome do departamento."*
- **Cadastrar com 61 caracteres** → *"O nome do departamento pode ter no máximo 60 caracteres."* (o campo da tela já para em 60).
- **Cadastrar "manutencao"** (já existe *Manutenção*) → *"Já existe um departamento com esse nome."* — maiúscula/minúscula e acento não
  contam.
- **Cadastrar o nome de um desativado** → *"Já existe um departamento desativado com esse nome — reative-o na lista."*
- **Renomear Engenharia** (pela API; a tela não mostra o botão) → *"Este departamento é ligado a um módulo do sistema e não pode ser
  renomeado nem desativado."* — a mesma frase ao desativar Produção.
- **Renomear Caldeiraria** (pela API) → *"Este departamento vem do sistema e não pode ser renomeado."* (Desativar Caldeiraria pode.)
- **Renomear um departamento do Compras já usado** num destino de pedido ou numa requisição → *"Este departamento já foi usado em
  requisições ou pedidos de compra e não pode ser renomeado. Desative-o e cadastre um novo com o nome certo."*
- **Desativar** → confirmação *"Desativar o departamento ⟨nome⟩? Ele sai das listas do pedido de compra e da requisição; o que já foi
  gravado com ele continua."*; toast *Departamento desativado*. **Reativar** → *Departamento reativado*.
- **Pedido novo (ou copiado) com destino num departamento desativado** → *"Departamento desativado: ⟨nome⟩. Escolha um da lista."*
- **Requisição nova (ou cópia) com departamento desativado** → *"O departamento ⟨nome⟩ está desativado. Escolha outro departamento."*
- **Quem não administra o Compras**, pela API → 403 *"Sem permissão para esta operação"*.

### Roteiro de teste manual (clicável)
1. Entre como administrador do Compras (ou do sistema): **Compras → Departamentos**. Confira as três origens e os botões de cada uma.
2. Digite *Pintura* e clique em **Cadastrar** → aparece no fim da lista, *Cadastrado no Compras*.
3. Tente cadastrar *pintura* → *"Já existe um departamento com esse nome."*
4. **Renomear** *Pintura* para *Pintura a pó* → **Salvar**.
5. **Compras → Pedidos → Novo pedido**: divida um item e escolha o destino *Departamento* → *Pintura a pó* está na lista. Salve.
6. Volte a **Departamentos**: *Pintura a pó · já usado*, sem **Renomear**. **Desativar** → confirme.
7. Reabra o pedido do passo 5: o destino aparece como *"Pintura a pó (gravado)"* e salva. Num pedido novo, a opção não aparece mais.
8. **Reativar** → volta à lista do pedido.

### O que a etapa NÃO cobre
- Renomear departamento do sistema ou já usado (B135): desative e cadastre outro.
- Excluir departamento: só desativar.
- O **recebimento** do item dividido (reservar para o departamento) é a próxima etapa (RN-PC.18).
- A permissão de material por setor continua no Almoxarifado (Configurações), como estava; o departamento novo não filtra material na
  requisição por tipo de uso (B135).


## Etapa 330 — Unidade de compra (kg, pç, m) e peso total em cada item do pedido (2026-12-12)

**Em uma frase.** Cada item do pedido de compra diz em que unidade se compra — **kg**, **pç** (peça) ou **m** (metro) —, a quantidade e o
preço são nessa unidade, e o **peso total (kg)** do item passa a ser obrigatório (em kg ele é a própria quantidade).

### O que há de novo (visível para o usuário)
- Na tabela de itens do pedido, a coluna **Unidade** virou **Unidade de compra**, uma lista com **kg**, **pç** e **m**. O item novo já
  vem com a unidade do material (material em KG → kg; em M → m; o resto → pç).
- Coluna nova **Peso total (kg)**. Em **kg** ela se preenche com a quantidade e fica travada; em **pç** e **m** é preciso digitar.
- Item em pç ou m sem peso: o campo fica vermelho e aparece, abaixo dos itens, *"Itens sem peso: ⟨códigos⟩ — informe o peso total (kg) de
  cada item."*; o salvar é recusado com a mesma frase.
- **Pedido antigo:** o item mostra a unidade de antes, com *(antiga)* (ex.: *KG (antiga)*), e o peso fica opcional. Escolhendo kg, pç ou m,
  a linha passa a seguir a regra nova.
- **Documento do fornecedor (PDF e prévia):** a coluna **Un** mostra kg, pç ou m, e a coluna de peso vira **Peso (kg)**, com o peso total
  de cada item. O pedido antigo continua saindo como saía (**Peso Un (kg)**).
- **Histórico do pedido:** *"Item ⟨código⟩ — unidade de compra: pç → kg"* e *"Item ⟨código⟩ — peso total (kg): 9,200 → 4,000"*.

### Por baixo do capô
- Duas informações novas em cada item: a unidade de compra e o peso total. A unidade do **estoque** do material não muda, e o recebimento
  continua contando nela (sem conversão — ver D-330).
- O servidor também recusa pç/m sem peso (com a mesma frase) e grava, em kg, peso = quantidade.
- A cópia de pedido e o rascunho guardado levam a unidade de compra e o peso.
- Pedido **aprovado**: trocar a unidade de compra de um item conta como mudança de quantidade e o devolve para aprovação (Etapa 329); mudar
  só o peso, não.

### Antes → Agora
| Antes | Agora |
|---|---|
| O item tinha só a unidade do material (UN, KG…) | O item tem a unidade de compra: kg, pç ou m — quantidade e preço nela |
| Peso só o unitário, opcional, escondido em "detalhes" | **Peso total (kg)** na linha, obrigatório em pç e m; em kg, igual à quantidade |
| Documento: **Un** do material e **Peso Un (kg)** | Documento: **Un** = kg/pç/m e **Peso (kg)** = peso total do item |
| Faltar o peso não era problema | *"Itens sem peso: ⟨códigos⟩ — informe o peso total (kg) de cada item."* |

### As regras, com o cenário exato
- **Parafuso (material em UN) incluído** → unidade **pç**, peso vazio, aviso *"Itens sem peso: PAR-930 — informe o peso total (kg) de cada
  item."*; **Salvar** é recusado com a mesma frase. Digitando 1,6 no peso → salva; 40 pç × R$ 2,00 = R$ 80,00.
- **Chapa (material em KG), 4 kg a R$ 25,00** → unidade **kg**, peso **4** travado; salva sem pedir peso; total R$ 100,00.
- **Mesma chapa trocada para m** → o peso destrava e o aviso aparece até digitar o peso.
- **Pedido antigo aberto e salvo sem mexer** → salva (linha antiga, peso opcional); incluindo um item novo em pç sem peso → recusado.
- **Pedido aprovado, item trocado de pç para kg** → aviso *"Ao salvar, este pedido volta para Pendente e precisa ser aprovado de novo (mudou:
  a quantidade de um item)."*; ao salvar, volta para *Pendente* com o motivo *"Voltou para aprovação: mudou a quantidade de um item."*.
- **Copiar um pedido antigo** → a linha copiada ganha a unidade do material e o aviso de peso aparece.

### Roteiro de teste manual (clicável)
1. **Compras → Pedidos → Novo pedido**; escolha o fornecedor e busque um material em **UN**; clique em **+**.
2. Confira **Unidade de compra = pç** e o aviso *"Itens sem peso: …"*. Clique em **Salvar pedido**: recusado com a mesma frase.
3. Digite o **Peso total (kg)** e salve. Abra a **Prévia**: coluna **Un** = pç e **Peso (kg)** com o peso digitado.
4. Inclua um material em **KG**: o peso acompanha a quantidade e não deixa digitar.
5. Abra um pedido **antigo**: a unidade aparece como *⟨UN⟩ (antiga)* e salva sem peso.

### O que a etapa NÃO cobre
- O **recebimento** não converte da unidade de compra para a do estoque (D-330): comprado em kg e estocado em peça, confira a quantidade na
  entrada.
- O pedido gerado de **cotação** e o **importado de planilha** nascem no jeito antigo (sem unidade de compra, peso opcional) — D-330.
- O peso em pç não é calculado pelo peso unitário do cadastro; o comprador digita.


## Etapa 329 — Pedido aprovado que muda valor, quantidade ou fornecedor volta para aprovação (2026-12-12)

**Em uma frase.** Se alguém muda o valor, a quantidade ou o fornecedor de um pedido de compra já aprovado, o pedido volta para
*Pendente* e precisa ser aprovado de novo; a tela avisa antes de salvar, e o histórico diz por que voltou.

### O que há de novo (visível para o usuário)
- **Pedido aprovado aberto para editar:** faixa no topo — *"Este pedido está aprovado. Mudar valor, quantidade ou fornecedor faz ele
  voltar para aprovação."*.
- Assim que a tela tem uma dessas mudanças, aparece o aviso — *"Ao salvar, este pedido volta para Pendente e precisa ser aprovado de novo
  (mudou: a quantidade de um item e o valor total)."* —, com o que mudou. Desfazendo a mudança, o aviso some.
- Ao salvar, a mensagem é *"Pedido de compra atualizado — voltou para aprovação."* e o pedido aparece como *Pendente* na lista.
- No **Histórico de alterações** do pedido aparece a linha **Pedido voltou para aprovação**, com quem salvou, a data e o **Motivo** (ex.:
  *"Voltou para aprovação: mudou o fornecedor."*), além da linha *Pedido alterado* com o que mudou.

### Por baixo do capô
- Quem decide é o servidor, comparando o pedido gravado com o que chegou: fornecedor, itens (material incluído, retirado ou trocado), a
  quantidade de cada material e o valor total recalculado (em centavos; a ordem das linhas não conta).
- A volta para *Pendente* é gravada junto com a edição, de uma vez só.
- Vale também para o pedido *Enviado* que muda de valor (senão bastava passar o aprovado para *Enviado* e depois editar).
- Pedido que já teve recebimento continua sem edição (como antes); a regra nova não mexe no recebimento.

### Antes → Agora
| Antes | Agora |
|---|---|
| Pedido aprovado editado continuava aprovado, mesmo com outro preço, quantidade ou fornecedor | Volta para *Pendente* e precisa de nova aprovação |
| Nada avisava na tela | Faixa no pedido aprovado e aviso com o que mudou, antes de salvar |
| O histórico mostrava só *Pedido alterado* | Mostra também *Pedido voltou para aprovação*, com o motivo |

### As regras, com o cenário exato
- **Pedido aprovado, trocar o fornecedor e salvar** → *"Pedido de compra atualizado — voltou para aprovação."*; status *Pendente*; histórico
  *Pedido voltou para aprovação*, motivo *"Voltou para aprovação: mudou o fornecedor."*.
- **Quantidade 9 → 12** → aviso *"Ao salvar, este pedido volta para Pendente e precisa ser aprovado de novo (mudou: a quantidade de um item
  e o valor total)."*; motivo gravado *"Voltou para aprovação: mudou a quantidade de um item e o valor total."*.
- **Quantidade e preço trocados com o mesmo total** (10 × R$ 5,00 → 20 × R$ 2,50) → volta, motivo *"… mudou a quantidade de um item."*.
- **Só o preço ou o frete** → volta, motivo *"… mudou o valor total."*.
- **Incluir ou retirar um item, ou trocar o material** → volta, motivo com *"os itens (incluído ou retirado)"*.
- **Só observação, previsão de entrega, local de entrega, OS ou observação do item** → continua *Aprovado*, sem aviso e sem a linha.
- **O próprio administrador do Compras muda o valor** → também volta para *Pendente*; ele aprova de novo escolhendo *Aprovado* e salvando.
- **Escolher *Pendente* (ou, para quem aprova, *Rejeitado*) no status ao mudar o valor** → fica o status escolhido, sem a linha da volta.
- **Comprador tenta pôr o pedido que voltou em *Aprovado*** → *"Só quem aprova pedidos de compra (administrador do Compras) pode aprovar ou
  recusar."* (a regra da Etapa 320).

### Roteiro de teste manual (clicável)
1. Entre como administrador do Compras, abra um pedido *Pendente*, ponha *Aprovado* e salve.
2. Abra o mesmo pedido: confira a faixa *"Este pedido está aprovado…"*.
3. Mude só a **Observação**: nenhum aviso novo. Mude a **quantidade** de um item: aparece *"Ao salvar, este pedido volta para Pendente…"*.
4. Salve: a mensagem diz *"… voltou para aprovação."*; na lista o pedido está *Pendente*.
5. Abra o pedido de novo e veja o **Histórico**: *Pedido voltou para aprovação* com o motivo.
6. Ponha *Aprovado* de novo e salve: continua aprovado (nada de valor mudou).

### O que a etapa NÃO cobre
- **Quem aprova** continua a regra provisória (administrador do Compras ou do sistema) — pergunta 6 sem resposta (D-320).
- O recebimento do almoxarifado **não** exige pedido aprovado: um pedido que voltou para *Pendente* ainda pode ser recebido (como antes
  desta etapa; ver B133).
- O comprador ainda pode passar um pedido de *Pendente* para *Enviado* sem aprovação (a Etapa 320 só barra *Aprovado*/*Rejeitado*; ver B133).


## Etapa 324 — Um item do pedido dividido entre várias OS, departamento ou estoque geral (2026-12-10)

**Em uma frase.** No pedido de compra, um item pode ser dividido entre destinos — várias OS, um departamento e o estoque geral —, cada
parte com a sua quantidade e o seu custo; o fornecedor continua recebendo um item só.

### O que há de novo (visível para o usuário)
- **Pedido de compra → detalhes do item:** botão **Dividir entre destinos**. Cada linha tem o **Destino** (*OS*, *Departamento* ou
  *Estoque geral*), a **Quantidade** e o **Custo** da parte (quantidade × valor unitário do item). **+ Destino** acrescenta uma linha já
  com o que falta; a lixeira tira a linha; **Desfazer divisão** volta ao item de um destino só.
- Embaixo dos destinos, a tela diz quanto falta: *"Falta distribuir 60 KG."*, *"Os destinos passaram 5 KG da quantidade do item."* ou
  *"Distribuído: 100 KG, igual à quantidade do item."*.
- Na linha do item, a coluna **OS** mostra **dividido (3)**; passando o mouse aparecem os destinos, e clicando abre os detalhes.
- Ao salvar com a divisão errada, a tela diz o que está errado e não salva (ex.: *"Os destinos do item ALM-0907 somam 90 e o item tem 100:
  a soma dos destinos deve ser igual à quantidade do item."*).

### Por baixo do capô
- Cada destino é gravado junto do item; o custo de cada parte é calculado na hora, pelo preço do item.
- A OS do destino é escolhida entre as OS abertas (como a OS do item); o departamento, entre os departamentos da requisição de material.
  O pedido aberto para editar mostra a divisão gravada, inclusive uma OS que foi encerrada depois (marcada *gravada*).
- O documento do pedido (o que vai para o fornecedor) e a prévia **não** mudam: uma linha por item.
- Copiar o pedido e o rascunho levam a divisão. Se uma OS da divisão não estiver mais aberta, a divisão daquele item fica de fora, com aviso.
- O histórico do pedido mostra a mudança dos destinos de cada item.
- O recebimento ainda **não** separa nada por destino (próxima etapa, item 18).

### Antes → Agora
| Antes | Agora |
|---|---|
| Um item tinha uma OS só; para várias OS, uma linha por OS (o fornecedor via itens repetidos) | Um item, dividido entre várias OS, departamento e estoque geral |
| O custo de cada OS era conta à parte | O custo de cada parte aparece na divisão |
| Nada dizia se as quantidades fechavam | A tela diz quanto falta distribuir e não salva a soma errada |

### As regras, com o cenário exato
- **100 kg a R$ 20,00** → OS 1897 40 kg (**R$ 800,00**), OS 1898 30 kg (**R$ 600,00**), Estoque geral 30 kg (**R$ 600,00**) → salva; o
  pedido continua com um item de 100 kg e R$ 2.000,00.
- **Destinos somando 90** num item de 100 → não salva: *"Os destinos do item ⟨código⟩ somam 90 e o item tem 100: a soma dos destinos deve
  ser igual à quantidade do item."*.
- **Estoque geral duas vezes** → *"O estoque geral só pode aparecer uma vez nos destinos do item."*.
- **A mesma OS duas vezes** → *"Destino repetido no item: OS 1897. Junte as quantidades numa linha só."*.
- **Departamento sem escolher** → *"Escolha o departamento do destino."*; **quantidade 0** → *"A quantidade de cada destino deve ser maior
  que zero."*.
- **Item sem divisão** → exatamente como antes (a OS do item, se houver).

### Roteiro de teste manual (clicável)
1. **Compras → Pedidos → Novo Pedido** → fornecedor → busque um material e clique em **+** → **Quantidade** 100, **Valor unitário** 20.
2. Clique em *detalhes* do item → **Dividir entre destinos** → a linha nasce em *Estoque geral* com 100.
3. Troque a linha para *OS*, escolha uma OS e digite 40 → a tela diz *"Falta distribuir 60 …"*.
4. **+ Destino** → escolha outra OS, 30 → **+ Destino** → *Estoque geral* (já com 30) → os custos mostram R$ 800,00, R$ 600,00 e R$ 600,00.
5. A coluna **OS** do item mostra **dividido (3)** → **Salvar pedido** → reabra o pedido: a divisão está lá.
6. Mude o último destino para 20 → **Salvar pedido** → a tela recusa com a mensagem da soma.
7. Abra a **prévia** do pedido → o item aparece numa linha só, sem os destinos.

### O que a etapa NÃO cobre
- O recebimento não separa o material por destino nem reserva para as OS da divisão (item 18; depende de resposta, D-324).
- O documento do fornecedor não mostra os destinos (de propósito: o fornecedor vê um item só).
- A importação por planilha e a cotação → pedido não trazem divisão (o item nasce sem divisão).

## Etapa 323 — IPI sugerido pelo cadastro do material (2026-12-10)

**Em uma frase.** O material ganha o IPI no cadastro, e o pedido de compra já sugere essa alíquota no item, que continua podendo ser
trocada.

### O que há de novo (visível para o usuário)
- **Compras → Materiais** (incluir e editar): campo **IPI (%)** em *Dados Técnicos*, ao lado do **NCM**. Vazio = o material não tem IPI no
  cadastro. Aceita de 0 a 100, com até 2 casas decimais; fora disso o cadastro não salva e diz *"IPI deve estar entre 0 e 100, com até 2
  casas decimais"*.
- A janela **+ Novo material** do pedido ganhou o campo **IPI (%, opcional)**, com a mesma regra.
- **Pedido de compra:** o item incluído pela busca, pela janela **+ Novo material** ou vindo da Reposição já nasce com o IPI do cadastro do
  material, e a linha mostra **IPI 6,5% do cadastro**. Material sem IPI no cadastro nasce com o **IPI dos itens** do pedido, como antes.
- **Almoxarifado → Materiais** (consulta): o IPI aparece só para leitura.

### Por baixo do capô
- O IPI do item continua trocável em *detalhes*; trocado, a marca *do cadastro* some. Clicar numa ficha de **IPI dos itens** continua
  valendo para **todos** os itens, inclusive os que vieram do cadastro.
- O pedido grava o IPI que o item levar. Mudar o IPI no cadastro depois **não** muda pedidos já feitos.
- Copiar um pedido e continuar um rascunho trazem o IPI que cada item tinha.
- Quem pode trocar o IPI sugerido: hoje, qualquer comprador que edita o pedido (pergunta aberta, D-323).

### Antes → Agora
| Antes | Agora |
|---|---|
| O material não tinha IPI; todo item nascia com o IPI do pedido | O item nasce com o IPI do cadastro do material, se houver |
| Item com alíquota própria era trocado à mão, um por um | Já vem certo, marcado *do cadastro*, e continua trocável |

### As regras, com o cenário exato
- **Material com IPI 6,5% no cadastro**, pedido com **IPI dos itens 10%** → o item nasce com **6,5% do cadastro**.
- **Material sem IPI no cadastro**, pedido com 10% → o item nasce com 10%.
- **Material com IPI 0% no cadastro** (isento) → o item nasce com **0% do cadastro**.
- **Trocar o IPI do item para 15%** → grava 15%; a marca *do cadastro* some.
- **Clicar em 5% no IPI dos itens** → todos os itens vão para 5%, inclusive os do cadastro.
- **Cadastro com IPI 101 ou 5,555** → não salva: *"IPI deve estar entre 0 e 100, com até 2 casas decimais"*.

### Roteiro de teste manual (clicável)
1. **Compras → Materiais** → edite um material → *Dados Técnicos* → **IPI (%)** = 6,5 → **Salvar**.
2. **Compras → Pedidos → Novo Pedido** → escolha o fornecedor → **IPI dos itens** = 10 → busque o material e clique em **+** → a linha mostra
   **IPI 6,5% do cadastro**. Inclua um material sem IPI → **IPI 10%**.
3. Abra *detalhes* do primeiro item → escolha 15 → a marca *do cadastro* some → **Salvar pedido** → reabra: 15%.
4. **+ Novo material** → preencha, **IPI (%, opcional)** = 3,25 → **Salvar material** → o item novo mostra **IPI 3,25% do cadastro**.
5. **Almoxarifado → Materiais** → **Ver** o material → o IPI aparece, sem poder mudar.

### O que a etapa NÃO cobre
- Travar a troca do IPI a quem "autoriza" (ninguém disse quem é; D-323).
- Atualizar pedidos já feitos quando o IPI do cadastro muda.
- Importação de pedidos por planilha e cotação → pedido continuam com o IPI que trazem (a cotação não tem IPI por item).

## Etapa 322 — Copiar um pedido de compra anterior (2026-12-10)

**Em uma frase.** Um botão cria um pedido de compra novo a partir de um anterior, já com o fornecedor, os itens e as condições; o comprador
confere e salva.

### O que há de novo (visível para o usuário)
- **Compras → Pedidos:** cada linha ganhou o ícone **Copiar** (ao lado do lápis). No pedido aberto pelo lápis, o botão **Copiar pedido**
  fica junto de **Prévia** e **Documento (PDF)**.
- Os dois abrem o **Novo pedido de compra** já preenchido, com a faixa *"Cópia do pedido 000123: confira e clique em Salvar pedido — nada foi
  gravado ainda. Não foram copiados o número, as datas, o status e o que já foi recebido."*
- Vêm da origem: fornecedor, OS, observações, condição de pagamento, frete, transportadora, contato, endereços, frete/desconto/ICMS ST, o
  IPI e os itens (quantidade, valor, IPI, NCM, peso, observação e OS de cada item).
- Ficam de fora, com aviso na tela: o fornecedor que foi inativado, o material que foi desativado (*"Materiais inativos que não foram
  copiados: ALM-0901."*), a OS que não está mais aberta e a OS digitada à mão em pedido antigo.

### Por baixo do capô
- Nada é gravado ao copiar: o pedido novo só existe depois de **Salvar pedido**, com número novo, data de hoje e status *Pendente* (passa
  pela aprovação como qualquer pedido). O histórico do pedido novo começa em *Pedido criado*; o pedido de origem não muda.
- Pedido cancelado ou já recebido também pode ser copiado.
- A cópia passa a ser o rascunho do pedido novo (substitui um rascunho guardado antes).

### Antes → Agora
| Antes | Agora |
|---|---|
| Para repetir uma compra, redigitava-se fornecedor, itens e condições | **Copiar** e conferir |
| — | O que não pode mais ser usado fica de fora, com aviso |

### As regras, com o cenário exato
- **Copiar o pedido 000123** → *Novo pedido de compra* com tudo dele, data de hoje, previsão vazia, *Pendente* → **Salvar pedido** → novo
  número; o 000123 fica como estava.
- **Fornecedor do pedido foi inativado** → campo **Fornecedor** vazio, com o aviso para escolher outro; o resto vem.
- **Um dos materiais foi desativado** → esse item não vem, e o aviso diz o código.
- **A OS do pedido foi concluída** → o pedido novo vem em *Estoque (sem OS)*, com aviso.
- **Copiar e desistir** → nada foi gravado.

### Roteiro de teste manual (clicável)
1. **Compras → Pedidos** → no pedido de um fornecedor ativo, clique no ícone **Copiar** → confira a faixa, o fornecedor, os itens e as
   condições; data de hoje, previsão vazia, *Pendente*.
2. **Salvar pedido** → a lista mostra o pedido novo com outro número; abra o de origem → igual a antes.
3. Abra um pedido pelo lápis → **Copiar pedido** → a tela vira *Novo pedido de compra* (sem o número do aberto).
4. Desative um material em **Compras → Materiais** e copie um pedido que o tem → o item não vem e o aviso diz o código.

### O que a etapa NÃO cobre
- Copiar vários pedidos de uma vez.
- As datas não são copiadas (a previsão de entrega fica vazia de propósito: outra compra, outro prazo).
- Quem salva um pedido por fora da tela com material inativo continua conseguindo (a tela é que deixa de fora).

## Etapa 321 — Rascunho do pedido de compra salvo sozinho (2026-12-10)

**Em uma frase.** O pedido de compra novo fica guardado no navegador enquanto se digita e, se a tela for fechada sem querer, volta na
próxima vez que se abrir o **Novo Pedido** — depois de perguntar.

### O que há de novo (visível para o usuário)
- **Compras → Pedidos → Novo Pedido:** o que se preenche (fornecedor, OS, datas, observações, itens, condições, frete, desconto) é
  guardado sozinho, um segundo depois de parar de digitar. Não há botão: acontece por baixo.
- Ao abrir o **Novo Pedido** de novo com um pedido não salvo guardado, aparece no alto a faixa *"Há um rascunho de pedido não salvo, de
  10/12 às 14:35."* com *"Ele fica só neste navegador. Enquanto você não escolher, o que for digitado agora não é guardado."* e dois botões:
  **Continuar rascunho** (o formulário volta como estava) e **Descartar rascunho** (o formulário fica vazio e o rascunho some).
- Se, até a volta, o fornecedor foi inativado ou a OS foi fechada, eles ficam de fora e a tela avisa, por exemplo: *"A OS OS-2026-040 não
  está mais aberta e ficou de fora — o pedido ficou em Estoque (sem OS)."*

### Por baixo do capô
- O rascunho mora no navegador (não vai ao servidor), separado por usuário: quem divide o computador não vê o rascunho do outro.
- **Salvar pedido** com sucesso apaga o rascunho; se o salvar der erro, o rascunho continua.
- Rascunho com mais de 7 dias, ou estragado, é ignorado e apagado. Navegador que não deixa guardar (janela anônima, por exemplo): a tela
  funciona normalmente, só sem rascunho.
- O status não é guardado: o pedido que volta do rascunho é *Pendente*.

### Antes → Agora
| Antes | Agora |
|---|---|
| Fechar a aba no meio do pedido perdia tudo | O pedido volta na próxima vez, se você escolher **Continuar rascunho** |
| — | A faixa diz de quando é o rascunho e deixa descartar |

### As regras, com o cenário exato
- **Comprador preenche fornecedor e dois itens e fecha a aba** → abre **Novo Pedido** → faixa → **Continuar rascunho** → tudo de volta;
  **Salvar pedido** → pedido criado e a faixa não aparece mais.
- **Abre e clica em Descartar rascunho** → formulário vazio; da próxima vez, sem faixa.
- **Digita com a faixa na tela, sem escolher** → o rascunho antigo continua guardado como estava.
- **Outro usuário no mesmo computador** abre **Novo Pedido** → sem faixa (o rascunho é de quem digitou).
- **Editar um pedido já salvo** ou o pedido aberto pela **Reposição** → sem rascunho.

### Roteiro de teste manual (clicável)
1. **Compras → Pedidos → Novo Pedido** → escolha um fornecedor, inclua um material com quantidade e valor, escreva uma observação.
2. Espere um segundo e feche a aba (ou clique em **Voltar para pedidos**).
3. Abra **Compras → Pedidos → Novo Pedido** de novo → a faixa mostra a data e a hora → **Continuar rascunho** → confira os campos.
4. **Salvar pedido** → volte a **Novo Pedido** → sem faixa.
5. Repita 1 e 2, abra de novo e clique em **Descartar rascunho** → formulário vazio; abra de novo → sem faixa.

### O que a etapa NÃO cobre
- O rascunho fica **só neste navegador**: não aparece em outro computador nem em outro navegador.
- Um rascunho por usuário: começar outro pedido novo (depois de descartar) substitui o anterior.
- A **edição** de um pedido já salvo não tem rascunho (o pedido está gravado; perde-se só a mudança em curso), nem o pedido aberto pela
  **Reposição**.
- O material que foi desativado depois de entrar no rascunho volta como item; quem decide é o salvar.

## Etapa 320 — Aprovação do pedido de compra só por quem aprova (2026-12-10)

**Em uma frase.** Só o administrador do Compras (ou do sistema) põe o pedido de compra em *Aprovado* ou *Rejeitado*; o pedido rejeitado
volta para o comprador corrigir e pedir nova aprovação.

### O que há de novo (visível para o usuário)
- **Compras → Pedidos → Novo Pedido ou lápis:** para quem não aprova, o campo **Status** não oferece mais *Aprovado* nem *Rejeitado*, e
  embaixo dele aparece: *"Aprovar ou rejeitar é só para quem aprova pedidos de compra (administrador do Compras)."* Quem aprova vê as duas
  opções como antes.
- O pedido **já aprovado** continua abrindo com *Aprovado* no campo para todo o Compras: dá para editar e salvar sem mudar o status.
- O pedido **rejeitado** abre com o aviso *"Pedido rejeitado — corrija o que for preciso e volte o status para Pendente para pedir nova
  aprovação."*
- No **Histórico de alterações** do pedido, a aprovação aparece como *Pedido aprovado* e a recusa como *Pedido rejeitado*, com quem fez e
  quando; o motivo da recusa vai em *Observações* e aparece no mesmo registro.

### Por baixo do capô
- As três formas de gravar o status (criar, salvar o pedido e a troca só do status) recusam a mudança para *Aprovado* ou *Rejeitado* de
  quem não aprova, com a mensagem *"Só quem aprova pedidos de compra (administrador do Compras) pode aprovar ou recusar."* — nada é
  gravado.
- Quem aprova: o administrador do módulo Compras (marcado no cadastro do usuário) e os administradores do sistema — a mesma regra de quem
  cadastra material no Compras (B127).
- Continuam como antes: o pedido gerado da cotação e o importado da planilha (nascem *Pendente*), o fechamento automático em *Recebido*
  pelo recebimento do almoxarifado e os status depois da aprovação (*Enviado*, *Recebido*).

### Antes → Agora
| Antes | Agora |
|---|---|
| Qualquer pessoa do Compras marcava o pedido como *Aprovado* | Só o administrador do Compras (ou do sistema) aprova ou rejeita |
| O pedido rejeitado não dizia o que fazer | Abre com o aviso: corrigir e voltar para *Pendente* |
| A aprovação aparecia como *Status alterado* / *Pedido alterado* | Aparece como *Pedido aprovado* / *Pedido rejeitado* |

### As regras, com o cenário exato
- **Comprador sem a autorização escolhe Aprovado (pela tela antiga ou por fora) e salva** → recusa com a mensagem acima; o pedido fica como
  estava.
- **Administrador do Compras aprova** → *Aprovado*; o histórico mostra *Pedido aprovado* com o nome dele.
- **Comprador edita a observação de um pedido aprovado** → salva; o pedido continua *Aprovado*.
- **Administrador rejeita** → *Rejeitado*; o comprador abre, corrige, põe *Pendente* e salva → volta para a fila de aprovação; só o
  administrador aprova de novo.
- **Pedido aprovado recebido pelo almoxarifado** → fecha em *Recebido*, como antes.

### Roteiro de teste manual (clicável)
1. Entre com um usuário do Compras **sem** a marca de administrador do Compras → **Compras → Pedidos → Novo Pedido** → o **Status** não tem
   *Aprovado* nem *Rejeitado*, e a frase de quem aprova aparece embaixo.
2. Salve o pedido em *Pendente*.
3. Entre como administrador do Compras (ou do sistema) → abra o pedido pelo **lápis** → **Status** *Rejeitado*, escreva o motivo em
   **Observações** → **Salvar pedido**.
4. Volte ao usuário do passo 1 → abra o pedido → aviso de pedido rejeitado → corrija, ponha *Pendente* → **Salvar pedido**.
5. Como administrador, abra e ponha *Aprovado* → **Salvar pedido** → **Histórico de alterações**: *Pedido aprovado*, *Pedido alterado*,
   *Pedido rejeitado*, *Pedido criado*.

### O que a etapa NÃO cobre
- Quem aprova é a regra provisória (administrador do Compras ou do sistema) — a empresa ainda não disse quem é (D-320).
- Editar um pedido já aprovado **não** pede nova aprovação, nem quando muda preço ou quantidade (D-320). **Mudou na Etapa 329 (12/12/2026, resposta do Compras):** mudar valor, quantidade ou fornecedor devolve o pedido para aprovação.
- Não há botões próprios *Aprovar*/*Recusar* nem motivo obrigatório na recusa: o motivo vai em *Observações*.
- O documento do pedido (prévia e PDF) continua mostrando a **Situação** como já mostrava; não ganhou marca d'água de "não aprovado".
- Um pedido pode ir de *Pendente* direto para *Enviado* sem passar pela aprovação (a ordem do fluxo não é obrigatória).
- Os pedidos aprovados antes desta versão continuam aprovados.


## Etapa 319 — Histórico de alterações do pedido de compra (2026-12-10)

**Em uma frase.** Cada pedido de compra mostra, no próprio formulário, o que mudou, quem mudou, a data e a hora.

### O que há de novo (visível para o usuário)
- **Compras → Pedidos → lápis de um pedido:** embaixo do formulário, o bloco **Histórico de alterações (n)**. Aberto, lista do mais novo
  para o mais antigo: data e hora (horário de Brasília), o que aconteceu (*Pedido criado*, *Pedido alterado*, *Status alterado*, *Pedido
  cancelado*, *Pedido fechado pelo recebimento*…), quem fez e, embaixo, o que mudou: *"Fornecedor: Aços Ltda → Parafusos SA"*,
  *"Item ALM-0907 — quantidade: 2 → 5"*, *"Item ALM-0910: incluído — quantidade 1, preço unitário R$ 100,00"*.
- Na tela de **Auditoria** do almoxarifado, o pedido de compra passa a aparecer também em *Criação*, *Edição* e *Exclusão*.

### Por baixo do capô
- Criar, editar e excluir o pedido passam a deixar registro (antes só a troca de status e o cancelamento deixavam).
- Na edição, o sistema compara o pedido salvo antes com o salvo depois e guarda só o que mudou, já em frase; salvar sem mudar nada não
  guarda registro.
- O registro é feito depois de o pedido estar salvo: se falhar, o pedido continua salvo.

### Antes → Agora
| Antes | Agora |
|---|---|
| Não dava para saber quem trocou o fornecedor ou a quantidade de um pedido | O histórico diz quem, quando e o valor de antes e de depois |
| Só a troca de status e o cancelamento ficavam guardados, e só na Auditoria do almoxarifado | Criar, editar, mudar status, cancelar e o fechamento pelo recebimento aparecem no próprio pedido |

### As regras, com o cenário exato
- **Criar um pedido** → um registro *Pedido criado* com número, fornecedor, itens, valor total e status.
- **Mudar a quantidade de um item de 2 para 5 e salvar** → *Pedido alterado* com *"Item ⟨código⟩ — quantidade: 2 → 5"*, e só isso.
- **Abrir e salvar sem mudar nada** → nenhum registro novo.
- **Tirar um item e incluir outro** → *"… → retirado do pedido"* e *"incluído — quantidade …, preço unitário …"*.
- **Cancelar com motivo** → *Pedido cancelado* com o status e o motivo.
- **Pedido de antes desta versão** → só aparecem a troca de status e o cancelamento que já eram guardados.

### Roteiro de teste manual (clicável)
1. **Compras → Pedidos → Novo Pedido** → fornecedor, dois itens → **Salvar pedido**.
2. Abra o pedido pelo **lápis** → no fim da página, clique em **Histórico de alterações (1)** → *Pedido criado*, com seu nome, a hora de
   agora e o resumo.
3. Troque o fornecedor, mude a quantidade de um item, apague a observação → **Salvar pedido** → abra de novo → **Histórico de alterações
   (2)**: *Pedido alterado* com as três mudanças.
4. Abra e **Salvar pedido** sem mexer em nada → o histórico continua com 2.
5. Na lista, **Cancelar** o pedido com um motivo → abra o pedido → *Pedido cancelado* no topo, com o motivo.

### O que a etapa NÃO cobre
- O histórico do que foi feito **antes** desta versão (não há como reconstruir; ver B126).
- Mudar só a ordem dos itens não aparece; o peso do item, o código do fornecedor e os dados fiscais do fornecedor gravados no pedido também
  não.
- O pedido excluído não tem tela própria: a exclusão aparece só na Auditoria do almoxarifado.


## Etapa 318 — Número do pedido de compra só com dígitos, em sequência (2026-12-10)

**Em uma frase.** O pedido de compra novo deixa de ter o código longo de letras e números e passa a ter um número curto, só com
dígitos e em sequência: `000001`, `000002`, `000003`…

### O que há de novo (visível para o usuário)
- **Compras → Pedidos → Novo Pedido:** ao salvar, o aviso, a lista, o formulário e o documento impresso mostram o número novo
  (ex.: `000041`).
- O pedido criado a partir de uma **cotação** e os pedidos da **importação de planilha** recebem o número da mesma sequência.
- **Almoxarifado → Recebimento:** o pedido aparece com o número novo na escolha do pedido e nas mensagens.

### Por baixo do capô
- A sequência continua **depois** dos pedidos que já existiam: com 40 pedidos antigos, o primeiro novo é `000041`.
- Os pedidos antigos **mantêm** o número `PC-…` que tinham — inclusive no que já foi recebido e impresso; a busca os acha como antes.
- Duas pessoas salvando ao mesmo tempo recebem números diferentes e seguidos.
- O sistema guarda o último número entregue: o número de um pedido excluído não volta para outro pedido.

### Antes → Agora
| Antes | Agora |
|---|---|
| `PC-MIK2H7Q0AB12CD34` | `000041` |
| Não dava para saber qual pedido era mais novo pelo número | O número cresce na ordem em que os pedidos são criados |
| Ditar o número por telefone era soletrar 18 letras e dígitos | Seis dígitos |

### As regras, com o cenário exato
- **Primeiro pedido num sistema sem pedidos** → `000001`.
- **Com pedidos antigos** → o primeiro novo é a quantidade de pedidos antigos mais um.
- **Pedido excluído** → o número dele não é reaproveitado.
- **Passando de `999999`** → o número ganha a sétima casa.

### Roteiro de teste manual (clicável)
1. **Compras → Pedidos** → anote o número do pedido mais recente da lista.
2. **Novo Pedido** → fornecedor, um item com quantidade e valor → **Salvar** → o aviso mostra um número de seis dígitos.
3. Na lista, o pedido novo aparece com esse número; crie outro → o número é o seguinte.
4. Na busca da lista, digite o número novo → só ele aparece; digite o começo de um número antigo `PC-…` → o antigo aparece.
5. Abra o **documento** do pedido novo → o número de seis dígitos está no topo.
6. **Almoxarifado → Recebimento → Nova entrada** contra pedido → o pedido novo aparece com o número de seis dígitos.

### O que a etapa NÃO cobre
- Renumerar os pedidos antigos (continuam `PC-…`; ver B125).
- Histórico de alterações do pedido: é o próximo item da fila.

## Etapa 317 — Cancelar o pedido de compra com motivo, sem apagar (2026-12-10)

**Em uma frase.** O pedido de compra deixa de ser apagado: o botão **Cancelar** pede o motivo, guarda quem cancelou e quando, e o pedido
continua na lista para consulta.

### O que há de novo (visível para o usuário)
- **Compras → Pedidos:** a lixeira do pedido deu lugar ao botão **Cancelar** (o **x** vermelho). Ele abre a janela *"Cancelar o pedido
  ⟨número⟩"* com o **Motivo do cancelamento**.
- O pedido cancelado fica na lista com o status *cancelado* e *Motivo: …* embaixo; passando o mouse, aparece *"Pedido cancelado em
  ⟨data e hora⟩ por ⟨nome⟩ — Motivo: …"*. O filtro *Cancelado* o acha.
- Abrindo o pedido cancelado, a mesma frase aparece no topo do formulário.
- O campo **Status** do formulário não oferece mais *Cancelado*: cancelar é só pelo botão, com motivo.

### Por baixo do capô
- O cancelamento fica guardado no pedido (motivo, quem, quando) e na trilha de auditoria.
- Pedido que já teve recebimento também pode ser cancelado: só o status muda, o que entrou no estoque continua lá.
- A cotação e a solicitação de compra que geraram o pedido continuam ligadas a ele.

### Antes → Agora
| Antes | Agora |
|---|---|
| Lixeira apagava o pedido para sempre | **Cancelar** guarda o pedido, com motivo, quem e quando |
| Status *Cancelado* escolhido no formulário, sem motivo | Só pelo botão **Cancelar**, com motivo |
| Pedido apagado sumia da lista | Pedido cancelado continua na lista, com o motivo à vista |

### As regras, com o cenário exato
- **Sem motivo ou com menos de 5 letras** → *"Informe o motivo do cancelamento (pelo menos 5 caracteres)."* na janela; nada muda.
- **Pedido já cancelado** (lista desatualizada) → *"Pedido de compra ⟨número⟩ já está cancelado"*; o motivo de quem cancelou primeiro fica.
- **Cancelado por outro caminho** (integração) → *"Para cancelar, use o botão Cancelar e informe o motivo."*.
- **Desfazer:** abrir o pedido cancelado e escolher outro status.

### Roteiro de teste manual (clicável)
1. **Compras → Pedidos** → no pedido de teste, clique no **x** vermelho (**Cancelar pedido**).
2. Digite *"abc"* → **Cancelar pedido** → aparece *"Informe o motivo do cancelamento (pelo menos 5 caracteres)."*.
3. Digite *"Fornecedor sem prazo"* → **Cancelar pedido** → *"Pedido ⟨número⟩ cancelado"*; o pedido continua na lista com *Motivo:
   Fornecedor sem prazo* embaixo do status e sem o botão **Cancelar**.
4. Passe o mouse no motivo → aparece quem cancelou, a data e a hora.
5. Abra o pedido (lápis) → a faixa *"Pedido cancelado em … por … — Motivo: …"* está no topo e o status é *Cancelado*.
6. **Novo Pedido** → o campo **Status** não tem *Cancelado*.

### O que a etapa NÃO cobre
- O motivo no documento impresso do pedido.
- Excluir pedido pela tela (saiu de propósito; só pela integração).
- Numeração só com números: é o próximo item da fila.

## Etapa 316 — Avisos de preço e quantidade faltando no pedido de compra (2026-12-10)

**Em uma frase.** Enquanto o pedido de compra é montado, a tela diz **quais** itens estão sem quantidade ou sem preço: sem quantidade o
pedido não salva, sem preço ele salva e só avisa.

### O que há de novo (visível para o usuário)
- **Compras → Pedidos → Novo (ou Editar):** abaixo da lista de itens, *"Itens sem quantidade: ALM-0907 — a quantidade deve ser um número
  maior que zero."* e *"Itens sem preço: ALM-0907, ALM-0901."*, com os códigos dos materiais. O campo que falta fica marcado: vermelho na
  quantidade, amarelo no preço.
- **Salvar pedido** com item sem quantidade (vazia, zero ou negativa): a tela recusa com a mesma frase e nada é gravado.
- **Salvar pedido** com item sem preço: o pedido é salvo normalmente — o aviso é só para o comprador saber.

### Por baixo do capô
- A quantidade já era recusada pelo sistema, mas a mensagem dizia a **posição** do item (*itens.1*), não o material. Agora a tela recusa
  antes, pelo código.
- O pedido sem preço continua aceito: há compra fechada sem preço, e o aviso do custo médio continua.
- **Destino:** o item com OS *—* vai para o estoque e é uma escolha válida, por isso não há aviso de "sem destino". Ele volta a fazer
  sentido quando um item puder ser dividido entre vários destinos.

### Antes → Agora
| Antes | Agora |
|---|---|
| *"Sem preço o custo médio do material não é alimentado no recebimento."* sem dizer qual item | O mesmo aviso **e** *"Itens sem preço: ⟨códigos⟩."* |
| Quantidade 0: o erro do sistema com *itens.0.quantidade* depois de salvar | *"Itens sem quantidade: ⟨códigos⟩ — …"* já na tela, e o salvar é recusado sem sair dela |
| — | O campo do item que falta fica marcado |

### As regras, com o cenário exato
- **Quantidade vazia, zero ou negativa** → *"Itens sem quantidade: ⟨códigos⟩ — a quantidade deve ser um número maior que zero."* na tela e no
  salvar; nada é gravado.
- **Preço vazio ou zero** → *"Itens sem preço: ⟨códigos⟩."*; o salvar segue, sem pergunta.
- **Pedido que já teve recebimento** → sem esses avisos (só o status pode mudar).

### Roteiro de teste manual (clicável)
1. **Compras → Pedidos → Novo** → escolha o fornecedor, busque *CHAPA* e clique no **+** de dois materiais.
2. Apague a quantidade do primeiro → aparece *"Itens sem quantidade: …"* com o código dele, e o campo fica vermelho.
3. Clique em **Salvar pedido** → a mesma frase aparece no topo e o pedido não é salvo.
4. Digite a quantidade de volta → o aviso some. Deixe o valor unitário do segundo em branco → *"Itens sem preço: …"* com o código dele.
5. **Salvar pedido** → o pedido é criado normalmente.

### O que a etapa NÃO cobre
- Aviso de "sem destino" (veja acima).
- A importação por planilha: continua com as regras dela.
- Cancelar o pedido com motivo: é o próximo item da fila.

## Etapa 315 — "+ Novo material" no pedido de compra (2026-12-10)

**Em uma frase.** O pedido de compra ganha o botão **+ Novo material**: quem está montando o pedido cadastra o material que falta numa
janela, sem sair do pedido, e volta com tudo como estava e o material novo já incluído como item.

### O que há de novo (visível para o usuário)
- **Compras → Pedidos → Novo (ou Editar):** botão **+ Novo material** ao lado de **Buscar material**.
- A janela **Novo material** pede **Família**, **Código** (sugerido pela família), **Nome do material**, **Categoria**, **Unidade**,
  **NCM** e **Peso unitário (kg)** — os dois últimos opcionais.
- **Salvar material** fecha a janela, o material aparece no topo da busca e entra no pedido como item (quantidade 1, com o IPI do pedido,
  o NCM e o peso digitados e a OS do cabeçalho). Fornecedor, itens, quantidades, valores e datas ficam como estavam.
- O botão só aparece para quem pode cadastrar material no Compras.

### Por baixo do capô
- O material é gravado pelo mesmo cadastro de **Compras → Materiais** (o Almoxarifado não cadastra). O resto do cadastro (fornecedores
  do material, anexos, foto) continua lá.
- Se outra pessoa cadastrar um material da mesma família ao mesmo tempo, o código sugerido é trocado sozinho pelo próximo livre; código
  digitado à mão é gravado como está.

### Antes → Agora
| Antes | Agora |
|---|---|
| Material novo: sair do pedido, cadastrar em Compras → Materiais e recomeçar o pedido | **+ Novo material** cadastra numa janela e volta ao pedido |
| Depois do cadastro, buscar o material de novo e clicar no **+** | O material já entra no pedido como item |
| — | Recusa (código repetido, sem permissão) aparece na janela, sem perder o pedido |

### As regras, com o cenário exato
- **Sem família** → *"Selecione a família do material."*; **sem código ou nome** → *"Informe o código e o nome do material."*; **sem
  categoria** → *"Selecione a categoria do material."*; **peso que não é número** → *"Peso unitário inválido."* — a janela fica aberta e
  nada é gravado.
- **Código que já existe** (digitado à mão) → *"Código já existe"* na janela; o pedido não muda.
- **Quem não pode cadastrar material** → não vê o botão; se mesmo assim chegar à janela, vê *"Sem permissão para criar material — …"* nela.
- **Esc**, **×** ou **Cancelar** → fecha sem cadastrar e o pedido fica igual.

### Roteiro de teste manual (clicável)
1. **Compras → Pedidos → Novo** → escolha o fornecedor, busque um material, clique no **+**, digite quantidade e valor.
2. Clique em **+ Novo material** → escolha a **Família** → o **Código** aparece sozinho → digite o **Nome**, escolha a **Categoria** e a
   **Unidade**, preencha o **NCM** → **Salvar material**.
3. A janela fecha, aparece *"Material … cadastrado e incluído no pedido"*, o material novo está na lista de itens com quantidade 1 e o
   primeiro item continua com a quantidade e o valor digitados.
4. Abra **+ Novo material** de novo, digite à mão um código que já existe → **Salvar material** → a mensagem *"Código já existe"* aparece
   na janela, que continua aberta → **Esc** → o pedido está igual.
5. Entre com um usuário que não administra o Compras → o botão **+ Novo material** não aparece.

### O que a etapa NÃO cobre
- Subfamília, fornecedores do material, anexos e foto: ficam em **Compras → Materiais** (abrir o material pelo código).
- Avisos de preço e quantidade faltando antes de salvar o pedido: é o próximo item da fila.

## Etapa 314 — A OS diz de onde veio: venda, avulsa ou interna (2026-12-10)

**Em uma frase.** Toda OS passa a ter uma **Origem** — **Venda** (aberta da proposta aprovada), **Avulsa** (serviço sem proposta) ou
**Interna (da empresa)** —, para separar as compras de cada tipo de OS.

### O que há de novo (visível para o usuário)
- **Fábrica → Ordens de Serviço → Nova OS / Editar:** campo **Origem** ao lado do tipo; a OS nova começa em *Avulsa*.
- **Fábrica → Ordens de Serviço:** coluna **Origem** na lista.
- **Compras → Pedido → + Nova OS:** a janela também pergunta a **Origem** (começa em *Avulsa*).
- A OS aberta pelo **Comercial** a partir da proposta aprovada já nasce como **Venda**.
- OS antigas: as que vieram de proposta aparecem como **Venda**; as outras aparecem como **Não informada** até alguém escolher na edição.

### Por baixo do capô
- A origem é guardada na própria OS; o servidor recusa qualquer valor fora dos três.
- Quem cria OS sem dizer a origem continua funcionando: com proposta vira Venda, sem proposta vira Avulsa.
- Editar a OS sem mexer na origem não a altera.

### Antes → Agora
| Antes | Agora |
|---|---|
| Só dava para saber se a OS tinha proposta | Toda OS nova diz se é **Venda**, **Avulsa** ou **Interna (da empresa)** |
| A lista de OS não separava os tipos de OS | Coluna **Origem** na lista da Fábrica |
| OS antiga: nada | Com proposta: **Venda**; sem proposta: **Não informada** (escolher na edição) |

### As regras, com o cenário exato
- **Origem fora das três** (por integração ou valor antigo) → *"Origem da OS inválida: use venda, avulsa ou interna."*, nada é gravado.
- **OS criada sem origem** → com proposta, **Venda**; sem proposta, **Avulsa**.
- **OS editada sem mexer na origem** → continua como estava (inclusive *Não informada*).
- **OS antiga com proposta** → passa a **Venda** sozinha; **OS antiga sem proposta** → *Não informada* (o sistema não adivinha).

### Roteiro de teste manual (clicável)
1. **Fábrica → Ordens de Serviço → Nova OS** → o campo **Origem** vem em *Avulsa* → troque para **Interna (da empresa)** → salve.
2. Na lista, a OS nova mostra **Interna (da empresa)** na coluna **Origem**.
3. Abra uma OS antiga sem proposta pelo lápis → **Origem** mostra *Não informada* → salve sem mexer → continua *Não informada* → edite de
   novo, escolha **Avulsa** e salve → a lista mostra **Avulsa**.
4. **Comercial → Ordens de Serviço** → numa proposta aprovada, **Criar OS** → na lista da Fábrica ela aparece como **Venda**.
5. **Compras → Pedidos → Novo → + Nova OS** → o campo **Origem** vem em *Avulsa* → escolha **Interna (da empresa)** → **Salvar OS** → na
   Fábrica, a OS aparece com essa origem.

### O que a etapa NÃO cobre
- A origem no rótulo da lista de OS do pedido de compra nem filtro por origem nos relatórios (ninguém pediu ainda; B121).
- Preencher a origem das OS antigas sem proposta: fica com quem conhece a OS, editando na Fábrica.
- Restringir quem cadastra OS no servidor (achado de B120, sem mudança).

## Etapa 313 — "+ Nova OS" no pedido de compra (2026-12-10)

**Em uma frase.** O pedido de compra ganha o botão **+ Nova OS**: quem está montando o pedido cadastra a OS que falta numa janela, sem sair
do pedido, e volta com tudo preenchido e a OS nova já escolhida — o par do **+ Novo fornecedor**.

### O que há de novo (visível para o usuário)
- Ao lado do campo **OS** do pedido, o botão **+ Nova OS** abre a janela **Nova OS** por cima do pedido.
- A janela já vem com o **próximo número de OS**, o tipo *Fabricação* e a **data de hoje**; a descrição é opcional.
- **Salvar OS** fecha a janela e a OS nova fica **escolhida no pedido** e nos itens que estavam com a OS do pedido; o item adicionado depois
  também vem com ela.
- **Fornecedor, datas, itens, quantidades e valores continuam como estavam** — o pedido não é salvo nem limpo.
- Recusa (número repetido, por exemplo) aparece **dentro da janela**, que fica aberta; Cancelar, × ou Esc fecham sem cadastrar nada.

### Por baixo do capô
- A OS é gravada pela mesma porta da Fábrica; nada mudou no servidor.
- A lista de OS do pedido não perde a OS nova se a carga inicial da lista chegar depois do cadastro.
- Achado registrado (B120): hoje o servidor deixa qualquer usuário logado cadastrar OS; o botão não restringe mais do que o servidor.

### Antes → Agora
| Antes | Agora |
|---|---|
| OS que não existia: sair do pedido, cadastrar na Fábrica, voltar e montar o pedido de novo | **+ Nova OS** no próprio pedido |
| Depois de cadastrar, procurar a OS na lista | A OS nova já vem escolhida no pedido e nos itens |
| — | Fornecedor, itens, quantidades e valores preservados |

### As regras, com o cenário exato
- **Salvar sem número** → *"Informe o número da OS."*, nada é cadastrado.
- **Número que já existe** → *"Número de OS já existe"* dentro da janela; a janela fica aberta e o pedido não muda.
- **Quem não tem o módulo da Fábrica (Operacional)** → o número vem vazio, com *"Não foi possível sugerir o próximo número — digite o
  número da OS."*; digitando, salva normalmente.
- **Item trocado à mão para outra OS** → continua com ela quando a OS nova é escolhida no pedido.
- **Pedido que já teve recebimento** → sem o botão.

### Roteiro de teste manual (clicável)
1. **Compras → Pedidos → Novo** → escolha o fornecedor, as datas e adicione dois materiais com quantidade e valor.
2. Troque a OS do segundo item para alguma OS da lista.
3. Clique em **+ Nova OS** → confira o número sugerido e a data de hoje → escolha o tipo → **Salvar OS**.
4. O campo **OS** do pedido mostra a OS nova; o primeiro item também; o segundo continua com a que você escolheu; fornecedor, quantidades e
   valores iguais.
5. Abra **+ Nova OS** de novo e salve com o mesmo número → *"Número de OS já existe"* na janela; aperte **Esc** → o pedido está igual.
6. Salve o pedido → abra pelo lápis → a OS nova está lá. Em **Fábrica → Ordens de Serviço**, a OS aparece com status pendente.

### O que a etapa NÃO cobre
- A origem da OS (venda, avulsa ou interna) — é o item 7 da estimativa, o próximo.
- Cliente, prazos e o detalhe técnico da OS: completados na Fábrica, abrindo a OS pelo número.
- Restringir quem cadastra OS no servidor (achado de B120, sem mudança).

## Etapa 312 — OS do item só entre as cadastradas (2026-12-10)

**Em uma frase.** A OS de cada item do pedido de compra deixa de ser texto livre: vira uma lista das OS cadastradas, já vindo com a OS
escolhida no pedido, e pode ser trocada item a item — o fim da OS digitada que a Etapa 311 começou pelo cabeçalho.

### O que há de novo (visível para o usuário)
- Na tabela de itens do pedido, a coluna **OS** virou uma **lista**: *—* (sem OS) e as mesmas OS do campo **OS** do pedido.
- O **item novo já vem com a OS do pedido** (pedido em *Estoque (sem OS)* → item *—*).
- **Trocar a OS do pedido** leva junto os itens que estavam com a OS anterior; o item que foi trocado à mão fica como está.
- O **item antigo** que tinha OS digitada mostra a opção *OS digitada (antiga): ⟨texto⟩* só nele. Salvar sem mexer mantém o texto; trocar
  por uma OS cadastrada e salvar troca de vez.

### Por baixo do capô
- O item continua guardando o **número** da OS: o documento, a lista, a busca e o Exportar Excel não mudaram.
- O servidor recusa OS do item que não seja uma OS cadastrada aberta (ou a OS do próprio pedido), mesmo por fora da tela.
- Na **importação por planilha**, a OS do item que não está cadastrada vira **aviso** e a linha entra sem OS.

### Antes → Agora
| Antes | Agora |
|---|---|
| OS do item: campo de texto com sugestões, aceitava qualquer coisa | Lista das OS cadastradas |
| Item novo nascia sem OS | Nasce com a OS do pedido |
| Um número errado no item ia impresso no pedido | O servidor recusa; a planilha avisa e entra sem OS |

### As regras, com o cenário exato
- **Item com OS que não está cadastrada** (por fora da tela) → *"OS do item não cadastrada: ⟨texto⟩. Escolha uma OS da lista."*, nada é
  gravado. OS **fechada** (concluída, cancelada, encerrada) também, a não ser que seja a OS do próprio pedido.
- **Pedido antigo, salvar com o texto que já estava num item** → aceito. Texto novo → a mesma mensagem acima, nada muda.
- **Planilha com OS do item não cadastrada** → aviso *"OS do item não cadastrada: ⟨texto⟩ — a linha entrou sem OS"*, o resto entra.

### Roteiro de teste manual (clicável)
1. **Compras → Pedidos → Novo** → escolha uma OS no campo **OS** → busque e adicione um material → a coluna **OS** do item já mostra a mesma OS.
2. Adicione outro item → troque a OS dele na lista para outra OS → troque a OS do pedido → o primeiro item acompanha, o segundo não.
3. Abra a lista da OS de um item → só *—* e OS cadastradas; não dá para escrever.
4. Abra (lápis) um pedido antigo com OS digitada no item → aparece *OS digitada (antiga): ⟨texto⟩* → **Salvar** → o texto continua; troque
   por uma OS cadastrada → **Salvar** → ao abrir de novo, a opção antiga sumiu.

### O que a etapa NÃO cobre
- Cadastrar uma OS nova sem sair do pedido (botão **+ Nova OS**) — é o item 6 da estimativa, o próximo.
- Os itens antigos não são convertidos para a OS cadastrada de mesmo número (B119).

## Etapa 311 — Pedido só com OS cadastrada (2026-12-10)

**Em uma frase.** O pedido de compra deixa de aceitar a OS digitada: a OS é sempre uma das cadastradas ou *Estoque (sem OS)*, como o Compras
pediu em 03/12, para evitar OS repetida ou escrita errado; o pedido antigo com OS digitada continua mostrando o que foi escrito.

### O que há de novo (visível para o usuário)
- No campo **OS** do pedido de compra **não existe mais** a opção *OS não cadastrada — digitar* nem o campo de texto.
- O **pedido antigo** que tinha OS digitada abre com a opção *OS digitada (antiga): ⟨texto⟩* escolhida e o texto num campo cinza, só para
  ler. Salvar sem mexer mantém o texto; escolher uma OS cadastrada ou *Estoque (sem OS)* e salvar troca de vez.

### Por baixo do capô
- O servidor recusa OS digitada nova mesmo que alguém tente por fora da tela; só aceita o mesmo texto que o pedido antigo já tinha.
- A lista, a busca, o Exportar Excel e o documento do pedido continuam mostrando o texto dos pedidos antigos.

### Antes → Agora
| Antes | Agora |
|---|---|
| Opção *OS não cadastrada — digitar* abria um campo de texto livre | Só OS cadastrada ou *Estoque (sem OS)* |
| Uma OS escrita errado virava um pedido "de OS" que não reservava nada | Não dá mais para criar; o servidor recusa |
| Pedido antigo com OS digitada: texto editável | Texto só para leitura; dá para trocar por uma OS cadastrada |

### As regras, com o cenário exato
- **Pedido novo com OS digitada** (por fora da tela) → *"A OS digitada não é mais aceita: escolha uma OS cadastrada ou Estoque (sem OS)."*,
  nada é gravado.
- **Pedido antigo, salvar sem trocar a OS** → aceito, o texto fica igual.
- **Pedido antigo, outro texto** (por fora da tela) → a mesma mensagem acima, nada muda.
- **Pedido antigo, trocar para a OS cadastrada ou Estoque e salvar** → o texto some; a opção antiga não volta.

### Roteiro de teste manual (clicável)
1. **Compras → Pedidos → Novo** → abra o campo **OS**: só *Estoque (sem OS)* e as OS cadastradas; nenhuma opção de digitar.
2. Abra (lápis) um pedido antigo que tinha OS digitada → o campo **OS** mostra *OS digitada (antiga): ⟨texto⟩* e o texto aparece cinza, sem
   deixar escrever → **Salvar** → o pedido continua com o texto na lista.
3. No mesmo pedido, escolha uma OS cadastrada → **Salvar** → a lista mostra a OS cadastrada; ao abrir de novo, a opção antiga sumiu.

### O que a etapa NÃO cobre
- A **OS de cada item** continua com texto livre e sugestões — é o item 5 da estimativa, o próximo.
- Os pedidos antigos não são convertidos para a OS cadastrada de mesmo número (B118).

## Etapa 310 — Pedido de compra no formato novo, prévia do pedido e anexos no material (2026-12-10)

**Em uma frase.** As três prioridades do pedido de 10/12/2026: o documento do pedido de compra no modelo que o Compras enviou (folha
deitada, sem ICMS, entrega geral, peso opcional), uma prévia antes de baixar ou imprimir, e um lugar no cadastro do material para guardar os
documentos que acompanham o material.

### O que há de novo (visível para o usuário)
- **Documento do pedido (PDF)** em **A4 deitada**: número grande e **total do pedido** em destaque no topo; fornecedor e dados de
  faturamento lado a lado; **Local de entrega** (um só, do pedido) antes dos itens; itens com **NCM, Qtde., Un, Valor Unitário, Valor Total,
  % IPI, Vl. IPI e Peso**; o **ICMS-ST** só aparece quando tem valor.
- **Prévia** do pedido: botão **Prévia** no formulário (pedido já salvo) e ícone de olho na lista de pedidos. Abre a folha como vai sair,
  com **Voltar**, **Imprimir** e **Baixar PDF**.
- **Compras → Materiais → editar → seção Anexos**: incluir (PDF, imagem, planilha xlsx ou documento docx, até 50 MB, com descrição
  opcional), baixar e remover. No material novo, a seção pede para salvar antes. No **Almoxarifado** (ficha *Ver* e o botão de anexos da
  lista), os anexos do material aparecem só para baixar.

### Por baixo do capô
- O documento é o mesmo de antes (as mesmas contas e os mesmos dados), com o desenho novo; a coluna Vl. IPI usa o IPI de cada linha que o
  sistema já calculava.
- A prévia mostra exatamente o que vira PDF, sem rodar nada dentro da folha.
- Os anexos do material usam o mesmo guarda-arquivos dos anexos do almoxarifado (fora do endereço público, com registro de quem incluiu,
  baixou e removeu); o arquivo de um material não abre pelo endereço de outro.

### Antes → Agora
| Antes | Agora |
|---|---|
| Documento do pedido em A4 em pé, total só no rodapé | A4 deitada, total do pedido em destaque no topo |
| Sem a coluna do valor do IPI por item | Coluna **Vl. IPI** ao lado do % IPI |
| ICMS-ST sempre nos totais, mesmo zerado | Só quando tem valor |
| Local de entrega no rodapé | Antes dos itens, um só para o pedido |
| Baixava o PDF sem ver antes | **Prévia** com Voltar, Imprimir e Baixar PDF |
| Material sem lugar para os documentos dele no Compras | Seção **Anexos** (até 50 MB) |
| Almoxarifado incluía e removia anexo de material | Almoxarifado só consulta e baixa |

### As regras, com o cenário exato
- **Peso vazio** → a coluna Peso mostra "—"; o pedido salva normalmente (o peso nunca foi obrigatório).
- **Pedido com ICMS-ST 0,00** → a linha *Total ICMS-ST* não aparece; com 1,50 → aparece *Total ICMS-ST 1,50* e o total geral fecha.
- **Prévia no formulário** → a janela diz *"A prévia mostra o pedido salvo. O que ainda não foi salvo não aparece."*.
- **Anexo de 60 MB** no Compras → *"Arquivo excede o limite de 50 MB"*; um **.exe** → *"Anexo deve ser PDF, imagem, planilha (xlsx) ou
  documento (docx)"*.
- **Almoxarifado tentando incluir ou remover anexo de material** (por fora da tela) → *"Os anexos do material são incluídos e removidos em
  Compras → Materiais."*.

### Roteiro de teste manual (clicável)
1. **Compras → Pedidos** → ícone de olho de um pedido → confira a folha deitada, o total no topo, a coluna Vl. IPI e o peso no fim →
   **Voltar**.
2. Abra o mesmo pedido (lápis) → **Prévia** → leia o aviso do pedido salvo → **Baixar PDF** → o arquivo abre deitado.
3. **Compras → Materiais** → editar um material → seção **Anexos** → escolha um PDF → **Anexar** → aparece na lista com tamanho, quem
   enviou e a data → baixe → remova.
4. **Almoxarifado → Materiais** → *Ver* o mesmo material (ou o botão de anexos da lista) → o anexo aparece com o botão de baixar, sem
   **Anexar** e sem lixeira.

### O que a etapa NÃO cobre
- Os itens 4 a 19 do pedido de melhorias (OS só cadastrada, "+ Nova OS", "+ Novo material", numeração só com números, cancelamento com
  motivo, histórico, aprovação, rascunho, cópia, IPI do material, divisão do item entre destinos, peças e kg) — estimados e na fila.
- A coluna Origem do modelo (B115) e a previsão de entrega por item (a entrega continua uma só, como o Compras pediu).
- O limite do proxy para arquivos grandes (A13).

## Etapa 309 — Histórico de preços do material na ordem certa (2026-12-10)

**Em uma frase.** No cadastro do material, o quadro *Histórico de preços* punha no fim, sem data, os pedidos e cotações antigos gravados sem
data, e mostrava "R$ NaN" para preço gravado de forma ilegível; agora usa a data em que o documento foi lançado (no dia de Brasília) e tira a
linha ilegível (B112). Pedido ou cotação *Cancelado* / *Rejeitado* escritos com maiúscula ou espaço também ficam fora, como no último preço.
A segunda parte (máscara de CNPJ na janela do grupo), pausada no mesmo dia pelas prioridades novas, foi concluída depois da Etapa 324.

### 2ª parte — máscara de CNPJ na janela do grupo homologado (2026-12-10)

**Em uma frase.** Na tela de um grupo de fornecedores homologados, a janela **Editar fornecedor** aceitava o CNPJ como texto livre; agora o
campo se formata sozinho enquanto se digita, igual à ficha do fornecedor. E a busca de fornecedor passa a achar o CNPJ digitado só com
números, mesmo gravado com pontos, barra e traço.

#### O que há de novo (visível para o usuário)
- **Compras → Fornecedores homologados → um grupo → lápis do fornecedor:** o campo **CNPJ** põe os pontos, a barra e o traço enquanto se
  digita (no celular, abre o teclado de números). Só entram números, no máximo 14.
- O cadastro gravado só com os 14 números abre já formatado; o texto antigo (como *ISENTO*) abre como está.
- **Compras → Fornecedores** (busca) e a escolha do fornecedor no **recebimento** do almoxarifado: digitar só os números do CNPJ acha o
  fornecedor gravado com a máscara (no recebimento, o CPF também).

#### Antes → Agora
| Antes | Agora |
|---|---|
| Na janela do grupo, o CNPJ era texto livre (*11222333000181*, *DE 123*) | O CNPJ se formata ao digitar: *11.222.333/0001-81*; letra não entra |
| A ficha do fornecedor e a janela do grupo gravavam o CNPJ de jeitos diferentes | As duas gravam com a máscara |
| Buscar *11222333000181* não achava o fornecedor gravado como *11.222.333/0001-81* | Acha (e também o antigo gravado com espaços) |

#### As regras, com o cenário exato
- Digitar **11222333000181** → o campo mostra **11.222.333/0001-81**. Colar **112223330001819** (15 números) → **11.222.333/0001-81**.
- Abrir um fornecedor gravado como **11222333000181** → o campo abre **11.222.333/0001-81**; gravado como **ISENTO** → abre **ISENTO**;
  gravado como **11 222 333 0001 81** → abre como está.
- No **ISENTO**, a primeira tecla (um número) apaga as letras: fica só o número digitado.
- Digitar **DE 123** → o campo fica **12.3** e, ao sair dele, avisa *"CNPJ inválido. Verifique os dígitos."* (só aviso: salvar continua).
- **Salvar** grava o CNPJ como está no campo: **11.222.333/0001-81** — também quando a janela abriu com os 14 números e nada foi mexido.
- Busca: **11222333000181** ou um pedaço (**3330001**) acha os gravados como **11.222.333/0001-81** e **11 222 333 0001 81**; o termo com a
  máscara continua achando.

#### Roteiro de teste manual (clicável)
1. **Compras → Fornecedores homologados** → abra um grupo → lápis de um fornecedor.
2. Apague o CNPJ e digite **11222333000181** → o campo mostra **11.222.333/0001-81**.
3. Digite letras → elas não entram. Apague até **12.3** e clique fora → aparece *"CNPJ inválido. Verifique os dígitos."*.
4. Volte para **11.222.333/0001-81** → **Salvar** → reabra o fornecedor: o CNPJ está com a máscara.
5. **Compras → Fornecedores** → na busca digite **11222333000181** → o fornecedor aparece.

#### O que esta parte NÃO cobre
- O CNPJ já gravado sem máscara não é convertido sozinho: só ao abrir e salvar de novo.
- O aviso de CNPJ inválido continua só aviso (não impede salvar), como na ficha.

## Etapa 308 — O último preço comprado ao digitar o valor do item (2026-12-01)

**Em uma frase.** Ao digitar o valor unitário de um item no pedido de compra ou na cotação, o comprador não via por quanto aquele material
tinha sido comprado da última vez — o histórico de preços mora no cadastro do material, e só para quem cadastra material. Agora o último
preço pago aparece embaixo do campo, com o número do pedido e a data, um botão **Usar** que copia o valor e um aviso quando o digitado é mais
que o dobro ou menos que a metade dele — o tipo de erro de uma vírgula fora do lugar, que vira pedido emitido ao fornecedor e custo médio
errado no recebimento (B109 a B111).

### O que há de novo (visível para o usuário)

- **Compras → Pedidos → Novo (ou editar) → itens** e **Compras → Cotações → Nova (ou editar) → itens:** embaixo do **Valor unitário**,
  em letra pequena, *"Último deste fornecedor: R$ 11,00/KG · PC-… · 02/10/2026"* — ou *"Último: R$ 12,50/KG · Parafusos Sul · PC-… ·
  10/11/2026"* quando não há compra do fornecedor escolhido — e, se a compra mais recente foi de outro fornecedor, *"Último de outro
  fornecedor: …"*.
- O botão **Usar**, ao lado, põe esse preço no valor unitário da linha.
- Em laranja, *"Atenção: R$ 1.250,00 é mais que o dobro do último preço (R$ 11,00). Confira antes de salvar."* (ou *"… é menos que a metade
  do último preço …"*). Só avisa: o salvar continua.

### Por baixo do capô

- Uma leitura nova, só de consulta, na mesma porta do pedido de compra (quem abre o pedido já pode ler) — a do histórico de preços continua
  restrita a quem cadastra material (B111).
- "Último" é a linha de **pedido** mais recente do material com preço maior que zero, fora pedido cancelado ou rejeitado; cotação não conta
  (B109). Pedido antigo gravado sem data usa o dia em que foi criado, no horário de Brasília.
- A revisão do plano trocou três coisas antes do código: o **Usar** some quando a compra anterior foi em outra unidade (copiaria o preço da
  caixa numa linha em unidade); a data em branco dos pedidos antigos deixou de mandá-los para o fim da fila; e a cotação que já virou pedido
  não mostra o próprio pedido como "último".
- A revisão final achou e corrigiu dois casos: o pedido aberto pelo **Gerar pedido** da Reposição nascia com a linha em *UN* mesmo para
  material em *KG* (sem **Usar** e sem aviso) — agora pega a unidade do cadastro; e preço antigo gravado como texto aparecia como
  *"R$ NaN"* — agora não conta.

### Antes → Agora

| Antes | Agora |
|---|---|
| Para saber o último preço pago, era preciso sair do pedido e abrir o cadastro do material (e só quem cadastra material via) | O último preço aparece embaixo do valor unitário, no pedido e na cotação, para quem usa o Compras |
| O valor era digitado sempre à mão | **Usar** copia o último preço para a linha |
| Um *1250* no lugar de *12,50* passava calado | Aviso laranja de preço mais que o dobro ou menos que a metade do último (na mesma unidade), sem impedir o salvar |

### As regras, com o cenário exato

- **RN-308.01** — Compre o material *M* do fornecedor *A* a R$ 10,00 (pedido de 01/11) e do *B* a R$ 11,00 (pedido de 05/11). Num pedido
  novo sem fornecedor escolhido, inclua *M* → *"Último: R$ 11,00/UN · ⟨B⟩ · PC-… · 05/11/2026"*. Cancele o pedido do *B* → passa a mostrar o
  do *A*. Pedido com preço 0 não conta. Ao **editar** o pedido do *B*, ele mesmo não aparece como "último".
- **RN-308.02/03** — Escolha o fornecedor *A* → *"Último deste fornecedor: R$ 10,00/UN · PC-… · 01/11/2026"* e, embaixo, *"Último de outro
  fornecedor: R$ 11,00/UN · ⟨B⟩ · PC-… · 05/11/2026"*. Troque para *B* → só *"Último deste fornecedor: R$ 11,00/UN …"*. Material nunca
  comprado → nada.
- **RN-308.04** — Clique **Usar** → o valor unitário da linha vira o do último; o botão some (o valor já é igual). Duas linhas do mesmo
  material: muda só a clicada. Compra anterior em *CX* e o item em *UN* → o texto diz */CX* e não há **Usar**.
- **RN-308.05** — Com o último a R$ 11,00 na mesma unidade: digite *1250* → *"Atenção: R$ 1.250,00 é mais que o dobro do último preço
  (R$ 11,00). Confira antes de salvar."*; *22* → nada (exatamente o dobro); *5,49* → *"Atenção: R$ 5,49 é menos que a metade do último preço
  (R$ 11,00). Confira antes de salvar."*; *5,50* → nada. **Salvar** com o aviso na tela → o pedido grava o valor digitado.
- **RN-308.04/05 (travados)** — Pedido que já teve recebimento e cotação que já virou pedido: só o texto, sem **Usar** e sem aviso. Na
  cotação convertida, o pedido que ela gerou fica de fora da conta.
- **RN-308.07** — Sem o módulo Compras, a leitura é recusada como o resto do pedido; se ela falhar, a tela fica sem o texto e o pedido salva
  normalmente.

### Roteiro de teste manual (clicável)

1. **Compras → Pedidos → Novo Pedido** → escolha um fornecedor → busque um material que já foi comprado → **+**.
2. Embaixo do **Valor unitário** aparece *"Último …"* com o preço, o pedido e a data. Clique **Usar** → o valor é preenchido.
3. Digite um valor 3 vezes maior → aviso laranja *"Atenção: … é mais que o dobro do último preço …"*. Volte ao valor do último → o aviso some.
4. Troque o fornecedor → o texto muda para o último deste fornecedor (ou *"Último:"* com o nome de quem vendeu).
5. **Compras → Cotações → Nova Cotação** → mesmo material → o mesmo texto, **Usar** e aviso.

### O que a etapa NÃO cobre

- O aviso **não recusa** nada e o limite (dobro/metade) é fixo — não há configuração (B110).
- Preço de **cotação** não entra como "último" (B109); o histórico completo, com cotações, continua no cadastro do material.
- Compra anterior em **outra unidade** não é convertida (1 CX = 12 UN): o texto mostra a unidade dela e não há comparação.
- Pedido com **mais de 200 materiais diferentes**: a leitura é recusada e a tela fica sem o texto (**G18**).
- O histórico de preços do cadastro do material ainda ordena mal o pedido antigo gravado com data em branco (**G19**).

## Etapa 307 — Avisos de CNPJ e de e-mail também na edição pelo grupo homologado (2026-12-01)

**Em uma frase.** Os avisos de CNPJ com dígito errado, de CNPJ já cadastrado em outro fornecedor e de e-mail fora do formato existiam só na
ficha do fornecedor; quem editava pelo lápis do cartão em **Compras → Fornecedores homologados → (grupo)** gravava o mesmo cadastro sem ver
nenhum deles. Agora a janela **Editar fornecedor** do grupo mostra os mesmos três avisos, com as mesmas frases — e, como na ficha, nenhum
impede o salvar (B107, B108).

### O que há de novo (visível para o usuário)

- **Compras → Fornecedores homologados → (um grupo) → lápis do cartão:** abaixo do CNPJ, em laranja, *"CNPJ inválido. Verifique os
  dígitos."* e *"CNPJ já cadastrado em outro fornecedor: ⟨nomes⟩. Confira antes de salvar."*; abaixo do E-mail, *"E-mail fora do formato:
  ⟨o que foi digitado⟩. Confira antes de salvar."*.
- O e-mail digitado como *"compras@"* não é mais barrado pelo balão do navegador antes de salvar: passa a valer a mesma regra da ficha
  (aviso, sem bloqueio — B108).

### Por baixo do capô

- Nenhuma rota nova e nada mudou no servidor; o que a janela grava é o mesmo de antes.
- As regras e as frases são as da ficha do fornecedor (as mesmas funções); a única diferença é de onde vem a lista para o aviso de CNPJ
  repetido: a da própria tela do grupo, que já trazia todos os fornecedores (B107).
- A tela do grupo ganhou um segundo arquivo de testes, montado pelo endereço real da tela (o primeiro, dos grupos desativados, existe desde
  a Etapa 103). A revisão final achou que, ao abrir outro fornecedor, a janela chegava a desenhar por um instante os campos e
  avisos do anterior; agora ela já abre preenchida com o cadastro clicado.

### Antes → Agora

| Antes | Agora |
|---|---|
| Editar fornecedor pelo grupo: CNPJ com dígito errado ou repetido salvava sem aviso | Os dois avisos de CNPJ da ficha, abaixo do campo (salva igual) |
| Editar fornecedor pelo grupo: e-mail fora do formato salvava sem aviso — ou era barrado pelo balão do navegador, conforme o formato | *"E-mail fora do formato: ⟨…⟩. Confira antes de salvar."* abaixo do campo; nada barra o salvar |

### As regras, com o cenário exato

- **RN-307.01** — Abra o lápis de um fornecedor gravado com CNPJ de 14 dígitos errado (ex.: `11.222.333/0001-82`) → *"CNPJ inválido.
  Verifique os dígitos."* já aparece. Apague e digite `11.222.333` → nada enquanto digita; clique em outro campo → o aviso aparece; volte a
  digitar → some até sair de novo. CNPJ com letra (*"ISENTO"*) ou vazio → nada. O campo desta janela não tem máscara: com 15 dígitos ou mais,
  o aviso só aparece ao sair do campo.
- **RN-307.02** — Digite o CNPJ de outro fornecedor (com ou sem pontuação, de outro grupo, sem grupo ou inativo) → *"CNPJ já cadastrado em
  outro fornecedor: ⟨razão social, senão nome fantasia, senão "Fornecedor #número"; " (inativo)" quando inativo⟩. Confira antes de
  salvar."*. O próprio fornecedor nunca acusa a si mesmo. Se a lista de fornecedores não carregou com a tela, esse aviso não aparece.
- **RN-307.03** — No E-mail digite `compras@acme` → nada enquanto digita; saia do campo → *"E-mail fora do formato: compras@acme. Confira
  antes de salvar."*. Fornecedor gravado com *"a@x.com; errado"* → ao abrir o lápis, o aviso já cita só *"errado"*.
- **RN-307.04** — Com qualquer aviso, clique **Salvar** → *"Fornecedor atualizado"*, grava o que foi digitado. *"compras@"* também salva
  (antes o balão do navegador barrava; B108). Razão social vazia continua recusada: *"Razão social é obrigatória"*.
- **RN-307.05** — Feche a janela (Cancelar, × ou clicando fora) e abra o lápis de outro fornecedor → os avisos são os do cadastro aberto, sem
  herdar o "saiu do campo" nem o "digitando" do anterior.

### Roteiro de teste manual (clicável)

1. **Compras → Fornecedores homologados** → abra um grupo com pelo menos um fornecedor → clique no **lápis** do cartão.
2. No **CNPJ**, digite o CNPJ de outro fornecedor cadastrado → *"CNPJ já cadastrado em outro fornecedor: …"*. Troque o último dígito → *"CNPJ
   inválido. Verifique os dígitos."*.
3. No **E-mail**, digite `compras@acme` e clique em outro campo → *"E-mail fora do formato: compras@acme. Confira antes de salvar."*.
4. Volte o CNPJ e o e-mail ao que eram e clique **Salvar** → *"Fornecedor atualizado"* (se quiser ver que o aviso não barra, salve com o
   aviso na tela e depois corrija o cadastro).

### O que a etapa NÃO cobre

- Nenhum dos avisos **recusa** o salvar — nem na tela nem no servidor (B103, B106).
- O CNPJ desta janela continua **sem máscara** (texto livre, como sempre foi); a máscara é da ficha do fornecedor.
- O aviso de CNPJ repetido usa a lista carregada quando a tela do grupo abriu (recarregada a cada salvar): um fornecedor que outra pessoa
  cadastrou enquanto a tela estava aberta só entra depois de recarregar a página (B107).
- A janela **Vincular fornecedor** não tem campos de CNPJ nem de e-mail, e grava o cadastro como está: não avisa nada.

## Etapa 306 — Imprimir a comparação de cotações; aviso de e-mail fora do formato no fornecedor (2026-12-01)

**Em uma frase.** A comparação de cotações saía em planilha, mas não em papel: quem leva a comparação para a aprovação da compra tinha de
imprimir a tela inteira, com o menu e cortada na altura da janela. Agora o botão **Imprimir** da tela **Comparar cotações** abre a janela de
impressão com uma folha limpa — deitada, só a tabela, com a hora da impressão — e nela dá para escolher *Salvar como PDF*. E a ficha do
fornecedor, que salvava qualquer texto no e-mail sem dizer nada, passa a **avisar** o e-mail fora do formato logo abaixo do campo — sem
impedir o salvar (B105, B106).

### O que há de novo (visível para o usuário)

- **Compras → Cotações → Comparar cotações:** o botão **Imprimir**, ao lado de *Exportar Excel*, quando a tabela está na tela.
- **A folha impressa:** A4 deitada, sem o menu, sem os botões e sem a frase *"Só consulta…"*; a linha *"Impresso em DD/MM/AAAA às HH:MM"* no
  alto; a tabela inteira (o cabeçalho das cotações repetido em cada folha, o rodapé com os totais uma vez, no fim), com o fundo verde do
  menor preço.
- **Ficha do fornecedor** (Novo, Editar e a janela do F2): abaixo do E-mail, em laranja, *"E-mail fora do formato: ⟨o que foi digitado⟩.
  Confira antes de salvar."*.

### Por baixo do capô

- Nenhuma rota nova e nada mudou no servidor. A folha é a própria tela, preparada para o papel pelo navegador (o mesmo caminho de
  **Frota → Relatórios**), e não um PDF gerado no servidor como o do pedido de compra — a conta da comparação mora na tela (B105).
- As regras de impressão só valem enquanto a tela de comparação está aberta: imprimir outra tela depois não herda a folha deitada nem o
  menu escondido.
- A folha foi conferida no Chrome de verdade (60 materiais em 6 cotações → 3 folhas deitadas, tabela inteira); sem as regras novas, a
  impressão saía com o menu e cortada na primeira folha.
- O aviso de e-mail é só da tela; o servidor continua gravando o e-mail como chega.

### Antes → Agora

| Antes | Agora |
|---|---|
| Comparação de cotações: tela ou Excel | Também **Imprimir** (e *Salvar como PDF* na janela de impressão) |
| Imprimir a tela: com menu, botões e cortada na altura da janela | Folha limpa, A4 deitada, tabela inteira, com a hora da impressão |
| E-mail do fornecedor: qualquer texto salvava sem aviso | *"E-mail fora do formato: ⟨…⟩. Confira antes de salvar."* abaixo do campo (salva igual) |

### As regras, com o cenário exato

- **RN-306.01** — Abra uma comparação de duas cotações → o botão **Imprimir** aparece (ao lado de *Exportar Excel*). Endereço com uma
  cotação só, ou com uma cotação excluída, ou ainda carregando → **sem** o botão. Clique → abre a janela de impressão do navegador.
- **RN-306.02** — Na folha (visualização da impressão), a linha *"Impresso em 01/12/2026 às 14:05"* (a data e a hora do clique) aparece acima
  da tabela; na tela ela não aparece. Imprimir pelo **Ctrl+P** também põe a hora.
- **RN-306.03** — A folha sai **deitada**, sem o menu lateral, sem os botões *Imprimir*, *Exportar Excel* e *Voltar para Cotações*, sem a
  frase *"Só consulta…"*; a tabela inteira, mesmo com muitos materiais (várias folhas, o cabeçalho das cotações repetido em cada uma), e o
  menor preço com o fundo verde. Saia da comparação e imprima outra tela → ela imprime como antes.
- **RN-306.04** — O que sai na folha é o que está na tela: os mesmos preços, *"não cotado"*, *"menor preço"*, *Itens cotados* e *Valor total*.
- **RN-306.05** — E-mail no formato: um `@`, nada de espaço, o domínio com ponto (`compras@acme.com.br`, `Joao.Silva+pedidos@acme-ind.com`).
  Vários e-mails separados por `;` ou `,` → cada um é conferido sozinho.
- **RN-306.06** — Na ficha, digite `compras@acme` → nada enquanto digita; saia do campo → *"E-mail fora do formato: compras@acme. Confira
  antes de salvar."*. Volte a digitar → some até sair de novo. Abra a edição de um fornecedor gravado com *"contato@x.com.br; vendas x"* → o
  aviso já aparece, citando só *"vendas x"*. Consulta do CNPJ que traz um e-mail fora do formato → o aviso aparece sem passar pelo campo.
- **RN-306.07** — Com o aviso, clique **Salvar** → salva normalmente (*"Fornecedor salvo"*), com o e-mail como foi digitado (B106).
- **RN-306.08** — Os avisos de CNPJ e o de e-mail têm a mesma aparência (laranja, abaixo do campo).

### Roteiro de teste manual (clicável)

1. **Compras → Cotações**: marque duas cotações → **Comparar cotações (2)**.
2. Clique **Imprimir** → na janela de impressão, **confira**: folha deitada, sem o menu nem os botões, *"Impresso em …"* com a hora de
   agora, a tabela inteira com o fundo verde no menor preço. Escolha *Salvar como PDF* → o arquivo sai igual.
3. Cancele, clique **Voltar para Cotações** e aperte **Ctrl+P** na lista → ela imprime como antes (com o menu; em pé).
4. **Compras → Fornecedores → Novo Fornecedor**: no E-mail digite `compras@acme` e clique em outro campo → *"E-mail fora do formato:
   compras@acme. Confira antes de salvar."*. Troque por `compras@acme.com.br` → o aviso some.
5. Volte a `compras@acme`, preencha a razão social e **Salvar** → salva (o aviso não impede). Exclua o cadastro de teste se não for usá-lo.

### O que a etapa NÃO cobre

- Não há PDF gerado pelo sistema nem envio da comparação por e-mail: o PDF sai pela janela de impressão do navegador (B105).
- No aplicativo instalado no celular a impressão depende do aparelho — pode não abrir nada; o botão é para o computador (o *Exportar Excel*
  continua lá).
- O e-mail fora do formato **não é recusado** — nem na tela nem no servidor (B106). Digitar e apertar **Enter** salva sem sair do campo: aí o
  aviso não chega a aparecer antes do salvar (aparece ao reabrir a edição).
- O formato aceito é o comum; um e-mail escrito como *"Fulano <fulano@x.com>"* ou separado por `/` é acusado (só aviso).
- ~~O aviso de e-mail é da ficha do fornecedor (página e F2); os modais antigos da tela do grupo homologado não o têm.~~ **Desde a Etapa
  307** a janela *Editar fornecedor* do grupo homologado tem os avisos de CNPJ e de e-mail (`b804f03b`).

## Etapa 305 — A comparação de cotações no Excel; aviso de CNPJ com erro ou repetido no fornecedor (2026-12-01)

**Em uma frase.** A comparação de cotações só existia na tela: para levá-la a uma planilha o comprador copiava à mão. Agora o botão
**Exportar Excel** da tela **Comparar cotações** baixa a comparação com os preços como números, prontos para somar e filtrar. E a ficha do
fornecedor, que deixava salvar um CNPJ com dígito errado sem dizer nada e não mostrava que o CNPJ já era de outro cadastro, passa a
**avisar** as duas coisas logo abaixo do campo — sem impedir o salvar (B103, B104).

### O que há de novo (visível para o usuário)

- **Compras → Cotações → Comparar cotações:** o botão **Exportar Excel**, ao lado de *Voltar para Cotações*, quando a tabela está na tela.
- **Ficha do fornecedor** (Novo, Editar e a janela do F2): abaixo do CNPJ, em laranja, *"CNPJ inválido. Verifique os dígitos."* ou
  *"CNPJ já cadastrado em outro fornecedor: ⟨nomes⟩. Confira antes de salvar."*.

### Por baixo do capô

- Nenhuma rota nova e nada mudou no servidor. A planilha sai da mesma conta que desenha a tela (o destaque de menor preço não é
  recalculado); o aviso de repetido lê a lista de fornecedores que já existia.
- A pendência **G4** (letra D) dizia que gravar CNPJ "continua livre, de propósito". Continua livre — agora com aviso.

### Antes → Agora

| Antes | Agora |
|---|---|
| Comparação de cotações: só na tela | **Exportar Excel** baixa duas folhas: *Comparação* e *Cotações* |
| Preço copiado à mão para a planilha | Preço, quantidade, menor preço e total saem como **número** |
| CNPJ com dígito errado: salvava sem aviso | *"CNPJ inválido. Verifique os dígitos."* abaixo do campo (salva igual) |
| CNPJ de outro fornecedor: ninguém via | *"CNPJ já cadastrado em outro fornecedor: ⟨nomes⟩. Confira antes de salvar."* (salva igual) |

### As regras, com o cenário exato

- **RN-305.01** — Abra uma comparação de duas cotações → o botão **Exportar Excel** aparece. Abra o endereço com uma cotação só, ou com uma
  cotação excluída → a mensagem de erro, **sem** o botão. Clique → baixa o arquivo e aparece *"Exportação realizada com sucesso!"*; se a
  exportação falhar, *"Erro ao exportar dados"*.
- **RN-305.02** — O arquivo se chama `comparacao-cotacoes-AAAA-MM-DD.xlsx` (a data de hoje) e tem duas folhas: **Comparação** e **Cotações**.
- **RN-305.03** — Os títulos das colunas usam o número da cotação (*"Preço unit. COT-0012"*); cotação sem número vira *"#⟨id⟩"*; número repetido ganha *" (#⟨id⟩)"*, para nenhuma coluna apagar
  a outra.
- **RN-305.04** — Folha **Comparação**: *Material*; para cada cotação, *Preço unit.*, *Qtd* e *Un*; depois *Menor preço* e *Fornecedor do
  menor preço*. Material que a cotação não tem → *"não cotado"* no preço; item sem preço → *"sem preço"*; duas linhas do material na
  cotação → *"UN (2 linhas)"*; unidades diferentes na linha → *"Unidades diferentes — compare com cuidado"* no lugar do fornecedor; empate →
  os fornecedores juntos (*"A / B"*). Nenhuma das cotações com itens → uma linha *"Nenhuma das cotações tem itens"*.
- **RN-305.05** — Folha **Cotações**: *Cotação*, *Fornecedor*, *Data*, *Validade*, *Vencida* (*Sim*/*Não*), *Situação*, *Itens cotados*,
  *Materiais na comparação*, *Valor total*.
- **RN-305.06** — No Excel, selecione as células de preço → a barra de status mostra a **soma** (são números, não texto).
- **RN-305.07** — Na ficha, digite `11.222.333/0001-82` → *"CNPJ inválido. Verifique os dígitos."* na hora. Digite só `11.222.333` → nada
  enquanto digita; saia do campo → o aviso. Volte a digitar → some até sair de novo. CNPJ antigo com letra (ex.: *"DE…"*, *"ISENTO"*) →
  sem aviso.
- **RN-305.08** — Num cadastro novo, digite o CNPJ de um fornecedor já cadastrado → *"CNPJ já cadastrado em outro fornecedor: ⟨razão
  social⟩. Confira antes de salvar."* (inativo aparece com *"(inativo)"*; vários, separados por vírgula). Abra a edição de um fornecedor
  cujo CNPJ também está em outro cadastro → o aviso já aparece ao abrir. O próprio fornecedor nunca se acusa.
- **RN-305.09** — Com qualquer um dos dois avisos, clique **Salvar** → salva normalmente (*"Fornecedor salvo"*). É aviso, não recusa (B103).

### Roteiro de teste manual (clicável)

1. **Compras → Cotações**: marque duas cotações com pelo menos um material em comum → **Comparar cotações (2)**.
2. Clique **Exportar Excel** → abra o arquivo baixado. **Confira:** folha *Comparação* com uma linha por material e as colunas de cada
   cotação; o *Menor preço* e o fornecedor dele batem com o destaque verde da tela; *"não cotado"* onde a tela diz *"não cotado"*;
   selecionar os preços mostra a soma. Folha *Cotações* com o fornecedor, as datas, *Vencida* e o *Valor total* de cada uma.
3. **Compras → Fornecedores → Novo Fornecedor**: digite no CNPJ `11.222.333/0001-82` → aviso *"CNPJ inválido. Verifique os dígitos."*.
4. Troque pelo CNPJ de um fornecedor que já está na lista → *"CNPJ já cadastrado em outro fornecedor: ⟨nome⟩. Confira antes de salvar."*.
5. Preencha a razão social e **Salvar** → salva (o aviso não impede). Exclua o cadastro de teste se não for usá-lo.

### O que a etapa NÃO cobre

- O CNPJ repetido ou com dígito errado **não é recusado** — nem na tela nem no servidor (B103): o cadastro antigo tem CNPJ em texto livre e
  duplicatas, e o que fazer com elas é decisão do Compras.
- O aviso não confere CNPJ com letra (texto livre antigo, como *"ISENTO"* ou documento estrangeiro).
- A comparação continua sem impressão (**entregue na Etapa 306**, B105); a planilha não leva cores (o *menor preço* vem em colunas próprias).
- E-mail continua sem conferência de formato (**aviso desde a Etapa 306**, B106).

## Etapa 304 — Comparar cotações lado a lado (2026-12-01)

**Em uma frase.** Para saber qual fornecedor fez o melhor preço, o comprador abria uma cotação de cada vez e comparava de cabeça. Agora, na
aba **Cotações**, ele marca de 2 a 6 cotações e abre **Comparar cotações**: uma coluna por cotação, uma linha por material, o menor preço
unitário de cada material destacado e o total de cada cotação no rodapé. É só consulta — nada é gravado e a escolha continua sendo dele
(B99 a B102).

### O que há de novo (visível para o usuário)

- **Compras → Cotações:** uma caixa de seleção no começo de cada linha e o botão **Comparar cotações (N)** ao lado dos filtros.
- A tela **Comparar cotações**: número (clicável), fornecedor, data, validade (selo *Vencida*) e status de cada cotação; preço unitário,
  quantidade e unidade por material; *"não cotado"*, *"sem preço"*, *"menor preço"*; *"Itens cotados: X de Y"* e o valor total no rodapé.

### Por baixo do capô

- Nenhuma rota nova no servidor: a tela lê cada cotação pela mesma leitura da tela de edição. Nada é gravado.
- A comparação casa as cotações pelo **material** do item (todo item de cotação é escolhido do catálogo).
- A lista *"O que ainda NÃO existe em Compras"* dizia que comparar cotações exigia um "processo de cotação" (entidade nova). **Estava
  exagerado:** isso vale para *agrupar* cotações num pedido de preço; comparar as que o comprador marca não precisa (B99). E o item
  *cidade/estado/CEP na tela do fornecedor* daquela lista **estava desatualizado** — a ficha tem esses campos desde a Etapa 34.

### Antes → Agora

| Antes | Agora |
|---|---|
| Comparar preços: abrir uma cotação por vez | Marcar de 2 a 6 na aba e abrir **Comparar cotações** |
| Nada dizia qual fornecedor tinha o menor preço de cada material | O menor preço unitário da linha fica destacado (*"menor preço"*) |
| Material que um fornecedor não cotou: só percebido abrindo cada uma | *"não cotado"* na célula e *"Itens cotados: X de Y"* no rodapé |
| Cotação vencida: só pela coluna Validade da lista | Selo *Vencida* na coluna da comparação |

### As regras, com o cenário exato

- **RN-304.01** — Na aba **Cotações**, sem nada marcado, o botão diz **Comparar cotações (0)** e está desabilitado; com o mouse em cima:
  *"Marque de 2 a 6 cotações para comparar"*. Marque uma → *(1)*, ainda desabilitado. Marque outra → *(2)*, habilitado. Marque seis → as
  outras caixas travam. Marque duas, busque uma terceira pelo número, marque-a e limpe a busca → *(3)*, as três marcadas (a seleção
  sobrevive à busca e ao filtro; o limite de seis conta também as escondidas). Exclua uma marcada → sai da seleção.
- **RN-304.02** — Clique em **Comparar cotações** → abre a comparação com as marcadas, na ordem em que foram marcadas. Abrir o endereço da comparação com
  uma cotação só, ou mais de seis → *"Escolha de 2 a 6 cotações na aba Cotações para comparar."*. Cotação excluída depois de marcada →
  *"Não foi possível carregar as cotações para comparar."*. Em todos os casos, **Voltar para Cotações** volta à lista.
- **RN-304.03** — Cada coluna: número (clicável, abre a cotação), fornecedor, *Data*, *Validade*; validade anterior a hoje → selo
  **Vencida**; *Aprovado*/*Rejeitado*/*Cancelado* aparece; cotação sem itens → *"Cotação sem itens — só o valor total"*.
- **RN-304.04** — Uma linha por material (código — descrição); célula com preço, quantidade e unidade, ou *"não cotado"*. Material em duas
  linhas da mesma cotação → menor preço, soma das quantidades, *"(2 linhas)"*; em unidades diferentes dentro da cotação (10 UN e 1 CX), não soma: mostra *"UN / CX"* e a linha fica sem destaque (B101).
- **RN-304.05** — Cote o material *M* em duas cotações, a R$ 10,00 e a R$ 9,25 → a de R$ 9,25 fica verde com *"menor preço"*. Mesmo preço
  nas duas → as duas destacadas. Só uma cotou → sem destaque. Item sem preço ou com preço zero → *"sem preço"*, fora da disputa. Unidades
  diferentes entre as que têm preço → sem destaque e *"Unidades diferentes — compare com cuidado"* (B100).
- **RN-304.06** — Rodapé: *"Itens cotados: X de Y"* e o **Valor total** gravado de cada cotação.

### Roteiro de teste manual (clicável)

1. **Compras → Cotações → Nova Cotação**: fornecedor *A*, dois materiais (*M1* a R$ 10,00 e *M2* a R$ 5,00). Salvar.
2. **Nova Cotação** de novo: fornecedor *B*, *M1* a R$ 9,25 e *M3* a R$ 7,00, validade de ontem. Salvar.
3. Na lista, marque as duas → **Comparar cotações (2)**.
4. **Confira:** duas colunas (A e B), a de B com o selo *Vencida*; linhas *M1*, *M2*, *M3*; *M1* de B verde com *"menor preço"*; *M2* em B e
   *M3* em A como *"não cotado"*; rodapé *"Itens cotados: 2 de 3"* nas duas e o valor total de cada uma.
5. Clique no número da cotação A → abre a edição dela. Volte e clique **Voltar para Cotações**.

### O que a etapa NÃO cobre

- Não existe "pedido de cotação" (o grupo de cotações de um mesmo pedido de preço, com os fornecedores convidados): o comprador escolhe na
  hora quais comparar (B99).
- A comparação não gera pedido nem aprova cotação: para isso, volte à lista (**Gerar pedido**, como antes).
- ~~Não há exportação da comparação para Excel~~ (feita na Etapa 305, acima) nem impressão.
- A seleção da aba é da tela: ao voltar da comparação, as caixas vêm desmarcadas (o endereço da comparação guarda o grupo — dá para voltar
  a ele pelo navegador).

## Etapa 303 — Fornecedor inativo fora do pedido e da cotação (2026-12-01)

**Em uma frase.** Inativar um fornecedor em **Compras → Fornecedores** tirava ele do recebimento do almoxarifado e do **Gerar pedido** da
cotação, mas o **pedido de compra** e a **cotação** continuavam oferecendo e aceitando o inativo — o pedido saía para quem a empresa deixou
de usar. Agora o pedido, a cotação e a importação de planilha recusam fornecedor inativo novo, e a lista de escolha mostra só os ativos; o
pedido e a cotação antigos de um fornecedor que ficou inativo depois continuam abrindo e salvando (B97, B98).

### O que há de novo (visível para o usuário)

- **Novo pedido** e **Nova cotação:** a lista *Fornecedor* mostra só os fornecedores ativos (o cadastro antigo sem status conta como ativo).
- **Editar** um pedido ou cotação de fornecedor que ficou inativo: ele continua escolhido, aparece na lista como *"⟨razão social⟩
  (inativo)"* e, embaixo, o aviso *"Fornecedor inativo — o pedido pode ser salvo com ele, mas ele não pode ser escolhido em pedidos novos.
  Para voltar a usá-lo, reative-o em Compras → Fornecedores."* (na cotação: *"a cotação pode ser salva com ele"* e *"cotações novas"*).
  Salvar com ele continua valendo.
- **Importar planilha de pedidos:** a ordem de um fornecedor inativo vai para *Linhas ignoradas* com a frase do pedido; as outras entram.
  Se o CNPJ (ou o nome) bater com dois cadastros — o antigo inativo e um novo ativo —, o pedido vai para o **ativo**.

### Por baixo do capô

- Quem decide é o servidor: criar ou trocar para fornecedor inativo dá recusa mesmo vindo de uma tela aberta antes da inativação ou de
  outro caminho. Manter o **mesmo** fornecedor gravado passa (o molde do grupo homologado).
- O **Gerar pedido** da cotação continua com a frase dele (*"…antes de gerar o pedido"*) e passou a reconhecer o status escrito com outra
  caixa ou espaço sobrando, como as portas novas.
- Até aqui isso estava declarado desde a Etapa 40 (D5: "um pedido pode citar fornecedor inativo"); três testes antigos que congelavam o
  "inativo aceito" mudaram de lado.

### Antes → Agora

| Antes | Agora |
|---|---|
| Pedido e cotação novos ofereciam o fornecedor inativo, sem marca | Só os ativos na lista |
| Pedido/cotação para fornecedor inativo gravava | Recusado, com a frase que diz como reativar |
| Pedido antigo de fornecedor que ficou inativo: nada indicava | Aparece *"(inativo)"* com aviso, e continua salvando |
| Importação gravava pedido para fornecedor inativo | A ordem dele vai para *Linhas ignoradas*; com cadastro duplicado, vai para o ativo |
| Gerar pedido de cotação de inativo: recusado | Igual |

### As regras, com o cenário exato

- **RN-303.01** — Inative o fornecedor *X* (Compras → Fornecedores → lápis → Status *Inativo* → Salvar). Com uma tela de **Novo pedido**
  aberta **antes** disso, escolha *X*, inclua um item e salve → *"Fornecedor inativo — reative-o em Compras → Fornecedores antes de usá-lo
  no pedido"*, e nada é gravado. Abrindo **Novo pedido** de novo, *X* não está mais na lista.
- **RN-303.02** — Abra (lápis) um pedido antigo de *X* → *"⟨X⟩ (inativo)"* escolhido e o aviso embaixo → mude a observação → **Salvar** →
  salva. Troque para um fornecedor ativo e volte para *X*: a opção continua lá. Outro fornecedor inativo nunca aparece.
- **RN-303.03** — O mesmo na cotação, com *"Fornecedor inativo — reative-o em Compras → Fornecedores antes de usá-lo na cotação"*.
- **RN-303.04** — Cotação de *X* → **Gerar pedido** → *"Fornecedor inativo — reative-o em Compras → Fornecedores antes de gerar o pedido"*
  (como antes).
- **RN-303.05** — Importe uma planilha com uma ordem de *X* e outra de um fornecedor ativo → um pedido entra; as linhas de *X* aparecem em
  *Linhas ignoradas* com a frase do pedido.
- **RN-303.06** — A lista *Fornecedor* do pedido e da cotação: só ativos; o gravado inativo marcado *(inativo)*, com o aviso.

### Roteiro de teste manual (clicável)

1. **Compras → Pedidos de Compra → Novo Pedido**, escolha um fornecedor *X*, inclua um item, salve. Anote o número.
2. **Compras → Fornecedores** → lápis em *X* → Status *Inativo* → Salvar.
3. **Compras → Pedidos de Compra → Novo Pedido** → abra a lista *Fornecedor* → **Confira** que *X* não aparece.
4. Volte à lista de pedidos → lápis no pedido do passo 1 → **Confira** *"X (inativo)"* escolhido e o aviso amarelo embaixo → mude a
   observação → **Salvar pedido** → salva.
5. **Compras → Cotações → Nova Cotação** → **Confira** que *X* não aparece na lista.
6. **Compras → Fornecedores** → reative *X* → **Novo Pedido** → *X* volta à lista.

### O que a etapa NÃO cobre

- A lista de fornecedores (**Compras → Fornecedores**) continua mostrando os inativos, com o selo e o filtro — é onde se reativa.
- O fornecedor inativado enquanto um pedido está aberto na tela continua na lista daquela tela até recarregar; salvar leva a recusa do
  servidor (com a frase), sem gravar.
- O recebimento contra o pedido de um fornecedor que ficou inativo continua normal (o que foi pedido chega).
- A coluna *Fornecedor_id* da planilha, se vier, continua valendo como está escrita: se apontar para o cadastro inativo, a ordem vai para
  *Linhas ignoradas* mesmo havendo outro ativo com o mesmo CNPJ.

## Etapa 281 — A lixeira some da cotação que já virou pedido (2026-11-30)

**Em uma frase.** Na lista de cotações a lixeira aparecia também na cotação que já gerou pedido de compra: o comprador
confirmava a exclusão e só então lia que ela não podia ser excluída. Agora a lixeira aparece só na cotação sem pedido — o mesmo
critério do botão **Gerar pedido** (B96).

### O que há de novo (visível para o usuário)

- **Compras → Cotações:** a cotação com número de pedido na coluna **Pedido** fica só com o lápis (que abre a edição travada, com o
  link do pedido). A cotação sem pedido continua com a lixeira — inclusive a **rejeitada** e a **cancelada**, que não têm **Gerar pedido**
  mas podem ser excluídas.
- Para excluir uma cotação que já gerou pedido: exclua o pedido em **Compras → Pedidos**; a cotação volta a mostrar `-` na coluna
  **Pedido**, o **Gerar pedido** e a lixeira. Pedido que já teve recebimento não pode ser excluído, então a cotação dele fica sem lixeira.

### Por baixo do capô

- Só a tela mudou. O servidor continua recusando a exclusão da cotação convertida com *"Cotação ⟨número⟩ já gerou o pedido ⟨PC-…⟩ —
  não pode ser excluída"* — é o que aparece se a lista estiver desatualizada (outra pessoa gerou o pedido depois de a lista abrir).
- De passagem: um comentário de um teste de pedido dizia que a tabela de cotações não existia no ambiente de teste — falso desde a
  Etapa 40. Corrigido; só texto.

### Antes → Agora

| Antes | Agora |
|---|---|
| Lixeira em toda cotação | Lixeira só na cotação sem pedido |
| Cotação convertida: confirmar a exclusão e ler a recusa | Cotação convertida: sem lixeira; a coluna **Pedido** mostra o motivo |
| Rejeitada/cancelada sem pedido com lixeira | Igual: continua com lixeira |

### As regras, com o cenário exato

- **RN-281.01** — Cotação com pedido na coluna **Pedido** (ex.: `PC-2026-650`): na coluna **Ações** só o lápis. Cotação com `-` na coluna
  **Pedido**: lápis e lixeira (e **Gerar pedido**, se o status for *Em Análise* ou *Aprovado*).
- **RN-281.02** — A lixeira que aparece funciona como antes: *"Tem certeza que deseja excluir este item?"* → OK → *"Item excluído com
  sucesso"*.

### Roteiro de teste manual (clicável)

1. **Compras → Cotações** → numa cotação *Aprovado* sem pedido → **Gerar pedido** (carrinho) → a tela abre o pedido novo.
2. Volte a **Compras → Cotações** → **Confira** que a linha mostra o `PC-…` na coluna **Pedido** e, em **Ações**, só o lápis (sem carrinho,
   sem lixeira).
3. **Compras → Pedidos** → lixeira do pedido gerado → OK → volte a **Cotações** → **Confira** `-` na coluna **Pedido**, o carrinho e a lixeira
   de volta.
4. Numa cotação *rejeitado* sem pedido → **Confira** que há lixeira (e não há carrinho) → lixeira → OK → *"Item excluído com sucesso"*.

### O que a etapa NÃO cobre

- Não há atalho "excluir o pedido" na linha da cotação: exclui-se pelo **Compras → Pedidos** (B96).
- Lista aberta antes de outra pessoa gerar o pedido continua mostrando a lixeira até recarregar; o clique leva a recusa do servidor.

## Etapa 263 — A foto do fornecedor na ficha; três campos saem do cadastro de material (2026-11-25)

**Em uma frase.** A foto do fornecedor só aparecia e só se trocava em **Fornecedores homologados**; agora a ficha do fornecedor (Novo, Editar e
a janela do F2) mostra, troca e tira a **mesma** foto (B94). E o cadastro de material perde **Aplicação**, **Especificações Técnicas** e
**Descrição**, sem apagar o que já estava escrito (B95). Detalhe dos campos e as decisões vizinhas: seção da Etapa 263 em
`docs/almoxarifado-novidades-por-etapa.md`.

### O que há de novo (visível para o usuário)

- **Compras → Fornecedores → Novo / lápis** (e a janela do **F2** no pedido, na cotação e no grupo): nova seção **Foto**, depois de Endereço.
  Mostra a foto gravada (ou *"Sem foto"*), **Escolher foto** / **Trocar foto** com prévia, **Tirar foto**, e a nota *"JPG, PNG, GIF ou WEBP · até
  10 MB. A foto é gravada ao salvar."*. A foto vai ao **Salvar**, depois de o fornecedor gravar.
- Recusas na hora de escolher: *"Formato de imagem não suportado"* (fora dos quatro tipos) e *"Arquivo grande demais (máximo 10 MB)"*. A foto anterior continua.
- **Tirar foto** → *"A foto sai ao salvar"*; salvo, a foto some da ficha e do grupo homologado.
- Se a foto falhar depois de o fornecedor ser salvo: *"Foto não pôde ser salva, mas o fornecedor foi salvo: ⟨motivo⟩"* — o fornecedor fica salvo.
- **Compras → Materiais** (novo e editar) e a consulta do Almoxarifado: sem **Descrição**, **Aplicação** e **Especificações Técnicas**. Material
  que já tinha texto num deles mostra *"⟨Campo⟩ (campo retirado — só leitura)"* com o texto; salvar não o apaga.

### Por baixo do capô

- As funções da foto saíram da tela do grupo para um módulo comum, que a ficha e o grupo usam; as rotas de envio são as mesmas de antes.
- O salvar da ficha aceita a chave `foto` só vazia (tira); ausente, não mexe; outro valor, 400 *"Para trocar a foto, envie a imagem"*.
- O formulário de material não manda mais as três chaves; ausentes, o servidor preserva o gravado (e a conferência de edição concorrente
  não as compara).

### Antes → Agora

| Antes | Agora |
|---|---|
| A ficha do fornecedor sem foto | Foto com prévia, trocar e tirar |
| Foto só pelo grupo homologado | A mesma foto nos dois lugares |
| Material com Descrição, Aplicação e Especificações Técnicas | Saíram; o texto antigo só para leitura |

### Roteiro de teste manual (clicável)

1. **Compras → Fornecedores homologados** → um grupo → **Editar fornecedor** de um cartão → ponha uma foto → salve.
2. **Compras → Fornecedores** → lápis do mesmo fornecedor → **Confira** a mesma foto na seção **Foto** e o botão **Trocar foto**.
3. **Trocar foto** → escolha outra imagem → **Confira** a prévia → **Salvar** → volte ao grupo → **Confira** a foto nova no cartão.
4. Lápis de novo → **Tirar foto** → **Confira** *"A foto sai ao salvar"* → **Salvar** → o cartão do grupo fica sem foto.
5. Lápis → **Trocar foto** com um PDF → **Confira** *"Formato de imagem não suportado"*.
6. **Compras → Materiais → Novo** → **Confira** que não há Descrição, Aplicação nem Especificações Técnicas; Descrição Técnica e Observações
   Gerais continuam.
7. Lápis de um material antigo com Aplicação preenchida → **Confira** *"Aplicação (campo retirado — só leitura)"* com o texto → **Salvar** →
   abra de novo → o texto continua.

### O que a etapa NÃO cobre

- O arquivo da foto tirada fica na pasta do servidor (B94).
- **Tirar foto** não confere se outra pessoa trocou a foto depois de a ficha abrir (B1620 no documento do almoxarifado).
- O texto antigo dos três campos do material não se edita mais (B95).

## Etapa 260 — A busca de materiais acha pelo fornecedor (2026-11-23)

**Em uma frase.** Desde a Etapa 212 o material tem vários fornecedores, cada um com o seu código, mas a lista de materiais continuava
buscando e mostrando só o texto antigo do *Fornecedor Principal*. Agora a busca acha pelo fornecedor e a lista mostra os fornecedores (B93).
A mesma etapa pôs o Projeto na requisição e agrupou a Fila de separação — seção da Etapa 260 em `docs/almoxarifado-novidades-por-etapa.md`.

### O que há de novo (visível para o usuário)

- **Compras → Materiais** e **Almoxarifado → Materiais**: a busca (*"Buscar por nome, código, fornecedor ou código do fornecedor..."*) acha
  o material pela razão social, pelo nome fantasia, pelo código que o fornecedor usa e pela descrição comercial de qualquer fornecedor
  vinculado a ele.
- Embaixo do nome: *"Fornecedores: Aços Brasil, BETA METAIS SA"* (até três; depois *"+N"*). Sem fornecedor vinculado e com o texto antigo:
  *"Fornecedor (cadastro antigo): ⟨texto⟩"*.

### Antes → Agora

| Antes | Agora |
|---|---|
| Buscar o fornecedor ou o código dele não achava o material | Acha |
| Embaixo do nome, o texto antigo do Fornecedor Principal | Os fornecedores vinculados (o antigo só sem nenhum vinculado) |

### Roteiro de teste manual (clicável)

1. Administrador do Compras → **Compras → Materiais** → lápis de um material → **Fornecedores deste material** → vincule um fornecedor
   com o código *AB-778* → **Salvar**.
2. Na lista, **Confira** *"Fornecedores: ⟨nome⟩"* embaixo do nome. Busque parte do nome do fornecedor e depois *ab-77* → o material aparece.
3. Repita a busca em **Almoxarifado → Materiais**.

### O que a etapa NÃO cobre

- O texto antigo do Fornecedor Principal continua na busca (B93).
- Os seletores de material das outras telas (requisição, movimentação) não buscam pelo fornecedor: a busca deles é no navegador, por nome
  e código.

## Etapa 254 — Material da sobra e da remessa com "cadastro a completar" (2026-11-20)

**Em uma frase.** O material que a sobra (retalho) e a remessa a terceiros criam pelo Almoxarifado — só com código, nome, unidade e família —
chegava ao Compras igual a qualquer outro, sem NCM, custo nem fornecedor. Agora ele aparece marcado, com aviso e filtro, até o Compras
salvar o cadastro (B92).

### O que há de novo (visível para o usuário)

- **Compras → Materiais**, no topo: *"1 material criado pelo Almoxarifado (sobra ou remessa a terceiros) com o cadastro a completar: NCM,
  custo, fornecedor e o resto do cadastro. Abra e salve para tirar o aviso."* (no plural com mais de um) e o botão **Ver só esses** / **Ver
  todos**. Na linha do material, o selo **Cadastro a completar** ao lado do nome.
- No formulário (lápis) do material marcado: *"Cadastro a completar: este material foi criado pelo Almoxarifado (sobra ou remessa a
  terceiros) só com código, nome, unidade e família. Complete o cadastro e salve — ao salvar, o aviso sai."*

### Antes → Agora

| Antes | Agora |
|---|---|
| Material do retalho ou da remessa igual aos outros na lista | Aviso no topo, filtro **Ver só esses** e selo na linha |
| — | Salvar o cadastro tira a marca; reativar ou inativar não |
| Material cadastrado pelo Compras; a lista do Almoxarifado | **Igual** (sem marca, sem selo) |

### As regras, com o cenário exato

1. **Almoxarifado → Sobras e Retalhos → Gerar retalho → Criar material do retalho** (ou **Remessas a Terceiros → Criar material
   resultante**) → o material é criado e marcado.
2. **Compras → Materiais** → o aviso com a contagem; **Ver só esses** → só os marcados; **Ver todos** → a lista inteira.
3. Lápis → o aviso do formulário; **Salvar** → de volta à lista, sem aviso nem selo para ele.
4. **Inativar** o marcado → sai da contagem; **Reativar** → volta (a marca continua).
5. Material antigo, de antes desta etapa, não é marcado.

### Roteiro de teste manual (clicável)

1. Entre como almoxarife. **Sobras e Retalhos → Gerar retalho**, escolha um material de origem com família → **Criar material do retalho**,
   nome *Retalho 254* → **Criar**.
2. Entre como administrador do Compras. **Compras → Materiais**: **Confira** o aviso *"1 material criado pelo Almoxarifado …"* e o selo
   **Cadastro a completar** em *Retalho 254*.
3. **Ver só esses** → só ele. Lápis → **Confira** o aviso do formulário. Preencha o NCM → **Salvar**. **Confira:** o aviso e o selo sumiram.
4. O material da remessa nasce sem categoria: o formulário pede *"Selecione a categoria do material"* antes de salvar.

### O que a etapa NÃO cobre

- O Almoxarifado continua criando o material (tirar a criação espera a compradora — B92).
- Tirar a marca não exige campo nenhum: qualquer salvar do cadastro tira.
- Material criado antes desta etapa não é marcado.

## Etapa 238 — Explicação do CA; Nº e Validade do CA só para EPI (2026-11-18)

**Em uma frase.** A compradora perguntou o que era a "Validade do CA": os campos do CA apareciam em todo material, sem explicação.
Agora eles aparecem só quando o material é EPI, com uma frase dizendo o que é o CA.

### O que há de novo (visível para o usuário)

- **Compras → Materiais → novo ou editar** (e a consulta em Almoxarifado → Materiais): **Nº do CA** e **Validade do CA** aparecem só
  quando o Tipo de Material escolhido é de EPI (ou a categoria é *EPIs*), com a frase: *"CA é o Certificado de Aprovação do EPI
  (equipamento de proteção individual): o número e a data de validade que constam no certificado. Só vale para material do tipo EPI."*
- Para os outros materiais os dois campos não aparecem. O CA que já estava gravado continua guardado (B91).

### Antes → Agora

| Antes | Agora |
|---|---|
| Nº do CA e Validade do CA em todo material | Só em material EPI |
| Sem explicação do que é o CA | Frase explicando o Certificado de Aprovação |
| — | Trocar o tipo na tela faz os campos aparecerem ou sumirem na hora; o CA gravado não se perde |

### As regras, com o cenário exato

1. Material com Tipo de Material *Consumível* → os campos do CA não aparecem.
2. Troque o tipo para *EPI* → aparecem **Nº do CA**, **Validade do CA** e a frase *"CA é o Certificado de Aprovação do EPI…"*.
3. Um tipo de outro nome marcado como EPI em **Compras → Tipos de Material** (ex.: *Luvas e mangotes*) → os campos aparecem também.
4. Categoria *EPIs*, com qualquer tipo → os campos aparecem.
5. Material com CA gravado e tipo *Consumível* → os campos não aparecem; salvar não apaga o CA (volte o tipo para *EPI*: o número está lá).

### Roteiro de teste manual (clicável)

1. **Compras → Materiais** → lápis de um material de tipo *Consumível*: na seção técnica, sem *Nº do CA* nem *Validade do CA*.
2. **Tipo de Material** → *EPI*: os dois campos e a frase do CA aparecem logo abaixo do NCM. Preencha *Nº do CA* = *12345* e salve.
3. Abra de novo, troque o tipo para *Consumível*: os campos somem. Salve. Abra de novo e volte para *EPI*: *12345* continua lá.

### O que a etapa NÃO cobre

- O CA não é obrigatório para EPI no cadastro (a Entrega de EPI é que recusa EPI sem CA ou vencido, como já fazia).
- Um EPI cadastrado com o tipo errado não mostra o CA até o tipo ser corrigido (B91).

## Etapa 216 — Tipo de Material escolhido de uma lista (2026-11-13)

**Em uma frase.** O campo Tipo de Material do cadastro de material era digitado, e cada um escrevia de um jeito. Agora ele é escolhido
da lista cadastrada em **Compras → Tipos de Material**, como a Categoria.

### O que há de novo (visível para o usuário)

- **Compras → Materiais → novo ou editar**: o **Tipo de Material** é uma lista para escolher.
- Material com um tipo digitado que não está na lista mostra *"⟨tipo⟩ (fora da lista)"*; salvar sem mexer mantém o que estava.

### Por baixo do capô

- A regra de qual prateleira aceita qual tipo passa a reconhecer o tipo sem diferença de acento ou de maiúscula (B90).

### Antes → Agora

| Antes | Agora |
|---|---|
| Tipo de Material digitado à mão | Escolhido da lista do cadastro |
| *CONSUMÍVEL* não entrava na prateleira que aceita *consumivel* | Entra: a comparação ignora acento e maiúscula |

### As regras, com o cenário exato

1. Material novo → Tipo de Material → a lista com os tipos ativos do cadastro (*Consumível*, *EPI*…).
2. Material que tinha *CONSUMÍVEL* digitado → a lista mostra *Consumível* selecionado.
3. Material com *Chapa grossa* digitado → *"Chapa grossa (fora da lista)"* selecionado.
4. Entrada de um material *Consumível* numa posição que só aceita *consumivel* → aceita; de um material *Chapa* → *"Localização ⟨código⟩ não
   aceita o tipo de material 'CHAPA'"*.

### Roteiro de teste manual (clicável)

1. **Compras → Materiais** → lápis de um material → **Tipo de Material** → escolha *EPI* → salvar → abra de novo: *EPI*.
2. **Almoxarifado → Configurações → Localizações** → numa posição, *Tipos de material permitidos* = *consumivel*.
3. Dê entrada de um material de tipo *Consumível* nessa posição: aceita.

### O que a etapa NÃO cobre

- A lista de tipos permitidos da localização continua sendo outra lista (B90).

## Etapa 215 — Categorias e Tipos de Material cadastrados no Compras (2026-11-13)

**Em uma frase.** Seguindo o pedido do Compras (o Almoxarifado não cadastra nada), as categorias e os tipos de material saem de
Almoxarifado → Configurações e passam a ser cadastrados em **Compras → Categorias** e **Compras → Tipos de Material**.

### O que há de novo (visível para o usuário)

- **Compras → Categorias** e **Compras → Tipos de Material** (menu do Compras, depois de Famílias): as mesmas listas e os mesmos botões
  de antes, para o administrador do módulo Compras e os administradores do sistema.
- **Almoxarifado → Configurações → Categorias / Tipos de Material**: só consulta, para todos, com a frase do lugar novo.

### Antes → Agora

| Antes | Agora |
|---|---|
| Categorias e tipos se cadastravam no Almoxarifado | Se cadastram no Compras, por quem cadastra material |
| As abas do Almoxarifado tinham os botões para o perfil Administrador | As abas só consultam, para todos |

### As regras, com o cenário exato

1. Administrador do Compras → **Compras → Categorias** → *Nova Categoria* → *Aço inox* → salvar: *"Categoria criada!"*; nome repetido →
   *"Já existe uma categoria com este nome"*.
2. **Compras → Tipos de Material** → *Novo Tipo de Material* sem nome → *"Nome é obrigatório"*.
3. Comprador sem ser administrador do Compras → as duas telas mostram *"Seu acesso não permite cadastrar categorias e tipos de material.
   Peça a um administrador do sistema para marcar você como administrador do módulo Compras."*
4. Gravar pelo Almoxarifado (pela API) → *"O cadastro de categorias é feito em Compras → Categorias."* ou *"O cadastro de tipos de
   material é feito em Compras → Tipos de Material."*

### Roteiro de teste manual (clicável)

1. Entre como administrador do módulo Compras → **Compras → Categorias** → crie *Aço inox*; renomeie; desative; reative.
2. **Compras → Tipos de Material** → crie *Consumível de solda* com um ícone e uma cor.
3. **Compras → Materiais → Novo Material**: a categoria nova aparece na lista.
4. Entre como Administrador do almoxarifado → **Almoxarifado → Configurações → Categorias** e **→ Tipos de Material**: as listas, a
   frase e nenhum botão.

### O que a etapa NÃO cobre

- O campo Tipo de Material do formulário de material continua texto livre — próximo item da fila (escolher de uma lista).
- A sobra e a remessa a terceiros ainda criam material pelo Almoxarifado (formato restrito) — a rever.

## Etapa 211 — Famílias e subfamílias cadastradas no Compras (2026-11-13)

**Em uma frase.** O Compras pediu que o Almoxarifado não faça nenhum cadastro — só consulte, receba, libere e dê saída. As famílias e
subfamílias de material, que se cadastravam em Almoxarifado → Configurações, agora se cadastram em **Compras → Famílias**.

### O que há de novo (visível para o usuário)

- **Compras → Famílias** (menu novo do Compras): a mesma árvore de famílias e subfamílias, com *Nova Família*, *Nova subfamília*,
  *Editar*, *Inativar* e *Reativar*, para o administrador do módulo Compras e os administradores do sistema. O *Ver* de cada item abre
  o material em Compras → Materiais.
- **Almoxarifado → Configurações → Famílias**: só consulta, para todos, com a frase *"O cadastro de famílias é feito em Compras → Famílias."*
- No formulário de material do Compras, sem família cadastrada, a dica aponta *Compras → Famílias*.

### Antes → Agora

| Antes | Agora |
|---|---|
| Família se cadastrava no Almoxarifado, pelo administrador do almoxarifado | Família se cadastra no Compras, por quem cadastra material |
| A aba Famílias do Almoxarifado tinha os botões para o perfil Administrador | A aba só consulta, para todos |
| As mensagens mandavam reativar a família no Almoxarifado | Mandam reativar em *Compras → Famílias (administrador do módulo Compras)* |

### As regras, com o cenário exato

1. Administrador do módulo Compras → **Compras → Famílias** → *Nova Família* → nome *Parafusos* → salvar: *"Família criada!"*.
2. Comprador sem ser administrador do Compras → **Compras → Famílias**: *"Seu acesso não permite cadastrar famílias. Peça a um
   administrador do sistema para marcar você como administrador do módulo Compras."*
3. Qualquer pessoa, gravando família pelo Almoxarifado (pela API) → *"O cadastro de famílias é feito em Compras → Famílias."*
4. Na aba de consulta do Almoxarifado, uma subfamília ativa sob família inativa → *"Reative a família ou inative a subfamília em
   Compras → Famílias."*
5. As regras de sempre continuam iguais no Compras (dois níveis, código gerado, inativar com itens ou subfamílias ativas recusado,
   aviso de edição simultânea).

### Roteiro de teste manual (clicável)

1. Entre como administrador do módulo Compras → **Compras → Famílias** → *Nova Família* → *Parafusos* → salvar.
2. No cartão de *Parafusos* → *Nova subfamília* → *Sextavados* → salvar.
3. **Compras → Materiais → Novo Material**: a família e a subfamília aparecem para escolher.
4. Entre como Administrador do almoxarifado → **Almoxarifado → Configurações → Famílias**: a árvore aparece, com a frase e sem botões.

### O que a etapa NÃO cobre

- Categorias e Tipos de Material continuam no Almoxarifado — próximo item da fila.
- A sobra e a remessa a terceiros ainda criam material pelo Almoxarifado (formato restrito) — a rever.
- Famílias do Comercial (produtos da proposta) são outra coisa e não mudam.

## Etapa 214 — Histórico de preços por fornecedor no material (2026-11-13)

**Em uma frase.** A compradora pediu para ver, no próprio material, por quanto cada fornecedor já cotou e vendeu — para negociar e
escolher o fornecedor sem abrir pedido por pedido.

### O que há de novo (visível para o usuário)

- **Compras → Materiais → editar um material → Fornecedores deste material**: abaixo da lista, o quadro **Histórico de preços**,
  com Data, Fornecedor, Origem (Cotação ou Pedido, com o número), Quantidade e Preço unitário, do mais recente para o mais antigo, e
  o filtro **Todos os fornecedores** quando há mais de um.

### Antes → Agora

| Antes | Agora |
|---|---|
| O preço ficava espalhado pelas cotações e pedidos | O material mostra todos os preços cotados e comprados, por fornecedor |
| O cadastro do fornecedor guardava só o último preço digitado | O histórico vem das cotações e dos pedidos reais, com o número |

### As regras, com o cenário exato

1. Cotar o material com o fornecedor *A* a R$ 45,90 e gerar o pedido → duas linhas: *Pedido PC-…* e *Cotação COT-…*, as duas a R$ 45,90.
2. Cotação rejeitada → aparece como *"Cotação COT-… (rejeitada)"*.
3. Cotação excluída, pedido cancelado ou rejeitado → não aparecem.
4. Material sem cotação nem pedido → *"Nenhum preço cotado ou comprado para este material ainda."*
5. Mostra no máximo os 100 preços mais recentes.

### Roteiro de teste manual (clicável)

1. **Compras → Cotações → Nova** → fornecedor *A* → o material → preço *45,90* → salvar → **Gerar pedido**.
2. Outra cotação com o fornecedor *B*, preço *50* → salvar.
3. **Compras → Materiais** → lápis do material → **Histórico de preços**: as três linhas, a mais recente em cima.
4. No filtro, escolha *B*: só a cotação dele.

### O que a etapa NÃO cobre

- Gráfico de evolução do preço e média por fornecedor.
- O histórico na ficha de consulta do Almoxarifado (o cadastro é do Compras).

## Etapa 213 — O código do fornecedor na cotação e no pedido de compra (2026-11-12)

**Em uma frase.** Com os fornecedores de cada material cadastrados (Etapa 212), a compradora pediu que o código que o fornecedor
usa apareça na cotação e no pedido de compra — inclusive no impresso que vai para ele —, para o fornecedor reconhecer o item sem
traduzir o código da GMP.

### O que há de novo (visível para o usuário)

- **Compras → Cotações / Pedidos de compra → novo ou editar**: na coluna **Código** dos itens, abaixo do código GMP, aparece
  **Forn.: ⟨código⟩** do fornecedor escolhido. Trocar o fornecedor troca o código.
- **Pedido impresso (PDF)**: na coluna **Material**, abaixo do código GMP, *"Cód. fornecedor: ⟨código⟩"*.

### Por baixo do capô

- Cada linha de cotação e de pedido guarda o código do fornecedor ao salvar (B86). O pedido gerado de uma cotação leva o mesmo.

### Antes → Agora

| Antes | Agora |
|---|---|
| A linha do pedido só tinha o código da GMP | Tem também o código que o fornecedor usa, na tela e no impresso |
| O fornecedor precisava traduzir o código da GMP | O impresso mostra os dois códigos, o da GMP como principal |

### As regras, com o cenário exato

1. Material com o fornecedor do pedido vinculado e código *45879* → a linha mostra *Forn.: 45879* e o impresso *"Cód. fornecedor: 45879"*.
2. Material sem vínculo com aquele fornecedor (ou vínculo sem código) → só o código GMP, sem a linha de baixo.
3. Trocar o fornecedor do pedido → o código de baixo muda para o do novo fornecedor (ou some).
4. Mudar o código no material depois de emitir o pedido → o pedido continua com o código antigo até ser editado e salvo de novo.

### Roteiro de teste manual (clicável)

1. **Compras → Materiais** → lápis de um material → **Fornecedores deste material** → vincule o fornecedor *A* com código *45879*.
2. **Compras → Pedidos de compra → Novo** → fornecedor *A* → adicione o material: a coluna Código mostra *Forn.: 45879*.
3. Troque o fornecedor para *B* (sem vínculo): a linha *Forn.:* some. Volte para *A* e salve.
4. Abra o PDF do pedido: na coluna Material, *"Cód. fornecedor: 45879"* abaixo do código GMP.
5. Repita em **Cotações → Nova** e gere o pedido: o pedido gerado traz o mesmo código.

### O que a etapa NÃO cobre

- Digitar o código do fornecedor direto na linha do pedido (B86).
- A cotação não tem impresso próprio; o código aparece na tela dela e no pedido gerado.
- O histórico de preços por fornecedor — próximo item da fila.

## Etapa 212 — Vários fornecedores para o mesmo material (2026-11-12)

**Em uma frase.** A compradora mostrou que o mesmo material vem de vários fornecedores — o inox, de uns cinco —, cada um com o seu
código, e que um campo único de "fornecedor principal" não serve. Agora o material tem a lista dos seus fornecedores, cada um com o
código, a descrição e o preço dele, e o código da GMP continua sendo o principal.

### O que há de novo (visível para o usuário)

- **Compras → Materiais → editar um material**: nova seção **Fornecedores deste material**, com **Vincular fornecedor**, editar e
  remover. Cada linha: fornecedor, código no fornecedor, descrição do fornecedor, unidade e preço. Grava na hora.
- Material novo: a seção diz *"Salve o material para vincular os fornecedores (cada um com o seu código)."*
- Os campos **Fornecedor Principal** e **Código no Fornecedor** saíram do formulário. Se o material tinha um fornecedor digitado que
  não virou linha, a seção mostra *"Fornecedor informado antes (texto livre): …"* para vincular à mão.

### Por baixo do capô

- O vínculo é a linha da lista de itens do fornecedor (B83). Um fornecedor uma vez por material.
- O fornecedor digitado antes virou linha quando o nome bateu com um só fornecedor cadastrado (B84).
- Pela lista de itens do fornecedor, a linha de um material só muda por quem cadastra material (B85).

### Antes → Agora

| Antes | Agora |
|---|---|
| Um "Fornecedor Principal" e um "Código no Fornecedor", texto livre | Lista de fornecedores do material, cada um escolhido do cadastro, com código, descrição e preço dele |
| Mesmo material de outro fornecedor = código perdido ou material duplicado | Um material, N fornecedores, o código GMP como principal |
| A lista de itens do fornecedor não sabia qual material da GMP era cada item | A linha vinculada guarda o material (e o servidor devolve o código GMP dela) |

### As regras, com o cenário exato

1. Vincular o mesmo fornecedor duas vezes no mesmo material → *"Este fornecedor já está vinculado a este material."*
2. Salvar sem escolher o fornecedor → *"Escolha o fornecedor."* (na própria tela).
3. Fornecedor inativo → *"Fornecedor inativo."* (a lista de escolha já não o mostra).
4. Preço negativo ou não numérico → *"Preço inválido."*
5. Descrição do fornecedor em branco → grava o nome do material.
6. Quem não é administrador do módulo Compras (nem do sistema) não vê a seção: o cadastro de material inteiro é dele.

### Roteiro de teste manual (clicável)

1. Entre como administrador do módulo Compras → **Compras → Materiais** → lápis de um material.
2. Desça até **Fornecedores deste material** → **Vincular fornecedor** → escolha um fornecedor, código *INX-001*, preço *45,90* →
   **Salvar fornecedor**. A linha aparece com R$ 45,90.
3. **Vincular fornecedor** de novo: o fornecedor já vinculado não aparece na lista de escolha. Escolha outro, código *CH-304*.
4. Lápis da primeira linha → preço *50* → salvar. Lixeira da segunda → confirmar: a linha some.
5. Abra **Compras → Materiais → Novo Material**: a seção mostra só a frase de salvar antes.

### O que a etapa NÃO cobre

- O código do fornecedor na cotação e no pedido de compra — próximo item da fila (estimativa de 12/11, item 3).
- O histórico de preços por fornecedor — item 4 da mesma estimativa.
- A busca da lista de Materiais continua procurando no "Fornecedor Principal" antigo, não nos fornecedores vinculados.
- A tela da lista de itens do fornecedor (Fornecedores homologados → fornecedor) mostra a planilha, não a lista de itens; a coluna
  "Material GMP" prevista no plano não tem onde aparecer. O servidor já devolve o código (`material_codigo`).
- A ficha de consulta do Almoxarifado não mostra os fornecedores (o cadastro é do Compras).

## Depois da Etapa 193 — Compras → Materiais com a mesma lista do Almoxarifado (2026-11-04)

**Em uma frase.** O André perguntou por que **Compras → Materiais** ficou diferente da tela de Materiais do Almoxarifado: o pedido era
**mudar a tela de lugar**, não fazer outra. A lista do Compras tinha sido escrita do zero na Etapa 192, com menos colunas e menos
filtros, e a 193 só acrescentou inativar e reativar. Agora as duas telas usam a **mesma lista**.

**A Etapa 192 errou aqui.** A RN-192.10 descrevia a lista do Compras como "a lista do cadastro de material" e o executor fez uma lista
nova (Código, Material, Família, Unidade, NCM; só busca e situação). O pedido do André (30/10, item 6) era *"Incluir o cadastro de
materiais na tela do módulo de compras"* — a mesma tela. Ninguém conferiu a lista nova contra a antiga.

### Antes → Agora

| Antes | Agora |
|---|---|
| Compras → Materiais com 6 colunas: Código, Material, Família, Unidade, NCM, Ações | As 9 colunas do Almoxarifado: Foto, Código, Material (selo do dono e fornecedor), Família, Categoria, Quantidade (barra, mín/máx), Localização, Status, Ações |
| Filtros: busca e Ativos/Inativos | Busca, **Todas categorias**, **Todas famílias** (árvore, com subfamílias), **Todos status** (OK, Crítico, Zerado, Inativos) e **Limpar filtros** |
| Uma lista em cada módulo, cada uma com o seu código | Uma lista só (`TabelaMateriais`), usada pelas duas telas; cada uma põe os seus botões |

### Os cenários

1. Entre com o administrador do módulo Compras em **Compras → Materiais**: a tela tem as mesmas colunas e filtros de **Almoxarifado →
   Materiais**.
2. Escolha uma **subfamília** em *Todas famílias*: só os materiais dela aparecem (como no Almoxarifado).
3. Escolha **Inativos** em *Todos status*: as linhas têm **Reativar** em vez de **Inativar**.
4. Os botões das linhas: no Compras, **Editar** e **Inativar/Reativar**; no Almoxarifado, os da operação (extrato, requisitar, mapa,
   etiqueta, plano de inspeção, entrada/saída rápida, anexos) e **Ver**.

### O que NÃO cobre

- A coluna **NCM** saiu da lista do Compras (a do Almoxarifado nunca teve). O NCM continua no formulário do material e no pedido.
- Os botões de estoque e os **anexos** não vieram para o Compras (B82).
- Testes: tela 208 suítes, 2874/2874; build ok. Não foi aberta num navegador (a extensão do Chrome não estava conectada).

## Etapa 193 — Cadastro de material só no Compras; a OS em cada item do pedido (2026-10-30)

**Em uma frase.** Dois pedidos da empresa no mesmo dia da 192: **só o Compras cadastra material** — o Almoxarifado passa a só consultar
(e liberar, como já fazia) — e cada **item do pedido de compra ganha a sua OS**, digitada, para justificar a compra (sugestão do usuário:
a OS de verdade é dada na liberação do material). A OS por item substituiu o plano de "várias OS" de 25 h, que mexia no recebimento.

### O que há de novo (visível para o usuário)

- **Almoxarifado → Materiais:** sem *Novo Material*, *Editar*, *Inativar*, *Reativar* e foto; cada linha tem **Ver** (a ficha do material
  só para leitura) e a lista avisa *"O cadastro de materiais é feito em Compras → Materiais."*. O painel e as configurações do
  Almoxarifado perderam os atalhos de novo material; o lápis dos itens de família virou **Ver**.
- **Compras → Materiais:** filtro de inativos, **Inativar**/**Reativar**, **foto** e o **Proprietário**. Só o administrador do módulo
  Compras (e os administradores do sistema) usa; os outros veem *"Seu acesso não permite cadastrar material. Peça a um administrador do
  sistema para marcar você como administrador do módulo Compras."*
- **Pedido de compra:** coluna **OS** em cada item (com as OS cadastradas como sugestão, mas aceita qualquer texto); a OS do item sai no
  documento impresso (coluna OS, só quando algum item tem), no Excel (coluna *OS do item*) e a busca da lista acha por ela.
- **Sobra e remessa:** a mensagem de material sem família agora manda cadastrar em Compras → Materiais.

### Por baixo do capô

- K1 `19c69056` (Compras completa: gate só admin do Compras, foto, inativar/reativar, proprietário) e `d08fe42d` (Almoxarifado só
  consulta: 403 *"O cadastro de material é feito em Compras → Materiais."* no PUT, DELETE e foto do Almoxarifado, para todos; chave
  `ALMOX_CADASTRO_MATERIAL`).
- O1 `6a944fb5` (servidor: `itens_pedido_compra.os_texto`, documento, busca, Excel, importação) e `506abcb4` (formulário).
- Integração `d378f91d`. Revisão adversarial (2 revisores): 5 correções e 5 testes — `4aff81aa` (B79), `d750afd2` (mensagem de quem
  reativa), `1bf416a6`/`ef76ab8a` (B74 e `tipos-material`), `a3c9ab8c` (textos de sobra e remessa), `a156987d` (B81), `417600ed`,
  `7f6c5f8e`, `400547b3`, `262c6bd5` (testes).

### Antes → Agora

| Antes | Agora |
|---|---|
| Material cadastrado no Almoxarifado (e, desde a 192, também no Compras) | **Só no Compras**; o Almoxarifado consulta |
| Almoxarife, Engenharia e Administrador do Almoxarifado cadastravam | Só o **administrador do módulo Compras** (e os do sistema) |
| Foto, inativar e proprietário só no Almoxarifado | No Compras |
| Pedido com uma OS no cabeçalho | Além dela, **uma OS por item**, para justificar a compra |

### As regras, com o cenário exato

- **RN-193.01 — consulta.** Almoxarifado → Materiais → **Ver** num material: a ficha abre com tudo apagado e sem *Salvar*. Um endereço
  antigo `…/materiais/editar/12` abre a ficha; `…/materiais/novo` volta para a lista.
- **RN-193.02 — o sistema recusa.** Editar, inativar ou trocar a foto pelo Almoxarifado (por outro caminho que não a tela): *"O cadastro de
  material é feito em Compras → Materiais."* — para todos, até o administrador do sistema.
- **RN-193.03 — quem cadastra.** Entre como almoxarife → Compras → Materiais: aparece o aviso de acesso. Como administrador do Compras: a
  lista, *Novo Material*, *Editar*.
- **RN-193.04 — inativar pelo Compras.** Compras → Materiais → **Inativar** → confirme *"Inativar o material "…"?"*: com saldo, o sistema
  recusa como no Almoxarifado; a mensagem termina com *"Seu perfil (COMPRAS) não movimenta estoque: peça isso ao almoxarifado."*.
- **RN-193.06 — o Compras não mexe em estoque.** Desligar série/lote de um material que já teve série/lote: *"Não é possível desligar o
  controle por número de série do material X: ele já tem séries registradas. …"* (B79).
- **RN-193.07 — OS do item.** Novo pedido → dois itens → OS *OS 5101* num e *OS 5102 obra norte* no outro → salvar → **Documento (PDF)**:
  coluna OS com as duas. Mais de 60 caracteres: *"OS do item: no máximo 60 caracteres."*.
- **RN-193.08 — só justificativa.** Receba o pedido no Almoxarifado: nada fica reservado por causa da OS do item.

### Roteiro de teste manual (clicável)

1. Entre como **almoxarife** → Almoxarifado → Materiais: sem *Novo Material*; clique **Ver** num material: tudo apagado.
2. Entre como **administrador do Compras** → Compras → Materiais → **Novo Material** → salve; **Inativar** e depois **Reativar** pelo filtro.
3. Compras → Pedidos → Novo → dois itens com OS diferentes → salvar → Documento (PDF) e Exportar Excel: a OS de cada item aparece.
4. Almoxarifado → Sobras → gere um retalho: continua funcionando.

### O que a etapa NÃO cobre

- **Ligar série/lote num material que já tem saldo sem identificação** e **trocar o dono de material com histórico** ficaram sem tela (o
  Compras não mexe em estoque e o Almoxarifado não edita o cadastro). Se for preciso, a chave `ALMOX_CADASTRO_MATERIAL` (A12) reabre o
  caminho pelo sistema, sem tela.
- Material criado pelo Almoxarifado (sobra, remessa) **não leva saldo inicial**: o saldo entra pelas Movimentações.
- A tela de estoques mínimos grava *ponto de pedido* e o Compras e a sugestão de compra usam *ponto de reposição* — diferença antiga,
  não mexida aqui.
- Uma falha intermitente na verificação (576/577, não reproduzida na rodada seguinte, 577/577, com outra suíte rodando ao mesmo tempo
  na máquina) — o arquivo não foi identificado.

## Etapa 192 — CPF e maiúsculas no fornecedor, OS digitada e NCM preenchido no pedido, materiais dentro do Compras (2026-10-30)

**Em uma frase.** Seis pedidos da empresa de 30/10: o fornecedor **pessoa física** passa a ter **CPF**; a ficha do fornecedor grava os
textos em **MAIÚSCULAS**; o pedido de compra aceita uma **OS digitada** quando a OS não está cadastrada; o **NCM e o peso** do material
já aparecem no item do pedido ao incluir; e o módulo Compras ganha a tela **Materiais**, onde o **administrador do Compras** inclui e
edita material sem depender do almoxarife. O sétimo pedido — **várias OS no mesmo pedido** — ficou só **planejado** (25 h, oito
partes, seis perguntas para a empresa): `docs/superpowers/plans/2026-10-30-compras-varias-os-no-pedido-planejamento.md`.

**O print do NCM** é a tela **Compras → Pedidos de compra → Novo pedido → item → "detalhes" (IPI, NCM, peso e observação)**: o texto
"o do cadastro do material" era a dica do campo vazio. O NCM **estava** no material; a busca de material do pedido é que não o trazia,
e o sistema só o completava ao salvar.

### O que há de novo (visível para o usuário)

- **Ficha do fornecedor:** campo **CPF** (`000.000.000-00`) ao lado do CNPJ; os textos aparecem e são gravados em maiúsculas.
- **Lista de fornecedores:** coluna **CNPJ / CPF**; a busca acha pelo CPF (com ou sem pontos) e por nome com acento.
- **Documento do pedido:** fornecedor só com CPF imprime **CPF** no lugar do CNPJ.
- **Pedido de compra:** no campo OS, a opção **"OS não cadastrada — digitar"** abre um campo de texto (até 60 caracteres); a OS digitada
  aparece na lista, na busca, no Excel e no documento (`OS: …`).
- **Item do pedido:** NCM e peso já vêm preenchidos com os do material.
- **Recebimento (Almoxarifado):** fornecedor só com CPF aparece com **CPF** no painel do pedido e na lista de fornecedores; o campo
  do documento passa a se chamar **CNPJ / CPF do Fornecedor**.
- **Compras → Materiais** (menu lateral): lista, **Novo material** e **Editar**, com o mesmo formulário do Almoxarifado (sem foto e sem
  saldo inicial).
- **Portal da Frota:** **← Voltar** no topo dos formulários (Etapa 10 da Frota, `docs/frotas/novidades-por-etapa.md`).

### Por baixo do capô

- `fornecedores.cpf` e `pedidos_compra.snap_fornecedor_cpf` (o CPF fica **congelado** no pedido emitido, como o CNPJ) — `ad99f567`.
- Maiúsculas no servidor (`toLocaleUpperCase('pt-BR')`, acento mantido) nos 7 textos livres: razão social, nome fantasia, inscrição
  estadual, contato, endereço, cidade, estado — `e8bd4374`.
- `pedidos_compra.os_texto`, exclusivo com `os_id`, conferido no **estado final** do PUT — `003a73fb`.
- `GET /api/compras/materiais` devolve `ncm` e `peso_unitario` — `3235fdbe`.
- Rotas `/api/compras/materiais/cadastro` (lista, detalhe, incluir, editar) e `/api/compras/materiais/aux/*`, que reusam os **mesmos**
  handlers do Almoxarifado — `bcbd4ed2`; acesso do administrador do módulo Compras — `950c70d8`.
- Revisão adversarial (3 revisores): 6 correções e 13 testes que faltavam — `7b2143fd` (Compras nunca mexe em saldo), `3be6487d`
  (busca com acento depois das maiúsculas: pedidos, cotações, recebimento, fornecedores), `ef5ca142` (corrida CPF × CNPJ na gravação),
  `18b1bfc4` (NCM longo; CPF no recebimento), `2acd4dcc` (proprietário só leitura no Compras), `3a293902` (testes).
- Teste de integração que cruza as três frentes: `comprasEtapa192Integracao.api.test.js` (5 passos).

### Antes → Agora

| Antes | Agora |
|---|---|
| Fornecedor pessoa física sem lugar para o CPF | Campo **CPF**, com conferência dos dígitos |
| Ficha do fornecedor gravava como foi digitado | Textos livres gravados em **MAIÚSCULAS** (o e-mail não muda) |
| Pedido só aceitava OS cadastrada | **"OS não cadastrada — digitar"** |
| Item novo do pedido com NCM e peso vazios ("o do cadastro do material") | NCM e peso do material já preenchidos |
| Só o almoxarife (ou engenharia) cadastrava material, e só pelo Almoxarifado | **Compras → Materiais**, também para o **administrador do Compras** |

### As regras, com o cenário exato

- **RN-192.01/02 — CPF conferido.** Compras → Fornecedores → Novo → CPF `111.111.111-11` → Salvar: *"CPF inválido. Verifique os dígitos."*.
  Com `529.982.247-25`: grava.
- **RN-192.03 — CPF ou CNPJ, não os dois.** Preencha os dois e salve: *"Preencha o CPF ou o CNPJ, não os dois."*. Vale também na edição
  (um fornecedor com CPF que recebe um CNPJ sem apagar o CPF).
- **RN-192.04 — o CPF aparece onde o CNPJ aparecia.** Na lista (coluna CNPJ / CPF), na busca (digite `52998224725`) e no documento do
  pedido emitido para esse fornecedor (linha **CPF**).
- **RN-192.05 — maiúsculas.** Digite `joão da silva` em Razão social e `são paulo` em Cidade: a tela já mostra `JOÃO DA SILVA` / `SÃO PAULO`
  e é assim que fica gravado. O **e-mail** fica como foi digitado.
- **RN-192.06 — os antigos não mudam sozinhos.** Fornecedor cadastrado antes continua como estava até alguém salvar a ficha dele (ou
  vincular/remover do grupo, que salva a ficha).
- **RN-192.07 — OS digitada.** Novo pedido → OS: **OS não cadastrada — digitar** → `OS 7781 externa` → Salvar. Com mais de 60 caracteres:
  *"OS digitada: no máximo 60 caracteres."*. OS da lista e digitada ao mesmo tempo (só pela API): *"Escolha a OS da lista ou digite, não
  os dois."*; valor que não é texto: *"OS digitada inválida."*.
- **RN-192.08 — OS digitada é só texto.** O pedido com OS digitada é, para o recebimento, um pedido de **estoque**: o material que chega
  **não** fica reservado para OS nenhuma, a OS digitada não aparece no Almoxarifado e não entra no encerramento da OS.
- **RN-192.09 — NCM e peso.** Novo pedido → busque um material que tem NCM → incluir → "detalhes": o NCM e o peso já estão lá. NCM
  com mais de 10 caracteres no cadastro do material não é copiado (o campo do pedido aceita até 10); o sistema completa ao salvar.
- **RN-192.10 — Materiais no Compras.** Compras → Materiais → Novo material: o mesmo formulário do Almoxarifado, sem foto e sem saldo
  inicial. Editar não inativa: *"Inativar ou reativar material é feito no Almoxarifado."* (só pela API; a tela não oferece).
  Saldo inicial pelo Compras: *"Saldo inicial é lançado no Almoxarifado."* (para todos, inclusive o administrador do sistema). Ligar
  controle por lote/série num material com saldo e trocar o dono de material com histórico também são recusados pelo Compras (seja
  qual for o perfil): é trabalho de estoque. O **Proprietário** aparece só para leitura: *"O proprietário é definido no Almoxarifado."*;
  material novo pelo Compras nasce como estoque da GMP.
- **RN-192.11 — quem pode.** O **administrador do módulo Compras** (marcado no cadastro de usuário) e quem tem perfil **Almoxarife**,
  **Engenharia** ou **Administrador** no Almoxarifado. Os outros veem: *"Seu acesso não permite cadastrar material. Peça a um
  administrador do sistema para marcar você como administrador do módulo Compras (ou para lhe dar o perfil de Almoxarife ou Engenharia
  no Almoxarifado)."*. O administrador do Compras **não** ganha nada dentro do Almoxarifado (excluir, foto, saldo continuam lá, com o
  perfil que ele já tinha).

### Roteiro de teste manual (clicável)

1. **CPF:** Compras → Fornecedores → Novo → Razão social `joão teste`, CPF `529.982.247-25` → Salvar. A lista mostra `JOÃO TESTE` e o CPF.
   Edite e preencha também um CNPJ → Salvar: aparece *"Preencha o CPF ou o CNPJ, não os dois."*.
2. **OS digitada:** Compras → Pedidos → Novo → fornecedor `JOÃO TESTE` → OS: **OS não cadastrada — digitar** → `OS 7781` → inclua um
   material com NCM → abra "detalhes" do item: NCM preenchido → Salvar → **Documento (PDF)**: `OS: OS 7781` e a linha **CPF**.
3. **Materiais:** entre com um usuário **administrador do módulo Compras** (sem perfil no Almoxarifado) → Compras → **Materiais** →
   Novo material → salve → ele aparece na busca de material do pedido.
4. **Sem acesso:** entre com um comprador comum → Compras → Materiais: aparece o aviso de acesso.

### O que a etapa NÃO cobre

- **Várias OS no mesmo pedido** — só planejado (acima).
- ~~Pedido aberto **pela Reposição** nasce com NCM e peso vazios na tela~~ — **resolvido em 2026-10-30** (`44ac519b`): a pré-carga busca
  o material pelo código e copia NCM e peso.
- Os fornecedores antigos **não** foram convertidos para maiúsculas.
- A **remessa** do Almoxarifado continua mostrando só o CNPJ do fornecedor (o recebimento já mostra o CPF).
- Excluir material, trocar foto e mexer em saldo continuam só no Almoxarifado.
- A importação de pedidos por planilha não lê OS (nem cadastrada nem digitada), como antes.

## Etapa 111 — O log de acesso negado com o nome do módulo; o nome e a rota de cada módulo numa fonte só (2026-10-15)

**Em uma frase.** Quem abre **Administração → Logs de Auditoria** via o mesmo módulo com dois nomes — "Almoxarifado" quando
a negação vinha da tela, `almoxarifado` quando vinha do servidor — e não conseguia filtrar por Almoxarifado, Frota,
TODOLIST nem pelas engenharias; agora o nome é um só, o filtro tem os 11 módulos, e as listas de nome e de rota de módulo
que estavam copiadas à mão em várias telas leem uma fonte só, com um teste que avisa se cliente e servidor divergirem.

### O que há de novo (visível para o usuário)
- **Logs de Auditoria → coluna Módulo:** as negações que o servidor registra em Almoxarifado, Engenharia / Projetos, Frota
  e TODOLIST aparecem com o **nome** (eram a chave: `almoxarifado`, `frota`…). A das rotas de materiais de escritório
  (que valem para as duas engenharias) aparece *"Cálculos de Engenharia ou Engenharia / Projetos"*. Linhas antigas ficam
  como estavam (A10).
- **Logs de Auditoria → filtro "Todos os Módulos":** 11 opções (Comercial, Compras, Financeiro, Operacional, Cálculos de
  Engenharia, Engenharia / Projetos, Almoxarifado, Frota, TODOLIST, Administrativo, Administração); eram 6, e o Admin se
  chamava "Admin" no filtro e "Administração" na coluna.
- **Entrando em Cálculos de Engenharia:** *"Carregando Cálculos de Engenharia..."* (era "Carregando Engenharia...").
- Nada mais muda: acesso negado, seleção de módulos, menus e quem entra onde são os mesmos.

### Por baixo do capô
- **Servidor:** `services/modulosSistema.js` ganhou `nome` por módulo e `nomeDoModulo` (chave desconhecida volta crua;
  `a|b` vira "A ou B"); o registro do 403 saiu do `index.js` para `services/acessoNegadoLog.js` (o mesmo corpo,
  executado em teste contra o SQLite com a DDL de produção). Os dois portões de módulo (`checkModulePermission`,
  `checkAnyModulePermission`) saíram do `index.js` para `services/portaoDeModulo.js`, **com o mesmo corpo** — achado da
  revisão final: nenhum teste executava os portões (o ambiente de teste usa um falso), e trocar a regra do "sem grupo"
  para liberar tudo não derrubava nada. Agora `portaoDeModulo.api.test.js` os roda com banco de verdade. Prova de boot:
  `node index.js` numa pasta de dados vazia, um usuário sem permissão → 403 em Frota, Almoxarifado e materiais de
  escritório, e o log com "Frota", "Almoxarifado" e "Cálculos de Engenharia ou Engenharia / Projetos".
- **Cliente:** `constants/modulosMeta.js` ganhou `NOMES_MODULO` (acesso negado, "Carregando …", filtro da tela Logs) e
  `moduloDaRota` (derivado das rotas de `MODULOS_META`, prefixo mais longo primeiro), que substitui três mapas escritos à
  mão (portão de rota, prefetch, menu lateral) — mesmo resultado para todo caminho (tabela de 25 caminhos escrita antes,
  verde no código antigo; sonda da revisão do plano com 82).
- **"Sem nenhuma linha de permissão":** as três regras (portão de rota: Comercial e Frota; seleção: Comercial; servidor:
  Comercial só sem grupo ativo) viraram listas com nome e o teste cruzado as congela — não alinhadas (B63).
- **O G17 estava errado na contagem** (dez → catorze pontos); a medição da 111 e a revisão do plano acharam o filtro da
  tela Logs e dois mapas a mais (`ModuleSplash`).
- Testes novos: `acessoNegadoLog.api.test.js` (7), `portaoDeModulo.api.test.js` (11),
  `modulosClienteServidor.api.test.js` (+4, agora 11); no client `ProtectedModuleRoute.nomes` (3), `ModuleLoading.nomes`
  (3), `Logs.filtroModulo` (2), `moduloDaRota` (3), `Layout.modulo` (1), `permissionsCache.semLinha` (3),
  `TipoSelecao.modulos` (+4).

### Antes → Agora
| Antes | Agora |
|---|---|
| Logs: negação do servidor em Almoxarifado/Frota/TODOLIST/Eng. Projetos com a chave crua (`almoxarifado`) | O nome ("Almoxarifado"), igual à negação registrada pela tela |
| Logs: a negação das rotas das duas engenharias com a chave dupla crua | "Cálculos de Engenharia ou Engenharia / Projetos" |
| Filtro de módulo dos Logs: 6 opções, "Admin" | 11 opções, "Administração" |
| "Carregando Engenharia..." | "Carregando Cálculos de Engenharia..." |
| Nome do módulo copiado em 5 lugares, rota → módulo em 3, sem teste entre eles | `NOMES_MODULO`/`moduloDaRota` no cliente, `nome` no servidor, teste cruzado |

### Roteiro de teste manual (clicável)
1. Entre com um usuário **sem** permissão de Almoxarifado (e que esteja em algum grupo). Abra **Almoxarifado** pela
   seleção → tela de acesso negado. Isso grava uma linha pela tela.
2. Como administrador, **Administração → Logs de Auditoria**: a linha nova mostra Módulo **"Almoxarifado"**. (A negação
   pelo servidor — uma chamada de API do almoxarifado sem permissão — também grava "Almoxarifado"; antes, `almoxarifado`.)
3. No filtro "Todos os Módulos", escolha **Almoxarifado** → só as linhas de almoxarifado. Confira que o filtro tem
   11 módulos e que o Admin aparece como **Administração**.
4. Abra **Cálculos de Engenharia** pela seleção: o carregamento diz *"Carregando Cálculos de Engenharia..."* (aparece por
   um instante; com a rede lenta do DevTools dá para ver).
5. Menus e navegação: entre em Compras, Frota, Engenharia / Projetos e Configurações — o menu lateral é o de sempre.

### O que a etapa NÃO cobre
- A regra do usuário **sem nenhuma permissão** (Frota liberada só no portão de rota; servidor "sem grupo" x cliente "sem
  linha") — medida e congelada, não alinhada (B63, perto do G9).
- O Admin com dois nomes ("Admin" no cartão, "Administração" no resto) — mantido (B62). B60 (TODOLIST/Admin/Relatórios no
  admin de módulo) — continua com o P.O.
- Linhas antigas do log com a chave crua — consulta e correção opcional na A10.
- Splash, `ModuleSplash`, `isProtectedModuleRoute`, requisição de material por módulo, setores semeados, rotas e menus —
  listas com outro propósito, declaradas no design.
- O filtro da tela Logs não acha a negação da combinação das duas engenharias (filtra por igualdade da chave; antes também
  não achava).

## Etapa 109 — Vincular fornecedor não perde mais a corrida para o "Remover grupo"; a lista de módulos numa fonte só (2026-10-15)

**Em uma frase.** Se uma pessoa vinculava um fornecedor a um grupo no mesmo instante em que outra clicava "Remover grupo",
o vínculo podia ser gravado depois de o grupo já estar desativado — agora conferir o grupo e gravar o vínculo são uma coisa
só, e quem chega depois recebe a mesma mensagem de grupo desativado; e a lista de módulos do sistema, que estava escrita à
mão em cinco lugares, passa a ter uma fonte no navegador e uma no servidor, com um teste que avisa se as duas divergirem.

### O que há de novo (visível para o usuário)
- **Fornecedores homologados:** vincular (ou cadastrar já num grupo) no instante em que o grupo é removido dá
  *"Grupo desativado — reative o grupo em Fornecedores homologados antes de vincular fornecedores"* e não grava nada.
  Fora dessa coincidência, nada muda: vincular a grupo ativo funciona, o fornecedor que já estava no grupo continua nele
  quando o grupo é removido, e salvar a ficha repetindo o grupo desativado continua funcionando.
- **Cadastro de usuário → Módulos de Acesso:** o cartão de engenharia passa a dizer **"Cálculos de Engenharia"** (era
  "Engenharia"), o mesmo nome da seleção de módulos e das badges. O resto da tela não muda (os mesmos 12 cartões, na mesma
  ordem, com as mesmas descrições).
- **Seleção de módulos:** nada muda na tela (os mesmos 11 cartões, mesma ordem, cores, ícones e destinos).

### Por baixo do capô
- **B52:** `POST` e `PUT /api/compras/fornecedores` gravam o grupo **novo** com `INSERT … SELECT … WHERE EXISTS (grupo
  ativo)` e `UPDATE … WHERE id = ? AND EXISTS (grupo ativo)`. Quando não grava, a rota relê e responde a literal da 103
  (grupo apagado → *"Grupo não encontrado"*; fornecedor apagado → *"Fornecedor não encontrado"*). Medido antes: com as
  duas requisições disparadas juntas, **30 de 30** vínculos do POST gravados depois da desativação; depois: **0 de 20** em
  cada ordem (teste). O PUT quase nunca perdia pela HTTP (a leitura extra dele deixava a desativação passar na frente), mas
  a janela existia — o teste a prova injetando a desativação entre a conferência e a gravação (B59).
- **A medição corrigiu o B52:** o estado que a corrida deixava era permitido (o mesmo de vincular um instante antes); o
  defeito era a ordem. A corrida **grave** é a da família, medida aqui e não corrigida (B61).
- **G7:** `server/services/modulosSistema.js` (uma linha por módulo: tipo padrão e se aceita admin de módulo) alimenta
  `MODULE_ADMIN_KEYS` e `DEFAULT_MODULOS_TIPO` com os mesmos valores e a mesma ordem de antes; `constants/modulosMeta.js`
  ganhou rota e as duas descrições de cada módulo e alimenta a seleção de módulos e o cadastro de usuário. O teste
  `modulosClienteServidor.api.test.js` lê o arquivo do cliente como texto e confere os conjuntos; as três divergências de
  permissão (TODOLIST, Admin, Relatórios) estão congeladas nele (B60).
- **O G7 estava errado:** dizia quatro listas; eram cinco com nome (o cadastro de usuário é a quinta) e mais dez parciais
  com outro propósito (G17).
- Testes novos: `comprasGrupoDesativadoCorrida.api.test.js` (8), `modulosClienteServidor.api.test.js` (7); no client,
  `TipoSelecao.modulos` (4) e `UsuarioForm.modulos` (3) — os dois de tela escritos **antes** da troca e verdes no código
  antigo, menos o rótulo de engenharia.

### Antes → Agora
| Antes | Agora |
|---|---|
| Vincular e "Remover grupo" no mesmo instante: o vínculo gravado depois da desativação em 30 de 30 tentativas (cadastro novo) | 0 de 20 — quem chega depois recebe "Grupo desativado — …" e nada é gravado |
| Grupo apagado do banco entre a conferência e a gravação: erro 500 (com a regra de integridade de produção) | "Grupo não encontrado" |
| Cadastro de usuário: cartão "Engenharia" | "Cálculos de Engenharia" |
| Lista de módulos escrita à mão em 5 lugares (3 no navegador, 2 no servidor), sem teste entre eles | 1 no navegador, 1 no servidor, teste que falha se divergirem |

### Roteiro de teste manual (clicável)
1. **Compras → Fornecedores homologados** (dois navegadores, dois usuários de Compras): abra o mesmo grupo nos dois. No
   segundo, volte à lista e clique "Remover grupo". No primeiro (a tela ainda aberta, com os botões de vincular), vincule
   um fornecedor → *"Grupo desativado — reative o grupo em Fornecedores homologados antes de vincular fornecedores"* e o
   fornecedor não entra. (Isso é o caso sequencial, que já era assim desde a 103; a coincidência de milissegundos não se
   reproduz à mão — está provada no teste.)
2. **Remover grupo com fornecedor dentro:** os fornecedores continuam no grupo (aparecem ao reativar) — como antes.
3. **Administração → Usuários → editar um usuário:** em "Módulos de Acesso", 12 cartões; o de engenharia diz "Cálculos de
   Engenharia"; o Admin não tem "Administrador do módulo"; marque Relatórios, salve, reabra → continua marcado.
4. **Seleção de módulos** (como administrador e como usuário comum com só Compras): os mesmos cartões de antes; o usuário
   comum vê Compras liberado e o resto em "Sem acesso".

### O que a etapa NÃO cobre
- **A corrida da família** (inativar família x cadastrar material no mesmo instante → família inativa com material ativo)
  — medida (30 de 30), não corrigida (B61).
- As três divergências de permissão da lista de módulos (TODOLIST, Admin, Relatórios) — ficaram como estavam (B60).
- As dez listas parciais de módulo (carregamento, splash, prefetch, menus, setores, log do servidor) — G17.
- `canConfigureModule` cliente x servidor (G9) — fora, como combinado.

## Etapa 107 — O primeiro boot não semeia mais as categorias em dobro; as barras de abas são uma só (2026-10-15)

**Em uma frase.** Numa instalação nova o almoxarifado montava o próprio banco duas vezes ao mesmo tempo, e em quase
metade dos primeiros boots as 27 categorias de material entravam em dobro — o seletor de categoria mostrava cada nome
duas vezes e a regra "categoria não repete nome" nunca chegava a valer; e as quatro telas que ainda tinham barra de abas
desenhada à mão (Administração, Minha Conta, Ordens de Serviço do comercial e as Configurações do Almoxarifado) passam a
usar a mesma barra de Configurações, com o mesmo visual, a mesma rolagem no celular e o mesmo teclado.

### O que há de novo (visível para o usuário)
- **Instalação nova:** o almoxarifado nasce com as 27 categorias uma vez só, e o log do primeiro boot fica limpo — some
  o `Erro schema almoxarifado v3 (tentativa 1/3): … UNIQUE constraint failed` e o aviso
  `Nao foi possivel criar idx_categorias_almox_nome`. Banco existente: nada muda (mas veja **A9**).
- **Administração, Minha Conta, Ordens de Serviço (comercial) e Almoxarifado → Configurações:** a barra de abas é a de
  Configurações — mesma altura, mesma cor da aba ativa, rola de lado no celular em vez de quebrar em duas linhas, e as
  setas do teclado (← →, Home, End) trocam de aba. O que cada tela faz não muda: a mesma aba abre primeiro, o endereço
  continua guardando a aba das Configurações do Almoxarifado, quem não é administrador continua sem ver as abas, e os
  contadores da OS continuam aparecendo só quando passam de zero.

### Por baixo do capô
- **G16:** `initSchema(db)` do almoxarifado passa a ser **uma execução por conexão de cada vez**: quem chama com uma
  execução em andamento recebe a mesma promise; terminada (bem ou mal), a próxima chamada roda inteira de novo — a falha
  não fica guardada, então o retry da extended continua valendo (B56). No boot eram duas chamadas
  (`routes/almoxarifado.js` e `runInitSchemaWithRetry` da extended) intercalando comando a comando; todo seed é "conta e,
  se for zero, insere", e as duas viam zero.
- **G8:** `ui/Tabs` ganhou `badge` (contador opcional ao lado do rótulo; 0 e vazio não aparecem). Admin, Minha Conta, OS
  comercial e a barra interna de Almoxarifado → Configurações usam o componente; o CSS próprio de cada barra foi apagado.
  A correção de contraste da aba ativa no celular (que só existia para a OS) vale agora para todas as abas — e o contador
  da aba ativa, que essa regra pintava de azul sobre azul, fica legível.
- **O G8 estava errado em metade da lista:** Compras, Financeiro e Operacional **não têm** barra de abas — só um array
  `tabs` que nada renderiza e CSS sem elemento. Apagados (B57).
- Testes novos: `schemaAlmoxUmaVez.api.test.js` (6); no client, `Admin.abas`, `MinhaConta.abas`,
  `OrdensServicoComercial.abas`, `ConfiguracoesAlmoxarifado.abas`, `Configuracoes.almoxEmbutido` e três casos de `badge`
  em `Tabs.test.js`. Os de comportamento foram escritos **antes** de cada migração e passaram no código antigo.
- A revisão final achou dois testes que diziam prender o que não prendiam (o endereço das Configurações do Almoxarifado
  trocar de aba **sem** encher o histórico do navegador, e a regra de contraste do celular) e uma armadilha no harness de
  testes (montava o app com o schema ainda sendo montado em fundo) — os três fechados (`72f01b83`, `e6b69780`).

### Antes → Agora
| Antes | Agora |
|---|---|
| 1º boot em pasta nova: categorias **54 linhas / 27 nomes** em 6 de 14 boots, índice de nome único ausente | 8 de 8 boots: 27/27, índice criado |
| Log do 1º boot: `UNIQUE constraint failed` (tentativa 1/3) em 13 de 14 boots | 0 de 8 |
| Instalação que nasceu em dobro: **Configurações → Categorias aceitava nome repetido** (a recusa *"Já existe uma categoria com este nome"* vem do índice que faltava) | instalação nova recusa; a que já nasceu em dobro continua aceitando até a limpeza da **A9** |
| Banco que nasceu com categorias em dobro: o aviso do índice em todo boot (duas vezes) | continua avisando (uma vez) — a correção não desfaz o dado antigo (**A9**) |
| `Schema almoxarifado v3 inicializado` duas vezes por boot | uma vez |
| Quatro barras de abas com desenho próprio (e Admin quebrando em duas linhas no celular) | a barra de Configurações nas quatro, rolando de lado |
| Abas trocavam só com o mouse | também com ← → Home End |
| Contador da aba ativa da OS ilegível no celular (azul sobre azul) | branco sobre azul |
| Rótulos das abas da OS em MAIÚSCULAS | caixa normal, como as outras abas (B58) |

### Roteiro de teste manual (clicável)
1. **Administração** (`/admin`, como administrador): três abas Usuários · Permissões · Logs; abre em Usuários; clique em
   Logs → a lista de logs; com a aba focada, ← volta para Permissões.
2. **Minha Conta** (menu do usuário): abre em "Informações pessoais"; "Alterar senha" mostra só o formulário de senha.
3. **Comercial → Ordens de Serviço:** com propostas aprovadas sem OS, a aba "Propostas Aprovadas" mostra o número; sem
   nenhuma, não mostra número (nem "0"). "Ordens de Serviço" mostra os cartões de total/pendentes e a lista.
4. **Almoxarifado → Configurações** (administrador do almoxarifado): 13 abas; clique em "Localizações" e aperte F5 — volta
   em Localizações. Em **Configurações → Almoxarifado**, a mesma barra, menor, abaixo da barra de módulos. Entrando com um
   usuário que não administra o almoxarifado: "Acesso restrito — administrador do Almoxarifado", sem abas.
5. (Quem cuida do servidor.) Suba o servidor numa pasta de dados vazia (`CRM_DATA_DIR`): o log não mostra
   `UNIQUE constraint failed` nem `Nao foi possivel criar idx_categorias_almox_nome`, e
   `SELECT COUNT(*), COUNT(DISTINCT nome) FROM categorias_material_almoxarifado` responde `27|27`.

### O que a etapa NÃO cobre
- **Banco que já nasceu com as categorias em dobro** não é consertado — a consulta **A9** diz se o seu é um deles e o que
  fazer.
- Botões de alternância que **não são** barras de abas ficam como estão: Ferramentas, Inspeções, Lotes, Reposição e Sobras
  do almoxarifado, Relatórios da Produção, Veículos/Manutenção, Dashboard, Atividades, Colaboradores e Aprovações; e a
  navegação vertical de seções do formulário de OS do Operacional. São botões ou menus verticais com o desenho do próprio
  módulo; trocá-los por abas mudaria a tela, não só unificaria.

## Etapa 105 — Família com material ativo não se inativa pela API; o banco entra em WAL no primeiro boot (2026-10-15)

**Em uma frase.** O botão "Inativar" da aba Famílias sempre recusou família com material ativo, mas o mesmo
gesto feito pela API passava calado — a família sumia das listas com os materiais dentro —, e reativar uma
subfamília pela API deixava-a pendurada numa família principal inativa, onde nenhum material novo entra; e, por
baixo de tudo, o banco que deveria funcionar em modo WAL (leitura e escrita sem se bloquear) ficava no modo antigo
em quase todo boot, ao contrário do que o documento dizia.

### O que há de novo (visível para o usuário)
- **Nada muda na tela.** A aba Famílias já recusava inativar família com material ativo (*"Não é possível remover:
  família possui N item(ns) ativo(s)"*); agora quem faz o mesmo pela API recebe **a mesma mensagem**, palavra por palavra.
- **Pela API (nenhuma tela faz isso):** reativar uma subfamília cuja família principal está inativa é recusado com
  **"Não é possível reativar: a família principal desta subfamília está inativa — reative a família principal antes"**;
  o campo "ativo" da família só aceita 0/1 (**"Ativo inválido: use 0 ou 1"**).
- **Banco:** o servidor passa a ligar o modo WAL já no primeiro boot (e no próximo boot de um banco que estava no modo
  antigo). O aviso `WAL mode unavailable` some do log.

### Por baixo do capô
- **G10c:** `PUT /api/almoxarifado/familias/:id` com `ativo` passando de ativo para inativo usa **a mesma contagem** do
  `DELETE` (um helper só para as duas portas): material ativo pela família ou pela subfamília → 400 com a literal do
  DELETE, antes da checagem de subfamília ativa (a ordem do DELETE). Família **já** inativa continua editável.
- A medição achou mais três portas, todas fechadas: `ativo` gravado cru (`'false'` virava texto e a família sumia das
  listas de ativas **e** de inativas; agora 0/1 normalizado, o resto recusado — B55); a recusa de subfamília ativa
  valendo também para família já inativa (renomear o legado dava 400; agora só na transição — B54); e o inverso,
  reativar subfamília sob raiz inativa (antes 200; repetindo o pai, a recusa era a enganosa "máximo 2 níveis").
- **G12:** `configureSqlite` pede o `PRAGMA journal_mode = WAL` por `exec`, que o driver executa **sozinho e antes**
  de tudo o que os módulos enfileiraram antes de o banco abrir (era um `run` comum, que disputava a conexão com ~40
  `CREATE`/`SELECT` e perdia). Os outros PRAGMAs vão logo atrás, ainda antes da fila, e o modo é **lido** depois: o log
  só diz "WAL mode enabled" quando o banco está mesmo em WAL. Cada PRAGMA vai separado, com `foreign_keys` primeiro: a
  revisão final achou que, juntos, um arquivo travado por outro processo no boot deixava as chaves estrangeiras
  desligadas o processo inteiro. Efeito colateral bom: o `PRAGMA temp_store`, que às vezes
  caía com uma exceção não tratada no mesmo boot (1 de 7 medidos), não cai mais.
- A revisão final achou mais duas, também fechadas: reativar uma subfamília que estava num **terceiro nível** (legado de
  antes da 103) trazia o terceiro nível de volta — agora *"Subfamília não pode ter filhos (máximo 2 níveis)"*; e repetir
  no corpo o mesmo pai gravado fazia o sistema revalidá-lo, de modo que uma subfamília sob família principal inativa não
  se renomeava nem se inativava — agora repetir o pai é o mesmo que omiti-lo.
- Testes novos: `familiaInativaPeloPut.api.test.js` (38) e cinco cenários em `sqliteConcurrency.test.js`.

### Antes → Agora
| Antes | Agora |
|---|---|
| `PUT` de família com `ativo: 0` e material ativo: 200, família inativada com os materiais dentro | 400 *"Não é possível remover: família possui N item(ns) ativo(s)"* — a mesma do "Inativar" |
| `ativo: 'false'` gravado como texto: a família sumia das ativas e das inativas | grava 0; valor que não é 0/1 → *"Ativo inválido: use 0 ou 1"* |
| `ativo: 'false'` inativava raiz com subfamília ativa | *"Não é possível inativar: família possui subfamília(s) ativa(s)"* |
| Renomear pela API uma raiz já inativa que tinha subfamília ativa: 400 | 200 (não é inativação) |
| Reativar subfamília com família principal inativa: 200, sub pendurada | *"Não é possível reativar: a família principal desta subfamília está inativa — reative a família principal antes"* |
| Banco novo: modo antigo (`delete`) em 6 de 7 boots, e continuava assim nos boots seguintes | WAL em 6 de 6 boots novos; banco antigo em `delete` vira WAL no primeiro boot |
| Log: `WAL mode unavailable: … within a transaction` (dito inofensivo) | `WAL mode enabled`, só quando o modo lido é WAL |

### Roteiro de teste manual (clicável)
1. **Almoxarifado → Configurações → Famílias** → numa família que tem material ativo, clique no ícone de lixeira
   (**Inativar**) e confirme: aparece *"Não é possível remover: família possui N item(ns) ativo(s)"* (como antes).
2. (Só pela API, autenticado como administrador do almoxarifado.) `PUT /api/almoxarifado/familias/<a mesma família>` com
   `{"nome": "<o mesmo>", "ativo": 0}` → **400** com **a mesma frase** do passo 1. A família continua na aba.
3. Mesma chamada com `"ativo": "talvez"` → **400** *"Ativo inválido: use 0 ou 1"*.
4. Inative uma família **sem** material e com uma subfamília sem material: primeiro a subfamília (lixeira), depois a
   família (lixeira). Pela API, `PUT` na subfamília com `{"nome": "<o mesmo>", "ativo": 1}` → **400**
   *"Não é possível reativar: a família principal desta subfamília está inativa — reative a família principal antes"*.
   Reative a família principal (`PUT` com `"ativo": 1`) e repita na subfamília → 200; as duas voltam à aba.
5. (Banco — quem cuida do servidor.) Suba o servidor numa pasta de dados vazia (`CRM_DATA_DIR`); o log mostra
   `[SQLite] WAL mode enabled` e, com o servidor parado, `PRAGMA journal_mode;` responde `wal`.

### O que a etapa NÃO cobre
- A tela de Famílias continua **sem** botão de reativar família (a reativação é só pela API, como antes).
- A recusa de subfamília ativa do `PUT` manteve o texto próprio (*"Não é possível inativar…"*), diferente do DELETE (B54).
- **G16:** o erro de setores duplicados (`UNIQUE constraint failed: setores_almoxarifado.nome`, tentativa 1/3) no
  primeiro boot continua aparecendo — o schema do almoxarifado roda duas vezes ao mesmo tempo; a segunda tentativa passa.
- Inativar e mexer no material **no mesmo instante** (dois usuários) não é uma operação só — a contagem e a gravação
  são passos separados, como no DELETE desde sempre.

## Etapa 103 — Grupo de fornecedores desativado volta pela tela e não recebe fornecedor; família com material não muda de nível (2026-10-15)

**Em uma frase.** Depois do "Remover grupo" (Etapa 100) o grupo só voltava mexendo no banco, e a tela de um
grupo desativado aberta por um endereço antigo continuava **vinculando fornecedores a ele** sem avisar nada;
e, do lado do almoxarifado, transformar em subfamília uma família que já tinha materiais deixava esses
materiais com a família errada — o mesmo defeito que a Etapa 100 tinha fechado por outra porta.

### O que há de novo (visível para o usuário)
- **Compras → Fornecedores homologados**: se houver grupos desativados, aparece o botão
  **"Mostrar grupos desativados (N)"** abaixo da grade. Cada grupo desativado tem o selo **"Desativado"** e o
  botão **"Reativar"** — clicou, aparece **"Grupo reativado"** e o grupo volta para a grade com os
  fornecedores que estavam nele. Se **todos** os grupos estiverem desativados, a página diz
  **"Nenhum grupo ativo."** e o botão continua lá.
- **A tela de um grupo desativado** (pelo cartão desativado ou por um endereço salvo) mostra
  **"Este grupo está desativado — reative-o para vincular fornecedores."** com o botão **"Reativar grupo"**, e
  **não** mostra "Vincular fornecedor" nem "Novo fornecedor". Editar um fornecedor que já está nele e
  "Remover do grupo" continuam funcionando.
- **Grupo que não existe** (endereço com número errado): o título vira **"Fornecedores – Grupo não encontrado"**
  e aparece **"Grupo não encontrado."**, sem os botões de vincular.
- Quem tentar vincular a um grupo desativado por outro caminho recebe
  **"Grupo desativado — reative o grupo em Fornecedores homologados antes de vincular fornecedores"**.
- **Almoxarifado (só pela API — nenhuma tela faz isso):** mudar o nível de uma família que tem material é
  recusado com **"Não é possível transformar em subfamília: a família tem N material(is) cadastrado(s) (contando
  os inativos)"** ou **"Não é possível mudar a família principal desta subfamília: ela tem N material(is)
  cadastrado(s) (contando os inativos)"**; família com subfamília inativa não vira subfamília
  (**"Família com subfamília(s) inativa(s) não pode virar subfamília — elas ficariam num terceiro nível"**).

### Por baixo do capô
- **Reativar:** `POST /api/compras/grupos/:id/reativar` (mesmo controle de acesso das outras rotas de grupo;
  idempotente; não mexe em quem estava ligado). `GET /api/compras/grupos` e `/grupos/:id` aceitam
  `?incluir_inativos=1`; **sem** o parâmetro respondem como antes — a ficha do fornecedor e as Variáveis
  técnicas não mudam.
- **Vínculo:** as portas de fornecedor que respondem (`routes/compras/fornecedores.js`) conferem o grupo só
  quando ele **muda**: não existe → 400 "Grupo não encontrado"; desativado → 400 com a mensagem acima. O
  **mesmo** grupo do cadastro passa e nem é regravado — em produção a coluna tem chave estrangeira ligada, e
  regravar um grupo que já não existe com ele mesmo dava erro (achado da revisão do plano).
- **Família (G10b):** `PUT /api/almoxarifado/familias/:id` recusa a mudança de nível com material (conta os
  inativos, por família ou subfamília), recusa raiz com subfamília inativa virando sub e recusa `parent_id`
  que não é número (`'abc'` virava raiz sem aviso; `'0'` gravava um pai que não existe) com
  **"Família pai não encontrada"**. Renomear continua livre.
- Testes novos: `familiaMudaDeNivel.api.test.js` (14), `comprasGrupoDesativado.api.test.js` (9, com uma parte
  sobre a estrutura de banco de produção com a chave estrangeira ligada), `GruposFornecedores.test.js` (9) e
  `FornecedoresDoGrupo.test.js` (8). `comprasFornecedor.api.test.js` passou a criar os grupos que usava.

### Antes → Agora
| Antes | Agora |
|---|---|
| Grupo desativado só voltava pelo banco | Botão "Reativar" na lista (seção de desativados) e na tela do grupo |
| Tela de grupo desativado aberta por endereço: título "Grupo", vinculava fornecedor normalmente | Aviso "Este grupo está desativado…", sem "Vincular"/"Novo"; o servidor recusa |
| Endereço de grupo inexistente: título "Grupo", vinculava (em produção dava erro do banco) | "Grupo não encontrado", sem botões; o servidor responde 400 com a mensagem |
| Família com material virava subfamília pela API (materiais com a família errada) | Recusado, com a contagem de materiais |
| Família com subfamília inativa virava subfamília (três níveis depois de reativar) | Recusado |
| `parent_id: 'abc'` transformava a subfamília em raiz sem aviso | "Família pai não encontrada" |

### Roteiro de teste manual (clicável)
1. **Compras → Fornecedores homologados** → **Adicionar grupo** "Teste 103" → abra o grupo → **Vincular
   fornecedor** (escolha um) → volte.
2. Lápis do "Teste 103" → **Remover grupo** → confirme. O grupo some da grade e aparece
   **"Mostrar grupos desativados (1)"**.
3. Clique no botão → o cartão "Teste 103" aparece com **"Desativado"**. Clique **no cartão** (não no botão):
   abre a tela do grupo com **"Este grupo está desativado — reative-o para vincular fornecedores."** e sem
   "Vincular fornecedor"/"Novo fornecedor". O fornecedor do passo 1 continua listado; o lápis dele salva
   normalmente.
4. Clique **"Reativar grupo"** → **"Grupo reativado"**; o aviso some e os botões voltam. Volte: o grupo está na
   grade de novo, com o fornecedor.
5. Troque o número no endereço por um que não existe (ex.: `…/grupo/99999`): **"Fornecedores – Grupo não
   encontrado"** e o aviso **"Grupo não encontrado."**.
6. (Família — só pela API, por exemplo com um cliente HTTP autenticado como administrador do almoxarifado.)
   `PUT /api/almoxarifado/familias/<id de uma família com materiais>` com `{"nome": "<o mesmo>", "parent_id": <id de outra família>}`
   → 400 **"Não é possível transformar em subfamília: a família tem N material(is) cadastrado(s) (contando os
   inativos)"**. O mesmo corpo **sem** `parent_id` → 200 (renomear continua livre).

### O que a etapa NÃO cobre
- **G10c:** o `PUT` de família com `ativo: 0` ainda inativa família com materiais ativos (o "Inativar" da tela
  recusa; o `PUT` não confere). Nenhuma tela manda isso. **Corrigido na Etapa 105 (`80b15bc9`).**
- Mudar o nível de uma família pela **tela** continua não existindo (era e continua só API).
- Família ou material que já estejam num estado errado **antes** desta etapa não são corrigidos sozinhos —
  a consulta **A7** os acha.
- Vincular e desativar o grupo **no mesmo instante** (dois usuários) ainda pode deixar um vínculo novo no grupo
  desativado (B52).
- Variáveis técnicas que apontam para um grupo desativado continuam oferecendo os fornecedores dele (B45).

## Etapa 100 — Dívidas de Compras: "Remover grupo" funciona, família no lugar certo, Excel de pedidos com IPI e frete (2026-10-15)

**Em uma frase.** Três defeitos que estavam declarados e tinham conserto conhecido: o botão
**"Remover grupo"** dos fornecedores homologados não removia nada; dava para gravar um material pela
API com a **subfamília no lugar da família** (e ele sumia do filtro); e um pedido com **IPI ou frete**
exportado para Excel e importado de volta nascia **mais barato** do que o original.

### O que há de novo (visível para o usuário)
- **Compras → Fornecedores homologados → lápis do grupo → "Remover grupo"** agora desativa o grupo: ele
  some da lista. Os fornecedores do grupo **continuam cadastrados e ligados a ele** (nada se perde).
- A ficha do fornecedor ligado a um grupo desativado mostra **"Grupo desativado (#N)"** no campo
  *Grupo homologado* — antes mostrava "Sem grupo" enquanto continuava ligado.
- Material novo com uma subfamília no campo de família é recusado com:
  **"A família escolhida é uma subfamília — escolha a família principal e use a subfamília no campo Subfamília"**.
- Material **antigo** gravado assim continua editável e, ao abrir a edição, o campo *Família* fica
  **liberado** com a nota **"Este material está gravado com uma subfamília no lugar da família — escolha a
  família principal e depois a subfamília."** — dá para corrigir pela tela.
- **Criar material do retalho** (Sobras) e **Criar material resultante** (Remessas) a partir de um desses
  materiais antigos criam o novo já com a família principal e a subfamília no lugar certo.
- **Compras → Pedidos → Exportar Excel** ganha quatro colunas no fim: **IPI %**, **Frete**, **ICMS-ST** e
  **Desconto**. **Importar planilha** lê essas colunas — o pedido reimportado tem o **mesmo valor total**.
  Valor que não dá para entender vira aviso (a linha entra mesmo assim), por exemplo
  **"Linha 4 (ipi_percentual): IPI % não reconhecido (use número de 0 a 100)"** e
  **"Linha 1 (valor_frete): Frete não reconhecido (use número maior ou igual a 0)"**.

### Por baixo do capô
- **G1:** `DELETE /api/compras/grupos/:id` subiu para cima do `DELETE /api/compras/:tipo/:id` genérico em
  `server/routes/compras.js` (como as rotas de pedido e cotação). O cenário (4) de
  `comprasPedidosRotas.api.test.js`, que **congelava** o 400 como caracterização, virou o teste do
  comportamento certo. `FornecedorForm.js` ganha a opção do grupo desativado só depois de a lista de
  grupos carregar com sucesso.
- **G10:** `validateFamiliaAtiva` (`materialService.js`) recusa família com `parent_id`. O `PUT` do
  material só revalida a família quando ela **muda** — o legado não trava. `MaterialAlmoxarifadoForm.js`
  destrava o select quando a família **gravada** é subfamília; `utils/familiaDoNovoMaterial.js` acerta o
  par nos atalhos de Sobras e Remessas. Teste novo: `materialFamiliaSubfamilia.api.test.js` (6).
- **G11:** **já estava corrigido desde a Etapa 38** (`0c890f24`); a letra G deste documento estava
  desatualizada. Esta etapa só rodou o controle positivo do teste que o prende.
- **G13:** `importarPedidos` lê `IPI %` por linha e Frete/ICMS-ST/Desconto por pedido, com um leitor
  **estrito** (texto como "isento, ver NF" ou "12abc" vira aviso, nunca número inventado). O export
  (`Compras.js`) põe as quatro colunas no fim. Cenários (11)–(13) de `comprasPedidoImportar.api.test.js`,
  o (13) cruzando criar pela rota → ler pela rota → reimportar → mesmo `valor_total`.
- **G15:** avaliada e **não feita** — a correção apontada faria o documento do pedido antigo mostrar
  linhas que somam um valor e total outro (ver G15 abaixo).

### Antes → Agora
| Antes | Agora |
|---|---|
| "Remover grupo" → erro "Tipo inválido", grupo continuava na lista | Grupo desativado, some da lista; fornecedores continuam ligados |
| Ficha de fornecedor de grupo desativado mostrava "Sem grupo" (e salvava o grupo mesmo assim) | Mostra "Grupo desativado (#N)"; "Sem grupo" de fato desliga |
| API aceitava material novo com a subfamília no campo família | 400 com a mensagem que orienta |
| Material antigo assim: família travada na edição, impossível corrigir pela tela | Campo liberado com nota; corrige escolhendo a principal e a sub |
| Retalho/resultado de material antigo herdava a subfamília como família | Nasce com a principal + a sub |
| Export de pedidos sem IPI/encargos → reimport com valor menor | Colunas IPI %, Frete, ICMS-ST, Desconto; reimport com o mesmo total |

### Roteiro de teste manual (clicável)
1. **Compras → Fornecedores homologados** → crie o grupo "Teste 100" → abra um fornecedor e escolha o grupo
   "Teste 100" → **Salvar**.
2. Volte em **Fornecedores homologados** → lápis do "Teste 100" → **Remover grupo** → confirme a pergunta
   *"Desativar o grupo "Teste 100"? Os fornecedores continuarão cadastrados, mas o grupo não aparecerá na
   lista."* → o grupo **some** da lista.
3. Abra o fornecedor do passo 1: o campo *Grupo homologado* mostra **"Grupo desativado (#N)"**. Escolha
   **Sem grupo** → **Salvar** → reabra: "Sem grupo".
4. **Pedidos → Novo pedido**: um item com quantidade 3, valor 33,33 e IPI 12; frete 45,90 → **Salvar**.
   Na lista, **Exportar Excel**: o arquivo tem as colunas **IPI %** (12), **Frete** (45,9), **ICMS-ST** e
   **Desconto** no fim.
5. **Novo pedido → Importar planilha** com esse mesmo arquivo: o pedido criado tem **o mesmo Valor Total**
   do original. Troque a célula *IPI %* por `isento` e importe de novo: aparece
   **"Linha 1 (ipi_percentual): IPI % não reconhecido (use número de 0 a 100)"** e o pedido entra sem IPI.
6. (Família — precisa de um material antigo gravado com a subfamília no lugar da família; a consulta
   **A6** acha os que existirem.) Abra a edição dele: o campo *Família* está liberado com a nota
   *"Este material está gravado com uma subfamília no lugar da família — escolha a família principal e
   depois a subfamília."* → escolha a principal e a subfamília → **Salvar**.

### O que a etapa NÃO cobre
- **Reativar** um grupo desativado: não há botão (só no banco: `UPDATE grupos_compras SET ativo = 1`). → **Etapa 103** criou o botão.
- Material antigo cuja subfamília (gravada no lugar da família) está **inativa**: o campo continua
  travado na edição (a tela só reconhece subfamílias ativas) — corrigir pela API ou reativar a sub.
- `PUT /familias/:id` que transforma uma família **com materiais** em subfamília ainda cria o caso antigo
  (**G10b**). → **fechado na Etapa 103**.
- Pedido **anterior à Etapa 39** com preço de 3+ casas reimporta com o total recalculado, não o gravado
  (**G15**).

## Etapa 89 — Número de OS com barra ou aspas não quebra mais o PDF (2026-10-08)

**Em uma frase.** Uma OS numerada como `OS 1/2 "A"` dava "Erro ao gerar PDF" — o número ia cru para o
nome do arquivo e o Windows recusava; agora o nome do arquivo é limpo e o PDF sai normalmente, com o
número original no documento.

### O que há de novo (visível para o usuário)
- **OS → Gerar PDF** funciona com qualquer número de OS (barra, aspas, dois-pontos, acento).
- O documento mostra o número exatamente como foi digitado.

### Por baixo do capô
- `nomeArquivoPdfOs` em `services/pdfOs.js` (troca o que não é letra/dígito/`.`/`-` por `_`, tira acento,
  limita a 80 caracteres, cai no id da OS se sobrar nada). Teste `pdfOsNomeArquivo.api.test.js` (10).

### Antes → Agora
| Antes | Agora |
|---|---|
| `numero_os = 'OS 1/2 "A"'` → 500 "Erro ao gerar PDF" | 200, arquivo `OS_OS_1_2_A_<hora>.pdf`, documento com `OS 1/2 "A"` |

### Roteiro de teste manual (clicável)
1. **Operacional → OS → editar** o número para `OS 1/2 "A"` → **Gerar PDF**: o PDF abre e mostra o número
   como digitado.

### O que a etapa NÃO cobre
- PDFs que falharam antes não existem — é só gerar de novo.

## Etapa 88 — PDF da OS com "Página X de Y" em toda página (2026-10-08)

**Em uma frase.** O PDF da OS dizia "Página 1 de 1" mesmo tendo 3 ou 6 páginas, e só na última folha;
agora cada página tem o número certo no rodapé.

### O que há de novo (visível para o usuário)
- **OS → Gerar PDF**: rodapé "Página 1 de 6", "Página 2 de 6"… em toda folha.
- Um item (foto + especificações) não é mais cortado entre duas páginas: se não cabe, começa na seguinte.

### Por baixo do capô
- `services/pdfOs.js`: o `@page` da OS (margem inferior de 10 mm) e as opções do `page.pdf` com o rodapé
  do Chromium; `gerarHTMLOS` não estima mais páginas. Teste `pdfOsRodape.api.test.js` (6), que a revisão
  reforçou contra 4 jeitos de esconder ou quebrar o rodapé sem nenhum teste falhar.

### Antes → Agora
| Antes | Agora |
|---|---|
| "Página 1 de 1" só na última folha (PDF de 3 ou 6 páginas) | "Página X de Y" real em toda folha |
| Item podia ser cortado entre páginas | Item inteiro na página seguinte |

### Roteiro de teste manual (clicável)
1. **Operacional → OS** com vários itens → **Gerar PDF**: confira o rodapé de cada página.

### O que a etapa NÃO cobre
- PDFs de OS gerados antes continuam com o rodapé antigo até serem gerados de novo.

## Etapa 87 — PDF da OS 10× mais rápido, na fila dos PDFs (2026-10-08)

**Em uma frase.** O PDF da OS abria um navegador interno novo a cada geração (~580 MB de memória) e
esperava 2 segundos fixos; agora usa o mesmo navegador da proposta e do pedido de compra, na mesma
fila — sai igual, em menos de meio segundo.

### O que há de novo (visível para o usuário)
- **OS → Gerar PDF**: o mesmo documento de antes, em **~0,5 s** (antes ~4,7 s).
- Gerar PDF de OS e de proposta ao mesmo tempo não abre dois navegadores no servidor (menos risco de
  o servidor cair por falta de memória).

### Por baixo do capô
- A rota de PDF da OS ganhou um bloco próprio na fila (`enfileirarPdf` + `obterNavegadorPdf`), com as
  mesmas opções de página; saíram o `puppeteer.launch` próprio, cinco `browser.close`, a interceptação
  de requisições, o `networkidle0` e o sleep de 2 s.
- `fecharNavegadorComPrazo` (`services/filaPdf.js`): fechar o navegador tem prazo de 10 s, depois mata o
  processo. `resolveClientAsset` (`services/assetsDoClient.js`): o logo é achado em `client/build` ou
  `client/public`.
- Régua `filaPdfFiacao.api.test.js` (18): um único `launch`, cada bloco fecha a aba e conta o PDF, toda
  chamada da fila é aguardada, ninguém fecha o navegador por apelido.

### Antes → Agora
| Antes | Agora |
|---|---|
| PDF da OS: ~4,7 s, navegador próprio | ~0,45 s, navegador compartilhado |
| Proposta + OS juntas: até 2 navegadores | no máximo 1 |
| Fechar o navegador podia travar a fila | prazo de 10 s |
| Logo da OS buscado pela rede em produção | embutido no PDF |

### Roteiro de teste manual (clicável)
1. **Operacional → OS → Gerar PDF**: o PDF abre quase na hora, com logo, itens e imagens como antes.
2. Gere um PDF de proposta e, logo em seguida, o da OS: os dois saem.

### O que a etapa NÃO cobre
- O rodapé do PDF da OS diz "Página 1 de 1" mesmo quando o documento tem mais páginas (defeito antigo,
  igual antes e depois) — próxima etapa.
- A rota de gerar o PDF da OS não exige o módulo Operacional (só login).

## Etapa 86 — Erros dos módulos viram mensagem (2026-10-08)

**Em uma frase.** Quando algo dava errado no almoxarifado (foto de material grande demais,
certificado em formato errado, assinatura de requisição pesada…), a tela recebia uma página HTML de
erro e mostrava um texto genérico; agora recebe a mensagem certa, em português.

### O que há de novo (visível para o usuário)
- **Almoxarifado**: foto de material de 11 MB → "Arquivo grande demais (máximo 10 MB)"; assinatura de
  requisição de 3 MB → "máximo 2 MB"; certificado de lote em `.txt` → "Certificado deve ser PDF ou
  imagem"; calibração, ocorrência e destino de sucata idem.
- **Foto do material**: se não puder ser salva, aparece o motivo. Na **edição**, o aviso não diz mais
  "o material foi criado", a foto anterior volta e o "Salvar" não tenta enviar de novo.
- Dados malformados enviados ao servidor respondem "JSON inválido no corpo da requisição".

### Por baixo do capô
- `rotasModulos` (Router) em `server/index.js`: almoxarifado (+ as ~90 rotas que registram depois),
  requisições, frotas, produção, todolist, WhatsApp e chat passam por ele, antes dos tratadores.
- `services/errosApi.js` (`tratarErroGlobalApi`, `erroComMensagemUsuario`): o tratador global saiu do
  `index.js` e virou módulo — o ambiente de testes usa o mesmo, na mesma ordem da produção.
- Os uploads do almoxarifado e do chat passaram a informar o limite no erro (Etapa 85).
- Testes: `errosModulosJson.api.test.js` (26, rotas de verdade do almoxarifado, inclusive as que
  registram depois), réguas de posição reescritas, 6 testes novos na tela do material.

### Antes → Agora
| Antes | Agora |
|---|---|
| Foto de material grande → página HTML 500 → "Foto não pôde ser salva" | 413 "Arquivo grande demais (máximo 10 MB)" na tela |
| Certificado em formato errado → HTML 500 | 400 "Certificado deve ser PDF ou imagem" |
| JSON malformado → 500 "Erro interno do servidor" | 400 "JSON inválido no corpo da requisição" |
| Edição de material com foto recusada dizia "material foi criado" | "Foto não pôde ser salva: <motivo>" e a foto anterior volta |

### Roteiro de teste manual (clicável)
1. **Almoxarifado → Materiais → editar → foto**: envie uma imagem de mais de 10 MB — aparece o motivo;
   a foto anterior continua.
2. **Almoxarifado → Lotes → certificado**: envie um `.txt` — "Certificado deve ser PDF ou imagem".
3. **Chat**: envie uma imagem grande — continua a mensagem do chat.

### O que a etapa NÃO cobre
- O PDF da OS ainda abre um Chromium próprio (B35) — próxima etapa.

## Etapa 85 — Arquivo grande demais com mensagem clara (2026-10-08)

**Em uma frase.** Enviar um arquivo maior que o limite (foto de produto, avatar, logo, anexo de
proposta…) mostrava "Erro interno do servidor"; agora mostra **"Arquivo grande demais (máximo N MB)"**.

### O que há de novo (visível para o usuário)
- Foto de produto de 11 MB → "Arquivo grande demais (máximo 10 MB)"; avatar de 6 MB → "máximo 5 MB".
- Produto e proposta mostram o aviso que já existia na tela e nunca aparecia.
- Chat continua com a mensagem dele ("Imagem muito grande. Máximo 10MB.").

### Por baixo do capô
- `multerComLimiteNoErro` (`services/imagemUpload.js`) embrulha o `require('multer')` do `index.js`: os
  18 uploads com limite passam a anexar o limite ao erro; `tratarArquivoGrandeDemais` responde 413 e
  registra no log. Teste `uploadGrandeDemais.api.test.js` (11) com multer de verdade.

### Antes → Agora
| Antes | Agora |
|---|---|
| Arquivo acima do limite → 500 "Erro interno do servidor" | 413 "Arquivo grande demais (máximo N MB)" |

### Roteiro de teste manual (clicável)
1. **Produtos → editar → foto**: envie uma imagem de mais de 10 MB — aviso de arquivo grande.
2. **Minha Conta → foto**: imagem de mais de 5 MB — "Arquivo grande demais (máximo 5 MB)".

### O que a etapa NÃO cobre
- Almoxarifado e os outros módulos montados por último: o erro de arquivo grande ainda vira uma página
  HTML de erro 500 (próxima etapa).
- Outros erros de upload (campo com nome errado etc.) continuam 500.

## Etapa 84 — O token sai do endereço (2026-10-08)

**Em uma frase.** O servidor aceitava o token de login também **no endereço** (`…?token=…`) — e
endereço fica gravado em log, histórico e cabeçalho `Referer`; agora o login e o chat só aceitam o
token no cabeçalho, que é como todas as telas já mandavam.

### O que há de novo (visível para o usuário)
- **Nada muda para quem usa o sistema** — todas as telas e o chat já mandavam o token no cabeçalho.
- Quem colar um endereço com `?token=` recebe "Envie o token no cabeçalho Authorization".
- O backup por endereço (`/api/backup?token=…`, com o token do backup) continua como estava.

### Por baixo do capô
- `services/authenticateToken.js` (`criarAuthenticateToken`) e `services/tokenDaRequisicao.js`: o
  login lê só `Authorization: Bearer` e `X-Auth-Token`; o aviso de recusa vai ao log sem a query.
- Chat: `criarAuthSocket` em `services/chat/socket.js` lê só o `auth` do handshake e o cabeçalho.
- Testes **por comportamento** (`tokenNaUrl` 16, `chatSocketTokenNaUrl` 11): a revisão provou que a
  primeira versão, que só lia o código, deixava voltar o login por `?token=` sem nenhum teste falhar.

### Antes → Agora
| Antes | Agora |
|---|---|
| `/api/auth/me?token=<jwt>` → 200 | → 401 `TOKEN_NA_URL` |
| Socket do chat com token na query → conectava | → recusado "Token não fornecido" |
| Testes do login liam o código-fonte | Testes executam o middleware de verdade |

### Roteiro de teste manual (clicável)
1. Use o sistema normalmente (propostas, compras, chat): nada muda.
2. (Técnico) Copie o token do `localStorage` e abra `http://<servidor>:5000/api/auth/me?token=<token>`
   numa aba: aparece `{"error":"Envie o token no cabeçalho Authorization"...}`.

### O que a etapa NÃO cobre
- O backup continua aceitando o token dele no endereço (B39; Etapa 21).

## Etapa 83 — Todo upload de imagem pelo tipo real (2026-10-08)

**Em uma frase.** Dez telas de upload de imagem (produto, material de escritório, família,
esquemático, grupo, logo da empresa, logo do cliente, header, footer, capa) gravavam o arquivo com a
extensão que o **nome** dizia — agora o servidor olha o tipo real da imagem, e quem manda um
formato errado vê uma mensagem clara.

### O que há de novo (visível para o usuário)
- Enviar um arquivo que não é imagem (ou um SVG fora do logo da empresa) mostra **"Formato de
  imagem não suportado"** — antes aparecia "Erro interno do servidor".
- A foto salva pelo Windows como `.jfif` passa a ser aceita.
- **Esquemático da família**: o envio direto passou a funcionar — antes era sempre recusado por um
  defeito antigo, e a tela disfarçava enviando de novo por outro caminho.
- Fotos de produto com transparência (PNG com nome `.jpg`) não perdem mais o fundo transparente na
  otimização.

### Por baixo do capô
- Os 10 multers passam por `services/imagemUpload.js` (formato pelo tipo, extensão pelo tipo, miolo
  do nome preservado); a exceção do SVG fica só no logo da empresa, fora do mapa compartilhado.
- Erro de formato marcado e convertido em 400 por um middleware próprio, registrado depois das rotas
  de upload e antes do handler global; a recusa vai para o log (`[upload] formato recusado`).
- Removido o multer morto do chat antigo (aceitava qualquer arquivo; ninguém usava).
- Régua no `imagemUploadFiltros.api.test.js` (26): todo `multer.diskStorage` do `index.js` está na
  lista de imagem ou de documento; nos de imagem, o nome gravado termina com a extensão segura.

### Antes → Agora
| Antes | Agora |
|---|---|
| `foto.html` com tipo `image/png` gravado `.html` | gravado `.png` |
| SVG aceito como foto de produto | recusado: "Formato de imagem não suportado" |
| Formato errado → "Erro interno do servidor" | → "Formato de imagem não suportado" |
| Esquemático por envio direto sempre recusado | funciona |

### Roteiro de teste manual (clicável)
1. **Produtos → editar → foto**: envie um JPEG normal — aparece. Envie um `.svg` — "Formato de
   imagem não suportado".
2. **Famílias → editar → esquemático**: envie um PNG — aparece.
3. **Configurações → Modelo de proposta → logo**: um SVG continua aceito.
4. Salve uma imagem da internet no Windows (vira `.jfif`) e envie como foto de produto — aceita.

### O que a etapa NÃO cobre
- Arquivo grande demais ainda mostra "Erro interno do servidor" (limite de tamanho do upload) —
  não é formato, fica registrado.
- Logo da empresa em SVG continua aceito (B38).

## Etapa 82 — Imagens do chat, fotos da proposta e avatares com endereço que vence (2026-10-08)

**Em uma frase.** As imagens do chat interno, as fotos soltas da proposta e as fotos de perfil
abriam por um endereço fixo sem login — o do avatar era o mais fácil de adivinhar
(`avatar_<id do usuário>_<hora>`); agora o servidor entrega um endereço **assinado** que vence, e o
endereço cru não abre mais.

### O que há de novo (visível para o usuário)
- Para quem usa o sistema, **nada muda na tela**: chat, preview da proposta, menu lateral e Minha
  Conta mostram as imagens como antes.
- **Chat**: se a conversa ficar aberta tanto tempo que o endereço de uma imagem vença, a imagem se
  renova sozinha quando aparece (sem recarregar a conversa nem perder a rolagem). Funciona também na
  imagem ampliada.
- **Minha Conta**: ao trocar ou remover a foto, o menu atualiza na hora; se a foto não carregar,
  aparecem as iniciais em vez do ícone de imagem quebrada.
- Grupos, famílias, fornecedores e grupos de compras: imagem em formato estranho (SVG, ícone, HTML
  disfarçado) é recusada com **"Formato de imagem não suportado"**.

### Por baixo do capô
- O assinador do almoxarifado virou genérico (`criarAssinadorUpload(segredo, { prefixo, dominio,
  minutos, baldeMinutos })`), com a **pasta na chave**; o almoxarifado continua idêntico.
- Chat: `mapMessage` assina o anexo (REST, envio e socket); rota nova `GET /api/chat/mensagens/:id/anexo`
  (só participante) para renovar. Fotos: as rotas `/fotos` devolvem `url` assinado e o preview V2
  recebe um assinador injetado (o PDF continua com a imagem embutida). Avatar: campo novo
  `foto_src` (sempre presente) no login, `/auth/me` e Minha Conta.
- Filtros: `services/imagemUpload.js` decide formato pelo tipo real da imagem, não pelo nome.
- Testes novos: `urlUploadParametrizada` (6), `chatAnexoAssinado` (15, rota de verdade),
  `fotosAvataresAssinados` (18), `imagemUploadFiltros` (15) e 6 arquivos no client. A revisão provou
  que dava para pôr a validade do chat em 15 min ou repetir a chave de outra pasta sem nenhum teste
  falhar — agora as configurações reais são afirmadas.

### Antes → Agora
| Antes | Agora |
|---|---|
| `/api/uploads/avatares/avatar_<id>_<hora>.png` abria sem login | 404 sem assinatura |
| Imagem do chat e foto da proposta com endereço fixo | Endereço assinado (8 h / 12 h) |
| Uma chave de assinatura só (almoxarifado) | Uma chave por pasta |
| `data:image/svg+xml` / sem prefixo virava `.jpg` no disco | 400 "Formato de imagem não suportado" |

### Roteiro de teste manual (clicável)
1. **Chat**: envie uma imagem numa conversa; ela aparece normalmente; clique para ampliar.
2. Clique com o botão direito na imagem → "Copiar endereço da imagem"; apague tudo depois de `.png`
   (o `?exp=...&sig=...`) e abra numa aba anônima: **não abre**.
3. **Minha Conta**: troque a foto — o menu lateral muda na hora; remova — aparecem as iniciais.
4. **Proposta → preview editável**: cole uma foto; ela aparece e continua lá depois de mudar de página.
5. **Compras → Grupos**: tente enviar um arquivo `.svg` renomeado: "Formato de imagem não suportado".

### O que a etapa NÃO cobre
- Os outros **10 uploads de imagem** (produtos, materiais de escritório, famílias, esquemático,
  grupos por multipart, logos, logo do cliente, header, footer, capa) ainda escolhem a extensão
  pelo nome do arquivo — o cabeçalho da Etapa 81 já impede a execução; é a próxima etapa.
- Logo em SVG continua aceito (B36).

## Etapa 81 — Arquivos enviados só com login (2026-10-08)

**Em uma frase.** O PDF da OS (cliente, itens, valores), o modelo de contrato, as cotações de
fornecedor e os comprovantes de viagem abriam por um endereço direto **sem login** — e o nome do
PDF da OS era fácil de adivinhar (`OS_<número>_<hora>.pdf`); agora só saem para quem está logado.

### O que há de novo (visível para o usuário)
- **OS → Ver PDF / Gerar PDF**: funcionam como antes, mas o PDF vem pela rota com login. A aba nova
  abre **no clique** (o Chrome bloqueava aba aberta depois de uma geração demorada); se você fechar
  a aba enquanto gera, aparece "PDF gerado — clique em VER PDF". Clicar duas vezes não abre duas abas.
- **Configurações → Modelo de proposta → contrato anexo** e o **preview da proposta**: o link do
  contrato virou botão que baixa o arquivo (com login).
- Um contrato **removido** deixa de ser baixável, mesmo que o arquivo continue no servidor.
- Nada muda nas fotos de produto, logos etc. — continuam aparecendo em todas as telas.

### Por baixo do capô
- Rotas novas com login: `GET /api/operacional/ordens-servico/:id/pdf` e
  `GET /api/proposta-template/contrato-anexo/:arquivo` (`server/services/arquivosProtegidos.js`):
  só o nome do arquivo é usado (nada de `../`), o contrato tem de estar em uso em algum modelo,
  resposta `private, no-store` + `nosniff`, nome do arquivo codificado (número de OS com travessão
  ou aspas não derruba mais o download).
- Saíram 4 montagens públicas: `/uploads/ordens-servico`, `/api/uploads/contrato`, `cotacoes`,
  `comprovantes-viagens`. As 13 pastas públicas restantes ganharam `nosniff` + CSP `sandbox`.
- Client: `utils/baixarArquivoProtegido.js` (download por blob com a mensagem de erro do servidor).
- Testes: `uploadsProtegidos.api.test.js` (29: handlers de verdade + régua no código: cada rota
  registrada **uma** vez e com login, nenhuma montagem das pastas protegidas, cabeçalhos em todas
  as públicas), `OSDetalhesForm.test.js` (10), `ContratoAnexoDownload.test.js` (5).

### Antes → Agora
| Antes | Agora |
|---|---|
| `/uploads/ordens-servico/OS_<n>_<hora>.pdf` abria o PDF sem login | Não abre; o PDF sai por `/api/.../pdf` com login |
| Contrato, cotação e comprovante com endereço público | Só pelas rotas com login |
| Contrato removido continuava baixável | 404 "Contrato não encontrado" |
| `.html` enviado como foto rodava como página do CRM | Servido com `nosniff` + CSP `sandbox` |
| "Ver PDF" com `:5000` fixo no código | Rota relativa ao servidor |

### Roteiro de teste manual (clicável)
1. **Operacional → OS** de uma OS com PDF: **Ver PDF** abre o PDF numa aba. **Gerar PDF** de novo:
   a aba abre logo e o PDF aparece quando termina.
2. Numa **aba anônima**, cole
   `http://<servidor>:5000/uploads/ordens-servico/OS_<número>_<algo>.pdf` de um PDF antigo: não
   abre o PDF.
3. **Configurações → Modelo de proposta**: clique no contrato anexo — baixa. Clique **Remover
   contrato** e tente baixar pelo preview de uma proposta: "Contrato não encontrado".
4. Fotos de produto e logos continuam aparecendo nas listas e na proposta.

### O que a etapa NÃO cobre
- Chat, fotos soltas da proposta e avatares continuam com endereço público (nomes difíceis de
  adivinhar no chat; os outros mais fáceis) — exigem **URL assinada** (Etapa 82).
- Os filtros de upload que aceitam SVG/extensão livre (o cabeçalho já impede a execução; o filtro é
  a segunda camada) — Etapa 82.
- Exigir o módulo Operacional para o PDF da OS (B36).

## Etapa 80 — Um PDF por vez: acabou o PDF que falhava sem motivo (2026-10-08)

**Em uma frase.** A proposta e o pedido de compra geram PDF no mesmo navegador interno; quando
duas pessoas geravam ao mesmo tempo, às vezes um falhava e o servidor acumulava navegadores
abertos comendo memória — agora os pedidos de PDF entram numa fila e saem um de cada vez.

### O que há de novo (visível para o usuário)
- **"Gerar PDF" da proposta e "Documento (PDF)" do pedido não falham mais por concorrência.** Antes,
  com vários PDFs seguidos, aparecia às vezes "Erro ao gerar PDF: Target closed" e era preciso
  clicar de novo.
- Com muita gente gerando junto, o PDF pode **demorar alguns segundos a mais** (espera a vez).
- Menos risco de o servidor cair por falta de memória: medido, antes chegava a **33 navegadores**
  abertos ao mesmo tempo; agora nunca mais de **1**.

### Por baixo do capô
- `server/services/filaPdf.js`: fila serial pura (uma tarefa por vez, em ordem; o erro de uma não
  trava as seguintes). No `index.js`, `enfileirarPdf` embrulha **todo** o trecho que usa o
  navegador nos dois chamadores; reciclagem, fechamento por erro e por ociosidade rodam só entre
  gerações. `protocolTimeout: 60000` no lançamento.
- `PDF_RECICLAR_APOS` (variável de ambiente, padrão 20) — só para a prova conseguir reciclar com
  poucos PDFs.
- Testes: `filaPdf.api.test.js` (ordem, concorrência máxima medida = 1, erro isolado) e
  `filaPdfFiacao.api.test.js` (lê o `index.js`: nada usa ou fecha o navegador fora da fila — a
  revisão provou que a primeira versão passava **com a fila removida** e o teste foi reforçado).

### Antes → Agora
| Antes (prova real, 16 PDFs) | Agora (mesma prova) |
|---|---|
| até 4 de 16 com erro 500 ("Target closed", "Printing failed") | 16 de 16 OK |
| até 33 navegadores abertos | no máximo 1 |
| mais lento ~3 s | mais lento ~9 s (espera na fila) |

### Roteiro de teste manual (clicável)
1. Abra duas abas logadas: numa, **Comercial → Propostas → Gerar PDF**; na outra, **Compras →
   Pedidos → Documento (PDF)** — clique nas duas quase juntas, algumas vezes seguidas.
2. Todos os PDFs baixam; nenhum "Erro ao gerar PDF".
3. (Técnico) No log do servidor, cada PDF de proposta mostra `fila=⟨ms⟩` — o tempo que esperou a vez.

### O que a etapa NÃO cobre
- O PDF da **OS** (abre um navegador próprio, fora da fila — B35).
- Limite de tamanho da fila e desistir quando quem pediu fechou a aba (B35).

## Etapa 79 — A proposta comercial só abre com login (2026-10-08)

**Em uma frase.** O PDF e o "Ver proposta" deixaram de responder para quem não está logado — antes,
quem soubesse o endereço do servidor baixava qualquer proposta (cliente, itens, preços) trocando o
número na URL.

### O que há de novo (visível para o usuário)
- **Nada muda para quem usa o sistema logado:** "Ver proposta", "Gerar PDF", o preview editável e
  o download na lista funcionam como antes.
- Quem tentar abrir `…/api/propostas/⟨número⟩/pdf` ou `/premium` sem login recebe **"Token não
  fornecido"** em vez da proposta.
- Se a sessão expirou, clicar em "Gerar PDF" leva ao login (antes gerava assim mesmo).

### Por baixo do capô
- `authenticateToken` nas duas rotas do `server/index.js` — o mesmo gate da rota que a tela usa
  para ler a proposta. O comentário antigo ("liberada sem autenticação para abertura direta via
  link") foi reescrito explicando por que caiu.
- Teste novo `propostaPdfExigeLogin.api.test.js`: além das duas rotas, uma **régua** — a lista de
  rotas `/api` do `index.js` sem login tem de ser exatamente as 7 legítimas (saúde, login,
  versão, backup com token próprio…). Uma rota nova aberta por engano derruba a suíte.

### Antes → Agora
| Antes | Agora |
|---|---|
| `/api/propostas/1/pdf` sem login → PDF da proposta | → 401 "Token não fornecido" |
| `/api/propostas/1/premium` sem login → HTML completo | → 401 |
| Nenhum teste sobre rotas abertas | Régua: só as 7 legítimas podem ficar sem login |

### Roteiro de teste manual (clicável)
1. Logado, **Comercial → Propostas**: abra uma proposta, clique **Ver proposta** e **Gerar PDF** —
   ambos funcionam.
2. Numa **aba anônima**, cole `http://⟨servidor⟩:5000/api/propostas/1/pdf`: aparece
   `{"error":"Token não fornecido"}` — antes baixava o PDF.

### O que a etapa NÃO cobre
- Exigir o módulo Comercial para abrir a proposta (B34).
- Token na URL (`?token=`) ainda é aceito pelo login do servidor (B34).
- Os arquivos estáticos em `/api/uploads/*` (fotos, anexos de contrato) continuam sem login —
  é outra medição, não feita aqui.

## Etapa 78 — O documento impresso do pedido de compra (2026-10-08)

**Em uma frase.** O pedido de compra agora **sai em PDF no formato do documento que a GMP manda ao
fornecedor** — cabeçalho da empresa, fornecedor, faturamento, condições, itens, os seis totais e
assinaturas — com um clique, pronto para anexar no e-mail.

### O que há de novo (visível para o usuário)
- **Compras → Pedidos**: cada linha da lista tem o botão **"Documento (PDF)"**; o mesmo botão
  aparece no formulário de um pedido já salvo (inclusive quando só o status pode mudar). O arquivo
  baixa com o nome `pedido-compra-⟨número⟩.pdf`.
- **O documento:** logo e dados da GMP; número, datas, situação, emissão e quem emitiu; **Dados do
  fornecedor** (os congelados no pedido — mudar o cadastro depois não muda o papel); **Dados para
  faturamento**; **Dados complementares** (pagamento, frete, transportadora, via, contato,
  observações); a tabela de itens (material, descrição e observação, NCM, peso, quantidade,
  unidade, valor unitário, IPI %, total); os totais (produtos, IPI, ICMS-ST, desconto, frete,
  **total geral**); local de entrega/cobrança; linhas de assinatura "Depto. Compras" e "Diretoria";
  a nota legal, se configurada.
- **Pedido longo:** a tabela continua na folha seguinte **repetindo o cabeçalho das colunas**, e
  toda folha tem no rodapé **"Folha X/Y · Impresso por ⟨usuário⟩ em ⟨data hora⟩"**.
- **A conta fecha no papel:** o valor unitário sai com as casas que tiver (mínimo 2, até 6), então
  quantidade × unitário bate com o total da linha (o ERP imprimia 3 casas fixas e não batia — B31).
- **Configurações → Geral → Empresa** ganhou **Inscrição Estadual** e **Nota legal do pedido de
  compra** (texto livre que sai no fim do documento; vazio = não imprime).

### Por baixo do capô
- `server/services/compras/pedidoDocumentoHtml.js`: função **pura** que recebe pedido, empresa e
  quem imprime e devolve o HTML — testada sem navegador (30 testes, incluindo que **todo** texto
  digitado é escapado: nada que alguém escreva numa observação vira código dentro do Chromium).
- `GET /api/compras/pedidos/:id/documento` (HTML) e `/documento.pdf` (PDF, `attachment`), atrás
  do login e do módulo Compras, como o resto dos pedidos. Pedido inexistente: 404 "Pedido de compra
  não encontrado". O número vai saneado para o nome do arquivo.
- O PDF sai **do mesmo Chromium que já gera a proposta** (`gerarPdfDeHtml` ao lado de
  `obterNavegadorPdf` no `index.js`): A4, margens de 12 mm, rodapé numerado. Em erro, fecha o
  navegador (como a proposta) para não contaminar o próximo PDF.
- Dados da empresa lidos das configurações (`lerEmpresa`); as duas chaves novas nascem vazias no
  primeiro boot. O servidor passou a expor `Content-Disposition` ao navegador (B30); o client tem
  um nome de arquivo de reserva de qualquer jeito.

### Antes → Agora
| Antes | Agora |
|---|---|
| O pedido existia só na tela; para mandar ao fornecedor, refazia-se no ERP | Botão "Documento (PDF)" na lista e no formulário |
| — | PDF A4 no layout do documento da GMP, com cabeçalho repetido e "Folha X/Y" |
| ERP imprimia unitário com 3 casas e a conta da linha não fechava | Unitário com as casas necessárias: a conta fecha |
| IE da empresa fixa no código da proposta | IE e nota legal editáveis em Configurações → Empresa |

### Roteiro de teste manual (clicável)
1. **Configurações → Geral → Empresa:** preencha CNPJ, **Inscrição Estadual**, CEP, telefone,
   e-mail; escreva algo em **Nota legal do pedido de compra**. Salve.
2. **Compras → Pedidos:** num pedido com IPI e frete (o do roteiro da Etapa 39 serve), clique
   **Documento (PDF)**. O arquivo `pedido-compra-PC-….pdf` baixa.
3. Abra o PDF: cabeçalho com os dados do passo 1; fornecedor; itens; **total geral igual ao da
   lista**; assinaturas; a nota legal no fim; "Folha 1/1 · Impresso por ⟨você⟩" no rodapé.
4. Edite o cadastro do fornecedor (troque o telefone) e baixe de novo: o PDF **continua** com o
   telefone antigo (é o congelado no pedido).
5. Abra o pedido em edição e clique **Documento (PDF)** no rodapé: baixa **sem salvar nem mudar
   nada** no pedido.
6. Num pedido com 30+ itens: a segunda folha repete o cabeçalho da tabela e mostra "Folha 2/N".

### O que a etapa NÃO cobre
- **Enviar por e-mail** direto do sistema — hoje baixa e anexa.
- **Código do produto no fornecedor** e o texto legal oficial de ICMS — dependem do P.O. (**D-78**).
- O PDF imprime o pedido **salvo** (B33).
- Fila para o Chromium compartilhado (B32).
- O PDF da proposta continuava sem exigir login (**A5**) — fechado na Etapa 79.

## Etapa 39 — O pedido de compra ganha o documento da Etapa 32 (2026-10-07)

**Em uma frase.** O pedido de compra voltou a carregar **tudo o que o documento da GMP leva ao
fornecedor** — condições comerciais, IPI por item, frete/desconto/ICMS-ST, os seis totais e os
dados fiscais do fornecedor congelados no pedido — sobre o pedido que já conversa com o
recebimento, sem abrir mão do número automático e do fechamento automático.

### O que há de novo (visível para o usuário)
- **Compras → Pedidos → Novo / Editar**, seção **3. Condições**: condição de pagamento, quem paga o
  frete, via de transporte, transportadora e telefone, tabela de preço, contato, *Entregar em* e
  *Cobrar em* — tudo em **botões**; o que você digitar em "Outro" vira botão no próximo pedido.
- **Por item**: IPI % (botões 0 / 3,25 / 5 / 6,5 / 10 / 15 ou "Outro"), NCM e peso (vêm do
  cadastro do material, editáveis), observação do item. Há um IPI padrão do pedido para preencher
  todas as linhas de uma vez.
- **Bloco 4. Total**: frete, desconto e ICMS-ST, e os seis totais (produtos, IPI, ICMS-ST,
  desconto, frete, **total geral**) — calculados **pelo servidor** enquanto você digita; o
  navegador não soma. O total geral é o que a lista de pedidos mostra.
- **Fornecedor congelado no pedido**: ao criar o pedido, nome, CNPJ, IE, endereço, telefone,
  celular e e-mail do fornecedor são gravados **naquele momento**. Mudar o cadastro do fornecedor
  depois não altera o pedido; trocar o fornecedor do pedido congela o novo.
- **Recebimento contra pedido**: ao escolher o pedido, aparece o painel **Fornecedor** e
  **Condições** (pagamento, frete, transportadora, via, contato, entregar em) — **sem preços, sem
  totais e sem observações** (quem recebe não vê negociação).
- Cotação → pedido, importação por planilha e número automático continuam como estavam; pedidos
  vindos deles nascem com IPI 0 e sem encargos.

### Por baixo do capô
- As 24 colunas da Etapa 32 em `pedidos_compra` (9 condições, 5 totais, 10 de snapshot) e 5 em
  `itens_pedido_compra` (`item_numero`, `ncm`, `peso_unitario`, `ipi_percentual`, `observacao`)
  voltam ao código **com os mesmos nomes** (produção já as tinha); `data_entrega` por item não
  volta (Etapa 33).
- `pedidoTotais.js` restaurado **byte a byte** com os 22 testes sobre o pedido real 28433;
  `opcoesPedido.js` restaurado sem o "próximo número". **A cotação passou a usar a mesma conta**
  (antes arredondava a soma e o pedido arredondava por linha — com preço de 4 casas divergiam em
  centavos sem nenhum teste pegar).
- `POST /api/compras/pedidos/calcular` (prévia, tolerante a campo vazio), `GET
  /api/compras/pedidos-aux/opcoes`, `GET /api/almoxarifado/recebimentos-aux/pedidos-compra/:id`
  (projeção sem valores). `GET /pedidos/:id` ganha `itens[].valor_linha/ipi_linha`, `totais` e
  `fornecedor{…, origem}`; a lista ganha `total_geral` e `total_itens`.
- Snapshot gravado **no serviço** (vale para cotação e importação) e reescrito quando o fornecedor
  muda ou quando um pedido antigo sem snapshot é editado.

### Antes → Agora
| Antes (depois do merge) | Agora |
|---|---|
| Pedido = fornecedor, datas, status, observações, itens com quantidade e preço | + condições comerciais, IPI por item, encargos, seis totais, fornecedor congelado |
| Total = soma crua `qtd × unit` no navegador | Conta do documento (arredondada por linha, com IPI e encargos) feita pelo servidor; `valor_total` = total geral |
| Cotação e pedido arredondavam diferente | Uma calculadora só |
| Recebimento mostrava só os itens com saldo | + painel Fornecedor e Condições (sem preço) |

### Roteiro de teste manual (clicável)
1. **Compras → Pedidos → Novo Pedido.** Escolha o fornecedor. Em **3. Condições** clique "30 dias",
   "CIF", "Rodoviário"; em transportadora clique "Outro" e digite "Transp. Teste".
2. Adicione 2 itens: A (2 × 50,00) e B (3 × 10,00). No item A, abra os detalhes e clique **IPI
   10 %**. Veja NCM e peso virem do cadastro.
3. Em **4. Total**, digite frete 50,00. Confira: produtos 130,00 · IPI 10,00 · frete 50,00 ·
   **total geral 190,00** (o número apareceu sem você somar). Salve.
4. Volte à lista: o pedido mostra **R$ 190,00**. Abra de novo: "Transp. Teste" agora é um botão.
5. **Compras → Fornecedores**: edite o fornecedor e troque o nome fantasia. Abra o pedido: o nome
   gravado **não mudou**.
6. **Almoxarifado → Recebimentos → Novo (contra pedido)**: escolha o pedido; aparece o painel com
   Fornecedor e Condições — e **não** aparece preço nem total. Receba 1 unidade de A.
7. **Almoxarifado → Materiais → A → extrato/custo**: o custo médio ficou 50,00 (sem IPI).
8. Receba o resto: o pedido fica **Recebido** sozinho e não pode mais ser editado (só o status).

### O que a etapa NÃO cobre
- **O documento impresso** (PDF/HTML no formato do ERP) — a Etapa 32 nunca o fez; **entregue na
  Etapa 78** (G14).
- Coluna "IPI %" no export para Excel; a reimportação ignora IPI/frete (G13).
- Importação por planilha com colunas de IPI/NCM.
- Número digitado pelo comprador e os 4 status da Etapa 32 (B19).

## Etapa 38 — "1 CX contém 12 UN": a unidade de compra vira frase (2026-10-07)

**Em uma frase.** No cadastro de material, a palavra **"fator de conversão" sumiu**: o campo
virou a frase que a pessoa diria — *"Como é comprado: 1 CX contém [12] UN"* — com a nota de que
o estoque conta sempre na unidade de medida. Resposta à D-35b (o sistema **não converte**, por
decisão; o time não entendia o termo).

### O que há de novo (visível para o usuário)
- Em **Almoxarifado → Materiais → Novo / Editar**, bloco "Unidades e Custos": o campo *Unidade de
  Compra* passa a se chamar **"Como é comprado"**, com a opção padrão "— na própria unidade de
  medida —".
- Ao escolher uma unidade de compra (ex.: CX), aparece a linha **"1 CX contém [ __ ] UN"** com o
  número dentro da frase, e a nota *"O estoque conta sempre em UN. Este número é só informação
  para quem compra."*
- Sem unidade de compra, nada disso aparece — a tela não fala em fator, conversão nem "só se aplica".
- Se escolher a unidade de compra e deixar o número vazio: *"Informe quantas UN há em 1 CX"*.
- **Nada muda no que é gravado**: é a mesma informação de antes, perguntada de outro jeito. Materiais
  já cadastrados abrem com a frase preenchida ("1 ROLO contém 50 M").

### Por baixo do capô
- Só o formulário (`MaterialAlmoxarifadoForm.js`) e o manual; a coluna `fator_conversao_compra` e a
  validação do servidor (obrigatório e > 0 quando há unidade de compra) ficam iguais.
- Bônus G11: em **Materiais**, abrir a lista com `?familia_id=` de uma subfamília na URL passa a
  rebuscar quando a lista de famílias chega (antes mostrava zero linhas até mexer no filtro).

### Antes → Agora
| Antes | Agora |
|---|---|
| "Unidade de Compra" + "Fator de conversão" (número solto, placeholder "Ex.: 12 (1 CX = 12 UN)") | "Como é comprado: 1 CX contém [12] UN" |
| Ajuda "Quantas UN há em 1 CX. Obrigatório e maior que zero." + "Informativo: … não converte sozinho" | "O estoque conta sempre em UN. Este número é só informação para quem compra." |
| Toast "fator de conversão obrigatório…" | "Informe quantas UN há em 1 CX" |

### Roteiro de teste manual (clicável)
1. **Almoxarifado → Materiais → Novo**. Em "Unidades e Custos", veja que não existe a palavra
   "fator" em lugar nenhum. Unidade de medida: UN.
2. Em **"Como é comprado"** escolha **CX**: aparece "1 CX contém [ ] UN" e a nota do estoque.
3. Salve sem preencher o número: *"Informe quantas UN há em 1 CX"*. Digite 12 e salve.
4. Edite o material: a frase volta preenchida "1 CX contém 12 UN".
5. Troque "Como é comprado" para a opção padrão: a frase some; salve — grava sem o número.

### O que a etapa NÃO cobre
- O sistema continua **sem converter** quantidades (decisão D-35b); o número é informação.
- A tela de recebimento não mostra a frase (fora do escopo; se quiserem ver "1 CX = 12 UN" ao
  receber, é uma linha de leitura — anotar como pedido).

## Etapa 37 — Subfamílias cadastráveis na aba Famílias (2026-10-07)

**Em uma frase.** A aba **Famílias** (Configurações → Almoxarifado) virou uma **árvore**: cada
família raiz mostra as suas subfamílias dentro do cartão, com o botão **"Nova subfamília"** — a
árvore de classificação que a task 2 pedia, na forma que você escolheu (D-36a, opção ii).

### O que há de novo (visível para o usuário)
- **Só famílias raiz como cartões**; dentro de cada um, a lista "Subfamílias (N)" com código,
  nome, selo de tipo de uso, contagem de itens e ações (editar, inativar, expandir itens,
  adicionar item). Raiz sem subfamília mostra "Nenhuma subfamília".
- **"Nova subfamília"** no cartão da raiz abre o formulário com o pai travado ("Subfamília de:
  ROL — Rolamentos"); nome, código (opcional — o sistema gera), descrição e tipo de uso.
- **Contagem honesta:** a subfamília mostra quantos materiais estão nela (antes seria sempre 0,
  porque o material grava a família raiz); a raiz continua mostrando o total, incluindo os das
  subfamílias.
- **Expandir a subfamília** mostra os itens dela (antes viria vazio).
- **"Adicionar item" na subfamília** abre o cadastro de material já com família **e** subfamília
  selecionadas.
- **Materiais → filtro por família** passou a listar a árvore (raiz; "— subfamília" indentada) e
  filtrar de verdade por subfamília (antes escolher uma subfamília devolvia lista vazia).
- **Defeito corrigido:** inativar uma subfamília que tinha itens **passava** — a subfamília sumia
  e os materiais dela ficavam ineditáveis (erro "Subfamília inválida"). Agora é recusado com a
  mesma mensagem da família raiz: *"Não é possível remover: família possui N item(ns) ativo(s)"*.

### Por baixo do capô
- O servidor já tinha a hierarquia (`parent_id`, máximo 2 níveis, bloqueios) desde a Etapa 2 do
  almoxarifado, com 23 cenários de teste; faltava a tela. Esta etapa acrescentou **4 toques** no
  servidor (contagem por subfamília, itens da subfamília, filtro `?subfamilia_id=`, `DELETE`
  contando itens da subfamília) e 8 cenários novos (31 no total).
- Client: `TabFamilias` desenha a árvore e reutiliza o formulário; `MateriaisAlmoxarifado` deriva
  os parâmetros do filtro da própria lista de famílias; `MaterialAlmoxarifadoForm` lê
  `?subfamilia_id` e ignora uma subfamília que não seja filha da família (sem erro).
- Nenhuma permissão nova: criar/editar/inativar família continua exigindo administrador do
  almoxarifado (superadmin, admin do módulo ou perfil ADMINISTRADOR).

### Antes → Agora
| Antes | Agora |
|---|---|
| Criar subfamília: **só pela API** (o guia dizia isso com todas as letras) | Botão "Nova subfamília" no cartão da família |
| Subfamílias apareciam como cartões irmãos das raízes, sem indicação | Árvore: subfamílias dentro da raiz |
| Subfamília sempre com "0 itens" e expandindo vazio | Contagem e itens reais da subfamília |
| Filtrar Materiais por subfamília devolvia nada | Filtra de verdade |
| Inativar subfamília com itens passava e quebrava a edição dos materiais | Recusado com a mensagem certa |

### Roteiro de teste manual (clicável)
1. **Administrativo → Configurações → Almoxarifado → Famílias** (ou Almoxarifado → Configurações →
   Famílias). Veja que só famílias raiz são cartões; abra o cartão **Rolamentos**.
2. Clique **"Nova subfamília"** no cartão: o formulário mostra "Subfamília de: ROL — Rolamentos".
   Digite nome "Rolamentos de esferas", salve. Ela aparece **dentro** de Rolamentos, com "0 itens".
3. Na linha da subfamília, clique **"Adicionar item"**: o cadastro de material abre com Família =
   Rolamentos e Subfamília = Rolamentos de esferas já escolhidas. Preencha nome e salve.
4. Volte a **Configurações → Almoxarifado → Famílias**: a subfamília mostra **"1 item"** e Rolamentos
   somou 1 no total. Clique no chevron da subfamília: o material aparece.
5. Tente **inativar** a subfamília (lixeira): recusado — *"Não é possível remover: família possui 1
   item(ns) ativo(s)"*. Tente inativar **Rolamentos**: recusado por ter subfamília ativa.
6. **Almoxarifado → Materiais**, filtro de família: escolha "— ROL… Rolamentos de esferas": só o
   material do passo 3 aparece. Limpe o filtro.
7. Edite o material do passo 3: a subfamília continua selecionada e salva sem erro.

### O que a etapa NÃO cobre
- Mover uma subfamília para outra família, ou transformar família ↔ subfamília pela tela (B14).
- A pergunta "categoria depende de família?" (**D-37**, P.O.).
- "Materiais por setor" (aba de Configurações) continua listando famílias planas.
- `PUT ativo:0` direto pela API não checa itens (a tela não usa esse caminho).

## Etapa 36 — Configurações com uma aba por módulo (2026-10-07)

**Em uma frase.** A tela **Administrativo → Configurações** ganhou uma barra com **um botão por
módulo** (Geral, Comercial, Compras, Financeiro, Operacional, Cálculos de Engenharia, Engenharia /
Projetos, Almoxarifado, Frota) e as configurações do Almoxarifado e da Produção passaram a abrir
**dentro dela** — é o lugar único onde as configurações de cada módulo vão morar.

### O que há de novo (visível para o usuário)
- **Barra de módulos** no topo de Configurações. Cada pessoa vê **só os módulos que já podia
  configurar** (a mesma regra do item "Configurações" do menu de cada módulo). O administrador do
  sistema vê todos.
- **Geral** = Empresa, Sistema, E-mail, Backup (como antes).
- **Comercial** = Template de proposta, Opções por família, Variáveis técnicas (saíram de "Geral",
  porque são de propostas e produtos). O botão **"Configurar template"** da lista de propostas
  continua abrindo direto a aba certa.
- **Almoxarifado** = as 11 abas que já existiam em *Almoxarifado → Configurações* (Tipos de
  Material, Famílias, Categorias, Materiais por Setor, Estoques Mínimos, Setores, Localizações,
  Alertas, Liberação por Valor, Perfis de Acesso, Configurações Gerais) — **a mesma tela, embutida**.
  O caminho antigo continua funcionando.
- **Operacional** = Motivos de parada (a tela de *Fábrica → Configurações*, embutida).
- **Compras, Financeiro, Engenharia, Projetos, Frota** = uma aba que diz *"O módulo ⟨Nome⟩ ainda
  não tem configurações próprias."* — a aba existe para as configurações nascerem ali (é onde a
  próxima etapa, categorias por família, vai entrar em Almoxarifado).
- **A URL guarda onde você está**: `?modulo=almoxarifado&tab=localizacoes`. Recarregar a página
  (F5) ou mandar o link para alguém abre **no mesmo lugar**. Antes, recarregar a tela do
  almoxarifado voltava sempre para "Tipos de Material".
- No celular, as duas barras rolam para o lado; nenhuma aba fica escondida.

### Por baixo do capô
- Componente de abas **reutilizável** (`client/src/components/ui/Tabs.js`) com acessibilidade de
  verdade (`role="tablist"`, setas do teclado trocam de aba, foco visível). Primeira tela a usá-lo.
- `Configuracoes.js` virou duas camadas: módulo (`?modulo=`) e aba interna (`?tab=`); a lista de
  módulos vem de `modulosMeta.js`, sem lista nova. As telas embutidas carregam **sob demanda**
  (lazy) — abrir "Geral" não baixa o código do almoxarifado.
- `ConfiguracoesAlmoxarifado` e `ConfiguracoesProducao` ganharam a prop `embedded` (sem cabeçalho
  próprio, sem padding duplo). A aba interna do almoxarifado passou a ser **lida e escrita na URL**
  — nos dois caminhos.
- **Zero linhas de servidor.** Nenhuma permissão nova: quem não podia configurar um módulo continua
  sem ver a aba dele, e o backend continua sendo quem decide em cada rota.

### Antes → Agora
| Antes | Agora |
|---|---|
| Configurações do sistema, do almoxarifado e da produção em **três telas**, em três menus | **Uma** tela com uma aba por módulo; as três telas antigas continuam existindo para quem só tem acesso ao próprio módulo |
| 7 abas misturadas em "Configurações do Sistema" (empresa, SMTP, backup, proposta, família…) | **Geral** (4 abas do sistema) e **Comercial** (3 abas de propostas/produtos) |
| Recarregar a página das configurações do almoxarifado voltava para "Tipos de Material" | A aba fica na URL; F5 e links abrem no lugar certo |
| Módulo sem configuração: nenhum lugar previsto | Aba do módulo já existe, dizendo que ainda não há configurações |
| Abas sem teclado nem `role` de acessibilidade | Setas ← → trocam de aba; leitores de tela entendem a barra |

### Roteiro de teste manual (clicável)
1. Entre como administrador. Menu **Administrativo → Configurações**. Veja a barra de módulos no topo:
   **Geral** selecionada, depois Comercial, Compras, Financeiro, Operacional, Cálculos de Engenharia,
   Engenharia / Projetos, Almoxarifado, Frota (sem "Admin" e sem "TODOLIST").
2. Em **Geral**, abra **Empresa** e altere um campo: salva sozinho, como antes. Confira que a aba
   **E-mail** e **Backup** continuam ali e que **Template de proposta** não está mais em Geral.
3. Clique **Comercial**: Template de proposta, Opções por família, Variáveis técnicas.
4. Clique **Almoxarifado**: a barra com as 11 abas aparece, **sem** o cabeçalho "Configurações do
   Almoxarifado". Clique **Localizações**. Olhe a URL: termina em `?modulo=almoxarifado&tab=localizacoes`.
   **Aperte F5**: a tela volta em Almoxarifado → Localizações.
5. Clique **Compras**: *"O módulo Compras ainda não tem configurações próprias."*
6. Vá a **Comercial → Propostas** e clique **"Configurar template"**: abre Configurações já em
   Comercial → Template de proposta.
7. Menu **Almoxarifado → Configurações** (o caminho antigo): a tela abre como sempre, **com**
   cabeçalho; clique em **Perfis de Acesso** e veja a URL ganhar `?tab=perfis`.
8. Entre com um usuário que é administrador do almoxarifado **mas não tem** o módulo Administrativo:
   ele não vê Administrativo → Configurações (como antes) e continua usando o caminho do passo 7.
9. No celular (ou janela estreita): as duas barras rolam para o lado.

### O que a etapa NÃO cobre
- **Categorias por família** (task 2) — espera a decisão D-36a (Etapa 37).
- Migrar as outras seis barras de abas do sistema para o componente novo (G8).
- Unificar as quatro listas de módulos (G7) e a divergência cliente/servidor de
  `canConfigureModule` (G9).
- Abrir `/configuracoes` para quem **não** tem o módulo Administrativo (a regra de acesso ao
  módulo não mudou — B9).

## Etapa 33 — A entrega é do pedido, não do item (2026-10-06)

**Em uma frase.** O pedido de compra passou a ter **uma** seção "Entrega" (previsão + local), e a
linha do item deixou de pedir data de entrega própria — inclusive na tela de recebimento.

### O que há de novo (visível para o usuário)

- **Tela do pedido (Compras → Pedidos → Novo / editar):** a seção **"3. Entrega"** é nova e reúne
  *Previsão de entrega* (botões 7/15/30/45 dias ou data livre) e *Entregar em* (nossa empresa,
  endereço do fornecedor ou outro). Os dois já existiam, mas escondidos no fim de "Condições".
- **"Condições"** virou a seção **4** (pagamento, frete, via de transporte) e **"Total"** a **5**.
  *Cobrar em* continua em **"Mais opções"**, como antes.
- **Na linha do item**, o painel de detalhes (seta ao lado da lixeira) ficou só com **Unidade, IPI,
  Descrição e Observação**. O bloco "Entrega deste item" (Hoje / 7 / 15 / 30 dias + data) sumiu.
- **Recebimento por pedido (Almoxarifado → Recebimentos NF → Novo → Por Pedido de Compra):** a
  tabela de itens do pedido não mostra mais a coluna **"Entrega"**. A previsão do pedido continua
  no bloco "Condições do pedido", logo acima.

### Por baixo do capô

- O servidor **ignora** `data_entrega` por item no `POST`/`PUT /api/compras/pedidos`: a coluna
  `itens_pedido_compra.data_entrega` fica no banco (reversível) mas é sempre gravada como vazia e
  **não é mais devolvida** na leitura — nem para o comprador nem para o almoxarife (as duas telas
  leem o mesmo serviço, `pedidoLeitura`).
- **Pedido antigo** que tinha data por item: abre sem mostrar a data; ao salvar de novo, a coluna é
  zerada. Não houve migração de dados (ver A1 no bloco do topo).
- Nenhuma rota nova, nenhum campo novo no corpo do pedido.

### Antes → Agora

| | Antes | Agora |
|---|---|---|
| Data de entrega | uma por **item**, em "detalhes" da linha, mais a previsão do pedido escondida em "Condições" | **uma por pedido**, na seção "3. Entrega", ao lado do local |
| Seções do pedido | 1 Fornecedor · 2 Itens · 3 Condições · 4 Total · Mais opções | 1 Fornecedor · 2 Itens · **3 Entrega** · 4 Condições · 5 Total · Mais opções |
| Painel de detalhes do item | Unidade, IPI, Entrega, Descrição, Observação | Unidade, IPI, Descrição, Observação |
| Recebimento por pedido | coluna "Entrega" em cada item | sem a coluna; previsão no cabeçalho do pedido |
| Servidor | gravava e devolvia `data_entrega` por item | descarta na gravação e não devolve |

### Roteiro de teste manual (clicável)

1. **Compras → Pedidos de Compra → Novo pedido.** Confira os títulos das seções: *1. Fornecedor*,
   *2. O que está sendo comprado*, **3. Entrega**, *4. Condições*, *5. Total* e o botão *Mais opções*.
2. Em **3. Entrega**, clique em **Em 15 dias** — a data aparece abaixo dos botões (ex.: 21/10/2026).
   Clique em **Outro endereço** e digite um endereço em *Entregar em*.
3. Em **2. O que está sendo comprado**, clique **Adicionar um → Escolher material**, escolha um
   material, informe quantidade e preço. Clique na **seta** ao lado da lixeira (dica ao passar o mouse:
   *"Unidade, IPI e observações deste item"*): o painel mostra **Unidade**, **IPI deste item**,
   **Descrição no pedido** e **Observação do item** — **não** há "Entrega deste item".
4. Escolha o fornecedor em **1. Fornecedor** e clique **Salvar pedido**. Reabra o pedido na lista:
   a previsão e o local de entrega voltam preenchidos em **3. Entrega**.
5. **Almoxarifado → Recebimentos NF → Novo Recebimento → Forma de recebimento: Por Pedido de
   Compra → selecione o pedido.** No painel do pedido, o bloco *Condições do pedido* mostra
   **Previsão de entrega**; a tabela de itens tem as colunas #, Código, Descrição, NCM, Qtd, Un,
   Vl. unit. e Total — **sem "Entrega"**.
6. *(Pedido antigo, se houver)* Abra um pedido criado antes desta etapa que tinha data por item:
   o painel de detalhes do item não mostra data; salve e reabra — continua sem.

### O que a etapa NÃO cobre

- Apagar a coluna `itens_pedido_compra.data_entrega` do banco (fica, sem leitor; A1).
- Entrega parcelada (mais de uma data por pedido) ou previsão por fornecedor.
- Imprimir a previsão/local no documento PDF do pedido além do que a Etapa 32 já imprimia.
- O pedido de compra da branch do almoxarifado (B1) — esta etapa é só da linha `main`.

## Etapa 34 — A ficha do fornecedor (2026-10-06)

**Em uma frase.** O fornecedor ganhou uma tela própria de cadastro e edição — com dois
telefones (empresa e vendedor), endereço completo e preenchimento automático por CNPJ e por
CEP — e os botões "Novo Fornecedor" e o lápis da lista, que não faziam nada, passaram a abri-la.

### O que há de novo (visível para o usuário)

- **Compras > Fornecedores > Novo Fornecedor** abre a ficha completa, em três blocos:
  *Identificação* (razão social, nome fantasia, CNPJ com lupa, inscrição estadual, grupo
  homologado), *Contato* (nome do vendedor, telefone da empresa, telefone do vendedor, e-mail)
  e *Endereço* (CEP com lupa, endereço, cidade, estado). O lápis de cada linha da lista abre a
  mesma ficha para editar, com o campo *Status* (ativo/inativo).
- **CNPJ preenche a ficha.** No cadastro novo, basta digitar o CNPJ e sair do campo: razão
  social, nome fantasia, e-mail, telefone da empresa, endereço, cidade, estado e CEP vêm da
  Receita. Na edição a consulta é pela lupa e **só preenche o que está vazio** — o que você já
  digitou não é sobrescrito. Se a consulta falhar, aparece "Não foi possível consultar o CNPJ"
  e nada muda.
- **CEP preenche o endereço.** Digitou o CEP e saiu do campo: endereço (rua e bairro), cidade
  e estado entram sozinhos, também só nos campos vazios. CEP inexistente avisa "CEP não
  encontrado".
- **Dois telefones.** *Telefone da empresa* e *Telefone do vendedor* são campos separados, os
  dois com máscara enquanto se digita. O antigo "Contato" agora se chama *Nome do vendedor*.
- **A lista mostra os dois telefones** na mesma coluna (empresa em cima, vendedor embaixo) e
  a exportação para Excel ganhou a coluna "Telefone vendedor".
- **"Remover do grupo" passou a remover** (em Fornecedores Homologados > grupo). Antes mostrava
  "removido" e o fornecedor continuava no grupo.

### Por baixo do capô

- As rotas de fornecedor (`POST`/`PUT /api/compras/fornecedores`) saíram do arquivo principal
  do servidor para um módulo próprio (`server/routes/compras/fornecedores.js`), onde a suíte de
  testes consegue montá-las. Nasceu `GET /api/compras/fornecedores/:id` (devolve a ficha, sem a
  planilha de itens que a lista carrega inteira).
- Coluna nova no banco: `fornecedores.telefone_vendedor` (criada sozinha ao subir o servidor).
  A coluna `celular` da Etapa 32 continua intocada — o documento do pedido a imprime.
- O `POST` passou a gravar **as 13 colunas** da ficha. Antes descartava endereço, cidade,
  estado, CEP e inscrição estadual em silêncio.
- O `PUT` mudou de semântica: **chave ausente não mexe; vazio ou nulo limpa**. É o que deixa
  o modal antigo do grupo (que manda 7 campos) continuar sem apagar cidade/CEP/telefone do
  vendedor — e é o que consertou o "Remover do grupo" (manda `grupo_id: null`, que antes era
  ignorado). Decisão registrada em **B2**.
- Proxy novo `GET /api/cep/:cep` (ViaCEP, 8 s de timeout), ao lado do proxy de CNPJ que já
  existia. Decisão registrada em **B6**.
- Utilitário `client/src/utils/cnpj.js` (validação de dígitos, máscaras, tradução da consulta,
  "preencher só vazios") — o cadastro de cliente do comercial pode adotá-lo depois.
- Testes: `comprasFornecedor.api.test.js` (22 cenários), `cep.api.test.js` (8),
  `cnpj.test.js` (10), `FornecedorForm.test.js` (16), `Compras.fornecedores.test.js` (2).

### Antes → Agora

| | Antes | Agora |
|---|---|---|
| "Novo Fornecedor" na lista | Não fazia nada (a rota caía na própria lista) | Abre a ficha completa |
| Lápis "Editar" na lista | Idem | Abre a ficha preenchida, com status |
| Cadastro possível | Só o modal do grupo homologado (7 campos) | Ficha com 13 campos; o modal continua funcionando |
| Endereço, cidade, estado, CEP, IE no cadastro novo | Descartados pelo servidor | Gravados |
| Telefone | Um campo ("Telefone") e "Contato" | Telefone da empresa, telefone do vendedor e nome do vendedor |
| Preenchimento por CNPJ | Só no cadastro de cliente (comercial) | Na ficha do fornecedor, sem sobrescrever o que já foi digitado |
| Preenchimento por CEP | Não existia em lugar nenhum do sistema | Endereço, cidade e estado pelo CEP |
| "Remover do grupo" (Fornecedores Homologados) | Mostrava "removido" e **não removia** | Remove |
| Lista / Excel | Um telefone | Os dois telefones; coluna "Telefone vendedor" no Excel |

### Roteiro de teste manual (clicável)

1. **Compras > Fornecedores > Novo Fornecedor.** A tela "Novo fornecedor" abre com os três
   blocos. (Antes: nada acontecia.)
2. Em *CNPJ*, digite `54.984.382/0001-64` e clique fora do campo (ou na lupa). Razão social,
   nome fantasia, endereço, cidade, estado, CEP e telefone da empresa se preenchem. Digite um
   CNPJ com dígito errado (ex.: `54.984.382/0001-65`) e saia do campo: nada é consultado.
3. Apague o CEP e o endereço, digite `01310-100` em *CEP* e saia do campo: endereço vira
   "Avenida Paulista, Bela Vista", cidade "São Paulo", estado "SP". Digite `99999-999`:
   aparece "CEP não encontrado".
4. Em *Telefone do vendedor*, digite `11987654321`: aparece `(11) 98765-4321`. Em *Telefone da
   empresa*, `1141772311` vira `(11) 4177-2311`.
5. Preencha *Nome do vendedor*, escolha um *Grupo homologado* e clique **Salvar**. Toast
   "Fornecedor salvo"; a lista mostra o fornecedor com os dois telefones na coluna Telefone.
6. Clique no lápis do fornecedor recém-criado: a ficha abre preenchida, com *Status*. Apague
   a cidade, clique na lupa do CNPJ: só a cidade é preenchida de novo — o resto fica como
   estava. Troque o status para *Inativo* e salve; a lista mostra o badge "inativo".
7. Apague a razão social e clique Salvar: a tela mostra "Razão social é obrigatória" e não
   grava.
8. **Fornecedores Homologados > um grupo > "Remover do grupo"** em um fornecedor: confirme e
   recarregue a página — o fornecedor **saiu** do grupo (antes voltava).
9. **Exportar Excel** na aba Fornecedores: a planilha tem a coluna "Telefone vendedor".

### O que a etapa NÃO cobre

- O modal de edição dentro do grupo homologado continua com 7 campos (não ganhou os dois
  telefones nem o endereço completo); edição completa é pela ficha.
- A lista de fornecedores continua carregando a planilha de itens inteira (dívida **G2**).
- O `DELETE` de grupos continua sombreado pelo `DELETE` genérico (dívida **G1**).
- O cadastro de **cliente** (comercial) não foi tocado — continua com a lógica própria de CNPJ
  e sem consulta de CEP.
- Não valida se o grupo informado existe (nunca validou; o modal depende disso).
- Sem foto na ficha (a foto continua pelo modal do grupo, como antes).

## Etapa 35 — Cadastro de material: unidades e classe ABC (2026-10-06)

**Em uma frase.** O cadastro de material parou de fingir que converte unidades: o campo de consumo saiu, o fator de conversão explica o que é com um exemplo vivo ("1 CX = 12 UN") e a classe ABC ganhou legenda.

Commits: `0e7c0a36` (código, só client — zero linhas de servidor) e o commit de fechamento (docs).

### O que há de novo (visível para o usuário)

- **Unidade de Consumo e Fator de Conversão (Consumo) não existem mais na tela.** O sistema nunca usou os dois para nada além de gravar e mostrar; a dupla de fatores dava a impressão de que havia conversão em curso. O que já estava gravado nos materiais antigos **não se perde**: a tela simplesmente não manda mais o campo e o servidor preserva a coluna.
- **"Fator de Conversão (Compra)" virou "Fator de conversão"**, com a ajuda *"Quantas UN há em 1 CX"* (monta com as unidades que você escolheu), o exemplo vivo **"1 CX = 12 UN"** enquanto você digita, e a frase honesta: *"Informativo: as entradas e saídas são lançadas na unidade de medida; o sistema não converte sozinho."* Sem unidade de compra, o campo diz que só se aplica quando a unidade de compra é diferente da de medida.
- **Classe ABC tem legenda ao lado do campo:** A — itens de maior valor ou consumo (poucos itens, maior parte do valor; contagem e reposição mais frequentes); B — intermediários; C — muitos itens de baixo valor, controle simplificado. Rodapé: *"Classificação manual, definida por quem analisa consumo e valor."*

### Por baixo do capô

- `MaterialAlmoxarifadoForm.js`: `unidade_consumo` e `fator_conversao_consumo` saíram do state inicial, da carga na edição e da validação do submit. Como o payload é `...form`, a chave deixa de ir no `POST`/`PUT`. Antes o state nascia com `unidade_consumo: ''` e **todo** submit mandava a chave vazia — foi o controle positivo do teste (b).
- Constante exportada `LEGENDA_ABC` (`{A, B, C}`) — a tela, o teste e o manual citam o mesmo texto; trocar a definição é editar um lugar.
- CSS: `.almox-help` (ajuda abaixo do campo) e `.almox-legenda-abc` (lista compacta, 13px, `--gmp-text-light`).
- **Servidor intocado.** `materialCompleto.api.test.js` (20/20) continua provando que a API aceita `unidade_consumo` e exige o fator quando ela vem — só a tela parou de mandar.
- Testes: 6 cenários novos (a)–(f) em `MaterialAlmoxarifadoForm.test.js`; vermelho 6 falhando / 16 passando antes, verde 22/22 depois. Suíte do client 691/691 em 44 arquivos; build CI limpo.

### Antes → Agora

| Antes | Agora |
|---|---|
| Três unidades na tela (medida, compra, consumo) e dois fatores | Duas unidades (medida, compra) e um fator |
| "Fator de Conversão (Compra)" com placeholder e nada mais | "Fator de conversão" com ajuda nomeando as unidades, exemplo vivo e aviso de que é informativo |
| Editar material antigo reenviava `unidade_consumo` (vazio ou o valor carregado) | A chave não vai; o servidor preserva o que estava gravado |
| Select A/B/C sem explicação | Legenda das três classes + "classificação manual" |
| Manual §2.3 descrevia o campo de consumo; §2.5 sem legenda | Manual atualizado nas duas seções, com a legenda e a dúvida D-35 |

### Roteiro de teste manual (clicável)

1. **Almoxarifado > Materiais > Novo.** Em *Estoque e Reposição*, deixe **Unidade de Medida = UN**. Em *Unidades e Custos*, escolha **Unidade de Compra = CX**: aparece a ajuda *"Quantas UN há em 1 CX"* e a frase *"Informativo: … o sistema não converte sozinho"*.
2. Digite **12** no *Fator de conversão*: aparece **"1 CX = 12 UN"** em negrito. Troque a unidade de medida para M e a de compra para ROLO: o exemplo vira "1 ROLO = 12 M". Apague o fator: o exemplo some, a frase informativa fica.
3. Ainda em *Unidades e Custos*, confira a **legenda** embaixo de *Classe ABC*: três linhas A/B/C e o rodapé "Classificação manual…".
4. Percorra a seção inteira: **não existe** mais "Unidade de Consumo" nem "Fator de Conversão (Consumo)".
5. Volte à lista e **edite um material antigo** que tinha unidade de consumo gravada (ou qualquer material): mude só a descrição e salve. Reabra: unidade de compra e fator continuam; nada foi apagado. (Pela API, `GET /almoxarifado/materiais/:id` continua devolvendo `unidade_consumo` com o valor antigo.)
6. Escolha uma unidade de compra e tente salvar **sem** fator: a tela recusa com "Informe um fator de conversão maior que zero".

### O que a etapa NÃO cobre

- **O sistema continua sem converter.** Receber 2 CX de um material com fator 12 continua sendo lançado como 24 UN pelo usuário; o fator é só informação (dúvida **D-35b** — converter no recebimento é regra nova do motor de estoque, etapa própria na branch do almoxarifado).
- As colunas `unidade_consumo`/`fator_conversao_consumo` **não foram apagadas** nem o Zod mudou: quem manda por API continua aceito. Apagar seria irreversível e não traz nada agora.
- A legenda ABC é a definição genérica, **sem fonte no projeto** (dúvida **D-35**, B5).
- O manual da branch `desenvolvimento-almoxarifado` é mais novo que o de `main` e **não** recebeu esta edição — repetir §2.3/§2.5 no merge, junto com o `cherry-pick` do `0e7c0a36` (B4).
