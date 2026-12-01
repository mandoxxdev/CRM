# Manual do módulo Almoxarifado

Este é o manual de quem **usa** o Almoxarifado do Orion: o almoxarife que lança entrada e saída, o
encarregado que requisita material, o comprador que dá entrada em nota, a qualidade que decide uma
inspeção, o gestor que homologa inventário e quem precisa apresentar o sistema a outras pessoas. Ele
descreve **como o sistema é hoje** — o que cada tela faz, qual regra o sistema aplica, o que ele
**bloqueia** e o que ele apenas **avisa**, e a **mensagem exata** que aparece quando algo é recusado.
Não é preciso ler do começo ao fim: use o índice para ir ao assunto, e leia a seção inteira antes de
executar a operação pela primeira vez — quase toda regra deste módulo tem uma exceção deliberada
explicada logo abaixo dela.

## Índice

1. [O que é o módulo Almoxarifado](#1-o-que-é-o-módulo-almoxarifado)
2. [Cadastro de materiais](#2-cadastro-de-materiais)
3. [Localizações e endereçamento](#3-localizações-e-endereçamento)
4. [Lotes, séries e etiquetas](#4-lotes-séries-e-etiquetas)
5. [Perfis e permissões](#5-perfis-e-permissões)
6. [Movimentações de estoque](#6-movimentações-de-estoque)
7. [Requisições de material](#7-requisições-de-material)
8. [Aprovações](#8-aprovações)
9. [Reservas](#9-reservas)
10. [Separação e entrega](#10-separação-e-entrega)
11. [Transferências entre localizações](#11-transferências-entre-localizações)
12. [Devoluções ao estoque](#12-devoluções-ao-estoque)
13. [Inventário e conferência de estoque](#13-inventário-e-conferência-de-estoque)
14. [Recebimento de material](#14-recebimento-de-material)
14b. [Pedido de compra](#14b-pedido-de-compra)
14c. [Fornecedores e cotações](#14c-fornecedores-e-cotações)
15. [Inspeção e qualidade](#15-inspeção-e-qualidade)
15b. [Não conformidades](#15b-não-conformidades)
16. [Materiais de clientes](#16-materiais-de-clientes)
17. [Material enviado a terceiros](#17-material-enviado-a-terceiros)
18. [Transformação no terceiro](#18-transformação-no-terceiro)
19. [Sobras e retalhos](#19-sobras-e-retalhos)
20. [Sucateamento](#20-sucateamento)
21. [Ferramentas e calibração](#21-ferramentas-e-calibração)
21-bis. [Entrega de EPI](#21-bis-entrega-de-epi)
21b. [Reposição e compras](#21b-reposição-e-compras)
21c. [Notificações por e-mail](#21c-notificações-por-e-mail)
21c-bis. [A central de Alertas](#21c-bis-a-central-de-alertas)
21d. [Relatórios e indicadores](#21d-relatórios-e-indicadores)
22. [Como o sistema calcula](#22-como-o-sistema-calcula)
23. [Cuidados na operação](#23-cuidados-na-operação)
24. [Onde pedir ajuda e o que este documento não cobre](#24-onde-pedir-ajuda-e-o-que-este-documento-não-cobre)

---

## 1. O que é o módulo Almoxarifado

Uma indústria metalúrgica compra chapa, tubo, perfil, eletrodo, rolamento, tinta, ferramenta e EPI, e consome quase tudo isso dentro de ordens de serviço e projetos que precisam ser custeados. O que costuma faltar não é o material — é a *resposta*: quanto temos, onde está, de qual lote saiu a peça que o cliente reclamou, quem pegou aquele item na sexta à tarde, e por que a chapa que o sistema diz estar na prateleira está há três semanas no galvanizador. O módulo Almoxarifado do Orion existe para que essas perguntas tenham resposta única, com nome, data e justificativa — sem depender da memória de quem estava lá.

Ele cobre o ciclo inteiro de um item físico: o cadastro do material com seus dados técnicos, o endereço onde ele fica, a entrada pela nota fiscal, a quarentena de inspeção, a requisição feita pela produção, a aprovação, a reserva, a separação, a entrega, a devolução, a transferência de área, a remessa para beneficiamento externo e a baixa por sucata ou perda. Cada uma dessas operações é um lançamento registrado, com autor e horário, e todas passam pelo mesmo motor de estoque — o que garante que o saldo mostrado numa tela seja o mesmo saldo consultado por outra.

As telas do módulo ficam em **Almoxarifado**, no menu lateral:

| Tela | Para que serve |
|---|---|
| Dashboard | indicadores de estoque crítico, valor e movimento |
| Scanner | leitura das etiquetas com QR pela câmera — aponte e a tela do item abre |
| Materiais | cadastro, consulta, extrato e etiquetas |
| Requisições | pedido, aprovação, separação e entrega |
| Recebimentos | chegada de material e entrada por nota fiscal |
| Inspeções | quarentena, decisão da qualidade, bloqueio e desbloqueio |
| Movimentações | o livro de lançamentos e o formulário de entrada, saída, transferência, ajuste e perda |
| Lotes e Séries | situação do lote, certificado, validade e números de série |
| Devoluções | material entregue que volta ao almoxarifado |
| Materiais de Clientes | posição por cliente e devolução ao dono |
| Remessas a Terceiros | material enviado para beneficiamento externo |
| Sobras e Retalhos | retalhos com ficha dimensional e etiqueta, e o processo de sucateamento com dupla aprovação |
| Reservas | saldo separado para uma OS ou projeto |
| Conferências de Estoque | inventário e homologação de divergência |
| Alertas | central ao vivo das condições que o sistema vigia e avisa por e-mail |
| Mapa de Áreas | o desenho do galpão, posição por posição |
| Configurações | famílias, setores, localizações, perfis, parâmetros do módulo |

**No celular**, o módulo funciona no próprio navegador, sem aplicativo: o menu vira o botão de três linhas no topo, as tabelas mostram **todas** as colunas (deslize para o lado para alcançar as ações) e as janelas de confirmação abrem em tela cheia. A leitura de etiquetas pela câmera está na tela **Scanner** (seção 4.9) — atenção ao requisito de HTTPS descrito lá.

**Uma regra de tela que vale para todas as tabelas do módulo:** a última coluna de cada tabela é a de **ações**, e os botões dela **quebram em mais de uma fileira** quando não cabem na largura disponível. Nenhum botão fica cortado pela borda da tabela nem escondido: se a janela for estreita — meia tela de monitor, notebook pequeno, celular —, a linha simplesmente fica mais alta e todos os botões continuam visíveis e clicáveis. As telas mais afetadas são as que têm botões com texto em vez de ícone, como **Ferramentas** e **Remessas a Terceiros**.

### 1.1 O número dos documentos

Quatro documentos do módulo recebem um número automático ao serem criados, e esse número é **único
no sistema**:

| Documento | Prefixo | Onde nasce |
|---|---|---|
| Requisição de material | `REQ-` | ao criar a requisição (seção 7) |
| Recebimento | `REC-` | ao registrar a entrada da nota (seção 12) |
| Remessa a terceiros | `REM-` | ao abrir a remessa (seção 13) |
| Conferência de estoque | `INV-` | ao criar a conferência (seção 11) |

**O número é gerado pelo sistema, não digitado, e não tem significado contábil.** Ele serve para
identificar e referenciar o documento — em conversa, em e-mail, no PDF —, não para contar quantos
documentos houve. **Não é sequencial**: não dá para concluir nada olhando dois números lado a lado,
nem esperar que o próximo seja "o seguinte".

O formato é o prefixo, um hífen e 16 caracteres entre **letras maiúsculas e dígitos** — por
exemplo, `REM-MTHK5F35ABC12345`. A primeira metade vem do relógio, a segunda é sorteada.

> **Documentos criados antes de 31/08/2026 têm um número mais curto e só com dígitos** (por
> exemplo, `REM-0006800185`). Os dois formatos **convivem**: nada foi renumerado, e nenhuma tela,
> filtro, relatório ou PDF depende do formato. Um documento antigo abre, lista e imprime como
> sempre.

**Número de série de material é coisa diferente** e não segue esta regra: ele é **digitado pelo
operador** (ou vem da etiqueta do fornecedor) e identifica a peça física, não o documento — ver
seção 4.

### Textos em maiúsculo

Em todas as telas do sistema, o que se digita ou cola num campo de texto aparece e é gravado em **MAIÚSCULO**, com acento (*"são joão"*
vira *"SÃO JOÃO"*), no mesmo instante. Corrigir uma letra no meio do texto mantém o cursor no lugar. No celular, a palavra sobe quando o
teclado a fecha; enquanto isso o campo já a mostra em maiúsculo.

Ficam **como foram digitados**: e-mail, senha, endereço de site, caixas de busca e filtro, a mensagem do chat, os campos de **lote**,
**corrida** e **número de série** (o sistema acha o lote e a série pelo texto exato), as telas de configuração da proposta e campos de
número e data. Cadastros gravados antes desta regra não mudam sozinhos: um campo só sobe quando for editado. O que entra por planilha
ou integração grava como veio.

A busca acha o texto em qualquer caixa, também nas letras com acento: *"são"* acha *"SÃO JOÃO"*, e *"SÃO"* acha um cadastro antigo
*"são josé"*. O acento não é ignorado: *"sao"* não acha *"SÃO"*.

---

## 2. Cadastro de materiais

Onde: **Compras → Materiais → Novo Material** (ou **Editar** em qualquer linha). **Só o Compras cadastra material**: quem pode é o
**administrador do módulo Compras** (marcado no cadastro de usuário) e os administradores do sistema; os outros veem *"Seu acesso não
permite cadastrar material. Peça a um administrador do sistema para marcar você como administrador do módulo Compras."*.

**No Almoxarifado o material só se consulta.** Almoxarifado → Materiais mostra a lista com o aviso *"O cadastro de materiais é feito em
Compras → Materiais."* e o botão **Ver**, que abre a ficha do material com tudo apagado e sem *Salvar*. Editar, inativar ou trocar a foto
por outro caminho do Almoxarifado é recusado: *"O cadastro de material é feito em Compras → Materiais."*. A **sobra/retalho** e a
**remessa para terceiros** continuam criando o material novo que a operação precisa, só com código, nome, unidade, família, subfamília,
categoria e proprietário — e sem saldo inicial (o saldo entra pelas Movimentações).

**Cadastro a completar.** O material criado assim chega ao Compras marcado. Em **Compras → Materiais** aparece, no topo, *"⟨N⟩ materiais
criados pelo Almoxarifado (sobra ou remessa a terceiros) com o cadastro a completar: NCM, custo, fornecedor e o resto do cadastro. Abra e
salve para tirar o aviso."* (*"1 material criado …"* com um só; só os materiais ativos contam) e o botão **Ver só esses** (a lista fica só
com os marcados; **Ver todos** volta); na linha, o selo **Cadastro a completar** ao lado do nome. No formulário de um material marcado:
*"Cadastro a completar: este material foi criado pelo Almoxarifado (sobra ou remessa a terceiros) só com código, nome, unidade e família.
Complete o cadastro e salve — ao salvar, o aviso sai."* Salvar o cadastro pelo Compras tira a marca — qualquer salvar, sem exigir campo
preenchido; uma recusa ao salvar não tira. Inativar e reativar não tiram. Material cadastrado pelo próprio Compras nunca é marcado, e a
lista do Almoxarifado não mostra o selo.

**Pelo Compras não se mexe em estoque.** Não há saldo inicial (*"Saldo inicial é lançado no Almoxarifado."*); ligar o controle por lote
ou série num material com saldo, desligá-lo num material que já teve série ou lote (*"Não é possível desligar o controle por número de
série do material X: ele já tem séries registradas. …"*) e trocar o dono de um material com histórico são recusados. **Inativar** e
**Reativar** ficam na lista do Compras (filtro de inativos), com as mesmas regras de saldo de antes; a recusa por estoque termina com
*"Seu perfil (COMPRAS) não movimenta estoque: peça isso ao almoxarifado."*. O **Proprietário** (GMP ou um cliente) e a **foto** são
escolhidos no formulário do Compras.

O formulário é dividido em sete blocos, sempre nesta ordem:

| Bloco | O que reúne |
|---|---|
| Identificação | Código, Nome do Material, Descrição Técnica |
| Classificação | Família, Subfamília, Categoria, Tipo de Material, Material crítico |
| Propriedade | Proprietário (GMP ou um cliente) |
| Dados Técnicos | Fabricante, Código no Fabricante, Marca, Modelo, Norma Técnica, Material Construtivo, Peso Unitário (kg), Dimensões, NCM, Observações Gerais |
| Estoque e Reposição | Unidade de Medida, Saldo Inicial (ou Quantidade Atual, ao editar), Estoque Mínimo, Estoque Máximo, Ponto de Reposição, Lote Econômico, Localização no estoque |
| Controles | as sete opções descritas em 2.7 |
| Unidades e Custos | Classe ABC (com legenda), Custo Unitário (R$), Como é comprado (com a frase "1 CX contém 12 UN"), Fornecedor Principal, Código no Fornecedor |

Ao lado do formulário há ainda o campo **Foto do Produto** (JPG, PNG ou WEBP, até 10 MB). Cada material guarda **uma** foto: enviar outra substitui a anterior, e a imagem substituída é removida do servidor logo depois que a nova está gravada — nunca antes, de modo que uma falha ao remover a velha jamais custe a nova. A troca fica registrada no histórico do cadastro (ver 2.9). Se a foto for enviada para um material que não existe, o sistema responde `Material não encontrado` e **descarta o arquivo** — não fica imagem sem dono no servidor.

**Obrigatórios são apenas três:** Código, Nome do Material e Família. Todo o resto pode ficar em branco e ser completado depois.

Duas coisas mudam quando você **edita** um material já existente, e é bom saber antes de procurar:

- **A Família fica travada.** O campo é desabilitado, com a legenda *"A família não pode ser alterada após o cadastro."* — a família define o prefixo do código, e trocá-la depois deixaria o código mentindo sobre a classificação.
- **O saldo não se edita pela ficha.** O campo que na criação se chama "Saldo Inicial" passa a se chamar "Quantidade Atual" e fica desabilitado, com o aviso *"Use 'Movimentações' para ajustar"*. Saldo só muda por lançamento, e todo lançamento tem autor, motivo e horário.

**O Saldo Inicial.** Preenchido com um número maior que zero ao cadastrar, ele é lançado como uma **Entrada** de verdade — a mesma da tela de Movimentações: aparece no extrato do material com o motivo *Saldo inicial de cadastro*, de 0 para o número digitado, na localização padrão do material (quando há uma), e pode ser estornado como qualquer Entrada. Por isso valem as regras de uma Entrada:

| Situação | Resultado |
|---|---|
| Quem cadastra não tem a permissão de movimentar estoque (por exemplo, o perfil Engenharia) | Recusado, e o material não é criado: *"Cadastrar material com saldo inicial exige a permissão "movimentar" (seu perfil: ⟨perfil⟩) — o saldo inicial é uma entrada no estoque. Cadastre com saldo 0 e peça a quem movimenta o estoque para lançar a Entrada em Movimentações."* |
| Material com **Controle por lote**, **Controle por número de série**, **Requer inspeção**, ou com um cliente como proprietário | Recusado, nomeando todos os motivos: *"O material ⟨código⟩ não pode nascer com saldo inicial: ⟨motivos⟩. Cadastre com saldo 0 e lance a entrada depois — em Movimentações (Entrada, com o lote e as séries) ou pelo Recebimento (inspeção e material de cliente)."* — os motivos são *tem controle por lote*, *tem controle por número de série*, *exige inspeção* e *é de cliente* |
| A localização padrão está bloqueada (ou não aceita o tipo do material) | Recusado com a mensagem da Entrada (por exemplo *"Localização ⟨código⟩ está bloqueada"*), e o material não é criado |
| Saldo Inicial vazio ou zero | O material é criado sem lançamento nenhum, para qualquer perfil que cadastra e com qualquer controle |

O motivo dos quatro controles: o cadastro não tem onde informar o lote nem as séries, e a inspeção e a nota de remessa do cliente só são cobradas pelo **Recebimento**. No cadastro novo, ao marcar um desses controles (ou escolher um cliente), a tela mostra sob o campo *"Material com lote, série, inspeção ou de cliente nasce com saldo 0 — a entrada é lançada depois, em Movimentações ou pelo Recebimento."* — é só um aviso; quem decide é o servidor. Quando uma recusa acontece, nada é gravado: tentar de novo com o mesmo código funciona.

### 2.1 Famílias e subfamílias

A família é o eixo de classificação obrigatório do material, e é ela que determina o prefixo do código. A hierarquia tem **no máximo dois níveis**: uma família pode ter subfamílias, mas uma subfamília não pode ter filhas.

Regras que o sistema aplica:

| Situação | Resultado |
|---|---|
| Material sem família | Recusado — a família é obrigatória |
| Família marcada como inativa | Recusado: *"Família inativa — não é possível vincular novos itens"* |
| Subfamília que não é filha da família escolhida (ou que está inativa) | Recusado: *"Subfamília inválida para a família selecionada"* |
| Uma **subfamília** escolhida no lugar da família (só acontecia pela API ou por atalho antigo de Sobras/Remessas) | Recusado em material novo, ou quando a família muda: *"A família escolhida é uma subfamília — escolha a família principal e use a subfamília no campo Subfamília"* (Etapa 100, G10) |

**Material antigo gravado com a subfamília no lugar da família (Etapa 100).** Ele continua editável: o servidor só revalida a família quando ela muda. Ao abrir a edição, a tela libera o campo **Família** e avisa que é preciso escolher a família principal e pôr a subfamília no campo **Subfamília**. Os atalhos "criar material" de **Sobras** e **Remessas** já mandam o par certo sozinhos.

No formulário, o campo **Subfamília** só se habilita depois que a Família é escolhida, e lista apenas as filhas daquela família. Se a família não tiver nenhuma, aparece o aviso *"Esta família não tem subfamílias cadastradas."*

As famílias são cadastradas em **Compras → Famílias**, cada uma com um tipo de uso (administrativo, industrial ou ambos). O cadastro é do Compras: quem cria, edita, inativa e reativa família é quem cadastra material — o administrador do módulo Compras e os administradores do sistema. Os outros usuários do Compras, ao abrir **Compras → Famílias**, veem só *"Seu acesso não permite cadastrar famílias. Peça a um administrador do sistema para marcar você como administrador do módulo Compras."* Em **Almoxarifado → Configurações → aba "Famílias"** (e em **Administrativo → Configurações → Almoxarifado → Famílias**) a árvore aparece **só para consulta**, para todos, com a frase *"O cadastro de famílias é feito em Compras → Famílias."* e sem *Nova Família*, *Nova subfamília*, *Editar*, *Inativar* e *Reativar*; o *Ver* de cada item abre a ficha do material. Pelo Almoxarifado, gravar família responde *"O cadastro de famílias é feito em Compras → Famílias."* para qualquer pessoa.

**Famílias inativas.** A tela mostra também as famílias e subfamílias inativas, com o selo **Inativa**, depois das ativas. Uma inativa oferece só **Editar** e **Reativar** — não *Adicionar item*, *Nova subfamília*, *Inativar* nem o link *Cadastrar primeiro item* (nenhum material entra numa família inativa). **Reativar** responde *"Família reativada"* ou *"Subfamília reativada"* e não mexe no nome, na descrição nem no tipo de uso (se outro administrador renomeou a família enquanto a lista estava aberta, o nome novo fica); o **Editar** de uma inativa salva nome, descrição e tipo de uso sem reativá-la. A subfamília só se reativa com a família principal ativa — antes disso, *"Não é possível reativar: a família principal desta subfamília está inativa — reative a família principal antes"*. Uma subfamília **ativa** cuja família principal está inativa aparece no bloco *"Subfamílias sem família ativa"*, não dentro do cartão da principal (na aba de consulta do Almoxarifado, o aviso do bloco diz *"Reative a família ou inative a subfamília em Compras → Famílias."*). **Editar com outra pessoa mexendo.** O **Editar** confere o que a lista mostrava quando foi aberto: se outro administrador mudou o nome, o tipo de uso ou a descrição da família depois disso, e o seu salvar mudaria o que ele gravou, nada é gravado e aparece *"O campo "⟨Nome, Tipo de uso ou Descrição⟩" da família ⟨código⟩ foi mudado por outra pessoa depois que você abriu a edição — salvar desfaria essa mudança, e nada foi gravado. Recarregue a lista e edite de novo."* (com vários: *"Os campos "Nome" e "Descrição" da família ⟨código⟩ foram mudados …"*; para subfamília, *"da subfamília"*). Se você digitou exatamente o que o outro gravou, salva normalmente. O formulário fica aberto com o que foi digitado e a lista atrás já mostra o que o outro gravou; salvar de novo sem clicar **Editar** recebe o mesmo aviso — clique **Cancelar** e **Editar** de novo para editar sobre o valor novo. Nome com espaços nas pontas, tipo de uso vazio e descrição vazia contam como o sistema os grava (aparado, *Ambos* e vazio). Se a mudança do outro cai no mesmo instante do salvar, a resposta é *"A família mudou enquanto era salva — nada foi gravado. Recarregue a família e salve de novo."* As ações (criar, editar, inativar e reativar família) são de quem cadastra material, em **Compras → Famílias**; a mensagem que manda reativar a família de um material diz *"Reative … em Compras → Famílias (administrador do módulo Compras) e depois …"*.

**Subfamílias (Etapa 37, 2026-10-07).** A aba mostra só as famílias raiz como cartões; dentro de cada cartão ficam as subfamílias dela, com código, contagem de itens e ações próprias. Para criar uma, clique **"Nova subfamília"** no cartão da família: o formulário abre com o pai travado ("Nova subfamília de ⟨CÓDIGO⟩ — ⟨nome⟩") e pede nome, código (opcional — o sistema gera), descrição e tipo de uso. Regras que o sistema aplica na tela:

| Situação | Resultado |
|---|---|
| Inativar uma família que tem subfamílias ativas | Recusado: *"Não é possível remover: família possui N subfamília(s) ativa(s)"* |
| Inativar uma família ou subfamília que tem itens ativos (contando os das subfamílias, no caso da família) | Recusado: *"Não é possível remover: família possui N item(ns) ativo(s)"* |
| Contagem "N itens" de uma subfamília | Conta os materiais cadastrados **nela**; a contagem da raiz inclui os das subfamílias |
| "Adicionar item" numa subfamília | Abre o cadastro de material já com família **e** subfamília escolhidas |

O que a tela **não** faz: mover uma subfamília para outra família, ou transformar família em subfamília (e
vice-versa) — só pela API. E mesmo pela API o sistema só aceita essas mudanças de nível em família **sem
material** (ativo ou inativo, cadastrado nela como família ou como subfamília) e, para virar subfamília, sem
subfamílias próprias (ativas ou inativas — a hierarquia nunca passa de dois níveis):

| Situação | Resultado |
|---|---|
| Família com material passando a ser subfamília | Recusado: *"Não é possível transformar em subfamília: a família tem N material(is) cadastrado(s) (contando os inativos)"* |
| Subfamília com material indo para outra família principal, ou virando família principal | Recusado: *"Não é possível mudar a família principal desta subfamília: ela tem N material(is) cadastrado(s) (contando os inativos)"* |
| Família com subfamília ativa passando a ser subfamília | Recusado: *"Família com subfamília(s) ativa(s) não pode virar subfamília"* |
| Família com subfamília inativa passando a ser subfamília | Recusado: *"Família com subfamília(s) inativa(s) não pode virar subfamília — elas ficariam num terceiro nível"* |
| Família pai informada que não é um número de família | Recusado: *"Família pai não encontrada"* |

Renomear ou editar a família sem mudar o pai continua livre, com ou sem material.

**Criar uma subfamília pela API** segue a mesma régua da família pai: ela tem de ser um número inteiro positivo de uma família
**principal e ativa**. Um pai que não é número inteiro positivo (zero, texto, número com casas decimais, negativo) é recusado com
*"Família pai não encontrada"*, nada é gravado — a família só nasce como principal quando o pai vem vazio ou não vem. Pai que é
subfamília, ou que está inativo, é recusado com *"Subfamília não pode ter filhos (máximo 2 níveis)"*. A falta do nome é
conferida primeiro (*"Nome é obrigatório"*).

**Reorganizar famílias enquanto outra pessoa mexe nelas nunca deixa a hierarquia num estado proibido.** Criar uma subfamília,
reativá-la, mudá-la de família principal ou transformar uma família em subfamília (e o inverso) é conferido e gravado no mesmo
passo — junto com o "Inativar" da família principal, o cadastro de material e as outras reorganizações. Quem chega por último
recebe a recusa que receberia se tivesse chegado depois, com a mesma mensagem das tabelas acima: por exemplo, criar uma
subfamília no mesmo instante em que a família principal é inativada dá *"Subfamília não pode ter filhos (máximo 2 níveis)"*, e
transformar em subfamília uma família na qual alguém acabou de cadastrar material dá *"Não é possível transformar em subfamília:
a família tem 1 material(is) cadastrado(s) (contando os inativos)"*. Se o que impedia nasceu e sumiu durante o salvar, o sistema
tenta de novo uma vez sozinho; se mudou de novo, a recusa é *"A família principal mudou enquanto a subfamília era criada — nada
foi gravado. Tente de novo."* (na criação) ou *"A família mudou enquanto era salva — nada foi gravado. Recarregue a família e
salve de novo."* (na edição). **A edição da aba Famílias (nome, descrição, tipo de uso) também recebe essa última recusa quando
outra pessoa mudou a família principal dela no meio do salvar**, e quando a situação (ativa/inativa) que a edição informa mudou
no meio — o salvar não desfaz a mudança do outro.

*(Etapa 103 — G10b: as mudanças de nível passaram a ser recusadas com material; antes a API as aceitava e recriava material com a subfamília no lugar da família.)*

Inativar e reativar famílias **pela API** segue as mesmas regras da tela, com as mesmas mensagens — e algumas a mais. Na edição
pela API, a descrição e o tipo de uso que não vêm no pedido ficam como estão; informados, são gravados (descrição vazia apaga;
tipo de uso fora de *administrativo*, *industrial* ou *ambos* vira *ambos*):

| Situação | Resultado |
|---|---|
| Inativar família ou subfamília com itens ativos | Recusado: *"Não é possível remover: família possui N item(ns) ativo(s)"* |
| Inativar família que tem subfamília ativa | Recusado: *"Não é possível inativar: família possui subfamília(s) ativa(s)"* |
| Reativar uma subfamília cuja família principal está inativa | Recusado: *"Não é possível reativar: a família principal desta subfamília está inativa — reative a família principal antes"* |
| Reativar uma subfamília cuja família principal não existe mais | Recusado: *"Família pai não encontrada"* |
| Situação (ativo) diferente de ativo/inativo | Recusado: *"Ativo inválido: use 0 ou 1"* |
| "Inativar" no instante em que uma subfamília nasce e é inativada de novo | Recusado: *"A família mudou enquanto era inativada — nada foi gravado. Tente de novo."* — clicar de novo inativa |

A recusa por itens vem antes da recusa por subfamília. **Cadastrar material e inativar a família no mesmo instante** (dois usuários, dois cliques) nunca deixa a família inativa com o material ativo: o sistema confere e grava no mesmo passo, e quem chega por último recebe a recusa de sempre — o cadastro, *"Família inativa — não é possível vincular novos itens"* (ou *"Subfamília inválida para a família selecionada"*); o Inativar, *"Não é possível remover: família possui N item(ns) ativo(s)"*. O mesmo vale para a edição de material que troca de família ou de subfamília — e para a que **não** troca: se outra pessoa mudou a família ou a subfamília do material enquanto ele era salvo, o salvar não a desfaz. Se o cadastro mudar no meio do salvar por esse ou por outro motivo, a recusa é *"O cadastro do material ⟨código⟩ mudou enquanto era salvo — nada foi gravado. Recarregue o material e salve de novo."* Salvar a família sem mudar a situação (ativa/inativa) — como a aba Famílias faz ao editar nome, descrição e tipo de uso — não regrava a situação: um Inativar feito por outra pessoa no mesmo instante continua valendo. Se a família mudar duas vezes no meio de um Inativar pela edição, a recusa é *"A família mudou enquanto era salva — nada foi gravado. Recarregue a família e salve de novo."* Uma família que **já está** inativa pode ser renomeada ou
editada normalmente, mesmo que ainda tenha itens ativos ou subfamílias ativas dentro dela. Para reativar uma
subfamília de família inativa, reative primeiro a família principal.

**Formulário aberto enquanto outra pessoa muda a família do material.** Ao editar, o formulário de material envia também a família e
a subfamília como estavam quando ele foi aberto. Se uma delas está gravada diferente disso **e** o salvar a mudaria, nada é gravado e
a resposta é *"A família do material ⟨código⟩ foi mudada por outra pessoa depois que você abriu o cadastro — salvar desfaria essa
mudança, e nada foi gravado. Recarregue o material e salve de novo."* — ou *"A subfamília do material ⟨código⟩ …"*, com o mesmo
resto, quando só a subfamília mudou. Vale para todos os perfis e vem logo depois da recusa dos controles (2.7, *"O controle por
… foi ligado por outra pessoa …"*) e antes de qualquer outra. Se a pessoa escolheu a mesma família e subfamília que a outra
gravou, o salvar passa. Reabrir o material traz a família atual, e o salvar seguinte é avaliado sobre ela.

**Formulário aberto enquanto outra pessoa muda os outros campos.** O mesmo vale para os demais campos que o formulário mostra —
código, nome, descrições, categoria, tipo, *Material crítico*, proprietário, dados técnicos, unidade de medida, estoque mínimo e
máximo, ponto de reposição, lote econômico, localização, os controles de validade, corrida, certificado, inspeção e foto, classe ABC,
custo unitário, *Como é comprado* e fornecedor. Ao editar, o formulário envia também esses campos como estavam quando ele foi
aberto; se algum está gravado diferente disso **e** o salvar o mudaria, nada é gravado e a resposta nomeia o campo com o rótulo da
tela: *"O campo "Unidade de Medida" do material ⟨código⟩ foi mudado por outra pessoa depois que você abriu o cadastro — salvar
desfaria essa mudança, e nada foi gravado. Recarregue o material e salve de novo."* — ou, com mais de um, *"Os campos "Unidade de
Medida" e "Estoque Mínimo" do material ⟨código⟩ foram mudados por outra pessoa depois que você abriu o cadastro — salvar desfaria
essas mudanças, e nada foi gravado. Recarregue o material e salve de novo."*. A unidade de compra e a quantidade por compra aparecem
juntas como *"Como é comprado"*. O **custo unitário** também é atualizado pelo recebimento da nota (o custo da última compra): se uma
nota com custo for processada com o formulário aberto, o salvar recusa nomeando *"Custo Unitário"*, e o custo da nota fica. Para o
estoque mínimo e o máximo, vazio e zero contam como o mesmo valor. Essa recusa vem depois da dos controles e da família e antes de
qualquer outra; vale para todos os perfis. Se a pessoa digitou o mesmo valor que o outro gravou, o salvar passa. E se a outra mudança
acontece **durante** o próprio salvar (duas pessoas clicando no mesmo segundo), a resposta é *"O cadastro do material ⟨código⟩ mudou
enquanto era salvo — nada foi gravado. Recarregue o material e salve de novo."*

*(Etapa 105 — G10c: antes o `PUT` da API inativava família com itens ativos e reativava subfamília de família inativa; a tela já recusava a inativação.)*

Além da família existe o campo **Categoria**, uma classificação de apoio escolhida num **catálogo mantido pela própria empresa** — Aço carbono, Aço inox, Chapas, Tubos, Perfis estruturais, Componentes usinados, Rolamentos, Elementos de fixação, Solda e consumíveis e assim por diante. O catálogo é editado em **Almoxarifado → Configurações → aba "Categorias"** (logo abaixo), e é a **mesma lista** que alimenta o cadastro de material, o filtro da listagem de materiais e o filtro de escopo da conferência de estoque.

**A categoria é obrigatória no cadastro.** O campo começa vazio, mostrando `Selecione…`, e salvar sem escolher é recusado com *"Selecione a categoria do material"*.

**Material classificado com uma categoria que não está mais no catálogo continua válido, e a tela mostra isso.** Ao abrir esse material para edição, o campo exibe o valor gravado seguido de **`(fora de catálogo)`** — por exemplo `CONSUMÍVEL (fora de catálogo)`. Salvar sem tocar no campo **mantém** o valor: o sistema não reclassifica material por conta própria, e não impede a edição do resto do cadastro por causa de uma categoria antiga.

Existe também o campo **Tipo de Material**, escolhido de uma lista — a mesma cadastrada em **Compras → Tipos de Material** — que descreve a natureza do item (chapa, tubo, perfil, barra, motor, rolamento, válvula, ferramenta, EPI, consumível etc.). O Tipo de Material não é decorativo: é ele que a restrição de endereço consulta (ver 3.4). Categoria e Tipo de Material são coisas diferentes e não se substituem. Um material com um tipo antigo que não está na lista mostra *"⟨tipo⟩ (fora da lista)"*; salvar sem mexer mantém o que estava. O cadastro dos tipos (nome, ícone, cor, se exige assinatura ou termo, se é EPI ou controlado) fica em **Compras → Tipos de Material**, de quem cadastra material; em **Almoxarifado → Configurações → aba "Tipos de Material"** a lista aparece só para consulta, com a frase *"O cadastro de tipos de material é feito em Compras → Tipos de Material."*

#### O catálogo de categorias

Em **Compras → Categorias**, quem cadastra material (o administrador do módulo Compras e os administradores do sistema) pode criar, renomear, desativar e reativar categorias. Os outros usuários do Compras veem só *"Seu acesso não permite cadastrar categorias e tipos de material. Peça a um administrador do sistema para marcar você como administrador do módulo Compras."* Em **Almoxarifado → Configurações → aba "Categorias"** a lista aparece **só para consulta**, para todos, com a frase *"O cadastro de categorias é feito em Compras → Categorias."*; gravar pelo Almoxarifado responde a mesma frase para qualquer pessoa. Ler a lista é liberado a qualquer usuário do módulo — o formulário de material precisa dela para exibir a categoria do item.

| Ação | Regra |
|---|---|
| **Criar** | O nome é obrigatório (*"Nome é obrigatório"*) e é gravado sem os espaços das pontas |
| **Nome repetido** | Recusado, na criação e no renomear: *"Já existe uma categoria com este nome"*. `" Chapas "` e `Chapas` são o mesmo nome |
| **Renomear** | **Não reclassifica os materiais.** Os que já usam a categoria continuam gravados com o nome antigo; para movê-los, edita-se cada material. A tela avisa antes de salvar e repete na confirmação: *"Categoria renomeada! Os materiais já classificados mantêm o nome antigo."* |
| **Desativar** | **Não apaga.** A categoria sai das listas de novos materiais e **continua valendo** nos materiais que já a usam — que seguem sendo encontrados na busca por ela. A tela confirma antes: *"Desativar a categoria "…"? Ela sai das listas de novos materiais, mas os que já a usam continuam com ela."* |
| **Reativar** | A categoria inativa continua na tabela, marcada como **Inativa**, com o botão **Reativar**; ao ser reativada, volta a aparecer nas listas |

Criar, renomear e desativar categoria ficam registrados no histórico do módulo, sob a entidade **Categoria**, com o autor e o de/para do nome (ver a seção de histórico).

### 2.2 O código do material

O código é **único em todo o sistema** e é ele que aparece grande na etiqueta impressa.

**Como é gerado.** O sistema propõe o próximo código a partir da família escolhida: pega o código da família como prefixo, procura o **maior número já usado** naquela família e soma 1, formatando com três dígitos. Uma família de código `CHP` cujo maior material seja `CHP-014` recebe a sugestão `CHP-015`. Quando não há família informada, o prefixo padrão é `ALM` (`ALM-001`, `ALM-002`, …). Repare que o critério é o **maior número**, não o material cadastrado mais recentemente: cadastrar `CHP-010` e depois `CHP-002` continua propondo `CHP-011`.

**Como é informado.** O campo aceita digitação livre — você pode ignorar a sugestão e usar a codificação da sua engenharia. O que o sistema garante é a unicidade: se o código digitado já existe, o cadastro é recusado com *"Código já existe"*. Isso é proposital: quem digitou um código quer saber que ele está ocupado, não receber outro em silêncio.

### 2.3 Unidades: como o estoque conta e como o item é comprado

São dois campos de unidade, com papéis distintos:

- **Unidade de Medida** — a unidade em que o saldo é contado e mostrada em toda tela de estoque. É a unidade de referência.
- **Como é comprado** — a unidade em que o fornecedor vende (caixa, rolo, tambor). A opção padrão é *"— na própria unidade de medida (UN) —"* (a tela nomeia a unidade escolhida acima), e é o caso normal da maioria dos itens.

Quando você escolhe uma unidade de compra diferente, a tela mostra, logo abaixo, a frase que a pessoa diria, com o número dentro dela: **1 CX contém [ 12 ] UN**. Um rolo de 50 metros de cabo fica unidade M, comprado em ROLO: **1 ROLO contém [ 50 ] M**. Abaixo da frase, a tela avisa: *"O estoque conta sempre em UN. Este número é só informação para quem compra."*

A regra é condicional e vale em ambos os sentidos, criação e edição:

> Se **Como é comprado** estiver preenchido, o **número da frase** é obrigatório e precisa ser **maior que zero**. Escolher a unidade e deixar o número em branco ou em zero faz o cadastro ser recusado na própria tela, com a mensagem *"Informe quantas UN há em 1 CX"* (com as unidades que você escolheu).

**O número é só informação.** Ele registra a equivalência para quem faz o pedido de compra e para quem lê a ficha. Nenhuma entrada ou saída é convertida: ao receber 2 caixas de um material cuja frase diz "1 CX contém 12 UN", você lança **24 UN**, não "2 CX". Foi decisão do cliente (resposta à dúvida D-35b em `compras-novidades-por-etapa.md`): o sistema **não converte**, e a tela deixou de usar a expressão "fator de conversão", que o time não entendeu.

> **Como era até a Etapa 37.** O mesmo número aparecia num campo chamado *Fator de conversão*, com a ajuda "Quantas UN há em 1 CX" e o exemplo "1 CX = 12 UN" — a Etapa 38 trocou o campo pela frase e tirou a palavra "fator" da tela. Nada mudou no que é gravado: é a mesma coluna, com o mesmo valor; material cadastrado antes aparece com a frase montada a partir do que já estava salvo.

> **Unidade de Consumo saiu da tela (Etapa 35).** Até a Etapa 35 havia um terceiro campo, *Unidade de Consumo*, com o seu próprio fator. O sistema nunca usou os dois para nada além de gravar e mostrar, e a dupla de fatores dava a impressão de que havia conversão em curso. As colunas continuam no banco: material que já tinha unidade de consumo gravada não perde o valor ao ser editado (a tela simplesmente não manda mais o campo, e o servidor preserva o que estava).

### 2.3b Fornecedores do material

O mesmo material pode ser comprado de vários fornecedores, e cada um usa o seu próprio código para ele. O cadastro guarda um
material só — com o código da GMP, que é sempre o identificador principal — e, dentro dele, a lista dos fornecedores.

A lista fica em **Compras → Materiais → editar o material**, na seção **Fornecedores deste material** (só aparece depois que o
material foi salvo; antes, a seção diz *"Salve o material para vincular os fornecedores (cada um com o seu código)."*). Cada linha tem:

| Campo | O que é |
|---|---|
| Fornecedor | escolhido do cadastro de fornecedores; os inativos e os que já estão na lista não aparecem para escolha |
| Código no fornecedor | a referência que aquele fornecedor usa para o item |
| Descrição do fornecedor | o nome que o fornecedor dá ao item, quando é diferente do nosso; em branco, vale o nome do material |
| Unidade e Preço | como o fornecedor vende e quanto cobra |

Cada gesto (vincular, editar, remover) grava na hora, sem depender do botão de salvar o material. Remover um fornecedor da lista
também o tira da lista de itens daquele fornecedor, porque é a mesma informação. Recusas:

- o mesmo fornecedor duas vezes: *"Este fornecedor já está vinculado a este material."*;
- sem fornecedor: *"Escolha o fornecedor."*; fornecedor inativo: *"Fornecedor inativo."*; preço negativo ou inválido: *"Preço inválido."*

Quem mexe na lista é quem cadastra material: o administrador do módulo Compras e os administradores do sistema. Pela lista de itens
do fornecedor, uma linha que é de um material também só muda ou sai por eles: *"Este item está vinculado a um material da GMP; só
quem cadastra material o altera ou exclui (Compras → Materiais)."*

Os antigos campos *Fornecedor Principal* e *Código no Fornecedor* não aparecem mais. Quando o fornecedor que estava digitado neles
bateu com um fornecedor cadastrado, ele já está na lista; quando não bateu, a seção mostra *"Fornecedor informado antes (texto
livre): …"*, para a pessoa vincular o fornecedor certo.

Na cotação e no pedido de compra, cada item mostra, abaixo do código da GMP, o código que o fornecedor escolhido usa para aquele
material (*Forn.: …* na tela; *"Cód. fornecedor: …"* no pedido impresso). Sem vínculo com aquele fornecedor, ou sem código, só o
código da GMP aparece. O código fica gravado no item quando a cotação ou o pedido é salvo: mudar o código no material depois não
altera um pedido já emitido, até ele ser editado e salvo de novo. O pedido gerado de uma cotação leva o mesmo código.

Abaixo da lista, o quadro **Histórico de preços** mostra o que cada fornecedor já cotou e vendeu daquele material: data, fornecedor,
cotação ou pedido (com o número), quantidade e preço unitário, do mais recente para o mais antigo (no máximo os 100 últimos), com
filtro por fornecedor. Não entram cotações excluídas nem pedidos cancelados ou rejeitados; a cotação rejeitada aparece marcada
*"(rejeitada)"*. Sem nenhum preço: *"Nenhum preço cotado ou comprado para este material ainda."*

### 2.4 Campos técnicos

O bloco **Dados Técnicos** é o que transforma o cadastro em ficha de material, e é ele que sustenta rastreabilidade e requalificação de fornecedor:

| Campo | Uso típico |
|---|---|
| Fabricante / Código no Fabricante | quem produziu e sob qual referência dele |
| Marca / Modelo | identificação comercial |
| Norma Técnica | a norma que o item atende (ex.: a especificação do aço) |
| Material Construtivo | de que o item é feito |
| Peso Unitário (kg) | peso de uma unidade — também é o que permite calcular rendimento quando um material sai para corte e volta transformado (ver 21.4) |
| Dimensões | medidas do item, em texto livre |
| NCM | classificação fiscal |
| Nº do CA / Validade do CA | só EPI — o Certificado de Aprovação e a data até quando vale; sem CA, ou com a validade anterior a hoje, o EPI não é entregue pela tela de Entrega de EPI (21-bis). Os dois campos só aparecem quando o material é EPI pelas mesmas marcas da Entrega de EPI (21-bis.2): o Tipo de Material escolhido marcado como EPI no cadastro de tipos, o tipo *EPI*, a categoria *EPIs* ou o material já ligado a um tipo de EPI; trocar o tipo ou a categoria na tela os mostra ou esconde na hora. Junto deles aparece a frase *"CA é o Certificado de Aprovação do EPI (equipamento de proteção individual): o número e a data de validade que constam no certificado. Só vale para material do tipo EPI."* Escondidos, o CA que já estava gravado não se perde: o salvar o mantém como estava |
| Observações Gerais | texto longo, para o que não cabe nos campos acima |

**Descrição, Aplicação e Especificações Técnicas** não fazem parte do formulário. Um material que tenha texto gravado num desses três mostra-o
só para leitura, no lugar onde ficava, com o rótulo *"Descrição (campo retirado — só leitura)"*, *"Aplicação (campo retirado — só leitura)"* ou
*"Especificações Técnicas (campo retirado — só leitura)"*; sem texto, nada aparece. Salvar o material não apaga esse texto. A busca da lista de
materiais continua achando o material pela Descrição gravada, e o catálogo de materiais da requisição continua mostrando-a embaixo do nome.

### 2.5 Classificação ABC

O campo **Classe ABC** aceita exatamente três valores: **A**, **B** ou **C** — mais a opção "— não classificado —", que é o estado inicial. Qualquer outro valor é recusado.

A classificação é **manual**: o sistema não calcula a curva ABC sozinho nem reclassifica ninguém automaticamente. É uma marcação de gestão, definida por quem faz a análise de consumo e valor, e serve para filtrar e priorizar (o item A é o que justifica contagem mais frequente e acompanhamento de ponto de reposição).

Desde a Etapa 35 a legenda fica ao lado do campo, na própria tela (constante `LEGENDA_ABC` em `MaterialAlmoxarifadoForm.js`):

- **A** — itens de maior valor ou consumo: poucos itens que concentram a maior parte do valor em estoque; contagem e reposição mais frequentes.
- **B** — intermediários: valor e giro médios; controle normal.
- **C** — muitos itens de baixo valor: controle simplificado, contagem menos frequente.
- *Classificação manual, definida por quem analisa consumo e valor.*

> **Esta legenda não tem fonte no projeto.** Nenhum requisito ou spec define o que A, B e C significam para a GMP; o texto acima é a definição usual (curva de Pareto) e está registrado como dúvida **D-35** em `compras-novidades-por-etapa.md`. Se a GMP usa outro critério, trocar é editar a constante — a tela e este manual passam a dizer o mesmo.

### 2.6 Estoque mínimo, máximo e ponto de reposição

| Campo | O que faz de fato |
|---|---|
| **Estoque Mínimo** | é o parâmetro que **dispara** a condição de crítico, o alerta e a sugestão de compra |
| **Estoque Máximo** | entra na **conta da quantidade sugerida de compra** (21b) e marca **Excesso** no Estoque Parado; não bloqueia entrada acima dele |
| **Ponto de Reposição** | quando preenchido (> 0), é a régua que dispara a sugestão de compra (21b) |
| **Lote Econômico** | piso da quantidade sugerida de compra — a sugestão nunca vem menor que ele (21b) |

**A regra do estoque mínimo, exatamente como o sistema decide:**

- Um material entra na condição "crítico" quando **Estoque Mínimo é maior que zero** *e* **Saldo Atual é menor ou igual ao Estoque Mínimo**. Material com mínimo zerado nunca é crítico — zero significa "não controlado por mínimo", não "mínimo é zero".
- É essa mesma condição que alimenta o KPI **Estoque Crítico** do Dashboard, a lista dos dez itens mais críticos (ordenados pela razão saldo ÷ mínimo, do menor para o maior) e o filtro de estoque baixo na lista de Materiais.
- O **alerta por e-mail** não é enviado a cada movimentação: ele dispara na **travessia da fronteira**, quando o material estava acima do mínimo e passa a estar no mínimo ou abaixo. Enquanto continuar abaixo, não repete. Quando a reposição levar o saldo de volta para acima do mínimo, o estado é reiniciado e um novo alerta poderá ser enviado na próxima queda. O destinatário é configurado em **Configurações → Configurações Gerais**, campo "E-mail para Alertas de Estoque". O envio do e-mail não segura o resto do sistema: quando a queda acontece numa entrada de nota, ou numa decisão de inspeção ou de não conformidade, o e-mail sai **depois** que a operação termina de distribuir o material — as outras operações do mesmo material não esperam o servidor de e-mail. Um alerta por material de cada vez: se dois movimentos do mesmo material cruzarem o mínimo enquanto o primeiro e-mail ainda está sendo enviado, sai um só. A conexão com o servidor de e-mail tem prazo — 15 segundos para conectar, 15 para a resposta inicial do servidor e 20 sem resposta durante o envio; estourado o prazo, o envio falha, o alerta não é dado como enviado e o próximo movimento do material que ainda estiver no mínimo ou abaixo tenta de novo.
- A **sugestão de compra** mora na tela **Reposição e Compras** (21b), com régua própria — o
  mínimo é o **chão** dela: material abaixo do mínimo sempre aparece sugerido. Existe também
  uma verificação automática mais antiga (restrita ao Administrador, em rota de configuração)
  que cria solicitações com o motivo "estoque mínimo" pela conta simples máximo − saldo; a
  tela de Reposição é o caminho recomendado, porque considera também o que já foi pedido e o
  consumo real.
- Material de cliente **não** entra em nenhuma dessas contas: o KPI de crítico, o alerta e a sugestão de compra olham apenas o estoque próprio.

Mínimo, máximo, ponto de pedido e prazo de reposição também podem ser revisados em massa, sem abrir material por material, em **Configurações → aba "Estoques Mínimos"** — uma tabela com Saldo Atual, Estoque mín., Estoque máx., Ponto Pedido, Prazo Repos. (dias) e um indicador de status por linha.

Um efeito colateral útil de conhecer: **salvar a ficha de um material reavalia na hora a condição de mínimo dele**. Baixar o Estoque Mínimo de um item que já estava abaixo, ou salvar o cadastro de um item crítico, pode disparar o alerta imediatamente — não é preciso esperar nenhuma rotina. O mesmo vale ao salvar a tabela de Estoques Mínimos.

### 2.7 Os "controles" do material — o que cada um passa a exigir

O bloco **Controles** tem sete opções. Ligar uma delas muda o comportamento do sistema para *aquele* material. É importante entender o alcance real de cada uma antes de ligá-la em massa.

| Opção | O que passa a exigir na prática |
|---|---|
| **Controle por lote** | Toda entrada, saída e transferência feita pelas telas que têm campo de lote passa a **exigir o lote informado**. Sem ele, a operação é recusada com *"O material CHP-001 exige lote nesta movimentacao (controle por lote ligado)"*. Nas telas: Movimentações, o modal rápido de entrada/saída da tela de Materiais, Recebimentos, Transferências e Devoluções para estoque ou quarentena. O modal rápido não tem campo de lote, então nele o material com controle por lote é sempre recusado — use a tela Movimentações; uma integração que chama a mesma porta informando o lote é aceita (ver 4.3). |
| **Controle por número de série** | Cada unidade passa a ter identidade própria. Na **entrada**, é preciso informar **um número de série por unidade** — 5 unidades exigem 5 números. Na **saída**, é preciso **escolher quais séries** saem. O próprio formulário avisa: *"Exigirá um número de série por unidade na entrada e na saída"*. Duas recusas típicas: *"material com controle de serie exige quantidade inteira"* (não existe meia unidade serializada) e *"material com controle de serie: informe 5 serie(s) para 5 unidade(s) — recebidas 3"*. |
| **Requer certificado** | No recebimento, o lote **nasce bloqueado**, com o motivo *"Certificado do fornecedor nao anexado"*. Atenção ao que isso significa: **o material entra normalmente no estoque físico** — o que fica travado é a **saída**, até que alguém anexe o certificado na tela Lotes e Séries (ver 4.6). Como a trava vive no lote, ela depende de haver lote: ligue esta opção **junto com Controle por lote**, senão um recebimento sem lote informado entra sem bloqueio nenhum. |
| **Requer inspeção** | Registro de cadastro. Quem determina a retenção para inspeção no recebimento é a marcação **Material crítico** (bloco Classificação), não esta opção. |
| **Controle de validade** | Registro de cadastro. A validade existe e funciona **no lote**, com todas as suas regras (ver 4.3) — mas ligar esta opção no material não torna o preenchimento da validade obrigatório. |
| **Controle de corrida** | Registro de cadastro. A corrida (número de colada do aço) existe e é gravada **no lote**; esta opção não a torna obrigatória. |
| **Requer foto** | Registro de cadastro; não bloqueia operação. |

Há ainda uma marcação fora deste bloco que tem efeito operacional: **Material crítico**, no bloco Classificação. É ela — e não a opção "Requer inspeção" — que faz a quantidade recebida entrar **retida em inspeção** no recebimento, em vez de entrar direto como disponível (ver 14.6). O material fica fisicamente no galpão, contado no saldo total, mas fora do disponível até que a inspeção decida.

Onde a exigência de **lote** **não** se aplica, e isso é deliberado: entrega de requisição, estorno de requisição excluída, inspeção, ajuste puro de inventário e as movimentações de remessa a terceiros. Exigi-lo ali tornaria o material impossível de entregar. Na entrega de requisição o lote é **opcional**: escolhendo em **"Sai de"** (7.5) o endereço e o lote de onde o item sai, a baixa é daquele lote; sem escolher, a parte que sai pela regra automática baixa do **lote que vence primeiro** entre os que podem sair (7.5), e só o que esses lotes não cobrem fica na linha "sem lote" — a entrega nunca é recusada por falta de lote. Nos outros caminhos isentos, a quantidade movimentada fica na linha "sem lote" — o saldo total do material continua correto. A **série**, ao contrário, é pedida também na entrega de requisição: cada unidade que sai tem de ser escolhida.

#### Ligar o controle por lote ou por série num material que já tem saldo

O saldo que já está no material não tem lote nem número de série. Ligar o controle nesse estado faz a saída desse saldo ser recusada até alguém **regularizá-lo** — e regularizar é do **Administrador** do almoxarifado (permissão de ajustar estoque). Por isso o sistema decide assim, ao salvar o cadastro:

- **O saldo está identificado** — para o lote, todo o físico está em lotes (a soma do saldo dos lotes do material é igual ao físico — a mesma conta do "Sem lote atribuído" da tela de Lotes, que só aparece lá depois que o controle é ligado); para a série, o físico é igual ao número de séries em estoque (em estoque ou bloqueadas); ou o material não tem saldo nenhum. Qualquer perfil que edita material liga o controle.
- **O saldo não está identificado** — só quem tem a permissão de ajustar estoque (o Administrador) liga. O Almoxarife e a Engenharia recebem, ao salvar, por exemplo: *"Ligar o controle por lote no material CHP-001 exige a permissão "ajustar_estoque" (seu perfil: ALMOXARIFE): há 5 sem lote atribuído. Depois de ligar, a saída desse saldo é recusada até ele ser regularizado, e regularizar é do Administrador do almoxarifado. Peça a ele para ligar o controle e regularizar o saldo."* Na série, o trecho do meio é *"o físico é 3 e há 0 série(s) em estoque"*; ligando os dois, aparecem os dois, separados por ponto e vírgula. Nada do cadastro é gravado.

Os números da mensagem são os da hora em que o cadastro é salvo. O salvar que liga ou desliga um controle **espera** a movimentação daquele material que estiver sendo gravada no mesmo instante (uma entrada, uma saída, uma entrega): se for uma entrada sem lote, ela termina primeiro e a recusa sai com o número dela; a entrada que começar depois do salvar já exige o lote. O salvar que não mexe em controle não espera nada. E salvar um material cujo controle **outra pessoa mudou no mesmo instante** — desligou ou ligou enquanto este salvar era gravado — não desfaz a mudança dela, para nenhum perfil: a resposta é *"O cadastro do material ⟨código⟩ mudou enquanto era salvo — nada foi gravado. Recarregue o material e salve de novo."*. O mesmo vale para o formulário que ficou **aberto** enquanto outra pessoa mudava um controle: ao editar, o formulário envia também os controles de lote e série como estavam quando ele foi aberto, e se um deles está gravado diferente disso **e** o salvar o mudaria, nada é gravado e a resposta é *"O controle por número de série do material ⟨código⟩ foi ligado por outra pessoa depois que você abriu o cadastro — salvar desfaria essa mudança, e nada foi gravado. Recarregue o material e salve de novo."* — com *"por lote"* para o lote, *"foi desligado"* quando a outra pessoa desligou, e *"O controle por lote e por número de série … foi mudado …"* quando foram os dois. Essa recusa vem antes de qualquer outra do cadastro e vale para todos os perfis. Se a pessoa marcou o controle igual ao que está gravado, o salvar passa (nada seria desfeito). Recarregar a página traz o cadastro atual e o salvar seguinte é avaliado sobre ele. A mesma conferência vale para a família e a subfamília e para os demais campos do cadastro (2.1).

O que **não** muda: editar qualquer outro campo de um material que já tem o controle ligado; **desligar** o controle por lote (a saída volta a andar sem lote); e ligar **Requer inspeção**, que não prende saldo nenhum. Desligar o controle por **série** tem regra própria (abaixo).

Como o Administrador regulariza, depois de ligar:

- **Série** — em **Lotes e Séries → Séries**, o aviso de divergência mostra as séries presentes e o físico; o formulário **Regularizar séries** cadastra os números das unidades que já estão no estoque (ver 4.7).
- **Lote** — dar **Entrada** em Movimentações da mesma quantidade, informando o lote, e em seguida um **Ajuste** do total de volta ao físico real. A Entrada põe a quantidade no lote; o Ajuste tira a mesma quantidade da linha "sem lote". O "Sem lote atribuído" da tela de Lotes volta a 0. (O Ajuste sozinho não basta: ele corrige o total, não diz de que lote é o saldo.)

Quem não é Administrador e quer ligar o lote sem depender dele: lance as entradas **com o lote** antes de ligar o controle — a Entrada aceita lote mesmo em material sem controle —, e o saldo já nasce identificado.

#### Desligar o controle por série num material que tem séries em estoque

Com o controle por série desligado, a saída deixa de pedir os números de série: ela baixa o físico e **não baixa** séries. As séries que estavam em estoque continuam marcadas *Em estoque* depois que o material sai — e nenhuma tela mostra isso, porque o aviso de divergência da tela de Séries só aparece para material com o controle ligado, e a regularização de séries também só funciona com ele ligado. Por isso o sistema decide assim, ao salvar o cadastro:

- **Nenhuma série em estoque** (em estoque ou bloqueadas) — qualquer perfil que edita material desliga, mesmo com saldo (o saldo sem série não deixa nada para trás).
- **Há séries em estoque** — só quem tem a permissão de ajustar estoque (o Administrador) desliga; as séries ficam como estão. O Almoxarife e a Engenharia recebem, ao salvar, uma recusa que depende de quantas séries há para o físico:
  - **séries iguais ao físico, ou menos** — *"Desligar o controle por número de série no material CHP-001 exige a permissão "ajustar_estoque" (seu perfil: ALMOXARIFE): há 2 série(s) em estoque. Depois de desligar, a saída não baixa essas séries, e elas continuam "Em estoque" depois que o material sai. Peça ao Administrador do almoxarifado para desligar o controle."*
  - **mais séries que físico, e o físico é 0 (ou menos)** — todas já saíram e ficaram marcadas: *"… há 2 série(s) em estoque e o físico é 0. Peça ao Administrador do almoxarifado para baixá-las em Lotes e Séries → Séries → Regularizar séries; sem série em estoque, o controle pode ser desligado."* Depois de o Administrador baixá-las, o próprio Almoxarife desliga.
  - **mais séries que físico, com físico** — *"… há 3 série(s) em estoque e o físico é 1. Peça ao Administrador do almoxarifado para baixar as 2 que não estão mais no estoque (Lotes e Séries → Séries → Regularizar séries) e para desligar o controle."* A conta das que podem ser baixadas é a da regularização: as séries em estoque menos o físico, em unidades inteiras.

  Nada do cadastro é gravado. Se séries forem cadastradas no mesmo instante em que o cadastro é salvo (uma entrada, a regularização), o salvar espera e a recusa sai com a contagem nova.

Quem não é Administrador e quer desligar a série sem depender dele: dê saída das unidades **com** os números de série (a saída com série baixa cada uma); sem série em estoque, o controle desliga.

### 2.8 Proprietário — material que é do cliente

O bloco **Propriedade** tem um campo, **Proprietário**, que por padrão vem em **"GMP (estoque próprio)"**. Escolher um cliente ali transforma o item em material de cliente, e o sistema passa a tratá-lo de forma diferente, conforme o próprio formulário avisa:

> *"Material de cliente só sai com OS ou projeto desse mesmo cliente, exige número de documento no recebimento e não entra na reposição, na sugestão de compra nem no valor do estoque próprio."*

Não existe cadastro separado de "material de cliente": ele é material normal, com dono — e por isso tem lote, série, endereço, extrato e etiqueta como qualquer outro. As regras completas de propriedade estão na seção 16.

**O proprietário tem de ser um cliente cadastrado em Clientes** — inclusive um cliente marcado como inativo, que o campo também
oferece. Pela API, gravar como dono um número que não está em Clientes é recusado, no cadastro e na edição, sem gravar nada:
*"O cliente dono informado (#⟨n⟩) não existe em Clientes — escolha um cliente cadastrado ou deixe o material como estoque
próprio."* No cadastro com Saldo Inicial, a recusa do saldo inicial vem antes; na edição, a da permissão de trocar o dono (16.2)
vem antes. Um material cujo cliente não está mais em Clientes (aparece nas mensagens como *"cliente #⟨n⟩"*) continua editável
enquanto o proprietário não é trocado.

**Trocar o proprietário de um material que já se movimentou é só do Administrador** (16.2). Para quem edita material, o campo continua aberto: salvar sem mexer nele não muda nada, e num material recém-cadastrado, sem saldo e sem nenhuma movimentação, o proprietário escolhido errado se corrige livremente.

### 2.9 Histórico do cadastro

Toda criação e toda edição de material ficam registradas com **quem fez, quando, e o de/para de cada campo alterado** — apenas os campos que realmente mudaram, não a ficha inteira. **Trocar a foto também conta como edição**, e o registro guarda o nome do arquivo anterior e o do novo. Excluir um material é uma **inativação**: ele sai das listas, mas o histórico de movimentações continua íntegro (as regras de inativar e reativar estão em 2.11). **Desativar um material que já estava inativo não gera registro nenhum** — o sistema aceita a operação, mas o histórico só recebe linha quando houve efeito (seção 5.7).

Esse histórico é lido em **Almoxarifado → Auditoria**, filtrando a entidade **Material** (seção 5.8). Ele não aparece dentro da ficha do material — a consulta é sempre pela tela de Auditoria, e é restrita a quem administra o módulo.

### 2.10 Anexos do material

Além da foto, cada material guarda **documentos**. Na lista de **Almoxarifado → Materiais**, a coluna de ações de cada linha tem um ícone de **clipe** (*"Anexos e documentos deste material"*) que abre a janela **Anexos do material**, identificada pelo código e pelo nome. É onde ficam a **ficha técnica**, o **desenho** e o **catálogo do fabricante** — documentos que valem para o item, não para um lançamento dele.

O clipe aparece para todo mundo que enxerga a tela, inclusive para quem só consulta: **ver e baixar** é liberado a qualquer perfil do módulo, e é **enviar** e **remover** que dependem do perfil. Material desativado continua aceitando anexo — ficha técnica de item aposentado é exatamente o tipo de documento que se precisa consultar depois. As regras completas de formato, tamanho, permissão e registro de download estão em **15.2.4**.

### 2.11 Inativar e reativar um material

**Inativar** é o ícone de lixeira na linha do material, em **Almoxarifado → Materiais** (*"Inativa o material (não apaga o
histórico)"*), e é de quem edita material. Material inativo sai das listas, dos relatórios de estoque, da sugestão de
compra, dos alertas e da posição do cliente; não entra em requisição nova; e **não se movimenta por caminho nenhum** — o
sistema recusa com *"Material inativo não pode ser movimentado"*.

Por isso **só se inativa material zerado**. O sistema confere o saldo físico e as quatro retenções (reservado, bloqueado,
em inspeção, em terceiros), arredondados a 6 casas decimais; se qualquer um não for zero, recusa — para todos os perfis,
inclusive o Administrador — e nada muda:

> *"Não é possível inativar o material ⟨código⟩: o saldo físico é ⟨físico⟩⟨retidos⟩. Material inativo não pode ser
> movimentado, então esse saldo ficaria preso. ⟨caminho⟩"*

- **⟨retidos⟩** — vazio quando nada está retido; senão, entre parênteses, só os diferentes de zero, nesta ordem:
  *"(reservado 2, bloqueado 1, em inspeção 3, em terceiros 1)"*.
- **⟨caminho⟩** — sem retenção: *"Antes de inativar, …"*; com retenção e saldo físico: *"Libere primeiro o que está retido
  e, depois, …"*; com retenção e físico zero: *"Libere o que está retido antes de inativar."* O "…" é: saldo negativo →
  *"zere o saldo com uma Entrada ou um Ajuste."*; material de cliente → *"devolva o saldo ao cliente ("Devolver ao cliente",
  em Materiais de Clientes)."*; material nosso → *"zere o saldo com uma Saída ou um Ajuste."*
- Para quem não movimenta estoque (o perfil Engenharia), a mensagem termina com *"Seu perfil (ENGENHARIA) não movimenta
  estoque: peça isso ao almoxarifado."*

Movimentações no extrato, requisição pendente, pedido de compra aberto e conferência aberta **não** impedem inativar um
material zerado. Mas, depois de inativado, uma conferência de inventário aberta que o contou não conclui (*"Ajuste
bloqueado: ⟨código⟩: Material inativo não pode ser movimentado"*, e nenhum ajuste da conferência é aplicado), uma nota de
pedido que o traz não é processada, e uma requisição que o pede não é aprovada, não é enviada e não separa esse item
(7.8). Nesses casos, reative o material, termine o documento e inative de novo. Uma Entrada lançada no mesmo instante do "Inativar" nunca deixa o material
inativo com saldo: ou a Entrada entra primeiro e o "Inativar" é recusado, ou o "Inativar" passa e a Entrada é recusada.

**Reativar.** Na mesma lista, o filtro de status **Inativos** mostra só os materiais inativos, com o selo **Inativo**. Nas
ações da linha inativa ficam Extrato, mapa (quando há posição), etiqueta, plano de inspeção, anexos e edição; somem Requisitar, Entrada e Saída
rápidas e Inativar; e aparece **Reativar** (*"Reativa o material (volta às listas e a movimentar)"*), de quem edita
material. Ele pede confirmação (*"Reativar o material "⟨nome⟩"?"*) e responde *"Material reativado"*. Reativar confere a
família do material como no cadastro: família inativa → *"Família inativa — não é possível vincular novos itens"*;
subfamília inativa ou que não é filha da família → *"Subfamília inválida para a família selecionada"*; material antigo
gravado com a subfamília no campo Família → *"A família escolhida é uma subfamília — escolha a família principal e use a
subfamília no campo Subfamília"*. Reative primeiro a família (2.1).

**Estorno.** Estornar qualquer movimento de um material inativo é recusado com *"Material inativo não pode ser
movimentado"* (6.10); reative o material para estornar.

**Ficha aberta antes.** Se alguém inativar (ou reativar) o material enquanto outra pessoa está com a ficha dele aberta, o
salvar dessa ficha é recusado com *"O cadastro do material ⟨código⟩ mudou enquanto era salvo — nada foi gravado. Recarregue
o material e salve de novo."* — a ficha velha nunca desfaz a inativação.

O "Inativar" e o "Reativar" ficam no histórico do cadastro (2.9): o primeiro como **Desativação**, o segundo como
**Atualização** com o campo *ativo* de 0 para 1.

---

### 2.12 A lista de materiais e as buscas do módulo

**Compras → Materiais** e **Almoxarifado → Materiais** mostram a **mesma lista**: as colunas **Foto**, **Código**, **Material** (com o
selo do dono, quando é material de cliente, e os fornecedores embaixo — veja abaixo), **Família**, **Categoria**, **Quantidade** (a barra, o
saldo, a unidade e *"Mín: … · Máx: …"*), **Localização**, **Status** e **Ações**, e os mesmos filtros: busca, **Todas categorias**,
**Todas famílias** (cada família seguida das suas subfamílias; escolher uma subfamília mostra só os materiais dela) e **Todos status**
(*OK*, *Crítico*, *Zerado*, *Inativos*), com **Limpar filtros** quando algum está em uso. Sem filtro de status, a lista mostra os
materiais ativos. O status de cada linha é *Inativo* para material inativado, *Zerado* com saldo 0, *Crítico* com saldo até o mínimo,
*Baixo* até uma vez e meia o mínimo e *OK* no resto. O que muda entre as duas telas são os botões de cada linha: no **Compras**, **Editar**
e **Inativar** (ou **Reativar**, no material inativo); no **Almoxarifado**, os da operação — extrato, requisitar, ver no mapa, etiqueta,
plano de inspeção, entrada e saída rápida, anexos — e **Ver**, que abre a ficha só para leitura.

Na lista do **Almoxarifado → Materiais**, o material com controle por lote que tem saldo em lote *Bloqueado*, *Reprovado* ou vencido sem a
liberação de vencimento mostra, embaixo do *"Mín: … · Máx: …"*, em amarelo com o ícone de alerta, *"⟨n⟩ ⟨un⟩ em lote impedido"*; parando o
mouse sobre ele, *"Em lote bloqueado, reprovado ou vencido, fora o que já está bloqueado no material: não sai para uso até o lote ser liberado
na tela Lotes e Séries. O extrato mostra os dois números."*. O número é o mesmo do cartão **Em lote impedido** do extrato (6.9) — a conta que a
aprovação, a separação e a reserva manual descontam (9.3): o saldo dos lotes impedidos menos o que já está bloqueado no material, em poder de
terceiros ou em inspeção. Com 4 peças boas e 6 num lote bloqueado, a linha mostra *10 un* e *"6 un em lote impedido"*; com mais 2 peças
bloqueadas que não se sabe de qual lote são, *"4 un em lote impedido"* (o extrato mostra *Bloqueado 2* e *Em lote impedido 4*). A *Quantidade*
continua o saldo físico de sempre. Sem saldo em lote impedido, ou em material sem controle por lote, nada aparece. A lista do **Compras →
Materiais** não mostra esse número. O número é lido quando a lista é carregada (ao abrir a tela, filtrar ou buscar): um lote bloqueado ou
liberado depois só aparece ao recarregar.

**Os fornecedores embaixo do nome.** Abaixo do nome do material, a lista mostra os fornecedores cadastrados na seção **Fornecedores deste
material** (2.3b): *"Fornecedores: Aços Brasil, BETA METAIS SA"*, em ordem alfabética, cada um pelo nome fantasia (ou pela razão social, sem
fantasia). Com mais de três, aparecem os três primeiros e o resto em número: *"Fornecedores: A, B, C +2"*. O material sem nenhum fornecedor
vinculado que ainda tem o texto antigo do *Fornecedor Principal* (o que não virou vínculo — 2.3b) mostra *"Fornecedor (cadastro antigo):
⟨texto⟩"*; sem nenhum dos dois, nada aparece.

A busca da lista de **Materiais** (*"Buscar por nome, código, fornecedor ou código do fornecedor..."*) procura o texto no nome, no código,
na descrição e no texto antigo do fornecedor principal, e também em cada fornecedor vinculado ao material: a razão social, o nome fantasia, o
**código que o fornecedor usa** e a **descrição comercial** dele (2.3b). Buscar *"aços"* acha os materiais que têm a *Aços Brasil* como
fornecedor; *"AB-77"* acha o material cujo código no fornecedor é *AB-778*. Um item do catálogo do fornecedor que não está ligado a nenhum
material não faz nenhum material aparecer. Como as demais buscas de texto do módulo — a dos **Retalhos** (norma, dimensões e descrição), a das **Ferramentas**
(patrimônio e nome), a dos **Empréstimos** (o colaborador) e a do usuário do **Histórico de movimentações** (21d) —, ela ignora os espaços
das pontas e acha o texto em qualquer combinação de maiúsculas e minúsculas, **inclusive nas letras acentuadas** (*"válvula"* acha
*"VÁLVULA ESFERA"*); **o acento conta** (*"valvula"* não acha *"VÁLVULA"*), e um nome antigo com letras acentuadas maiúsculas e minúsculas
misturadas só é achado com a mesma grafia. Uma busca só de espaços não filtra. Na lista de Materiais, a busca espera a pessoa parar de
digitar e mostra só a resposta do último texto (a de um texto anterior que chegue depois, e o erro dela, não aparecem). Os seletores de
material da **Nova requisição** (*"Buscar material por nome ou código..."*) e do **Novo recebimento** (*"Buscar material..."*) procuram no
nome e no código da lista carregada, com a mesma regra, a partir de **2 letras** sem contar os espaços; abaixo disso não sugerem nada. Os
filtros de **Configurações → Estoques Mínimos** (*"Filtrar materiais..."*, nome e código), **Liberação por Valor** (*"Buscar usuário..."*),
**Perfis de Acesso** (*"Buscar por nome ou e-mail..."*) e o dos aprovadores das **Regras de Aprovação** (nome e e-mail) seguem a mesma regra.

## 3. Localizações e endereçamento

### 3.1 A regra de negócio que define tudo: almoxarifado é área física, não filial

Esta é a decisão que explica o comportamento do módulo inteiro, e é preciso enunciá-la antes das telas.

Os almoxarifados cadastrados no sistema representam **áreas de alocação dentro do mesmo site** — galpão, mezanino, área externa, área de corte. A empresa tem **uma única filial**. Consequência direta e intencional:

> **O saldo de cada material é um só, somado em todas as áreas.** Uma saída consome o saldo total do material, independentemente da área em que ele esteja endereçado. O endereço serve para você **achar o item na prateleira**, não para manter estoques separados.

Por isso não existe seletor de almoxarifado em movimentação nem em requisição, e não existe "saldo do ALM-01" contraposto ao "saldo do ALM-02". Não é uma lacuna: tratar duas áreas do mesmo galpão como dois estoques faria o sistema recusar uma saída porque a caixa estava dez metros adiante. Se um dia houver uma segunda filial de verdade, a regra muda — hoje, seria errado.

### 3.2 A hierarquia

O endereço é montado em quatro níveis, e é exibido no formato `ALM-GERAL / Corredor A / A-01 / GAV-03`:

| Nível | O que é | Onde se cadastra |
|---|---|---|
| **Almoxarifado** | a área física raiz (código + nome, ex.: `ALM-GERAL — Almoxarifado Geral`) | Configurações → aba "Setores e Áreas", bloco "Almoxarifados" |
| **Setor** | o agrupamento dentro do almoxarifado (área, corredor ou bancada), com um prefixo de código próprio | Configurações → aba "Setores e Áreas" |
| **Localização raiz** | a estrutura em si (prateleira, gaveta, box, rua) | Configurações → aba "Localizações" |
| **Localização filha** | a subdivisão da estrutura, identificada por um **subgrupo** | Configurações → aba "Localizações" |

Cada localização tem: **Código** (único), **Descrição**, **Setor**, **Subgrupo**, **Tipo**, **Almoxarifado**, além da posição e do tamanho que ela ocupa no Mapa de Áreas.

O **código é sugerido automaticamente** ao criar, e o operador não o digita: o assistente de criação mostra o código e
a descrição em pré-visualização antes de confirmar. A regra da sugestão:

- **Prefixo.** Numa localização filha, o prefixo do código da localização pai (`A-01` → `A`). Numa localização raiz, o
  prefixo configurado do setor (só de setor ativo); sem prefixo configurado, a letra depois de "Corredor"
  (`Corredor K` → `K`); sem isso, as três primeiras letras ou números do nome do setor, em maiúsculas; setor em branco
  → `LOC`.
- **Número.** O maior número já usado entre as irmãs — **inclusive as posições excluídas** — mais um, com dois dígitos
  (`A-01`, `A-02`, `GAV-03`; passa de 99 para 100 normalmente). Numa filha que ainda não tem irmãs, parte do número do
  código da pai.
- **Nunca repete.** Se o código resultante já existir em **qualquer** lugar do cadastro — outro setor com o mesmo
  prefixo, uma posição raiz com o mesmo código, uma posição excluída —, a sugestão sobe até o primeiro livre.
- Enquanto o código é calculado, o campo mostra *"Gerando código..."* e o botão **Confirmar cadastro** fica
  desabilitado.
- Se, entre a sugestão e a confirmação, o código passar a ser de uma posição excluída, a gravação é recusada com
  *"O código ⟨código⟩ pertence a uma localização desativada — gere outro código"* e o assistente já mostra um código
  novo; basta confirmar de novo.

**Mover** uma localização (para outro setor ou para dentro de outra estrutura) **troca o código dela** pelo próximo
código do lugar de destino, pela mesma regra — a própria localização movida não conta como já usada. Uma etiqueta
física feita fora do sistema com o código antigo deixa de valer. Se o código escolhido já pertencer a outra posição, a
recusa é *"Código já existe"* ou, quando a dona é uma posição excluída, *"Código já existe (localização desativada)"*.

### 3.3 Tipos de localização

Ao criar ou editar, escolhe-se um entre quinze tipos:

`Almoxarifado` · `Rua` · `Prateleira` · `Gaveta` · `Box` · `Área externa` · `Área de corte` · `Área de montagem` · `Área de elétrica` · `Área de pintura` · `Área de expedição` · `Área de materiais do cliente` · `Área de quarentena/inspeção` · `Área de sucata` · `Área de devoluções`

O tipo define o ícone, a cor e o tamanho com que a posição aparece no Mapa de Áreas, e o rótulo na tabela. Para **cinco** deles — as **áreas especiais** (3.3b) — ele também define **avisos e sugestões**; para os outros dez, é só descritivo. **Nenhum tipo retém nem recusa material:** endereçar um material numa posição do tipo "Área de quarentena/inspeção" **não** coloca esse material em quarentena. Quarentena é um estado de saldo, decidido pela inspeção, não pelo endereço.

**O tipo tem de ser um da lista.** Pela tela só se escolhe da lista; quem cria ou altera localização pela integração recebe *"Tipo de localização inválido: ⟨tipo⟩"* para qualquer outro texto (inclusive *"Area de sucata"*, sem acento). Uma localização antiga gravada com um tipo fora da lista continua podendo ser editada e movida, desde que o tipo não seja trocado; para ela ganhar a regra de área, troque o tipo por um da lista. Editar uma localização sem informar o tipo **mantém** o tipo gravado.

### 3.3b Áreas especiais — o que cada uma faz, e o que não faz

São áreas especiais: **Área de quarentena/inspeção**, **Área de expedição**, **Área de sucata**, **Área de devoluções** e **Área de materiais do cliente**. O assistente de **Nova Localização** (Configurações → Setores e Áreas) oferece as cinco no **Tipo de área** da posição raiz.

**A área vale também para o que está dentro dela.** Uma posição criada dentro de uma área especial (por exemplo, uma prateleira **SUC-01** dentro da área de sucata **SUC**) é tratada como parte da área, mesmo com o tipo "Prateleira": o sistema sobe pela hierarquia até achar a área mais próxima. Se a área de cima estiver **desativada**, a subida para ali — área desativada não dá regra a ninguém.

**O que as áreas fazem — três coisas, e nenhuma delas bloqueia:**

1. **Avisam no destino da movimentação.** Em **Movimentações → Nova Movimentação**, nos tipos **Entrada** e **Transferência**, com material e destino escolhidos, aparece abaixo do destino a frase da área (o código da localização no lugar de ⟨c⟩). A movimentação é aceita do mesmo jeito.

   | Área | Aviso |
   |---|---|
   | Quarentena/inspeção | *"Localização ⟨c⟩ é área de quarentena/inspeção, mas guardar aqui não retém o material — ele continua disponível. Para reter, use Inspeções ou o bloqueio."* |
   | Expedição | *"Localização ⟨c⟩ é área de expedição, mas a requisição não usa este endereço — a entrega baixa da origem separada."* |
   | Sucata | *"Localização ⟨c⟩ é área de sucata, mas guardar aqui não sucateia — o material continua no estoque disponível até o sucateamento aprovado."* |
   | Devoluções | *"Localização ⟨c⟩ é área de devoluções, mas guardar aqui não muda o estado do material — ele continua disponível."* |
   | Materiais do cliente | só para material **próprio**: *"Localização ⟨c⟩ é área de materiais do cliente, e ⟨m⟩ é material próprio."* (⟨m⟩ = código do material). Para material de cliente, nenhum aviso. |

   O processamento do recebimento e a devolução **não** mostram esse aviso.

2. **Ficam fora das sugestões de vaga.** A sugestão de posição na entrada (3.8) não oferece área especial como "já tem este material" nem como "vazia" — com uma exceção: para **material de cliente**, a área de materiais do cliente é oferecida, e **antes** das outras vagas. Se a **posição padrão** do material for uma área, ela continua sendo sugerida como padrão (é cadastro explícito).

3. **A área de sucata é de onde sai o sucateamento aprovado** — quando ela cobre a quantidade inteira (20.2).

**O que as áreas NÃO fazem.** Não retêm saldo: o material numa área continua **disponível** e pode sair por qualquer saída — perda, entrega de requisição, transferência. Isso vale também para a área de sucata: enquanto o sucateamento não é aprovado, o material ali pode ser levado por outra saída, inclusive pelo "Sai de" da entrega, que lista os endereços com saldo. Não existe área "em terceiros": o material enviado a terceiros não tem endereço aqui — ele é acompanhado como saldo em poder de terceiros (seção 17).

**No Mapa de Áreas**, a área de sucata aparece com ♻️ e a de devoluções com ↩️, e o painel da posição selecionada mostra, em **Área especial**, o que a área faz. A descrição de cada área:

- **Quarentena/inspeção:** *"Guardar aqui não retém o material: ele continua disponível. Quem retém é a inspeção ou o bloqueio."*
- **Expedição:** *"A separação da requisição não usa este endereço: a entrega baixa da origem separada."*
- **Sucata:** *"Guardar aqui não sucateia: o material continua no estoque até o sucateamento aprovado, que baixa daqui quando o saldo aqui cobre o sucateamento inteiro."*
- **Devoluções:** *"Guardar aqui não muda o estado do material: ele continua disponível."*
- **Materiais do cliente:** *"Endereço para material de cliente. Material próprio guardado aqui gera aviso."*

Para uma posição dentro da área, a descrição começa por *"Dentro de ⟨código da área⟩ (⟨tipo da área⟩)."*.

### 3.4 Bloqueio e restrição por tipo de material

Duas travas configuráveis por posição, no modal **Editar Localização** (Configurações → aba "Localizações" → ícone de lápis):

**Localização bloqueada** — caixa de seleção `🔒 Localização bloqueada`, com a explicação na própria tela: *"Impede movimentações de entrada e saída nesta posição."* Vale nos **quatro papéis**: como destino de uma entrada, como origem de uma saída, nas duas pontas de uma transferência e no destino de um ajuste com localização. A recusa é imediata, **antes de qualquer efeito no saldo**:

> *"Localização A-01 está bloqueada"*

Atenção a um detalhe que economiza tempo: a validação vale também quando você **não** informa a localização, porque nesse caso o sistema usa a **Localização no estoque** cadastrada no material. Bloquear a posição padrão de um item bloqueia a entrada dele mesmo sem ninguém escolher destino. Na **saída com lote** sem origem informada, o que vale é o endereço onde o lote está guardado, não a posição padrão (6.7, item 6). A tela de Movimentações avisa isso antes de salvar (ver 3.8).

Uma exceção deliberada: o **estorno** de uma movimentação **não** valida bloqueio. Reverter um lançamento precisa sempre ser possível, mesmo que a posição tenha sido bloqueada depois do movimento original.

**Tipos de material permitidos** — lista de seleção múltipla, rotulada na tela como *"Tipos de material permitidos (nenhum selecionado = qualquer tipo)"*. A comparação é feita contra o campo **Tipo de Material** do cadastro do material, **sem diferença de acento nem de maiúscula**, e com espaço ou hífen valendo como "_" — o tipo *Consumível* (ou *CONSUMÍVEL*) do material casa com o permitido *consumivel*; *Componente pneumático* casa com *componente_pneumatico*. A regra tem uma direção:

> A restrição é avaliada **apenas no destino** — ela responde "o que pode entrar aqui", não "o que pode sair daqui". Numa saída, a única trava da origem é o bloqueio.

Recusa:

> *"Localização A-01 não aceita o tipo de material 'chapa'"*

Deixar a lista vazia significa **sem restrição** (não "nenhum tipo permitido").

**Posição inativa ou que não existe.** Uma posição inativa não aparece no Mapa de Áreas nem nas listas de escolha, e o sistema não deixa material ser gravado nela quando ela é **informada** no movimento. A trava é avaliada antes de qualquer efeito no saldo, e depende do papel da posição:

| Situação | O que o sistema faz |
|---|---|
| Posição **inativa** informada como **destino** — de qualquer entrada (inclusive o ajuste positivo) ou de uma transferência | Recusa: *"Localização A-01 está inativa"* |
| Posição que **não existe** informada como destino ou como origem | Recusa: *"Localização de destino não encontrada"* ou *"Localização de origem não encontrada"* |
| Posição **inativa** como **origem** — saída ou transferência | **Aceita.** É assim que se esvazia uma posição desativada que ainda tem saldo: transfira dela para uma posição ativa |
| **Ajuste com localização** numa posição inativa | Aceito só para **reduzir ou zerar** o saldo dela; para aumentar: *"Localização A-01 está inativa — o ajuste só pode reduzir ou zerar o saldo dela"*. Se o saldo da posição estiver negativo, zerar é aceito |

O campo de posição que conta é o que o tipo de movimento **usa**: o destino na entrada e no ajuste, a origem na saída, os dois na transferência.

Diferente do bloqueio, esta trava **não** vale quando você deixa o destino em branco e a entrada cai na posição padrão do material: se a posição padrão estiver inativa, a entrada é aceita e vai para lá. Duas regras impedem que isso aconteça — uma posição que é padrão de material ativo não pode ser desativada (3.5), e o cadastro do material não aceita posição inativa como padrão (3.6) —, mas um material ainda pode ter a posição padrão inativa — por exemplo, se ele estava inativo quando a posição foi desativada e depois foi reativado, ou se o cadastro é anterior a essas duas regras. A tela de Movimentações avisa nesse caso (3.8), e a correção é trocar a **Localização no estoque** do material.

O **estorno** também aqui é exceção: ele não verifica a posição, e estornar uma saída feita de uma posição que depois foi desativada devolve o material para ela.

### 3.5 Excluir ou desativar uma localização ocupada

Excluir é permitido apenas quando a posição está vazia, e são duas verificações, nesta ordem:

1. **Existe alguma linha de saldo diferente de zero** na posição (positiva ou negativa)? A verificação é por linha, não pela soma — um endereço com +10 de um material e −10 de outro **não** conta como vazio:

   > *"Não é possível remover: localização possui saldo"*

2. **A posição está ocupada pela regra do Mapa?** Conta também o material que tem esta posição como **padrão**, tem saldo e **nenhum** saldo endereçado — o material cadastrado antes do controle por posição, que o Mapa mostra aqui mesmo sem linha de saldo:

   > *"Localização ocupada: há material nela (1 item(ns)). Transfira o saldo antes de apagar ou desativar."*

   O número é de **materiais** distintos — um material em dois lotes conta 1.

3. **A posição é a posição padrão de algum material ativo?** Mesmo vazia, ela não pode sair: a entrada sem destino desses materiais cairia numa posição que nenhuma tela mostra.

   > *"Localização é a padrão de 2 material(is) ativo(s) (MAT-001, MAT-002). Troque a localização padrão deles antes de apagar ou desativar."*

   A frase lista até cinco códigos, em ordem alfabética, e termina em *", …"* quando há mais. Material **inativo** não conta. Troque a **Localização no estoque** dos materiais listados e exclua de novo.

A segunda e a terceira recusas valem também para **desativar** a posição pela integração (a tela de localizações não tem esse botão). Uma posição que **já** está inativa responde que já estava inativa, sem recusar.

A exclusão bem-sucedida é uma **inativação**: a posição sai das listas, mas o código continua reservado. O assistente de criação nunca sugere o código de uma posição excluída (ver 3.2). Pela integração, cadastrar uma posição com o código de uma excluída **reativa** aquele endereço, com o histórico dele.

Três recusas irmãs, na mesma família:

| Ação | Mensagem |
|---|---|
| Inativar um almoxarifado que ainda tem localizações ativas | *"Não é possível inativar: existem localizações ativas vinculadas a este almoxarifado"* |
| Criar duas localizações com o mesmo subgrupo no mesmo setor e sob o mesmo pai | *"Subgrupo já existe neste setor e localização pai"* |
| Criar uma localização com código já em uso por outra ativa | *"Código já existe"* |

**Capacidade e peso máximo não são modelados.** A localização não tem campo de capacidade, volume ou peso suportado, e o sistema não recusa nenhuma entrada por excesso de ocupação. As medidas que existem na posição (largura e altura) são o tamanho do retângulo dela no Mapa de Áreas.

### 3.6 Como um material fica endereçado

Há duas coisas diferentes, e confundi-las causa dúvida:

**A localização de cadastro** — o campo **Localização no estoque**, no bloco Estoque e Reposição da ficha do material. É a posição *padrão*: quando uma movimentação não informa origem ou destino, é ela que o sistema usa.  A posição padrão tem de existir e estar **ativa**: *"Localização padrão não encontrada"* ou *"Localização padrão A-01 está inativa"*. Essa verificação só acontece quando a posição padrão **muda** — editar outros campos de um material cuja posição padrão ficou inativa é aceito, e deixar a posição padrão em branco sempre é.

**O saldo endereçado** — as quantidades que efetivamente estão em cada posição, escritas pelas movimentações. A regra que vale para todas: **a soma das posições de um material é sempre igual ao físico dele.**

 O destino informado tem de estar ativo (3.4).
- **A saída** tira de **onde o material está**. Quando a saída informa uma origem, essa posição é a **preferida**: sai dela primeiro. O que ela não tiver sai da **posição padrão** do material e, depois, das posições com **mais** saldo. Quando a saída não informa origem — é o caso da **entrega de requisição**, que nunca informa —, a ordem é a mesma a partir da posição padrão. Uma posição informada vazia **não** fica negativa: outra cede. Isso segue a regra de sempre do módulo: os almoxarifados são áreas físicas do mesmo site, não filiais, e uma saída consome o saldo do material onde quer que ele esteja. **Peça com número de série, sem origem:** na Saída e na Perda da tela de Movimentações (e na mesma porta pela integração), em material que não permite saldo negativo, a baixa sai da **posição em que cada série escolhida consta** — uma baixa por posição — quando todas as séries têm posição, a posição pode ser usada na saída (não bloqueada, aceita o material), o saldo dela, descontada a parte separada com origem nela para uma requisição (10.2), cobre as séries dali e o registro dela bate com o saldo (o número de séries presentes registradas ali, as bloqueadas inclusive, não passa do saldo da posição). Se qualquer uma dessas condições falha, ou a origem foi informada, a saída segue a ordem acima. A entrega de requisição tem regra própria (7.5).
- **O que sobra sem posição.** Se as posições não cobrem a saída inteira, o que falta fica numa conta **"sem localização atribuída"**, que pode ser negativa. Isso só acontece em material que **permite saldo negativo** ou quando o físico estava fora de qualquer posição. Material que não permite saldo negativo tem a saída maior que o saldo recusada antes.
- **A transferência** move de uma posição para outra e **exige** saldo na origem, mesmo em material que permite negativo: *"Saldo insuficiente na localização de origem"*. Com número de série, ela leva também as séries escolhidas para o destino (11.5).
- **O ajuste de saldo total** (sem posição) define o total do material. Quando ele **aumenta**, a diferença vai para a posição padrão (ou "sem localização atribuída"), porque não há como saber onde o material apareceu. Quando ele **diminui**, as posições **cedem** (a padrão primeiro, depois as maiores) antes de qualquer conta ficar negativa. O que está **separado** numa requisição e ainda não foi entregue (10.2) cede por último: primeiro sai a parte não separada de cada posição, e a posição padrão fica com pelo menos o que está separado dela; só quando não há outra peça sem lote para tirar, a separada é baixada (o novo total manda). Assim a entrega da requisição continua saindo de onde foi separada. O **estorno** desse ajuste **desfaz a diferença** que ele aplicou ao total, e não volta a um número fixo: o que entrou e saiu do material depois do ajuste continua contando. Sem nenhum movimento do material depois do ajuste, o total volta exatamente ao de antes dele; com movimento, o total novo é o de agora menos o que o ajuste somou (ou mais o que ele tirou) — com 3 no estoque, um ajuste para 1 seguido de uma entrada de 5 (total 6), o estorno deixa o total em 8. Se a diferença deixaria o total **negativo** (o ajuste subiu o total e o material saiu depois — com 2, ajuste para 10 e saída de 9, o estorno daria −7), o estorno é recusado: *"Não é possível estornar: o saldo já foi consumido (o estorno deixaria o material negativo)"*; no material que permite saldo negativo (no cadastro ou pela configuração geral), passa e o total fica negativo — a não ser que haja material retido (bloqueado, reservado, em inspeção, em terceiros ou separado), caso em que vale a mesma recusa do ajuste para menos (6.10). Um ajuste **mais recente** do mesmo material que contou as mesmas peças — um ajuste do total, ou um ajuste com posição feito na posição padrão ou numa posição de onde este ajuste tirou peças — é uma contagem que já diz quanto há: enquanto ele estiver valendo, o ajuste anterior não se estorna — *"Não é possível estornar: há um ajuste deste material feito depois deste (movimentação #⟨número⟩) — a contagem mais recente vale. Estorne primeiro o ajuste mais recente ou faça um novo ajuste."*; com uma conferência de inventário concluída depois (que não se estorna), a recusa é *"Não é possível estornar: há uma conferência de inventário deste material feita depois deste ajuste (movimentação #⟨número⟩) — a contagem mais recente vale. Faça um novo ajuste."*. Um ajuste com posição feito depois numa posição que este ajuste não tocou não impede. Quando o estorno **baixa** o total e a posição padrão não tem o bastante, as outras posições cedem antes de a padrão ficar negativa, na mesma ordem do ajuste para menos (primeiro o que não está separado). O estorno devolve as peças às posições de onde o ajuste as tirou, na ordem em que foram tiradas, até o que saiu de cada uma — mas nunca tira da posição padrão para isso: devolve só o que, sem a devolução, iria a mais para a padrão (se a padrão estiver negativa, conta como zero). Sem movimento no meio, as posições voltam exatamente ao de antes do ajuste (padrão *A* com 4 separadas e *B* com 3, ajuste para 4 → *A* 4, *B* 0; estorno → *A* 4, *B* 3). Com movimento no meio (uma entrada, uma saída), cada posição recebe de volta o que o ajuste tirou dela, e o que entrou ou saiu depois fica onde está (posições *A* 5 e *B* 3, padrão *P* vazia; ajuste para 2 → *A* 0, *B* 2; entrada de 3 na padrão; estorno → total 11: *A* 5, *B* 3, *P* 3). Se a posição padrão estiver negativa, ela é zerada primeiro e as posições recebem o resto. A posição recebe de volta mesmo que tenha sido bloqueada ou inativada depois do ajuste. Um ajuste registrado antes de o sistema guardar de onde tirou (ou cujo registro de onde tirou não pôde ser gravado) estorna pondo a diferença inteira na posição padrão — nesse caso, depois de estornar, confira as posições e acerte com uma Transferência. O ajuste de inventário (conclusão da contagem) não é estornado.
- **O ajuste com localização** — a **contagem daquela prateleira** — **define** (não soma) o que existe ali e recalcula o total do material pela soma de todas as posições. Se a contagem deixaria o material com saldo **negativo** (num material que não permite), o sistema primeiro zera a conta "sem localização atribuída" negativa; só recusa se nem isso bastar: *"Ajuste deixaria o saldo do material negativo (-50). O material não permite saldo negativo."* A tela de Movimentações não oferece posição no ajuste; a contagem por posição é feita pela integração.
- **Material com lote.** O lote tem posição própria. A saída **com** lote tira das posições daquele lote (a de origem informada ou a padrão primeiro, depois as de mais saldo — 4.5). A saída **sem** lote **não** tira de posição de lote. A entrega de requisição de material com **Controle por lote** informa o lote também na parte automática (7.5); a de material **sem** controle por lote, sem escolher no **"Sai de"**, sai sem lote. Nesse último caso — e no que os lotes que podem sair não cobrem —, uma posição pode continuar mostrando o lote depois que ele saiu pela entrega, e a contagem daquela posição ("este lote, aqui, tem 0") põe a conta em dia.

Duas consultas de apoio para quem está organizando o galpão, as duas em **Relatórios → Estoque**: **Materiais sem endereço** e **Localizações vazias** (ver 3.7).

### 3.7 O Mapa de Áreas

**Almoxarifado → Mapa de Áreas** desenha o galpão em duas dimensões, com uma caixa por posição, arrastável para representar o layout real. Cada caixa mostra a ocupação: quantos materiais distintos estão ali, a quantidade total, quantos itens estão abaixo do mínimo e quantos estão críticos. Há filtro por almoxarifado no topo, e a posição bloqueada aparece com contorno tracejado e o cadeado 🔒. Selecionar uma posição que é área especial — ou que está dentro de uma — mostra no painel, em **Área especial**, o que a área faz (3.3b).

**A regra de "ocupada".** Uma posição está ocupada quando tem saldo endereçado maior que zero de algum material, **ou** quando é a posição **padrão** de um material ativo com saldo que não tem saldo endereçado nenhum (o material cadastrado antes do controle por posição). O material de cliente ocupa como qualquer outro — a chapa do cliente ocupa a prateleira de verdade. Material **inativado** ocupa pelo saldo endereçado, mas não pela posição padrão.

**Localizações vazias** — em **Relatórios → Estoque → Localizações vazias** — é a lista das posições **ativas** que **não** estão ocupadas pela **mesma regra**: o que o Mapa mostra vazio está na lista, e nada que o Mapa mostra ocupado está. A lista traz código, endereço (almoxarifado / setor / posição pai / código), almoxarifado, tipo, **Bloqueada** e **Filhas ocupadas**, e exporta em planilha. Três leituras que a nota do relatório já explica:

- a posição **bloqueada** vazia aparece (coluna Bloqueada = 1); a posição **inativa** não;
- uma posição **"pai"** (rua, setor) sem saldo próprio aparece mesmo com as filhas ocupadas — a coluna **Filhas ocupadas** diz quantas filhas ativas estão ocupadas; o Mapa e a lista são planos;
- em material **com lote**, uma posição pode continuar aparecendo **ocupada** depois de a entrega de requisição retirar o material, quando a entrega saiu sem lote — material sem **Controle por lote** entregue sem escolher no **"Sai de"**, ou a parte que os lotes que podem sair não cobriam (ver 3.6 e 7.5).

**Aberto pela etiqueta da posição.** A etiqueta de uma posição (seção 4.8) abre o Mapa **já com aquela posição
selecionada**. Dois avisos podem aparecer no topo:

- *"Etiqueta desatualizada: ⟨código impresso⟩ → ⟨código atual⟩. Reimprima."* — a posição foi **movida** depois da
  impressão (mover uma posição troca o código dela; seção 3.2). A etiqueta continua abrindo a posição certa, mas o
  código impresso não é mais o dela. O aviso é daquela posição: fechar a seleção o tira da tela.
- *"Localização não encontrada ou inativa"* — a posição da etiqueta foi removida ou desativada (o Mapa só mostra
  posições ativas).

### 3.8 A sugestão de posição na entrada

Em **Movimentações → Nova Movimentação**, com o tipo **Entrada** e um material escolhido, aparecem abaixo do campo **Localização de destino** a palavra **"Sugestões:"** e até **três** botões. Cada botão traz o código da posição e o motivo da sugestão; passar o mouse mostra o endereço completo (almoxarifado / setor / posição pai / código). Clicar num botão preenche o destino. **Nada é preenchido sozinho**: enquanto ninguém clica, o destino continua vazio, e uma entrada salva sem destino segue a regra de 3.6 (vai para a posição padrão).

**A ordem das sugestões**, sem repetir posição:

1. *"⟨código⟩ · padrão do material"* — a **Localização no estoque** do cadastro do material;
2. *"⟨código⟩ · já tem este material (N)"* — as posições onde o material já tem saldo positivo, **da maior para a menor** (N é a quantidade nela). Guardar junto evita espalhar o mesmo material pelo galpão;
3. *"⟨código⟩ · vazia"* — posições **vazias pela regra do Mapa** (3.7), dando preferência às do mesmo almoxarifado da posição padrão.

**O que nunca é sugerido:** posição **bloqueada**; posição cuja restrição de tipo **não aceita** o tipo do material (3.4); posição **inativa**; posição de almoxarifado **inativo**; posição **"pai"** que tem alguma posição filha ativa — uma rua ou prateleira que contém outras posições não é vaga; e, como "já tem este material" ou "vazia", **área especial** ou posição dentro de uma (3.3b) — salvo a área de materiais do cliente para material de cliente, que vem **antes** das outras vazias. A posição padrão é sugerida mesmo sendo área. Uma posição onde o material tem saldo **negativo** também não é oferecida como vazia. A regra que decide se a posição aceita o material é **a mesma** que valida a entrada ao salvar, e por isso uma sugestão nunca é recusada pelas travas de 3.4.

"Vazia" quer dizer "o Mapa não mostra material ali" — **não** quer dizer que cabe: capacidade e peso não são modelados (3.5). E, em material **com lote**, *"já tem este material"* pode apontar uma posição que a entrega de requisição já esvaziou (ver 3.6).

**Os avisos sobre a posição padrão.** Eles aparecem abaixo do destino enquanto ele estiver vazio, e somem assim que um destino é escolhido:

- Se a posição padrão está **bloqueada** ou **não aceita o tipo** do material, a entrada sem destino seria recusada ao salvar, e a tela avisa antes, repetindo entre parênteses a mesma frase da recusa:

  > *"A localização padrão A-01 não recebe este material (Localização A-01 está bloqueada) — escolha um destino."*

- Se a posição padrão está **inativa** (ou é de um almoxarifado inativo):

  > *"A localização padrão A-01 está inativa — escolha um destino."*

  Aqui o aviso é o que protege o saldo: a entrada **sem destino** vai para a posição padrão mesmo inativa — o sistema não a recusa (3.4) —, e o Mapa de Áreas só desenha posições ativas; o material entraria num lugar que nenhuma tela de ocupação mostra. Escolha um destino ativo, e corrija a **Localização no estoque** do material.

Trocar de material apaga as sugestões na hora e limpa o destino **se** ele veio de uma sugestão; um destino escolhido à mão na lista continua escolhido. As sugestões aparecem **só na Entrada** — não em Saída, Transferência ou Ajuste — e, se a consulta falhar, o formulário funciona normalmente, sem os botões. A tela de **Recebimento** não tem campo de posição e não mostra sugestão.

---

## 4. Lotes, séries e etiquetas

Lote e série resolvem problemas diferentes. **Lote** identifica um conjunto que compartilha origem, corrida e validade — a remessa de chapa que veio na nota tal, com o certificado tal. **Número de série** identifica **uma unidade específica** — o motor SN tal, o instrumento nº tal. Um material pode ter os dois, um dos dois, ou nenhum.

### 4.1 Quando um lote é obrigatório, e como ele nasce

O lote é exigido quando o material tem **Controle por lote** ligado, nas operações em que existe campo para informá-lo (ver a tabela de 2.7). A recusa é *"O material CHP-001 exige lote nesta movimentacao (controle por lote ligado)"*.

No **Recebimento**, a checagem é feita sobre a nota inteira **antes de qualquer item entrar**. Se faltar lote num item, nada entra, e a mensagem diz qual item está pendente:

> *"CHP-001: preencha o campo Lote (o material tem controle por lote)"*

**O lote nasce em dois lugares:**

1. **No Recebimento** — é onde ele deve nascer. Nos itens da nota há quatro campos: **Lote**, **Validade**, **Fabricação** e **Corrida**. Ao processar a nota, o lote é criado herdando fornecedor, número da nota fiscal, corrida, data de fabricação e validade. A validade da nota é gravada como data; o que a nota faz com um lote que já existe está em 4.3d.
2. **Numa movimentação de Entrada**, digitando o código no campo Lote — é o caminho de regularização, não o caminho normal. Com o Lote preenchido aparece o campo **Validade do lote** (opcional), com a ajuda *"Opcional. Se o lote já existe com validade, deixe em branco."* O lote nasce com o código e a validade digitada (sem corrida nem fabricação). As regras da validade digitada na Entrada estão em 4.3b.

Na **saída**, o campo Lote deixa de ser texto livre e vira uma **lista** dos lotes daquele material, com saldo e validade de cada um. Digitar um lote inexistente numa saída não o cria: *"Lote nao encontrado para este material: L-999"*. Saída é consumo, não é nascimento.

Um lote é único por material: dois materiais podem ter, cada um, um lote chamado `L-001`, e são lotes distintos. Receber duas vezes o mesmo lote do mesmo material soma saldo ao lote existente sem sobrescrever a validade original. Pelo **Recebimento**, um lote que já existe mantém a validade que tem — se a nota traz outra, o sistema avisa antes e depois de processar; se o lote não tem validade, recebe a da nota (4.3d). Pela **Entrada**, a validade digitada preenche o lote que não tem (4.3b).

### 4.2 Situação do lote

Um lote tem **três** situações possíveis:

| Situação | O que permite |
|---|---|
| **Ativo** | é a única elegível para saída |
| **Bloqueado** | não sai por caminho nenhum — nem consumo, nem sucata, nem perda |
| **Reprovado** | idem |

As recusas dizem qual é o problema:

> *"Lote L-001 esta bloqueado e nao pode ser utilizado"*
> *"Lote L-001 esta reprovado e nao pode ser utilizado"*

Mudar a situação é feito em **Almoxarifado → Lotes e Séries**, botão **Mudar status** da linha. A **justificativa é obrigatória** — sem ela o botão Confirmar não habilita, e o servidor recusa com *"justificativa obrigatoria para mudar o status do lote"*. Toda mudança fica na auditoria, com o valor anterior, o novo e o motivo.

**Liberar o lote reserva para quem esperava.** Voltar para *Ativo* um lote *Bloqueado* ou *Reprovado* — ou anexar o certificado que o bloqueava, liberar o vencimento ou corrigir a validade de um lote vencido para uma data futura — reserva as peças dele para as requisições que esperavam o material, e a tela diz quanto: *"⟨q⟩ ⟨un⟩ reservado(s) para quem esperava este material (⟨n⟩ requisição(ões))."* As regras estão em 9.3c-bis. Mudar a situação espera as outras operações do mesmo material terminarem — inclusive o estorno da entrada de uma nota do mesmo material. O número da mensagem (e o aviso enviado a quem pediu) é o que **continua** reservado quando a operação termina: se um estorno que esperava logo atrás soltar parte dessa reserva, ela não entra na conta.

Repare que **"Vencido" não é uma situação**. Vencimento é calculado na hora da leitura, comparando a data de validade com a data de hoje — o dia do horário de Brasília: o lote fica vencido a partir do dia **seguinte** ao da validade, então o lote que vence hoje ainda sai até a meia-noite — e é um eixo independente da situação. Um lote pode estar Ativo e vencido, ou Bloqueado e vencido, ao mesmo tempo.

**O lote que não pode sair não conta para aprovar, separar nem entregar.** Em material com **controle por lote**, o saldo de um lote **impedido** — Bloqueado, Reprovado, ou vencido sem a liberação de vencimento — continua no físico e no disponível de todas as telas de saldo (Materiais, Estoque, relatórios), mas a **aprovação** não o reserva (9.3) e a **separação** não o oferece (10.2). O vencido **com** liberação e o que vence hoje contam normalmente. Material **sem** controle por lote não tem esse desconto. A **entrega** também não tira dele: a parte automática que só lote impedido cobriria é recusada antes de qualquer baixa (7.5).

### 4.3 Validade, material vencido e liberação de vencimento

A ordem de verificação importa e é sempre a mesma: **primeiro a situação, depois o vencimento.**

**Um lote vencido não sai para consumo:**

> *"Lote L-001 vencido em 2026-01-31 nao pode sair para consumo. Libere o vencimento do lote (PUT /api/almoxarifado/lotes/:id/liberar-vencimento) com justificativa, ou baixe por SUCATA/PERDA ou corrija por AJUSTE."*

**Mas ele precisa poder sair do estoque.** Por isso as baixas de descarte são isentas da trava de vencimento: **Sucata**, **Perda**, **Ajuste negativo**, e as baixas de material perdido ou consumido no terceiro. Sem essa isenção, um lote vencido ficaria preso para sempre — não poderia ser consumido, e também não poderia ser descartado. A isenção vale **só** para vencimento: um lote Bloqueado ou Reprovado continua barrado mesmo no descarte.

**A liberação de vencimento** é o caminho para consumir, com responsabilidade registrada, um lote que passou da validade mas foi requalificado. Em **Lotes e Séries**, o botão **Liberar vencimento** aparece **apenas em lote vencido**, e exige justificativa. Ficam gravados quem liberou, quando e por quê.

E aqui está a regra que costuma surpreender, e que é intencional:

> **Liberar o vencimento não "desvence" o lote.** Ele continua marcado como vencido em todas as telas — passando a aparecer como "vencido, liberado". O que muda é apenas que o sistema deixa de barrar o consumo. Apagar a marca de vencido esconderia da auditoria que aquele material está fora da validade.

A própria tela avisa: *"Isto não 'desvence' o lote — ele continua vencido. Só passa a ser aceito numa saída de consumo, com a justificativa registrada na auditoria."*

E, como situação vem antes de validade: um lote **bloqueado e vencido** não é resolvido pela liberação de vencimento — ele continua recusado, com a mensagem de bloqueio. Primeiro resolve-se a situação.

Recusas da liberação: *"justificativa obrigatoria para liberar o vencimento do lote"* e, se o lote não estiver vencido, *"Lote nao esta vencido; nao ha vencimento para liberar"*.

**As mesmas regras valem para quem movimenta pela integração, por qualquer das duas portas.** Além da movimentação da tela **Movimentações**, existe a movimentação rápida (a do modal de entrada/saída da tela de **Materiais**), que integrações também chamam. O modal não tem campo de lote; quem chama essa porta por integração pode informar o lote (pelo código ou pelo número) e a validade, e recebe exatamente as mesmas respostas da tela Movimentações:

- uma saída citando um lote **vencido** e sem liberação é recusada com a mensagem acima; citando um lote **bom**, a peça sai **daquele lote** — e a parte *"Sem lote atribuído"* não muda;
- lote inexistente: *"Lote nao encontrado para este material: ⟨código⟩"* (pelo número: *"Lote nao encontrado"*); lote de outro material: *"O lote informado pertence a outro material"*; lote bloqueado ou reprovado: a mensagem de situação acima; mais do que o lote tem: *"Saldo insuficiente no lote ⟨código⟩. Disponível: ⟨n⟩ ⟨unidade⟩"*;
- uma entrada (ou devolução) com um lote que ainda não existe cria o lote, com a validade informada; as regras da validade são as da seção 4.3b;
- o lote vazio, só com espaços ou nulo conta como "sem lote"; o número do lote que não é um inteiro positivo, ou o código que não é texto, é recusado com *"Dados inválidos — lote_id: …"* / *"Dados inválidos — lote: …"*;
- o **Ajuste** por essa porta não leva o lote: ele ajusta o total do material, sem mexer na divisão por lote. (Pela movimentação da tela **Movimentações**, chamada por integração, o Ajuste pode indicar o lote — 6.2.)

### 4.3b A validade digitada numa Entrada

**A validade é do lote, não de cada entrada.** Um lote tem uma validade só, e ela vale para todo o saldo dele. Por isso o que a Entrada faz com a data digitada depende do lote:

| Situação do lote | O que acontece | O que aparece |
|---|---|---|
| Não existe (lote novo) | Nasce com a validade digitada | *"Movimentação registrada!"* |
| Existe **sem** validade (inclusive o lote antigo com a validade gravada em branco) | A entrada é registrada e a validade é gravada no lote — vale também para o saldo que já estava nele | aviso: *"O lote ⟨L⟩ não tinha validade; ela foi gravada agora (DD/MM/AAAA) e vale também para o saldo que já estava nele."* |
| Existe com a **mesma** validade | Nada muda no lote | — |
| Existe com **outra** validade e tem qualquer lançamento valendo, saldo ou série presente — mesmo uma entrada já toda consumida | **Recusa**; nada é lançado | *"O lote ⟨L⟩ já tem validade DD/MM/AAAA. A validade é do lote, não da entrada: deixe o campo em branco ou informe a mesma data. Se a validade gravada está errada, corrija-a em Lotes e Séries → "Corrigir validade"."* |
| Existe com **outra** validade e está **vazio** — nenhum lançamento valendo (só uma entrada recusada ou estornada o criou), nenhum saldo e nenhuma série presente | A entrada é registrada e a validade do lote é **trocada**; uma liberação de vencimento que o lote tivesse é desfeita (era da data antiga) | aviso: *"O lote ⟨L⟩ estava vazio com a validade DD/MM/AAAA; ela foi trocada por DD/MM/AAAA."* |

**Data no passado é aceita** — a Entrada registra o que está na prateleira, e gravar a validade real é o que faz a saída barrar. "Passado" é antes do dia de hoje no horário de Brasília (a validade de hoje não é passado). O lote passa a ser vencido para todas as regras de 4.3. A resposta avisa:

- sem liberação de vencimento: *"O lote ⟨L⟩ entrou já vencido (validade DD/MM/AAAA). A saída para consumo fica bloqueada até liberar o vencimento na tela de Lotes e Séries."*
- com o vencimento já liberado: *"O lote ⟨L⟩ entrou já vencido (validade DD/MM/AAAA); o vencimento já foi liberado para consumo."*

Quando a entrada preenche a validade **e** ela está no passado, aparecem os dois avisos, o de preenchimento primeiro. Os avisos ficam na tela até serem fechados.

**Campo em branco:** a validade do lote não muda. Se o lote **já existe e está vencido** (a validade dele é anterior a hoje, no horário de Brasília), a Entrada feita pela tela **Movimentações** é registrada e avisa com as mesmas frases acima (*"O lote ⟨L⟩ entrou já vencido (validade DD/MM/AAAA). …"* ou, com o vencimento liberado, *"…; o vencimento já foi liberado para consumo."*) — a data é a do lote. Lote que vence hoje, lote sem validade e lote novo não avisam. As entradas que o sistema faz sozinho (devolução de requisição, estorno, nota fiscal) e o lançamento rápido da tela de **Materiais** não trazem esse aviso.

**Recusas da data** (antes de qualquer efeito — nenhum lote é criado, nada é lançado):

| Situação | Mensagem |
|---|---|
| Data fora do formato AAAA-MM-DD ou que não existe no calendário (ex.: 30/02) | *"A validade do lote deve ser uma data no formato AAAA-MM-DD (ex.: 2027-03-31)."* |
| Ano antes de 2000 ou depois de 2100 (ex.: *0202* digitado no lugar de *2027*) | *"A validade do lote deve ter o ano entre 2000 e 2100 — confira a data digitada (ex.: 2027-03-31)."* |
| Validade informada numa saída, transferência ou ajuste de contagem (por integração; a tela só mostra o campo na Entrada) | *"A validade do lote só pode ser informada numa entrada — numa saída, transferência ou ajuste o lote já existe e a validade é a dele."* |
| Validade informada numa entrada sem lote | *"Informe o lote para gravar a validade — a validade é do lote."* |

**A entrada vale mesmo quando a validade não grava.** A validade é gravada depois de a entrada ser registrada. Se essa gravação falhar, a entrada fica e o aviso diz para não repetir: *"A entrada foi registrada, mas a validade do lote ⟨L⟩ não pôde ser gravada (DD/MM/AAAA). Não repita a entrada; corrija a validade em Lotes e Séries → "Corrigir validade"."* Se outra operação gravar uma validade no mesmo instante, a dela fica: *"A validade do lote ⟨L⟩ foi gravada por outra operação (DD/MM/AAAA) enquanto esta entrada era registrada; a entrada valeu e a validade do lote não foi alterada."*

**Estornar a entrada não desfaz a validade** — o estorno desfaz quantidade, e a validade é do lote físico. Se a entrada estornada era a única do lote, o lote fica vazio e a próxima Entrada com a data certa a troca (tabela acima).

**Uma validade gravada errada** num lote com saldo ou com lançamentos se corrige pelo botão **Corrigir validade**, em **Lotes e Séries** (4.3c) — não por uma nova Entrada.

Toda gravação de validade fica na auditoria do lote: a criação registra a validade com que nasceu, e o preenchimento e a troca aparecem como *Validade preenchida* e *Validade redefinida*, com a data anterior, a nova e o lançamento que as gravou. A correção aparece como *Validade corrigida* (4.3c).

### 4.3c Corrigir a validade de um lote

Quando a validade gravada num lote está errada — um *2025* digitado no lugar de *2027*, ou uma nota que veio com a data errada —, ela é corrigida em **Lotes e Séries**, na linha do lote, pelo botão **Corrigir validade** (ícone de calendário). Vale para **qualquer** lote: com saldo ou vazio, com lançamentos ou não, sem validade nenhuma, em qualquer situação (Ativo, Bloqueado, Reprovado), de material ativo ou inativo. Nenhuma Entrada nova é necessária, e o saldo do lote não muda.

**Quem pode:** os perfis que decidem sobre o vencimento do lote — **Administrador**, **Almoxarife** e **Qualidade** (os mesmos que liberam vencimento e mudam a situação do lote). Para os outros perfis o botão **não aparece**; se a integração tentar, a resposta é *"Sem permissão para esta operação"* e nada é gravado. Enquanto as permissões da tela carregam, o botão pode aparecer — quem decide é sempre o servidor.

**A janela** mostra *"Lote ⟨L⟩ — validade atual: DD/MM/AAAA"* (ou *sem validade*; uma validade gravada fora do formato de data aparece como está gravada), e pede:

- **Nova validade** — a data certa;
- **Justificativa** — por que a gravada está errada (ex.: *a NF diz 03/2027*). Vai para a auditoria.

Embaixo: *"A validade vale para todo o saldo do lote. Se ele tinha o vencimento liberado, a liberação cai."* O botão **Corrigir** só fica ativo com a data e com uma justificativa que não seja só espaços. Deu certo: *"Validade do lote corrigida!"*, a janela fecha e a lista recarrega. Deu errado: a mensagem aparece e a janela **continua aberta** com o que foi digitado.

**O lote vencido corrigido para uma data futura volta a poder sair — e as peças dele são reservadas para quem esperava o material**, como na liberação de vencimento (9.3c-bis). Depois de *"Validade do lote corrigida!"* a tela mostra *"⟨q⟩ ⟨un⟩ reservado(s) para quem esperava este material (⟨n⟩ requisição(ões))."* quando reservou algo. Corrigir para outra data também vencida, ou corrigir um lote que já não estava vencido, não reserva nada.

**O efeito é imediato em todas as regras de validade**, sem que nenhuma delas mude: a saída de consumo de lote vencido (4.3), a ordem da lista de lotes (4.4), a dica de onde pegar da Fila de separação, a separação e a entrega, e o aviso *Lote vencendo*. Corrigir para o futuro tira o lote do vencido; corrigir para antes de hoje (horário de Brasília) o torna vencido — a validade de hoje não é vencida. **Data no passado é aceita.** **Não é possível apagar a validade**: a correção sempre exige uma data.

**A liberação de vencimento cai.** Uma liberação é uma decisão sobre **aquela** validade. Se o lote tinha o vencimento liberado e a data muda, a liberação é desfeita — inclusive quando a nova data também está no passado. Se o lote ainda pode ser usado, libera-se de novo, com nova justificativa.

**Os avisos** (amarelos, ficam na tela até serem fechados), nesta ordem, quando cabem:

| Quando | Aviso |
|---|---|
| O lote tinha o vencimento liberado | *"O lote ⟨L⟩ tinha o vencimento liberado para a validade anterior; a liberação foi anulada. Se ele ainda pode ser usado, libere o vencimento de novo."* |
| A nova validade é antes de hoje | *"Com a validade corrigida (DD/MM/AAAA), o lote ⟨L⟩ está vencido: a saída para consumo fica bloqueada até liberar o vencimento."* |
| A nova validade é antes de hoje **e** há itens de requisição separados deste lote ainda não entregues (em requisição ativa) | *"Há ⟨n⟩ item(ns) de requisição separado(s) do lote ⟨L⟩ ainda não entregue(s); a entrega pela origem planejada vai recusar o lote vencido — libere o vencimento ou entregue escolhendo outro lote (a troca fica registrada)."* |
| O lote tinha uma validade antes | *"As etiquetas já impressas do lote ⟨L⟩ mostram a validade antiga (DD/MM/AAAA) — reimprima pela tela Lotes e Séries (a etiqueta do recebimento usa a data da nota)."* |

Sem nenhum desses casos (ex.: um lote sem validade recebendo uma data futura), aparece só a confirmação.

**Recusas** (nada é gravado):

| Situação | Mensagem |
|---|---|
| A nova data é igual à gravada | *"O lote ⟨L⟩ já tem a validade DD/MM/AAAA. Nada a corrigir."* |
| Outra pessoa (ou outra aba) mudou a validade — ou a liberação de vencimento — do lote depois que a tela foi carregada | *"A validade do lote ⟨L⟩ mudou enquanto a tela estava aberta (agora DD/MM/AAAA). Recarregue e confira antes de corrigir."* (ou *"agora sem validade"*). Recarregue a lista e corrija de novo, se ainda for o caso. |
| Ano antes de 2000 ou depois de 2100 | *"A validade do lote deve ter o ano entre 2000 e 2100 — confira a data digitada (ex.: 2027-03-31)."* |
| Pela integração: sem a nova data | *"Informe a nova validade do lote (AAAA-MM-DD)."* |
| Pela integração: data fora do formato AAAA-MM-DD ou que não existe | *"A validade do lote deve ser uma data no formato AAAA-MM-DD (ex.: 2027-03-31)."* |
| Pela integração: sem justificativa | *"Informe a justificativa da correção da validade — ela fica na auditoria do lote."* |
| Pela integração: sem a validade que a tela mostrava | *"Informe a validade que a tela mostrava (validade_vista: AAAA-MM-DD, ou null se o lote não tinha validade)."* |
| Pela integração: lote que não existe | *"Lote nao encontrado"* |

**O aviso por e-mail *Lote vencendo*** da data antiga que ainda não foi enviado é retirado da fila (fica registrado como não enviado, com o motivo *"Validade do lote corrigida antes do envio"*); a data nova gera o seu aviso, se estiver dentro da janela. Um aviso já enviado fica como está.

**Auditoria:** cada correção aparece como *Validade corrigida*, com a validade anterior e a liberação que havia, a nova validade, se a liberação foi anulada, se o lote **deixou de estar vencido** com a correção, a justificativa e quem corrigiu. A lista de lotes não mostra que a validade foi corrigida — isso está na auditoria.

**O que a correção não faz:** não reimprime etiquetas (o aviso lembra); não muda as séries (a série segue a validade do lote); não muda o que o **Recebimento** faz — uma nota do mesmo lote com outra validade continua ficando com a do lote, com aviso (4.3d). Duas correções do mesmo lote ao mesmo tempo não se atropelam: a segunda espera e, se a tela dela estava velha, é recusada (tabela acima).


### 4.3d A validade da nota no Recebimento

**A validade é do lote, e a nota não a troca.** Quando a nota traz um lote que **já existe**, o processamento compara a validade da nota com
a do lote e **nunca recusa a nota** por causa disso — a nota entra no estoque como sempre. O que acontece com o lote:

| Situação | O que acontece com o lote | Aviso depois de processar |
|---|---|---|
| A nota não traz validade | Nada muda | — |
| A validade da nota é a mesma do lote | Nada muda | — |
| O lote **não tem** validade | Recebe a validade da nota, que vale também para o saldo que já estava nele (fica na auditoria como *Validade preenchida*, apontando o lançamento da entrada) | *"O lote ⟨L⟩ não tinha validade; ela foi gravada agora (DD/MM/AAAA) e vale também para o saldo que já estava nele."* |
| O lote **não tem** validade e a data da nota já passou | Recebe a data e passa a ser vencido (4.3) | o aviso acima e *"O lote ⟨L⟩ entrou já vencido (validade DD/MM/AAAA). A saída para consumo fica bloqueada até liberar o vencimento na tela de Lotes e Séries."* — e, se há itens de requisição separados do lote ainda não entregues, *"Há ⟨n⟩ item(ns) de requisição separado(s) do lote ⟨L⟩ ainda não entregue(s); a entrega pela origem planejada vai recusar o lote vencido — libere o vencimento ou entregue escolhendo outro lote (a troca fica registrada)."* |
| O lote **tem outra** validade — com saldo ou vazio | **Mantém** a validade que tinha | *"O lote ⟨L⟩ já tinha validade DD/MM/AAAA; a nota informou DD/MM/AAAA. A validade do lote foi mantida — se a da nota é a certa, corrija-a em Lotes e Séries → "Corrigir validade". A etiqueta do recebimento sai com a data da nota — imprima a do lote em Lotes e Séries."* |
| A validade da nota não é uma data, ou tem o ano fora de 2000–2100, e o lote não tem validade | Continua sem validade | *"A validade da nota para o lote ⟨L⟩ (⟨o que veio na nota⟩) não é uma data válida; o lote continua sem validade — informe-a em Lotes e Séries → "Corrigir validade"."* |
| O lote é um cadastro antigo com a validade **em branco** | Continua em branco | *"A entrada foi registrada, mas a validade do lote ⟨L⟩ não pôde ser gravada (DD/MM/AAAA). Não repita a entrada; corrija a validade em Lotes e Séries → "Corrigir validade"."* |

**O lote novo** — o que nasce nesta nota — nasce com a validade da nota lida como data. Se o que veio na nota não é uma data, o lote nasce
**sem validade** e aparece o aviso de data inválida da tabela; se veio só espaço, nasce sem validade, sem aviso.

**Como a data da nota é lida:** espaços nas pontas não contam, a hora junto da data é ignorada (*2027-03-31 00:00:00* é 31/03/2027) e a
data escrita *DD/MM/AAAA* vale como data. A mesma data escrita de jeitos diferentes não é divergência. (Na tela, o campo **Validade** do
item já é um campo de data; os outros formatos só chegam pela integração.)

**Antes de gravar, a janela avisa.** Na janela **Processar nota fiscal**, embaixo de cada material que vai entrar, aparece em amarelo o que
o processamento vai fazer — a pessoa pode **Cancelar**, conferir a data do item, **Salvar Dados Fiscais** e abrir a janela de novo:

| Situação | Aviso na janela |
|---|---|
| Lote sem validade | *"O lote ⟨L⟩ não tem validade; ao processar, ele recebe a validade da nota (DD/MM/AAAA). Confira a data antes de processar."* — com *"Essa data já venceu: o saldo do lote fica bloqueado para consumo."* no fim quando a data já passou |
| Lote com outra validade | *"O lote ⟨L⟩ já tem validade DD/MM/AAAA, e a nota informa DD/MM/AAAA. Ao processar, a validade do lote é mantida — confira a data da nota em Dados fiscais; se a do lote está errada, corrija-a em Lotes e Séries → "Corrigir validade". A etiqueta do recebimento sai com a data da nota — imprima a do lote em Lotes e Séries."* |
| Data da nota que não é data | o mesmo aviso de data inválida da tabela acima |
| Cadastro antigo com a validade em branco | *"O lote ⟨L⟩ tem a validade em branco (cadastro antigo) e a nota não consegue preenchê-la — informe-a em Lotes e Séries → "Corrigir validade"."* |
| A mesma nota traz o mesmo lote do mesmo material com datas diferentes | *"Esta nota traz o lote ⟨L⟩ com validades diferentes (DD/MM/AAAA, DD/MM/AAAA). O lote fica com uma só — confira as datas em Dados fiscais antes de processar."* — em cada linha desse lote |

O botão **Confirmar** continua habilitado: é aviso, não trava. A janela só avisa os itens que ainda vão entrar e que têm lote.

**Duas linhas do mesmo lote na mesma nota:** as linhas entram na ordem em que foram lançadas; a primeira cria (ou preenche) o lote com a data
dela, e a seguinte com outra data recebe o aviso de outra validade — na janela e depois de processar.

**Depois de processar,** a confirmação verde (*"Nota processada — estoque atualizado!"* ou *"Nota processada — estoque atualizado e conta a
pagar gerada!"*) vem seguida de um aviso amarelo por situação, que **fica na tela até ser fechado**. Avisos iguais aparecem uma vez só. O que
vale é o aviso depois de processar: a janela mostra o que estava gravado quando foi aberta, e o processamento decide de novo na hora de
gravar (se outra nota do mesmo lote, ou uma correção, entrou no meio, o resultado é o do momento da gravação).

**O que o Recebimento não faz com a validade:**
- não troca a validade de um lote que já tem uma — para isso, **Corrigir validade** (4.3c);
- não desfaz a validade preenchida quando a entrada é estornada — a validade é do lote físico;
- a **etiqueta do recebimento** sai com a data da **nota**, mesmo quando o lote manteve outra — imprima a do lote em **Lotes e Séries**;
- se outro item da mesma nota é recusado ao entrar, a nota mostra a recusa e os avisos de validade dos itens que já entraram não aparecem —
  a validade preenchida fica gravada; confira em **Lotes e Séries**.

### 4.4 FEFO

FEFO significa *first expired, first out* — **o que vence primeiro sai primeiro**. É o critério correto para material com validade, e é diferente de FIFO (o que entrou primeiro sai primeiro).

Onde aparece: na tela de **Movimentações**, ao escolher uma Saída, Perda ou Transferência, a lista de lotes vem ordenada assim — **primeiro os elegíveis, depois por validade crescente** (lote sem validade vai para o fim), e o **primeiro lote elegível já vem pré-selecionado**. A mesma ordem é usada no seletor de lote da tela de Devoluções e nos seletores da tela de Sobras e Retalhos (gerar retalho e solicitar sucateamento).

Cada lote aparece com o saldo guardado nele (*"L1 — saldo 3"*). Na **Saída** e na **Perda**, quando parte do material está reservada ou
retida, o lote mostra também o **livre** — o menor entre o saldo do lote, o livre do material (a reserva é do material, não do lote; a conta
está em 16.7) e o que pode sair do próprio lote: *"L1 — saldo 3 — livre 0"*. Acima do livre do material, a saída é recusada com *"Saldo
insuficiente. Disponível: … UN"*. Na **Transferência** o livre não aparece: ela muda o material de prateleira e não mexe no reservado. Os
seletores de Devoluções e de Sobras e Retalhos mostram só o saldo.

**As peças presas no lote não saem por quem escolhe o lote.** Em material com controle por lote (sem número de série, e que não permite saldo
negativo), o que pode sair de um lote é:

```
pode sair do lote = saldo do lote − em inspeção no lote − preso no lote
preso no lote     = bloqueado indicando o lote (quarentena e Bloquear Material) + reprovado na inspeção do lote + com terceiro
```

— a mesma conta da entrega (7.5) e da separação. Quando o bloqueado por lote e o reprovado somam mais que o bloqueado do material, a parte
que não cabe deixa de contar no lote (fica só na conta do material). O seletor da Saída e da Perda diz quantas peças estão presas:
*"L1 — saldo 4 — livre 2 (2 bloqueadas no lote)"*. A saída que escolhe o lote — **Saída**, **Perda** e os outros tipos de saída de
Movimentações (também o cadastro rápido), a **devolução ao cliente** (16.7), o **retalho** com baixa do original e o **sucateamento** sem não
conformidade — é recusada quando passa do que pode sair, também quando consome uma reserva (a reserva é do material, nunca do
lote), depois das recusas do material (*"Saldo insuficiente…"*, *"Material bloqueado não
pode ser utilizado"*): *"No lote L1 há 4 UN, mas só 2 podem sair: 2 UN estão bloqueadas nele (quarentena, reprovação na inspeção ou com
terceiro); não cobre a quantidade (4). Escolha outro lote ou diminua a quantidade."* (com *"; ⟨n⟩ UN em inspeção"* quando há peça em inspeção
no lote; *"1 UN está bloqueada"* e *"só 1 pode sair"* no singular). Lote sem peça presa: a recusa de sempre do saldo do lote. A peça separada
numa requisição dentro do lote não entra nesta conta (a saída confere a separação no material inteiro, 10.2). No sucateamento, a recusa vem
na segunda assinatura, que é desfeita. Na janela da devolução ao cliente, acima do livre de um lote com peça presa: *"Do lote L1 estão livres
só 2 (2 bloqueadas no lote): devolva até 2 ou escolha outro lote."*


**É sugestão, não imposição.** O operador pode trocar por qualquer outro lote elegível — há motivos legítimos para pegar outro, e travar isso no sistema atrapalharia mais do que ajudaria. O motor não verifica FEFO: ele valida situação, validade e saldo do lote **que foi escolhido**.

Um cuidado de leitura: lotes não elegíveis **não somem da lista** — aparecem no fim, desabilitados, com o motivo no rótulo (`L-001 — saldo 25 — vence 31/01/2026 (vencido, liberado) (bloqueado)`). Esconder faria o operador procurar material que o sistema decidiu não mostrar.

### 4.5 Saldo por lote

O saldo é controlado **por material + posição + lote**. A coluna Lote aparece no Extrato do material, separando as linhas.

Quando o lote é informado, a saída é validada **contra o saldo daquele lote**, não contra o total do material:

> *"Saldo insuficiente no lote L-002. Disponível: 3 UN"*

Ou seja: um material com 102 unidades no total, sendo 100 no lote `L-001` e 2 no `L-002`, recusa um pedido de 10 unidades do `L-002` — e a mensagem diz o saldo real daquele lote.

Quando o lote está guardado em **mais de um endereço**, a saída baixa os endereços do lote um por um — o endereço de origem informado (ou o padrão) primeiro, depois os de maior saldo — até completar a quantidade. A entrega de requisição que informa o lote faz o mesmo. Se a gravação falhar no meio (erro do banco), nenhum endereço fica baixado: o estoque do material e os endereços do lote voltam ao que eram, e a mesma saída pode ser repetida.

**O saldo de um lote é o que foi atribuído a ele.** Entrada e saída que **informam** o lote movem o
saldo daquele lote. A entrega de requisição de material com **Controle por lote** informa o lote também na
parte automática: tira do lote que vence primeiro (7.5). As que **não informam** — a entrega de requisição
de material sem controle por lote, a entrega de EPI, as saídas internas, o ajuste de saldo total e, na
entrega de material com controle por lote, o que os lotes que podem sair não cobrem — movem o saldo do
material numa linha sem lote. Assim, a soma dos lotes pode ser maior ou
menor que o físico do material; a diferença é o saldo **sem lote atribuído**. O relatório **Saldo por
lote** (21d) mostra os dois e fecha a conta com o físico.

No material **sem** controle por lote, isso vale mesmo quando ele tem saldo em lote (Entradas que indicaram o lote), peças de um lote
separadas para outra requisição ou peças numa prateleira bloqueada: a parte automática da entrega não olha os lotes dele e sai pela linha sem
lote. Com 3 do *L1* em *A-01* separadas para outra requisição e 1 do *L1* em *B-01* bloqueada, entregar 1 passa: o *L1* continua com 4, a peça
de *B-01* fica onde está, o físico vai a 3 e o *"Sem lote atribuído"* a −1. A recusa da entrega pelo lote separado e pela prateleira bloqueada
(10.2) é só do material com controle por lote. Para o saldo do lote acompanhar a entrega, ligue o *Controle por lote* no material (6.1).

A tela **Lotes e Séries** mostra, em cada lote, o saldo **atribuído** — é o número contra o qual a saída
por lote é conferida, e o mesmo que os seletores de lote de Movimentações, Devoluções e Sobras mostram.
**Abaixo da tabela**, quando o material tem saldo fora dos lotes, aparece o bloco:

> **Sem lote atribuído:** ⟨valor⟩ · **Físico total do material:** ⟨valor⟩
> *"O saldo de cada lote é o atribuído a ele. Na entrega de requisição de material com controle de lote,
> o que sai no automático baixa do lote que vence primeiro — entregas anteriores a esta mudança podem
> estar em "sem lote atribuído", e o que os lotes que podem sair (não bloqueados, reprovados ou vencidos
> sem liberação) não cobrem também sai sem lote. Saídas que não informam lote nos outros casos (material
> sem controle de lote, entrega de EPI) e o ajuste de saldo total não baixam de lote nenhum; entradas sem
> lote (por exemplo, antes de ligar o controle de lote) também ficam fora dos lotes. Lotes + sem lote
> atribuído = físico total."*

A conta é: **sem lote atribuído = físico do material − soma do saldo de todos os lotes existentes do
material**, arredondada a seis casas. Ela **pode ser negativa** (saíram 30 sem lote de um material cujo
lote tinha 100: o lote segue com 100 e o sem lote fica −30) ou **positiva** (entrou material sem lote,
por exemplo antes de ligar o controle). É **a mesma conta** do relatório *Saldo por lote*, e as duas
mostram o mesmo número.

**Quando o bloco aparece.** Só quando o resultado é diferente de zero **e** o material:
- está **ativo**; e
- tem saldo em algum lote, **ou** tem **Controle por lote** ligado com físico diferente de zero.

Por isso um material **sem** controle de lote e **sem** lote nenhum não mostra o bloco (não há o que
conferir); um material antigo que ganhou **Controle por lote** depois de já ter estoque, e nunca teve
lote, mostra *"Nenhum lote cadastrado para este material"* **e** o bloco com o físico inteiro em *"Sem
lote atribuído"*. O bloco não aparece na aba **Séries**.

### 4.6 Certificado do fornecedor

Com **Requer certificado** ligado no material, o lote nasce **Bloqueado** no recebimento, com o motivo *"Certificado do fornecedor nao anexado"*. O material entra fisicamente no estoque; a saída é que fica travada. A trava mora no lote — se o item for recebido sem lote informado, não há o que bloquear; por isso esta opção anda junto com **Controle por lote**.

Para destravar: **Almoxarifado → Lotes e Séries**, escolha o material, e na linha do lote clique em **Anexar certificado** (ícone de upload). Aceita PDF ou imagem. O modal avisa quando é esse o caso: *"Este lote está BLOQUEADO por falta de certificado. Anexar o certificado do fornecedor libera o lote automaticamente."*

Anexado o arquivo, o lote **volta sozinho para Ativo** e a linha passa a exibir o link **"Ver certificado"**, que abre o documento numa aba nova, com a data do anexo. Reanexar substitui o arquivo anterior.

A liberação automática é cirúrgica: ela só desfaz **o bloqueio causado por falta de certificado**. Um lote que esteja Reprovado, ou bloqueado por outro motivo, não é liberado pelo upload — nesse caso o arquivo é guardado e a situação permanece, e a mudança tem de ser feita pelo botão Mudar status, com justificativa.

Sem arquivo selecionado: *"Nenhum certificado enviado"*.

### 4.7 Números de série

Com **Controle por número de série** ligado, cada unidade tem identidade própria.

**Na entrada** (tela Movimentações), aparece a caixa **"Números de série (um por linha)"**, com um contador ao vivo do tipo `3/5`. Há um **gerador de sequência**: informe um Prefixo (`GMP-`) e um Nº inicial, clique em **Gerar sequência**, e a caixa é preenchida sozinha. A quantidade de linhas tem de bater exatamente com a quantidade movimentada.

**Na saída** (Saída ou Perda), em vez de digitar, aparece uma **lista das séries em estoque**, para marcar quais saem. Se um lote já estiver escolhido, a lista mostra **apenas as séries daquele lote** — e trocar o lote limpa a seleção de séries, para não sair uma série que pertence a outro conjunto.

Com o lote em branco, a lista mostra as séries de todos os lotes, e a série que **aquele tipo de saída** não pode baixar aparece **apagada** — não dá para marcá-la —, com o lote e a situação no lugar do lote comum (*"· lote L2 — Bloqueado: não sai"*, *"· lote L2 — Reprovado: não sai"*, *"· lote L2 — Vencido em 12/11/2026: não sai"*). A régua é a mesma do seletor de lote: na **Saída**, não sai série de lote *Bloqueado*, *Reprovado* ou vencido sem a liberação de vencimento; na **Perda**, só *Bloqueado* e *Reprovado* barram — o lote vencido sai do estoque justamente pela Perda, então a série dele fica marcável. Embaixo da lista, quando há série apagada, a frase da **Saída**: *"Séries de lote bloqueado, reprovado ou vencido vêm apagadas: só saem depois que o lote for liberado na tela Lotes e Séries."*; a da **Perda**: *"Séries de lote bloqueado ou reprovado vêm apagadas: só saem depois que o lote for liberado na tela Lotes e Séries."*. Trocar de Perda para Saída desmarca a série que passou a ficar apagada. A situação é a da hora em que a lista foi carregada (ao escolher o material e o tipo, ou ao recarregar depois de uma recusa); se o lote for bloqueado com o formulário aberto, quem recusa é o sistema, ao salvar, com a mesma mensagem de quando o lote é escolhido: *"Lote L2 esta bloqueado e nao pode ser utilizado"* (ou *"… esta reprovado …"*), e, na Saída, *"Lote L2 vencido em 2026-11-12 nao pode sair para consumo. Libere o vencimento do lote (PUT /api/almoxarifado/lotes/:id/liberar-vencimento) com justificativa, ou baixe por SUCATA/PERDA ou corrija por AJUSTE."*. Basta uma série de lote impedido para recusar a saída inteira; nada é baixado. Depois de qualquer recusa ao salvar uma Saída ou Perda com série, a lista de séries é lida de novo: a série cujo lote ficou impedido volta apagada e desmarcada, e a que outra pessoa levou some da lista — o contador volta a contar só as marcadas que continuam valendo; se essa leitura falhar (sem conexão), a lista e as marcações que estavam continuam. A lista de lotes não é relida (o lote escolhido continua). O **ajuste de estoque** com séries não tem essa régua: ele baixa a série de qualquer lote, porque serve para acertar o estoque com o que existe de fato.

Com o lote em branco, em material **sem** controle por lote, a saída é registrada **no lote das séries marcadas**, como se ele tivesse sido escolhido no seletor: o saldo daquele lote baixa, o histórico guarda o lote e o estorno devolve a peça a ele. Embaixo da lista, assim que há série marcada, a tela diz de onde ela sai: *"As séries marcadas saem do lote L2."* — só quando o sistema vai mesmo usar o lote, isto é, quando o saldo do lote (a soma das quantidades positivas dele no estoque) cobre as séries marcadas; senão, nenhuma frase. Séries de lotes diferentes não saem juntas — inclusive uma série de lote com outra que entrou sem lote: a tela mostra, em vermelho, *"As séries marcadas são de lotes diferentes (L1, L2): faça uma saída para cada lote."* (com *"sem lote"* por último quando é o caso), e **Salvar** para nessa mesma frase; quem gravar mesmo assim recebe do sistema *"As series escolhidas sao de lotes diferentes (L1, L2): faca uma saida para cada lote"*, e nada é baixado. A conferência do lote bloqueado, reprovado ou vencido vem antes: com uma das séries de lote bloqueado, a recusa é a do lote. O sistema só usa o lote das séries quando **todas** as marcadas estão em estoque e quando o saldo daquele lote cobre a quantidade; se uma delas já saiu, a recusa é a de sempre (*"serie B1 nao esta disponivel (status ENTREGUE)"*), e se o lote não tem a peça no saldo (uma série que recebeu o lote só na regularização de séries), a saída é registrada sem lote, como sempre foi. Séries que entraram sem lote saem sem lote, sem frase. Em material **com** controle por lote o lote continua obrigatório no seletor.

**No Recebimento**, cada item tem a caixa **"Séries (uma por linha)"** ao lado dos campos de lote, com contador contra a quantidade recebida.

**Ciclo de vida da série.** Os estados possíveis são seis:

| Estado | Significado |
|---|---|
| **Em estoque** | presente e disponível — é o **único** estado que pode sair |
| **Bloqueada** | fisicamente presente, mas impedida de sair (suspeita de avaria, pendência de qualidade) |
| **Entregue** | saiu do estoque numa saída |
| **Sucateada** | saiu por sucata ou perda |
| **Estornada** | a entrada que a criou foi cancelada — a série não volta a ficar disponível, porque aquela entrada nunca deveria ter acontecido |
| **Baixada** | dada como ausente numa **regularização** (a peça não está no estoque, mas a série constava como presente) ou escolhida para sair num **ajuste** que diminui o saldo — não conta como presente |

O ciclo normal é **Em estoque → Entregue → (devolução) → Em estoque**: devolver uma unidade reativa a série, que volta a ficar disponível. Bloquear e desbloquear é a única transição manual, e vai e volta entre Em estoque e Bloqueada.

Recusas mais comuns, na letra:

| Situação | Mensagem |
|---|---|
| Duas linhas iguais na caixa de séries | *"numeros de serie repetidos na lista informada"* |
| Entrar com uma série que já está no estoque | *"serie SN-001 ja esta em estoque"* |
| Sair com uma série de outro material | *"serie SN-001 nao pertence a este material"* |
| Sair com uma série que não é do lote escolhido | *"serie SN-001 nao pertence ao lote informado"* |
| Sair com uma série bloqueada ou já entregue | *"serie SN-001 nao esta disponivel (status BLOQUEADA)"* |
| Bloquear sem justificar | *"justificativa e obrigatoria para mudar o status da serie"* |

**Bloquear e desbloquear** se faz em **Almoxarifado → Lotes e Séries → aba "Séries"**, que lista Número, Status, Lote, Localização e as ações. A Localização é a posição em que a série consta: a entrada a grava (o destino da entrada) e a Transferência a muda para o destino (11.5). A **justificativa é obrigatória** e fica registrada junto com a série. Só as séries Em estoque e Bloqueadas têm ação — os estados finais não voltam por essa via. Bloquear ou desbloquear espera a movimentação em curso daquele material (um estorno, uma saída): se ela mudou a série, a recusa diz o estado novo — *"transicao invalida: ⟨status atual⟩ -> ⟨status pedido⟩"*. Duas pessoas bloqueando a mesma série ao mesmo tempo: a primeira bloqueia, a segunda recebe *"transicao invalida: BLOQUEADA -> BLOQUEADA"*.

Uma unidade de controle importante: o sistema mantém a igualdade entre **quantidade de séries presentes** (em estoque + bloqueadas) e **saldo do material**. A entrada, a saída, a **entrega de requisição** (7.5), a **exclusão de requisição** (7.6), a devolução e o **ajuste de estoque** (6.2) mexem nas séries junto com o saldo. **O inventário não mexe**: a contagem diz quantas peças há, não quais — ao concluir, ele lista os materiais com série que ficaram com séries diferentes do saldo, com o link para regularizar (13.5 e abaixo).

**Regularizar séries.** Em **Lotes e Séries → aba "Séries"**, escolhido um material com série cujas séries presentes não batem com o saldo, aparece o aviso *"Séries presentes: 3 · Físico: 2"*. Para quem tem o perfil que **ajusta estoque** (Administrador ou Gestor), aparece também o formulário **Regularizar séries**, que acerta nos dois sentidos — sem movimentar estoque, porque o saldo já está certo:

- **Séries a mais** (a peça já saiu, mas a série consta como presente): marque as séries que não estão na prateleira; elas passam a **Baixada**. Dá para baixar **no máximo a diferença** entre presentes e saldo.
- **Séries a menos** (unidades sem série cadastrada): digite os números, **um por linha**, e o **lote** delas se o material tiver lote. Dá para cadastrar **no máximo a diferença** entre saldo e presentes. Cadastrar o número de uma série **Baixada** a traz de volta para Em estoque — é o caminho para desfazer uma baixa feita por engano: *"Para reativar uma série baixada por engano, informe o número dela."*

A **justificativa é obrigatória** (mínimo 5 caracteres) e fica registrada em cada série regularizada. O limite é conferido no momento da gravação: se duas pessoas regularizarem ao mesmo tempo, a segunda recebe o aviso para recarregar. Recusas, na letra:

| Situação | Mensagem |
|---|---|
| Justificativa curta | *"justificativa obrigatoria (minimo 5 caracteres)"* |
| Baixar mais do que a diferença | *"baixar 3 serie(s) deixaria menos series que o fisico (1) — presentes 3, baixe no maximo 2"* |
| Cadastrar mais do que a diferença | *"cadastrar 6 serie(s) passaria o fisico (5) — presentes 0, cadastre no maximo 5"* |
| Número que já existe (e não está Baixada) | *"serie SN-001 ja existe neste material"* |
| Série que não está presente | *"serie SN-001 nao esta presente neste material"* |
| Lote de outro material | *"lote nao pertence a este material"* |
| Outra pessoa regularizou antes | *"o limite de series mudou durante a regularizacao — recarregue"* |
| Material sem controle de série | *"material sem controle de serie"* |

### 4.8 Etiquetas com QR Code

O sistema gera um **PDF de etiquetas** para imprimir e colar na prateleira, na caixa ou na própria peça.

**Formatos disponíveis**, escolhidos no momento de imprimir:

| Formato | Descrição |
|---|---|
| **Folha A4 (10 etiquetas por página)** | grade de 2 colunas por 5 linhas, etiquetas de 99 × 57 mm, cada uma com borda pontilhada de recorte — para folha adesiva comum |
| **Térmica 100×50 mm (1 por página)** | uma etiqueta por página, para rolo de impressora térmica |

O formato escolhido fica **lembrado** para a próxima vez (por navegador). O arquivo baixado se chama `etiquetas-AAAA-MM-DD.pdf`, com a data de hoje do computador de quem gera.

**O que vai impresso — e o que não vai.** A etiqueta é deliberadamente enxuta:

- **código do material**, em fonte grande, no canto superior esquerdo. Um código comprido é escrito em letra um pouco menor (o tamanho
  desce em passos até caber numa linha só); se nem no menor tamanho ele cabe, continua na linha de baixo e o nome do material desce o mesmo
  tanto — o código nunca fica por cima do nome e nunca é cortado;
- **nome do material**, em corpo pequeno, cortado em no máximo duas linhas;
- **linha de controle**, que muda conforme o tipo de etiqueta:
  - etiqueta de **material**: sem linha de controle;
  - etiqueta de **lote**: `Lote L-001 · Val 31/01/2026` — a parte da validade só aparece se o lote tiver validade;
  - etiqueta de **série**: `SN: GMP-042`;
  - etiqueta de **retalho**: as dimensões restantes com a espessura e o peso aproximado, no formato `1200x800x3mm · ~18kg` — cada parte é omitida quando o retalho não a tem registrada;
  - etiqueta de **posição (localização)**: o tipo e o setor da posição (`Prateleira · Corredor A`); no lugar do nome vai o
    caminho completo da posição;
- **QR Code**, à direita.

Na etiqueta de material, lote, série ou retalho **não** vão para o papel: fornecedor, corrida, número da nota fiscal, projeto, localização, saldo e situação de inspeção. Isso é escolha de projeto, não omissão — etiqueta cheia de letra miúda é ilegível numa prateleira de galpão, e o QR existe justamente para carregar o resto.

**O que o QR abre.** Ele contém um endereço do próprio sistema, que leva à tela certa **já filtrada**:

| Etiqueta | O QR abre |
|---|---|
| Material | a tela **Materiais**, naquele material |
| Lote | a tela **Lotes e Séries**, no material certo, na aba **Lotes**, com a linha daquele lote **destacada** |
| Série | a tela **Lotes e Séries**, no material certo, na aba **Séries**, com a linha daquela série **destacada** |
| Retalho | a tela **Sobras e Retalhos**, com a linha daquele retalho **destacada** |
| Posição (localização) | o **Mapa de Áreas**, com aquela posição selecionada — e o aviso de etiqueta desatualizada quando o código impresso não é mais o da posição (seção 3.7) |

Há dois jeitos de ler o QR. Pelo aplicativo de câmera do celular, ele abre o navegador nesse endereço — como dado de estoque exige sessão, quem não estiver logado cai na tela de login; faça o login e escaneie de novo. Ou, já dentro do sistema, pela tela **Scanner** (seção 4.9), que lê a etiqueta e abre o item sem sair do módulo. Não é preciso aplicativo nem coletor: o leitor é a câmera do próprio celular — ou, no computador, um leitor de QR por USB, que funciona em qualquer tela do sistema (seção 4.9). A etiqueta de **material** abre a lista de Materiais com o código na busca e **só aquele material** — outro material cujo código comece igual (*MAT-0010* para a etiqueta do *MAT-001*) não aparece; mexer na busca ou clicar **Limpar filtros** volta à lista normal. Material inativo não é achado pela etiqueta, e editar o material volta à lista sem esse filtro.

**Onde ficam os botões de etiqueta** (ícone de etiqueta):

| Tela | Onde e o que gera |
|---|---|
| **Materiais** | em cada linha. Material **sem** controle de lote nem de série abre o modal direto, com a etiqueta simples do material. Material **com** um dos dois controles **leva você para Lotes e Séries**, já naquele material — porque a etiqueta certa de um material controlado é a do lote ou da série específicos, não uma etiqueta genérica |
| **Lotes e Séries** | em cada linha de lote e em cada linha de série — inclusive séries já entregues ou sucateadas, para reimprimir uma via danificada |
| **Lotes e Séries → aba Séries** | botão no topo, **"Etiquetas das séries em estoque"**, que gera uma etiqueta para cada série em estoque daquele material de uma vez |
| **Recebimentos** | botão **"Imprimir etiquetas dos itens"**, na nota já processada — gera uma etiqueta por série (material serializado), ou uma por lote (material com controle de lote), ou uma do material. Item que chegou **zero** (conferido com 0) não ganha etiqueta |
| **Sobras e Retalhos** | botão **Etiqueta** em cada linha de retalho; além disso, ao **gerar um retalho** o modal de impressão abre sozinho com a etiqueta daquele retalho — imprimir é opcional |
| **Configurações → Localizações** | botão **Etiqueta** em cada linha (a etiqueta daquela posição) e **Etiquetas (N)** no topo, que gera uma etiqueta para cada posição listada |

O modal de impressão se chama **Imprimir etiquetas** e mostra, antes de gerar, quantas etiquetas e quantas páginas o PDF terá. O campo **Cópias** só aparece quando há uma única etiqueta selecionada. Quando não há nada a etiquetar, o botão fica desabilitado com a explicação na tela.

### 4.9 O Scanner — ler etiquetas pela câmera ou pelo leitor USB, dentro do sistema

A tela **Scanner** (menu do Almoxarifado, logo abaixo do Dashboard) transforma o celular — ou qualquer aparelho com câmera — no leitor das etiquetas do sistema, e é também a tela onde se usa um **leitor de QR por USB** no computador.

**Como funciona.** Ao abrir, a tela pede acesso à câmera (*"Autorize o uso da câmera para começar a ler."*). Autorizado, o vídeo aparece com uma moldura de mira e o texto *"Lendo… centralize o QR na moldura."* Ao reconhecer o QR de uma etiqueta, o aparelho vibra (quando o navegador suporta) e a tela do item abre **já filtrada e destacada** — o mesmo destino da tabela da seção 4.8.

**Segurança: o Scanner só abre telas do próprio Almoxarifado.** Qualquer QR que não seja uma etiqueta do sistema — um boleto, um link de site, um cartão de visita — **não é aberto**: a tela mostra o aviso *"Este QR não é uma etiqueta do almoxarifado — por segurança, o conteúdo é só exibido, nunca aberto."* com o conteúdo em texto e os botões **Copiar** e **Ler outro**. Vale também para endereços parecidos: só caminhos do módulo de verdade navegam. Uma etiqueta impressa quando o sistema morava em outro endereço continua funcionando — o Scanner aproveita o caminho interno e ignora o domínio de origem.

**O campo Leitor de QR.** No topo da tela, sempre visível — com a câmera lendo, depois de uma leitura e sem câmera —, fica o campo **Leitor de QR** (*"Leia a etiqueta com o leitor ou cole o link do QR"*), com o botão **Abrir** e a dica *"Leitor USB: é só ler a etiqueta — ele digita aqui e confirma sozinho."* Ele serve a dois usos:

- **Leitor de QR por USB.** O leitor de mesa ou pistola funciona como um teclado: lê o QR, "digita" o endereço da etiqueta e aperta Enter no campo que estiver selecionado. No computador, o campo **Leitor de QR** já vem selecionado ao abrir o Scanner, e volta a ficar selecionado depois de uma leitura que não abriu nada (o campo é limpo) e depois de clicar **Ler outro**, **tente de novo** ou **Copiar** — basta ler uma etiqueta atrás da outra. Se o operador clicar em outro lugar da página, vale a regra de qualquer tela, logo abaixo. No celular e no tablet (tela de toque) o campo **não** é selecionado sozinho, porque abriria o teclado por cima da câmera; toque nele para usar. A câmera continua lendo enquanto o campo espera.
- **Colar o link à mão**, quando não há câmera nem leitor.

O texto do campo passa pelo **mesmo** tratamento do QR lido pela câmera: a mesma regra de segurança acima (só telas do Almoxarifado abrem; o resto é só exibido) e o mesmo destino. O campo não passa o texto para maiúsculas, ao contrário dos campos dos formulários — o endereço da etiqueta tem letras minúsculas que precisam ser mantidas.

**Leitor com as letras trocadas.** Se o computador estiver com o **Caps Lock** ligado, o leitor manda o endereço com todas as letras invertidas (as maiúsculas viram minúsculas e o contrário). O Scanner reconhece isso, desfaz a troca — o endereço volta exatamente como está na etiqueta — e abre a tela do item com o aviso *"O leitor mandou o link com as letras invertidas (Caps Lock ligado?) e ele foi corrigido. Desligue o Caps Lock."* Se o endereço chegar **todo em maiúsculas** — o leitor configurado assim, ou o Caps Lock numa etiqueta que não tem nenhuma letra maiúscula no endereço (a de material, a de retalho, e a de localização cujo código não tem maiúscula) —, o Scanner acerta a parte do endereço que é do sistema (o caminho e os nomes dos campos) e abre a tela com o aviso *"O leitor mandou o link todo em maiúsculas (Caps Lock ligado ou leitor configurado assim). A tela abriu, mas confira o lote, a série ou o código, que podem não bater."* — nesse caso o código do lote, da série ou da localização fica como chegou, em maiúsculas: se o cadastro tiver letra minúscula nele, a linha do lote ou da série pode não aparecer destacada, e o Mapa pode avisar *"Etiqueta desatualizada: ⟨código lido⟩ → ⟨código cadastrado⟩. Reimprima."* sem que a etiqueta esteja velha. Em nenhum dos dois casos a correção abre algo de fora do Almoxarifado.

**O leitor USB em qualquer tela.** Não é preciso estar no Scanner: com o sistema aberto em qualquer tela (já com login feito), ler uma etiqueta abre a tela do item — material, lote, série, localização ou retalho —, desde que o cursor **não** esteja num campo de digitação. O sistema reconhece a leitura pelo jeito como o leitor digita: pelo menos 12 caracteres, cada um a no máximo 80 milésimos de segundo do anterior (muito mais rápido do que uma pessoa digita), começando por `http` e terminando com o Enter do leitor — depois do `http`, o leitor ainda pode fazer até três pausas de até meio segundo, inclusive antes do Enter (leitor sem fio ou com atraso no Enter). Vale a mesma segurança do Scanner (só telas do Almoxarifado abrem) e a mesma correção do Caps Lock, com os mesmos avisos. O Enter do leitor não aperta o botão que estiver selecionado na tela. Três situações em que a leitura **não** abre nada:

- **Cursor num campo** (de texto, número, data, lista ou caixa de busca): o endereço vai para o campo, letra por letra, e o Enter fica com o campo — como em qualquer teclado. É assim de propósito: campos como o **Confirmar endereço lido** da movimentação e da entrega, e o próprio campo **Leitor de QR** do Scanner, esperam a leitura ali dentro. Para abrir a etiqueta, clique num espaço vazio da página e leia de novo.
- **Cursor num formulário, ou uma janela aberta na tela**: com uma caixa de marcar ou um botão de formulário selecionado, ou com uma janela aberta, a tela não troca (o que está sendo preenchido se perderia). Aparece *"Leitura do QR não aberta: há um formulário ou uma janela aberta nesta tela. Se a leitura era para um campo, clique nele e leia de novo."*
- **QR que não é etiqueta do almoxarifado** (ou leitor com o teclado configurado errado, que troca os sinais do endereço): nada abre, e aparece *"O leitor leu um QR que não é etiqueta do almoxarifado (ou o leitor está com o teclado configurado errado) — por segurança, nada foi aberto."*

Na tela de login o leitor não abre nada. Leitor configurado para terminar com Tab em vez de Enter não abre a etiqueta (nem no Scanner): use o Enter no fim, o padrão de fábrica.

**Requisitos do leitor USB:** leitor **2D** (o de laser 1D não lê QR), no modo **teclado USB** com **Enter no fim** (o padrão de fábrica da maioria) e configurado para o teclado **ABNT2** — com outro leiaute, os sinais `/ : ? & =` do endereço saem trocados e a leitura não abre nada.

**Sem câmera, o fluxo não morre.** Se a permissão for negada, ou o aparelho/navegador não oferecer câmera, a tela mostra **Câmera indisponível**, com instrução para liberar a permissão *"…ou use o campo do leitor acima."* — o campo **Leitor de QR** continua lá, para o leitor USB ou para colar o link.

**Requisito técnico:** o acesso à câmera só funciona quando o sistema é acessado por **HTTPS** (ou em `localhost`). Por HTTP puro, a tela cai direto em "Câmera indisponível" — a colagem manual continua disponível.

---

## 5. Perfis e permissões

### 5.1 A regra das duas camadas

O acesso ao módulo funciona em **duas camadas independentes**, e é preciso as duas para trabalhar:

| Camada | Responde | Onde se define |
|---|---|---|
| **Acesso ao módulo** | *Você pode **abrir** as telas do Almoxarifado?* | no cadastro do usuário / grupos de permissão, como para qualquer outro módulo |
| **Perfil no almoxarifado** | *Você pode **fazer** esta operação?* | Almoxarifado → Configurações → aba "Perfis de Acesso" |

A própria tela resume: *"Ter acesso ao módulo (no cadastro de usuário) permite abrir as telas; o perfil abaixo é o que permite agir."*

Quem não tem acesso ao módulo nem chega às telas — a tentativa é recusada com *"Acesso negado ao módulo"*, e fica registrada como tentativa de acesso negado. Quem tem acesso ao módulo mas não tem o perfil necessário abre a tela, vê os dados, e é recusado na ação:

> *"Sem permissão para esta operação"*

Na tela, isso aparece traduzido, dizendo o que faltou e qual é o seu perfil — por exemplo: *"Sem permissão para movimentar estoque — seu perfil é Produção. Solicite acesso a um administrador."*

### 5.2 Quem decide é sempre o servidor

Este ponto é importante para quem apresenta o sistema: **a autorização é decidida no servidor, em toda operação, sem exceção.** A interface consulta as suas permissões apenas para poder avisar antes — evitar que alguém preencha as sete seções do cadastro de material e só descubra no Salvar que não podia. É conveniência de tela, não a trava.

Consequência prática, e deliberada: se essa consulta de conveniência falhar (queda de rede, por exemplo), a tela **libera** os botões em vez de escondê-los — falhar fechado esconderia ações de quem tem direito a elas por causa de um problema de rede. O bloqueio real continua acontecendo no servidor, e a operação é recusada com a mensagem acima. Pelo mesmo motivo, na maior parte das telas **o botão continua visível** e a recusa acontece no clique, com a explicação: assim quem não tem permissão descobre *que a função existe* e a quem pedir.

### 5.2b Ler uma regra de acesso exige o mesmo que mudá-la

Há um caso em que "consultar" e "alterar" são a mesma coisa do ponto de vista de segurança: a **lista de materiais que cada setor pode requisitar** (é ela que monta o **catálogo por setor** da tela de requisição, ver 7.4). Ela não é dado de estoque — é controle de acesso, e saber o que ela contém é meio caminho para contorná-la. Por isso **tanto consultar quanto alterar essa lista exigem administrador do Almoxarifado ou super administrador**; qualquer outro perfil, inclusive Almoxarife e Gestor, recebe:

> *"Acesso restrito — administrador do Almoxarifado ou Super Administrador"*

É exatamente a mesma exigência e a mesma mensagem nos dois casos. Na prática isso não muda nada para quem opera: a única tela que mostra essa lista é a aba administrativa de **Configurações do Almoxarifado**, que já é restrita a administradores.

### 5.2c Configurações: quem abre e quem grava

A tela **Configurações do Almoxarifado** abre para o Super Administrador, para o administrador do módulo Almoxarifado, para quem tem o perfil **Administrador** do almoxarifado e também para o **administrador do sistema**. Gravar é outra regra, decidida no servidor aba por aba:

| Aba | Super Administrador, administrador do módulo, perfil Administrador | Administrador do sistema sem nenhum dos três |
|---|---|---|
| Estoques mínimos, Setores, Localizações, Liberação por valor | lê e grava | **lê, não grava** |
| Alertas de estoque, Regras de aprovação, Configurações gerais | lê e grava | **nem lê** |
| Motivos de movimentação, Materiais por setor, Perfis de acesso, o bloco Almoxarifados (dentro de Setores) | lê e grava | lê e grava |
| Famílias, Categorias, Tipos de material (o cadastro é do Compras) | **lê, não grava** | **lê, não grava** |

Para o administrador do sistema, a tela segue essa regra: nas abas que ele só lê, os dados aparecem sem os botões de cadastrar, editar, mover, excluir, inativar, reativar e salvar (em **Estoques mínimos** e **Liberação por valor**, os campos aparecem com os valores gravados e não aceitam digitação; o filtro de materiais e a busca de usuário funcionam), com a frase no topo:

> *"Somente leitura — ⟨o quê⟩ é do Administrador do almoxarifado ou do Super Administrador; peça a um deles."*

em que ⟨o quê⟩ é *"mudar estoque mínimo, estoque máximo, ponto de pedido e prazo de reposição"*, *"cadastrar, editar e inativar setores e áreas"*, *"cadastrar, editar, mover e excluir localizações"* ou *"mudar a liberação por valor e os aprovadores"*. Em **Localizações**, *Etiqueta*, *Etiquetas* e *Ver Mapa de Áreas* continuam (não gravam nada). Nas três que ele não lê, a aba mostra só:

> *"Restrito — ⟨ver e mudar os alertas de estoque | ver e mudar as regras de aprovação | ver e mudar as configurações gerais do almoxarifado⟩ é do Administrador do almoxarifado ou do Super Administrador; peça a um deles."*

No **Mapa de Áreas**, *Editar Posições* (e, sem localização cadastrada, *Cadastrar localizações*) só aparece para quem grava. No cadastro de material sem família ou sem localização cadastrada, a dica de localização *"— cadastre em Configurações → Localizações"* só aparece para quem grava (a de família, no Compras, aponta *Compras → Famílias*); os outros veem *"— solicite a um administrador"*. Quem decide continua sendo o servidor: pela API, qualquer gravação dessas abas feita por quem não grava responde *"Acesso restrito — administrador do Almoxarifado ou Super Administrador"*.

Quem perde o perfil **Administrador** do almoxarifado com a sessão aberta continua vendo a tela como Administrador até o sistema reler as permissões dele — ao **recarregar a página**, ao salvar algo em *Minha Conta*, ou quando a tela relê as permissões sozinha (ao entrar num módulo, com no máximo 5 minutos entre uma leitura e outra) — e, até lá, o servidor recusa cada gravação com a mesma frase. Depois da leitura, a sessão passa a guardar o que o servidor disse (o perfil do almoxarifado, o da frota, o papel, o Super Administrador e os módulos que a pessoa administra) e a tela segue o perfil novo, sem voltar ao antigo; o mesmo vale para quem ganhou um perfil.

### 5.2d Quem vê o cadastro e as permissões de um usuário

O cadastro de um usuário (o papel, se é administrador do sistema, os módulos que administra) e o mapa das permissões dele (grupos, permissão por módulo e por ação, o perfil no almoxarifado e na frota) são vistos **pela própria pessoa** — é com eles que o sistema monta o menu e as telas dela — e **por quem gerencia usuários** (super administrador e administrador do sistema). Qualquer outra pessoa, inclusive o administrador de um módulo, recebe:

> *"Acesso negado — apenas o próprio usuário ou administradores do sistema"*

— também quando o usuário procurado não existe, para que a recusa não revele quem existe. A **lista** de usuários continua disponível a quem precisa escolher alguém (por exemplo, os aprovadores em **Configurações → Liberação por valor** e **Regras de aprovação**), mas, para quem não gerencia usuários, ela traz só o nome, o e-mail e se o usuário está ativo.

As listas que alimentam os seletores de **Responsável** (propostas, projetos, oportunidades, atividades, OS, o filtro do painel inicial) seguem a mesma ideia: quem gerencia usuários recebe o cadastro completo de cada pessoa listada; os outros recebem só o nome, o cargo, o e-mail e se está ativo — é o que os seletores mostram ("Nome - Cargo"). **Quem aparece** em cada seletor não depende disso: são os usuários ativos com acesso ao módulo (direto ou por grupo) e os administradores do sistema; quem não tem o papel de administrador vê só os do próprio setor (sem diferença de maiúsculas e espaços).

As listas de **clientes** e de **projetos** que alimentam os seletores do Almoxarifado — o **Proprietário** do material (2.8), o destino da
reserva, o projeto da movimentação e da sobra — vêm do cadastro do Comercial e são as mesmas da ordem de serviço da Fábrica. Elas são
entregues a quem tem acesso a **pelo menos um** de três módulos: **Comercial**, **Almoxarifado** ou **Operacional**, pela mesma regra que
decide se a pessoa abre as telas desses módulos. Quem não tem nenhum dos três (por exemplo, só o Compras ou só a Engenharia / Projetos)
recebe *"Acesso negado ao módulo"*, e a tentativa fica registrada como acesso negado a *Comercial ou Almoxarifado ou Operacional*. Nenhuma
tela de outro módulo usa essas listas.

Quando uma dessas listas **volta recusada** — por exemplo, a pessoa perdeu os três módulos com a tela aberta —, cada seletor que ela alimenta
continua com as opções que não dependem dela (*"—"*, *"GMP (estoque próprio)"*) e mostra o motivo logo abaixo: *"Sem acesso à lista de
clientes: Acesso negado ao módulo. Recarregue a página para conferir suas permissões."* (com *"projetos"* na lista de projetos; no filtro de
projetos das Reservas, a frase fica logo abaixo da barra de filtros). Em qualquer outra falha (banco ocupado, rede), a frase é *"Não foi
possível carregar a lista de clientes. Recarregue a página para tentar de novo."*. Isso **avisa, não bloqueia**: o resto da tela funciona. Um
seletor que já tem um valor que não está na lista — a transferência de uma reserva que já aponta para um projeto ou cliente, o material que
já tem dono — mostra esse valor como *"Projeto #⟨número⟩ — fora da lista"* (ou *"Cliente #⟨número⟩ — fora da lista"*), marcado: é ele que vai
ser gravado se nada mudar, e escolher *"—"* (ou *"GMP (estoque próprio)"*) o tira.

**Banco ocupado.** Quando o servidor responde que o banco está ocupado (ou ainda iniciando), a tela espera o tempo que ele pede e tenta de
novo, até 3 vezes; depois, desiste com *"Banco de dados não está disponível. Tente recarregar a página."*. Duas leituras ao mesmo endereço
com **filtros diferentes** (a busca com outro termo, a lista com outro filtro) esperam e repetem **cada uma**; a **mesma** leitura pedida de
novo enquanto a primeira espera aproveita a repetição dela (o servidor recebe um pedido só). Uma **gravação** (salvar, apagar) pedida de novo
ao mesmo endereço enquanto a primeira espera é recusada na hora — para não gravar duas vezes. A repetição vai sempre com o login de quem está
na tela naquele momento.

**A localização dos clientes** do Comercial sai de dois jeitos. O **ponto do cliente no mapa** dos **Custos de viagem** e da prévia da
rota vem sempre do servidor: para o cliente com endereço completo, de um serviço de mapas da internet, que tem **5 segundos** para
responder; se ele não responder a tempo, responder com erro ou não achar o endereço — e para o cliente sem endereço —, vale a **cidade**. O
ponto que o serviço devolve fica **guardado no cadastro do cliente**: enquanto o endereço, a cidade e o estado do cadastro não mudarem, as
próximas aberturas usam o ponto guardado, sem consultar o serviço de novo; mudar qualquer um dos três (pela edição do cliente ou por qualquer
outro caminho) faz a próxima abertura consultar de novo — e só o último ponto guardado é lembrado. Uma consulta que falhou não guarda nada (a
próxima abertura tenta de novo), e um ponto impossível (latitude fora de −90 a 90 ou longitude fora de −180 a 180) vale só naquela abertura.
O ponto é guardado depois de a tela recebê-lo, e só se o endereço, a cidade e o estado ainda forem os consultados; ele não muda a data de
alteração do cliente e não aparece na lista de clientes nem na ficha do cliente. Se
o servidor não der o ponto (sem acesso, rede caída), a prévia da rota deixa o cliente fora do mapa e da rota e mostra *"(sem localização no
mapa)"* ao lado do nome na legenda; o *"Total: N ponto(s) na rota"* conta a origem e os clientes localizados. A **rota** (a distância e o custo sugerido), os **clientes
próximos**, o **valor recomendado da visita** e os mapas do Comercial usam sempre a **cidade**: de uma lista de 345 cidades, comparando o nome
sem diferença de maiúsculas, acento ou espaço nas pontas (*"SAO BERNARDO DO CAMPO"* é *"São Bernardo do Campo"*), e só se a cidade for **do
estado do cliente** (um cliente de *Rio Claro / RJ* não é localizado em Rio Claro de SP); se a cidade não estiver na lista, vale o **centro do
estado**; sem cidade nem estado, o centro do Brasil. A distância da rota e da visita é contada a partir de São Bernardo do Campo. Nos
**clientes próximos**, dois clientes na **mesma cidade** (o nome comparado sem maiúsculas, acento ou espaço nas pontas, e o mesmo estado)
ficam a **5 km** um do outro quando os endereços são diferentes e a **2 km** quando um deles não tem endereço ou o endereço é o mesmo.

**Editar um custo de viagem.** Abrir um custo gravado para editar **não troca** nenhum valor: a rota é recalculada e aparece no quadro como
sugestão (distância, tempo, custo sugerido e o detalhamento), com a frase *"Sugestão recalculada agora — os valores gravados foram
mantidos. Clique em Aplicar Valores Sugeridos para usá-la."*; clicar **Atualizar** sem mexer grava os mesmos valores. Ao abrir, o modal da
passagem aérea não aparece (o quadro mostra *"Esta viagem requer passagem aérea devido à distância superior a 600km"* quando for o caso).
**Aplicar Valores Sugeridos** troca a distância, o tempo, o custo sugerido e os quatro custos pelos da rota (e, numa rota aérea, conta como a
escolha da passagem para aquela distância). Mudar um campo que entra no cálculo — o cliente, a cidade, o estado, o tipo, o número de pessoas,
a data de ida ou de volta — faz a edição se comportar como um custo novo daí em diante: o recálculo preenche os campos, e o modal da
passagem aérea volta a valer.

**A lista e o histórico dos custos.** O filtro **Tipo de viagem** da lista (*"Ida"*, *"Volta"*, *"Ida e Volta"*) mostra só os custos daquele
tipo, sem diferença de maiúsculas nem de espaço nas pontas; *"Todos os Tipos"* mostra todos. O **Histórico** de um custo (o ícone de
informação da linha) registra uma alteração a cada **Atualizar** que muda algum campo, com o valor de antes e o novo de cada campo que mudou.
Nos campos de valor — número de pessoas, distância, tempo estimado, transporte, hospedagem, alimentação, outros, total e custo sugerido — a
comparação é pelo **número**: *"350"*, *"350.00"* e *" 350 "* são o mesmo valor, vazio vale zero, e qualquer diferença de valor, por menor
que seja, é registrada; um texto que não é número compara como texto. Se nenhum campo mudou, nada é registrado. O resumo do servidor soma o
custo de ida, de volta e de ida e volta pelo tipo, sem diferença de maiúsculas nem de espaço nas pontas. Um custo gravado sem tipo (só pela
integração — a tela sempre manda o tipo) fica como **ida e volta**; o tipo é gravado sem espaço nas pontas.

**A busca da lista dos custos.** O campo *"Buscar viagem por código, cliente ou destino..."* procura o texto digitado (sem os espaços das
pontas) no **código da visita**, na **razão social** e no **nome fantasia** do cliente da viagem — o principal e os demais clientes da
viagem —, no **destino** e na **cidade do destino**. A lista é pedida de novo **300 milissegundos depois** de a pessoa parar de digitar; o
mesmo vale para os filtros **Distância mínima/máxima** e **Valor mínimo/máximo** de **Mais Filtros** (aplicados sobre a lista que o
servidor devolveu, de até 500 custos) e para o cliente escolhido numa sugestão. Escolher a sugestão filtra pelos custos daquele cliente
(o texto deixa de valer); apagar o texto volta à lista sem filtro; **Limpar Filtros** apaga todos e pede a lista de novo. Os outros filtros
(datas, status, tipo, ordenação) pedem a lista na hora. Só a resposta do último pedido aparece: a de um pedido anterior que chegue depois é
descartada.

**Os valores da rota no formulário.** O preenchimento automático, o botão **Aplicar Valores Sugeridos** e o **Aceitar e Continuar com
Passagem Aérea** preenchem os mesmos campos: na viagem de carro, transporte = combustível + pedágio, hospedagem, alimentação e outros = o
estacionamento; na aérea, transporte = passagem + taxa de embarque (R$ 75 por pessoa), hospedagem, alimentação e outros = R$ 0,00. A soma dos
quatro é o custo sugerido. Uma resposta de cálculo que chega depois de uma mudança mais nova (ou depois de fechar o formulário) é
descartada.

**O cliente da viagem.** Num custo novo, o cliente escolhido entra na viagem e tem as **regras de visita** verificadas na hora; trocar de
cliente troca as duas coisas. Clicar **Salvar** antes de as regras do cliente chegarem mostra *"Aguarde a verificação das regras do cliente
antes de salvar."* e não grava nada — isso **bloqueia** só até a verificação terminar.

A **busca do topo** (**Ctrl+K**, em qualquer módulo) procura clientes, projetos, propostas, atividades e produtos — todos levam a telas do
**Comercial**, e cada resultado só aparece a quem pode abrir a tela dele. Quem não tem acesso ao Comercial (pela mesma regra que decide se a
tela do Comercial abre) vê a busca abrir com o campo desligado e a frase *"A busca do topo procura clientes, projetos, propostas, atividades e
produtos do Comercial, e você não tem acesso ao Comercial."*; **Esc**, o **X** ou o clique fora fecham. Se as permissões que a tela guarda já
venceram (elas valem 5 minutos), a busca as lê de novo ao abrir e decide quando chegam — se a leitura falhar, ela busca normalmente e o
servidor só devolve o que a pessoa pode ver. A busca começa com 2 letras (*"Digite pelo menos 2 caracteres para buscar"*), espera a pessoa
parar de digitar e mostra **só a resposta do último termo** digitado (sem os espaços das pontas, com a mesma regra de maiúsculas das listas, abaixo); quando não consegue buscar (banco ocupado, rede), diz *"Não foi
possível buscar agora. Tente de novo em instantes."* — e, quando busca e não acha, *"Nenhum resultado encontrado"*.

**As buscas e os filtros das listas do Comercial.** O cadastro grava os nomes em **maiúsculas** (*"SÃO JOSÉ USINAGEM"*). As buscas de
texto — a da lista de **Clientes** (razão social, nome fantasia, CNPJ), a da lista de **Propostas** (número, título, razão social e nome
fantasia do cliente), a das **Ordens de Serviço** do Comercial (número da OS, descrição, cliente, número da proposta), a dos **produtos de
uma família**, a da **busca do topo** e a dos **Custos de viagem** — ignoram os espaços das pontas e acham o texto em qualquer combinação de
maiúsculas e minúsculas, **inclusive nas letras acentuadas**: *"são"*, *"São"* e *"SÃO"* acham *"SÃO JOSÉ"* e também um cadastro antigo
gravado em minúsculas; um texto colado de outro programa (que às vezes traz o acento separado da letra) vale como o digitado. Duas exceções, por como o banco compara: **o acento conta** (*"sao"* não acha *"SÃO"*), e um cadastro antigo com
letras acentuadas maiúsculas e minúsculas misturadas (*"Ótica Paixão"*) só é achado digitando com a mesma grafia. Uma busca só de espaços
não filtra. Os caracteres *%* e *_* na busca valem como "qualquer texto" e "qualquer letra". O filtro **Segmento** da lista de Clientes
mostra só os clientes daquele segmento — comparado sem diferença de maiúsculas (inclusive as acentuadas) nem de espaço nas pontas —, junto
com a busca de texto, se houver; *"Todos os segmentos"* mostra todos, e o **Exportar Excel** exporta a lista como está na tela. Cliente sem
segmento só aparece em *"Todos os segmentos"*. Ao trocar o filtro ou a busca depressa, a lista mostra só a resposta do último pedido. Nas
**Atividades**, o filtro *"Todos os responsáveis"* continua valendo depois de **Remover Lembrete**: a lista recarrega com as atividades e os
lembretes de todos. Ao cadastrar um cliente, um projeto, uma oportunidade, uma atividade ou uma proposta, a resposta é o registro como
ficou gravado (em maiúsculas, com os valores padrão que o sistema pôs); a da proposta traz o número que o sistema gravou — se o número
mandado já existir, o sistema grava o próximo livre e é esse que volta — e não traz os itens. Ao abrir um cliente para editar, o seletor
**Segmento** mostra a opção do segmento gravado, sem diferença de maiúsculas (*"COSMÉTICOS"* aparece como *"Cosméticos"*); um segmento
antigo que não é nenhuma das opções aparece como uma opção a mais, com o texto gravado; o cliente sem segmento mostra *"Selecione..."*.
Salvar sem mexer grava o mesmo segmento.

**As buscas e os filtros da Fábrica.** As buscas de texto da Fábrica seguem a mesma regra das do Comercial (os espaços das pontas não
contam; maiúsculas e minúsculas, inclusive acentuadas, são equivalentes; **o acento conta**; uma busca só de espaços não filtra): a das
**Ordens de Serviço** (número e descrição), a dos **Colaboradores** (nome, matrícula e CPF), a dos **Equipamentos** (nome, código e
modelo), a das **Ordens de Produção** (número, descrição e código do produto, número da OS e razão social do cliente) e a das **Máquinas**
(código, nome, setor e centro de trabalho). O filtro **Prioridade** das Ordens de Serviço (e o das OS do Comercial) mostra as OS daquela
prioridade, comparada sem diferença de maiúsculas nem de espaço nas pontas; ao trocar os filtros depressa, a lista mostra só a resposta do
último pedido. Ao abrir uma OS para editar pelo lápis da lista, os seletores **Tipo** e **Prioridade** mostram a opção gravada (o sistema
grava *"ALTA"*, *"MANUTENCAO"*; a tela mostra *"Alta"*, *"Manutenção"*); um valor antigo que não é nenhuma das opções aparece como uma opção
a mais. O **kanban da Produção** mostra os itens das OS que não estão concluídas, canceladas nem encerradas (o status comparado sem
diferença de maiúsculas; a OS sem status aparece), na ordem: prioridade **Urgente**, **Alta**, **Normal**, as demais; dentro dela, a data
prevista e o item. O **Painel da produção** guarda os números por 30 segundos no servidor (e 45 no navegador); o botão **Atualizar** pede
os números de agora, e a primeira abertura depois de qualquer registro da produção (uma parada, um apontamento, uma OP) também. Em
**Paradas**, o quadro *"Paradas em andamento"* mostra todas as paradas abertas; o histórico abaixo mostra as mais recentes. Nas
**Atividades** e nas **Horas Extras** da Fábrica, a caixa de busca filtra a lista já carregada — o colaborador, o tipo, a descrição e a OS
nas atividades; o colaborador e o tipo nas horas extras —, com a mesma regra de maiúsculas, sem pedir a lista de novo.

**O último filtro vale, e o dia é o de Brasília, na Fábrica.** Nas listas da Fábrica — Ordens de Serviço, Ordens de Produção, Máquinas,
Colaboradores (também na recarga automática a cada 30 segundos), Equipamentos, Presença, Atividades e Horas Extras — trocar os filtros
depressa mostra só a resposta do último pedido; a de um filtro anterior que chegue depois, o aviso de erro dela e o fim do *carregando*
dela não aparecem. Nos **Relatórios da produção**, trocar de aba mostra a aba nova vazia até os números dela chegarem. Os dias da Fábrica
são os do horário de Brasília (seção 22.5): os filtros de data de Apontamentos e Paradas, os três relatórios (o padrão é do dia 1 do mês
até hoje; a coluna *dia* da Produção), o **Painel da produção** (*produção hoje*, *paradas hoje*, as OPs *atrasadas* — prazo antes de
hoje —, as *concluídas no mês* e a disponibilidade de hoje) e o *presente hoje* dos **Colaboradores** (a presença lançada para hoje deixa o
colaborador *"Disponível"* ou *"Parado"*; sem ela, *"Ausente"*). Os formulários de **Presença**, **Hora extra**, **Ordem de serviço**
(também a aberta pelo Comercial a partir de uma proposta), **Ordem de produção** e **Atividade** vêm com a data de hoje (a atividade, com a
hora de agora), e a ordem de produção criada sem data planejada recebe a de hoje. A coluna *Data* da Presença e das Horas Extras mostra o
dia lançado. Em **Atividades**, o botão **Finalizar** conclui a atividade com a hora de agora; não há edição de atividade pela tela, e salvar
uma atividade (pelas integrações) muda só os campos enviados — a concluída não volta a *em andamento* nem perde o fim e as horas reais.
Em **Colaboradores**, o seletor *Setor* oferece todos os setores que a tela já mostrou (não encolhe ao filtrar), e o filtro
*Trabalho* filtra a lista na tela, sem pedir de novo.

### 5.2e Usuário desativado ou excluído

O sistema relê o cadastro de quem está usando a cada ação. Usuário **desativado ou excluído** — mesmo com a sessão ainda aberta — tem a ação seguinte recusada com

> *"Sessão encerrada — o usuário foi desativado ou removido"*

e a tela volta ao login, com o aviso *"Sessão encerrada — o seu usuário foi desativado ou removido. Fale com o administrador do sistema."*. Ele só volta a entrar depois de reativado; até lá, o login responde *"Email ou senha inválidos"* (a mesma frase da senha errada, para não revelar quem existe). Se a releitura do cadastro falhar porque o banco está ocupado, a ação responde *"Banco temporariamente ocupado. Tente novamente em alguns segundos."* e a tela tenta de novo sozinha — ninguém é desconectado nem ganha ou perde poder por isso.

O **chat em tempo real** segue a mesma regra. No instante em que o usuário é desativado (pelo botão de inativar da lista ou pela caixa *Usuário ativo* do formulário) ou excluído, a conexão de chat dele recebe o aviso de sessão encerrada e cai, e a tela dele volta ao login com o aviso acima — sem ele clicar em nada. Uma conexão nova do chat com a sessão antiga é recusada com *"Sessão encerrada — o usuário foi desativado ou removido"*, e entrar numa conversa ou "digitar" também relê o cadastro. Reativado, ele entra de novo e encontra as conversas com o histórico. Se o banco estiver ocupado na hora de conectar, o chat conecta assim mesmo — o conteúdo das conversas continua atrás da releitura feita ao entrar nelas. Se a conexão cair por qualquer outro motivo, o chat reconecta sozinho e volta a receber na conversa aberta.

Ao **sair**, o chat é fechado junto: quem entrar depois no mesmo navegador abre o seu, sem herdar o de quem saiu.

Ninguém se desativa: tanto o botão de inativar quanto o formulário recusam desativar o próprio usuário com *"Não é possível desativar o próprio usuário"*.

*Ativo* aceita só **sim ou não**: `1`, `true`, `"1"` ou `"true"` é ativo; `0`, `false`, `"0"` ou `"false"` é inativo. Qualquer outro valor é recusado sem gravar nada com

> *"Ativo inválido: envie 1 (ativo) ou 0 (inativo)"*

— ao **criar**, ao **editar** e no botão de **inativar/reativar**. Criar sem informar se o usuário está ativo — ou com o campo vazio — o cria **ativo**. Editar sem informar, com o campo vazio ou nulo, ou com **o mesmo valor que já está gravado** mantém o que estava (e não conta como desativá-lo): o formulário devolve o valor que leu, e salvá-lo sem mexer na caixa *Usuário ativo* nunca muda nem recusa o *ativo* — inclusive de um usuário antigo gravado com um valor fora de sim ou não, que continua como estava (e, se o valor não é 1, continua sem entrar até a caixa ser marcada ou o usuário ser reativado). O botão de inativar exige o valor: sem ele, a recusa acima. A tela sempre manda 1 ou 0 no botão.

O que a desativação **não** alcança: os **links de fotos, avatares e anexos** já gerados abrem até vencer (de 15 minutos a 25 horas, conforme o tipo) — eles não consultam a sessão; a pessoa desativada não consegue link novo. E algumas telas que baixam arquivo por um caminho próprio recebem a recusa do servidor sem voltar ao login naquele clique; o clique seguinte volta.

### 5.2f Quem gerencia grupos, permissões e logs

As abas **Permissões** e **Logs** de **Admin**, e a gravação dos módulos de um usuário no formulário de usuário, são de **quem gerencia
usuários** — a mesma régua do cadastro de usuários: o **super administrador** (qualquer que seja o papel dele) e quem tem o papel de
**administrador** (escrito com qualquer combinação de maiúsculas e minúsculas, sem espaços em volta). Quem gerencia usuários cria, edita e
exclui grupos, coloca e tira pessoas dos grupos, liga e desliga módulos num grupo ou direto num usuário, e lê os logs de auditoria.

Para os demais — inclusive o administrador de um módulo, mesmo o da Administração, e o perfil Administrador do almoxarifado — gravar uma
permissão é recusado com

> *"Apenas administradores podem gerenciar permissões"*

as outras ações de grupos e permissões com

> *"Acesso negado"*

e os logs com

> *"Acesso negado. Apenas administradores podem visualizar logs."*

— sem mudar nada. Cada pessoa continua podendo ler as **próprias** permissões (é com elas que o sistema monta o menu dela).

A consulta dos logs pela integração aceita `limit` (quantas linhas; sem ele, 100) e `offset` (quantas pular; sem ele, 0), cada um um número
inteiro maior ou igual a zero escrito só com dígitos. Fora disso, a consulta é recusada com *"limit inválido. Use um número inteiro maior ou
igual a zero."* (ou *"offset inválido. Use um número inteiro maior ou igual a zero."*) — depois de conferir quem pede: quem não gerencia
usuários recebe a recusa de acesso acima. A tela de **Logs** não usa esses dois parâmetros.

Ao salvar um usuário no formulário, o sistema grava o cadastro, apaga os módulos marcados direto nele e grava os que estão marcados agora;
o usuário passa a entrar nos módulos novos e deixa de entrar nos desmarcados a partir da ação seguinte. Para um usuário com o papel
*admin* ou super administrador, o formulário não grava módulos (ele já entra em todos).

**Criar ordem de serviço** (pelo Operacional ou pela OS comercial) é liberado ao super administrador e a quem tem o papel de
administrador. Para os demais usuários, conforme a configuração do banco, a criação pode ser recusada com *"Erro ao verificar
permissões"*.

Duas ações seguem uma régua mais estreita, só o papel escrito exatamente *admin*: **excluir uma solicitação de aprovação** (o botão só
aparece para esse papel; os outros recebem *"Apenas administradores podem excluir solicitações de aprovação"*) e o **cadastro de
materiais de escritório da Engenharia** (*"Apenas admin"*).

### 5.2g O administrador padrão e o primeiro super administrador

O e-mail `admin@gmp.com.br` é o do **administrador padrão**. Só um **super administrador** pode dá-lo a alguém — ao criar um usuário
ou ao trocar o e-mail de um usuário que não o tinha. Para quem gerencia usuários sem ser super, a gravação é recusada, sem mudar nada, com

> *"O e-mail admin@gmp.com.br é reservado ao administrador padrão — só um Super Administrador pode atribuí-lo"*

A comparação ignora maiúsculas e espaços nas pontas. Editar o usuário que **já** tem esse e-mail, mantendo-o, segue normalmente.

**Ao ligar o servidor**, o sistema confere se existe **pelo menos um super administrador ativo**:

- **Existe** — nada muda: ninguém é promovido e nenhum administrador é criado. Isso vale inclusive se o administrador inicial tiver sido
  apagado ou tido o e-mail trocado — ele **não** volta sozinho.
- **Não existe** (um banco antigo, de antes da marca de super administrador, ou um banco editado diretamente) — o usuário com o e-mail
  `admin@gmp.com.br`, se existir, vira super administrador; se nem ele existir, o sistema cria o **administrador inicial** com o e-mail e
  a senha da configuração do servidor (ou do arquivo de credenciais gerado na primeira instalação).

**Recuperar o acesso quando ninguém sabe a senha de nenhum super administrador:** com o servidor parado, quem administra o banco marca os
super administradores como não super (ou inativos); ao ligar de novo, o sistema faz a recuperação acima. O último super administrador ativo
não pode ser desativado, rebaixado nem excluído (5.2h).

Ligar o servidor **nunca apaga** usuário — qualquer nome é aceito e permanece, e a lista de **Admin → Usuários** mostra todos.

### 5.2h Criar e editar usuário — o que o servidor confere

Além das regras de quem pode (5.2f, 5.2g), ao criar um usuário o servidor exige nome, e-mail e senha (*"Nome, email e senha são
obrigatórios"*) e senha de pelo menos 6 caracteres (*"Senha deve ter no mínimo 6 caracteres"*). O e-mail tem de ser **texto**: ao criar ou
ao editar, um e-mail enviado como número, lista ou outro formato — por uma integração; a tela sempre manda texto — é recusado sem gravar
nada, com

> *"E-mail inválido: envie o e-mail como texto"*

E-mail repetido é recusado com *"Email já cadastrado"* (ao criar) ou *"Email já cadastrado para outro usuário"* (ao editar).

A senha também tem de ser **texto**: ao criar, ou ao editar com uma senha nova, a senha enviada como número, lista ou outro formato é
recusada sem gravar nada, com

> *"Senha inválida: envie a senha como texto"*

Ao editar, a senha vazia (ou ausente) mantém a senha atual. O campo *ativo* segue 5.2e.

**O último super administrador ativo.** Rebaixar ou desativar o último super administrador ativo (o que entra no sistema) é recusado: pelo
formulário com *"Não é possível remover ou desativar o último Super Administrador ativo do sistema"*, pelo botão de inativar com *"Não é
possível desativar o último Super Administrador ativo do sistema"*, e a exclusão com *"Não é possível excluir o último Super Administrador
ativo do sistema"*. A conferência é feita no próprio instante da gravação: com dois super administradores, cada um rebaixando,
desativando ou excluindo o outro ao mesmo tempo, um dos dois é recusado e sempre sobra um. Um super administrador que esteja inativo não
conta como "o outro".

**Excluir usuário** (só o super administrador) transfere os registros do usuário para o destino escolhido (por padrão, quem exclui) e apaga
os dados pessoais dele (grupos, permissões, inscrições de aviso). No instante de gravar, o sistema confere de novo — e, se algo mudou
desde o clique, não transfere nem apaga nada: quem exclui deixou de ser super administrador ativo (*"Apenas Super Administradores podem
excluir usuários"*), o usuário já foi excluído (*"Usuário não encontrado"* — por exemplo, excluído em outra aba), ele é o último super
administrador ativo, ou o destino dos registros já não existe (*"Usuário de destino dos registros não encontrado"*). Ninguém exclui o
próprio usuário (*"Não é possível excluir o próprio usuário"*).

**Super administrador** só é dado ou tirado por um super administrador; para os demais, o campo é ignorado. Ele aceita só sim ou não
(`1`, `true`, `"1"`, `"true"` / `0`, `false`, `"0"`, `"false"`); ao criar sem o campo, o usuário nasce comum; ao editar sem o campo —
ou com ele vazio ou nulo —, mantém o que estava. Qualquer outro valor é recusado sem gravar nada com

> *"Super administrador inválido: envie 1 (sim) ou 0 (não)"*

### 5.3 Usuário sem perfil definido é tratado como chão de fábrica

O perfil de uma pessoa é resolvido nesta ordem:

1. superadministrador → **Administrador**;
2. administrador do módulo Almoxarifado (marcado no cadastro do usuário) → **Administrador**;
3. administrador do sistema → **Administrador**;
4. o perfil atribuído explicitamente na aba "Perfis de Acesso";
5. nada disso → **Produção**.

Ou seja: **usuário sem perfil definido não é "usuário sem acesso" — é Produção.** Ele já pode consultar, requisitar material e reservar, sem que ninguém tenha atribuído nada. O que ele **não** pode: movimentar estoque, cadastrar ou editar material, aprovar requisição, receber, inspecionar, inventariar ou configurar. A própria tela avisa: *"Quem não tem perfil definido entra como Produção — consulta e requisita, mas não movimenta estoque, não cadastra material e não aprova."*

Corolário que vale conhecer: o perfil **Consulta** nunca acontece por omissão — ele só existe se alguém o atribuir de propósito.

### 5.4 Os oito perfis

| Perfil | Em uma frase |
|---|---|
| **Administrador** | Acesso total, incluindo configurações do módulo |
| **Almoxarife** | Movimenta estoque, cadastra material, separa, entrega, aprova e inventaria — não ajusta saldo nem configura |
| **Gestor** | Ajusta saldo, aprova requisição e inventaria — não movimenta nem cadastra material |
| **Compras** | Consulta, recebe material e **registra a execução do encaminhamento** de uma não conformidade — inclusive a devolução ao fornecedor, que é a baixa do material (15b.4-ter). **Não cancela** o documento: quem é cobrado pela fila não a limpa (15b.4-quater) |
| **Engenharia** | Cadastra e edita material, requisita, reserva e **define o plano de inspeção** (as tolerâncias que ela mesma especifica) |
| **Produção** | Consulta, requisita e reserva material (é o padrão de quem não tem perfil definido) |
| **Qualidade** | Consulta, decide inspeção (aprova/reprova item recebido, libera vencimento de lote, muda situação de lote e de série), **define o plano de inspeção** — as características a medir e suas tolerâncias — e é quem **decide as não conformidades** (15b), pode **registrar a execução do encaminhamento** delas (15b.4-ter) e é quem **cancela** o documento cuja execução não se cumpre (15b.4-quater). Não movimenta estoque, não ajusta saldo nem cadastra material — mas as duas decisões de aceitação de uma não conformidade **liberam o material bloqueado sozinhas**, no clique da decisão, sem depender de ninguém com ajuste de estoque (15b.4-bis) |
| **Consulta** | Somente leitura |

A separação entre **Almoxarife** e **Gestor** é intencional e é o desenho de controle interno do módulo: quem **movimenta** o estoque não é quem **corrige** o saldo. O almoxarife lança entradas e saídas; o ajuste de inventário — o lançamento que faz o número bater sem que nada tenha entrado ou saído — pertence ao gestor.

### 5.5 A tabela completa de ação × perfil

| Ação | Administrador | Almoxarife | Compras | Produção | Engenharia | Gestor | Qualidade | Consulta |
|---|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|
| Visualizar | ● | ● | ● | ● | ● | ● | ● | ● |
| Criar material | ● | ● | – | – | ● | – | – | – |
| Editar material | ● | ● | – | – | ● | – | – | – |
| Movimentar estoque | ● | ● | – | – | – | – | – | – |
| Gerenciar ferramentas (emprestar, calibrar, bloquear...) | ● | ● | – | – | – | – | – | – |
| Entregar EPI — e ver a lista, as fichas, a verificação e a lista de colaboradores da entrega de EPI | ● | ● | – | – | – | – | – | – |
| Editar o texto do termo de responsabilidade (de ferramenta) | ● | – | – | – | – | – | – | – |
| Aprovar sucateamento (perna do almoxarifado) | ● | ● | – | – | – | – | – | – |
| Aprovar sucateamento (perna da gestão) | ● | – | – | – | – | ● | – | – |
| Ajustar estoque | ● | – | – | – | – | ● | – | – |
| Ajustar material de cliente | ● | – | – | – | – | – | – | – |
| Remeter a terceiro | ● | ● | – | – | – | – | – | – |
| Aprovar requisição | ● | ● | – | – | – | ● | – | – |
| Separar / emitir (inclui devolver à prateleira o que está na caixa) | ● | ● | – | – | – | – | – | – |
| Conferir separação (segunda conferência da caixa) | ● | ● | – | – | – | – | – | – |
| Requisitar | ● | ● | – | ● | ● | – | – | – |
| Receber material | ● | ● | ● | – | – | – | – | – |
| Autorizar recebimento acima do pedido | ● | – | ● | – | – | – | – | – |
| Inspecionar | ● | ● | – | – | – | – | ● | – |
| Gerenciar plano de inspeção (características a medir e tolerâncias) | ● | – | – | – | ● | – | ● | – |
| Registrar não conformidade | ● | ● | ● | – | – | – | ● | – |
| Decidir não conformidade (aceitar, devolver, sucatear…) | ● | – | – | – | – | – | ● | – |
| Registrar a execução do encaminhamento (confirmar que a devolução, a substituição, a análise ou o sucateamento foi cumprido) | ● | – | ● | – | – | – | ● | – |
| Cancelar não conformidade (encerrar a cobrança da execução de um documento decidido) | ● | – | – | – | – | – | ● | – |
| Reservar | ● | ● | – | ● | ● | – | – | – |
| Reservar para outra OS | ● | – | – | – | – | ● | – | – |
| Liberar a reserva de uma requisição que não foi você que pediu | ● | ● | – | – | – | – | – | – |
| Inventariar | ● | ● | – | – | – | ● | – | – |
| Gerenciar reposição e compras (sugestões, gerar/vincular/cancelar solicitação, verificar mínimos, contexto do material) | ● | – | ● | – | – | ● | – | – |
| Ver a central de alertas | ● | ● | ● | – | – | ● | – | – |
| Configurar o módulo | ● | – | – | – | – | – | – | – |

As leituras que essa tabela permite fazer, e que vale explicar a quem pergunta:

- **Gerenciar ferramentas é independente de movimentar estoque**, mesmo com os mesmos dois perfis
  hoje: ferramenta é patrimônio emprestável, não estoque (seção 21), e a permissão existe separada
  de propósito — dá para autorizar um perfil só para ferramentas, sem abrir movimentação de
  material, se um dia isso for pedido.
- **Entregar EPI e Gerenciar ferramentas valem também para LER o que tem assinatura.** A lista de entregas, a ficha de EPI (com o CPF
  mascarado, a matrícula e a imagem da assinatura) e a verificação não são do **Visualizar** de todos: só quem entrega as vê (21-bis.1). Do
  mesmo jeito, a lista de empréstimos de ferramenta, o termo de responsabilidade e a verificação dele são só de quem gerencia ferramentas
  (21.6). A lista de colaboradores (usada na entrega de EPI e no empréstimo) e a verificação da cadeia aceitam **uma das duas** permissões.
  Os relatórios **EPI por colaborador** e **Ferramentas emprestadas** seguem a mesma divisão (21d) — por isso o **Gestor**, que lê todos os
  outros relatórios de gestão, não os vê; e, fora dessas permissões, o histórico de movimentações não diz a quem um EPI foi entregue
  (21-bis.1) e a lista de ferramentas não diz com quem a ferramenta está (21.6).
- **Ajustar material de cliente é mais restrito que ajustar o estoque próprio.** O Gestor acerta o saldo da GMP — pela conclusão da conferência de inventário com ajuste (13) e pelo estorno de um ajuste errado (6.10); lançar um Ajuste em Movimentações pede também **Movimentar estoque**, que o Gestor não tem —; **apenas o Administrador** ajusta o saldo de material que pertence a um cliente — e só ele **estorna** um ajuste desse material, porque o estorno desfaz o ajuste no saldo (16.8), e só ele **troca o dono** de um material que já se movimentou, porque a troca leva o saldo e o histórico de um dono para o outro (16.2). O motivo é direto: aquele número é o que o cliente vai conferir e cobrar.
- **Reservar para outra OS** é separado de **Reservar**. Qualquer requisitante reserva material para a própria ordem; transferir uma reserva de uma OS para outra é decisão de priorização, e fica com o Administrador e o Gestor. A reserva que nasceu de uma **requisição** não se transfere — ela pertence à requisição (9.5).
- **Liberar a reserva de uma requisição** exige, além de **Reservar**, ser **quem pediu a requisição** — e só antes de a separação começar — ou ter esta permissão própria, que é do **Administrador** e do **Almoxarife** (9.6). É a única regra do módulo que olha **quem é a pessoa**, e não só o perfil: o perfil Produção reserva e libera as reservas manuais, mas não solta o material que foi separado para a requisição de outra pessoa. O **Gestor** não a tem porque não tem **Reservar** (a rota de liberar exige as duas); ele solta tudo de uma requisição pelo **Encerrar Requisição**.
- **Inspecionar** é o que autoriza aprovar, reprovar e liberar material da quarentena, e também mudar a situação de um lote ou de uma série, e liberar vencimento. Pertence ao Administrador, ao Almoxarife e ao **Qualidade**.
- **Gerenciar plano de inspeção** é o que autoriza cadastrar, editar e desativar as características a medir de um material, com o valor nominal e a tolerância (15.2.1). Pertence ao Administrador, ao **Qualidade** e à **Engenharia** — quem especifica tolerância. **Ler** o plano é liberado a qualquer usuário do módulo, porque quem inspeciona precisa saber o que medir. É permissão **separada de Configurar** de propósito: *Configurar* é só do Administrador, e prendê-la ali deixaria a qualidade sem cadastrar o que ela mesma mede.
- **O perfil Qualidade tem seis ações, e todas são da mesma família: decidir qualidade.** Ele existe justamente para que a área de qualidade não precise pedir ao almoxarifado que decida por ela, nem receber um perfil largo. São elas: **Inspecionar** (aprovar, reprovar, liberar da quarentena, mudar situação de lote e de série, liberar vencimento); **Gerenciar plano de inspeção** (15.2.1), o cadastro das características a medir e das tolerâncias — não faria sentido a qualidade não poder cadastrar o que ela mesma vai medir; e as quatro da não conformidade, **Registrar não conformidade**, **Decidir não conformidade**, **Registrar a execução do encaminhamento** e **Cancelar não conformidade** (15b), sendo que **decidir** e **cancelar** são dele e do Administrador, e de mais ninguém. Fora dessas seis, ele é leitura. Consequência que quem for usá-lo precisa saber: **os botões "Bloquear Material" e "Desbloquear Material" da tela de Inspeções não são dele** — eles mexem em saldo e pertencem a **Ajustar estoque** (Administrador e Gestor). Clicando neles, o Qualidade recebe:
  > *Sem permissão para ajustar saldo de estoque — seu perfil é Qualidade. Solicite acesso a um administrador.*

  Bloquear material por decisão de qualidade continua acontecendo **dentro da inspeção** (reprovar o item recebido), que é o que ele pode.
- **Autorizar recebimento acima do pedido é separado de Receber material, e o Almoxarife não a tem.** Quem recebe a carga registra quanto chegou; autorizar que **entre mais do que o esperado — ou mais do que o saldo do pedido de compra** — é decisão de **Compras** ou do **Administrador** (14.1c e 14.2b). É o mesmo critério das duas assinaturas de sucateamento: quem executa não aprova a própria exceção. Consequência prática para quem usa: a caixa *"Autorizo o recebimento acima do pedido"* **não aparece** na tela do Almoxarife, e por isso a recusa que ele recebe nomeia quem resolve em vez de mandá-lo marcar algo. O **Gestor** não tem esta ação — e não teria como usá-la, porque ele não tem *Receber material* e não abre o recebimento.
- **Registrar a execução do encaminhamento é a única ação do módulo que Compras tem e o Almoxarife não.** Ela confirma que o que a não conformidade decidiu foi cumprido — e, no caso de *Devolver ao fornecedor*, é ela que **baixa o material** (15b.4-ter). **Compras está dentro** porque é quem fala com o fornecedor, agenda a coleta e emite os documentos comerciais: é quem sabe que o material saiu. **O Almoxarife está fora** porque quem opera o estoque não confirma sozinho a saída do material que a qualidade reprovou — é o mesmo critério de "quem recebe não julga o próprio recebimento", aplicado do lado da baixa. A **Qualidade** também pode registrar a execução, e isso não é contradição: ela decide e, quando é ela mesma que cuida do envio, confirma — o que a permissão separada garante é que **Compras consiga executar sem poder decidir**, e que o **Almoxarife não consiga nenhuma das duas coisas**.
- **Cancelar não conformidade é a terceira permissão dessa família, e ela é o espelho da de execução.** Encerrar a cobrança da execução de um documento decidido (15b.4-quater) pertence ao **Administrador** e à **Qualidade** — e **Compras está fora de propósito**, porque é ele quem a fila cobra, e quem é cobrado por uma pendência não deve poder apagá-la sem passar por quem respondeu pelo material. **Compras executa; não anula.** O **Almoxarife** continua fora das três. Cancelar também **não** é decidir: a decisão fica preservada, e é justamente por isso que as duas permissões são separadas — anular a cobrança e julgar o material são atos diferentes.
- **Conferir separação é separado de Separar / emitir**, mesmo com os mesmos dois perfis hoje: a conferência é a segunda pessoa olhando a caixa (10.3), e a permissão existe à parte para poder ser restringida sem mexer na separação. Ter a permissão não basta: **quem separou não confere**, e isso vale para o Administrador também — a barreira é por pessoa, não por perfil.
- **As duas aprovações de sucateamento são de balcões diferentes de propósito.** A perna do almoxarifado (Administrador, Almoxarife) e a perna da gestão (Administrador, Gestor) precisam **das duas assinaturas, de pessoas diferentes**, para uma baixa de sucata sair do estoque — e, embora o Administrador tenha as duas permissões, **a mesma pessoa nunca assina as duas pernas** (seção 20).

E duas que a tabela **não** mostra: **Inspecionar** cobre as decisões de qualidade, mas anexar o certificado do fornecedor a um lote pertence a **Receber material** — é o pessoal que recebe a carga que tem o documento em mãos. E **a central de alertas não é filtrada por perfil**: quem tem *Ver a central de alertas* vê o registro inteiro, inclusive os alertas de estoque parado e de estoque excessivo, que trazem o **valor em dinheiro** parado. É por isso que o perfil **Qualidade** não a recebe — os **seis** alertas que interessariam a ele (material reprovado, divergência de recebimento, lote sem certificado, fila de itens aguardando inspeção, **não conformidade aberta** e **execução pendente**) só ficam acessíveis quando a central souber filtrar por perfil. Os dois últimos são os que mudam o tamanho do problema: até eles, a exclusão custava à Qualidade apenas **visibilidade**; com eles, **a ação pertence justamente a quem não vê o cartão que a cobra**. O cartão *"Não conformidade aberta"* é visto por Administrador, Almoxarife, Gestor e Compras, e quem **decide** é Administrador e Qualidade. No cartão *"Execução pendente"* a torção é dupla e vale explicar: quem o vê é quem **executa** (Compras), e a única saída para o documento que **não pode** ser executado é **cancelá-lo**, o que é da Qualidade — que não vê o cartão. É por isso que o texto daquele aviso **nomeia a saída e diz de quem ela é** (15b.6-bis), em vez de só cobrar: sem essa linha, o destinatário ficaria com um cartão aceso e nenhuma porta. Na prática, a Qualidade acompanha as pendências pela tela **Não Conformidades** (15b), que é aberta a qualquer usuário do módulo e tem filtro por estado e por estado de execução; o que ela não recebe é o cartão e o e-mail. Esta é uma limitação conhecida e registrada, e a correção passa por a central saber filtrar por perfil — enquanto ela não souber, dar o cartão à Qualidade significaria dar também o valor em dinheiro do estoque parado.

### 5.6 Como se atribui um perfil

Em **Almoxarifado → Configurações → aba "Perfis de Acesso"** (acessível apenas a quem pode configurar o módulo). A tela lista os usuários com busca por nome ou e-mail, e três colunas: **Usuário**, **Perfil no almoxarifado** e **O que isso permite**. Basta escolher o perfil na lista da linha.

- Escolher um perfil confirma na hora: *"Perfil definido: Qualidade"* (com o nome do perfil escolhido).
- Deixar em **"Produção (padrão)"** remove o perfil explícito: *"Perfil removido — o usuário volta ao padrão (Produção)"*.
- Quem já é superadministrador, administrador do sistema ou administrador do módulo aparece com o selo **Administrador** e **sem lista de escolha** — atribuir outro perfil a essa pessoa não teria efeito, porque a condição de administrador tem precedência. A tela explica: *"Para dar um perfil específico, remova a condição de administrador no cadastro de usuário."*
- **"Administrador" não é uma das opções da lista**, e isso é deliberado. Administrador do módulo se define no **cadastro de usuário**, marcando o almoxarifado entre os módulos que a pessoa administra — é lá que essa condição vive. A própria tela avisa: *"Administrador do módulo não é oferecido aqui: define-se no cadastro de usuário, marcando o almoxarifado entre os módulos que a pessoa administra. Concedido por esta tela, seria apagado no próximo salvamento daquele cadastro."* Duas razões se somam: quem recebesse esse perfil por aqui passaria a **configurar o módulo e a promover outras pessoas**; e o salvamento seguinte daquele cadastro de usuário **apagaria** o perfil sozinho, sem avisar ninguém.

A mudança vale para as próximas ações da pessoa — pode levar alguns instantes para que ela deixe de ver os bloqueios antigos na tela dela.

### 5.7 O que fica registrado

Toda operação relevante do módulo grava uma trilha com **quem** (nome do usuário), **quando**, **o que** (a entidade e a ação), os **valores anteriores e novos** quando houve alteração, e a **justificativa** quando a operação exige uma.

São auditados: criação e **desativação** de material, e a edição — **inclusive a troca da foto**; **os cadastros do módulo — tipos de material, localizações, setores, famílias, categorias, centros de custo e almoxarifados — em criação, edição e exclusão**; **as configurações do módulo**, inclusive as que mudam regra de negócio (tolerância de inventário, parâmetros de alerta, alçada de liberação por valor); **a lista de materiais permitidos por setor**; aprovação, rejeição, confirmação, encerramento, **cancelamento e exclusão** de requisição; **todo o ciclo da conferência de inventário — abertura, cada contagem, cada recontagem, a conclusão e o cancelamento**; movimentação de estoque e estorno; reservas; lotes (mudança de situação, liberação de vencimento, certificado); séries (entrada, saída, bloqueio, estorno); recebimentos; inspeções; devoluções; materiais de clientes; remessas a terceiros; sobras e retalhos (geração e edição); sucateamentos (solicitação, cada aprovação, rejeição, cancelamento, destino e a compensação automática quando uma aprovação é desfeita); e **o perfil de acesso ao módulo — tanto conceder quanto retirar**.

Sobre esse último item, que é o ato mais sensível do módulo, vale o detalhe: **dar e tirar perfil deixam, cada um, uma linha própria na trilha.** Conceder ou trocar aparece como **Edição**; devolver alguém ao padrão (Produção) aparece como **Exclusão** — e, filtrando por essas ações na tela de Auditoria, as duas são encontradas. As duas linhas mostram o **de → para** completo: o perfil que havia antes, o que passou a valer, e a origem (explícito ou padrão). Retirar o perfil de alguém fica registrado **mesmo que a pessoa não tivesse perfil explícito nenhum** — o que se registra é o ato de mandar voltar ao padrão, não a diferença.

Duas notas de comportamento que evitam mal-entendido:

- **A auditoria nunca derruba a operação.** Se o registro do histórico falhar por algum motivo, a operação que o usuário pediu é concluída assim mesmo — perder o registro é ruim, recusar um recebimento válido por causa do registro seria pior.
- **Movimentação confirmada não se apaga.** Não existe "excluir lançamento". O único caminho para desfazer é o **estorno**, que exige motivo e cria um lançamento próprio — o engano fica visível no livro, junto com a correção.
- **Configuração registra só o que mudou, e o salvamento é tudo ou nada.** A tela de configurações envia todos os campos a cada salvamento; o histórico guarda **uma** linha por salvamento, contendo apenas os campos que de fato mudaram de valor. Salvar sem alterar nada não gera registro. E o salvamento é **indivisível**: os campos são gravados num único comando, então **ou todos são aplicados ou nenhum é**. Se o salvamento falhar, o aviso de erro descreve o estado real — nada foi alterado, e por isso não há registro a fazer.
- **Ato sem efeito não vira registro.** Excluir um cadastro do módulo (tipo de material, localização, setor, família) e desativar um material são **inativações**: a linha sai das listas e continua no banco. Clicar em Excluir de novo sobre algo que **já estava inativo** é aceito e responde normalmente — a tela permite isso de propósito, porque duas abas abertas ou um F5 são situações comuns —, mas **não gera nenhuma linha nova no histórico**, porque nada mudou. Consequência para quem audita: **uma linha de "Exclusão" na trilha significa sempre uma exclusão que teve efeito.** Repetir o clique não infla o histórico, e a diferença entre um item excluído uma vez e um item excluído três vezes não existe na trilha, porque também não existe no cadastro. Um item que **nunca existiu** é caso diferente e continua sendo recusado com aviso próprio.
- **Segredo nunca entra no histórico.** Senha de SMTP e chave de API aparecem como `(alterado)` — o registro diz que mudaram e quem mudou, nunca o valor. O endereço do webhook aparece sem os parâmetros (`(credenciais omitidas)`), porque é neles que costuma viajar o token.
- **Quem lê a trilha.** O histórico do módulo é restrito ao **Administrador** — o mesmo nível exigido para configurar o módulo. Quem tem esse nível lê a trilha inteira pela tela **Almoxarifado → Auditoria** (seção 5.8). Quem não tem não vê o item no menu, e, se chegar ao endereço da tela por outro caminho, recebe o aviso de falta de permissão — nunca uma tela vazia, que seria indistinguível de "não há registros". Na prática: um Gestor que conduziu um inventário **não** consegue ver o próprio registro; a leitura passa por quem administra o módulo.

### 5.8 A tela de Auditoria — como ler a trilha

**Almoxarifado → Auditoria** (visível apenas para quem pode configurar o módulo, ao lado de **Configurações**). É a tela que responde *"quem mexeu nisto, e quando?"*. Ela é **somente leitura**: não existe nenhuma forma, no sistema, de editar ou apagar uma linha do histórico.

**Os filtros.** Quatro seletores e duas datas, todos combináveis entre si:

| Filtro | O que traz |
|---|---|
| **Entidade** | O tipo de coisa que foi tocada — material, conferência, configuração, lote, requisição, e assim por diante |
| **Ação** | O que foi feito — Criação, Edição, Exclusão, e os demais atos |
| **Usuário** | Quem fez — uma opção por pessoa, com o nome que ela tinha no ato mais recente da trilha (quem mudou de nome aparece uma vez; filtrar por ela traz os atos com os dois nomes) |
| **Período** | Data inicial e data final |

As três primeiras listas **não são fixas**: elas são montadas a partir do que existe de fato no histórico. Um tipo de registro que ainda não aconteceu não aparece como opção — e um tipo novo aparece sozinho assim que a primeira linha dele for gravada.

**O período é inclusivo nos dois extremos, no horário de Brasília.** Filtrar de 10/03 a 10/03 traz o dia 10 inteiro, da meia-noite às 23h59 do horário local. Isso é mais importante do que parece: o sistema grava a hora em UTC, três horas à frente, então um ato das 21h30 fica gravado com a data do dia seguinte. O filtro converte a data antes de consultar — sem essa conversão, o fim de todo expediente desapareceria do filtro do próprio dia. Um aviso na própria tela repete essa regra abaixo dos filtros.

**Datas que o sistema recusa.** Duas verificações acontecem antes de qualquer busca, e as duas devolvem um aviso vermelho em vez de uma lista:

- Data que não existe no calendário (`2026-02-30`, `2026-04-31`, `2026-13-45`) ou fora do formato `AAAA-MM-DD`:
  > *Data inválida: use uma data real no formato AAAA-MM-DD*
- Data inicial posterior à data final:
  > *Período inválido: a data inicial é posterior à data final*

**A trilha não é o livro.** Toda movimentação de estoque (entrada, saída, ajuste, transferência, estorno, e as que nascem de requisição, devolução, recebimento, retalho e das outras telas) é registrada **primeiro no livro** e só depois na Auditoria. Se o registro na Auditoria falhar por um erro do banco, a movimentação **continua valendo** e a tela que a pediu responde sucesso: ela aparece no livro, no extrato do material e no saldo, com quem lançou e quando — só não aparece na Auditoria (perde-se o endereço de rede e o navegador de onde partiu). Para "quem lançou isto", o livro é a fonte; a Auditoria é o complemento.

O mesmo vale para os outros atos que gravam uma linha na Auditoria **depois** de feitos: aprovar, rejeitar, encerrar e copiar requisição; criar e editar regra de aprovação; criar recebimento, avançá-lo no fluxo (conferência, fiscal), autorizar o excedente na conferência e nos dados fiscais (a linha de cada item é gravada logo depois da quantidade dele) e processar a nota (a reserva para quem esperava o material nasce normalmente); cancelar solicitação de compra e gerar solicitações pelo estoque mínimo; abrir não conformidade; transferir reserva; assinar a entrega; reenviar aviso por e-mail; os atos de ferramenta (empréstimo, devolução, manutenção, calibração, ocorrência, bloqueio); mudar o status de série e de lote; cadastrar material; sucateamento (solicitar, aprovar, rejeitar, cancelar, registrar destino); gerar retalho e editar sobra; registrar devolução; regularizar movimentação; alterar estoques mínimos em lote (cada material ganha a sua linha, mesmo que a de outro falhe). Se a linha da Auditoria falhar por erro do banco, o ato **vale** e a tela responde sucesso — repetir não é preciso (e duplicaria). O ato continua registrado na própria tela dele, com quem e quando; só não aparece na Auditoria. Nenhuma decisão do sistema depende dessa linha: o estorno da nota sabe que o pedido de compra foi **fechado pelo sistema** por um registro gravado no próprio pedido, junto com o fechamento; e o relatório de fornecedor sabe que a **conferência foi finalizada** por um registro gravado no próprio recebimento, junto com o gesto.

Não vale para o que a Auditoria registra **antes** do ato (a série, o lote e o dono do material dentro de uma movimentação): ali, se a Auditoria falhar, o ato não acontece e a tela mostra o erro — repetir é o certo.

A razão de as duas recusarem em vez de simplesmente não achar nada: numa auditoria, **lista vazia parece prova de que nada aconteceu**. Uma data escrita errada que devolvesse zero linhas levaria alguém a concluir, com toda a boa-fé, que ninguém mexeu em nada naquele período.

**A decisão de inspeção na Auditoria.** Decidir uma inspeção grava duas linhas: a da **inspeção** (*Entidade* **Inspeção**, ação **Inspeção decidida**, com o número da inspeção, quem decidiu, a quantidade aprovada e a reprovada, o encaminhamento, se ficou conforme, quantas medidas foram registradas e as observações como justificativa) e a do **estoque** (*Entidade* **Movimentação**, ação **Decisão de inspeção (estoque)**, com a quantidade retida que saiu da inspeção). Para "quem decidiu o quê", use a primeira. Uma decisão recusada não grava nenhuma das duas.

**As ações do estoque têm nome.** Toda movimentação aparece com o nome do tipo — inclusive as de retenção, que não mexem no saldo físico: *Reserva*, *Liberação de reserva*, *Quarentena*, *Liberação da inspeção*, *Reprovação na inspeção*, *Decisão de inspeção (estoque)*, *Remessa a terceiro*, *Retorno de terceiro*, *Retrabalho*, *Estorno* e *Ajuste de inventário*.

**Ações com nomes diferentes para o mesmo ato aparecem juntas.** O sistema, por razões históricas, gravou o mesmo ato com nomes diferentes conforme a tela que o registrou. O filtro de ação mostra **uma** opção por ato — escolher "Criação" traz todas as grafias juntas, e você não perde nenhuma linha por causa disso. Ao mesmo tempo, cada linha da lista continua mostrando, em letra miúda embaixo do rótulo, **o nome exato que está gravado**. A tela agrupa para facilitar a busca; ela não esconde o que o registro diz.

**A linha e o detalhe.** Cada linha mostra quando, quem, a ação, a entidade (com o número do registro) e a justificativa, quando o ato exigiu uma. O botão **Detalhes** expande e mostra o que mudou, campo a campo, numa tabela **Campo · De · Para**. Só aparecem os campos que a operação gravou — não o registro técnico inteiro.

Três comportamentos do detalhe que evitam leitura errada:

- **Ato sem antes e sem depois.** Algumas operações registram que aconteceram sem guardar valores. Nesses casos aparece:
  > *Sem detalhes registrados para este ato — a linha existe, mas não guardou o antes nem o depois.*

  Área em branco pareceria defeito da tela, e "nada mudou" seria falso.
- **Campo com o "De" vazio nem sempre é uma mudança.** Algumas operações registram, junto com o que mudou, valores que servem para identificar sobre o que elas agiram — o código e o nome do material, por exemplo. Esses aparecem com o **De** vazio (—) e leem como se tivessem acabado de ser definidos. Sempre que alguma linha do detalhe estiver nessa condição, a tela exibe um aviso explicando isso. **Por que não são simplesmente escondidos:** o sistema exibe tudo o que foi gravado, sem descartar nada — e é essa mesma regra que garante que uma **troca de senha** apareça. Senhas e chaves de API entram no histórico como `(alterado)` dos dois lados; um filtro que escondesse "campos iguais" faria a troca de senha desaparecer da tela.
- **Valores muito longos vêm cortados.** O registro da lista de materiais permitidos por setor guarda o mapa inteiro de uma vez, e pode passar de 40 mil caracteres. A tela mostra os primeiros 300 e indica quantos faltam — por exemplo, `… (+45 812 caracteres)`. O conteúdo completo dessas linhas específicas continua exigindo consulta técnica.

**Lista vazia e lista cortada.** Quando nenhum registro atende aos filtros, a tela diz:
> *Nenhum registro para os filtros aplicados*

E não "não há registros" — a tela sabe o que os filtros trouxeram, não o que existe no mundo. Quando a consulta encontra mais linhas do que cabem na página, aparece um aviso dizendo **quantas** foram encontradas e quantas estão sendo mostradas, e os botões **Anteriores** e **Próximos** percorrem o resto. Trocar qualquer filtro volta para a primeira página.

**De onde partiu o ato — só nas movimentações.** As linhas de **movimentação de estoque** guardam, além de quem e quando, **de onde** o movimento veio. No detalhe expandido aparecem dois campos a mais:

| Campo | O que é |
|---|---|
| `ip` | O endereço de rede do computador ou celular de quem fez o movimento |
| `user_agent` | O navegador e o sistema operacional usados, cortados em 255 caracteres |

Quando o sistema é acessado através de um servidor intermediário, o `ip` continua sendo o **da pessoa**, não o do servidor: o sistema lê a cadeia de encaminhamento e guarda o primeiro endereço dela, que é o de origem. Nesse caso aparece também um terceiro campo, `ip_proxy`, com o endereço do intermediário. **Quando não há intermediário, `ip_proxy` não aparece** — campo vazio não é gravado, justamente para não encher toda movimentação com uma linha `— → —` que não informa nada.

Três coisas que essa origem alcança e que não são óbvias:

- **Movimentos criados por dentro do sistema também registram.** Uma devolução, um retorno de material de terceiro ou o estorno gerado pela exclusão de uma requisição não são digitados na tela de Movimentações — nascem de outros fluxos —, e mesmo assim guardam de onde partiram.
- **O estorno de um cancelamento registra.** Cancelar uma movimentação gera **duas** linhas no histórico, a do cancelamento e a do estorno, e as duas trazem `ip` e `user_agent`.
- **Só a movimentação tem esses campos.** Requisição, recebimento, inspeção e alterações de cadastro registram quem e quando, mas não de onde.

O sistema **anota** a origem; ele não a usa para decidir nada. Não existe recusa de acesso por endereço de rede, nem restrição de horário, nem aviso de "acesso de local incomum".

**O que a tela não faz.** Não exporta para Excel (a exportação do módulo vive nos Relatórios), não apaga nem arquiva histórico antigo — o registro cresce indefinidamente e nada no sistema o remove. Não há filtro por endereço de origem.

---

### 5.9 Como o sistema protege os arquivos guardados

O almoxarifado guarda arquivos em vários pontos: a foto do material, o certificado do fornecedor
no lote, o comprovante do sucateamento, o certificado de calibração da ferramenta, a foto da
ocorrência e a imagem da assinatura de quem retirou material. Além deles, existem os **anexos**
(seção 15.2.4), que seguem uma regra própria.

**Todos esses arquivos só são alcançáveis por um endereço que o sistema emite na hora.** Esse
endereço carrega uma assinatura e um prazo:

| Regra | Comportamento |
|---|---|
| Endereço sem assinatura | Responde **não encontrado** |
| Assinatura de **outro** arquivo | Responde **não encontrado** — a assinatura inclui o nome do arquivo |
| Assinatura **vencida** | Responde **não encontrado**. O prazo é de 15 a 20 minutos |
| Assinatura adulterada | Responde **não encontrado** |
| Arquivo que não existe | Responde **não encontrado** |

**A resposta é sempre a mesma — “não encontrado” — e isso é deliberado.** Responder “sem
permissão” confirmaria que aquele arquivo existe, que é justamente o que não se quer entregar a
quem está tentando adivinhar endereços.

**Na prática, para quem opera, nada muda:** as fotos e os certificados aparecem normalmente,
porque o sistema pede o endereço assinado sozinho toda vez que carrega a tela. Duas
consequências aparecem no dia a dia:

- **Endereço copiado não vira acesso permanente.** Guardar o link de uma foto ou de um
  certificado numa planilha ou num e-mail não funciona: ele expira. Para consultar de novo,
  abre-se pelo sistema.
- **Tela aberta por muito tempo pode mostrar imagem em branco.** Recarregar resolve. Aparece mais
  na tela de montar requisição, que carrega as fotos conforme se rola a lista.

**Os anexos são diferentes, e mais restritos:** eles não usam endereço assinado — exigem estar
logado no sistema no momento do download, e **cada download fica registrado** na trilha de
auditoria com quem baixou e quando (seção 15.2.4). Os arquivos desta seção não têm esse
registro.
## 6. Movimentações de estoque

Toda mudança de saldo do almoxarifado passa por um único motor e vira uma linha no **livro de movimentações** (tela **Almoxarifado → Movimentações**). Não existe caminho que altere saldo sem deixar linha: quem, quando, quanto, saldo antes e saldo depois.

### 6.1 A conta que governa tudo: físico × disponível

O sistema guarda dois números distintos para cada material:

| Número | O que é |
|---|---|
| **Físico** | Tudo o que pertence à empresa naquele material, esteja onde estiver |
| **Disponível** | O que pode sair agora, para qualquer finalidade nova |

A fórmula é sempre esta, e vale em todas as telas:

```
Disponível = Físico − Reservado − Bloqueado − Em inspeção − Em poder de terceiros
```

| Parcela | O que significa | O material está no prédio? |
|---|---|---|
| **Físico** | tudo que é patrimônio da empresa naquele material | — |
| **Reservado** | separado para uma OS, projeto ou requisição aprovada (seção 9) | **sim** |
| **Bloqueado** | reprovado na inspeção ou bloqueado por decisão da qualidade (seção 15) | **sim** |
| **Em inspeção** | entrou retido aguardando decisão da qualidade (14.6) | **sim** |
| **Em poder de terceiros** | enviado para beneficiamento externo (seção 17) | **não** |

As três primeiras deduções são **estados administrativos de material que está na prateleira**. A quarta é a única que significa **"não está no prédio"**. Guardar essa distinção é o que faz a contagem de inventário funcionar (seção 13).

O **cartão "Disponível"** que aparece no extrato do material já é essa conta pronta. As consequências dessa fórmula em todo o resto do sistema — quem compara contra o disponível, o que continua valendo dinheiro — estão reunidas em 21.1.

Lembre-se, ao ler qualquer saldo, da regra permanente enunciada em 3.1: **o saldo de um material é um só**, somado em todas as áreas do almoxarifado, porque as áreas são do mesmo site.

#### Saída sem saldo — e a única forma de permiti-la

Por padrão, **uma saída maior que o disponível é recusada**, e o sistema diz quanto há:

> *"Saldo insuficiente. Disponível: 8 UN"*

Isso vale para todo tipo de saída, e a recusa acontece no servidor — não adianta a tela deixar digitar. Pedir exatamente o que existe sempre passa, mesmo em quantidade fracionada (três entradas de 0,7, 0,2 e 0,1 permitem a saída de 1); as quantidades têm seis casas decimais e a regra completa de arredondamento e comparação está em 22.1b.

**O material separado na caixa de uma requisição não sai por aqui.** O que já foi separado para uma requisição em andamento e ainda não foi entregue — sem reserva da requisição que o cubra — continua na prateleira e conta no disponível que a tela mostra, mas a saída compara com o **livre fora da caixa** (disponível menos esse separado) e a recusa diz para quem ele está separado:

> *"Saldo insuficiente. Disponível: 0 PC — 4 PC estão separados para a requisição ⟨número da requisição⟩ e só saem pela entrega (material perdido da caixa: devolva-o à prateleira na requisição e dê a baixa, ou peça ao administrador do almoxarifado para excluí-la)"*

A conta, as portas que a seguem e o caminho para o material perdido da caixa estão em 10.2.

Permitir saldo negativo é uma decisão **global**, tomada em **Configurações → Configurações Gerais**, na opção *Permitir Saída com Saldo Negativo*. Ela é restrita ao Administrador do módulo e vale para **todos** os materiais — não há como liberar saldo negativo para um material só.

Ligada, a opção dispensa a comparação com o reservado, o bloqueado, o em inspeção e o em terceiros — **nunca a caixa**: a saída passa se o material não tem nada separado sem reserva para requisições (o físico pode ficar negativo), ou se `físico − caixa sem reserva` cobre o pedido; senão, a recusa é a de cima, com o físico menos a caixa como disponível. O Ajuste não depende dessa opção.

Ligá-la significa aceitar que o estoque do sistema pode ficar abaixo de zero. Isso só faz sentido quando a empresa sabe que o lançamento de entrada vai chegar atrasado — **não** é a forma de contornar divergência de contagem. Para divergência de contagem, o caminho é o inventário (seção 13) ou um Ajuste (6.2).

Uma configuração dessa tela só existe se houver alguém no sistema que a consulte; opções que não governam comportamento nenhum não são oferecidas ali.

### 6.2 Os tipos que o operador lança na tela

O formulário de **Nova Movimentação** oferece cinco tipos:

| Tipo na tela | O que faz com o saldo | Campos que aparecem |
|---|---|---|
| **Entrada** | Soma ao físico | Localização de destino, Confirmar endereço lido, Lote, Validade do lote (com o Lote preenchido — 4.3b), Custo unitário, Séries |
| **Saída** | Subtrai do físico | Localização de origem, Confirmar endereço lido, Lote (seletor), Séries, Saída emergencial |
| **Transferência** | **Não altera o físico** — move de uma localização para outra | Origem **e** destino (cada um com seu Confirmar endereço lido), Lote (seletor) |
| **Ajuste** | Define o físico por um **valor absoluto** (o campo passa a se chamar "Novo Saldo") | Localização de destino (opcional) |
| **Perda** | Subtrai do físico | Localização de origem, Confirmar endereço lido, Lote (seletor) |

**Sucata não está na lista, e não é falta.** Baixar material como sucata exige **duas aprovações
de pessoas diferentes**, e por isso tem processo próprio, na tela **Sobras e Retalhos** — a
seção 20 descreve o caminho completo. O livro de Movimentações continua **exibindo** os
lançamentos de sucata; só o formulário não os cria.

**Devolução ao fornecedor também não está na lista, pela mesma razão.** Ela nasce só de dentro do
documento de não conformidade que decidiu devolver, no botão **Registrar execução** (15b.4-ter),
porque é a única baixa do módulo que consome material **bloqueado** — aceitá-la aqui deixaria
qualquer pessoa com permissão de movimentar apagar material retido pela qualidade, sem documento
nenhum por trás. O livro também a **exibe**; o formulário não a cria.

Pontos técnicos importantes:

- **Ajuste é absoluto, não incremental.** Digitar 40 num material que tem 100 leva o saldo a 40. Por isso o rótulo do campo muda para "Novo Saldo" quando o tipo é Ajuste.
- **Ajuste sem localização não desce abaixo do que está retido.** O novo total não pode ficar abaixo de `reservado + bloqueado + em inspeção + em terceiros + separado na caixa de requisição` (a caixa sem reserva — 10.2). A parte da caixa só conta quando o ajuste **reduz** o total: ajustar para **cima** nunca é recusado por causa da caixa (as outras retenções valem nos dois sentidos). A recusa nomeia cada parcela e o mínimo:

  > *"Ajuste para ⟨novo total⟩ ⟨un⟩ deixaria o disponível negativo (reservada: ⟨q⟩, separada na caixa de requisição: ⟨q⟩, mínimo aceitável: ⟨mínimo⟩ ⟨un⟩). Resolva a retenção antes de ajustar para menos, ou ajuste para um valor maior ou igual ao mínimo."*

  Só aparecem as parcelas que existem, na ordem reservada, bloqueada, em inspeção, em terceiros e separada na caixa de requisição. Para o material separado que se perdeu, o caminho está em 10.2.
- **Ajuste indicando o lote (só pela integração).** A tela não mostra lote no Ajuste; a integração pode mandar o Ajuste sem localização com o lote. O novo total é o do material, e a diferença cai **naquele lote**: o lote fica com `novo total − o que está fora dele` (a soma de todas as prateleiras e lotes que não são dele). Quando o lote está em outra prateleira, a baixa sai dela: primeiro a parte de cada prateleira que não está separada numa requisição, depois o resto — as prateleiras livres antes das bloqueadas, e, entre elas, a maior primeiro. A posição padrão do lote fica com pelo menos o que está separado dela. Duas recusas, antes de qualquer alteração e depois da guarda de retenção acima (em material com número de série, a das séries vem antes):
  - o lote ficaria **negativo**: *"Ajuste para ⟨novo total⟩ ⟨un⟩ indicando o lote ⟨lote⟩ deixaria o lote com saldo negativo (⟨o lote depois⟩ ⟨un⟩): fora do lote ⟨lote⟩ há ⟨fora⟩ ⟨un⟩. Para baixar só este lote, o novo total tem de ser de no mínimo ⟨fora⟩ ⟨un⟩; para baixar mais, faça o ajuste sem indicar o lote."* — com o lote *LB* com 5 e 3 sem lote, o Ajuste para 1 indicando *LB*: *"… deixaria o lote com saldo negativo (-2 UN): fora do lote LB há 3 UN. … no mínimo 3 UN; …"*;
  - o ajuste **desce** o lote abaixo do que está **preso** nele — o separado na caixa de requisições daquele lote (com ou sem reserva), em inspeção, bloqueado no lote, reprovado na inspeção e em terceiros (a mesma conta do **Bloquear Material** indicando o lote, 15.3): *"Ajuste para ⟨novo total⟩ ⟨un⟩ indicando o lote ⟨lote⟩ deixaria o lote com ⟨o lote depois⟩ ⟨un⟩, abaixo do que está preso nele (⟨parcelas⟩; mínimo do lote: ⟨preso⟩ ⟨un⟩): fora do lote ⟨lote⟩ há ⟨fora⟩ ⟨un⟩. Para baixar só este lote, o novo total tem de ser de no mínimo ⟨fora + preso⟩ ⟨un⟩; para baixar mais, faça o ajuste sem indicar o lote."* As parcelas aparecem só as que existem, na ordem separada na caixa de requisição, em inspeção, bloqueada no lote, reprovada na inspeção e em terceiros. Subir o lote nunca é recusado por essa parte.

  Material que permite saldo negativo (o dele ou a opção geral) não tem essas duas recusas.
- **Ajuste com localização escolhida** zera/redefine **aquela** localização e recalcula o total do material pela soma das prateleiras. É o único tipo que aceita quantidade **zero** — justamente para permitir "esta prateleira está vazia". Em qualquer outro caso, quantidade 0 é recusada com *"quantidade deve ser maior que zero"*. O ajuste com localização **não é recusado** pelo material separado na caixa de requisições — a contagem grava o que foi visto —, mas, quando o disponível do material fica abaixo do que está separado sem reserva, a tela mostra, junto do *"Movimentação registrada!"*, um aviso que não fecha sozinho (10.2).
- **Ajuste de material com número de série** é sempre do **total** do material — sem localização — e o novo total tem de ser um número inteiro. O formulário mostra *"Material com série: o ajuste é do total, sem endereço."* e *"Séries presentes: P"* (em estoque + bloqueadas). A diferença entre o novo total e as séries presentes decide o que ele pede:
  - **sobe** → **"Números das novas séries (um por linha)"**, exatamente a diferença (contador *"n de d"*);
  - **desce** → **"Séries a baixar"**, só entre as que estão em estoque, exatamente a diferença; as escolhidas passam a **Baixada** (4.7);
  - **igual** → nada é pedido. Isso vale também para acertar um saldo que estava errado: com saldo 5 e 3 séries presentes, ajustar para 3 não pede série nenhuma.

  O **Confirmar** (e o Enter) só liberam com o contador batendo. Total **0** não é aceito: *"Para zerar, use Ajuste negativo com as séries."* As recusas, na ordem em que aparecem:

  | Situação | Mensagem |
  |---|---|
  | Com localização | *"material com controle de serie: ajuste por endereco nao e suportado — ajuste o total do material (sem endereco)"* |
  | Total em fração | *"material com controle de serie exige quantidade inteira"* |
  | Número informado já em estoque | *"serie SN-001 ja esta em estoque"* |
  | Quantidade de séries diferente da diferença | *"material com controle de serie: o ajuste sobe 2 serie(s) (fisico novo 5, series presentes 3) — informe 2 serie(s) (recebidas 0)"* (ou *"baixa"*) |
  | Séries informadas quando a diferença é zero | *"material com controle de serie: o ajuste nao muda as series (presentes 3) — nao informe series"* |
  | As séries do material mudaram entre abrir a tela e confirmar (outra pessoa ajustou ou entregou) | *"as series do material mudaram durante o ajuste — recarregue e tente de novo"* — nada muda, e a tela recarrega as séries |

  Séries **bloqueadas** contam como presentes mas não aparecem para baixar: desbloqueie antes.
- **Perda é saída de verdade** para o motor: baixa o físico, respeita controle de lote, a situação do lote e o material separado na caixa de requisições (10.2) — material perdido de dentro da caixa não se baixa por Perda enquanto a requisição o segura. O que a diferencia da Saída comum é que ela **é isenta da trava de vencimento** — assim como a sucata, que passa pela mesma isenção quando a baixa dela sai pelo processo de sucateamento: é assim que um lote vencido consegue sair do sistema (4.3).

### 6.2b Conferir o endereço lendo a etiqueta da posição

Quem está na frente da prateleira pode **ler a etiqueta da posição** (seção 4.8) no campo **Confirmar endereço lido**,
para o sistema conferir que o endereço escolhido no formulário é mesmo aquele. O campo é **opcional**: em branco, a
movimentação segue como sempre. Ele aceita o que o leitor de código "digitar" — o conteúdo do QR da etiqueta ou o
código da posição digitado à mão —, sem diferenciar maiúsculas e ignorando espaços nas pontas. O Enter que o leitor
manda no fim da leitura **não** envia o formulário.

**Contra o que o sistema confere** (a posição onde o material de fato entra ou de onde sai):

| Tipo | Destino conferido | Origem conferida |
|---|---|---|
| Entrada | a localização de destino escolhida; sem ela, a **posição padrão** do material (é para lá que a entrada vai) | — |
| Saída, Perda | — | a localização de origem escolhida — **obrigatória** para conferir a origem |
| Transferência | a localização de destino escolhida | a localização de origem escolhida |

**Quando a conferência recusa** — nada é gravado, nenhum saldo muda:

- endereço lido diferente: *"Endereço lido (⟨lido⟩) não confere com a localização de ⟨destino ou origem⟩ (⟨código⟩) —
  se a etiqueta é antiga, reimprima"*;
- endereço lido num papel que o movimento não tem (ex.: origem numa entrada; entrada sem destino e sem posição
  padrão): *"Endereço lido (⟨lido⟩), mas o movimento não tem localização de ⟨destino ou origem⟩"*;
- origem conferida sem a localização de origem escolhida: *"Para confirmar a origem pela leitura, informe a
  localização de origem"*;
- **saída** conferida em que o saldo **daquela posição** (do lote escolhido, quando houver) não cobre a quantidade:
  *"O saldo em ⟨código⟩ (⟨saldo⟩) não cobre a quantidade (⟨quantidade⟩) — a saída tiraria de outros endereços"*. A
  regra existe porque, sem conferência, a saída completa o que falta tirando de outras posições; conferida, ela só
  pode sair da posição lida;
- duas saídas conferidas na mesma posição ao mesmo tempo, quando a posição só cobre uma: a segunda recebe *"O saldo
  em ⟨código⟩ mudou durante a saída e não cobre mais a quantidade — confira e tente de novo"*;
- texto lido com mais de 100 caracteres: *"Endereço lido inválido"*.

Na **transferência**, saldo insuficiente na origem continua com a mensagem da própria transferência (*"Saldo
insuficiente na localização de origem"*) — ela nunca tira de outras posições.

**O que fica registrado.** O extrato guarda, em cada lançamento conferido, o **código da posição conferida** — na
origem, no destino ou nos dois. O estorno de um lançamento conferido não herda a conferência (ninguém leu etiqueta ao
estornar).

**Limites.** O **Ajuste** não tem o campo na tela. A conferência olha o **código**: depois de mover uma posição (o
código muda), reimprima a etiqueta dela. Em material com **número de série**, a conferência vale para o saldo, mas a
escolha das séries não olha a posição.


### 6.3 Outros movimentos que o sistema gera sozinho

Além dos cinco do formulário, o livro registra movimentos criados pelas telas especializadas. Eles **não podem** ser lançados pelo formulário genérico — a tela de Movimentações recusa, e a mensagem depende do tipo. Para os tipos de retenção, a recusa é *"tipo de movimentação não permitido nesta rota (tipos de reserva, bloqueio e inspeção só podem ser criados pelas telas de Reservas e Inspeções)"*. Para os tipos que têm processo próprio, a recusa **ensina o caminho certo** — para Sucata: *"tipo de movimentação não permitido nesta rota — sucatear é um processo com dupla aprovação — use Almoxarifado → Sobras e Retalhos → aba Sucateamentos"*; para Entrada (retalho): *"tipo de movimentação não permitido nesta rota — retalho nasce pelo botão Gerar retalho, em Almoxarifado → Sobras e Retalhos"*; para Devolução ao fornecedor: *"tipo de movimentação não permitido nesta rota — a devolução ao fornecedor é registrada no documento que a decidiu — use Almoxarifado → Não Conformidades e registre a execução"* (devolução ao cliente, perda/consumo no terceiro e retorno de transformação têm recusas equivalentes apontando para Materiais de Clientes e Remessas a Terceiros).

| Movimento | Nasce em | Efeito |
|---|---|---|
| Reserva / Liberação de reserva | Reservas, aprovação de requisição | Mexe só no **Reservado** |
| Bloqueio / Desbloqueio | Inspeções | Mexe só no **Bloqueado** |
| Quarentena / Decisão de inspeção | Recebimento e Inspeções | Mexe no **Em inspeção** (e no Bloqueado, quando reprova) |
| Entrada de devolução | Devoluções | Soma ao físico |
| Remessa / Retorno de terceiro | Remessas a Terceiros | Mexe só no **Em poder de terceiros** |
| Entrada (retalho) | Sobras e Retalhos → Gerar retalho | Soma ao físico do material-retalho, **sempre sem custo** (seção 19) |
| Sucata | Segunda aprovação de um sucateamento (seção 20) e devolução com destino Sucata (12.6) | Subtrai do físico |
| Devolução ao fornecedor | Não Conformidades → **Registrar execução** de um documento decidido *Devolver ao fornecedor* (15b.4-ter) | Subtrai do físico **e do Bloqueado, juntos** |
| Estorno | Botão "Estornar" do livro | Lançamento reverso |

Essa separação é deliberada: cada um desses movimentos tem uma tela dona, com a permissão certa e um registro paralelo (a reserva, o item do recebimento, a inspeção, a remessa) que dá lastro ao número. Se a tela genérica os aceitasse, o número da coluna existiria sem nada por trás.

### 6.4 Quando o sistema exige **motivo** e quando exige **justificativa**

São dois campos com papéis diferentes.

**Motivo** é o campo do formulário. Ele é **obrigatório na tela** para Saída, Ajuste e Perda (o campo fica marcado com asterisco e o navegador não deixa enviar em branco). Quando existe algum **motivo cadastrado** que vale para o tipo escolhido, o campo é uma **lista** (6.4b); quando não existe, é o campo de texto livre. Pela lista ou pelo texto, o motivo também preenche a justificativa — por isso, na tela, quem informou o motivo já cumpriu a exigência abaixo.

**Justificativa** é a exigência do servidor, por tipo de movimento. Sem ela a operação é recusada com a mensagem *"&lt;TIPO&gt; exige justificativa"* — por exemplo, *"AJUSTE exige justificativa"*.

| Movimento | Exige justificativa? |
|---|---|
| Ajuste (e Ajuste positivo / negativo) | **Sim** |
| Sucata | **Sim** — o texto nasce na **solicitação do sucateamento** (seção 20) e é o que vai para o livro na baixa |
| Perda | **Sim** |
| Bloqueio / Desbloqueio | **Sim** |
| Reprovação / Decisão de inspeção | **Sim** |
| Remessa, Retorno, Perda e Consumo no terceiro | **Sim** |
| Devolução ao fornecedor | **Sim** — e ela nunca falta na prática: é a **observação** que você escreve ao registrar a execução da não conformidade, ou, se você deixar o campo em branco, um texto que o sistema grava citando o documento que decidiu devolver (15b.4-ter) |
| Entrada, Saída, Transferência | Não |

O raciocínio é uniforme: **todo movimento que muda a resposta à pergunta "onde está esse material?" ou "por que ele sumiu?" precisa da resposta escrita**. Tirar material do disponível sem dizer por que é baixa sem motivo.

### 6.4b Motivos cadastrados — escolher o porquê de uma lista

Para que o porquê de ajustes, perdas e saídas possa ser contado ("quanto saiu por avaria este mês?"), a empresa mantém
uma **lista de motivos de movimentação**. Escolher da lista **não é obrigatório**: o motivo digitado continua aceito
em todo lugar.

**O cadastro.** Em **Almoxarifado → Configurações → aba "Motivos de Movimentação"**, quem tem perfil **Administrador**
do módulo cria (**Novo Motivo**), edita, desativa e reativa motivos. Cada motivo tem um **nome** e os **tipos de
movimentação para os quais vale** (**"Vale para os tipos"**, ao menos um, entre os tipos da movimentação comum, mostrados
pelo código: ENTRADA, SAIDA, AJUSTE, AJUSTE_POSITIVO, AJUSTE_NEGATIVO, PERDA, TRANSFERENCIA…). O tipo é comparado
exato: um motivo marcado só para AJUSTE não vale para AJUSTE_POSITIVO. Ler a lista é liberado a qualquer usuário do
módulo — a tela de movimentação precisa dela; quem abre Configurações sem o perfil Administrador vê a aba sem
**Novo Motivo** e sem a coluna **Ações**, e o servidor recusa a gravação com *"Sem permissão para esta operação"*.

| Situação no cadastro | Mensagem |
|---|---|
| Nome vazio (ou só espaços / caracteres invisíveis) | *"Nome é obrigatório"* |
| Nenhum tipo marcado | *"Informe ao menos um tipo de movimentação"* |
| Tipo que não é da movimentação comum | *"Tipo de movimentação inválido para motivo: ⟨tipo⟩"* |
| Já existe um motivo com o mesmo nome | *"Já existe um motivo com este nome"* |
| …e o existente está desativado | *"Já existe um motivo desativado com este nome — reative-o"* |

"O mesmo nome" ignora maiúsculas e minúsculas (inclusive em letras acentuadas: "Manutenção" e "MANUTENÇÃO" são o mesmo),
espaços repetidos, espaço não-quebrável e caracteres invisíveis; o nome é gravado sem eles.

**Desativar não apaga.** O motivo desativado (confirmação: *"Desativar o motivo "⟨nome⟩"? Ele sai da lista da
movimentação, mas as movimentações que já o usam continuam com ele."*) sai da lista da movimentação e continua na aba
como **Inativo**, de onde volta com **Reativar**. **Renomear não reescreve o passado**: cada movimentação guarda o nome
do motivo **do momento em que foi feita** (*"Motivo atualizado! As movimentações já registradas mantêm o texto da
época."*).

**Na movimentação.** Em **Nova Movimentação**, ao escolher o tipo, o campo **Motivo** mostra *"Selecionar motivo..."*,
os motivos **ativos** que valem para aquele tipo e *"Outro (digitar)"*:

- escolhido um motivo da lista, aparece **"Complemento (opcional)"**. O livro grava como motivo o nome do motivo e, como
  justificativa, o nome — ou *"⟨nome⟩ — ⟨complemento⟩"* quando há complemento;
- *"Outro (digitar)"* abre o campo de texto e grava exatamente como a movimentação de texto livre;
- trocar o tipo mantém o motivo escolhido se ele também vale para o novo tipo; se não vale, a escolha é limpa;
- se a lista do tipo não puder ser carregada, a tela mostra o campo de texto com o aviso *"Não foi possível carregar os
  motivos do cadastro — digite o motivo."*.

Quem integra pela API e manda o motivo do cadastro recebe estas recusas (nenhuma mexe no estoque):

| Situação | Mensagem |
|---|---|
| Identificador do motivo que não é um número inteiro positivo | *"motivo_id deve ser um número inteiro positivo"* |
| Motivo do cadastro **e** motivo digitado juntos | *"Informe o motivo do cadastro (motivo_id) ou o motivo digitado (motivo), não os dois"* |
| Complemento que não é texto | *"justificativa deve ser texto"* |
| Motivo inexistente | *"Motivo de movimentação não encontrado"* |
| Motivo desativado | *"O motivo "⟨nome⟩" está desativado"* |
| Motivo que não vale para o tipo | *"O motivo "⟨nome⟩" não serve para movimentação do tipo ⟨tipo⟩"* |

Só a **Nova Movimentação** (e, pela API, a transferência) escolhe da lista. A movimentação rápida da tela de
**Materiais**, o bloqueio e o desbloqueio, o inventário, o estorno, a não conformidade e a devolução continuam com o
motivo digitado — ou com o texto que o próprio processo grava.

### 6.5 Movimentação vinculada — quando o sistema exige que o movimento cite um documento

"Vínculo" é a amarração da movimentação a **Ordem de Serviço**, **Projeto** ou **Centro de Custo** — três campos de seleção na seção **Vínculo** do formulário (não é texto livre; existe também um campo "Referência (OS / NF)" que é livre e serve para anotação).

A regra é por tipo de movimento:

| Tipo | Vínculo exigido | Mensagem de recusa |
|---|---|---|
| Saída para produção, Saída para montagem, Saída para assistência | **OS ou Projeto** — obrigatoriamente um dos dois | *"SAIDA_PRODUCAO exige vínculo com OS ou projeto (ou use emergencial com justificativa)"* |
| Saída (genérica) | **Qualquer um**: OS, Projeto, Centro de Custo, justificativa ou referência | *"Saída exige OS, projeto, centro de custo ou justificativa"* |
| Transferência, Devolução ao cliente | Nenhum | — |
| Ajuste, Sucata, Perda, Bloqueio, Inspeção, Terceiros, Devolução ao fornecedor | Nenhum, mas **justificativa é obrigatória** (6.4) | — |

Por que a saída para produção é mais exigente: ela é a saída que vira **custo de alguém**. Sem OS ou projeto, o material sai do estoque e não entra em lugar nenhum — o custo desaparece.

### 6.6 Saída emergencial — o que ela fura e o que não fura

No tipo **Saída** existe o marcador **"Saída emergencial (regularizar depois)"**. Ao marcá-lo, a tela avisa: *"Será exigida justificativa; a movimentação ficará pendente de regularização"*.

**O que ela dispensa:** apenas a exigência de vínculo (OS/Projeto/Centro de Custo). Nada mais.

**O que ela continua exigindo, sem exceção:**

- **Justificativa** — sem ela a recusa é *"Movimentação emergencial exige justificativa"*;
- **Saldo disponível** — a guarda de saldo não é afetada;
- **Lote e número de série**, quando o material é controlado;
- **Permissão de movimentar**;
- **A guarda de propriedade de material de cliente.** Esta é a exceção deliberada: material que pertence a um cliente **não sai pela emergencial sem OS ou projeto daquele cliente**. Consumir material de outra empresa sem dizer onde não é problema de pressa, é problema contratual — a regra completa e a mensagem literal estão em 16.5.

**O que acontece depois:** a linha nasce marcada com o selo amarelo **PENDENTE REGULARIZAÇÃO** na coluna Vínculo do livro. Há um filtro para listar exatamente essas linhas, e a regularização consiste em informar OS, Projeto ou Centro de Custo depois do fato. Regularizar sem informar nada é recusado com *"Informe OS, projeto ou centro de custo para regularizar"*; uma movimentação já estornada não pode ser regularizada (*"Movimentação cancelada não pode ser regularizada"*).

### 6.7 As travas de saída, em ordem de verificação

O motor testa nesta ordem, e **nada de saldo é tocado até todas passarem**:

1. **Material inativo** → *"Material inativo não pode ser movimentado"*.
2. **Lote obrigatório**, se o material tem "Controle por lote" ligado → *"O material MAT-001 exige lote nesta movimentacao (controle por lote ligado)"*.
3. **Séries obrigatórias**, se o material tem "Controle por número de série" — a quantidade de séries informadas tem de ser exatamente igual à quantidade movimentada → *"material com controle de serie: informe 3 serie(s) para 3 unidade(s) — recebidas 2"*. E a quantidade tem de ser inteira → *"material com controle de serie exige quantidade inteira"*.
4. **Vínculo e justificativa** (6.4 e 6.5).
5. **Propriedade** — material de cliente só sai com OS ou projeto daquele cliente (16.4).
6. **Localização** — origem/destino bloqueada é recusada sempre: *"Localização A-01 está bloqueada"*. Na saída **sem** origem informada, a origem conferida é a localização padrão do material — **menos** na saída **com lote** (material que não aceita saldo negativo): aí a conferência é no endereço de onde o lote sai. O sistema tira primeiro das linhas do lote em endereço **livre** (a localização padrão antes, se o lote tem saldo nela; depois a de mais saldo) e deixa as de endereço bloqueado por último; só recusa — com o código do endereço do lote, *"Localização X-09 está bloqueada"* — quando o lote **só** tem saldo em endereço bloqueado. Se as linhas livres do lote não cobrem a quantidade, o resto sai das bloqueadas (uma saída consome o saldo do lote, qualquer que seja a área). Exemplo: localização padrão *P* bloqueada, lote *L1* com 5 em *A*: a saída de 2 do *L1* sai de *A*; lote *L1* só em *X*, bloqueada: recusa *"Localização X está bloqueada"*. E uma localização pode restringir o tipo de material que aceita: *"Localização EPI não aceita o tipo de material 'Consumível'"* (essa restrição vale só para o **destino**, nunca para a origem — a política pode ter mudado depois que o material já estava lá).
7. **Situação do lote** — lote que não está Ativo não sai por caminho nenhum, nem para descarte: *"Lote L-001 esta bloqueado e nao pode ser utilizado"*. O caminho é resolver a situação na tela de Lotes e Séries primeiro.
8. **Vencimento do lote** — lote vencido **não sai para consumo**, mas **sai** pelas baixas de descarte: Perda ou Ajuste na tela de Movimentações, e a baixa de sucata pelo processo de sucateamento (seção 20) — senão ficaria preso para sempre. A recusa ensina as saídas possíveis: *"Lote L-001 vencido em 2026-01-31 nao pode sair para consumo. Libere o vencimento do lote (PUT /api/almoxarifado/lotes/:id/liberar-vencimento) com justificativa, ou baixe por SUCATA/PERDA ou corrija por AJUSTE."*
9. **Saldo disponível** → *"Saldo insuficiente. Disponível: 12 UN"*. O número na mensagem é o disponível real, não o físico. Quando o material tem separado na caixa de requisições sem reserva, a comparação é com o livre fora da caixa, o número da mensagem é esse livre (nunca negativo) e a mensagem ganha o trecho que diz quanto está separado, para quais requisições e o caminho (10.2). A saída que consome uma reserva (9.4) e a entrega da requisição não descontam a caixa.
10. **Bloqueio de qualidade** — se há quantidade bloqueada e a saída invadiria essa parte: *"Material bloqueado não pode ser utilizado"*.

**Quatro dessas travas não valem para a devolução ao fornecedor** (15b.4-ter), e cada dispensa tem
um motivo:

- **saldo disponível (9)** e **bloqueio de qualidade (10)**: a quantidade que ela baixa é exatamente
  a que está **bloqueada**, e o disponível a exclui — com essas duas valendo, devolver material
  inteiramente reprovado seria impossível. A validação, ali, acontece contra a própria parcela
  bloqueada;
- **vencimento do lote (8)**: lote vencido é uma das razões mais comuns de devolver ao fornecedor, e
  barrá-lo o deixaria preso no estoque para sempre;
- **propriedade (5)**: devolver não aplica material no trabalho de ninguém — manda de volta para
  quem entregou o que a inspeção reprovou. Exigir OS ou projeto travaria justamente a devolução de
  uma chapa de cliente que chegou errada.

**As outras continuam valendo, e a mais importante é a situação do lote (7):** lote Bloqueado ou
Reprovado não sai nem por esse caminho. E, como essa baixa só nasce de dentro do documento de não
conformidade, ninguém a alcança pelo formulário de Movimentações (6.2, 6.3).

A validação final de saldo acontece **no próprio comando que desconta**, e não numa leitura anterior: duas saídas simultâneas do mesmo material não conseguem consumir o mesmo saldo.

### 6.8 Custo na entrada

Quando a Entrada informa **Custo unitário**, o sistema recalcula a **média ponderada** do material e passa a tratar o valor informado como último custo de compra. O recebimento por nota fiscal alimenta a média pelo mesmo caminho. A fórmula, o arredondamento, o exemplo numérico e a lista completa do que alimenta e do que não alimenta o custo estão em 21.2.

Duas consequências que interessam a quem lança:

- **O estorno não reverte o custo médio.** Reverter uma média depois de movimentos intermediários é matematicamente mal definido; o caminho para corrigir é uma nova entrada com o custo certo.
- **O valor do estoque é sempre `físico × custo unitário`** — material reservado ou em inspeção continua sendo patrimônio e continua valendo dinheiro.

### 6.9 O extrato do material (o livro do item)

Clicar no nome do material — no livro de Movimentações ou no ícone "Extrato" da tela de Materiais — abre o **Extrato**, que é a ficha completa daquele item:

- **Cartões de saldo:** Físico, Reservado, Bloqueado, Em inspeção, **Disponível** e **Custo médio**. Em material com controle de série, aparece também **Séries em estoque**.
- **Em lote impedido:** em material com controle por lote, quando há saldo em lote *Bloqueado*, *Reprovado* ou vencido sem a liberação de vencimento, aparece o cartão **Em lote impedido** (ícone de alerta) com essa quantidade e, abaixo dos cartões, a frase *"⟨n⟩ ⟨un⟩ em lote bloqueado, reprovado ou vencido, fora o que já aparece em Bloqueado: essas peças não saem para uso até o lote ser liberado na tela Lotes e Séries."*. O número é a mesma conta que a aprovação, a separação e a reserva manual descontam (9.3): o saldo dos lotes impedidos, menos o que já está no cartão **Bloqueado**, em poder de terceiros ou em inspeção. O **Disponível** ao lado continua o de sempre — com essas peças dentro — e os dois cartões não se somam: com 4 peças boas e 6 num lote bloqueado, o extrato mostra *Disponível 10* e *Em lote impedido 6*. O número pode passar do Disponível quando há reserva sobre o lote bloqueado (a da compra para uma OS, 9.3e, ou uma reserva feita antes do bloqueio). Sem saldo em lote impedido, ou em material sem controle por lote, o cartão e a frase não aparecem. Qual lote é, a tabela **Saldos por localização** logo abaixo mostra.
- **Saldos por localização:** em qual prateleira, de qual lote, quanta quantidade. Ao lado do código de um lote que não pode sair para uso aparece, em amarelo, a situação dele: *Bloqueado*, *Reprovado*, *Vencido em DD/MM/AAAA* (vencido sem a liberação de vencimento) ou as duas juntas, separadas por ponto (*Bloqueado · Vencido em 12/11/2026*); quando a validade gravada no lote não está no formato de data (um texto antigo como *31/03/2027*), o sistema a trata como vencida e mostra *Validade a corrigir: 31/03/2027* — a correção é o **Corrigir validade** de **Lotes e Séries**. Parando o mouse: *"Este lote não sai para uso até ser liberado na tela Lotes e Séries."*. O lote *Ativo*, o vencido **com** a liberação de vencimento e o que vence hoje não mostram nada; a linha sem lote mostra *—*. A situação aparece também com o controle por lote desligado no material, porque a saída que cita o lote continua recusada (4.2 e 4.3) — nesse caso o cartão **Em lote impedido** não aparece. A situação é do lote, não uma quantidade: uma linha *Bloqueado* de 6 não quer dizer que o cartão soma 6 dela (o cartão tira o que já está bloqueado no material, em terceiros ou em inspeção). Não há colunas de reservado/bloqueado aqui de propósito — **retenção não existe por localização**, ela é do material (ou do lote inteiro, por situação). Mostrá-la por prateleira sugeriria uma dimensão que o sistema não modela.
- **Últimas 100 movimentações:** data, tipo, quantidade, saldo posterior, motivo e vínculo. Quando a **justificativa**
  é diferente do motivo, ela aparece abaixo dele — é ali que fica o porquê digitado num bloqueio, num desbloqueio, num
  inventário ou num estorno (o motivo dessas linhas é o texto fixo do processo), e o complemento de um motivo
  cadastrado (*"⟨nome⟩ — ⟨complemento⟩"*). Justificativa igual ao motivo não se repete. Embaixo da quantidade de uma saída ou de um ajuste
  que tirou peças, a linha *"Saiu de: A-01 3 · B-02 3"* (as regras dela estão logo abaixo, no livro); uma saída estornada continua
  dizendo de onde saiu.
- **Reservas ativas:** quantidade, quanto já foi utilizado, saldo, destino (OS/projeto), solicitante e prazos.

No **livro** (tela de Movimentações), a justificativa diferente do motivo aparece da mesma forma, abaixo do motivo.
A coluna Quantidade mostra o **sinal real** do movimento (+ ou −) calculado pela diferença entre saldo anterior e saldo posterior — e não pelo nome do tipo. Isso importa porque Transferência, Bloqueio, Reserva e Liberação **não mexem no físico** (aparecem sem sinal, com a quantidade movida), e um Estorno pode ir em qualquer direção conforme o que reverte. O **número** ao lado do sinal é quanto o estoque mudou (saldo posterior − saldo anterior, sem o sinal): na Saída e na Entrada é a própria quantidade lançada; no **Ajuste**, que se lança com o **novo total**, é a diferença — o Ajuste de 10 para 7 aparece como *"−3"* e o de 10 para 12 como *"+2"*; o novo total está na coluna do saldo posterior. Um Ajuste para o mesmo total (10 para 10) não mexe em nada e aparece como *"0"*. O **Extrato** do material e o cartão *Últimas movimentações* do painel inicial usam a mesma conta. O relatório *Histórico de movimentações* e a planilha usam o mesmo número, **sem sinal** (a planilha fica numérica, para somar): o sentido se lê nas colunas *Saldo antes* e *Saldo após*, lado a lado (21d).

A coluna Tipo diz o nome do movimento: *Entrada*, *Saída*, *Transferência*, *Ajuste*, *Perda*, *Devolução*, *Sucata*, *Entrada (retalho)*, *Ajuste (inventário)*, *Devolução ao fornecedor* e *Estorno* — os onze do filtro **Tipo** — e, para os movimentos que nascem de outros processos e não estão no filtro, *Reserva*, *Liberação de reserva*, *Bloqueio*, *Desbloqueio*, *Quarentena*, *Liberação da inspeção*, *Reprovação na inspeção*, *Decisão de inspeção*, *Entrada por compra*, *Entrada manual*, *Entrada por devolução*, *Ajuste positivo*, *Ajuste negativo*, *Saída para produção*, *Saída para montagem*, *Saída para assistência*, *Devolução ao cliente*, *Remessa a terceiro*, *Retorno de terceiro*, *Perda em terceiro*, *Consumo em terceiro*, *Retorno de transformação* e *Retrabalho*. O cartão *Últimas movimentações* do painel inicial usa os mesmos nomes e as mesmas cores.

Abaixo da quantidade, a linha de uma **Saída** (de qualquer tipo de saída, inclusive a entrega de uma requisição) diz **de quais prateleiras as
peças saíram e quanto de cada uma**: *"Saiu de: A-01 3 · B-02 3"*. Vale também com uma prateleira só, e com a origem escolhida à mão. Linhas de
lotes diferentes na mesma prateleira somam. Uma parte que saiu da conta "sem localização atribuída" aparece como *"sem endereço"*. No **ajuste
de saldo total** que diminuiu tirando de outras prateleiras além da posição padrão (3.6), a linha diz as prateleiras que cederam e, quando a
posição padrão também cedeu, *"posição padrão ⟨quantidade⟩"* — sem o código, porque o sistema não guarda qual era a posição padrão naquela
hora. Não aparece nada: nas entradas, transferências, estornos e demais movimentos que não tiram peças; no ajuste de saldo total que só
mexeu na posição padrão; no ajuste em que a posição padrão subiu (ela estava negativa, num material que permite saldo negativo); e nas
saídas e ajustes registrados antes de o sistema guardar de onde tirou. A mesma linha aparece no **Extrato** do material, embaixo da
quantidade de cada lançamento, e o relatório *Histórico de movimentações* tem a coluna **Saiu de** com o mesmo texto, sem o *"Saiu de:"*
(*"A-01 3 · B-02 3"*), na tela e na planilha (21d). O cartão *Últimas movimentações* do painel inicial também mostra a linha *"Saiu de: …"*, embaixo de quem lançou e quando. No cartão, a movimentação estornada aparece esmaecida com o selo **ESTORNADA** embaixo do tipo, como no livro, e os números com vírgula na fração e ponto no milhar (*"−1,5 UN"*, *"+1.500 UN"*).

### 6.10 Estorno — o engano se desfaz, nunca se apaga

Movimentação errada **não é excluída**. O botão de estornar (seta curva) na coluna Ações cria um **lançamento reverso**: a linha original fica esmaecida com o selo **ESTORNADA** e uma linha nova do tipo Estorno entra no livro.

- **Motivo é obrigatório** → *"Justificativa obrigatória para cancelamento"*.
- Exige o perfil que pode **ajustar estoque** (mais restrito que o de movimentar). O estorno de um **ajuste de material de cliente** (Ajuste, Ajuste positivo ou Ajuste negativo) exige, além disso, a permissão de ajustar material de cliente — **somente Administrador** (16.8); o Gestor recebe a recusa antes de qualquer alteração.
- **Estorno de estorno não existe** → *"Estorno não pode ser estornado"*.
- **A saída de uma entrega de EPI** (21-bis) não se estorna: *"Saída de entrega de EPI não pode ser estornada pelo livro — a ficha do colaborador continuaria dizendo que recebeu"*.
- **Material inativo** → *"Material inativo não pode ser movimentado"*, para qualquer tipo de movimento: reative o material (2.11) para estornar.
- **Estorno de entrada** vira uma saída, e por isso respeita o disponível: se a mercadoria já foi consumida, a recusa é *"Não é possível estornar: saldo disponível insuficiente (material já consumido)"*. Se a mercadoria **está no estoque mas reservada** (o físico cobre, o disponível não), a recusa diz quem a segura: *"Não é possível estornar: o material está reservado para requisições (⟨números⟩) — libere as reservas antes de estornar"* (uma reserva sem requisição aparece como *"reservas manuais"*). Em material sem lote, se a posição da entrada já não tem aquela quantidade (porque uma saída tirou dela), o estorno tira **como uma saída**: da posição da entrada primeiro, depois das outras com saldo — nenhuma posição fica negativa.
- **Estorno da entrada de um lote com peças presas nele.** Sem a entrada, o lote não pode ficar com menos peças que as presas nele — o
  bloqueado indicando o lote (pelos bloqueios e desbloqueios do lote; um bloqueio cujo estorno ainda está terminando conta como de pé; limitado
  ao bloqueado do material), o reprovado na inspeção do lote (só no que o bloqueado do material ainda cobre além do bloqueado de todos os lotes: a
  reprovação já liberada pelo Desbloquear *"Sem lote"* não conta, mesmo com peças bloqueadas em outro lote) e o que está com terceiro (só no que o material ainda tem em terceiros). Só
  bloqueio: *"Não é possível estornar: o lote L1 tem 4
  UN bloqueadas e, sem esta entrada, ficaria com 0 UN — o bloqueio ficaria apontando para peças que não estão no lote. Desbloqueie 4 UN do lote
  L1 (Desbloquear Material, escolhendo o lote L1) e depois estorne esta entrada."* Com reprovação ou terceiro: *"Não é possível estornar: o lote
  L1 tem 3 UN presas nele (3 reprovadas na inspeção) e, sem esta entrada, ficaria com 2 UN — o lote ficaria apontando para peças que não estão
  nele. Libere 1 UN do lote L1 (a reprovação pela não conformidade) e depois estorne esta entrada."* — cada parte com o seu caminho (o bloqueio
  no Desbloquear Material, escolhendo o lote; a reprovação pela não conformidade; a peça com terceiro pelo retorno da remessa). Se as outras
  entradas do lote cobrem o que está preso, o estorno passa. A entrada de uma devolução para Quarentena tem antes a recusa própria (abaixo).
- **O estorno também respeita o material separado na caixa de requisições** (10.2). O estorno de entrada compara com o livre fora da caixa, e as duas recusas acima ganham, no fim, o trecho *" — ⟨quantidade⟩ ⟨un⟩ estão separados para a requisição ⟨número da requisição⟩ e só saem pela entrega (…)"* quando há caixa. O estorno de um **ajuste** que **reduz** o total (o ajuste tinha subido) passa pela mesma guarda do ajuste (6.2): *"Não é possível estornar: Ajuste para ⟨t⟩ ⟨un⟩ deixaria o disponível negativo (⟨parcelas⟩, mínimo aceitável: ⟨m⟩ ⟨un⟩). Resolva a retenção antes de ajustar para menos, ou ajuste para um valor maior ou igual ao mínimo."* — com ou sem localização, e também no material que permite saldo negativo (o total negativo que ele aceita não dispensa o que está retido); o estorno que aumenta o total não tem essa guarda. O estorno de um **desbloqueio** bloqueia de novo e só cabe no livre fora da caixa (que desconta o reservado): *"Não é possível estornar o desbloqueio: saldo disponível insuficiente para bloquear de novo: ⟨n⟩ ⟨un⟩"*, com o mesmo trecho no fim quando há caixa. Quando o desbloqueio foi feito **indicando o lote**, depois disso o lote tem de ter as peças para bloquear de novo: o que está preso nele depois do estorno — o que requisições em andamento separaram desse lote, o que está em inspeção nele, o bloqueado indicando o lote (já com o que o estorno devolve), o reprovado na inspeção do lote (só no que o bloqueado do material ainda cobre além do bloqueado de todos os lotes) e o que está com terceiro (só no que o material ainda tem em terceiros) — não pode passar do saldo do lote. Senão: *"Não é possível estornar o desbloqueio: o lote L1 tem 0 UN livres para bloquear de novo e o estorno bloquearia 4 UN nele — o bloqueio ficaria apontando para peças que não estão no lote. Para bloquear de novo, use Bloquear Material escolhendo um lote que tenha as peças."* (*"1 UN livre"* com uma peça; o número é o saldo do lote menos o que já estava preso nele). Em material com número de série ou sem **Controle por lote** (onde o Bloquear indicando o lote não vale), a frase termina em *"Para bloquear de novo, use Bloquear Material sem indicar o lote."*. Com as peças no lote, o estorno passa e o lote volta a ter o bloqueio.
- **Estorno de uma saída que já teve devolução** (tela de Devoluções, citando aquela saída — 12.2) é recusado, em qualquer material: o estorno devolveria a quantidade inteira da saída de novo. Devolvida inteira: *"Não é possível estornar: esta saída já foi devolvida inteira (⟨d⟩ ⟨un⟩) — o estorno devolveria de novo o que já voltou."*; em parte: *"Não é possível estornar: ⟨d⟩ ⟨un⟩ desta saída já voltou pela devolução — o estorno devolveria de novo o que já voltou. Para desfazer o resto, registre a devolução dos ⟨r⟩ ⟨un⟩ que faltam."* (*"já voltaram"* com mais de uma unidade). Vale também para a devolução com destino Retrabalho. Não conta a devolução desfeita pelo livro (a entrada dela estornada — 12.3). Devolução e estorno da mesma saída no mesmo instante: só um dos dois passa.
- **Estorno da entrada de uma devolução para Sucata** (12.6) é recusado enquanto a linha *Sucata* da mesma devolução não for estornada — a devolução para sucata entra e sai, e estornar só a entrada tiraria do estoque de novo o que já saiu pela sucata: *"Não é possível estornar: esta entrada é da devolução DEV-⟨número⟩, que foi para a sucata — estornar só a entrada tiraria do estoque de novo o que já saiu pela sucata. Estorne primeiro a sucata desta devolução e depois esta entrada."* Estornada a sucata (o material volta, como numa devolução para o estoque), a entrada estorna. Antes dessa e de qualquer outra recusa da entrada de uma devolução:
- **Devolução de uma entrega de requisição que foi excluída** (qualquer destino): o estorno da entrada é recusado — a exclusão da requisição devolveu ao estoque o resto da entrega já descontando esta devolução, e estornar a entrada tiraria as peças de novo: *"Não é possível estornar: esta entrada é da devolução DEV-⟨número⟩, de uma entrega da requisição ⟨número da requisição⟩, que foi excluída — a exclusão já devolveu ao estoque o resto da entrega contando com esta devolução, e estornar a entrada tiraria estas peças de novo. Se a devolução foi registrada errada, acerte o estoque com um Ajuste."* Estornar a linha *Sucata* ou *Bloqueio* da mesma devolução não muda essa recusa.
- **Devolução para Quarentena:** a entrada só estorna depois que o bloqueio dela sai. O sistema olha quanto da quarentena desta devolução ainda está bloqueado — no lote da devolução, pelo que os bloqueios e desbloqueios desse lote feitos desde a devolução somam; sem lote, o menor entre o bloqueado do material fora dos lotes e o que os bloqueios e desbloqueios sem lote feitos desde a devolução somam (a peça reprovada na inspeção não entra nesta conta). Um bloqueio ou desbloqueio cujo estorno ainda está terminando conta do jeito que mais bloqueia. Se a quantidade inteira ainda está bloqueada: *"Não é possível estornar: esta entrada é da devolução DEV-⟨número⟩, que foi para a quarentena, e o bloqueio dela continua de pé — estornar só a entrada deixaria bloqueadas peças que não estão mais no estoque. Estorne primeiro o bloqueio desta devolução e depois esta entrada."* Se a quarentena foi liberada só em parte (Desbloquear de uma parte): *"Não é possível estornar: esta entrada é da devolução DEV-⟨número⟩, que foi para a quarentena, e ainda há ⟨quantidade⟩ ⟨unidade⟩ dela no bloqueio — … Desbloqueie ⟨quantidade⟩ ⟨unidade⟩ e depois estorne esta entrada."* Se a quarentena já foi liberada toda, a entrada estorna direto (só o físico sai). Enquanto o estorno do bloqueio desta devolução ainda está terminando: *"Não é possível estornar agora: o estorno do bloqueio da devolução DEV-⟨número⟩ está em andamento — tente de novo em instantes."* Com outro bloqueio sem lote do mesmo material feito depois da devolução e ainda de pé (um bloqueio feito à mão, ou a quarentena de outra devolução), a quarentena já liberada também é recusada pedindo o estorno do bloqueio — o sistema não sabe de quem é cada peça bloqueada fora dos lotes; nesse caso o acerto é um Ajuste, não o estorno do bloqueio.
- **Estorno da entrada de uma devolução de material com número de série** que citou a entrega: as séries voltam a **Entregue** naquela entrega (não a *Estornada*) e voltam a ser peças da **entrada de onde vieram** antes da devolução. Assim, estornada depois a entrega, as séries ficam *Em estoque* como peças daquela entrada, e a entrada original se estorna normalmente — também com várias devoluções seguidas da mesma peça (entrega, devolução, nova entrega, nova devolução), desfeitas na ordem inversa. Sem entrega citada, ficam *Estornada*.
- **Estorno de saída** devolve as peças **às posições de onde a saída as tirou**, e em cada uma a quantidade que saiu dela. A saída guarda isso no momento em que baixa: uma saída de 6 sem origem, com 3 na posição padrão *A* e 5 em *B*, tira 3 de *A* e 3 de *B*; o estorno põe 3 de volta em *A* e 3 em *B*. Vale com e sem lote (o lote volta às posições do lote), para a peça com número de série (as séries voltam a *Em estoque*) e para a conta "sem localização atribuída" que a saída deixou negativa (material que permite saldo negativo: ela volta ao que era). A posição **bloqueada** depois da saída recebe de volta o que saiu dela — o estorno não confere o endereço. Uma saída registrada antes de o sistema guardar as posições, ou cuja posição de origem não existe mais, devolve como antes: **a uma posição só**, a origem informada na saída ou, sem ela, a posição padrão do material (ou a conta "sem localização atribuída"). A saída da entrega de uma requisição não se estorna pelo livro (*"Movimentação vinculada a requisição — use os fluxos da requisição (exclusão/encerramento)"*); a exclusão da requisição devolve às posições de onde a entrega tirou (7.6).
- **Estorno de um Ajuste indicando o lote** desfaz a diferença do Ajuste no total (como o ajuste de saldo total, 3.6: o que entrou e saiu depois continua contando), e ela cai naquele lote — com as mesmas duas recusas do Ajuste (6.2), no texto do estorno: *"Não é possível estornar: o estorno volta o total para ⟨o total depois do estorno⟩ ⟨un⟩, mas fora do lote ⟨lote⟩ já há ⟨fora⟩ ⟨un⟩ — o lote ⟨lote⟩ ficaria com saldo negativo (⟨o lote depois⟩ ⟨un⟩). Faça um novo ajuste em vez de estornar."* (ou *"… ficaria com ⟨n⟩ ⟨un⟩, abaixo do que está preso nele (⟨parcelas⟩; mínimo do lote: ⟨preso⟩ ⟨un⟩). …"*). Acontece, por exemplo, quando o Ajuste subiu o lote e o lote saiu depois. Material sem lote que entrou depois do Ajuste não atrapalha: ele continua contando no total. O estorno que cabe devolve o lote às prateleiras de onde o Ajuste o tirou (com o mesmo limite do ajuste de saldo total, 3.6: a posição padrão não desce por causa da devolução), e o resto na posição padrão do material; se o lote estiver em outra prateleira e a posição padrão ficaria negativa, ele tira dela, como o Ajuste (primeiro o que não está separado).
- **Estorno de um Ajuste do total com um ajuste mais recente do mesmo material ainda valendo** (do total, ou com posição na posição padrão ou numa posição de onde ele tirou peças) é recusado — a contagem mais recente vale: *"Não é possível estornar: há um ajuste deste material feito depois deste (movimentação #⟨número⟩) — a contagem mais recente vale. Estorne primeiro o ajuste mais recente ou faça um novo ajuste."*; depois de uma conferência de inventário: *"Não é possível estornar: há uma conferência de inventário deste material feita depois deste ajuste (movimentação #⟨número⟩) — a contagem mais recente vale. Faça um novo ajuste."* (3.6).
- **Estorno de um Ajuste de uma prateleira** (o ajuste com localização, 3.6) com uma contagem mais recente do mesmo material ainda valendo é
  recusado com as mesmas duas mensagens: a contagem mais recente é um **ajuste de saldo total** feito depois, uma **conferência de
  inventário** feita depois, ou um ajuste **da mesma prateleira e do mesmo lote** feito depois. O ajuste de **outra** prateleira, ou de outro
  lote na mesma prateleira, feito depois não trava: ele contou só a linha dele. O caminho é o da mensagem — estornar primeiro o ajuste mais
  recente, ou fazer um ajuste novo. Nos dois tipos de ajuste, um ajuste mais recente **cujo estorno ainda está em andamento** (duas pessoas
  estornando no mesmo instante) conta como valendo: o estorno do mais antigo é recusado e pode ser tentado de novo depois. Com material separado na caixa de uma requisição (10.2), quando a prateleira foi contada duas vezes sem a
  caixa, o estorno da primeira contagem é recusado por causa da segunda: faça um ajuste novo da prateleira contando também o que está na caixa.
- **Estorno de um Ajuste** (com ou sem localização) que deixaria o material com saldo negativo (porque o material já saiu depois do Ajuste) é recusado, a não ser que o material ou a configuração geral permita saldo negativo: *"Não é possível estornar: o saldo já foi consumido (o estorno deixaria o material negativo)"*.
- **Estorno que falha no meio** (erro do banco em qualquer passo — o registro no livro, um endereço, uma série), em qualquer tipo de movimento — entrada, saída, ajuste, transferência, bloqueio, desbloqueio: tudo o que ele já tinha feito (estoque, endereços, bloqueado, séries) é desfeito **antes** de outra operação do mesmo material poder agir; a resposta é o erro, e o movimento continua de pé, pronto para estornar de novo. O estorno roda inteiro numa espera própria do material: a saída, a entrada, a devolução, a reserva e o bloqueio de série daquele material que chegarem no mesmo instante esperam ele terminar. Por isso a conferência das séries (entrada cujas séries já saíram, saída cujas séries já voltaram) vale também para o que acontece no mesmo instante do estorno: a recusa é a mesma. Se o estorno já concluiu (livro, estoque e séries) e só o registro de auditoria do cancelamento falhar, o estorno vale e responde sucesso: o que vem depois — o desconto e a reabertura do pedido de compra, o recálculo das requisições, o alerta de mínimo, a supressão do aviso por e-mail — roda normalmente, e o log do servidor registra a falha.
- **Estorno de um bloqueio** (o **Bloqueio** da devolução para Quarentena ou o do **Bloquear Material**) tira do bloqueado e por isso só passa
  se o bloqueado ainda tem o que aquele bloqueio pôs. Se o total bloqueado do material não cobre: *"Não é possível estornar: o bloqueio já
  foi desfeito (quantidade bloqueada: ⟨n⟩)"*. Se o total cobre mas o lote não (o bloqueio era do lote *L1* e o *L1* já foi liberado): *"Não é
  possível estornar: o bloqueio do lote L1 já foi desfeito (bloqueado no lote: 0 UN)"*. Se o bloqueio era sem lote e o que sobra bloqueado é de
  lotes: *"Não é possível estornar: o bloqueio sem lote já foi desfeito (bloqueado sem lote: 0 UN)"* — o estorno nunca leva para o disponível
  uma peça que está na quarentena de um lote (15.3). Nos três casos o bloqueio continua no livro.
- **Duas pessoas estornando ao mesmo tempo:** só a primeira passa; a segunda recebe *"Movimentação já cancelada"*. Estornar de novo uma linha **já estornada** recebe a mesma mensagem, antes de qualquer alteração.

**Estornar a entrada de uma nota de compra mexe no pedido de compra.** Quando a linha estornada é a **ENTRADA_COMPRA**
(a entrada que o processamento da nota gera — o livro mostra o tipo por esse código) de uma nota recebida **contra um
pedido**, o sistema:

- **desconta** da linha do pedido a quantidade daquela entrada (sem deixar a linha negativa) — o pedido volta a dizer
  que esse material falta, e a próxima nota dele é aceita sem autorização de excedente;
- **reabre** o pedido quando a nota o tinha fechado: se antes do estorno o pedido estava completo e *Recebido*, depois
  dele deixou de estar completo, e o *Recebido* atual foi escrito pelo **fechamento automático** (nenhuma mudança manual de
  status depois dele), o pedido volta
  ao status que tinha antes de fechar (*Pendente*, *Aprovado*, *Em Análise* ou *Enviado*) — e com isso volta à lista de
  atrasados (se a previsão venceu), aos pendentes do Recebimento e ao alerta de parcial;
- **não reabre** quando o último *Recebido* foi escrito **à mão** pelo comprador (lápis → *Status*, que deixa a trilha
  *"Mudança manual de status do pedido"*), nem quando o pedido está *Cancelado* ou *Rejeitado* — nesses casos só a linha
  desconta. Vale o que o comprador **viu** ao mudar: se ele mudou para *Recebido* um pedido que a tela mostrava *Enviado* e,
  no mesmo instante, uma nota o completou, o fechamento é dele e o estorno não o desfaz. Reescrever o mesmo status
  (*Recebido* → *Recebido*) não conta como mudança.

Depois de *"Movimentação estornada!"*, a tela mostra um segundo aviso: *"Pedido de compra ⟨número⟩ reaberto: faltam
⟨saldo⟩ para receber"* (o pedido reabriu) ou *"Pedido de compra ⟨número⟩: o saldo a receber voltou a ⟨saldo⟩"* (só a
linha descontou). Não há segundo aviso quando o pedido está cancelado ou rejeitado, nem quando o saldo voltou a zero.
A trilha de auditoria do pedido registra *"Recebido do pedido estornado"* (*"Estorno da movimentação #⟨id⟩ descontou
⟨quantidade⟩ do pedido"*) e, quando reabre, *"Reabertura automática do pedido"*. Se a parte do pedido falhar, o estorno
do estoque continua valendo.

**Estornar a entrada também reabre a solicitação de compra que ela tinha atendido.** Se aquela entrada era o que cobria
uma solicitação de compra do almoxarifado (seção 21b.3b) — a solicitação estava *Recebida* por causa dela e, sem ela,
deixa de estar coberta —, a solicitação volta a **Vinculada**, com a trilha *"Solicitação reaberta (estorno)"*
(*"Estorno da movimentação #⟨id⟩ reabriu a solicitação"*), e volta a contar como "a caminho" na sugestão de
reposição. Não reabre quando o pedido está *Recebido* à mão, *Cancelado* ou *Rejeitado*, nem a solicitação *Cancelada*.
Uma nota que entrou **antes** de a solicitação ser ligada ao pedido não reabre nada: aquela entrada não era dela.

O estorno **não** desfaz o resto da nota: o recebimento continua *Processado* e a conta a pagar fica como está.
Estornar a entrada de nota **sem** pedido não toca pedido nenhum.

**Duas recusas próprias da entrada de compra**, verificadas antes de qualquer alteração:

| Situação | Mensagem |
|---|---|
| A entrada tem material **ainda em inspeção** | *"Esta entrada tem ⟨q⟩ ⟨un⟩ em inspeção — decida a inspeção antes de estornar a entrada"* |
| A entrada teve material **reprovado** na inspeção | *"Esta entrada teve ⟨q⟩ ⟨un⟩ reprovado(s) na inspeção — o reprovado sai pela não conformidade; esta entrada não pode ser estornada"* |

Inspeção decidida só com aprovado não impede o estorno.

**Estornar a entrada de uma nota que reservou material para requisições (9.3b, 9.3c).** Vale igual para as reservas
que a **inspeção** ou a **não conformidade** daquela nota criaram ao liberar o material (elas levam a marca da nota).
Se o que **pode sair** do material não cobre o estorno porque aquela nota reservou o que trouxe para quem esperava, o
estorno **solta** dessas reservas só o que falta — da
**última** requisição na ordem da fila para a primeira, e só de requisições que ainda **esperam sem nada separado** — e
a requisição que perdeu a reserva volta ao status de espera (normalmente *Aguard. Compra*, já que o pedido reabre).
"Pode sair" é o disponível **menos** as peças em lote bloqueado, reprovado ou vencido sem a liberação do vencimento (a
mesma conta da aprovação; em material sem controle por lote, o disponível inteiro). Exemplo: a nota trouxe 3 peças no
lote *L2* (reservadas para a requisição) e 4 no lote *L1*, bloqueado; estornar a entrada do *L2* solta a reserva de 3,
porque depois dele nada do material pode sair — a requisição volta a esperar. Duas exceções usam o disponível inteiro:
(1) quando a entrada estornada é **do próprio lote** bloqueado, reprovado ou vencido (aquelas peças já não contavam);
(2) o material sem controle por lote. A nota de uma **OS** segue a mesma conta, depois de soltar a reserva da OS (9.3e). A nota solta, além da quantidade estornada, só o que os **outros lotes dela mesma** que ficaram
bloqueados explicam: o lote de outra nota, bloqueado ou vencido depois, não tira reserva desta. Quando o lote impedido
pesou na conta, o motivo da reserva solta, na tela **Reservas**, é *"Estorno da entrada do recebimento ⟨REC⟩ — o que
sobra do material está em lote bloqueado, reprovado ou vencido"*; senão, *"Estorno da entrada do recebimento ⟨REC⟩"*.
Reservas feitas na aprovação ou à mão **nunca** são soltas pelo estorno. Se nem assim cobre (alguém já separou ou
entregou), o estorno é recusado com a mensagem do material reservado (acima) e nada é solto. Se o estorno for recusado
**depois** de soltar (por exemplo, pela conferência do lote — *"Não é possível estornar: o lote ⟨L⟩ tem ⟨q⟩ ⟨un⟩ nesta
localização, menos que os ⟨q⟩ que a entrada creditou"*), as reservas soltas são **recriadas** iguais (observação
*"Reserva recriada após estorno recusado — recebimento ⟨REC⟩, requisição ⟨REQ⟩"*) e a recusa é a resposta.
O estorno da entrada de uma nota e a liberação, o bloqueio ou a correção de validade de um lote do **mesmo material** não se
cruzam: um espera o outro terminar. Estornar a nota no mesmo instante em que o lote dela é liberado dá o mesmo resultado de
liberar e depois estornar — a reserva que a liberação acabou de fazer com a marca da nota é solta e o estorno passa. Se,
enquanto o estorno faz a conta, outra pessoa solta uma das reservas da nota (cancelando a requisição ou liberando a reserva à
mão), o que ela soltou já conta: o estorno não solta, no lugar dela, a reserva de outra requisição.

Há linhas que o livro **não estorna de propósito**, cada uma com a porta certa nomeada na mensagem:

| Linha | Mensagem |
|---|---|
| Reserva / Liberação de reserva | *"Use a liberação de reserva para desfazer reservas"* |
| Quarentena e decisões de inspeção | *"Movimento de inspeção não pode ser estornado pelo livro — use a tela de Inspeções para rever a decisão"* |
| Remessa / Retorno de terceiro | *"Movimento de remessa a terceiro não pode ser estornado pelo livro — use a tela de Remessas para cancelar ou encerrar a remessa"* |
| Devolução ao fornecedor | *"Devolução ao fornecedor não pode ser estornada pelo livro — o material voltaria bloqueado com o documento dizendo que foi devolvido"* — e não há outra porta: a execução não se registra duas vezes e o documento decidido não se decide de novo (15b.4-ter) |
| Qualquer movimentação gerada por uma requisição | *"Movimentação vinculada a requisição — use os fluxos da requisição (exclusão/encerramento)"* |

Em material com número de série há duas guardas a mais, ambas verificadas **antes** de qualquer alteração: não se estorna uma entrada cujas séries já saíram (*"estorno de entrada recusado: ha series desta entrada ja movimentadas — estorne as saidas primeiro"*), nem uma saída cujas séries já voltaram por outro caminho (*"estorno de saida recusado: series desta saida ja reentraram no estoque — a devolucao ja repos o material"*). Se a série do material foi **desligada** depois da saída, o estorno de uma saída que baixou séries é recusado — ele devolveria a quantidade e deixaria as séries *Entregue*: *"Não é possível estornar: esta saída baixou ⟨n⟩ série(s) do material ⟨código⟩ e o controle por número de série foi desligado depois — o estorno devolveria o saldo sem devolver as séries. Religue o controle por número de série no cadastro do material e estorne de novo."* Religada a série, o estorno devolve as séries a *Em estoque*. (Se parte das séries dessa saída — ou todas — já voltou ao estoque por uma Entrada, a recusa é a das séries que reentraram, acima, e religar não adianta: o material já voltou, e o estorno o devolveria de novo. Vale mesmo que essa Entrada tenha sido estornada depois com a série desligada — a saída continua sem estorno, e o acerto, se for preciso, é por um **Ajuste**.) O estorno de saída espera a movimentação em curso daquele material, e o cadastro que desliga a série espera o estorno: os dois não se cruzam. E o **ajuste** de material com série não se estorna — o sistema não tem como saber com segurança quais séries desfazer: *"estorno de ajuste de material com serie recusado — faca um novo ajuste (ele pede as series)"*. O ajuste de material sem série continua estornável.

---

## 7. Requisições de material

A requisição é o pedido formal: alguém precisa de material, o almoxarifado separa e entrega. A tela é **Almoxarifado → Requisições**.

Clicar numa linha da lista abre o painel de detalhe à direita, com **uma única consulta** ao servidor, e o endereço da página passa a apontar para aquela requisição — dá para copiar e colar o link, ou abri-lo direto, e a requisição abre já no painel. O detalhe é buscado de novo quando você volta para a janela do navegador depois de sair dela, e quando troca o filtro da lista: é assim de propósito, para que quem retorna à tela veja a posição atual.

### 7.1 O ciclo completo

| Passo | Status resultante | Quem faz | Permissão exigida |
|---|---|---|---|
| Criar como rascunho | **Rascunho** | Solicitante | Requisitar |
| Enviar | **Pendente** (ou **Aguard. Aprov. Valor**) | **Só o solicitante** (ou administrador do sistema) | — |
| Aprovar | **Totalmente / Parcialmente Reservada**, ou **Aprovado**, ou **Aguard. Estoque / Aguard. Compra** | Outra pessoa, nunca o solicitante | Aprovar requisição |
| Rejeitar | **Rejeitado** | Aprovador — ou o próprio solicitante (desistência) | Aprovar requisição, dispensada para a própria |
| Separar | **Em Separação** | Almoxarifado | Separar e emitir |
| Liberar para retirada | **Pronta p/ Retirada** | Almoxarifado | Separar e emitir |
| Devolver à prateleira (tirar da caixa) | não muda — exceto **Pronta p/ Retirada**, que volta a **Em Separação** (10.2b) | Almoxarifado | Separar e emitir |
| Entregar | **Entregue** ou **Parcialmente Atendida** | Almoxarifado | Separar e emitir |
| Confirmar recebimento | (não muda o status — registra data e autor) | **Só o solicitante** | — |
| Encerrar | **Encerrada** (de Entregue, Parcialmente Atendida sem nada na caixa, ou Em Separação sem nada na caixa e com algo entregue) | Quem aprova | Aprovar requisição |
| Cancelar | **Cancelado** (também de Em Separação sem nada na caixa e sem nada entregue) | Solicitante ou administrador | — |

Os status e as passagens permitidas entre eles são fixos; qualquer tentativa fora do desenho é recusada com *"Transição inválida: PENDENTE → ENTREGUE"* (com os dois status reais na mensagem).

**Os três status que muita gente estranha:**

- **Aguard. Estoque** e **Aguard. Compra** — a requisição cai automaticamente num deles quando, na aprovação, **nenhum item** tem saldo disponível — qualquer que seja a forma de aprovar (**Só Aprovar**, **Aprovar Liberação** ou a aprovação automática). Fica em *Aguard. Compra* quando algum dos materiais tem **compra a caminho**: uma solicitação de compra ainda não pedida, ou já pedida ao fornecedor (vinculada a um pedido) com material que ainda falta chegar, aberta há no máximo 60 dias. É a mesma conta do "a caminho" da sugestão de reposição: pedido cancelado ou rejeitado, e material que já chegou todo pelo pedido, **não** contam; pedido lançado direto no Compras, sem solicitação de compra, também não. Caso contrário, *Aguard. Estoque*. Se ao menos um item tem disponível, ela segue o caminho normal (a reserva decide o status, 9.3).
- **A chegada do material pela nota de compra reserva para quem esperava, e o status acompanha.** Quando a nota do material entra, o que chegou livre e pode sair (fora de lote bloqueado, reprovado ou vencido — 9.3b) é reservado para as requisições que esperavam, na ordem da fila de separação, e a que ficou com reserva passa a *Parcialmente Reservada* ou *Totalmente Reservada* (9.3b). Uma requisição aprovada depois só leva o que sobrou. Quando o material chega por **outra porta** (ajuste, devolução, inspeção liberada) ou a reserva não acontece, a requisição continua *Aguard. Compra* ou *Aguard. Estoque*; a separação já pode começar (ela trabalha pelo saldo, não pelo status), o detalhe diz que o material chegou (10.1) — e esse material não fica reservado para ela.
- **Totalmente Reservada** / **Parcialmente Reservada** — é o estado **normal** de uma requisição recém-aprovada que encontrou saldo (seção 9).

### 7.2 Criação — o que o sistema valida

- **Ao menos um item** → *"Dados inválidos — itens: Inclua ao menos um item"*.
- **Quantidade maior que zero** em cada item → *"Dados inválidos — itens.0.quantidade: quantidade deve ser maior que zero"* (o número é a posição do item na lista). Vale igual para "Salvar Rascunho" e para "Enviar". A quantidade é gravada **arredondada a seis casas decimais** (22.1b): um pedido de 0,3333333 é gravado 0,333333 — e é esse número que a separação e a entrega precisam alcançar para a requisição fechar **Entregue**. Uma quantidade que arredonda a zero (0,0000004) recebe a mesma recusa de quantidade maior que zero, sem gravar nada.
- **Material existente e ativo** → *"Material(is) inexistente(s) ou inativo(s): MAT-001, MAT-007"*.
- **Material com número de série só se pede em unidades inteiras.** A quantidade (já arredondada a seis casas) de um material com controle de série tem de ser inteira — na criação, no **Salvar Rascunho**, na cópia de uma requisição (**Copiar como Novo Rascunho**) e no envio de um rascunho: *"⟨material⟩: material com controle de série exige quantidade inteira na requisição (informado: 1.5)"*, e nada é gravado (o rascunho continua *Rascunho*). A separação e a entrega desse material também só levam unidades inteiras (10.2, 7.5). Uma requisição gravada antes desta regra com fração de material com série (1,5) entrega a parte inteira e fica *Parcialmente Atendida* com a fração pendente: o caminho é **Encerrar** (7.6) — e, se a janela de separação foi confirmada com a quantidade zerada, a requisição fica *Em Separação* sem nada na caixa, de onde também se encerra (7.6).
- **Tipo da requisição** — 14 opções: Consumo, Ordem de Produção, Ordem de Serviço, Projeto, Montagem, Instalação Externa, Assistência Técnica, Manutenção, Desenvolvimento, Administrativo, Emergencial, Ferramenta, EPI e Material do Cliente. Sem escolha, assume **Consumo**.
- **Urgência** — três opções, e só elas: **Normal** (*"Normal — atendimento padrão"*), **Urgente** (*"⚠️ Urgente — linha parada"*) e **Crítico** (*"🔴 Crítico — risco de segurança"*). Sem escolha, assume **Normal**. Urgente e Crítico pedem justificativa na tela (*"Justifique a urgência para requisições urgentes/críticas"*). Qualquer outro valor — inclusive a mesma palavra escrita de outro jeito, como *"urgente"* — é recusado, sem gravar nada: *"Urgência inválida: urgente"*. Um rascunho salvo com a urgência escrita de outro jeito tem a forma corrigida quando é **enviado** (*"critico"* vira Crítico); se for outra palavra, o envio é recusado com a mesma frase e ele continua rascunho.
- **Data de necessidade** — opcional, no campo **"Data de necessidade"** (calendário) da **Nova Requisição de Material**
  e da cesta **Solicitação de material**. É o **prazo** da requisição: é por ela que a requisição entra no indicador
  **"Requisições no prazo"** (21d). Em branco, a requisição fica sem prazo. Pela API, ela tem de vir no formato
  *AAAA-MM-DD* e ser um dia que existe; fora disso — *15/09/2026*, *2026-02-30* — a criação é recusada, sem gravar nada:
  *"data_necessidade deve estar no formato AAAA-MM-DD"*.
- **Número da OS** — texto obrigatório para enviar (o rascunho pode ficar sem), nas duas telas de nova requisição: a **Nova Requisição de
  Material** e a cesta **Solicitação de material** (o **Solicitar Material** dos módulos de escritório). Qualquer texto é aceito — o número
  não precisa existir no cadastro de OS (*MANUT 22* passa). Vazio, nada é enviado e aparece *"Informe o número da OS: toda saída de material
  precisa estar vinculada a uma OS"* — na cesta, em vermelho embaixo do próprio campo; na Nova Requisição, num aviso. Pela integração, a recusa
  é a mesma frase. Escreva o número **como está na OS**: sem OS cadastrada escolhida (abaixo), é por ele que a requisição leva o material
  comprado para aquela OS (9.3e) — maiúsculas, espaços e o prefixo *OS* não importam; zeros à esquerda e erros de digitação, sim.
- **OS cadastrada** — opcional, ao lado do **Número da OS**, nas duas telas. É uma lista das OS (número e status); escolher uma preenche o
  **Número da OS** com o número dela e o trava; a opção *Digitar outro número* limpa a escolha e destrava o campo. Com a OS escolhida, a
  requisição fica **ligada** àquela OS: é pelo vínculo, e não pelo texto, que ela leva o material comprado para a OS (9.3e), e o número gravado
  é sempre o da OS. Na entrega, a saída registra essa OS — é por ela que a entrega conta no relatório **Consumo por OS** (21d) e que o material
  de cliente pode sair pela OS do próprio cliente (16.4). Na cesta e na Nova Requisição dos módulos, a lista traz as **300 OS abertas mais recentes** (sem as *cancelado*,
  *cancelada*, *concluido*, *concluida* e *encerrada*); na Nova Requisição do Almoxarifado, as 300 mais recentes **de qualquer status** — a
  requisição para uma OS já fechada é aceita. Se a lista não carregar, a tela avisa *"Não foi possível carregar as OS cadastradas — digite o
  número abaixo."* (na cesta) ou *"… — digite o número ao lado."* (na Nova Requisição), e o envio segue pelo número digitado. Pela integração,
  a OS cadastrada vai num campo próprio da requisição: um valor que não é número inteiro positivo é recusado com *"Dados inválidos — os_id: OS inválida"* e uma OS que
  não existe com *"OS #⟨código interno da OS⟩ não encontrada"* — nos dois casos, antes da cobrança do número da OS, e nada é gravado.
- **Projeto** — opcional, na **Nova Requisição de Material** (do Almoxarifado e dos módulos; a cesta **Solicitação de material** não tem o
  campo). É uma lista dos projetos cadastrados, os ativos primeiro e depois os inativos (marcados *"(inativo)"*), em ordem de nome; na tela do
  Almoxarifado, cada projeto vem com o cliente dele. *"— sem projeto —"* deixa a requisição sem projeto. Escolher uma **OS cadastrada** que
  tem projeto preenche o **Projeto** com o projeto dela e trava o campo (*"vem da OS escolhida"*); escolher uma OS sem projeto, ou *Digitar
  outro número*, destrava e limpa o projeto que tinha vindo da OS (o escolhido à mão fica). O projeto da OS que não está na lista aparece
  como *"Projeto #⟨número⟩"*. O resumo ao lado mostra o projeto. Se a lista não carregar, o campo diz *"Não foi possível carregar os
  projetos."* e o envio segue sem projeto. O projeto aparece no **detalhe da requisição** — o campo **Projeto**, ao lado de **OS / Referência**,
  com o nome do projeto gravado; sem ele, o projeto da OS cadastrada, seguido de *" (da OS)"*, só quando o projeto é do mesmo cliente da OS (a
  mesma conferência do formulário); sem nenhum, *"—"* —, na **Fila de separação** (10.6) e, para **material de cliente**, é ele que a
  entrega confere primeiro: o material do cliente só sai por um projeto desse cliente (16.4). Por isso o servidor confere, ao criar (também
  o rascunho e pela integração), antes de gravar qualquer coisa:
  - projeto que não existe: *"Projeto #⟨número⟩ não encontrado"*; valor que não é número inteiro positivo: *"Dados inválidos — projeto_id: …"*
    (pela integração);
  - com uma OS cadastrada que tem projeto, outro projeto: *"O projeto escolhido não é o da OS ⟨número da OS⟩. Escolha o projeto da OS ou deixe o
    campo vazio."*;
  - com uma OS cadastrada sem projeto, um projeto de outro cliente que o da OS — um projeto sem cliente com uma OS de cliente também conta
    como outro; os dois sem cliente passam: *"O projeto escolhido é de outro cliente que o da OS ⟨número da OS⟩. Escolha um projeto do mesmo
    cliente ou deixe o campo vazio."*
  Projeto **inativo** é aceito. Com só o **Número da OS** digitado (sem OS cadastrada) não há com o que comparar: o projeto é aceito, e é ele
  que vale para o material de cliente na entrega.
- **Rascunho é do dono.** Só o solicitante envia o próprio rascunho: *"Apenas o solicitante pode enviar o rascunho"*; e só rascunho pode ser enviado: *"Apenas rascunhos podem ser enviados"*.
- **O envio confere de novo se os materiais estão ativos.** Um rascunho salvo antes de um material dele ser inativado é recusado no envio, e continua rascunho, sem e-mail nem avaliação: *"O rascunho ⟨número⟩ tem material inativo: ⟨códigos⟩. Reative o material em Compras → Materiais, filtro Inativos (administrador do módulo Compras) ou cancele o rascunho e faça outro sem ele."* (7.8).
- **A ordem dos itens é a do pedido.** Os itens são gravados e mostrados — no detalhe, no comprovante e na fila de separação — na ordem em que o solicitante os incluiu, tanto na tela do almoxarifado quanto na de requisição das outras áreas.

**Enviar é o gatilho de tudo.** Enquanto está em Rascunho, a requisição não dispara e-mail, não é avaliada pelas regras de aprovação nem pela alçada de valor, e não é vista pelo almoxarifado. É o envio que a coloca em circulação — e é **no envio** que o sistema decide quais regras de aprovação ela precisa cumprir (8.4).

Existe ainda **"Copiar como Novo Rascunho"**, que gera um rascunho novo com os mesmos itens, tipo e vínculos, sem as quantidades já entregues. A justificativa só é copiada quando o tipo é Emergencial. A urgência **não** é copiada: a cópia nasce **Normal**. A
data de necessidade também **não** é copiada. O **Número da OS** é copiado; a **OS cadastrada** também, se ela ainda existir (fechada inclusive) —
se foi excluída, a cópia vem só com o número escrito. O **Projeto** é copiado se ainda passar nas conferências da criação (acima; inativo
inclusive); se não passar mais (o projeto sumiu do cadastro ou a OS passou a ter outro projeto), a cópia vem sem projeto — nunca é recusada por ele. Se o sistema não conseguir conferir a OS (falha do banco), a cópia termina em erro e nada é
gravado; basta tentar de novo.

### 7.3 Requisição emergencial — o que fura e o que não fura

Escolher o tipo **Emergencial** tem **um único efeito**: a **justificativa passa a ser obrigatória**. A tela barra antes de enviar com o aviso *"Justifique a requisição emergencial"*, e o servidor valida de novo com *"Dados inválidos — justificativa: Requisição emergencial exige justificativa"* — inclusive ao salvar como rascunho.

**O que ela NÃO fura:**

- não pula a aprovação;
- não dispensa a segregação (o solicitante continua não podendo aprovar a própria);
- não dispensa a aprovação por valor;
- não dá prioridade de saldo, não reserva antes de ninguém e não fura nenhuma trava de estoque.

> Não confundir com a **Saída emergencial** do formulário de Movimentações (6.6), que é outra coisa: aquela dispensa o vínculo com OS/Projeto e marca a linha como pendente de regularização.

### 7.4 O que o requisitante vê de saldo — disponibilidade, não quantidade

Quando o material é pedido pelo **catálogo por setor**, o requisitante **não vê números de estoque**. Ele vê uma etiqueta de disponibilidade:

| Etiqueta | Condição exata |
|---|---|
| **Em estoque** | estoque do material ≥ quantidade pedida |
| **Parcial** | estoque maior que zero, porém menor que a quantidade pedida |
| **Sem estoque** | estoque zerado ou negativo — e também quando o material não existe ou está inativo |

O catálogo do requisitante **remove** do retorno, um a um, os campos: quantidade atual, quantidade mínima, quantidade máxima, quantidade reservada, quantidade bloqueada, quantidade em inspeção, quantidade em poder de terceiros, custo unitário, custo médio, valor em estoque e quantidade disponível.

**Por que assim:** o catálogo existe para *pedir*, não para *administrar*. A etiqueta responde a única pergunta que interessa a quem pede — "dá para atender o que eu estou pedindo?" — sem expor posição de estoque e custo a quem não tem papel de estoque.

**Detalhe técnico que precisa ser dito:** a etiqueta é calculada sobre o **físico**, não sobre o disponível. Um material inteiramente reservado para outro projeto ainda aparece como **Em estoque** para quem está montando o pedido. Quem decide de verdade é a aprovação e a separação, que trabalham com o **disponível**.

### 7.5 Entrega — como o estoque baixa

A entrega informa a quantidade atendida por item e é o **único momento em que o material sai fisicamente**. Ela passa pelo mesmo motor de qualquer saída manual: auditoria, saldo por localização, localização bloqueada respeitada e a guarda de saldo.

Regras:

- Só é possível entregar a partir de **Em Separação**, **Pronta p/ Retirada** ou **Parcialmente Atendida** → *"Requisição deve estar em separação, pronta para retirada ou parcialmente atendida"*.
- O teto por item é `mínimo(pendente de entrega, separado ainda não entregue, disponível)`. Acima disso, a recusa **nomeia o material e mostra a conta**: *"Chapa 3mm: não é possível entregar 15 KG. Máximo: 8 (pendente: 15, disponível: 8)"* — *pendente* é o que falta entregar do item e *disponível* é o disponível do material somado ao que a reserva do item ainda segura. Depois de uma entrega parcial do item, se o separado ainda não entregue é menor que o pendente, o teto de material **comum** passa a ser `mínimo(pendente, disponível, separado ainda não entregue + separável)` — o restante pode sair sem nova separação, mas a parte que passa do que o item tem na caixa fica limitada ao **separável** do item (10.2): essa entrega não leva o material que está separado, sem reserva, para outro pedido. Com os 4 da prateleira na caixa de outra requisição, entregar 4 assim é recusado com *"Parafuso: não é possível entregar 4 PC. Máximo: 0 (pendente: 4, disponível: 4)"* — o *disponível* da mensagem não desconta a caixa; o *Máximo*, sim. Na tela, nesse caso, a requisição não oferece **Completar Entrega** e diz *"Atendimento parcial — itens pendentes aguardam reposição de estoque."*.
- **Dois itens do mesmo material na mesma requisição dividem o que está livre.** O que cada item tem na caixa e o que a reserva dele ainda segura são **dele**; o que passa disso (a parte da segunda rodada, acima) sai do mesmo saldo livre para os dois. A entrega confere todos os itens **antes da primeira baixa**, na ordem da requisição, já descontando de cada item o que os anteriores do mesmo material levam: com os dois itens já entregues em parte, a caixa vazia e 2 PC livres, entregar 2 em cada um é recusado antes de qualquer baixa com *"Parafuso M8: não é possível entregar 2 PC. Máximo: 0 (pendente: 2, disponível: 0)"* — os números do segundo item, depois do que o primeiro leva —, e 2 + 0 ou 1 + 1 são aceitos. Itens de materiais diferentes não se descontam.
- **Material com disponível negativo não sai pela entrega.** O disponível do material (6.1) — físico menos **todo** o reservado (inclusive o desta requisição), o bloqueado, o em inspeção e o em poder de terceiros — fica negativo quando material já reservado é bloqueado ou vai para inspeção além do que estava livre, ou quando reservas passam do que existe. Nesse caso, a menos que a saída com saldo negativo esteja permitida (6.1), **nada** desse material sai pela entrega — nem a parte que a reserva da própria requisição segura, nem o excedente. O detalhe da requisição mostra 0 a entregar, a Fila de separação mostra **Aguardando saldo** em vez de **Entregar** (10.6), e a recusa acontece antes de qualquer baixa, com *Máximo* e *disponível* 0 e um trecho que diz o que está retido e a saída. Com 4 Porcas reservadas e separadas, estoque 4 e 1 bloqueada:

  > *"Porca: não é possível entregar 3 PC. Máximo: 0 (pendente: 4, disponível: 0) — o disponível de Porca está negativo (1 PC bloqueados): nada dele sai pela entrega até liberar da reserva desta requisição o que está retido, ou desbloquear"*

  O que está retido aparece na ordem *"⟨n⟩ ⟨un⟩ bloqueados"*, *"⟨n⟩ ⟨un⟩ em inspeção"*, *"⟨n⟩ ⟨un⟩ em terceiros"*, só os maiores que zero, separados por vírgula. A saída depende da reserva do item: se a reserva desta requisição para o item é **maior** que o que falta (reserva do item + disponível do material > 0), o trecho manda *"liberar da reserva desta requisição o que está retido, ou desbloquear"* — no exemplo, liberar 1 da reserva (9.6) e a entrega de 3 sai. Senão — o item não tem reserva, ou ela não cobre o que falta —, liberar a própria reserva não muda nada do que a requisição pode entregar, e o trecho termina em *"nada dele sai pela entrega até liberar outra reserva deste material ou desbloquear"* (a reserva de outra requisição ou uma reserva manual do mesmo material). Sem nada bloqueado, em inspeção ou em terceiros (reservas acima do físico), o trecho diz *"(reservado além do físico)"* e termina em *"…até liberar da reserva desta requisição o que passa do físico"* ou *"…até liberar outra reserva deste material"*. Com o disponível do material zero ou positivo, a recusa é a de sempre, sem o trecho.
- **Peça em inspeção que segura a entrega é dita na recusa.** O que está em inspeção (o material recebido que aguarda a decisão da inspeção, 14.6 e 15.2) não entra no disponível. Quando é ele que limita — com a inspeção somada ao disponível, o máximo do item seria maior —, a recusa ganha um trecho que diz quanto está em inspeção e em que lote:

  > *"Parafuso: não é possível entregar 4 un. Máximo: 1 (pendente: 4, disponível: 1) — 3 un em inspeção (lote L1) só saem depois de decidida a inspeção"*

  Com a inspeção em mais de um lote, *"(lotes L1 2, L2 1)"* (na ordem do código do lote); com parte num lote e parte sem lote, *"(lote L1 2, sem lote 1)"*; sem lote nenhum, sem o parêntese. Quando o limite é o pendente ou o que está na caixa (decidir a inspeção não mudaria o máximo), a recusa é a de sempre, sem o trecho; com o disponível do material negativo, vale o trecho anterior (que já nomeia o que está em inspeção). O detalhe da requisição e a janela de entrega já oferecem só o que pode sair (no exemplo, 1).
- **Material crítico só sai na quantidade separada e ainda não entregue**, sempre — inclusive depois de uma entrega parcial. O detalhe da requisição e a janela de entrega mostram para ele, no máximo, o que está na caixa. Acima disso: *"Chapa 3mm: material crítico só sai depois de separado e conferido — 9 excede o separado ainda não entregue (0). Separe o restante e peça a segunda conferência."*
- **Com material crítico na caixa, a entrega exige a conferência da separação** (10.3): *"Esta requisição tem material crítico separado e ainda não passou pela segunda conferência. Peça a outra pessoa do almoxarifado para conferir a separação antes de liberar ou entregar."* A recusa acontece antes de qualquer baixa.
- Se nada foi informado → *"Informe ao menos uma quantidade maior que zero para entregar"*.
- Se todos os itens foram atendidos por completo, o status vira **Entregue**; senão, **Parcialmente Atendida**.
- **Duas entregas da mesma requisição ao mesmo tempo acontecem uma depois da outra** (duas abas, dois almoxarifes). A segunda espera a primeira terminar e só então lê a requisição — com o que a primeira já entregou. Com 4 separados e duas entregas de 2 clicadas juntas, as duas são aceitas, o item fica com 4 entregues (a soma do que saiu) e a requisição, **Entregue**. Com duas entregas de tudo, a segunda encontra a requisição já **Entregue** e é recusada com *"Requisição deve estar em separação, pronta para retirada ou parcialmente atendida"* — nada sai a mais. O mesmo vale entre a entrega e os outros gestos da requisição que passam por essa fila: separar, liberar para retirada, excluir e encerrar (10.4, 7.6). Requisições diferentes só esperam umas pelas outras quando têm **material em comum**: a entrega espera a separação, a entrega e a aprovação em andamento de outra requisição com o mesmo material (e a nota, a inspeção e a não conformidade desse material — 9.3d), e vice-versa.

**A janela de entrega já vem preenchida** com o máximo de cada item — e, entre itens do mesmo material, com o que sobra depois dos anteriores: os dois itens do exemplo acima abrem com **2** e vazio. O limite do campo de cada item acompanha o que se digita no outro (digitar 1 no primeiro libera 1 para o segundo). O mesmo preenchimento vale para **Completar Entrega**, **Entregar escolhendo de onde sai…** e o botão de um clique **Confirmar Entrega e Baixar Estoque**. Em material com controle por lote e saldo em lote impedido, o máximo de cada item desconta esse saldo (nunca abaixo de 0) e não passa do que o item entregaria sozinho num clique — a parte guardada da separação dele mais o que cabe no automático (abaixo): com 4 separados, 2 no *L1* e 3 no *L2* bloqueado, a janela e o botão de um clique trazem **2**. Entre itens do mesmo material, o que cabe no automático é **dividido**, na ordem do pedido: cada item leva a parte guardada da separação dele (que não é dividida) mais o que sobra do automático depois dos itens anteriores — com 5 no *L1* vencido, 3 no *L2* e dois itens de 3 separados sem endereço, a janela abre com **3** e vazio, e o segundo aceita até o que o primeiro deixa (digitar 1 no primeiro libera 2). Quando a peça de um item foi separada de um lote que **não sai** — o lote ficou bloqueado, reprovado ou vencido, ou tem peça presa que não deixa sair a parte separada (a conta do lote, abaixo) —, essa parte não conta: o máximo é o que **"Qualquer endereço (automático)"** entrega. A divisão supõe que a parte guardada de cada item sai de onde foi separada; escolhendo outro endereço no **Sai de**, a janela pode aceitar mais do que a entrega deixa — a entrega recusa antes de baixar. A conta supõe que a peça bloqueada do material está no lote impedido; quando ela está num lote que pode sair, a janela pode oferecer mais do que a entrega aceita — a entrega recusa antes de baixar. Quando um ajuste de contagem deixou o estoque abaixo do que está separado, a janela pode oferecer mais do que a entrega aceita — a entrega recusa antes de baixar, e basta diminuir a quantidade. Com a janela de entrega aberta, voltar para a aba do navegador recarrega a requisição e **mantém as quantidades digitadas**, pela mesma regra da separação (10.2): fica o digitado de cada item que continua na janela, mesmo acima do novo máximo — a entrega recusa com a conta (*"⟨material⟩: não é possível entregar ⟨X⟩ ⟨un⟩. Máximo: …"*) e a janela continua aberta —, e o item que saiu dela não vai.

**De onde sai — "Sai de".** A janela de entrega (aberta por **Entregar escolhendo de onde sai…** ou por **Completar Entrega**) mostra, em cada item, o campo **Sai de**. A primeira opção, **"Qualquer endereço (automático)"**, é a regra geral da saída: o sistema tira primeiro do endereço padrão do material e depois dos endereços com mais saldo. As outras opções são os endereços onde o material está, com o lote quando houver, no formato *"A-01 (10)"* ou *"B-02 — lote L-7 (4)"* — só endereços com saldo positivo aparecem. Quando **outras requisições em andamento** já separaram daquele endereço e lote e ainda não entregaram (só a parte separada de lá; requisição entregue, cancelada ou excluída não conta), a opção diz quanto sobra, a sobra primeiro: *"B-02 — lote L-7 (sobra 2 de 6; 4 para outras)"* — 6 no endereço, 4 separados para outras, 2 livres; com tudo separado, *"(sobra 0 de 6; 6 para outras)"*, e a opção continua na lista. Quando o **lote** da opção tem peça presa — bloqueada nele ou em inspeção —, a opção diz também quanto pode sair do lote inteiro: *"XB-01 — lote L1 (4) — do lote podem sair 3 (1 bloqueada)"*, *"C-03 — lote L9 (3) — do lote podem sair 0 (1 bloqueada, 2 em inspeção)"* (*"pode"* no singular abaixo de 2); o número já desconta o que outras requisições separaram do lote. Lote sem peça presa: o formato de sempre. Enquanto alguma parte do item sai pela regra automática — o **Sai de** em **"Qualquer endereço (automático)"** escolhido, ou sem nada escolhido num item sem origem da separação, ou, num item com origem da separação ainda por entregar, a quantidade passando da parte separada de lá (o resto é automático) — e algum lote do material tem peça presa, aparece embaixo do campo, em cinza: *"Peças presas que a entrega automática não leva: lote L1 — 1 bloqueada; lote L9 — 1 bloqueada, 2 em inspeção."* — cada lote uma vez, mesmo guardado em mais de um endereço, com *"bloqueada"* no singular abaixo de 2; os lotes bloqueados, reprovados ou vencidos ficam de fora (a opção deles já diz *"não sai"*). É só informação: a entrega automática já deixa essas peças no lote (7.5). Escolhido um endereço, a frase some — a opção escolhida já diz o do lote. A janela de **separação** não mostra esta frase (o automático da separação não escolhe lote). Quando o **lote** da opção está **bloqueado**, **reprovado** ou **vencido** sem liberação (a mesma situação que o extrato mostra, 6.9 — o dia é o de Brasília), a opção diz a situação no lugar do *"do lote podem sair"* — de um lote assim nada sai: *"Z-02 — lote L2 (6) — Bloqueado: não sai"*, *"— Reprovado: não sai"*, *"— Vencido em 10/11/2026: não sai"*, *"— Bloqueado · Vencido em 10/11/2026: não sai"*, *"— Validade a corrigir: 31/03/2027: não sai"* (validade gravada que não é uma data) ou *"— Impedido: não sai"*; a sobra continua antes (*"Z-02 — lote L2 (sobra 5 de 6; 1 para outras) — Bloqueado: não sai"*). Essa opção vem **desabilitada** (não dá para escolher), inclusive quando é a **origem da separação** do próprio item. Quando a origem da separação do item — com parte separada de lá ainda por entregar — está num lote assim, a janela **não** a escolhe: o **Sai de** abre em *"Escolha de onde sai (o lote da separação não sai)"* (nada escolhido) e embaixo, em amarelo: *"Já separado de Z-02 — lote L2: Bloqueado. Essa parte não sai até o lote ser liberado na tela Lotes e Séries — na entrega, escolha outro endereço."*. Enquanto um item com quantidade estiver assim, o **Confirmar Entrega** fica apagado (dica *"Escolha de onde sai cada item com o lote da separação impedido"*): escolha outro endereço, **"Qualquer endereço (automático)"** (é uma troca, registrada como abaixo) ou zere a quantidade do item. Escolhido outro endereço, a opção *"Escolha de onde sai…"* some da lista. Quando a lista de endereços não carrega, vale a situação do lote lida com a requisição. Quando a opção escolhida está num lote assim, aparece embaixo do **Sai de**: *"Lote L2: Bloqueado. Nada sai dele até o lote ser liberado na tela Lotes e Séries — escolha outro endereço."*. Na entrega, o que **outros itens desta mesma requisição** separaram dali (a parte separada de lá e ainda não entregue) também sai da sobra e aparece como *"desta"*: *"A-01 (sobra 1 de 3; 2 desta)"*, ou *"A-01 (sobra 0 de 3; 1 para outras, 2 desta)"* com outras requisições; o que o **próprio** item separou dali não entra (sai com ele). Quando o outro item sai junto, na mesma entrega, a conferência ao confirmar conta só o que ele leva — a opção pode mostrar menos do que cabe, nunca mais. É a mesma conta que a entrega faz quando o endereço escolhido não é a origem da separação do item (abaixo). O número é o de quando a janela abriu; a conferência ao confirmar lê o momento. **Quanto pode sair da opção escolhida.** Quando o **Sai de** escolhe um endereço que **não** é a origem da separação do próprio item (endereço e lote exatos), a janela limita a quantidade do item ao que pode sair dali: a sobra da opção menos o que os **outros itens desta requisição** ocupam no mesmo endereço e lote — o que fica separado lá depois desta entrega (a parte separada de lá menos o que o outro item entrega agora) mais o que eles tiram dali nesta entrega — e, quando o lote tem peça presa, também o *"do lote podem sair"* menos o que os outros itens ocupam no lote. Na própria origem da separação, o limite é o maior entre a parte separada de lá e essa conta. Ao escolher a opção, a quantidade acima do limite desce para ele (com limite 0 a quantidade fica, para o item não sair da entrega sem aviso), e embaixo do campo aparece, em cinza, *"Daqui podem sair até 4 PC."* sempre que o limite é menor que o máximo do item. Digitando acima dele, a frase vira *"Daqui só podem sair 4 PC nesta entrega. Diminua a quantidade ou escolha outro endereço."* e o **Confirmar Entrega** fica apagado, com a dica *"Diminua a quantidade: o endereço escolhido não tem tudo isso"*. O limite é um teto: quando outro item desta requisição sai junto de outro lugar, a conferência ao confirmar ainda pode recusar um pouco abaixo dele (a conta abaixo). Escolher uma opção diz ao sistema exatamente de qual endereço, e de qual lote, o item sai. Regras:

- **A escolha é exata.** O endereço escolhido (no lote escolhido) tem de cobrir a quantidade inteira do item; o sistema **não completa** com outro endereço. Senão: *"Chapa 3mm: O saldo em A-01 (3) não cobre a quantidade (5) — a saída tiraria de outros endereços"*. A mesma conferência é refeita depois da baixa: se outra entrega levou o saldo daquele endereço ao mesmo tempo, a segunda é recusada com *"Chapa 3mm: O saldo em A-01 mudou durante a saída e não cobre mais a quantidade — confira e tente de novo"*, e nada dela fica gravado.
- **Tudo o que foi escolhido é conferido antes de qualquer baixa**, em todos os itens: se um item tem escolha inválida, **nenhum** item é entregue. Recusas, sempre com o nome do material na frente: *"Chapa 3mm: Localização A-01 está bloqueada"*, *"Chapa 3mm: Localização de origem não encontrada"*, *"Chapa 3mm: Lote não pertence a este material"*, *"Chapa 3mm: Lote L-7 esta bloqueado e nao pode ser utilizado"* (e a de lote vencido sem liberação, a mesma da movimentação — 4.3).
- **A localização padrão bloqueada também é conferida antes de qualquer baixa.** A parte automática de um material sem **Controle por lote** e sem número de série, quando não sai por prateleira (sem **Sai de**, sem origem da separação e sem as prateleiras de onde a caixa foi separada), passa pela regra da Saída sem origem (6): a localização padrão do material é conferida, mesmo que o saldo esteja em outra prateleira. Com ela bloqueada, a entrega é recusada antes de baixar qualquer item da requisição: *"Chapa 3mm: Localização P-09 está bloqueada"*. Quando o mesmo material tem, na mesma entrega, itens com prateleira escolhida (o **Sai de** ou a origem da separação, sem lote) e um item no automático, a conferência conta o que os itens com prateleira vão tirar de cada prateleira antes: se, depois disso, o automático ainda sairia sem prateleira, a entrega é recusada da mesma forma, antes de baixar qualquer item; se ele passar a sair por prateleira (peças separadas para outra requisição na prateleira que ele usaria), a entrega passa. As outras prateleiras de onde a caixa foi separada (10.2) entram na mesma conta: o que sai de cada uma (o que ela tem livre na hora — prateleira bloqueada não dá nada) é contado antes do automático; com a padrão bloqueada e o resto saindo sem prateleira, a entrega é recusada antes de baixar qualquer item. Exemplo: 3 em *A-01*, 2 em *B-02* e 3 em *C-03*, item de 5 separado 3 de *A-01* e 2 de *B-02*, *B-02* e a padrão *P-01* bloqueadas → *"Chapa 3mm: Localização P-01 está bloqueada"*, nada sai; com *B-02* livre, sai 3 de *A-01* e 2 de *B-02*. Com vários itens do mesmo material no automático, a conferência segue cada um na ordem em que saem, contando o que os anteriores tiram de cada prateleira: o primeiro que sairia sem prateleira faz a entrega ser recusada antes de baixar qualquer item, e a recusa nomeia o item que sai primeiro entre os que seriam recusados. Num material com **Controle por lote** que aceita saldo negativo (no cadastro ou para todos, 6.1), a parte automática sai do lote sem prateleira e também passa pela regra da Saída sem origem: com a padrão bloqueada, a entrega é recusada antes de baixar qualquer item (exemplo: *L1* 2 em *A-01*, *L2* 2 em *B-01*, item de 2 separado 1 de *A-01 — L1* e 1 sem escolher → *"Chapa 3mm: Localização P-01 está bloqueada"*, nada sai). A exceção é o material desse tipo com peça de algum lote separada para uma requisição em andamento: a parte automática pode então sair pela prateleira separada, e a padrão é conferida só na hora da baixa do automático, depois dos itens anteriores. Com prateleira escolhida com lote num material sem saldo negativo, a padrão é conferida na hora da baixa do automático, e o que os itens anteriores já baixaram fica entregue.
- **Dois itens do mesmo material** saindo do mesmo endereço e lote somam: o endereço precisa cobrir a soma. Um item com **só o lote** escolhido (sem endereço) tira desse lote em qualquer endereço, **depois** dos itens que saem de um endereço do mesmo lote: o lote inteiro precisa cobrir a soma dos dois. Com o lote *L-7* só em A-01, com 2, um item com o lote *L-7* sem endereço e outro separado de A-01 no lote *L-7*, 2 cada, a entrega é recusada antes de qualquer baixa com *"Chapa 3mm: Saldo insuficiente no lote L-7. Disponível: 0 KG"* — o *Disponível* já descontado do que o outro item leva. Em material que permite saldo negativo (6.1) essa soma não é conferida.
- **O que já está separado dali não conta como livre** — quando o endereço escolhido **não** é a origem da separação do próprio item (outro endereço; o mesmo endereço com outro lote, quando a separação disse o lote; ou item separado sem origem, no automático), e também quando **é** a origem do item mas a quantidade passa da parte separada de lá. Do saldo do endereço (no lote escolhido — ou no lote das séries escolhidas, num material com série), o sistema desconta: o que **outras requisições em andamento** separaram de lá e ainda não entregaram — a parte que foi separada daquele endereço, seja a primeira prateleira de onde a outra requisição separou, seja uma das outras prateleiras da caixa dela (10.2); requisição entregue, cancelada ou excluída não conta —; e o que **outros itens desta mesma requisição** separaram de lá (endereço e lote exatos) e fica guardado depois desta entrega — o item que não sai nesta entrega, pela parte separada de lá e ainda não entregue; o que sai nesta entrega da própria origem, só pelo que sobra dela depois. O que os outros itens **desta mesma entrega** tiram do mesmo endereço e lote também entra na conta, qualquer que seja a ordem deles. Se o que sobra não cobre a quantidade, a entrega é recusada **antes de qualquer baixa**, nada é gravado e a janela continua aberta: *"Chapa 3mm: em A-01, lote L1 há 6 para esta entrega, mas 4 já está separado dali para outra requisição (⟨número da requisição⟩); sobra 2, que não cobre a quantidade (4). Escolha outro endereço ou deixe "Qualquer endereço (automático)""*. Com mais de uma requisição: *"… mas 4 já estão separados dali para outras requisições (⟨número⟩, ⟨número⟩) …"*, na ordem em que as requisições foram criadas. Só com outro item desta requisição: *"Chapa 3mm: em A-01 há 3 para esta entrega, mas 2 já está separado dali para outra peça desta requisição; sobra 1, que não cobre a quantidade (2). Escolha outro endereço ou deixe "Qualquer endereço (automático)""* (com dois ou mais itens, *"… mas 2 já estão separados dali para outras peças desta requisição; …"*). Com os dois: *"… mas 2 já está separado dali para outra requisição (⟨número⟩) e 2 para outra peça desta requisição; sobra 2, …"* (*"… e 2 para outras peças desta requisição …"* com dois ou mais itens). Sem lote, sem o trecho *", lote L1"*; com outros itens desta entrega no mesmo endereço e lote, *"há 4 (já contando 2 desta entrega) para esta entrega"*; a sobra nunca aparece negativa. Quando o saldo do endereço sozinho já não cobre, vale a recusa da escolha exata, acima — menos quando o que falta é o que **outros itens desta mesma entrega** tiram dali: no item com o **Sai de** escolhido à mão, se o saldo do endereço menos o que outras requisições separaram de lá e o que outros itens desta requisição, fora desta entrega, deixam separado de lá cobriria a quantidade e o que os outros itens desta entrega pedem dali não deixa, a recusa diz isso: *"Chapa 3mm: em A-01 há 3 para esta entrega, mas 2 saem dali nesta entrega para outra peça desta requisição; sobra 1, que não cobre a quantidade (3). Escolha outro endereço ou deixe "Qualquer endereço (automático)""* (*"1 sai"* abaixo de 2; *"para outras peças"* com dois ou mais itens; *"em A-01, lote L1 há …"* com lote). A origem da separação num clique continua com a recusa de *"não serve mais"* (abaixo). E, numa entrega com vários itens, essa conferência é feita primeiro nos outros itens, e depois nos que escolheram outro endereço (ou a própria origem acima da parte): a recusa cai no item escolhido à mão, não no que veio pronto da separação. **Não desconta:** o **Sai de** igual à origem da separação do próprio item até a parte separada de lá (o que a janela já traz; a origem separada sem lote vale aqui só para o saldo sem lote — com um lote escolhido, desconta, como diz o fim deste item), a entrega sem escolha, **"Qualquer endereço (automático)"** e a escolha de só o lote (que tem a conta dela, abaixo). Com a janela aberta, a recusa por saldo — toda recusa que termina em *"não cobre a quantidade"* — faz a janela reler sozinha a lista do **Sai de**: a opção recusada passa a mostrar a sobra de agora (*"XB-01 — lote L1 (sobra 2 de 6; 4 para outras)"*), e o que foi escolhido e as quantidades ficam como estavam — se a prateleira escolhida ficou vazia, ela some da lista e o item passa a **"Qualquer endereço (automático)"**, que é o que a próxima confirmação manda. A conta é por endereço **e** lote exatos. Num material com **Controle por lote** que ainda tem saldo **sem lote** num endereço (o saldo de antes de ligar o controle), a separação de A-01 sem lote só aceita esse saldo sem lote (com tudo em lotes: *"Chapa 3mm: O saldo em A-01 (0) não cobre a quantidade (4) — a saída tiraria de outros endereços"*), e a entrega que escolhe *"A-01 — lote L1"* só tira do lote L1 — a peça separada sem lote fica onde está. E a própria peça separada de A-01 **sem lote** que escolhe na entrega um **lote** de A-01 passa por esta conta (o lote escolhido não é o saldo onde ela foi separada): *"Chapa 3mm: em A-01, lote L1 há 4 para esta entrega, mas 2 já está separado dali para outra requisição (⟨número⟩); sobra 2, que não cobre a quantidade (3). …"*.
- **O lote escolhido não leva a peça presa.** Quando o **Sai de** tem lote (endereço e lote, só o lote, ou a origem da separação com lote) e esse lote tem peça bloqueada nele ou em inspeção, além do saldo do endereço o lote inteiro tem de cobrir: **pode sair do lote** = saldo do lote (em todos os endereços) − o que está **em inspeção** nele − o que está **bloqueado** nele (peça devolvida para Quarentena com o lote, peça reprovada na inspeção ainda sem destino, peça enviada a terceiro e não devolvida — a mesma conta da entrega automática) − o que **outras requisições em andamento** separaram desse lote, em qualquer endereço, e o que **outras peças desta requisição** deixam separado dele depois desta entrega − o que os **outros itens desta entrega** pedem do mesmo lote (todos, antes ou depois na lista — a mesma entrega tem a mesma resposta em qualquer ordem dos itens). Se não cobre, a entrega é recusada antes de qualquer baixa: *"Chapa 3mm: no lote L1 há 4 PC, mas só 3 podem sair nesta entrega: 1 PC está bloqueada nele (quarentena, reprovação na inspeção ou com terceiro); não cobre a quantidade (4). Escolha outro lote ou deixe "Qualquer endereço (automático)""*. Cada parte aparece só quando é maior que zero, nesta ordem: *"⟨n⟩ PC está bloqueada nele (…)"* (*"estão bloqueadas"* de 2 em diante), *"⟨n⟩ PC em inspeção"*, *"⟨n⟩ PC já separadas dele para outras requisições ou outras peças desta"*, *"⟨n⟩ PC já pedidas nesta entrega"*; com menos de 2 podendo sair, *"só 1 pode sair"*. Quando o lote é o da **origem da separação** (a entrega num clique), a recusa é a de origem que não serve mais: *"Chapa 3mm: a origem da separação (XB-01) não serve mais (no lote L1 há 4 PC, mas só 3 podem sair nesta entrega: …; não cobre a quantidade (4)) — entregue escolhendo de onde sai"* — isso acontece quando o lote ganhou peça presa depois da separação. A tela já sabe disso antes do clique: o botão **Confirmar Entrega e Baixar Estoque** vem apagado, com *"Chapa 3mm: separado de XB-01 — lote L1: das 4 PC separadas dele, só 3 podem sair (peça presa no lote). A entrega direta sairia de lá e seria recusada — use "Entregar escolhendo de onde sai…"."* (*"só 1 pode sair"*, *"nenhuma pode sair"*; com uma peça, *"da 1 PC separada dele"*), e **Entregar escolhendo de onde sai…** abre o item em **"Qualquer endereço (automático)"**. Esta conta vem depois das outras recusas do **Sai de** e só vale em material com **Controle por lote** sem número de série; lote sem peça presa não é conferido — exceto na escolha de **só o lote**, quando o lote tem peça separada para outra requisição (abaixo). A entrega automática não passa por ela (já não tira a peça presa — abaixo).
- **Só o lote, sem endereço: sai das prateleiras livres do lote.** Na entrega com só o lote escolhido (pela integração, sem a prateleira), em material com **Controle por lote** sem número de série, quando alguma prateleira do lote tem peça separada para **outra requisição em andamento** (ou separada por outra peça desta requisição e que fica depois desta entrega), o sistema: (1) confere o lote inteiro pela conta do item acima — o que outras requisições separaram dele sai do que pode sair, mesmo sem peça presa: *"Chapa 3mm: no lote L1 há 6 PC, mas só 2 podem sair nesta entrega: 4 PC já separadas dele para outras requisições ou outras peças desta; não cobre a quantidade (4). Escolha outro lote ou deixe "Qualquer endereço (automático)""*; (2) confere as **prateleiras livres** do lote — para cada prateleira, o saldo dela menos o que está separado nela (para outra requisição, para outra peça desta, ou a parte do próprio item que fica separada ali), sem prateleira **bloqueada** e sem saldo sem endereço, menos o que os outros itens desta entrega tiram daquela prateleira e o que os itens anteriores com só o mesmo lote levam: *"Chapa 3mm: no lote L1 só 1 pode sair de prateleira livre nesta entrega — o resto do lote está separado para outras requisições ou outras peças desta, em prateleira bloqueada ou sem endereço; não cobre a quantidade (2). Escolha a prateleira no "Sai de" ou deixe "Qualquer endereço (automático)""* (*"só 0 podem"*, *"só 3 podem"*); as duas recusas vêm antes de qualquer baixa e nada é gravado, também em material que permite saldo negativo; (3) baixa pelas prateleiras livres — a padrão do material primeiro, depois a de mais saldo —, uma saída por prateleira, cada uma com o endereço no histórico. Exemplo: lote L1 com 4 em XB-01 (todas separadas para outra requisição) e 2 em XB-02; entregar 2 escolhendo só L1 → sai de XB-02, e a outra requisição continua entregando as 4 de XB-01. Lote sem peça separada para ninguém: como sempre — uma saída pelo lote, da prateleira padrão e depois da de mais saldo. Em qualquer caso, quando o lote escolhido só tem peças em prateleira bloqueada na hora em que a entrega chegaria a ele (de saída, ou porque outra parte da mesma entrega esvaziou antes a prateleira livre dele), a entrega inteira é recusada antes de qualquer baixa com *"Chapa 3mm: Localização B-01 está bloqueada"*, e nada sai; um lote que ainda tem peça numa prateleira livre sai inteiro, como sempre (primeiro a livre, depois a bloqueada). Em material que aceita saldo negativo (no cadastro ou para todos) a saída pelo lote não olha a prateleira do lote, e sim a **localização padrão** do material: com ela bloqueada, a entrega inteira é recusada antes de qualquer baixa com *"Chapa 3mm: Localização P-01 está bloqueada"*. Com número de série, o lote vem das séries e a saída é como sempre.
- **Confirmar endereço lido.** Com uma origem escolhida, o campo **"Confirmar endereço lido"** aceita a leitura da etiqueta do endereço (ou o código digitado) e confere com a origem escolhida — a mesma regra da movimentação (6.2b): *"Chapa 3mm: Endereço lido (B-02) não confere com a localização de origem (A-01) — se a etiqueta é antiga, reimprima"*. Sem origem escolhida o campo fica desabilitado, com a dica *"Para confirmar a leitura, escolha antes de onde o item sai."*
- **A origem da separação.** Quando o item foi separado dizendo de onde (10.2), a entrega sai **dali** sem que ninguém precise escolher de novo — inclusive pelo botão **"Confirmar Entrega e Baixar Estoque"**, que entrega tudo o que foi separado em um clique. Na janela de entrega, o **Sai de** desse item já vem com a origem da separação escolhida — menos quando o lote dela está bloqueado, reprovado ou vencido (acima), ou quando a **prateleira** dela foi bloqueada depois da separação: aí vem *"Escolha de onde sai (a prateleira da separação está bloqueada)"*, com *"Já separado de XA-01: a prateleira está bloqueada. Essa parte não sai até a prateleira ser desbloqueada na tela Localizações — na entrega, escolha outro endereço."*, e o **Confirmar Entrega** espera a escolha; o botão **"Confirmar Entrega e Baixar Estoque"** fica apagado com *"Chapa 3mm: separado de XA-01 — a prateleira está bloqueada. A entrega direta sairia de lá e seria recusada — use "Entregar escolhendo de onde sai…"."*. Em qualquer item, a prateleira bloqueada aparece no **Sai de** da entrega apagada, com *" — prateleira bloqueada"* (a saída de uma prateleira bloqueada é recusada com *"Localização ⟨código⟩ está bloqueada"*). Nesse caso o botão **"Confirmar Entrega e Baixar Estoque"** também fica **apagado** e embaixo dele aparece, por item: *"Chapa 3mm: separado de Z-02 — lote L2 (Bloqueado). A entrega direta sairia de lá e seria recusada — use "Entregar escolhendo de onde sai…"."* (com *Reprovado*, *Vencido em 10/11/2026* — as palavras do extrato); o **Entregar escolhendo de onde sai…** continua disponível. A situação do lote é a lida com a requisição (relida ao voltar para a aba); na janela de entrega, basta essa leitura ou a lista de endereços dizer que o lote está impedido para o **Confirmar Entrega** esperar a escolha — inclusive quando o lote é bloqueado com a janela já aberta. A origem da separação vale **para a parte que foi separada dali e ainda não foi entregue** — o item guarda o endereço (e o lote) **e quanto** saiu dele; o detalhe mostra *"separado de A-01 (3 PC)"*. Quando o item foi separado em duas vezes (3 de A-01 e 3 no automático, por exemplo — 10.2), ou quando a entrega passa do separado (depois de uma entrega parcial o teto de material comum sobe), a entrega **se divide**: a parte de A-01 sai de A-01 — com a mesma exigência de saldo da escolha exata —, e o restante sai pela regra automática. Toda entrega que sai da origem desconta da parte dela o que saiu de lá. Na janela, quando a entrega passa da parte, o **Sai de** vem em automático e o item avisa: *"3 PC sai de A-01 (o que foi separado de lá); o restante, automático. Se lá não houver mais essa quantidade, a entrega é recusada — escolha de onde sai."* (com *" — lote L-7"* quando houver); com a entrega até a parte, o **Sai de** vem na origem. **As outras prateleiras da separação** (10.2) saem de lá também, sem escolher: na entrega sem **Sai de** escolhido, depois da parte da origem, sai de cada outra prateleira — na ordem em que foi separada — até o que foi separado dali, desde que ela ainda tenha essas peças **livres**: o saldo dali (no lote exato) menos o que outras requisições em andamento separaram de lá (da primeira prateleira delas ou das outras), endereço não bloqueado e lote que pode sair (descontado o que está em inspeção ou preso no lote). O que ela não tiver sai pela regra automática, sem recusa. Com A-01 3 e B-02 2 separados, a entrega de um clique de 5 tira 3 de A-01 e 2 de B-02. Na janela, o aviso passa a dizer as duas: *"3 PC sai de A-01 (o que foi separado de lá); 2 PC de B-02, se ainda estiverem lá; o restante, automático. Se em A-01 não houver mais essa quantidade, a entrega é recusada — escolha de onde sai."* (sem *"o restante, automático"* quando a quantidade acaba nelas); com a origem já entregue, *"Sai 2 PC de B-02, se ainda estiverem lá (o que foi separado de lá); o restante, automático."*. Não vale com um **Sai de** escolhido, com *"Qualquer endereço (automático)"* escolhido, nem para item com número de série (as séries escolhidas dizem de onde sai). O que sai de cada prateleira desconta dela (também quando o **Sai de** escolhido é exatamente uma delas, endereço e lote); o que sai da caixa sem dizer de onde (a devolução à prateleira, a entrega por outro endereço) tira primeiro o que não tem prateleira, depois as outras prateleiras da última para a primeira, e por último a origem. Num material com série, a parte automática sai do lote das séries escolhidas; num material com **Controle por lote**, do lote que vence primeiro (abaixo). Item separado **sem** origem sai pela regra automática.
- **Quando a origem da separação não serve mais** — o endereço perdeu saldo para outra saída, foi bloqueado, ou o lote foi bloqueado ou venceu —, a entrega é recusada **antes de qualquer baixa**, com o motivo e o caminho: *"Chapa 3mm: a origem da separação (A-01) não serve mais (O saldo em A-01 (1) não cobre a quantidade (5) — a saída tiraria de outros endereços) — entregue escolhendo de onde sai"*. Pelo botão **Entregar escolhendo de onde sai…**, escolha outro endereço ou **"Qualquer endereço (automático)"** — neste item, "automático" quer dizer **ignorar** a origem da separação. O sistema **não** troca de endereço sozinho: o histórico diria que saiu de onde não saiu. Se a lista de endereços não carregar, o **Sai de** mostra **"Planejada da separação (A-01)"** (a entrega usa a origem da separação) e "automático" continua disponível — menos quando a origem está num lote bloqueado, reprovado ou vencido: aí vem *"Escolha de onde sai (o lote da separação não sai)"* (acima).
- **Trocar de onde sai fica registrado.** Quando o item tem origem da separação e a entrega sai de **outro endereço** — ou do mesmo endereço com **outro lote**, quando a separação disse o lote — ou vai por **"Qualquer endereço (automático)"**, a entrega tira **primeiro** o que está na caixa e **não** veio da origem; só o que passa disso é troca. A conta: troca = a quantidade entregue (até a caixa) menos a parte da caixa que não veio da origem, nunca abaixo de zero. Com 6 na caixa, 3 deles de A-01, entregar 3 de B-02 **não** é troca (saem os 3 que não vieram de A-01, e a origem continua *"separado de A-01 (3 PC)"*); entregar 4 de B-02 é troca de 1. Quando haverá troca, a janela mostra **"Motivo da troca (opcional)"** com a dica *"Saindo de onde não foi separado — conte o porquê."*; sem troca, o campo não aparece. O motivo não é obrigatório. Com ou sem motivo, a troca fica registrada na requisição: quanto, separado de onde, saiu de onde, quem e quando. Na troca para **"Qualquer endereço (automático)"**, o registro diz o endereço quando todas as saídas do item tiraram de **um endereço só** — o bloco mostra *"MAT-1: 2 — separado de A-01 · saiu de B-02 (automático)"*, com *" — lote L-8"* antes do *"(automático)"* quando a saída foi de um lote só —; quando tiraram de mais de um endereço, do saldo sem endereço, ou deixaram um endereço negativo (material que permite saldo negativo), diz *"saiu de automático"* (com o lote quando foi um só). A troca escolhida à mão diz o endereço escolhido, sem *"(automático)"*; escolhido só o lote, sem endereço, diz *"saiu de automático — lote L-8"* — e aparece no bloco **"Substituições (N)"** do detalhe (10.1). Separação que não disse o lote vale para qualquer lote do endereço: sair do mesmo endereço em outro lote **não** é troca. Escolher "automático" num item com origem da separação conta como troca no que passa da parte sem origem (a conta acima), mesmo que o sistema acabe tirando do mesmo lugar. Sair da própria origem da separação não registra nada. O registro nunca é editado nem apagado — estornos e a exclusão da requisição não o desfazem.
- **Material com número de série: a entrega diz QUAIS séries saem.** Na janela de entrega, o item com série mostra **"Séries que saem"** — as séries em estoque do material (só as do lote escolhido no **Sai de**, se houver lote), com o endereço como dica — e o contador *"0 de 2"*. A série de um lote que não pode sair (situação *Bloqueado* ou *Reprovado*, ou vencido sem a liberação de vencimento) aparece **apagada** — não dá para marcá-la —, com o lote e a situação ao lado (*"· lote L2 — Bloqueado: não sai"*, *"· lote L2 — Reprovado: não sai"*, *"· lote L2 — Vencido em 10/11/2026: não sai"*), e embaixo da lista: *"Séries de lote bloqueado, reprovado ou vencido vêm apagadas: só saem depois que o lote for liberado na tela Lotes e Séries."*; ela não conta para o contador nem para o **Confirmar**. Do mesmo jeito vem apagada a série de um lote que **só tem peças em prateleira bloqueada** (nenhuma linha do lote com saldo numa prateleira livre ou sem endereço), com *"· lote L2 — só em prateleira bloqueada: não sai"* ao lado e, embaixo, *"Séries de lote guardado só em prateleira bloqueada vêm apagadas: só saem depois que a prateleira for desbloqueada na tela Localizações."* (material que aceita saldo negativo — no cadastro ou para todos — não tem essa marca: a saída dele não confere a prateleira do lote); o lote bloqueado, reprovado ou vencido diz a situação dele no lugar desta. A situação é a da hora em que a lista foi carregada (ao abrir a janela, ou ao recarregar depois de uma recusa — e aí a série marcada cujo lote ficou impedido, ou só em prateleira bloqueada, é desmarcada). Com o **Sai de** no automático, o lote das séries marcadas é o lote de onde o item sai, sem prateleira: se, na hora em que a entrega chegaria a esse item, o lote só tiver peças em prateleira bloqueada — inclusive porque outro item da mesma entrega esvaziou antes a prateleira livre dele —, a entrega inteira é recusada **antes de qualquer baixa** com *"Chapa 3mm: Localização B-01 está bloqueada"* (o código da prateleira bloqueada de onde o lote sairia), e nada sai, nem os outros itens. O mesmo vale para a parte de um item com série que **passa do que foi separado na prateleira da separação** (a caixa tem mais do que a parte separada ali, ou é a segunda rodada acima do separado): com o **Sai de** no automático, a parte separada sai da prateleira dela e o resto sai pelo lote das séries, sem prateleira — se, depois do que sai antes na mesma entrega (inclusive a própria parte separada), esse lote só tiver peças em prateleira bloqueada, a entrega inteira é recusada antes de qualquer baixa com a mesma frase. Se o lote ainda tiver peças numa prateleira livre, a entrega sai normalmente, mesmo que a série marcada esteja guardada na prateleira bloqueada (o saldo do lote sai primeiro das prateleiras livres). No material que aceita saldo negativo, quem é conferida nessa saída pelo lote é a localização padrão: com ela bloqueada, a recusa (*"Chapa 3mm: Localização P-01 está bloqueada"*) também vem antes de qualquer baixa. O **Confirmar** só libera quando cada item com série tem **exatamente** a quantidade marcada; quando o item tem origem da separação com lote e a entrega não diz de onde sai, as séries de **outro** lote que o da origem valem como a parte da caixa que não veio da origem (sem troca; acima dela, a troca do que passa, como saída automática) — se **toda** a caixa veio da origem, a entrega é recusada com *"Chapa 3mm: a origem da separação não serve mais (as series escolhidas nao sao do lote dela) — entregue escolhendo de onde sai"*; séries de lotes diferentes no mesmo item travam com *"Escolha séries de um lote só."*. As séries marcadas saem do estoque (passam a **Entregue**) junto com o saldo; o lote da saída é o lote delas. O botão de um clique **não** tem onde escolher série: para material com série ele é recusado com *"Chapa 3mm: material com controle de serie: informe 2 serie(s) para 2 unidade(s) — recebidas 0 — entregue escolhendo as series"*. Outras recusas, todas antes de qualquer baixa: *"Chapa 3mm: serie SN-004 nao esta em estoque deste material"*, *"Chapa 3mm: serie repetida na entrega"* (inclusive a mesma série em dois itens), *"Chapa 3mm: escolha series de um lote so"*, *"Chapa 3mm: as series escolhidas nao sao do lote escolhido"* e *"Chapa 3mm: material com controle de serie exige quantidade inteira"*. A série de um lote que não pode sair que chegue ao servidor mesmo assim (a lista carregada antes de o lote ser bloqueado, ou pela integração) também é recusada **antes de qualquer baixa** — nenhum item da entrega sai, nem os de outros materiais — com *"Chapa 3mm: Lote L2 esta bloqueado e nao pode ser utilizado"* (*"… esta reprovado …"*; vencido: *"Chapa 3mm: Lote L2 vencido em 2026-11-10 nao pode sair para consumo. Libere o vencimento do lote (PUT /api/almoxarifado/lotes/:id/liberar-vencimento) com justificativa, ou baixe por SUCATA/PERDA ou corrija por AJUSTE."*, com a data como está gravada); quando a separação tinha guardado a peça naquele lote e a entrega é a de um clique, *"Chapa 3mm: a origem da separação (A-01) não serve mais (Lote L2 esta bloqueado e nao pode ser utilizado) — entregue escolhendo de onde sai"*. Se outra entrega levou uma das séries enquanto a janela estava aberta, a recusa do servidor aparece e a lista de séries é recarregada.
- **Material com Controle por lote: a parte automática sai do lote que vence primeiro.** Num material com **Controle por lote** ligado, num item **sem** número de série, o que sai pela regra automática (sem **Sai de**, ou o que passa da origem da separação) não sai "de lote nenhum": sai dos lotes, um de cada vez, nesta ordem — só os lotes que **podem sair** (situação *Ativo* e não vencido, ou vencido com o vencimento liberado — 4.3), com saldo; a **validade mais próxima** primeiro; lote **sem validade** por último; empate pelo código do lote. É a mesma ordem do seletor de lote da Movimentação (4.4). Cada lote tira o que tem (o que falta passa ao próximo) e vira **uma saída no histórico, com o lote** — a parte acima da reserva e a parte que a reserva segura saem em saídas próprias. Exemplo: entrega automática de 4, com 2 no lote *L2* (vence em 5 dias) e 9 no *L1* (vence em 45): uma saída de 2 do *L2* e uma de 2 do *L1*; o *L2* fica com 0 e o *L1* com 7. O lote guardado **só** em endereço bloqueado vai para o fim dessa ordem: a entrega tira dos outros lotes primeiro; se a parte automática chegaria a ele (os outros lotes não cobrem), a entrega inteira é recusada **antes de qualquer baixa** com *"Chapa 3mm: Localização X-09 está bloqueada"* (o código do endereço do lote), e nada sai — nem o saldo sem lote do material é usado, porque a entrega chega a esse lote antes dele. Um lote que começa numa prateleira livre sai inteiro numa saída (primeiro a prateleira livre, depois a bloqueada); mas, se uma saída anterior da mesma entrega (outro item do material, ou a parte da reserva do mesmo item) esvaziou a parte livre dele, a seguinte o encontra só na bloqueada e a entrega é recusada da mesma forma, antes de baixar. Exemplo: *L1* com 1 só em *B-01* (bloqueada) e *L2* com 2 em *A-01*; entregar 3 → recusada, nada sai; entregar 2 → sai do *L2*. O detalhe da requisição e a Fila mostram como entregável só o que a parte automática alcança antes desse lote (no exemplo, 2; com só o *L1*, 0). O detalhe mostra cada item como se fosse entregue sozinho; a **Fila**, com dois ou mais itens do mesmo material na requisição, mostra o que sai **junto**: na ordem do pedido, cada item leva o que a saída dele alcança depois das saídas dos anteriores (exemplo: *L1* com 1 só em *B-01* bloqueada, *L2* com 1 em *A-01* e 2 em *B-01*, itens de 1 e 2 → a Fila mostra 1 e 0; o segundo, entregue sozinho, leva 2). A janela de entrega da requisição e o botão **Confirmar Entrega e Baixar Estoque** vêm preenchidos com esse número da Fila (no exemplo, **1** e vazio; com *L1* 2 só em *B-01* bloqueada, *L2* 2 em *A-01* e 3 em *B-01* e itens de 4 e 3, **4** e vazio) — nunca com mais do que a conta de sempre da janela (acima). O limite do campo de cada item continua o do item sozinho: quem entrega só o segundo item leva o que ele alcança sozinho; digitar acima do que sai junto é recusado ao confirmar, antes de qualquer baixa, com a frase de sempre. Com o segundo item vazio, o botão de um clique entrega só o primeiro (e o segundo deixa de apagar o botão quando a peça dele foi separada de um lote que não sai). Esse número é **conferido pela própria entrega** ao abrir a requisição: as mesmas conferências que a entrega faz antes de baixar (sem a segunda conferência de material crítico, que não depende da quantidade, e sem a liberação por valor). Se a entrega aceita os números de todos os itens juntos, eles ficam; senão, cada item, na ordem do pedido, leva o número ou o maior que a entrega aceita junto com os anteriores — o número só diminui. Por isso numa segunda rodada de entrega (o item já entregou parte e pode levar além da caixa) a janela não traz mais uma combinação recusada: com *L2* 3 em *A-01* e 2 em *B-01*, *L1* 1 em *A-01* e 2 em *B-01*, o primeiro item (4) com 2 separados de *A-01* e 1 já entregue e o segundo (3) no automático, *B-01* bloqueada, a janela traz **3** e vazio. A Fila, nesse caso, pode mostrar outros números (ela conta só a caixa). O item cuja peça separada não pode sair de onde foi separada (prateleira bloqueada, lote impedido, peça presa) é conferido como a janela o manda — no automático. A conta supõe que a peça separada de um endereço sai de lá; quando a janela abre o item em **"Qualquer endereço (automático)"** (o lote da separação não cobre, o endereço não está na lista, ou a quantidade passa da parte separada de lá), a janela pode oferecer mais do que a entrega aceita — a entrega recusa antes de baixar. Para o item separado de mais de uma prateleira (a caixa com outras prateleiras, 10.2), a conferência e o número do detalhe e da Fila contam primeiro o que sai de cada outra prateleira (o que ela tem livre na hora — prateleira bloqueada não dá nada) e só o resto segue a regra automática. Exemplo: 3 do *L0* em *A-01* e 2 do *L1* em *B-02*, item de 5 separado das duas, *B-02* bloqueada e o *L1* só lá: o detalhe, a Fila, a janela e o botão de um clique mostram **3**; entregar 5 é recusado com *"Chapa 3mm: Localização B-02 está bloqueada"*, antes de qualquer baixa; com o *L1* também numa prateleira livre, a entrega de 5 sai (3 de *A-01* e 2 do *L1* pela regra automática). Quando a prateleira da primeira parte (a origem da separação) está bloqueada, essa conta não é feita e o número é o de sempre (a janela manda o item pela regra automática). Com dois ou mais itens do mesmo material e um deles de várias prateleiras, a requisição não tem o número "o que sai junto" (cada item mostra o que leva sozinho, e a entrega recusa antes de baixar o que não sai junto); quando outro item do mesmo material sai, na mesma entrega, escolhendo **só o lote**, essa conferência não é feita para o material, e a recusa pode vir na hora da baixa. Material que aceita saldo negativo não tem essa conferência: nele a saída com lote confere a localização padrão (6.7, item 6).
  - **O que não conta como saldo do lote para o automático:** o que está **em inspeção** naquele lote; o que está **bloqueado naquele lote**
    (ver abaixo); e o que **outra requisição em andamento** já separou daquele lote, num endereço escolhido no **Sai de** (a origem da separação dela) e ainda não entregou — para que a entrega dela continue saindo de lá. Quando o lote tem parte separada assim, a saída se divide pelos **endereços** do lote — a posição padrão primeiro, depois a de mais saldo —, cada um com o que sobra nele depois dessa parte, e a saída diz o endereço; o saldo do lote **sem endereço** e o de endereço **bloqueado** não entram (o que eles têm passa ao próximo lote). Exemplo: o lote *L1* tem 4 em *XB-01*, todos separados por outra requisição, e 2 em *XC-01*: a entrega automática de 2 sai de *XC-01*, e a outra requisição entrega os 4 de *XB-01*. A parte separada do **próprio** item, quando esta entrega não sai da origem dele, só conta pelo que fica para a próxima entrega (entregando a caixa toda, não conta).
  - **O bloqueado do lote.** Uma peça pode estar fisicamente num lote e não poder sair por três motivos, e nos três o sistema sabe de qual lote
    ela é: **(1) quarentena** — a peça devolvida para a Quarentena citando a entrega fica bloqueada no lote dela (12.6), e a liberação pelo
    **Desbloquear** diz o lote; o bloqueio feito em **Bloquear Material** tem o lote quando ele foi indicado na janela (15.3); **(2) reprovada na inspeção** — a quantidade reprovada
    fica no lote do item recebido (o lote continua *Ativo*) até a não conformidade decidir: liberar, devolver ao fornecedor ou sucatear;
    **(3) em poder de terceiro** — a quantidade de um item de remessa **enviado** e ainda não devolvido, perdido ou consumido fica no lote do
    item (a remessa não baixa o saldo do lote). O bloqueado do lote é a soma das três, com dois limites:

    ```
    bloqueado do lote = mínimo( quarentena do lote + reprovado do lote + em terceiro do lote ,  máximo(0, saldo do lote − em inspeção no lote) )
    ```

    — nunca mais do que o lote tem livre na prateleira; e, para cada parte, se a soma dela por todos os lotes passar do total do material
    (a quarentena passar do **Bloqueado** do material; quarentena + reprovado passarem do **Bloqueado**; o em terceiro passar do **Em poder de
    terceiros**), aquela parte não é contada em lote nenhum e fica só no total do material. Exemplo: o lote *L1* (vence em 5 dias) tem 1 peça,
    que está na quarentena; o *L2* (vence em 45) tem 3. A entrega automática de 2 sai **2 do L2**; a peça do *L1* fica.
  - **Enviar remessa a terceiro durante uma entrega do mesmo material**: o envio espera a entrega terminar, para a entrega não contar com uma
    peça que já está saindo.
  - **Lote que não pode sair não é baixado — e a entrega que dependeria dele é recusada.** Lote *Bloqueado*, *Reprovado* ou vencido sem liberação **nunca** é baixado pelo automático. Antes de qualquer baixa (e antes da conferência do limite de valor), a entrega soma, por material, a parte automática de todos os itens, na ordem da requisição, e compara com o que cabe:

    ```
    cabe = soma, pelos lotes que podem sair, de máximo(0, saldo do lote para o automático − o que os itens desta entrega tiram dele por endereço ou lote escolhido)
         + máximo(0, saldo sem lote positivo − o que os itens desta entrega tiram sem lote por endereço escolhido)
    ```

    O *saldo do lote para o automático* é o das regras acima (sem o que está em inspeção nem o que está separado e guardado no lote). O *saldo sem lote positivo* é o que está nas linhas sem lote com quantidade maior que zero — o estoque de antes de ligar o controle por lote; linha sem lote negativa não soma. Se a parte automática passa do que cabe **e** o material tem saldo em lote impedido, a entrega **inteira** é recusada — nenhum item sai, nem os que cabiam, e nada é gravado. Com 2 no lote *L1*, 3 no *L2* bloqueado e 4 a entregar:

    > *"Pino: não é possível entregar 4 un — faltam 2 un em lote que pode sair. Em lote impedido: L2 (bloqueado, 3 un). Libere o lote (mude o status ou libere o vencimento) ou entregue 2 un a menos."*

    O item da frase é o **primeiro** que passa do que cabe; a falta é a do **material inteiro** — com dois itens de 2, 1 no *L1* e 4 no *L2* bloqueado, a recusa vem no primeiro item com *"… entregar 2 un — faltam 3 un … entregue 3 un a menos."*. Cada lote impedido aparece com o motivo e o saldo (o saldo do lote menos o que está em inspeção nele), na ordem do seletor de lote, separados por vírgula: o motivo é a situação primeiro (*bloqueado*, *reprovado*) e, num lote *Ativo*, *vencido em DD/MM/AAAA* (a data da validade) — *"L2 (vencido em 03/11/2026, 3 un)"*. Quando nada do pedido do material cabe, a frase termina em *"… ou nada sai deste material."*. A permissão de saldo negativo (6.1) não muda nada disso. A recusa de máximo (acima) vem antes desta. Entregando 2, saem 2 do *L1* e o *L2* continua com 3; liberado o *L2* (situação *Ativo*, ou **Liberar vencimento**), a entrega sai dele.
  - **O que ainda sai sem lote**, pela regra automática: o saldo sem lote positivo (depois dos lotes) e a falta quando o material **não** tem saldo em lote impedido e nenhum lote dele tem peça separada e guardada que a regra automática pule — na prática, só um registro antigo de inspeção que está no item do recebimento sem estar no material. Nesse caso a linha *"Sem lote atribuído"* da tela de Lotes pode ficar negativa (4.5). Item com número de série não entra nesta conta: ele sai do lote das séries escolhidas.
  - **Lote separado numa caixa e o resto em prateleira bloqueada ou sem endereço: a entrega é recusada.** A regra automática pula, num lote com peça separada e guardada (por outra requisição — pela primeira prateleira de onde ela separou o item ou por uma das outras prateleiras da caixa (10.2) —, ou pela primeira prateleira de um item desta que não sai nesta entrega), a parte guardada e as posições do lote em prateleira bloqueada ou sem endereço. Se, sem lote impedido, a parte automática passa do que cabe e algum lote com peça separada que conta tem peças em prateleira bloqueada ou sem endereço, a entrega inteira é recusada antes de qualquer baixa (sem essa condição, a falta segue a regra acima). Com 3 do *L1* em *A-01* separadas para a requisição *REQ-1*, 1 do *L1* em *B-01* bloqueada e 1 a entregar de outra requisição:

    > *"Pino: não é possível entregar 1 un — faltam 1 un em lote que pode sair. O resto do lote L1 está separado na caixa de REQ-1 ou em prateleira bloqueada ou sem endereço. Desbloqueie a prateleira ou transfira as peças para uma prateleira livre, ou nada sai deste material."*

    Com vários lotes ou requisições: *"… O resto dos lotes L1, L3 está separado nas caixas de REQ-1, REQ-2 …"*. Quando parte do pedido cabe (outro lote cobre), a frase termina em *"… ou entregue ⟨falta⟩ ⟨un⟩ a menos."*. A guarda de um item desta requisição que sai inteira nesta mesma entrega não conta como de outra caixa — salvo quando o lote dela tem peça em prateleira bloqueada: entregando juntos o item que guardou as peças e outro do mesmo lote sem prateleira, com a última peça do lote numa prateleira bloqueada, a entrega é recusada com esta mesma frase (a caixa citada é a da própria requisição), antes de baixar qualquer item. A peça em prateleira bloqueada nunca conta como disponível para a parte automática. O detalhe da requisição e a Fila fazem a mesma conta nesse caso: o entregável mostrado é o que a entrega aceita (no exemplo, 0 para a requisição que não guardou as peças; a dona das peças separadas continua com a sua caixa inteira).
  - Os lotes são lidos na hora de cada baixa: dois itens do mesmo material na mesma entrega dividem os lotes na ordem da requisição. Em material que **permite saldo negativo**, a baixa do lote é contada na posição padrão do material (o total do lote fica certo; a posição de onde o material saiu fisicamente não baixa — acerte pela contagem da posição).
  - Excluir a requisição devolve cada saída ao lote dela (7.6); a devolução citando a saída herda o lote (12.4). Material **sem** Controle por lote, mesmo com saldo em lote, continua saindo sem lote na parte automática (com a parte separada sem lote pulada — abaixo); e a entrega de EPI não escolhe lote.
- **A parte separada sem lote também é pulada pela regra automática.** Num item **sem** número de série, quando a parte automática sai
  **sem lote** — material **sem** Controle por lote, ou o que vai para o saldo sem lote num material com Controle por lote (acima) —, a
  entrega confere antes se a regra automática de sempre (o endereço padrão primeiro — num material sem padrão, o saldo sem endereço —,
  depois o de mais saldo) tiraria de algum endereço mais do que ele tem **livre**. *Livre* é o saldo sem lote do endereço menos o que as
  requisições em andamento — esta e as outras; entregue, cancelada ou excluída não conta — separaram dali sem lote, num endereço escolhido no
  **Sai de**, e ainda não entregaram; dos itens desta mesma entrega, conta só o que fica para a próxima entrega deles.
  - **Não tiraria:** a saída é a de sempre — uma saída, sem endereço no histórico.
  - **Tiraria, e os endereços com livre cobrem a quantidade inteira** (só endereços que existem e não estão bloqueados; o saldo sem endereço
    não conta): a saída se divide pelos endereços, na mesma ordem (padrão primeiro, depois o de mais saldo), cada um com no máximo o seu
    livre, e cada pedaço é **uma saída com o endereço** no histórico. Com *A* 3 e *B* 2, um item separado 3 sem origem e outro separado 2 de
    *A*, entregar só o primeiro tira 1 de *A* e 2 de *B*; o segundo sai depois de *A*, num clique.
  - **Tiraria, e os endereços com livre não cobrem:** a saída é a de sempre, numa saída só, e pode levar a parte separada — a próxima entrega
    daquele item recebe a recusa *"… a origem da separação (A) não serve mais (O saldo em A (0) não cobre a quantidade (2) — a saída tiraria de
    outros endereços) — entregue escolhendo de onde sai"* (acima).
  - Excluir a requisição devolve cada pedaço ao endereço de onde saiu (7.6). A devolução cita uma saída de cada vez: com 1 de *A* e 2 de
    *B*, devolver 3 citando a saída de *A* é recusado com *"Devolução acima do entregue: a saída ⟨n⟩ entregou 1, já foram devolvidos 0 e
    restam 1"* (12.4).
  - **Item com número de série** (material **sem** Controle por lote, séries sem lote): a mesma conferência decide. **Não tiraria:** a saída
    de sempre. **Tiraria:** a saída sai **pelo endereço onde está cada série escolhida** — uma saída com o endereço para cada endereço, com as
    séries dele —, desde que cada um desses endereços exista, não esteja bloqueado, tenha **livre** para as séries dele e não tenha mais
    séries em estoque (sem lote) do que saldo sem lote (quando eles não batem, o endereço registrado na série não diz onde a peça está —
    11.5). Senão — ou com alguma série sem endereço —, a saída é a de sempre, numa
    saída só, e pode levar a parte separada. Exemplo: *A* com 3 (séries A1, A2, A3) e *B* com 2 (B1, B2); um item separado 1 sem origem e
    outro separado 3 de *A*; entregar o primeiro com a série B1 tira 1 de *B* (*A* continua com 3) e o segundo sai de *A* num clique. Quando
    o item tem também parte separada de um endereço, as séries escolhidas que estão nesse endereço saem com essa parte; as outras, com a
    parte automática.
- **A ordem das baixas.** Conferido tudo (acima), a entrega baixa primeiro, em todos os itens e na ordem da requisição, o que sai de um **endereço** (a origem da separação ou o endereço escolhido); depois o que sai de um **lote sem endereço**; depois, as outras prateleiras da separação de cada item (acima); e por último o que sai pela regra **automática** (endereço padrão, depois os de mais saldo). Assim a parte automática de um item nunca esvazia antes o endereço de onde outro item do mesmo material foi separado: com A-01 com 3 e B-02 com 2, um item separado sem origem e outro separado de A-01, 2 cada, a entrega sai inteira — o segundo leva 2 de A-01 e o automático do primeiro leva os 2 de B-02. Dentro de um item, a parte acima da reserva sai antes da parte que a reserva segura.
- Se ainda assim uma baixa falhar no meio (um erro do banco, por exemplo), o que já saiu fica contado como entregue — e a troca de origem dos itens que já saíram fica registrada (acima).

**O disponível usado aqui soma de volta a reserva da própria requisição** — o que a aprovação reservou é daquela requisição e não pode barrá-la (9.4).

**A entrega é a porta da caixa.** O material separado para uma requisição e ainda não entregue só sai do estoque por aqui: as saídas avulsas, a perda, o ajuste para menos sem localização, o bloqueio, a reserva manual, a remessa e o sucateamento não o levam (10.2). O ajuste **com** localização grava a contagem mesmo abaixo da caixa e avisa (10.2). Por isso a entrega do separado compara com o disponível de sempre, sem descontar a caixa.

**Assinatura do recebedor.** Logo depois de uma entrega bem-sucedida, o sistema abre **✍ Colher assinatura do recebedor**: o nome de quem retirou o material e um quadro para assinar na tela (funciona com o dedo e com o mouse; **Confirmar assinatura** só habilita depois de existir traço, e **Limpar** recomeça). As regras:

- **A assinatura é opcional e nunca segura a entrega.** O botão **Pular** fecha sem gravar nada e a entrega fica valendo. Se o envio da assinatura falhar, a entrega também não é desfeita — o material já saiu fisicamente; a assinatura é a documentação disso.
- **O nome é obrigatório para assinar** → *"Informe o nome de quem recebeu o material"*. No sucesso: *"Assinatura do recebedor registrada!"*. O recebedor é um **nome digitado**, não um usuário do sistema — quem retira material no balcão não precisa ter login.
- **Só requisição já entregue aceita assinatura** (Entregue, Parcialmente Atendida ou Encerrada — encerrada aceita porque a assinatura pode chegar depois do fechamento). Fora desses status a recusa é *"Só é possível registrar assinatura de entrega em requisição entregue (total ou parcialmente). Status atual: APROVADA."* — com o status real na mensagem.
- **Assinatura não se edita nem se apaga.** Cada entrega pode gerar a sua; todas ficam no detalhe da requisição, em ordem, com o nome do recebedor, a data, quem colheu e a imagem (miniatura que amplia ao clicar). Errou? Colhe-se outra — a anterior permanece, com registro de auditoria.
- **Quem entrega é quem colhe**: o botão **＋ Assinatura de entrega** (no detalhe de requisição entregue ou encerrada) aparece para os perfis Administrador e Almoxarife — os mesmos da entrega. O solicitante tem o próprio registro, separado: a **confirmação de recebimento** (7.6).

### 7.6 Confirmação de recebimento, encerramento e cancelamento

- **Confirmar recebimento** é o testemunho do **próprio solicitante** de que o material chegou às mãos dele. **Não há atalho de administrador**: *"Apenas o solicitante pode confirmar o recebimento"*. Só vale nos status Entregue, Parcialmente Atendida e Encerrada (*"Confirmação de recebimento não permitida no status EM_SEPARACAO"*), e só uma vez (*"Recebimento já confirmado"*).
- **A *Em Separação* sem nada na caixa tem saída, e o que aconteceu com o material decide qual.** Uma requisição chega a *Em Separação* com a caixa vazia quando o almoxarife clica **Iniciar Separação** sem quantidade, quando devolve à prateleira tudo o que tinha separado (10.2b), ou quando, depois de uma entrega parcial, a separação é confirmada sem quantidade. "Caixa vazia" é a mesma conta da segunda conferência e da liberação: em todo item, o separado menos o entregue, arredondado a seis casas, é zero. Daí: **se nada foi entregue**, ela se **cancela** (abaixo), como uma requisição reservada; **se algo foi entregue**, ela se **encerra**. Com material na caixa, nenhum dos dois: primeiro entregue o que está separado ou devolva-o à prateleira. As recusas: cancelar com material na caixa — *"Esta requisição tem material separado na caixa; para cancelar, o almoxarifado precisa devolvê-lo à prateleira primeiro."*; cancelar depois de uma entrega — *"Esta requisição já teve material entregue e não pode ser cancelada; o almoxarifado pode encerrá-la."*; encerrar com material na caixa — *"Esta requisição tem material separado na caixa; entregue-o ou devolva-o à prateleira antes de encerrar."*; encerrar sem nada entregue — *"Nada foi entregue nesta requisição; em vez de encerrar, ela deve ser cancelada por quem pediu ou pelo administrador do sistema."* Em cada recusa nada muda. Na tela, o botão **Cancelar Requisição** aparece na *Em Separação* vazia da qual nada saiu (para quem pode cancelar), e o **Encerrar Requisição** na *Em Separação* vazia com entrega. O entregue de uma requisição antiga registrado só como "quantidade atendida" conta como entregue.
- **Encerrar** fecha a requisição de vez: cancela o saldo pendente e nenhuma entrega futura é aceita. Parte de Entregue, de Parcialmente Atendida **sem nada na caixa** ou da *Em Separação* sem nada na caixa e com algo entregue (acima), e exige o perfil de aprovação — *"Sem permissão para encerrar requisições"*. O motivo é opcional — contraste deliberado com a rejeição, onde ele é obrigatório. Encerrar **libera as reservas** que a requisição ainda segurava (no livro, *"Liberação por encerramento de requisição"*) — inclusive a que a nota reservou para ela na chegada (9.3b). **Rejeitar** a liberação por valor (8.3) também libera (*"Liberação por rejeição de valor da requisição"*). Encerrar entra na mesma fila da entrega: clicado no instante de uma entrega, ou a entrega termina primeiro e a requisição é encerrada logo depois (**Encerrada**), ou o encerramento chega primeiro e a entrega é recusada com *"Requisição deve estar em separação, pronta para retirada ou parcialmente atendida"*. A requisição encerrada não volta a *Parcialmente Atendida*. Se outra coisa mudar o status da requisição no meio do encerramento, ele confere de novo: se o status novo não se encerra, recusa com *"Transição inválida: ⟨status⟩ → ENCERRADA"* (se o status novo é *Em Separação*, valem as duas recusas acima, pela caixa e pelo entregue); se mudar duas vezes seguidas, recusa com *"A requisição mudou enquanto era encerrada; recarregue e confira antes de encerrar."* — e em nenhuma recusa as reservas são soltas.
- **Material na caixa não se encerra, em status nenhum.** Se algum item da *Parcialmente Atendida* tem material separado e ainda não entregue (a mesma conta da *Em Separação*: separado menos entregue, arredondado a seis casas, acima de zero), o encerramento é recusado com *"Esta requisição tem material separado na caixa; entregue-o ou devolva-o à prateleira antes de encerrar."* — nada muda: a requisição continua *Parcialmente Atendida*, a reserva continua segurando o material. O caminho é entregar o que está separado ou **Devolver à prateleira** (10.2b) o que não vai sair, com o motivo, e então encerrar. A entrega e a devolução são do almoxarife (e do administrador): o perfil **Gestor**, que encerra, não devolve — ele pede ao almoxarifado. Exemplo: pede 4, separa 4, entrega 1 → *Parcialmente Atendida* com 3 na caixa → Encerrar é recusado; devolve os 3 à prateleira → Encerrar passa, e a reserva é solta. Na tela, nesse caso, o botão **Encerrar Requisição** não aparece: no lugar dele, a mesma frase da recusa. A requisição *Entregue* não tem caixa (o que ela separou a mais não é descontado de ninguém) e sempre se encerra. Se, no meio do encerramento, outro gesto deixar a requisição *Parcialmente Atendida* com material na caixa, a nova conferência recusa com a mesma frase.
- **Cancelar** é do solicitante (ou de administrador do sistema — super administrador ou papel administrador): sem permissão, *"Sem permissão"*; em status que não aceita, *"Não é possível cancelar neste status"*. Aceita *Rascunho*, *Pendente*, *Aguard. Aprov. Valor*, *Aprovado*, *Aguard. Estoque*, *Aguard. Compra*, *Parcialmente Reservada* e *Totalmente Reservada* — e a *Em Separação* sem nada na caixa e sem nada entregue (acima). O cancelamento entra na mesma fila da separação, da entrega e da devolução da mesma requisição: clicado no instante em que o almoxarife confirma uma separação, ele espera a separação terminar e então decide pela caixa que ela deixou (com material separado, a recusa da caixa acima). Na tela de requisições do almoxarifado o botão **Cancelar Requisição** aparece em *Rascunho* e nos seis status da tela dos outros módulos (abaixo) — não em *Aguard. Aprov. Valor*, embora o sistema aceite o cancelamento nesse status por integração — e só para quem pode usá-lo: quem pediu ou o administrador do sistema — o administrador apenas do módulo Almoxarifado não o vê na requisição de outra pessoa. Cancelar **libera as reservas** daquela requisição.
- **Cancelar pela tela Minhas Requisições dos outros módulos** (Comercial, Compras, Financeiro, Fábrica, Frota) segue uma regra mais estreita: só **quem pediu** cancela, e só nos seis status em que essa tela mostra o botão **Cancelar Requisição** — *Pendente*, *Aprovado*, *Aguard. Estoque*, *Aguard. Compra*, *Parcialmente Reservada* e *Totalmente Reservada* — mais a *Em Separação* sem nada na caixa e sem nada entregue (acima; com material na caixa ou com entrega, as recusas acima, só para quem pediu). O botão aparece só para quem pediu: o administrador que abre a requisição de outra pessoa por essa tela não o vê, e cancela pela tela de requisições do almoxarifado. *Rascunho* só se cancela pela tela do almoxarifado. Fora dos seis status, ou por quem não pediu, a recusa é *"Requisição não encontrada ou não pode ser cancelada"* e nada muda. O cancelamento aceito **libera as reservas** que a requisição ainda segurava (no livro, *"Liberação por cancelamento de requisição"*; na reserva, o motivo *"Requisição cancelada"*) e fica registrado na **Auditoria**, com o status que a requisição tinha antes. O material liberado volta ao disponível solto — não é redistribuído para quem esperava (o mesmo da liberação à mão, 9.6); quem leva é quem for separado ou aprovado primeiro, ou a próxima chegada de material. A solicitação de compra aberta para uma requisição *Aguard. Compra* **continua aberta** depois do cancelamento — ela é do material, não da requisição; quem compra decide se ainda precisa.
- **Cancelar e separar ao mesmo tempo — um vence, nunca os dois.** O cancelamento (pelas duas telas) só grava se a requisição ainda está no status que ele leu; se ela mudou no meio para outro status que também se cancela (por exemplo, *Totalmente Reservada* → *Parcialmente Reservada* porque uma reserva foi liberada), ele confere de novo e tenta uma segunda vez; se mudou de novo, ou para um status que não se cancela, recusa com a mensagem da tela de onde veio (*"Requisição não encontrada ou não pode ser cancelada"* ou *"Não é possível cancelar neste status"*) — basta tentar de novo se a requisição ainda aparece cancelável. O cancelamento e a separação da mesma requisição entram na mesma fila: com os dois cliques no mesmo instante, um espera o outro terminar. Se o cancelamento chega primeiro, a requisição fica *Cancelado* e a separação é recusada sem gravar nada; se a separação chega primeiro e põe material na caixa, a requisição fica *Em Separação* e o cancelamento é recusado pela caixa (acima); se a separação foi confirmada sem quantidade, a *Em Separação* vazia ainda se cancela. A **Auditoria** do cancelamento mostra o status que a requisição tinha no momento exato em que foi cancelada.
- **Excluir** uma requisição **estorna as entregas já feitas** (devolve ao estoque, com linha no livro) e **libera as reservas** que ela ainda segurava. A devolução é **por saída**, e só do que **ainda não voltou**: o que já foi devolvido pela Devolução citando aquela saída é descontado, então excluir depois de devolver não credita o estoque duas vezes. A devolução desfeita pelo livro (a entrada dela estornada, 12.3) não é descontada: o material já saiu de novo, e a exclusão o devolve. Cada quantidade volta ao **lote** de onde saiu e às **prateleiras** de onde a entrega a tirou, em cada uma o que saiu dela — uma entrega de 6 sem escolher de onde sai, com 3 na posição padrão *A* e 5 em *B*, tira 3 de *A* e 3 de *B*, e a exclusão põe 3 de volta em *A* e 3 em *B* (o histórico mostra uma entrada por prateleira). A prateleira que não pode mais receber o material (inativa, bloqueada, ou sem o tipo do material permitido) não recebe: a parte dela vai para o endereço de onde a entrega saiu, se ele ainda aceita, ou para o endereço padrão. Se parte da entrega já voltou pela Devolução, o que falta volta às prateleiras na ordem em que a entrega tirou: a primeira recebe primeiro, até o que saiu dela. Na peça com número de série, cada prateleira recebe primeiro as séries que estavam nela. Uma entrega registrada antes de o sistema guardar de onde tirou volta como antes: ao endereço de onde saiu, se ainda aceita, ou ao padrão. Material com número de série volta **com as mesmas séries** que saíram (voltam a Em estoque); se as séries daquela saída não batem com o que falta devolver, a exclusão é recusada com *"Chapa 3mm: as series desta entrega nao batem com o que falta devolver — use a devolucao"*. Se a série do material foi **desligada** depois da entrega, a exclusão é recusada (devolveria a quantidade e deixaria as séries *Entregue*): *"⟨material⟩: esta entrega baixou ⟨n⟩ série(s) e o controle por número de série do material foi desligado depois — excluir a requisição devolveria o saldo sem devolver as séries. Religue o controle por número de série no cadastro do material e exclua de novo."* Se as séries daquela entrega **já voltaram ao estoque por uma Entrada** (com a série ligada ou desligada), a exclusão também é recusada — ela devolveria a quantidade de novo: *"⟨material⟩: as séries desta entrega já voltaram ao estoque por uma Entrada — excluir a requisição devolveria o saldo de novo. Encerre a requisição em vez de excluir."* Tudo é conferido antes da primeira devolução — se o endereço que vai receber (a prateleira, ou o padrão no lugar dela) não puder receber, a exclusão é recusada com a mensagem do endereço (*"⟨material⟩: Localização ⟨código⟩ está bloqueada"*, *"⟨material⟩: Localização ⟨código⟩ está inativa"*), e nada volta. Se um erro inesperado interromper a exclusão no meio (parte já devolvida, a requisição continua na lista), excluir de novo devolve só o que faltava, e a Devolução citando aquelas entregas desconta o que já voltou (12.3). Numa requisição antiga cujo histórico de saídas não fecha com o total entregue, o estorno é feito numa entrada só, no endereço padrão e sem lote, descontado o que já foi devolvido. É restrito a administradores do almoxarifado ou super administrador: *"Apenas administradores do Almoxarifado ou Super Administrador podem excluir requisições"*.
- **A exclusão não tem regra de status**: aceita qualquer requisição que ainda não foi excluída — inclusive *Em Separação*, *Pronta p/ Retirada*, *Entregue* e *Encerrada*. A requisição excluída fica **Cancelado** e some das listas; o que ela tinha separado e não entregou deixa de ser descontado como caixa (10.2) — devolva esse material à prateleira. O endereço e o lote de onde cada item foi separado (o *"separado de…"*) são apagados junto com a exclusão; a quantidade separada e o histórico das rodadas de separação continuam no registro. Uma exclusão recusada não apaga nada. Uma requisição já excluída (ou que não existe) responde *"Requisição não encontrada"*.
- **Excluir entra na mesma fila de separar, liberar para retirada, entregar, encerrar e cancelar a mesma requisição.** Duas exclusões clicadas juntas (duas abas, dois administradores): a primeira exclui e devolve o estoque; a segunda espera, encontra a requisição já excluída e responde *"Requisição não encontrada"* — o estoque volta **uma** vez, e a Auditoria tem **uma** exclusão. Excluir no instante de uma separação: ou a separação termina e a exclusão vem logo depois (a requisição fica excluída, com a reserva solta), ou a exclusão chega primeiro e a separação é recusada com *"Requisição deve estar aprovada, aguardando estoque/compra, em separação ou parcialmente atendida para separar"*, sem gravar nada. Excluir no instante de uma entrega: ou a entrega sai e a exclusão a devolve em seguida, ou a exclusão chega primeiro e a entrega é recusada com *"Requisição deve estar em separação, pronta para retirada ou parcialmente atendida"*. A Auditoria da exclusão registra o status que a requisição tinha no momento em que foi excluída. A exclusão também **espera a movimentação em curso** de cada material da requisição, e quem chega durante ela espera a exclusão terminar: uma Entrada desses materiais, o salvar do cadastro que liga ou desliga o lote ou a série, e a aprovação de outra requisição do mesmo material. Assim a conferência das séries e a devolução ao estoque veem o mesmo estado.
- **Na tela, uma exclusão recusada por *"Requisição não encontrada"* fecha a janela de exclusão e recarrega a lista** (e fecha o detalhe aberto daquela requisição, que não existe mais). Um aviso raro, que só aparece se a requisição for excluída por fora do sistema no mesmo instante, também fecha a janela e recarrega a lista e o detalhe: *"A requisição mudou enquanto era excluída; o estorno pode já ter sido feito — confira o estoque e o histórico antes de excluir de novo."* — confira o extrato do material antes de qualquer ajuste. As demais recusas (endereço que não recebe, séries que não batem) mantêm a janela aberta, com a justificativa digitada, para corrigir e tentar de novo.
- **Reprovar a liberação por valor de uma requisição que acabou de ser excluída é recusado** com *"Apenas requisições aguardando aprovação de valor podem ser reprovadas"*: a excluída continua excluída, sem reprovação registrada.

### 7.7 Anexos da requisição

O painel de detalhe da requisição termina com o bloco **Anexos**, depois dos botões de ação. É onde fica o **desenho da peça**, a autorização ou qualquer documento que acompanhe o pedido — preso à requisição, e não no e-mail de quem pediu. O bloco só aparece com a requisição já criada; requisição em montagem, no formulário, não tem onde anexar.

**Esse bloco existe apenas em Almoxarifado → Requisições.** A mesma tela de requisição de material é servida também pelos módulos **Comercial, Frota, Compras, Financeiro, Fábrica e Engenharia**, e nessas telas **o bloco de anexos não aparece** — elas ficam fora da permissão do módulo Almoxarifado, que é o que guarda os documentos. Na prática: quem requisita pelo próprio setor não anexa nem enxerga documento na requisição; quem tem acesso ao Almoxarifado anexa e enxerga, inclusive nas requisições abertas pelos outros setores.

As regras de formato, tamanho, permissão e registro de download estão em **15.2.4**.

---

### 7.8 Requisição de um material que foi inativado

Material inativo não se movimenta (2.11), então uma requisição que pede um material inativado depois de feita não tem
como ser atendida. O sistema recusa na hora em que alguém tentaria seguir com ela, em vez de deixá-la andar até a entrega:

- **Aprovar** (8.1), **aprovar por valor** (8.3) e a **aprovação automática** (8.5) recusam a requisição que tem algum item
  ainda não entregue de material inativo — inteira, sem reservar nada, nem dos outros itens. A requisição continua onde
  estava (*Pendente* ou *Aguard. Aprov. Valor*). Na aprovação comum: *"A requisição ⟨número⟩ tem material inativo:
  ⟨códigos⟩. Reative o material em Compras → Materiais, filtro Inativos (administrador do módulo Compras) ou rejeite a
  requisição."*; na aprovação por valor, a frase termina com *"… ou reprove a liberação por valor."* A automática não
  mostra mensagem: a requisição simplesmente fica *Pendente*, e quem aprova recebe a recusa acima.
- **Quando a família do material também está inativa**, reativar só o material não funciona (o *Reativar* recusa com *"Família
  inativa — não é possível vincular novos itens"* ou *"Subfamília inválida para a família selecionada"*). Por isso, nas quatro
  recusas desta seção (aprovar, aprovar por valor, enviar o rascunho e separar), o trecho *"Reative o material em Compras →
  Materiais, filtro Inativos (…)"* vira *"Reative a família de ⟨código⟩ em Configurações → Famílias (Administrador do almoxarifado) e depois o material em Compras → Materiais, filtro Inativos (administrador do módulo Compras)"* — com *"a subfamília de ⟨código⟩"* quando só a subfamília está inativa, *"a família e a
  subfamília de ⟨código⟩"* quando as duas estão, e vários grupos unidos por *"e"* quando há vários materiais (os códigos na ordem
  dos itens). Na separação, que fala de um item só, a frase diz *"a família do material"*. Exemplo completo: *"A requisição
  ⟨número⟩ tem material inativo: ⟨código⟩. Reative a família de ⟨código⟩ em Configurações → Famílias (Administrador do almoxarifado) e depois o material em Compras → Materiais, filtro Inativos (administrador do módulo Compras) ou rejeite a requisição."* A ordem é a que funciona: a família principal,
  depois a subfamília (as duas na aba Famílias, 2.1), depois o material. O material antigo gravado com a subfamília no campo
  Família recebe a frase sem a família, porque reativar a família não o destrava — ele precisa ter o par corrigido antes.
- **Enviar o rascunho** é recusado (7.2).
- **Separar** (10.2): a linha de um item de material inativo com quantidade maior que zero recusa a confirmação inteira,
  sem gravar nada: *"⟨material⟩: material inativo não pode ser separado. Reative o material em Compras → Materiais, filtro
  Inativos (administrador do módulo Compras) ou separe os outros itens com 0 neste."* A janela de separação já abre com 0
  nesse item, e o detalhe da requisição e a fila de separação mostram 0 de separável e de entregável para ele.
- **Entregar** um material inativo que já estava na caixa é recusado pelo motor (*"⟨material⟩: Material inativo não pode
  ser movimentado"*): reative para entregar, ou devolva o separado à prateleira (10.2b).

A lista de códigos traz cada material inativo uma vez, na ordem dos itens. Item já todo entregue não conta. Quem reativa é
quem edita material — os perfis entre parênteses na mensagem; o Gestor, que aprova mas não edita material, rejeita ou pede a
reativação. Depois de reativar, a mesma requisição é aprovada (e reserva) como qualquer outra.

O que já foi aprovado **antes** de o material ser inativado continua no status em que estava: a separação recusa o item
(acima) e nada entra num material inativo; o caminho é reativar e atender, ou separar os outros itens com 0 neste,
entregar o resto e **Encerrar** (7.6). Se essa requisição voltar à aprovação por valor na separação (8.3), a liberação
passa normalmente — a recusa da aprovação por valor vale só para a requisição que ainda não foi aprovada nenhuma vez.

## 8. Aprovações

### 8.1 Segregação de funções — quem pede não aprova

**Quem criou a requisição não pode aprová-la**, mesmo tendo o perfil de aprovador, mesmo sendo administrador. A recusa é *"Solicitante não pode aprovar a própria requisição"*, e vale nas **duas vias** de aprovação: a comum e a aprovação por valor.

São **duas checagens independentes e cumulativas**:

1. **Perfil** — a ação "aprovar requisição" pertence a **Administrador, Almoxarife e Gestor**.
2. **Segregação** — nem quem tem o perfil aprova a própria.

**A rejeição é o oposto e isso é deliberado:** rejeitar a **própria** requisição é **desistência**, decisão legítima de quem pediu — qualquer perfil pode. Rejeitar a requisição de **outra pessoa** é decisão de aprovação e exige o perfil: *"Sem permissão para rejeitar requisição de outro solicitante"*.

**Onde o aprovador vê o que espera por ele.** Quem tem o perfil de aprovar vê, no topo da tela de Requisições, o painel **"Requisições aguardando sua aprovação (N)"**, com número, solicitante e valor de cada uma. Entram as requisições **Pendentes** de **outras pessoas** que **não** esperam assinatura de regra (8.4). Ficam de fora a própria (que ele não pode aprovar), a que ainda espera assinatura de regra (essa aparece no painel das regras), e a que aguarda a aprovação por valor. Clicar numa linha abre a requisição; depois de aprovada, ela sai do painel. Quem não pode aprovar não vê o painel. Uma requisição cujas regras o sistema ainda não conseguiu conferir aparece marcada com *"· regras ainda não avaliadas — a aprovação vai conferir"*: ao aprovar, a conferência é feita na hora e, se ela se encaixa numa regra, a aprovação é recusada com *"Requisição tem aprovação de regra pendente: ⟨nome da regra⟩"*, sem reservar nada.

### 8.2 Rejeição justificada

O **motivo é obrigatório**: *"Dados inválidos — motivo: Motivo da rejeição é obrigatório"* — e o botão de confirmar no modal fica desabilitado até o campo ser preenchido. Só requisição **Pendente** pode ser rejeitada: *"Apenas requisições pendentes podem ser rejeitadas"*. O motivo fica gravado na requisição e na auditoria, com autor e data.

### 8.3 Aprovação por valor (alçada)

É uma segunda barreira, **independente** da aprovação comum, configurada em **Almoxarifado → Configurações**. Ela tem três parâmetros:

| Parâmetro | O que faz |
|---|---|
| **Ativo** | Liga ou desliga a alçada. Desligada, nada muda |
| **Limite (R$)** | Valor acima do qual a requisição trava |
| **Aprovadores** | Lista nominal de usuários que podem liberar |

**Como o valor é calculado — a fórmula:**

```
valor_total = Σ (quantidade solicitada do item × custo unitário do material)
```

arredondado em 2 casas. E o **custo unitário do material** obedece à regra única de leitura de custo do módulo (21.2):

```
custo = custo_médio, quando o custo médio for MAIOR QUE ZERO
        senão, custo_unitário do cadastro
```

Repare que o teste é **"maior que zero"**, não "preenchido". Materiais que nunca receberam entrada com custo têm média zero, e nesses o valor sai pelo custo do cadastro.

**Quando dispara:** `alçada ativa E valor_total > limite`. Estritamente maior — valor exatamente igual ao limite passa.

**O que acontece:**

1. Ao enviar, a requisição vai para **Aguard. Aprov. Valor** em vez de Pendente, e os aprovadores configurados recebem e-mail. Enquanto ela continuar parada, o e-mail **se repete** no intervalo do lembrete (8.6).
2. Separação e entrega ficam bloqueadas enquanto isso. Na tela, a requisição em *Aguard. Aprov. Valor* não mostra **Iniciar Separação** nem os botões de entrega; um pedido de separação ou de entrega feito por integração é recusado pela regra de status — *"Requisição deve estar aprovada, aguardando estoque/compra, em separação ou parcialmente atendida para separar"* / *"Requisição deve estar em separação, pronta para retirada ou parcialmente atendida"*. A conferência da alçada tem também uma mensagem própria para esse status, *"Requisição aguardando aprovação de valor (R$ 12.400,00). Um aprovador autorizado deve liberar antes da separação ou entrega."*, que fica como proteção do sistema — pela tela ela não aparece.
3. **Até o começo da separação, a alçada é conferida de novo a cada separação.** Ao confirmar a janela de separação (**Iniciar Separação**, inclusive sem nenhuma quantidade, ou **Ajustar Separação**), o sistema recalcula o valor — a fórmula acima, com o custo **atual** de cada material — quando a requisição está *Aprovado*, *Aguard. Estoque*, *Aguard. Compra*, *Parcialmente Reservada*, *Totalmente Reservada* ou *Em Separação* **e nenhum item tem quantidade separada nem entregue**. Nenhuma tela altera os itens de uma requisição depois de criada; o valor muda por dois motivos: o **custo do material** (uma entrada com custo maior sobe o custo médio; com o custo médio zero, vale o custo do cadastro) e a **configuração** (limite baixado, alçada ligada depois da aprovação). Abaixo do limite, a separação segue e o valor mostrado na requisição é atualizado. Acima do limite, numa requisição que nunca foi liberada por valor, a separação é recusada sem separar nada, a requisição vai para **Aguard. Aprov. Valor** e os aprovadores recebem e-mail: *"Valor total (R$ 12.400,00) excede o limite de liberação automática (R$ 10.000,00). Aprovação de alto valor necessária."* Na tela, a janela de separação fecha e a requisição e a lista recarregam, já com o status novo.
   - **Depois que há material separado ou entregue, a alçada não é mais conferida.** Com algum item com quantidade separada ou entregue — *Em Separação* com material na caixa, *Pronta p/ Retirada*, *Parcialmente Atendida* —, separar de novo e entregar seguem sem recalcular nada: nem status, nem valor, nem e-mail. O valor mostrado na requisição fica o da última conferência, e a requisição segue até a entrega **mesmo que o custo tenha subido acima do limite** depois de começada a separação. O controle de valor fica na aprovação e no começo da separação.
   - **Requisição já liberada por valor não volta a travar**, ainda que o custo suba ou o limite baixe depois.
   - **A liberação para retirada não confere a alçada.** Na entrega, a alçada só seria conferida numa requisição *Em Separação* sem nada separado — e essa entrega é recusada antes, por não haver o que entregar. Na prática, a entrega não trava por valor.
   - **Separar e cancelar ao mesmo tempo.** A requisição só vai para *Aguard. Aprov. Valor* se ainda estiver no status em que estava quando a conferência começou. Se ele mudou no meio (por exemplo, quem pediu cancelou a requisição), a separação é recusada com *"A requisição mudou de status enquanto a alçada de valor era conferida (agora CANCELADO); recarregue e confira antes de separar."* — o status novo aparece com o nome interno, como *CANCELADO* —; nada é gravado e ninguém recebe e-mail, e a cancelada continua cancelada. Na tela, a janela de separação fecha e a requisição e a lista recarregam. Se a requisição ainda pode ser separada, basta tentar de novo.
4. **Quem pode liberar (e reprovar):** os usuários da lista configurada, mais o usuário cujo papel no sistema é *administrador*. Ser administrador do módulo almoxarifado, ter o perfil Administrador do almoxarifado ou ser super administrador com outro papel **não basta** — essas pessoas precisam estar na lista. Fora disso: *"Sem permissão para aprovar liberação por valor"* (ao reprovar, *"Sem permissão para reprovar liberação por valor"*; ao abrir a fila, *"Sem permissão para ver aprovações de valor"*). A segregação continua valendo — o solicitante não libera a própria, ainda que esteja na lista.
5. Só requisição nesse status pode ser liberada ou reprovada: *"Apenas requisições aguardando aprovação de valor podem ser liberadas"* / *"Apenas requisições aguardando aprovação de valor podem ser reprovadas"*. A conferência é refeita no instante de gravar: se a requisição mudou (por exemplo, foi excluída) entre a leitura e a gravação da reprovação, ela é recusada com a mesma mensagem e nada é registrado.
6. **A liberação por valor reserva o estoque e calcula a espera**, exatamente como a aprovação comum (9.3): sem saldo nenhum, a requisição liberada fica **Aguard. Compra** ou **Aguard. Estoque** (7.1), não *Aprovado*. O solicitante é notificado por e-mail da liberação ou da reprovação, com o motivo.

Reprovar por valor rejeita a requisição. Aqui **não há segregação**: o solicitante pode desistir da própria mesmo sendo aprovador de valor.

> Note que a lista de aprovadores de valor é **nominal** (usuários escolhidos um a um na configuração), e não um perfil. Ela não se confunde com a permissão "aprovar requisição", que é por perfil. O usuário com o papel de administrador do sistema sempre pode liberar por valor.

**O que cada pessoa vê.** Na tela de Requisições, o filtro **Aprovações de valor** e os botões **Aprovar Liberação** e **Reprovar** aparecem **só para quem pode liberar** (a regra do item 4). Os outros — inclusive o administrador do módulo que não está na lista — veem, numa requisição em *Aguard. Aprov. Valor*, o aviso *"Esta requisição aguarda aprovação de um aprovador de alto valor configurado."*

Para saber se você pode liberar, a tela pergunta ao servidor, e a resposta traz **só** três coisas: se a alçada está ligada, o limite e *"você é aprovador: sim/não"* — **nunca** a lista de aprovadores. Quais usuários estão marcados só vai para quem abre a aba **Liberação por Valor** em Configurações: quem configura o almoxarifado (administrador do módulo, perfil Administrador, super administrador), que pode mudar a lista, e o administrador do sistema, que a vê só leitura (*"Somente leitura — mudar a liberação por valor e os aprovadores é do Administrador do almoxarifado ou do Super Administrador; peça a um deles."*). Mesmo para eles a leitura traz só a identificação numérica de cada aprovador, sem nome nem e-mail; o nome e o e-mail que a aba mostra ao lado de cada caixa vêm do cadastro de usuários.

### 8.4 Regras de aprovação — o aval extra configurável

Além da aprovação comum e da alçada por valor, o administrador do módulo cadastra **regras de aprovação** em **Almoxarifado → Configurações → Regras de Aprovação**. Uma regra diz **quando** a requisição precisa de um aval extra e **quem** pode dá-lo.

**Os critérios de uma regra:**

| Critério | A regra se encaixa quando… |
|---|---|
| **Tipo de requisição** | o tipo da requisição é o escolhido |
| **Urgência** | a urgência da requisição é a escolhida (Normal, Urgente ou Crítico) |
| **Algum item é material crítico** | pelo menos um item é de material marcado como crítico |
| **Algum item é material de cliente** | pelo menos um item é de material que pertence a um cliente (cadastrado com dono em Materiais de Clientes), mesmo misturado com material próprio |
| **Valor total a partir de (R$)** | `valor_total ≥ valor informado` — o mesmo cálculo de valor da alçada (8.3), mas com **"maior ou igual"** |
| **Algum item com quantidade a partir de** | pelo menos um **material** da requisição tem quantidade **maior ou igual** à informada — somando todas as linhas desse mesmo material (duas linhas de 30 do mesmo parafuso contam como 60) |
| **Centro de custo** | o centro de custo da requisição é o escolhido |

**A regra vale quando TODOS os critérios preenchidos batem** — critérios somam restrição ("E"), não alternativa ("OU"). Critério em branco não filtra. A regra também pode filtrar por **projeto**, mas só por integração: a tela de requisição não grava projeto.

**Quem assina** é uma **lista de pessoas**, escolhidas uma a uma — não um perfil. É isso que permite ao sistema garantir que duas regras sejam assinadas por duas pessoas diferentes.

**O que o cadastro recusa, com a frase exata:**

- sem nome: *"Regra precisa de um nome"*;
- sem nenhum critério: *"Regra precisa de pelo menos um critério"*. Deixar *material crítico* ou *material de cliente* desmarcado não conta como critério;
- sem ninguém em *Quem pode assinar*: *"Regra precisa de pelo menos um aprovador"*;
- valor ou quantidade zero ou negativos: *"valor_minimo deve ser um número maior que zero"* / *"quantidade_minima deve ser um número maior que zero"*. A frase sai com o nome técnico do campo;
- por integração, usuário inexistente ou desativado na lista: *"Aprovador inexistente ou inativo: ⟨ids⟩"*;
- por integração, tipo desconhecido: *"Tipo de requisição inválido: ⟨valor⟩"*;
- por integração, urgência fora das três: *"Urgência inválida: ⟨valor⟩"* — a mesma frase da requisição;
- só quem administra o módulo cadastra regra. Os demais recebem *"Acesso restrito — administrador do Almoxarifado ou Super Administrador"*.

**Como uma regra atua na requisição:**

1. **No envio**, o sistema confere as regras **ativas**. Cada regra que se encaixa gera uma **assinatura pendente**, que guarda o nome da regra e a lista de quem pode assinar **naquele momento**. Mudar a lista da regra depois não altera a requisição que já entrou. Regra criada, editada ou reativada também **não** alcança requisição já enviada.
2. **Enquanto houver assinatura pendente, nenhuma aprovação passa**: nem a comum, nem a liberação por valor, nem a aprovação automática. Na tela, **Aprovar e Separar**, **Só Aprovar** e **Aprovar Liberação** ficam desabilitados, com o aviso *"Aguardando N aprovação(ões) de regra antes da aprovação"*. Por integração, a recusa é *"Requisição tem aprovação de regra pendente: ⟨nomes das regras⟩"*. A recusa acontece **antes** de qualquer reserva, então nenhum saldo fica preso por uma aprovação recusada.
3. **Assinar** é feito no bloco **Aprovações de regra** do detalhe da requisição, pelo botão **Assinar**, que só aparece para quem pode assinar. No topo da tela de Requisições, o painel **"Aprovações de regra aguardando você (N)"** lista o que o usuário pode assinar agora — e só isso: a pendência que ele não pode assinar não chega até ele. Ao assinar, o sistema confirma *"Aprovação da regra "⟨regra⟩" assinada. Ainda falta(m) N."* ou, na última, *"… A requisição já pode ser aprovada."*.
4. **Assinar não aprova a requisição.** Depois da última assinatura, a aprovação comum (ou a liberação por valor) continua necessária, e é ela que reserva o material (9.3). Uma requisição que se encaixa em duas regras passa por três pessoas: as duas assinaturas e a aprovação.

**Quem pode assinar, e as recusas:**

- quem está na lista da regra, ou quem administra o módulo (administrador do Almoxarifado ou Super Administrador) — que pode assinar qualquer regra;
- **nunca o solicitante**: *"Solicitante não pode aprovar a própria requisição"*;
- quem não está na lista: *"Você não está entre os aprovadores desta regra"*;
- **a mesma pessoa não assina duas regras da mesma requisição**, administrador inclusive: *"Você já assinou outra aprovação de regra desta requisição"*. Essa garantia vale mesmo com os dois cliques no mesmo instante. A aprovação comum **não** conta como assinatura de regra, então quem assinou uma regra pode aprovar a requisição depois;
- assinatura já dada, ou de regra desativada: *"Esta aprovação de regra não está mais aberta"*;
- requisição que não está mais aguardando (rejeitada, cancelada, aprovada): *"Requisição não está aguardando aprovação"*.
- usuário **desativado** no cadastro, mesmo que ainda esteja na lista: *"Usuário inativo não pode assinar aprovação de regra"*.

> **Cuidado ao configurar:** duas regras cujo **único** aprovador é a mesma pessoa travam a requisição que se encaixa nas duas, porque essa pessoa assina uma e é recusada na outra. A saída é um administrador assinar a segunda, ou desativar uma das regras. Dê a cada regra pelo menos duas pessoas, ou evite regras que se sobreponham.

**Desativar uma regra** que está segurando requisições **libera** essas requisições. A tela avisa antes: *"Desativar esta regra libera N requisição(ões) que aguardam a assinatura dela — a pendência fica registrada como obsoleta e deixa de bloquear a aprovação."*. Depois confirma *"N aprovação(ões) pendente(s) desta regra deixaram de bloquear requisições"*. Na requisição, a assinatura passa a aparecer como *"Obsoleta (regra desativada)"*. Isso vale só para requisição que ainda aguarda aprovação; a de requisição já rejeitada ou cancelada fica como estava. Editar uma regra pela tela preserva todos os critérios dela; por integração, um critério que não é mandado na edição **fica como estava** — só o critério mandado vazio é limpo. **Reativar a regra não reabre** a assinatura obsoleta. Desativar funciona mesmo que alguém da lista tenha sido desativado no cadastro — é justamente a saída quando o único aprovador sai da empresa; já **acrescentar** à lista alguém desativado continua recusado com *"Aprovador inexistente ou inativo: ⟨ids⟩"*.

Cada assinatura fica na auditoria da requisição como **Aprovação de regra**, e cada criação ou edição de regra na entidade **Regra de aprovação**.

### 8.5 Aprovação automática

Existe ainda uma configuração de **aprovação automática** (**Configurações → Configurações Gerais → Aprovação Automática**). Com ela ligada, a requisição enviada é aprovada na hora, com o aprovador registrado como **"Sistema (automático)"**.

**Ela faz o mesmo que a aprovação comum depois de aprovar:** reserva o saldo disponível (9.3) e grava **Totalmente Reservada**, **Parcialmente Reservada**, ou — sem saldo nenhum — **Aguard. Compra** / **Aguard. Estoque** (7.1). A reserva fica no nome de quem criou ou enviou a requisição. Por integração, a resposta da criação ou do envio traz o status gravado e a indicação de aprovação automática.

Se duas requisições disputam o último saldo ao mesmo tempo, a que fica sem nada é gravada esperando (*Aguard. Compra* ou *Aguard. Estoque*), nunca *Aprovado* sem reserva. A aprovação automática também espera a nota, a inspeção ou a não conformidade em andamento dos mesmos materiais (9.3d). Se a tela desistir de esperar a gravação (30 segundos), confira na lista se a requisição foi gravada **antes** de enviar de novo: um segundo envio grava uma segunda requisição. Se a aprovação automática falhar no meio (por exemplo, o banco ocupado), nada fica reservado: a requisição continua **Pendente** e é aprovada pela forma comum.

Três ressalvas:

- **Urgência "Crítico" nunca é auto-aprovada** — justamente a que mais chama atenção precisa de olho humano. Vale também para um rascunho antigo em que a urgência esteja escrita de outro jeito (*"critico"*).
- A aprovação automática **só corre depois** da alçada por valor. Requisição que caiu em *Aguard. Aprov. Valor* não é auto-aprovada.
- **Requisição com assinatura de regra pendente não é auto-aprovada** (8.4) — ela fica **Pendente**, sem nenhuma reserva (as regras são conferidas antes de reservar).
- A aprovação automática registra o aprovador (*"Sistema (automático)"*) e a data na própria requisição, e grava na **Auditoria** a linha **Aprovação** da requisição em nome de *"Sistema (automático)"* — nos detalhes, o status gravado, as reservas feitas e quem enviou a requisição. Ela aparece no filtro de ação **Aprovação**, junto com as aprovações feitas por pessoas; não aparece no filtro de usuário (não é de ninguém). Se o registro na Auditoria falhar, a aprovação vale do mesmo jeito (5.8).

> As regras de aprovação em vigor são estas: **segregação**, **limite por valor**, **regras de aprovação configuráveis** (inclusive por urgência e por material de cliente) e **aprovação automática**.

### 8.6 A cobrança por e-mail — o lembrete de requisição parada

Requisição parada esperando uma decisão recebe um **lembrete por e-mail**, repetido a cada intervalo, enquanto continuar parada. Ele é configurado em **Almoxarifado → Configurações → Alertas de Estoque → Lembretes de requisições pendentes**: liga/desliga e **Intervalo entre lembretes (horas)**, com padrão de 24 h. O sistema confere de hora em hora.

**A regra de quando sai:** a requisição (ou a assinatura pendente) precisa estar parada há **mais que o intervalo**, e o último lembrete dela precisa ter saído há **mais que o intervalo**. O número de dias do e-mail conta desde a última mudança da requisição (ou desde a criação da assinatura pendente), arredondado para cima, com mínimo de 1.

**Há três lembretes, e cada um vai para quem pode fazer o gesto que falta:**

| A requisição está… | O e-mail diz | Vai para |
|---|---|---|
| **Pendente**, sem assinatura de regra pendente | *"Lembrete: Requisição ⟨número⟩ aguardando aprovação há N dias"* | a lista de e-mails de notificação de requisições |
| **Aguard. Aprov. Valor**, sem assinatura de regra pendente | *"Lembrete: Requisição ⟨número⟩ aguardando liberação por valor há N dias"*, com a linha *"Valor total: R$ … (limite de liberação automática: R$ …)"* | os **aprovadores de valor**; sem nenhum configurado, a lista de notificação de requisições |
| com **assinatura de regra pendente** | um e-mail **por assinatura**: *"Lembrete: Requisição ⟨número⟩ aguardando aprovação da regra "⟨regra⟩" há N dias"*, com a linha *"Regra: ⟨regra⟩"* | quem está na lista **daquela** regra e está ativo no cadastro, **menos** o solicitante e quem já assinou outra regra da mesma requisição. Se não sobrar ninguém, vai para a lista de notificação de requisições |

**Enquanto houver assinatura de regra pendente, os dois primeiros lembretes não saem.** Eles cobrariam uma aprovação que o sistema está recusando. Assinada a última regra, a cobrança volta à aprovação comum (ou à liberação por valor).

**Uma exceção:** a requisição que **já tinha sido aprovada** e caiu em *Aguard. Aprov. Valor* depois não recebe o lembrete de valor. Isso acontece quando, depois da aprovação, a alçada é ligada, o limite baixa ou o custo do material sobe, e alguém tenta separar antes de haver material separado ou entregue (8.3). Essa requisição aparece no filtro de aprovações de valor da tela de Requisições.

Cada envio fica registrado no histórico de lembretes, por destinatário e com o número de dias. O registro do lembrete de regra diz também qual assinatura foi cobrada.

---

## 9. Reservas

Reservar é **separar no sistema** antes de separar na prateleira: o material continua fisicamente lá, mas deixa de estar disponível para outra pessoa levar. A tela é **Almoxarifado → Reservas**.

### 9.1 O que a reserva faz com o saldo

A reserva **não move nada**: ela soma na coluna **Reservado** do material. Como o disponível subtrai o reservado (6.1), o efeito prático é: **o físico fica igual, o disponível cai**.

O hold é criado com validação **no próprio comando**: reservar mais do que o disponível é recusado com *"Saldo disponível insuficiente: 8"*. A reserva **manual** (feita na tela **Reservas** ou pela integração) não toma o material separado na caixa de uma requisição: compara com o livre fora da caixa (10.2) e, quando há caixa, a recusa mostra esse livre e ganha o trecho que diz para quem o material está separado — *"Saldo disponível insuficiente: 0 — 4 PC estão separados para a requisição ⟨número da requisição⟩ e só saem pela entrega (…)"*. Em material com **controle por lote**, a reserva manual também não conta o **saldo em lote impedido** — lote *Bloqueado*, *Reprovado*, ou vencido sem a liberação de vencimento (a conta está em 9.3): ela compara com *livre fora da caixa − saldo em lote impedido*. Quando esse saldo cortou alguma coisa do número que a recusa mostra, a recusa mostra o número já sem ele e termina com a frase do lote — com o lote *L1* Ativo com 4 e o *L2* Bloqueado com 6, a reserva de 5 é recusada com *"Saldo disponível insuficiente: 4. Não entram 6 un em lote bloqueado, reprovado ou vencido."*; só o *L2* Bloqueado com 6, com *"Saldo disponível insuficiente: 0. Não entram 6 un em lote bloqueado, reprovado ou vencido."*. A frase diz só o que o lote cortou: com 4 livres e 6 no lote impedido, *"… 0. Não entram 4 un …"*. Com caixa, o trecho da caixa vem antes da frase do lote. Sem saldo em lote impedido, ou com o livre já zero ou negativo, a recusa é a de antes. O vencido **com** liberação e o lote que ainda não venceu contam normalmente; material sem controle por lote não tem o desconto. A reserva da compra para uma OS (9.3e) entra no reservado do material e conta contra a reserva manual mesmo quando está sobre o lote bloqueado: com o *L1* Ativo 4, o *L2* Bloqueado 6 e a reserva da OS de 6, a reserva manual de 1 é recusada com *"… 0. Não entram 4 un …"*. Na lista de *Material* do formulário **Nova Reserva**, cada material aparece como *"⟨código⟩ — ⟨nome⟩ (Disponível: ⟨n⟩ ⟨un⟩)"*; com saldo em lote impedido, seguido de *" · ⟨n⟩ em lote impedido"* — fora do parêntese, porque esse número pode passar do *Disponível*. Esse número é o da hora em que a tela foi aberta. O formulário **Nova Reserva**, ao escolher um material com controle por lote, lê o número do extrato do material (6.9) e mostra sob o *Disponível* *"⟨n⟩ ⟨un⟩ deste material estão em lote bloqueado, reprovado ou vencido e não entram na reserva."*; sem saldo em lote impedido, nada. Enquanto o número é buscado, ou se a busca falhar, mostra *"Peças em lote bloqueado, reprovado ou vencido não entram na reserva."*. O número do *Disponível* é o de sempre, com o lote impedido dentro. O número do formulário é o que está no lote; a recusa diz o que o lote **cortou** do que a reserva podia levar — os dois coincidem, exceto quando há reserva sobre o lote bloqueado (com o *L1* Ativo 5, o *L2* Bloqueado 10 e a reserva da OS de 8, o formulário diz 10 e a recusa *"… 0. Não entram 7 un …"*). As reservas que o sistema cria para requisições (na aprovação e na chegada do material — 9.3 a 9.3c) seguem as regras próprias delas. Isso importa porque reserva acima do físico seria uma reserva **impossível de consumir** — o consumo também exige saldo físico.

Outras recusas: sem o perfil, *"Sem permissão para reservar"*; quantidade zero ou negativa, *"Quantidade da reserva deve ser maior que zero"*.

**Quem pode reservar:** Administrador, Engenharia, Produção e Almoxarife.

**A reserva é sempre do material**, nunca de um lote ou de um número de série específico. Ela garante *quanta* quantidade fica separada para aquele destino, não *qual peça*.

### 9.2 Os status da reserva

| Status | Significado |
|---|---|
| **ATIVA** | Segurando saldo |
| **CONSUMIDA** | Toda a quantidade foi entregue contra ela — vira automaticamente ao zerar |
| **LIBERADA** | Alguém soltou (manualmente, ou por cancelamento/exclusão da requisição) |
| **EXPIRADA** | O prazo venceu e o processamento de expiração a soltou |

**Consumida, Liberada e Expirada são estados finais.** Estornar a saída que consumiu uma reserva devolve o material ao **disponível**, não à reserva: a reserva continua *Consumida* e o material volta solto, sem hold. Se aquele material ainda era de uma requisição, separe e entregue pela requisição logo depois do estorno — entre os dois gestos outra saída ou reserva pode levá-lo.

Na tela, cada linha mostra **três números diferentes** e é preciso saber ler os três:

- **Reservado** — o total original;
- **Consumido** — o que a entrega já baixou;
- **Saldo** — `Reservado − Consumido`, o que **ainda** está preso. É este que importa.

Reservas nascidas de requisição aparecem com o **número da requisição** (por exemplo, **REQ-2026-0007**); as feitas à mão aparecem como **MANUAL**.

### 9.3 Reserva automática na aprovação

Ao aprovar uma requisição — por qualquer das três formas: **Só Aprovar**, **Aprovar Liberação** ou a aprovação automática —, o sistema percorre os itens e, para cada um, reserva:

```
a reservar = mínimo(quantidade ainda pendente de entrega − o que o item já tem reservado,
                   disponível do material − caixa sem reserva dos outros itens do material)
```

O "já tem reservado" faz a reserva nunca dobrar: um item que já segura saldo da própria requisição só reserva o que falta.

A **caixa sem reserva dos outros itens** (10.2) é o material separado e ainda não entregue, sem reserva que o cubra, para os outros pedidos do mesmo material — de qualquer requisição em andamento, inclusive outros itens da mesma requisição. Ele ainda está na prateleira e conta no disponível, mas já foi separado para outro pedido: a aprovação não o reserva. A caixa do próprio item não é descontada — a reserva nova a cobre. A conta é arredondada a 6 casas decimais e nunca é negativa. Com 6 na prateleira e 4 na caixa sem reserva de outra requisição, um pedido de 4 reserva 2 e fica **Parcialmente Reservada**. Com todo o disponível na caixa de outros pedidos, a aprovação não reserva nada: a requisição fica **Aprovado** (o status da aprovação olha o disponível do material, que não desconta a caixa) e a Fila de separação a mostra com **Aguardando saldo** (10.6) até chegar material ou a caixa sair (10.2).

**Lote que não pode sair não é reservado.** Em material com **controle por lote**, o *disponível do material* da conta acima é o disponível **menos o saldo em lote impedido** (Bloqueado, Reprovado, ou vencido sem liberação — 4.2). O saldo em lote impedido é:

```
saldo em lote impedido = máximo(0, soma, pelos lotes impedidos, de máximo(0, máximo(0, saldo do lote − em inspeção no lote) − bloqueado do lote)
                                − máximo(0, bloqueado do material + em poder de terceiros − soma, por todos os lotes, do bloqueado do lote)
                                − em inspeção do material que não veio de recebimento com lote)
```

O *bloqueado do lote* é o de 7.5 (quarentena, reprovada na inspeção e em poder de terceiro, contados no lote em que estão). O bloqueado,
o em poder de terceiros e o em inspeção já saem do disponível; a parte que **diz** o lote sai do lote dela, e o **resto** (o que não se sabe
em que lote está — por exemplo, o bloqueio feito em **Bloquear Material** sem indicar o lote) é suposto **dentro** do lote impedido, para nunca tirar a mesma
peça duas vezes (um lote sem certificado de material crítico fica bloqueado **e** em inspeção). Exemplo: lote L1 Ativo com 4, dos quais 2 em
quarentena, e lote L2 Bloqueado com 6 → disponível 8, saldo em lote impedido 6, pedido de 4 reserva **2** (**Parcialmente Reservada**). O resultado é arredondado a 6 casas. Exemplos: lote L1 Ativo com 4 e lote L2 Bloqueado com 6, pedido de 10 → reserva **4**, **Parcialmente Reservada**; só o lote Bloqueado com 6, pedido de 3 → nada reservado, **Aguard. Estoque** (ou **Aguard. Compra**, com compra a caminho) — nunca *Aprovado* sem reserva; só um lote Ativo vencido ontem com 5 → **Aguard. Estoque**, e depois de **Liberar vencimento** uma requisição de 5 fica **Totalmente Reservada**.

**A reserva que já existe fica.** Bloquear um lote não solta a reserva de ninguém: a requisição aprovada antes do bloqueio continua com a reserva, aprovar de novo não mexe nela, e a separação aceita a parte dela (10.2). A próxima requisição do material é que não reserva nada do lote bloqueado. **Liberar o lote** (anexar o certificado, voltar a *Ativo*, liberar o vencimento, corrigir a validade para uma data futura) reserva as peças dele para as requisições que esperavam (9.3c-bis).

**A reserva manual** (tela **Reservas**, 9.1) e a reserva para quem espera **na chegada** da nota, da inspeção ou da não conformidade e na liberação do lote (9.3b, 9.3c, 9.3c-bis) têm o mesmo desconto. A reserva da compra para uma OS (9.3e) não tem: ela guarda para a OS o material comprado para ela mesmo num lote bloqueado — mas a **requisição** da OS, como qualquer requisição, só recebe o que pode sair.

As reservas são criadas **uma a uma**, relendo o disponível a cada uma — dois itens do mesmo material não reservam o mesmo saldo duas vezes.

O status final da requisição sai daí:

| Resultado | Status da requisição |
|---|---|
| Todo item pendente saiu com o pedido **inteiro** reservado | **Totalmente Reservada** |
| Alguma coisa foi reservada, mas não tudo | **Parcialmente Reservada** |
| Nada foi reservado, e nenhum item tinha saldo (o saldo em lote impedido não conta) | **Aguard. Compra** ou **Aguard. Estoque** (7.1) |
| Nada foi reservado, mas algum item tinha saldo — a reserva falhou, ou todo o disponível estava na caixa sem reserva de outros pedidos | **Aprovado** |
| Nada foi reservado porque outra aprovação levou o último saldo ao mesmo tempo | O sistema relê o saldo e grava **Aguard. Compra** ou **Aguard. Estoque** |

**Falhar ao gravar o status desfaz a reserva.** Se, depois de reservar, a gravação do novo status da requisição falhar (erro do
banco), em **Só Aprovar** as reservas que essa aprovação criou são desfeitas antes de a tela mostrar o erro: a requisição continua
*Pendente*, sem nada reservado, e aprovar de novo funciona normalmente. Em **Aprovar Liberação**, a liberação por valor já está
gravada quando a reserva é feita: qualquer falha daí em diante **mantém** o que foi reservado e a tela responde sucesso — a
requisição fica *Aprovado* com a reserva, que a separação e a entrega usam normalmente. Se a requisição foi cancelada ou
rejeitada no mesmo instante, a reserva é desfeita.

**Falhar em reservar não derruba a aprovação.** A decisão de aprovar já foi tomada e é independente de haver saldo — é exatamente o caso "Aguard. Estoque". No pior cenário a requisição fica sem hold e a separação dela fica limitada ao separável (10.2), como a de qualquer requisição sem reserva. Se a falha acontece **no meio** (um item reservado, o seguinte não), as reservas já feitas por aquela aprovação são desfeitas: nenhum saldo fica preso por uma aprovação que não terminou.

### 9.3b Reserva na chegada da nota — quem esperava fica com o que chegou

Quando uma nota de compra dá entrada no estoque (**Processar Nota**, ou o **Aprovar** direto do recebimento), o sistema reserva o que entrou **livre** para as requisições que **esperavam** aquele material — antes que qualquer outra requisição, aprovada depois, possa levá-lo. Se o pedido da nota foi feito **para uma OS** aberta, a regra é outra: o material fica com a OS (9.3e).

**Quem esperava.** Toda requisição ativa que ainda pode ser separada — **Aprovado**, **Aguard. Compra**, **Aguard. Estoque**, **Parcialmente Reservada**, **Totalmente Reservada**, **Parcialmente Atendida** e **Em Separação** — com algum item daquele material em que falta:

```
falta do item = quantidade ainda pendente de entrega − o que o item já tem reservado
```

**Em que ordem.** A mesma da **Fila de separação** (10.6): urgência (**Crítica**, depois **Urgente**, depois as demais), depois a data de necessidade mais cedo (sem data por último), depois a requisição mais antiga. A primeira da fila leva o que falta para ela; o que sobrar passa à seguinte.

**Quanto, no máximo.** Para cada material da nota:

```
a distribuir = mínimo(o que ENTROU LIVRE desta nota fora de lote impedido, o que pode sair do material naquele momento)
o que pode sair = disponível do material − saldo em lote impedido (a mesma conta da aprovação, 9.3)
```

- O que entrou **retido para inspeção** (14.6) não entra na conta — não está disponível.
- A nota distribui só o que **ela** trouxe: saldo que já estava no estoque (de ajuste, devolução, outra entrada) não é distribuído por ela.
- **Lote impedido.** Em material com **controle por lote**, o que entrou num lote **Bloqueado** (o material com **Requer certificado** entra
  no lote bloqueado até o certificado ser anexado), **Reprovado** ou **vencido** sem a liberação do vencimento **não** é reservado: a
  requisição continua *Aguard. Estoque* (ou *Aguard. Compra*) em vez de ficar reservada com peça que não pode sair. Quando o lote é
  liberado (certificado anexado, lote de volta a *Ativo*, vencimento liberado), nada é reservado sozinho — a separação já enxerga o lote e
  pode começar. Uma reserva feita **antes** de o lote ser bloqueado continua e conta contra o que pode sair: a nota boa que chega depois
  pode não sobrar para quem espera, como a aprovação (9.3). O mesmo vale para a reserva de uma OS que segura peças de um lote bloqueado
  (9.3e). Material **sem** controle por lote: o lote não conta (como na aprovação).

**Quem é pulado.**
- A requisição cuja **liberação por valor** (8.3) bloquearia a separação naquele momento — a reserva ficaria presa atrás da alçada. O material vai para a próxima da fila; quando a liberação vier, ela leva só o que sobrou. Como a alçada só vale até o começo da separação, a requisição com material já separado ou entregue não é pulada por valor: recebe a reserva mesmo com o valor acima do limite.
- A requisição de **material de cliente** que a saída recusaria (sem o projeto do dono — 13) — a reserva ficaria presa e passaria na frente de quem pode levar.
- A requisição em **Aguard. Aprov. Valor** não está entre as que podem separar e não recebe reserva na chegada.

**O status acompanha.** A requisição que ficou com reserva desta nota passa a **Totalmente Reservada** (todo item pendente coberto) ou **Parcialmente Reservada**. **Em Separação** e **Parcialmente Atendida** ganham a reserva e mantêm o status. Requisição cancelada, rejeitada ou encerrada nunca é tocada; se uma for cancelada no exato momento da reserva, a reserva é desfeita. O cartão **📋 Requisições Abertas** do Dashboard lista também as requisições *Parcialmente* e *Totalmente Reservada* — a requisição não some do painel quando o material chega.

**A reserva criada.** É uma reserva de requisição comum — a entrega a consome como qualquer outra (9.4). Na tela **Reservas** ela aparece no nome de **quem processou a nota**, com a observação *"Reserva na chegada do recebimento ⟨REC⟩ — requisição ⟨REQ⟩"*. Se a configuração de dias de validade estiver ligada, ela nasce com validade (9.7).

**Nunca derruba a nota.** Se a reserva falhar por qualquer motivo, a nota fica **Processado** do mesmo jeito; quem esperava pode separar o que estiver disponível. Duas notas do mesmo material processadas ao mesmo tempo — ou uma nota e uma decisão de inspeção do mesmo material — não disputam: a distribuição de um material espera a anterior do mesmo material terminar, e cada requisição fica com o que lhe cabe. Uma aprovação de requisição do mesmo material, no mesmo instante, também espera a nota terminar (9.3d). Como defesa, o que falta é relido antes de cada reserva, e o que passar do pendente é desfeito (*"Reserva na chegada acima do pendente — excesso desfeito"*).

**O e-mail.** O aviso ao solicitante (21c) diz, em cada material, *"reservado para a sua requisição: N"* quando houve reserva, e termina com uma de três frases (21c.1). Quem esperava e não ficou com nada — nem a nota trouxe daquele material algo fora de lote impedido, com saldo que pode sair — **não** recebe o aviso daquela nota.

**O que NÃO reserva na chegada:** o material que entrou **retido para inspeção** — ele é reservado depois, quando a inspeção o aprova (9.3c) —, e as entradas que não são nota (entrada manual, devolução, transferência, ajuste, retorno de terceiro): o material fica disponível para quem chegar primeiro. Se uma nota que falhou no meio for processada de novo depois de o item crítico já ter sido inspecionado, a nota **não** conta esse item como livre — o que a inspeção liberou já foi distribuído por ela.

### 9.3c Reserva na liberação da inspeção e da não conformidade

O material crítico entra **retido para inspeção** (14.6) e não é reservado na chegada. Quando ele é liberado, o liberado é reservado para quem esperava, pelas mesmas regras de 9.3b (quem esperava, a ordem da fila, quem é pulado, o status que acompanha). Duas portas liberam:

- **A decisão da inspeção** (15.2) — a **Quantidade aprovada** é reservada; o reprovado não.
- **A decisão da não conformidade** do reprovado como **Aceitar** ou **Aceitar sob desvio** (15b.4-bis) — o que a decisão devolveu ao disponível é reservado. As outras decisões (*Devolver*, *Sucatear*, *Substituição*, *Análise da engenharia*) não liberam nada e não reservam; nem a não conformidade cujo material já tinha saído do bloqueio por fora (*Desbloquear Material*).

**Quanto, no máximo.**

```
a distribuir = mínimo(o que ESTA decisão liberou, o que pode sair do material naquele momento)
```

Saldo que já estava no estoque (de ajuste, de outra nota, de uma entrada manual) não é distribuído pela decisão. *O que pode sair* é a conta
de 9.3b.

**O lote do item liberado.** Em material com **controle por lote**, se o lote do item da nota continua **Bloqueado** (por exemplo, sem o
certificado do fornecedor), **Reprovado** ou vencido sem a liberação de vencimento no momento da decisão, a decisão **não reserva nada** —
nem as peças aprovadas, que não podem sair, nem outro saldo livre do material no lugar delas (de uma entrada manual, de um ajuste, de outro
lote). A requisição continua esperando e não recebe o aviso de liberação. As peças vão para quem espera quando o lote for liberado (9.3c-bis).
Na tela **Inspeções**, depois de *"Inspeção registrada!"*, aparece em amarelo *"O lote ⟨código⟩ continua bloqueado, reprovado ou vencido: as
peças aprovadas vão para quem espera quando o lote for liberado."*. A não conformidade aceita segue a mesma regra; na tela **Não Conformidades**, depois de *"Não conformidade ⟨número⟩ decidida! …"*, aparece em amarelo *"O lote ⟨código⟩ continua bloqueado, reprovado ou vencido: as peças aceitas vão para quem espera quando o lote for liberado."*. Com o
lote *Ativo* (ou vencido **com** a liberação de vencimento) e em material sem controle por lote, a decisão reserva como descrito acima. Na
nota de pedido com **OS aberta**, o aprovado de um lote impedido vai inteiro para a **reserva da OS** — a requisição da OS não recebe nada
até o lote ser liberado (9.3e) —, e a tela **Inspeções** mostra a mesma frase amarela.

**A reserva criada.** Na tela **Reservas**, no nome de **quem decidiu** — inclusive quem tem só o perfil **Qualidade**, que não reserva à mão: a reserva é feita pelo sistema em nome dele. A observação diz a porta: *"Reserva na liberação da inspeção — recebimento ⟨REC⟩ — requisição ⟨REQ⟩"* ou *"Reserva na liberação da não conformidade ⟨NC⟩ — requisição ⟨REQ⟩"*. Ela leva a marca da nota: estornar a entrada da nota depois solta essa reserva como solta a da chegada (só o necessário, só de quem ainda não separou — 6.10).

**Nunca derruba a decisão.** Se a reserva falhar, a decisão da inspeção (ou da não conformidade) fica gravada, o saldo já mudou, e só um aviso vai ao log; a resposta da tela é a mesma de sempre. Decidir de novo é recusado como sempre (*"Item não possui quantidade em inspeção retida"*, *"Esta não conformidade já foi encerrada"*) — nada é reservado duas vezes.

**O e-mail.** O solicitante de cada requisição que ganhou reserva — ou que ainda tem saldo livre do material para separar — recebe *"Material liberado para a sua requisição"* (21c.1), uma vez por decisão. Quando o lote do item continua impedido (acima), ninguém recebe esse e-mail pela decisão — o aviso vem quando o lote for liberado.

**O que NÃO reserva:** **Desbloquear Material** (o desbloqueio avulso da tela **Inspeções**) e o estorno de um bloqueio avulso — são ajustes de prateleira, sem documento; o material volta ao disponível para quem chegar primeiro.

**Aprovação no mesmo instante.** Uma requisição aprovada enquanto a inspeção (ou a não conformidade) do material está sendo decidida espera a decisão terminar e leva só o que sobrou depois de quem esperava (9.3d).

### 9.3c-bis Reserva na liberação do lote

Em material com **controle por lote**, a peça de um lote **impedido** — *Bloqueado* (por exemplo, sem o certificado do fornecedor),
*Reprovado*, ou vencido sem a liberação de vencimento — não é reservada na chegada nem na aprovação (9.3, 9.3b). Quando o lote é
**liberado**, as peças dele são reservadas para quem esperava o material, pelas mesmas regras de 9.3b (quem esperava, a ordem da Fila de
separação — a urgente primeiro —, quem é pulado, o status que acompanha). Quatro gestos liberam, todos em **Lotes e Séries**:

- **Anexar certificado** num lote bloqueado por falta dele;
- **Mudar status** de *Bloqueado* ou *Reprovado* para *Ativo*;
- **Liberar vencimento** de um lote vencido;
- **Corrigir validade** de um lote vencido para uma data que não está vencida (4.3c).

Só reserva se o lote **estava** impedido e, depois do gesto, **não está mais**. Voltar para *Ativo* um lote que continua vencido, liberar o
vencimento de um lote que continua *Bloqueado*, trocar *Bloqueado* por *Reprovado* ou confirmar *Ativo* num lote que já estava ativo não
reservam nada. Material **sem** controle por lote também não: nele o lote nunca prendeu peça nenhuma.

**Quanto, no máximo.**

```
a distribuir = mínimo(o livre do lote, o que pode sair do material naquele momento)
o livre do lote = saldo do lote − o que está em inspeção nele − o que está retido nele (quarentena, reprovação, terceiros)
```

*O que pode sair* é a conta de 9.3b. Uma reserva feita **antes** de o lote ser bloqueado continua valendo e entra na conta: se ela já cobre
as peças do lote, liberar o lote não reserva nada para mais ninguém.

**O lote comprado para uma OS vai primeiro para a requisição da OS.** Para cada nota que pôs peças no lote e cujo pedido é de uma OS
**aberta**, a reserva da OS que essa nota criou (9.3e) passa para as requisições **da OS** que esperavam o material, antes de qualquer
outra — também quando o lote recebeu peças de mais de uma nota:

```
passa para a requisição da OS = mínimo(o livre do lote que ainda não passou, o que as requisições da OS ainda esperam, o saldo da reserva da OS dessa nota)
```

A reserva da OS fica **Liberada** (ou diminui, se passou só uma parte) com o motivo *"Reserva da OS ⟨número⟩ passada à requisição da OS na
liberação do lote ⟨L⟩"*, e a requisição da OS ganha a reserva com a observação *"Reserva na liberação do lote ⟨L⟩ — requisição ⟨REQ⟩"* e a
marca da nota (o estorno dessa nota a solta, 6.10). O
que a requisição da OS não puder levar (a regra do dono do material ou a liberação por valor a pulam) volta a ser reserva da OS, com a
observação *"Compra para a OS ⟨número⟩ — não coube na requisição da OS na liberação do lote ⟨L⟩"*. Sem requisição da OS esperando, a reserva
da OS não é tocada. Depois, o resto do livre do lote — já sem o que passou para a requisição da OS — vai para as outras requisições, pela
conta acima; as peças que continuam na reserva da OS não vão para elas.

**A reserva criada.** Na tela **Reservas**, no nome de quem liberou, com a observação *"Reserva na liberação do lote ⟨L⟩ — requisição ⟨REQ⟩"*.
A reserva leva a marca da nota de onde vieram as peças: estornar a entrada da nota depois solta a reserva como solta a da chegada
(6.10). Lote abastecido por **mais de uma nota**: a reserva é repartida por nota — a nota que entrou por último primeiro, cada uma até a sua
parte, e a mais antiga com o resto (inclusive o que entrou no lote sem nota, por uma Entrada avulsa). A parte de uma nota é o que entrou por
ela no lote, menos o que dela ainda está em inspeção e menos o que já está reservado com a marca dela (a reserva da chegada, a da OS, a de uma
liberação anterior do mesmo lote) além do que a nota pôs em outros lotes; a entrada que teve peça reprovada na inspeção fica fora da parte (essa entrada não se estorna; outra entrada da mesma nota no lote conta), e a entrada já
estornada não conta. Assim o estorno de qualquer das notas solta a parte dela. Quando parte do lote já saiu, a nota mais antiga fica com
menos que o que entrou por ela, e o estorno dela pode ser recusado com *"Não é possível estornar: o material está reservado para requisições
(⟨REQ⟩) — libere as reservas antes de estornar"* — libere a reserva à mão (9.4) e estorne.

**A tela diz quanto reservou.** Depois da mensagem de sucesso, quando a liberação reservou algo, aparece *"⟨q⟩ ⟨un⟩ reservado(s) para quem
esperava este material (⟨n⟩ requisição(ões))."* O solicitante recebe o e-mail *"Material liberado para a sua requisição"* com a primeira
linha do lote (21c.1).

**Nunca derruba a liberação.** Se a reserva falhar, o lote fica liberado, só um aviso vai ao log e a resposta mostra o que de fato foi
reservado.

**Mudar a situação do lote espera a vez.** Mudar a situação, anexar o certificado, liberar o vencimento e corrigir a validade esperam as outras operações do
mesmo material terminarem (a reserva da chegada, a aprovação, a separação, a entrega). Um lote bloqueado no exato instante em que uma nota ou
uma aprovação reserva fica com a reserva feita — como quando é bloqueado logo depois (a reserva de antes do bloqueio continua, e a entrega
dela recusa enquanto o lote estiver impedido, 7.5); e uma reserva que começa depois do bloqueio já não o conta.

### 9.3d A aprovação espera quem está liberando o mesmo material — a fila não se inverte

Três operações põem material no disponível e o distribuem para quem esperava: o processamento da nota (9.3b), a decisão da inspeção e a não conformidade aceita (9.3c). Três formas de aprovar tiram do disponível: **Só Aprovar**, **Aprovar Liberação** e a aprovação automática (9.3). As seis passam por uma mesma fila, por material:

- Enquanto uma nota, uma inspeção ou uma não conformidade de um material está em andamento — do lançamento que põe o material no estoque até a reserva para quem esperava —, a aprovação de qualquer requisição que tenha esse material **espera** ela terminar e só então lê o disponível. Por isso quem esperava fica com o material, e a requisição aprovada naquele instante leva só o que sobrou — o mesmo resultado de uma aprovação feita um momento depois.
- A aprovação espera por **todos** os materiais da requisição; a nota segura **todos** os materiais dela. Operações de materiais diferentes não esperam umas pelas outras.
- Na entrada de material crítico (14.6), a espera cobre a operação inteira — a entrada e a retenção para inspeção —, então uma aprovação nunca reserva o que está indo para a inspeção.
- Duas aprovações da mesma requisição ao mesmo tempo: uma vence e reserva; a outra é recusada — em geral com *"Transição inválida: ⟨status⟩ → APROVADO"* — e não reserva nada.
- A espera costuma ser de frações de segundo; atrás de uma nota com centenas de materiais, a aprovação de um material dela espera a nota inteira. A espera não tem limite de tempo: se a tela desistir de esperar (30 segundos), o servidor ainda conclui a aprovação — reabra a requisição antes de aprovar de novo.
- **Requisição ainda sendo gravada.** Se a aprovação chegar enquanto os itens da requisição ainda estão sendo gravados, ela pode ser recusada com *"A requisição ganhou itens enquanto era aprovada (ainda está sendo gravada); tente aprovar de novo."* — nada foi reservado; basta aprovar de novo. Na aprovação automática, esse caso deixa a requisição **Pendente**, para a aprovação comum.

**Separar e entregar também entram nessa fila**, por todos os materiais da requisição: uma separação ou entrega espera a nota, a inspeção, a não conformidade ou a aprovação em andamento de um material dela, e a aprovação espera a separação ou a entrega em andamento. Duas separações — ou uma separação e uma entrega — de requisições diferentes com o mesmo material acontecem uma depois da outra, e a segunda lê a caixa que a primeira deixou (10.2).

**As portas avulsas também entram nessa fila**, pelo material que movimentam: a saída e o ajuste (tela **Movimentações** ou integração), o bloqueio avulso, a reserva manual (tela **Reservas**) e as demais portas listadas em 10.2 esperam a nota, a inspeção, a não conformidade, a aprovação, a separação ou a entrega em andamento desse material, e só então conferem o saldo — e essas operações esperam a porta avulsa em andamento. A fila também vale para **um** servidor do sistema: com mais de um servidor atendendo ao mesmo tempo, as operações de servidores diferentes não esperam umas pelas outras.

### 9.3e Material comprado para uma OS — fica com a OS

Quando o pedido de compra foi feito **para uma OS** (14b.2b), ou o recebimento sem pedido foi registrado **com uma OS** (14.1e — o material do
cliente para industrialização), o material que chega é dessa OS: fica reservado para ela, só a requisição dela o leva, e volta ao estoque
comum (o do dono, se for material de cliente) se a OS for cancelada ou concluída. Tudo o que esta seção diz da "OS do pedido" vale igual para a
OS do recebimento.

**Material de cliente só fica reservado para a OS do próprio cliente.** Na hora de reservar (na chegada, na inspeção, na não conformidade), o
sistema confere o proprietário do material e o cliente da OS como estão **naquele instante**; se não casam (a OS é de outro cliente ou não tem
cliente — inclusive porque o cliente da OS foi trocado depois da chegada), a reserva da OS **não** nasce e o material fica livre. Uma reserva da
OS que já existia **não** é solta se o cliente da OS for trocado depois — libere-a em **Reservas** (9.6).

**A requisição "da OS".** A requisição com uma **OS cadastrada** escolhida (7.2) é da OS escolhida — e só dela, qualquer que seja o texto. A
requisição sem OS cadastrada tem só o campo de texto **Número da OS** (7.2), e o sistema considera a
requisição **da OS** quando esse texto é igual ao número da OS, **sem diferença de maiúscula**, sem os espaços do começo e do fim, com os
espaços do meio contados como um só e com um prefixo *OS*, *OS-*, *OS#* ou *OS:* ignorado dos dois lados. Assim, para a OS *OS-171*, servem
*OS-171*, *os-171*, *OS 171* e *171*. **Zeros à esquerda contam**: *42* não é a OS *OS-042*. Uma requisição com o número escrito de outro
jeito é tratada como de outro trabalho.

**Na chegada da nota** (e na decisão da inspeção que aprova, e na não conformidade aceita — 9.3b, 9.3c), se o pedido tem OS e a OS está
**aberta** naquele momento:

1. as requisições **da OS** que esperavam aquele material são servidas primeiro, na ordem da fila (9.3b), com a reserva comum de requisição — só com o que pode sair (abaixo);
2. o que sobrar vira a **reserva da OS**:

   ```
   reserva da OS = mínimo(o que entrou livre e não foi para as requisições da OS, livre do material naquele momento)
   ```

3. as requisições de **outros** trabalhos que esperavam o mesmo material **não** recebem nada daquele material daquela nota.

**Com lote impedido** (material com controle por lote): a requisição da OS recebe só o que **esta** nota trouxe fora de lote *Bloqueado*,
*Reprovado* ou vencido sem a liberação — e só o que pode sair do material (9.3b), como qualquer requisição; o resto do que a nota trouxe,
inclusive as peças do lote impedido, vira a reserva da OS. Exemplo: a nota da OS traz 3 num lote bom e 4 num lote bloqueado, e a requisição
da OS espera 4 — ela fica com 3 e a reserva da OS com 4. Com as 4 todas no lote bloqueado, ela fica **Aguard. Estoque** e a reserva da OS
com 4; quando o lote for liberado, a reserva da OS passa para ela (9.3c-bis). Saldo livre de **outra** entrada (uma entrada manual, um ajuste)
não entra no lugar das peças bloqueadas. Na conta do que pode sair, para a requisição da própria OS, a reserva da OS é contada **primeiro**
sobre o saldo em lote impedido (como na conversão, abaixo): assim uma segunda nota da mesma OS, com peças boas, atende a requisição da OS
mesmo com a reserva da primeira nota sobre um lote ainda bloqueado. Se a OS fechar no exato momento (abaixo), o que vai para a fila comum
segue a conta de 9.3b.

A reserva da OS aparece na tela **Reservas** com origem *MANUAL*, destino a OS, **sem validade** (ela não vence, mesmo com a validade padrão
ligada — 9.7), no nome de quem processou a nota (ou decidiu a inspeção); no extrato do material, com o motivo *"Compra para a OS ⟨número⟩"*. A
entrada da nota fica marcada com a OS. Processar de novo uma nota que falhou no meio não reserva duas vezes.

**Se a OS já estava fechada** (cancelada, concluída ou encerrada) ou não existe mais quando a nota entra, o material entra **livre** e vai para
quem esperava como numa compra para estoque (9.3b) — mas a entrada continua marcada com a OS. Se a OS for cancelada **no exato momento** em que
a nota está sendo processada, a reserva da OS nasce já **Liberada** (com o motivo de OS fechada, abaixo) e o material segue para a fila comum.

**Na aprovação da requisição da OS** (**Só Aprovar**, **Aprovar Liberação** ou a aprovação automática — 9.3), para cada material, antes de
reservar do disponível comum, o sistema **converte** a reserva da OS na reserva da requisição: solta da reserva da OS (a mais antiga primeiro)
até o que falta para o item e reserva para a requisição como sempre. No livro, a conversão aparece como *"Reserva da OS ⟨número⟩ convertida
na requisição ⟨REQ⟩"*. O que a requisição não usou continua reservado para a OS. Se a aprovação não se confirmar (a requisição foi cancelada no
mesmo instante, por exemplo), a reserva da OS é refeita com o que tinha sido convertido. A conversão acontece **na aprovação** e na **liberação
do lote** que a nota da OS trouxe (9.3c-bis): a requisição da OS que já estava aprovada e sem reserva quando chega à separação ou à entrega não
converte — ela usa só o disponível comum.

**Com lote impedido** (9.3), a conversão olha só o que pode sair. Como a reserva da OS e a requisição da OS são da mesma dona, o que a
reserva da OS segura é contado **primeiro** sobre o saldo em lote impedido: com L1 Ativo 4, L2 Bloqueado 6 e uma reserva da OS de 8, a
requisição da OS de 4 converte 4 e fica **Totalmente Reservada**, e a reserva da OS fica com 4. A requisição converte só o que vai
reservar (pedindo 8, converte 4 e a reserva da OS fica com 4) e, com todo o material em lote impedido, não converte nada — fica **Aguard.
Estoque** e a reserva da OS fica inteira.

**O que a reserva da OS segura.** Como toda reserva, ela tira o material do **disponível** (9.1): nenhuma outra requisição, saída avulsa ou
reserva manual o leva. Uma saída que **consome contra a reserva** (9.4, citando a reserva) consome dela sem conferir se é da mesma OS. Na tela
**Reservas** ela pode ser liberada (9.6 — como reserva manual, quem tem **Reservar** libera) ou ter o destino trocado (9.5), como qualquer
reserva manual.

**Quando a OS é cancelada ou concluída.** Ao salvar a OS mudando o status de um valor aberto para *cancelado*, *cancelada*, *concluido*,
*concluida* ou *encerrada* (**Fábrica → Ordens de Serviço**, editar), o sistema solta todas as reservas da OS que ainda estão ativas: cada uma
fica **Liberada** com o motivo *"OS ⟨número⟩ ⟨status⟩ — material volta ao estoque"* (o número e o status como estão gravados — ex.: *"OS OS-171
cancelado — material volta ao estoque"*), e a reserva liberada continua marcada com a OS. O que foi solto é distribuído em seguida para as
requisições que esperavam o material, pelas regras da chegada (9.3b), com a observação *"Reserva na liberação da OS ⟨número⟩ encerrada —
recebimento ⟨REC⟩ — requisição ⟨REQ⟩"*; o que ninguém esperava fica livre. A tela da OS confirma: *"OS atualizada com sucesso"* e, quando
soltou alguma, *"⟨n⟩ reserva(s) de material de compra liberada(s) para o estoque"*. Se alguma reserva não puder ser liberada, a OS fica salva
assim mesmo e a tela avisa *"A OS foi atualizada, mas nem todas as reservas de compra dela foram liberadas (⟨motivo⟩) — libere-as pela tela
de Reservas do Almoxarifado"*.

- Só a **passagem** de aberta para fechada solta: salvar de novo uma OS já fechada não faz nada.
- **Reabrir** a OS (voltar para *Pendente* ou *Em Andamento*) **não** refaz a reserva — o material pode já ter ido para outra requisição.

**Uma OS com pedido de compra não pode ser excluída.** A lixeira da OS é recusada com *"A OS ⟨número⟩ tem pedido de compra vinculado
(⟨números dos pedidos⟩) — cancele a OS em vez de excluir"*, e nada é apagado. Para encerrar uma OS que teve compra, mude o status para
cancelado ou concluído. A OS sem pedido de compra se exclui como sempre.

**Estorno da entrada de uma nota com OS** (6.10). O estorno solta **primeiro** a reserva da OS que aquela nota criou — até a quantidade
estornada, mesmo que haja disponível sobrando —, com o motivo *"Estorno da entrada do recebimento ⟨REC⟩"*, e só depois, se ainda faltar, as
reservas de requisição — pela mesma conta das outras notas (6.10): a reserva da requisição da OS que ficaria coberta só por lote impedido é
solta. Se o estorno for recusado (*"Não é possível estornar: saldo disponível insuficiente (material já consumido)"*), a
reserva da OS é refeita, com a observação *"Compra para a OS ⟨número⟩ — recriada após estorno recusado — recebimento ⟨REC⟩"* (e solta na hora,
se a OS tiver sido fechada nesse meio-tempo).

### 9.4 Consumo contra reserva

Esta é a regra que faz a reserva ser útil em vez de virar armadilha. Uma saída pode **citar a reserva**; nesse caso ela consome o que já estava separado para ela e **não é barrada pelo disponível** — o disponível justamente exclui o reservado.

O que é validado, tudo no mesmo momento e de forma indivisível:

1. A reserva existe e é daquele material → *"Reserva não encontrada para este material"*;
2. Está **ATIVA** → *"Reserva consumida não pode ser consumida"* (com o status real na mensagem);
3. Tem saldo suficiente → *"Quantidade acima do saldo da reserva: 4 UN"*;
4. O material tem saldo **físico** para a baixa → *"Saldo físico insuficiente para consumir a reserva. Disponível: 2 UN"*.

Ao consumir, o físico **e** o reservado baixam juntos, no mesmo instante. **Reserva que zera vira CONSUMIDA automaticamente** — não fica ATIVA segurando saldo nenhum.

**A reserva de uma requisição só é consumida pela entrega dessa requisição.** A tela **Movimentações** não oferece citar reserva — citar é coisa de integração. Uma saída avulsa (qualquer tipo de saída: Saída, Saída para produção, montagem ou assistência, Perda, Ajuste negativo) que cita a reserva de uma requisição é **recusada antes de qualquer efeito**, com:

> *A reserva ⟨id⟩ é da requisição ⟨número⟩ — o material reservado para ela só sai pela entrega da requisição (tela Requisições), não por movimentação avulsa*

Vale para a reserva em qualquer status — ativa, liberada, vencida ou já consumida: a regra é "nunca por esta porta", não "não agora". Reserva inexistente ou de outro material continua com *"Reserva não encontrada para este material"*. O motivo: a entrega da requisição é que passa pela separação, pela conferência do material crítico, pela assinatura e pela retirada, e é ela que marca o item como entregue — uma saída avulsa levaria o material e a requisição continuaria esperando por ele. A reserva **manual** continua consumível por qualquer saída que a cite.

**Citar reserva só vale numa saída que a consome.** Um movimento que não é saída — entrada, ajuste (o que não é o negativo), devolução, transferência e os demais — e cita o número de uma reserva (de requisição ou manual) é **recusado antes de qualquer efeito**: nada muda no estoque, no livro nem na reserva. A mensagem:

> *reserva_id só vale numa saída que consome a reserva — o tipo ⟨tipo⟩ não consome reserva; tire o reserva_id do movimento*

Os lançamentos que o próprio sistema grava ao criar e ao liberar uma reserva continuam citando-a. Um tipo de movimento inválido, um material inexistente ou inativo recebem as mensagens deles antes desta.

**Na entrega de requisição isso é automático e pode ser dividido:** se a entrega pedir mais do que a reserva tem, o excedente sai pelo caminho normal (validado contra o disponível) e a parte reservada é consumida citando a reserva. O excedente é processado **primeiro**, porque é o único que disputa saldo com o resto da empresa — se vai falhar, falha antes de mexer na reserva.

### 9.5 Transferência de reserva entre projetos

O ícone de setas troca o **destino** da reserva (projeto, OS, referência de OS ou cliente).

**Como o destino aparece na tela** (na coluna **Origem / Destino**, nos seletores da **Nova Reserva** e da transferência): o cliente pela
**razão social** (o nome fantasia quando a razão social está vazia); a OS pelo **número da OS** — nos seletores seguido do cliente dela
(*"OS-042 — ACME INDUSTRIA LTDA"*; sem cliente, só o número). Os seletores de OS trazem as 300 ordens de serviço mais recentes; a reserva de
uma OS mais antiga aparece na coluna como *"OS #⟨número interno⟩"*, e a de um cliente fora da lista, *"Cliente #⟨número interno⟩"*. Quando
uma reserva tem mais de um destino, a coluna mostra o primeiro na ordem OS, referência de OS, projeto, cliente.

**A nota da reserva.** A reserva feita pelo sistema a partir de uma nota — na chegada (9.3b), na liberação da inspeção ou da não
conformidade (9.3c) e na liberação do lote (9.3c-bis) — mostra, abaixo do destino, *"Recebimento ⟨REC⟩ · NF ⟨número da nota⟩"* (sem número
de nota, só *"Recebimento ⟨REC⟩"*). É a nota cujo estorno solta essa reserva. A reserva manual e a da aprovação não mostram essa linha.

**Nenhum saldo é tocado — de propósito.** A quantidade continua no estoque e continua reservada; muda só para quem o hold aponta. Liberar e reservar de novo seria pior: abriria uma janela em que outra saída poderia levar o material no meio do caminho.

- **Reserva de requisição não se transfere** → *"A reserva ⟨id⟩ é da requisição ⟨número⟩ e não pode ser transferida para outra OS ou projeto"*. Ela pertence à requisição e é consumida pela entrega dela; mudar o destino do material é mudar a requisição. Na tela, o ícone de setas nem aparece nessas linhas. Esta recusa vem antes da de status.
- **Só reserva ATIVA** pode ser transferida → *"Somente reserva ATIVA pode ser transferida (status atual: CONSUMIDA)"*. Liberada e Expirada já devolveram o saldo (transferir daria a impressão de que o novo projeto tem material separado); Consumida é fato passado — reescrever o dono falsificaria o consumo já registrado.
- É preciso informar ao menos um destino → *"Informe ao menos um destino: projeto_id, os_id, os_referencia ou cliente_id"*.
- Exige o perfil **reservar para outra OS** (Administrador e Gestor), mais restrito que o de reservar.
- A troca fica na auditoria, com o destino antigo e o novo.

### 9.6 Liberação

Liberar devolve ao disponível o que a reserva ainda segura. Pode ser **total** (a reserva vira LIBERADA) ou **parcial** (só aquela parte volta, e a reserva continua ATIVA com o saldo reduzido).

- Só reserva ATIVA pode ser liberada → *"Reserva liberada não pode ser liberada"*.
- Não se libera mais do que resta → *"Quantidade acima do saldo da reserva: 6"*.
- Quantidade zero ou negativa → *"Quantidade a liberar deve ser maior que zero"*.
- **A tela exige o motivo** antes de enviar (*"Informe o motivo da liberação"*), e ele fica gravado junto com **quem liberou e quando** — na própria reserva e no livro.
- Ao liberar uma reserva nascida de requisição, a tela avisa antes: *"Esta reserva pertence à requisição ⟨número⟩. Liberar devolve o saldo ao disponível geral e a entrega dessa requisição volta a disputar estoque com as demais."*

**Quem libera a reserva de uma requisição.** Além da permissão **Reservar**, a reserva nascida de uma requisição só é liberada à mão por:

1. **quem pediu a requisição** — enquanto a separação não começou (*Rascunho*, *Pendente*, *Aguard. Aprov. Valor*, *Aprovado*, *Aguard. Estoque*, *Aguard. Compra*, *Parcialmente Reservada*, *Totalmente Reservada*). É a desistência parcial: o **Cancelar** desiste de tudo, liberar a reserva desiste de parte; as duas valem nesses status. A *Em Separação* sem nada na caixa e sem entrega se cancela inteira (7.6), mas a reserva dela não se libera à parte pelo dono. Depois que a separação começa (*Em Separação*, *Pronta p/ Retirada*…), o material já está separado na caixa, e soltá-lo faria a entrega falhar;
2. **o Almoxarife** ou **o Administrador**, em qualquer status.

"Quem pediu" é o solicitante **da requisição**. Na tela, a coluna **Solicitante** de uma reserva de requisição mostra em nome de quem a reserva foi **criada** — quem aprovou a requisição, ou, na reserva feita na chegada do material, quem processou a nota ou decidiu a inspeção (9.3b, 9.3c) — não é essa pessoa que decide.

Quem não se encaixa é barrado. Pela tela, antes de abrir o formulário:

> *Só quem pediu a requisição, o almoxarife ou o administrador liberam esta reserva*

> *Esta requisição já está em separação — só o almoxarife ou o administrador liberam a reserva agora* (para quem pediu, depois que a separação começou)

Pela integração, a recusa é *"Sem permissão para liberar a reserva da requisição ⟨número⟩: só quem pediu a requisição, o almoxarife ou o administrador liberam"* ou *"Sem permissão para liberar a reserva da requisição ⟨número⟩: ela já está em separação — só o almoxarife ou o administrador liberam agora"*. Quem não tem **Reservar** (Gestor, Compras, Consulta, Qualidade) é barrado antes, pela permissão, mesmo que tenha pedido a requisição — o caminho dele é **cancelar** a requisição. A **reserva manual** não tem essa regra: quem tem **Reservar** libera qualquer uma.

**Liberação automática:** **cancelar**, **excluir**, **encerrar** (**Encerrar Requisição**) ou **rejeitar a liberação por valor** de uma requisição solta todas as reservas ativas dela. Isso é essencial porque a expiração é opcional (9.7) — sem essa liberação, o saldo ficaria preso a uma requisição morta para sempre. No livro, o motivo diz qual foi o gesto (por exemplo, *"Liberação por encerramento de requisição"*, *"Liberação por rejeição de valor da requisição"*).

**A reserva da compra para uma OS** (9.3e) é solta automaticamente quando a OS é cancelada ou concluída, e o que ela soltou **é** distribuído para quem esperava o material — ao contrário da liberação à mão, abaixo.

**Liberar à mão atualiza o status da requisição.** Logo depois de liberar pela tela **Reservas** a reserva de uma requisição, o sistema recalcula o status dela pela mesma régua de quando o material chega (9.3b):

| A requisição estava | Liberou | Fica |
|---|---|---|
| **Totalmente Reservada** | a reserva inteira (ou a única reserva que ela tinha) | **Aprovado** — aprovada, com o material no disponível, sem nada seguro para ela |
| **Totalmente Reservada** | só uma parte, ou a reserva de um dos itens | **Parcialmente Reservada** |
| **Parcialmente Reservada** | a parte que restava reservada | **Aprovado** |
| **Em Separação** ou **Parcialmente Atendida** | qualquer quantidade | não muda — ela já está sendo separada ou entregue |

Como decide: o sistema olha, item a item, quanto ainda falta entregar e quanto continua reservado para aquele item. Se todos os itens pendentes continuam cobertos, **Totalmente Reservada**; se só alguns, **Parcialmente Reservada**; se nenhum, a requisição volta ao status de quem foi aprovado — **Aprovado** quando há saldo disponível do material (o caso normal, porque o que acabou de ser liberado está no disponível), ou **Aguardando estoque/compra** se o saldo já tiver sido levado por outra requisição no mesmo instante. O recálculo espera uma nota, inspeção ou não conformidade do mesmo material que esteja reservando naquele momento, para não gravar um status velho.

**Liberar para destravar a entrega.** Quando a entrega é recusada porque o disponível do material está negativo (7.5), a saída é liberar reserva do mesmo material (ou desbloquear). Liberar da reserva da **própria** requisição só adianta quando essa reserva é maior que o que falta: liberar soma ao disponível o que tira da reserva, e o que a requisição pode entregar só cresce quando sobra reserva depois de zerar o que falta. Quando ela não cobre, o que destrava é liberar **outra** reserva do material — de outra requisição ou manual. A recusa da entrega já diz qual das duas (7.5).

**O liberado não vai sozinho para quem esperava.** O saldo liberado volta ao disponível **solto**: uma outra requisição que esperava o mesmo material continua **Aguardando**, e uma requisição aprovada depois pode levá-lo. Se a liberação foi feita para atender outra requisição, separe-a logo — a **Fila de separação** mostra **Separar** para quem pode separar.

Liberar uma reserva **manual** (criada na própria tela **Reservas**, sem requisição) não muda nenhuma requisição. Se o recálculo do status falhar, a liberação vale assim mesmo (o saldo já voltou ao disponível) e o aviso fica no log do servidor; o status se corrige no próximo evento do material.

### 9.7 Expiração

A expiração é **opcional** e roda por acionamento — o botão **Processar expiração**, restrito ao administrador.

- Uma reserva só expira se tiver **data de validade**. Ela vem de um valor informado na criação da reserva ou é calculada a partir da configuração de dias de validade de reserva. **Sem nenhum dos dois, a reserva nunca expira.**
- O vencimento é **no dia seguinte** à data: a data gravada é o último dia válido do hold. O "hoje" é o do **horário de Brasília**: a
  reserva que vence hoje continua ativa até a meia-noite, mesmo que a expiração seja processada às 23h.
- A validade calculada pela configuração conta os dias **a partir de hoje** (Brasília): com 10 dias, a reserva criada em 19/10 — de
  manhã ou às 23h — vale até 29/10.
- **O liberado não vai sozinho para quem esperava** (como na liberação à mão, 9.6): o saldo volta ao disponível solto.
- Ao expirar, o saldo volta ao disponível e a reserva fica **EXPIRADA** — e não *Liberada*. "Venceu sozinha" e "alguém soltou" são fatos diferentes no relatório.
- O processamento é seguro para repetir: rodar duas vezes não devolve saldo em dobro, e uma reserva problemática não interrompe o processamento das demais.
- Como na liberação à mão (9.6), a expiração **atualiza o status** da requisição dona da reserva, com a mesma tabela: a requisição **Totalmente Reservada** cuja reserva venceu volta a **Aprovado**; se só uma de duas reservas venceu, fica **Parcialmente Reservada**. O recálculo é feito **uma vez por requisição**, depois de todo o processamento, só para as reservas que de fato venceram — a que falhou ao vencer continua ativa e a requisição dela não muda.
- A reserva nascida de requisição também tem validade quando a configuração de dias de validade está ligada — não só as reservas manuais.
- O vencimento não avisa o solicitante por e-mail; o status novo aparece na lista de requisições e no painel.

---

## 10. Separação e entrega

Separação é a etapa em que o almoxarifado **junta fisicamente** o material da requisição. Ela é executada por quem tem a permissão **separar e emitir** (Administrador e Almoxarife).

### 10.1 O que a tela mostra

A separação acontece **dentro da requisição**; para saber o que separar, conferir e entregar agora, e em que ordem, o almoxarife usa a **Fila de separação** (10.6). Ao abrir uma requisição aprovada, o almoxarifado vê um **passo a passo** no topo (Criar → Aprovar → Separar → Retirada → Entregar → Encerrar), um aviso do que fazer agora, e os botões da etapa.

Os avisos por situação são estes:

| Situação | Aviso na tela |
|---|---|
| Aprovado | *"Próximo passo: separe os materiais (máximo disponível em estoque) e confirme a entrega."* |
| Totalmente Reservada | *"Todo o saldo desta requisição está reservado — inicie a separação."* |
| Parcialmente Reservada | *"Parte dos itens não tinha saldo e ficou sem reserva — separe o que está reservado e acompanhe a reposição do restante."* |
| Aguard. Estoque | *"Sem saldo disponível no momento — inicie a separação assim que o estoque for reposto."* |
| Aguard. Compra | *"Sem saldo disponível — há uma solicitação de compra em andamento para os materiais desta requisição."* |
| Aguard. Estoque ou Aguard. Compra, **com saldo** para algum item ainda não separado | *"Chegou material para esta requisição — já dá para separar. O material ainda não está reservado para ela."*, seguido de *"Dá para separar agora: ⟨quantidade⟩ ⟨unidade⟩ de ⟨material⟩"* (um por material) e de *"O saldo é compartilhado: enquanto não for separado, outra requisição pode separá-lo antes."* |

O aviso de "chegou" aparece no lugar do de "sem saldo" e não muda o status. Quando o material chega pela **nota de compra**, ele em geral já foi reservado para quem esperava (9.3b) e a requisição já está *Parcialmente/Totalmente Reservada* — o aviso de "chegou" é o caso do material que chegou por outra porta (ajuste, devolução, inspeção liberada) ou cuja reserva não aconteceu. A quantidade é o menor entre o que falta separar e o **separável** do item (10.2); itens do mesmo material dividem esse número entre si (4 que chegaram não aparecem como 4 para cada item). Material que chegou e já foi separado para outra requisição não aparece aqui.

Os botões, na ordem do fluxo: **Iniciar Separação** (que vira **Ajustar Separação** quando a separação já começou), **Conferir separação**, **Liberar para Retirada** — que só aparece se algum item tem material na caixa (separado e ainda não entregue) — e **Confirmar Entrega e Baixar Estoque**, que entrega em um clique; ao lado dele, **Entregar escolhendo de onde sai…** abre a janela de entrega com o campo **Sai de** por item (7.5). Sem nada separado, no lugar do botão de entrega a tela informa: *"Nenhuma quantidade separada disponível para entrega no momento."* Na linha de cada item com material na caixa, o botão **Devolver à prateleira** tira da caixa o que não vai sair (10.2b). Em *Parcialmente Atendida* com material crítico na caixa sem a segunda conferência, aparece **Separar de novo para conferir** (10.3).

Abaixo dos itens, o bloco **Separação (N)** lista cada rodada de separação com **quem separou, quando e quantos itens tocou**; embaixo da rodada, cada item separado **abaixo do possível** aparece como *"Chapa 3mm: separou 6 de 10 — 4 avariadas na prateleira"* (ou *"— sem motivo informado"*) — ver **Divergência** em 10.2; e, quando a caixa já foi conferida, a linha **Conferida por … em …**.

No modal de separação, cada item mostra **Solicitado · Já separado · Saldo**, com o campo de quantidade preenchido com o **separável** do item (10.2) — que pode ser menor que o *Saldo* mostrado —, e o campo **Sai de** (10.2); digitar mais que o separável é recusado ao confirmar. Item com separável zero não aparece no modal; sem nenhum item separável, o modal diz *"Nenhum item com estoque disponível para separação."* e o **📦 Confirmar Separação** fica desabilitado (fora o caso de **Reabrir separação**, 10.2). Itens do mesmo material já abrem com as quantidades **divididas**, na ordem do pedido: com 4 separáveis e dois itens de 4, o primeiro abre com 4 e o segundo com 0. No detalhe da requisição, o item separado dizendo de onde mostra *"separado de A-01"* (e *"— lote L-7"* quando houver) enquanto houver separado a entregar, com quanto saiu dali: *"separado de A-01 (3 PC)"* (sem a quantidade quando a origem não tem quantidade registrada — nesse caso a caixa inteira conta como de A-01). Quando alguma entrega saiu de outro lugar que não o separado, ou — em requisições mais antigas — uma rodada de separação registrou troca, o detalhe mostra o bloco **"Substituições (N)"**, uma linha por troca, e abaixo quem e quando. A troca feita **na entrega** diz *"⟨material⟩: ⟨quantidade⟩ — separado de A-01 · saiu de B-02 · ⟨motivo⟩"* (com os lotes quando houver, e *"saiu de automático"* quando a saída foi automática). A troca registrada **na separação** (só em requisições mais antigas: a separação não grava troca — 10.2) diz *"⟨material⟩: ⟨quantidade⟩ já separados de A-01 · nova separação de B-02 — a origem anterior deixou de valer · ⟨motivo⟩"*, onde a quantidade é o que já estava separado de A-01, e a rodada nova aparece como *"de B-02"* (com *" — lote L-8"* quando houver), *"do lote L-8"*, *"sem origem (automática)"* ou *"de mais de uma origem"*. No modal de entrega, cada item mostra **Solicitado · Separado · Entregue · Pendente · Saldo**, e a tela antecipa o resultado: *"Será entregue: 8 UN | Permanecerá pendente: 4 UN"*.

O "Saldo" mostrado é o **disponível do material somado ao que a própria requisição já reservou** — o que a aprovação reservou é dela e não pode barrá-la. Ele **não** desconta o material separado e ainda não entregue (a caixa — 10.2); o separável desconta.

Em material com controle por lote, quando há saldo em lote impedido (9.3), a linha do item ganha, depois do *Saldo*, *"· Em lote bloqueado/reprovado/vencido: ⟨quantidade⟩ ⟨unidade⟩"* — o *Saldo* continua contando esse lote; o separável (o número do campo), não. Quando o campo vem **maior** que *Saldo − impedido* — a reserva desta requisição foi feita antes do bloqueio e continua valendo (10.2) —, a linha termina com *"; a reserva desta requisição continua valendo"*. Exemplos: *"Saldo: 10 · Em lote bloqueado/reprovado/vencido: 6 un"* com o campo em 4; *"Saldo: 10 · Em lote bloqueado/reprovado/vencido: 10 un; a reserva desta requisição continua valendo"* com o campo em 6. Sem lote impedido, a linha não aparece.

### 10.2 Iniciar separação

Registra a quantidade separada por item e leva a requisição para **Em Separação**. Cada confirmação do formulário com pelo menos um item de quantidade maior que zero é uma **rodada de separação**, registrada com quem, quando e quais itens — a separação pode acontecer em várias rodadas, por pessoas diferentes, e cada rodada fica guardada; nenhuma apaga a anterior.

- Pode começar a partir de **Aprovado**, **Aguard. Estoque**, **Aguard. Compra**, **Totalmente Reservada**, **Parcialmente Reservada**, **Em Separação** (repetir) e **Parcialmente Atendida**. Fora disso: *"Requisição deve estar aprovada, aguardando estoque/compra, em separação ou parcialmente atendida para separar"*.
- **O máximo por item é `mínimo(pendente de separação, separável)`** — a separação para no que existe na prateleira (o **separável** está explicado logo abaixo desta lista). Acima disso a recusa mostra a conta inteira: *"Chapa 3mm: não é possível separar 20 KG. Máximo: 12 (pendente: 20, disponível: 12)"* — *pendente* é o que falta separar do item (solicitado menos o já separado), *disponível* é o separável do item e *Máximo* é o menor dos dois. Numa requisição de 6 Parafusos com 4 na prateleira, separados os 4, mais 2 são recusados com *"Parafuso: não é possível separar 2 PC. Máximo: 0 (pendente: 2, disponível: 0)"*.
- **A aprovação por valor é conferida aqui enquanto nada foi separado nem entregue** (8.3): acima do limite, a separação é recusada com *"Valor total (R$ 12.400,00) excede o limite de liberação automática (R$ 10.000,00). Aprovação de alto valor necessária."* e a requisição vai para *Aguard. Aprov. Valor*. Com material já separado ou entregue, a separação não confere mais o valor.
- **A janela de separação fecha sozinha quando o status mudou.** Numa recusa por conflito (outra pessoa mudou a requisição no meio, como o aviso de conflito abaixo ou *"A requisição mudou de status enquanto a alçada de valor era conferida (agora CANCELADO); recarregue e confira antes de separar."*) ou quando a separação cai na aprovação de valor (a mensagem acima), a janela fecha e a requisição e a lista recarregam, com a mensagem no aviso. Nas outras recusas (quantidade acima do máximo, endereço que não cobre, falta de permissão), a janela continua aberta, com o que foi digitado, para corrigir e tentar de novo.
- **Reabrir separação.** Uma requisição antiga pode estar num status anterior à separação (*Aprovado*, *Aguard. Estoque*, *Aguard. Compra*, *Parcialmente Reservada* ou *Totalmente Reservada*) com material já separado e ainda não entregue. Ao clicar **Iniciar Separação** numa dessas, com tudo já separado, a janela mostra *"Todo o material desta requisição já está separado. Confirme para reabrir a separação e seguir para a entrega."* e o botão **📦 Reabrir separação** (no lugar de **📦 Confirmar Separação**). Confirmar não separa nada de novo: leva a requisição para *Em Separação* (*"Separação registrada!"*), sem passar pela alçada, e daí ela se entrega normalmente (7.5).
- **O que a separação recusa em cada linha.** Depois de conferir o status (acima) e antes de qualquer outra conta, cada linha enviada é conferida, na ordem em que veio, e a primeira linha inválida recusa a confirmação inteira:
  - **item que não é da requisição** (inexistente, de outra requisição, sem identificação) — mesmo com quantidade 0 → *"Item ⟨id⟩ não pertence a esta requisição"*;
  - **quantidade negativa ou que não é número** (texto, infinito) → *"⟨material⟩: quantidade inválida para separar (⟨o que foi enviado⟩) — informe um número positivo, ou 0 para não separar este item"* — o que foi enviado aparece como veio, cortado em 40 caracteres;
  - **fração em material com número de série** → *"⟨material⟩: material com controle de série exige quantidade inteira na separação (informado: 1.5)"*. A conta é por linha, depois de arredondar a quantidade a seis casas (22.1b): 1,0000001 vira 1 e passa; 0,5 + 0,5 do mesmo item em duas linhas (por integração) é recusado (cada linha é o que foi digitado). O que já estava na caixa não é conferido: uma caixa antiga com 0,5 aceita uma rodada inteira — a fração sai por **Devolver à prateleira** (10.2b);
  - por integração, a lista de itens que não é uma lista → *"Informe os itens separados em lista (itens_separados)"*.

  Quantidade **0**, em branco ou ausente numa linha quer dizer **não separar este item** e é aceita; confirmar sem nenhuma linha também (abaixo). Um texto com número (*"2"*) vale o número. A tela de separação só envia linhas da própria requisição com quantidade maior que zero, então, na tela, a recusa que aparece é a da fração em material com série; as outras chegam por integração. Em qualquer dessas recusas **nada muda**: nem quantidade, nem rodada, nem status, nem a conferência já feita — a requisição continua no status em que estava (uma *Parcialmente Atendida* continua *Parcialmente Atendida*, com o **Encerrar**). A janela continua aberta com o que foi digitado.
- **A recusa de linha vem antes da aprovação por valor.** Um envio com linha inválida é recusado sem que a alçada de valor (8.3) seja conferida: a requisição não vai para *Aguard. Aprov. Valor* e os aprovadores não são avisados. Só um envio sem linha inválida passa à alçada.
- **Ou grava tudo, ou nada.** O sistema valida todos os itens do formulário antes de gravar o primeiro: se um item estiver acima do máximo — ou tiver qualquer das recusas acima —, a recusa aparece e **nenhum** item é gravado, nem os das linhas válidas do mesmo envio.
- Uma rodada nova **apaga a conferência** já feita (10.3): a caixa mudou e precisa ser conferida de novo. Confirmar o formulário **sem nenhuma quantidade** não é rodada — leva a requisição para *Em Separação*, mas não registra nada nem apaga a conferência.
- **Primeiro a requisição, depois a caixa.** Depois de validar todos os itens e **antes** de gravar qualquer quantidade, a separação passa a requisição para *Em Separação* — e só consegue se ela ainda está num dos status de onde se separa. Se a requisição foi cancelada nesse meio tempo (por quem pediu, em qualquer tela), a separação é recusada com a mesma mensagem *"Requisição deve estar aprovada, aguardando estoque/compra, em separação ou parcialmente atendida para separar"* e **nada** é gravado: nenhuma quantidade, nenhuma rodada. Depois que a requisição está *Em Separação*, ela não se cancela mais (7.6).
- **Se a gravação falhar no meio** (erro do banco de dados) antes de a rodada ser registrada, a requisição volta ao status em que estava — para quem pediu não perder o **Cancelar** (nem, vinda de *Parcialmente Atendida*, o **Encerrar**) por causa de uma falha. Ela só volta se ninguém registrou outra rodada da mesma requisição nesse meio tempo; se alguém registrou, fica *Em Separação*, que é o estado certo de uma requisição com rodada. A quantidade de um item já gravado antes da falha continua gravada — e, como ela está na caixa, o **Encerrar** da *Parcialmente Atendida* passa a ser recusado até esse material ser entregue ou devolvido à prateleira (7.6).
- **Separar entra numa fila por requisição** junto com liberar para retirada, entregar, devolver à prateleira, excluir, encerrar e cancelar (pelas duas telas) a **mesma** requisição: dois desses gestos clicados ao mesmo tempo (duas abas, dois almoxarifes) acontecem um depois do outro, e o segundo decide olhando o estado que o primeiro deixou. Uma rodada clicada no instante em que outra pessoa libera a requisição para retirada é recusada, se a liberação chegou primeiro, com *"Requisição deve estar aprovada, aguardando estoque/compra, em separação ou parcialmente atendida para separar"* — nada gravado; se a rodada chegou primeiro, ela apaga a conferência (acima) e quem é recusada é a liberação, quando há material crítico na caixa (10.4). Requisições diferentes só esperam umas pelas outras quando têm material em comum (abaixo, *Duas separações do mesmo material*).
- **Aviso raro de conflito.** Se a requisição sair de *Em Separação* por fora do sistema no instante exato em que a rodada termina de gravar, a separação responde *"A requisição mudou de status durante a separação (agora ⟨status⟩); a rodada ficou registrada — confira a caixa antes de separar de novo."*: a rodada e as quantidades ficam registradas, a conferência é apagada e o status novo não é sobrescrito. A janela de separação fecha e a requisição e a lista recarregam — confira a caixa antes de separar de novo.

**O separável — a separação para no que existe.** Separar não tira nada do estoque (10.5): o material separado e ainda não entregue continua na prateleira, contado no físico e no disponível, mas já está **na caixa** do pedido que o separou. Para não oferecer duas vezes o mesmo material, o sistema calcula, para cada item, o **separável** — o que existe na prateleira para ele agora:

```
separável = máximo(0, reserva − caixa)
          + máximo(0, livre − caixa sem reserva dos outros − máximo(0, caixa − reserva))
```

- **livre** é o disponível do material (6.1) — físico menos reservado, bloqueado, em inspeção e em poder de terceiros — e, em material com controle por lote, menos o saldo em lote impedido (9.3) —, que já não conta nenhuma reserva, nem a do próprio item;
- **reserva** é o que a reserva da própria requisição ainda segura para o item (9.3);
- **caixa** é o que o item tem separado e ainda não entregue;
- **caixa sem reserva dos outros** é a soma, pelos **outros** itens do mesmo material, do que cada um tem separado e não entregue além da sua própria reserva (`máximo(0, caixa − reserva)` de cada um) — de qualquer requisição em andamento, **inclusive outros itens da mesma requisição**. A parte da caixa que a reserva cobre não entra: ela já saiu do livre pela reserva e não é descontada duas vezes.

Em palavras: o separável é o livre do material, mais o que a reserva do item ainda segura, menos o que já está na caixa dele, menos o que está separado e não entregue, sem reserva, para os outros pedidos do mesmo material. A reserva do item cobre **primeiro** a caixa dele: o que sobra da reserva é do item; o que a caixa dele passa da reserva sai do livre. Quando a caixa do item já é maior ou igual à reserva, a conta fica `livre + reserva − caixa do item − caixa sem reserva dos outros`. O resultado nunca é negativo e é arredondado a 6 casas decimais (com 0,3 na prateleira e 0,1 na caixa sem reserva de outro pedido, o separável é 0,2). O máximo do item é o separável limitado ao que falta separar. A janela de separação, o detalhe da requisição e a Fila de separação (10.6) mostram esse mesmo número.

Exemplos, todos com material comum:

- Pedido de 6, 4 na prateleira, a aprovação reservou 4. Antes de separar: separável 4. Separados os 4: separável 0 — os 2 que faltam esperam material.
- Duas requisições sem reserva, de 4 cada, e 4 na prateleira. A primeira separa 4; a segunda fica com separável 0, e a tentativa de separar é recusada com *"Porca: não é possível separar 4 PC. Máximo: 0 (pendente: 4, disponível: 0)"*.
- Uma requisição com reserva de 4 e os 4 já na caixa, e 8 na prateleira: outra requisição separa 4 — a caixa coberta pela reserva não é descontada de novo.

**Lote que não pode sair não é separado.** Em material com controle por lote, o saldo em lote impedido (Bloqueado, Reprovado, ou vencido sem liberação — 9.3) sai do **livre**; a reserva do próprio item não (a parte `máximo(0, reserva − caixa)` continua do item, mesmo que a reserva tenha sido feita antes de o lote ser bloqueado). Quando é o lote impedido que corta o máximo, e o máximo fica abaixo do que falta separar, a recusa ganha uma segunda frase com o quanto o lote cortou: com L1 Ativo 4, L2 Bloqueado 6 e um pedido de 10 reservado em 4, separar 5 é recusado com *"Pino: não é possível separar 5 un. Máximo: 4 (pendente: 10, disponível: 4). Não entram 6 un em lote bloqueado, reprovado ou vencido."* — e separar 4 é aceito sem pedir motivo de divergência (o máximo é 4). Sem lote impedido, ou quando quem limita é o que falta separar, a recusa é só a primeira frase. A janela de separação, o detalhe e a Fila de separação mostram o mesmo número; com todo o saldo em lote impedido, o item não aparece na janela e a Fila mostra **Aguardando saldo** (10.6).

**Quem segura a caixa.** Só conta como caixa o separado e não entregue de requisição em andamento: *Aprovado*, *Aguard. Estoque*, *Aguard. Compra*, *Parcialmente Reservada*, *Totalmente Reservada*, *Em Separação*, *Pronta p/ Retirada*, *Parcialmente Atendida* e *Aguard. Aprov. Valor*. Quando a requisição é cancelada, rejeitada ou excluída, o que ela tinha separado e não entregou deixa de ser descontado e volta a contar como livre — sem nenhum movimento de estoque, porque nada tinha saído. Na prateleira, esse material precisa voltar ao lugar (10.5). Encerrar não entra nessa lista: com material na caixa o encerramento é recusado (7.6). Uma requisição *Entregue* ou *Encerrada* não segura caixa — se os números de uma delas mostrarem separado acima do entregue (registro antigo), esse excedente já conta como livre.

**Itens do mesmo material dividem.** Na mesma confirmação, o segundo item do mesmo material vê o que o primeiro acabou de separar: com 4 na prateleira e dois itens de 4 sem reserva, 4 + 4 é recusado no segundo (*"Rebite: não é possível separar 4 PC. Máximo: 0 (pendente: 4, disponível: 0)"*) e nada é gravado; 2 + 2 é aceito. O mesmo item informado duas vezes na confirmação (por integração) também soma. A janela de separação já abre com as quantidades divididas, na ordem do pedido (10.1), e a linha da Fila de separação mostra o mesmo número (10.6). **O que se divide é só o livre:** a reserva do próprio item, ainda fora da caixa, é dele e não entra na divisão. Para cada item, na ordem do pedido:

```
própria  = máximo(0, reserva do item − caixa do item)
livre    = separável do item − própria          (o mesmo para todos os itens do material)
divide   = mínimo(pendente, própria + máximo(0, livre − o que os itens anteriores tiraram do livre))
tira do livre = máximo(0, divide − própria)
```

Exemplos: dois itens de 4 sem reserva e 4 na prateleira → 4 e 0; dois itens de 4 reservados (8 na prateleira) → 4 e 4; 4 reservados no primeiro, o segundo sem reserva e 2 livres → 4 e 2 (e 4 + 3 é recusado: *"Rebite: não é possível separar 3 PC. Máximo: 2 (pendente: 4, disponível: 2)"*). A separação aceita qualquer divisão cuja soma caiba no livre; a janela e a fila mostram a da ordem do pedido. Na janela, o máximo de cada item — que decide quando pedir o motivo da divergência — acompanha o que se digita nos outros, pela mesma conta. O detalhe de cada item continua mostrando o separável dele sozinho.

**Duas separações do mesmo material ao mesmo tempo acontecem uma depois da outra**, mesmo de requisições diferentes: a segunda espera a primeira terminar e só então calcula o separável, já com a caixa que a primeira deixou. O mesmo vale entre a separação, a entrega e a aprovação de requisições que têm material em comum (9.3d). A espera é por material: requisições sem material em comum não esperam umas pelas outras.

**Quem desconta a caixa.** A separação, a aprovação (9.3) e a entrega sem nova separação depois de uma entrega parcial (7.5) descontam a caixa dos outros pedidos pelo separável.

**O material separado na caixa de uma requisição só sai pela entrega.** Toda outra porta que tira material do disponível — as **portas avulsas** — compara o pedido com o **livre fora da caixa**:

```
livre fora da caixa = disponível − caixa sem reserva das requisições em andamento
caixa sem reserva   = soma, pelos itens de requisição em andamento daquele material,
                      de máximo(0, separado − entregue − reserva ativa da requisição para o item)
```

"Em andamento" são os status de **Quem segura a caixa** (acima). A parte da caixa que a reserva da requisição cobre não entra: ela já saiu do disponível pela reserva e não é descontada duas vezes. O resultado é arredondado a seis casas (22.1b). **Os números das telas não mudam:** o *Disponível* do material, o do extrato e o da Fila de separação continuam sendo o disponível de sempre (6.1); só a recusa explica a caixa.

As portas avulsas que respeitam a caixa:

- **toda saída comum** — Saída (inclusive a emergencial), Perda, Ajuste negativo, devolução ao cliente (16.7) e as saídas para produção, montagem e assistência lançadas por integração (6.7, item 9);
- **o Ajuste sem localização e a conclusão da conferência de inventário**, quando reduzem o total do material (6.2, 13.5);
- **o envio de remessa a terceiro** (17.4);
- **o bloqueio avulso** (15.3);
- **a reserva manual**, feita na tela **Reservas** (9.1);
- **a solicitação de sucateamento** — e a baixa final, depois das duas assinaturas (20.1);
- **os estornos** de entrada, de ajuste (quando o estorno reduz o total) e de desbloqueio (6.10).

Quando a recusa acontece e o material tem caixa sem reserva, a mensagem de sempre ganha, no fim, quanto está separado, para quem, e o caminho:

> *" — ⟨quantidade⟩ ⟨unidade⟩ estão separados para a requisição ⟨número da requisição⟩ e só saem pela entrega (material perdido da caixa: devolva-o à prateleira na requisição e dê a baixa, ou peça ao administrador do almoxarifado para excluí-la)"*

Com duas ou três requisições, o trecho diz *"as requisições ⟨número⟩, ⟨número⟩ e ⟨número⟩"*; com quatro ou mais, nomeia as três primeiras e acrescenta *"e mais ⟨n⟩"*. O número que a mensagem mostra como disponível é o livre fora da caixa, e nunca aparece negativo (é mostrado como 0). Exemplo completo, numa saída com os 4 da prateleira separados para uma requisição:

> *"Saldo insuficiente. Disponível: 0 PC — 4 PC estão separados para a requisição ⟨número da requisição⟩ e só saem pela entrega (material perdido da caixa: devolva-o à prateleira na requisição e dê a baixa, ou peça ao administrador do almoxarifado para excluí-la)"*

Material **sem** caixa sem reserva recebe a recusa de sempre, sem esse trecho.

**Ficam fora dessa régua** — comparam com o disponível de sempre: a **entrega** da requisição (é por ela que a caixa sai); as reservas que o sistema cria para requisições (na aprovação, na chegada da nota, na liberação da inspeção e da não conformidade); a saída que **consome uma reserva** (9.4); as baixas do que está **em terceiros** e do **bloqueado** (17.6, 15b.4-ter); a **transferência**, que não muda o físico; o **Ajuste com localização** (6.2); e a devolução ao estoque com destino **Quarentena** ou **Sucata** (12.6).

**O Ajuste com localização grava e avisa.** Quem conta uma prateleira diz o que existe ali, e o sistema grava — mesmo que o total do material fique abaixo do que está separado na caixa. Separar não tira o material do endereço no sistema: as peças que foram para a caixa continuam contadas na prateleira de onde saíram. Por isso, depois do ajuste com localização, o sistema compara o **disponível** do material (6.1 — o mesmo que limita a entrega) com o material separado **sem reserva** das requisições em andamento; se o disponível ficou abaixo, a gravação vale e aparece o aviso:

> *"Ajuste gravado, mas o disponível de ⟨código⟩ ficou em ⟨n⟩ ⟨un⟩, abaixo dos ⟨caixa⟩ ⟨un⟩ separados para a requisição ⟨número⟩: a entrega fica limitada ao disponível. Se o material está na caixa, a contagem não o incluiu — estorne o ajuste que baixou o estoque (perfil Administrador ou Gestor do almoxarifado); se ele se perdeu, devolva-o à prateleira na requisição."*

Quando o material é **de cliente**, o parêntese diz *"(perfil Administrador do almoxarifado)"* — só o Administrador estorna ajuste de material de cliente (16.8).

Com duas ou mais requisições, a lista segue a regra da recusa acima (*"as requisições ⟨número⟩ e ⟨número⟩"*, *"e mais ⟨n⟩"*); o disponível mostrado nunca é negativo (aparece 0). O aviso também aparece quando o ajuste **sobe** o total mas ele continua abaixo da caixa. Os dois caminhos:

- **O material está na caixa** (a contagem não olhou a caixa): estorne o ajuste que **baixou** o estoque (6.10). O estorno devolve a quantidade àquela prateleira, o total volta, e a entrega passa. O estorno de um ajuste que **subiu** o total é recusado enquanto o total ficar abaixo da caixa — é o do ajuste que baixou que destrava. Se mais de um ajuste baixou, estorne cada um: o estorno não traz aviso, e a entrega mostra o que ainda falta. O almoxarife não estorna (*"Sem permissão para esta operação"*): pede ao Administrador ou ao Gestor — no material de cliente, só ao Administrador.
- **O material se perdeu da caixa:** **Devolver à prateleira** (10.2b) a quantidade perdida. A caixa diminui e a contagem já deu a baixa; a requisição continua viva — separe de novo quando houver material, ou, se nada foi entregue e ela não vai mais sair, quem pediu a cancela (7.6).

O material separado **coberto por reserva** da própria requisição não entra nesse aviso — entra no seguinte.

**O Ajuste com localização que deixa o disponível negativo também avisa.** Se, depois da contagem, o físico ficou **abaixo do que está retido** — reservado, bloqueado, em inspeção ou em terceiros (6.1) —, o disponível fica negativo e, enquanto for assim, nada desse material sai pela entrega de requisição (a entrega diz *"Máximo: 0"*). A contagem grava, e aparece o aviso:

> *"Ajuste gravado, mas o disponível de ⟨código⟩ ficou negativo: o estoque (⟨físico⟩ ⟨un⟩) é menor que o retido (⟨retenções⟩, total retido: ⟨soma⟩ ⟨un⟩), e nada dele sai pela entrega de requisição enquanto for assim. Se o material existe e a contagem não o incluiu, estorne o ajuste que baixou o estoque (perfil Administrador ou Gestor do almoxarifado); se ele se perdeu, ⟨o que fazer⟩."*

As retenções aparecem na ordem *reservada*, *bloqueada*, *em inspeção*, *em terceiros*, só as que existem (ex.: *"reservada: 2, bloqueada: 2, total retido: 4 PC"*). O *⟨o que fazer⟩* é uma ação por retenção, juntas por vírgula e *"e"*:

- **reservada:** *"libere a reserva (perfil Administrador ou Almoxarife)"* — ou, se há material separado e ainda não entregue desse material numa requisição com reserva, *"devolva-o à prateleira na requisição e libere a reserva (perfil Administrador ou Almoxarife)"*: liberar a reserva sem devolver deixa o material na caixa (a entrega continua em *"Máximo: 0"* e o encerramento é recusado), e devolver sem liberar deixa a reserva — só os dois juntos tiram o disponível do negativo;
- **bloqueada:** *"desbloqueie o que se perdeu (perfil Administrador ou Gestor)"*;
- **em inspeção:** *"decida a inspeção (o reprovado fica bloqueado: desbloqueie depois, perfil Administrador ou Gestor)"*.

O que está **em terceiros** não é "o que se perdeu": a remessa não tira o material do endereço no sistema. Com algo em terceiros, o aviso acrescenta, logo depois da primeira frase, *"O que está em terceiros (⟨quantidade⟩ ⟨un⟩) continua no saldo do endereço: refaça a contagem somando-o."* — e, se só há terceiros retidos, o aviso termina no estorno, sem *"se ele se perdeu"*.

Quando o material é **de cliente**, o parêntese do estorno diz *"(perfil Administrador do almoxarifado)"*. Quando o material **permite saldo negativo** (no cadastro ou pela configuração geral), a entrega ainda tira pelo físico, e o trecho *"e nada dele sai pela entrega de requisição enquanto for assim"* não aparece. Disponível exatamente 0 (material todo reservado) não avisa. Os dois avisos podem aparecer juntos — o da caixa sem reserva primeiro, o da retenção depois. O aviso aparece só na tela de Movimentações, no momento da contagem; o **Ajuste sem localização** no mesmo estado continua recusado (*"Ajuste para ⟨n⟩ ⟨un⟩ deixaria o disponível negativo (…, mínimo aceitável: ⟨soma⟩ ⟨un⟩). Resolva a retenção antes de ajustar para menos, ou ajuste para um valor maior ou igual ao mínimo."*).

**A porta avulsa espera a separação.** A saída, o ajuste, o bloqueio, a reserva manual e as demais portas avulsas entram na mesma fila por material da separação, da entrega e da aprovação (9.3d): uma saída clicada no instante em que outra pessoa separa o mesmo material espera a separação terminar e só então confere o livre fora da caixa — ou a separação espera a saída e calcula o separável com o que sobrou.

**Material quebrado ou perdido na caixa.** Se parte do separado se perdeu (caiu, quebrou, sumiu), a Perda desse material é recusada enquanto a caixa o segura — a recusa ensina o caminho. O caminho do almoxarife é **Devolver à prateleira** (10.2b) a quantidade perdida, com o motivo, e então lançar a **Perda**: a devolução tira o material da caixa, a Perda passa, e a requisição continua viva para o resto — separe de novo quando houver material. Se o item tem **reserva** da requisição, a Perda continua recusada depois da devolução (*"Saldo insuficiente. Disponível: 0 PC"*, sem o trecho da caixa), porque o material segue reservado para ela: libere da reserva a quantidade perdida (9.6) e lance a Perda. Encerrar a requisição com o material perdido ainda na caixa não é caminho: o encerramento recusa enquanto houver material separado e não entregue (7.6) — devolva-o à prateleira primeiro. O outro caminho é o administrador do almoxarifado (ou o super administrador) **excluir** a requisição (7.6). O almoxarife não exclui — recebe *"Apenas administradores do Almoxarifado ou Super Administrador podem excluir requisições"*.

**De onde sai — "Sai de" na separação.** Cada item do modal de separação tem o campo **Sai de**, com as mesmas opções da entrega (7.5): **"Qualquer endereço (automático)"** e os endereços onde o material está, como *"A-01 (10)"* ou *"B-02 — lote L-7 (4)"*. Quem separa escolhe o endereço (e o lote) de onde tirou. Quando há material separado e ainda não entregue naquele endereço e lote, a opção diz quanto sobra, a sobra primeiro: o que **outras requisições em andamento** separaram de lá (a mesma conta da entrega, 7.5) e o que **esta** requisição já separou de lá (a parte de todos os itens do mesmo material com essa origem) saem do saldo. Com os dois: *"B-02 — lote L-7 (sobra 1 de 6; 4 para outras, 1 desta)"*; só de outras: *"B-02 — lote L-7 (sobra 2 de 6; 4 para outras)"*; só desta: *"B-02 — lote L-7 (sobra 5 de 6; 1 desta)"*; sem nada separado, o formato simples. A sobra nunca aparece negativa, e é o mesmo número das recusas abaixo. O lote **bloqueado**, **reprovado** ou **vencido** sem liberação aparece com a situação, como na entrega (7.5): *"Z-02 — lote L2 (6) — Bloqueado: não sai"* — e na separação vem **sempre desabilitado**, inclusive quando é a origem da separação do próprio item (a rodada que o escolhesse seria recusada inteira). O número é o de quando a janela abriu: uma separação de outra requisição feita com a janela aberta só aparece ao reabrir — quem decide é a conferência ao confirmar. Regras:

- **O endereço escolhido precisa cobrir** a quantidade desta rodada **somada** ao que já foi separado dali (no mesmo lote) e ainda não foi entregue — por este item ou por outro item do mesmo material na requisição. Senão: *"Chapa 3mm: O saldo em A-01 (3) não cobre a quantidade (5) — a saída tiraria de outros endereços"*, com o saldo já descontado do que está separado. As outras recusas são as da entrega, com o nome do material na frente (endereço bloqueado, lote de outro material, lote bloqueado ou vencido).
- **O que outra requisição já separou dali não conta como livre.** Do saldo do endereço (no lote) escolhido, o sistema desconta também o que **outras requisições em andamento** já separaram de lá e ainda não entregaram — a parte que foi separada daquele endereço, tanto a da primeira prateleira de onde a outra requisição separou o item quanto a das outras prateleiras de onde ela separou o resto da caixa (abaixo); requisição entregue, cancelada ou excluída não conta. Se o que sobra não cobre a quantidade, a rodada é recusada e nada é gravado: *"Chapa 3mm: em A-01, lote L1 há 6 para esta separação, mas 4 já está separado dali para outra requisição (⟨número da requisição⟩); sobra 2, que não cobre a quantidade (4). Escolha outro endereço ou reabra a janela para ver a sugestão atual"*. Com mais de uma requisição: *"… mas 4 já estão separados dali para outras requisições (⟨número⟩, ⟨número⟩); …"*, na ordem em que as requisições foram criadas. Sem lote, a frase não tem o trecho *", lote …"* (*"em A-01 há 6 …"*). Quando outros itens do mesmo material nesta mesma requisição já saem do mesmo endereço, o saldo vem seguido de *" (já contando ⟨n⟩ desta requisição)"*. A sobra mostrada nunca é negativa. Se o saldo do endereço sozinho já não cobre, vale a recusa do item anterior (*"O saldo em A-01 …"*). A separação **automática** e a que escolhe **só o lote** não fazem esta conta (a entrega delas, no automático, já desconta o separado das outras — 7.5). A recusa aparece com a janela aberta, sem perder o digitado; o *"sobra"* da opção do **Sai de** é o mesmo número da recusa, contado quando a janela abriu. Quando a confirmação é recusada por saldo — toda recusa que termina em *"não cobre a quantidade"*: a do separado de outras, a do lote, a de *"O saldo em A-01 (3) não cobre a quantidade (5)"* —, a janela relê sozinha a lista do **Sai de** e a sugestão da fila: as opções passam a mostrar a sobra de agora, e o item cujo **Sai de** ainda é o que a sugestão escolheu (ou ficou no automático sem ninguém mexer) recebe a sugestão nova, com a frase de sempre; o que o almoxarife trocou à mão, o item com origem da separação e as quantidades ficam como estavam (se a prateleira escolhida ficou vazia, ela some da lista e o item passa a **"Qualquer endereço (automático)"**). Recusa por outro motivo (motivo da divergência, permissão) não relê nada.
- **O lote escolhido não leva a peça presa.** Quando o **Sai de** tem lote (com endereço ou só o lote) e esse lote tem peça bloqueada nele ou em inspeção, a quantidade também tem de caber no que pode sair do lote inteiro: **pode sair do lote** = saldo do lote (em todos os endereços) − o que está **em inspeção** nele − o que está **bloqueado** nele (peça devolvida para Quarentena com o lote, peça reprovada na inspeção ainda sem destino, peça enviada a terceiro e não devolvida — a mesma conta da entrega automática) − o que **outras requisições em andamento** separaram desse lote, em qualquer endereço − o que **esta** requisição já separou dele em rodadas anteriores − o que os itens anteriores desta rodada já pedem do mesmo lote. Senão: *"Chapa 3mm: no lote L1 há 4 PC, mas só 3 podem sair nesta separação: 1 PC está bloqueada nele (quarentena, reprovação na inspeção ou com terceiro); não cobre a quantidade (4). Escolha outro lote ou separe menos"*, com as partes *"⟨n⟩ PC em inspeção"*, *"⟨n⟩ PC já separadas dele para outras requisições"*, *"⟨n⟩ PC já separadas dele por esta requisição"* e *"⟨n⟩ PC já pedidas nesta separação"* quando houver. Vem depois das recusas acima; separar exatamente o que pode sair do lote não pede motivo de divergência, e a janela já limita o máximo do item a esse número (menos o que esta requisição já separou do lote). Material com número de série e lote sem peça presa: como sempre.
- **Ou grava tudo, ou nada** — como a quantidade: um item recusado recusa a rodada inteira.
- O endereço escolhido vira a **origem da separação** do item, **com a quantidade** desta rodada, e a entrega sai dali (7.5). O item guarda a origem (o primeiro lugar com endereço) e, à parte, **as outras prateleiras** de onde a caixa foi separada, cada uma com quanto saiu dela. Regras de quem separa em mais de uma vez:
  - a 1ª rodada que diz o endereço, sobre item sem origem, vira a origem com a quantidade dela — mesmo que já houvesse material na caixa separado no automático (esse continua saindo no automático);
  - rodada do **mesmo lugar** soma à quantidade da origem (3 de A-01, depois 2 de A-01 → *"separado de A-01 (5 PC)"*). Na separação, "o mesmo lugar" é o mesmo endereço **e** o mesmo lote;
  - rodada de **outro** lugar — outro endereço, o mesmo endereço com outro lote (ou com lote, quando a origem não tem lote), só o lote, ou o **Sai de** em automático — **não** muda a origem nem a quantidade dela: a parte já separada de A-01 continua saindo de A-01. Quando o outro lugar é um **endereço** escolhido no **Sai de** (com ou sem lote), a parte nova fica anotada como separada dele (3 de A-01, depois 2 de B-02 → o detalhe mostra *"separado de A-01 (3 PC) · B-02 (2 PC)"*; o mesmo endereço e lote de novo soma) e, na entrega, sai de lá (7.5). Só o lote e o automático não anotam nada: essa parte sai pela regra automática. As peças anotadas na outra prateleira ficam **guardadas** para esta requisição como as da origem: para **outras** requisições, o **Sai de** de B-02 mostra a sobra sem elas, separar ou entregar escolhendo B-02 desconta essas peças (a recusa *"… mas 2 já está separado dali para outra requisição (⟨número⟩); sobra 1, …"*, acima e em 7.5), a entrega automática delas não as leva quando outras prateleiras cobrem, e a dica **Pegar em** da Fila (10.6) não manda buscá-las. Vale só o que ainda está na caixa (o que já foi entregue ou devolvido à prateleira deixa de contar) e só contra outras requisições. Dentro desta mesma requisição, a separação conta no saldo de B-02 as peças que ela já tem na caixa dali (pela primeira prateleira de um item ou pelas outras): outro item pode separar de B-02 o que ainda sobra lá, e separar de novo as mesmas peças é recusado (*"Chapa 3mm: O saldo em B-02 (0) não cobre a quantidade (1) — a saída tiraria de outros endereços"*);
  - várias linhas do mesmo item na mesma rodada: a primeira com endereço vira a origem, e as outras seguem as duas regras acima.
  - Origem sem quantidade registrada vale a caixa inteira como da origem; a primeira rodada sobre ela passa a guardar a quantidade (a caixa de então, mais a rodada se for do mesmo lugar).
- **Ao ajustar a separação, o Sai de parte do lugar anterior.** Em **Ajustar Separação**, o item que tem separado de A-01 ainda não entregue abre com **A-01** (e o lote, se houver) já escolhido no **Sai de** — desde que A-01 apareça nas opções **e** tenha saldo livre para a quantidade sugerida, descontado o que já está separado dali, por esta e por outras requisições em andamento (a sobra que a opção mostra). Se não tiver (por exemplo, A-01 só tem o que já está na caixa), o campo abre em automático. Se o lote de lá ficou **bloqueado**, **reprovado** ou **vencido** depois da separação, o campo também abre em automático e embaixo aparece, em amarelo: *"Já separado de A-01 — lote L2: Bloqueado. Essa parte não sai até o lote ser liberado na tela Lotes e Séries — na entrega, escolha outro endereço."* — a rodada nova separa no automático; a parte já separada de lá continua com a origem, e a entrega dela é recusada até o lote ser liberado ou outro endereço ser escolhido (7.5). Se a lista de endereços não carregar, ou se a separação for confirmada antes de ela chegar, o campo fica em automático.
- **Ao abrir a separação, o Sai de já vem no endereço que a Fila de separação sugere (10.6).** Ao clicar **Iniciar Separação**, o sistema
  busca a dica da fila para a requisição — a mesma que a Fila mostra, já descontado o que foi sugerido às requisições à frente (10.6) — e, em cada item **sem nada separado e não entregue**, escolhe no **Sai de** o endereço e o lote da
  dica — desde que, ao mesmo tempo: a dica tenha tudo o que falta separar (sem o aviso *"Nenhum endereço tem tudo"* nem outro aviso); o
  endereço e o lote apareçam nas opções do **Sai de**; e a sobra dali (o saldo menos o que outras requisições separaram de lá — a que a opção mostra) cubra a quantidade preenchida **somada** à dos outros itens do mesmo
  material que estão com o mesmo endereço no **Sai de** e ao que já foi separado dali para eles e não entregue. Embaixo do campo aparece
  *"Sugerido pela fila de separação. Se pegou de outro endereço, troque aqui."* Quando a quantidade preenchida é **menor** que o que falta
  separar do item, a frase continua: *" Se o resto vier de outro endereço, esta parte continua saindo daqui e o resto sai de lá na entrega (se ainda estiver lá; senão, no automático)."*
  (a regra acima). Com parte do material retida (10.6),
  a dica é escolhida do mesmo jeito e a frase ganha o alerta *"Parte do saldo deste material está retida (em inspeção, bloqueada ou em
  terceiros) e o sistema não sabe em qual endereço — confira antes de pegar."*
  - **Quando não escolhe.** Item com a dica, mas sem as condições acima (o endereço não tem tudo, perdeu saldo desde que a fila foi aberta,
    não está nas opções, está num lote bloqueado, reprovado ou vencido, ou o item já tem parte separada no automático): o **Sai de** fica em *"Qualquer endereço (automático)"* e embaixo
    aparece *"Sugestão da fila: B-02 — lote L1 · 5 UN — não veio escolhida; confira o saldo no 'Sai de' antes de escolher."* (o lote só
    quando há; a quantidade e a unidade são as da dica). Item com parte separada de um endereço escolhido segue a regra do item seguinte
    (*Ao ajustar a separação…*) e nunca recebe outro endereço. Se a dica não carregar (sem rede, sem permissão, erro do servidor), nada é
    escolhido e nada é mostrado — a separação funciona como sempre.
  - **A escolha de quem separa vale.** Trocar o **Sai de** tira a frase *"Sugerido…"*, e a troca não é desfeita enquanto a janela estiver
    aberta — nem quando a dica chega depois, nem quando a janela recarrega a requisição (ao voltar para a aba do navegador). Fechar e abrir
    a janela de novo busca a dica de novo e escolhe de novo.
  - **A dica não reserva nada.** Se o endereço perdeu saldo entre abrir a janela e confirmar, a confirmação é recusada com a frase de
    sempre (*"Chapa 3mm: O saldo em A-01 (3) não cobre a quantidade (5) — a saída tiraria de outros endereços"*) — ou, se outra requisição separou dali nesse meio-tempo, com a conta do separado dela (*"… mas 4 já está separado dali para outra requisição …"*, acima); a janela continua aberta e
    nada é gravado — troque o **Sai de** e confirme de novo.
  - **As quantidades digitadas ficam.** Ao voltar para a aba do navegador (ou para o navegador, vindo de outro programa) com a janela
    aberta, o sistema recarrega a requisição — o *Já separado* e o *Saldo* passam a mostrar o que outra pessoa mudou —, mas a quantidade
    digitada em cada item **fica como estava**, e a escolha do **Sai de** também. As regras do recarregamento com a janela aberta:
    - o item que **continua** na janela mantém o digitado, **mesmo acima do novo máximo** (por exemplo, digitado 4 e outra pessoa separou 3
      de 5): o sistema não muda o número sozinho; ao confirmar, a separação é recusada com a conta (*"Parafuso: não é possível separar 4
      PC. Máximo: 2 (pendente: 2, disponível: …)"*) e a janela continua aberta com o 4, para corrigir;
    - o item que **saiu** da janela (outra pessoa separou tudo dele, ou o separável caiu a zero) não vai na confirmação; se ele **voltar** à
      janela num recarregamento seguinte, volta com a quantidade inicial, como um item novo;
    - com a janela **fechada**, abri-la de novo traz as quantidades iniciais do detalhe recarregado.
- **Separar de outro lugar avisa.** Com quantidade maior que zero e um **Sai de** diferente da origem da separação (inclusive automático), num item com separado ainda não entregue, o item mostra *"Já separado de A-01: 3 PC, que continuam saindo de lá. Esta parte fica anotada como separada de B-02 e sai de lá na entrega, se ainda estiver lá (senão, no automático)."* quando o escolhido é outro endereço (B-02, com *" — lote ⟨L⟩"* quando houver), e *"… Esta parte sai no automático na entrega."* quando é o automático (com *" — lote L-7"* depois do endereço da origem quando houver; a quantidade é a parte da origem). Não há campo de motivo: separar de outro lugar não é troca. Voltar ao mesmo lugar esconde o aviso.
- **Separar não grava troca.** Separar não tira nada da prateleira, e a parte já separada continua saindo da origem — por isso nenhuma rodada de separação registra linha no bloco **"Substituições (N)"**. Trocas só são registradas na entrega (7.5). Requisições mais antigas podem trazer linhas de troca da separação (10.1); elas continuam lá, sem edição.

- Escolher só o lote, sem endereço, não vira origem da separação.
- A separação continua **não mexendo em saldo** (10.5): o material separado de A-01 continua contado em A-01 até a entrega. Outras requisições não contam com ele (é caixa — acima), e uma saída avulsa não o leva: ele só sai pela entrega.

**Divergência — separar menos do que dava.** Cada rodada guarda, por item, **quanto dava para separar** naquele momento e se o separador ficou **abaixo** disso — e o porquê, se ele escrever. No modal de separação, quando a quantidade de um item fica abaixo do possível, aparece o campo **"Motivo da divergência (opcional)"**, com a dica *"Separando menos que o possível — conte o porquê para quem confere."*. Regras:

- **O motivo não é obrigatório.** A rodada é aceita com ou sem ele — separar em várias viagens é normal. O que muda é o registro: o bloco **Separação (N)** mostra *"⟨material⟩: separou ⟨q⟩ de ⟨máximo⟩ — ⟨motivo⟩"*, ou *"— sem motivo informado"*, para quem confere.
- **"Quanto dava"** é o que o item ainda tem a separar, limitado ao seu **separável** no começo da rodada (acima): descontado o que **outros itens do mesmo material** estão separando na mesma rodada **além da reserva própria deles** (a divisão acima — a reserva de cada item é dele e não sai do que dava para o outro); e, quando se escolhe um endereço no **Sai de**, limitado ao saldo nele menos o que **já foi separado dali e ainda não foi entregue** (por esta ou por outra requisição em andamento — a mesma conta da recusa acima; requisição cancelada ou excluída não conta).
- **Falta de material não é divergência.** Com 3 no estoque e 10 pedidos, separar 3 é separar tudo o que dava — o campo não aparece e nada é registrado como divergência. Separar 4 de um endereço que só tem 4 também não é.
- **Quem decide o registro é o sistema, não a tela.** A tela faz a mesma conta para saber quando pedir o motivo — com um endereço escolhido no **Sai de**, a partir da sobra que a opção mostra (o separado das outras requisições já descontado, como estava quando a janela abriu): separar toda a sobra não pede motivo; o motivo digitado é **sempre guardado**, mesmo quando o sistema conclui que não houve divergência.
- Item com quantidade **0** não entra na rodada — não separar nada de um item não aparece como divergência.
- A divergência é **só registro**: não bloqueia, não avisa ninguém, não abre não conformidade nem ajusta o inventário. Fica também na **Auditoria**, na linha da rodada.
- O material separado por **outra** requisição — com ou sem endereço escolhido — já está fora do "quanto dava": ele é caixa e sai do separável (acima).

### 10.2b Devolver à prateleira — tirar da caixa o que não vai sair

Separou e o material não vai sair — quebrou na caixa, sumiu, ou foi separado o material errado? O botão **Devolver à prateleira** tira da caixa da requisição a quantidade informada. É o inverso de separar: diminui o separado do item, e **não move estoque** — a separação nunca tirou o material da prateleira nos livros (10.5), então ele volta, nos livros, para onde sempre esteve. Se fisicamente ele foi guardado em outro endereço, registre a **Transferência** (11).

**Quem e onde.** Quem tem **Separar e emitir** (Administrador e Almoxarife); os demais perfis recebem *"Sem permissão para esta operação"* e nada muda. O botão aparece no detalhe da requisição, no modo almoxarifado, na linha de cada item que tem material na caixa (separado menos entregue maior que zero), nos status em que a caixa existe (os de **Quem segura a caixa**, 10.2). Um item por vez.

**A janela.** Título *"Devolver à prateleira — ⟨material⟩"* e a linha *"Na caixa: ⟨quantidade⟩ ⟨unidade⟩"*. O campo **Quantidade** já vem com a caixa inteira e aceita fração; o campo **Motivo (obrigatório)** aceita até 500 caracteres. Avisos:

- sempre: *"O material volta para a prateleira de onde foi separado — não há movimentação de estoque. Se quebrou ou se perdeu, dê a baixa (Perda) depois."*;
- com reserva da requisição no item: *"Este item continua reservado para a requisição: para dar baixa, libere a reserva antes."*;
- com a requisição *Pronta p/ Retirada*: *"A requisição volta para Em Separação."*;
- com a caixa já conferida: *"A segunda conferência será refeita."*

O botão **Devolver** só habilita com motivo e com quantidade maior que zero e no máximo igual à caixa. No sucesso aparece *"Devolvido à prateleira"* e o detalhe recarrega.

**O que acontece.**

- O separado do item diminui na quantidade devolvida (arredondada a seis casas, 22.1b); o entregue não muda. Nada mais se move: físico, reservado, bloqueado, saldo por endereço, séries e o livro do material ficam iguais. A caixa do item cai, e as portas avulsas (10.2) passam a enxergar esse material como livre — a Perda do que quebrou passa.
- **A reserva do item não muda.** O material continua prometido à requisição — quem separou o material errado quer separar o certo sem perder a vez. Para dar baixa de material reservado, libere antes a reserva (9.6) e depois lance a Perda.
- **Pronta p/ Retirada volta a Em Separação**, em qualquer devolução: a liberação atestou uma caixa que mudou. *Em Separação* e *Parcialmente Atendida* ficam como estão, assim como os status anteriores à separação com material na caixa e *Aguard. Aprov. Valor*. A *Em Separação* esvaziada sem nada entregue se separa de novo normalmente — e, como nada mais está separado nem entregue, a aprovação por valor volta a ser conferida na separação (8.3).
- **A segunda conferência é apagada**, em qualquer status: a caixa mudou e precisa ser conferida de novo (10.3). Quem devolveu **pode** conferir — a regra "quem separou não confere" olha as rodadas de separação, e devolver não é rodada.
- A devolução tira **primeiro** o que está na caixa e **não** veio da origem da separação: com 6 na caixa, 3 deles de A-01, devolver 3 deixa *"separado de A-01 (3 PC)"*; devolver mais 1, *"(2 PC)"* — a parte da origem nunca fica maior que a caixa. Quando a caixa do item zera, a **origem da separação** (endereço, lote e quantidade) do item é apagada, e a próxima separação escolhe de novo; com resto na caixa, ela continua.
- **Fica registrado.** O detalhe ganha o bloco **"Devolvido à prateleira (N)"**, uma linha por devolução — *"⟨código⟩ ⟨material⟩: ⟨quantidade⟩ ⟨unidade⟩ devolvido(s) à prateleira — ⟨motivo⟩"*, com quem, quando e *"conferência refeita"* quando a devolução apagou a conferência — e a **Auditoria** tem a linha *Devolução à prateleira*, com a conferência apagada quando houve. O registro nunca é editado nem apagado.

**As recusas.** Todas acontecem antes de qualquer gravação; numa devolução de vários itens (por integração), se um é recusado, nenhum é devolvido.

- requisição fora dos status com caixa: *"Só é possível devolver à prateleira o que está separado numa requisição em andamento (status atual: ⟨STATUS⟩)"*;
- requisição excluída ou inexistente: *"Requisição não encontrada"*;
- sem motivo (ou só espaços): *"Informe o motivo da devolução à prateleira"*;
- nenhum item: *"Informe ao menos um item para devolver à prateleira"*;
- item de outra requisição: *"Item ⟨número do item⟩ não pertence a esta requisição"*; o mesmo item duas vezes: *"Item ⟨número do item⟩ repetido na devolução"*;
- quantidade zero, negativa ou que não é número: *"⟨material⟩: informe uma quantidade maior que zero para devolver à prateleira"*;
- acima da caixa: *"⟨material⟩: não é possível devolver ⟨quantidade⟩ ⟨unidade⟩ à prateleira. Na caixa: ⟨caixa⟩ (separado: ⟨separado⟩, entregue: ⟨entregue⟩)"* — a caixa é o separado menos o já entregue: com 4 separados e 3 entregues, devolver 2 é recusado com *"Na caixa: 1 (separado: 4, entregue: 3)"*;
- sem usuário identificado (integração): *"Devolução à prateleira exige usuário identificado"*.

Nas recusas a janela continua aberta, para corrigir e tentar de novo.

**Ao mesmo tempo que outro gesto.** Devolver entra na fila da requisição com separar, liberar para retirada, entregar, excluir, encerrar e cancelar (10.2), e na fila por material: uma liberação para retirada clicada no mesmo instante nunca deixa a requisição *Pronta p/ Retirada* com a caixa vazia, e a saída avulsa do mesmo material espera a devolução e confere depois dela. Se a requisição muda por fora no meio (por exemplo, cancelada pela tela dos outros módulos), a resposta é *"A caixa desta requisição mudou enquanto a devolução era registrada; recarregue e confira antes de devolver de novo."* — o que já tinha sido devolvido fica devolvido e registrado; a janela fecha e o detalhe recarrega.

### 10.3 Conferir separação — a segunda pessoa

Depois de separada, a caixa pode ser **conferida por outra pessoa** — é o botão **Conferir separação**, disponível com a requisição *Em Separação* e ao menos um item com **material na caixa** (separado e ainda não entregue; a conta é arredondada a seis casas, 22.1b). Item com tudo o que foi separado já entregue não conta: uma requisição que separou 2, entregou 2 e voltou a *Em Separação* sem separar nada não mostra o botão, e a conferência pedida por fora da tela é recusada com *"Nenhum item separado"* — nada é gravado. É a mesma régua do **Liberar para Retirada** (10.4). Separe de novo e a conferência volta a ser possível. Quem confere precisa da permissão **Conferir separação** (Administrador e Almoxarife).

**Quem separou não confere.** O sistema recusa a conferência de qualquer pessoa que apareça em **qualquer rodada** de separação daquela requisição — não só na última. Na tela, o botão fica desabilitado para essa pessoa, com o aviso *"Você separou esta requisição — a segunda conferência precisa ser feita por outra pessoa"*. Forçando por fora da tela, a recusa é: *"Quem separou não confere: você registrou a rodada de separação #12 desta requisição. A segunda conferência tem de ser de outra pessoa."* Isso vale para o Administrador também: a regra é por pessoa, não por perfil.

- A conferência é **uma só** por caixa. Uma segunda tentativa — ou duas pessoas clicando ao mesmo tempo — recebe: *"Esta requisição não pode ser conferida agora: já foi conferida, saiu de EM_SEPARACAO, ou você separou uma rodada dela — outra pessoa (ou outra aba sua) agiu enquanto esta tela estava aberta. Recarregue e confira o estado atual."* A garantia contra o clique simultâneo é do banco de dados, não da tela.
- Fora de *Em Separação* a conferência é recusada: *"Só é possível conferir uma requisição em separação (status atual: PARCIALMENTE_ATENDIDA)"*. Se uma requisição parcialmente atendida precisar de conferência, use o botão **Separar de novo para conferir** — que aparece em *Parcialmente Atendida* quando há material crítico na caixa sem a segunda conferência — ou **Ajustar Separação** confirmado sem mudar nada: ela volta a *Em Separação* sem separar nem apagar nada (*"Requisição de volta a Em Separação — confira a separação"*), e lá outra pessoa confere.
- Uma **rodada nova** de separação apaga a conferência (a caixa mudou). A conferência apagada não se perde: fica registrada na Auditoria, na linha da rodada que a apagou.
- **Devolver à prateleira** (10.2b) também apaga a conferência, em qualquer status — registrada na Auditoria, na linha da devolução. Quem devolveu pode conferir: devolver não é rodada de separação.
- **Equipe de dois.** Como a regra olha **todas** as rodadas, se as duas únicas pessoas com permissão de almoxarifado separaram, cada uma, alguma rodada da mesma requisição com material crítico, nenhuma das duas confere — a conferência tem de ser de uma terceira pessoa (outro almoxarife ou o administrador).

**Quando a conferência é obrigatória.** Para material comum ela é opcional — fica registrada, e só. Quando a caixa tem **material crítico** (a marca *Material crítico* do cadastro) **separado e ainda não entregue**, a requisição **não sai sem a conferência**: os botões **Liberar para Retirada** e **Confirmar Entrega e Baixar Estoque** ficam desabilitados com o aviso *"Esta requisição tem material crítico separado e precisa da segunda conferência antes de sair"*, e o servidor recusa as duas operações com: *"Esta requisição tem material crítico separado e ainda não passou pela segunda conferência. Peça a outra pessoa do almoxarifado para conferir a separação antes de liberar ou entregar."* Nenhum saldo se move numa recusa dessas. Material crítico já **totalmente entregue** não conta; material crítico **pedido mas ainda sem nada separado** também não — só o que está na caixa.

Consequência prática: **material crítico exige duas pessoas** com permissão de almoxarifado para sair de uma requisição.

### 10.4 Liberar retirada

Leva de **Em Separação** para **Pronta p/ Retirada** — o aviso de que o material está no balcão.

- Exige **ao menos um item com material na caixa** — separado e ainda não entregue; item com tudo o que foi separado já entregue não conta → *"Nenhum item separado"*. O botão só aparece nessa condição.
- *Pronta p/ Retirada* volta a *Em Separação* quando algo é devolvido à prateleira (10.2b); daí se separa, confere e libera de novo.
- O sistema guarda o **momento da última liberação**. A requisição que fica *Pronta p/ Retirada* mais dias que o configurado sem ninguém buscar aparece no cartão **Separado aguardando retirada** da central de alertas e gera um e-mail para a lista de alertas (21c-bis).
- Exige a **conferência** quando há material crítico na caixa (10.3).
- Transição fora do desenho é recusada com *"Transição inválida: ..."*.
- **Liberar entra na fila da requisição** (10.2): clicado junto com uma separação, uma entrega, uma exclusão ou um encerramento da mesma requisição, acontece antes ou depois, nunca no meio. Com material crítico, liberar no instante de uma rodada nova de separação nunca deixa a requisição *Pronta p/ Retirada* sem a conferência: ou a liberação chega primeiro e a rodada é recusada, ou a rodada chega primeiro, apaga a conferência, e a liberação é recusada com a mensagem da conferência obrigatória (10.3).
- Se o status ou a separação da requisição mudarem por fora do sistema no meio da liberação, ela confere de novo (inclusive se entrou uma rodada nova) e refaz as recusas acima; se mudarem duas vezes seguidas, recusa com *"A requisição mudou enquanto era liberada para retirada; recarregue e confira antes de liberar."*.

### 10.5 Em que momento o saldo realmente sai

Esta é a pergunta mais importante do capítulo, e a resposta é: **na entrega, e só nela**.

| Etapa | Físico | Reservado | Disponível |
|---|---|---|---|
| Aprovação | igual | **sobe** | **cai** |
| Separação | igual | igual | igual |
| Liberar retirada | igual | igual | igual |
| **Entrega** | **cai** | **cai** (consome a reserva) | igual (já tinha caído na aprovação) |

Ou seja: **o disponível cai na aprovação** (pela reserva) e **o físico cai na entrega**. A separação não mexe em saldo nenhum — ela registra o trabalho de campo e prepara a entrega. Quem espera ver o estoque baixar ao separar vai achar que o sistema não funcionou; ele funcionou, e o material já estava protegido desde a aprovação.

**A caixa — separado, mas ainda na prateleira.** A separação não mexer em saldo não quer dizer que o material separado esteja livre para outro pedido: o separado e ainda não entregue de uma requisição em andamento é a **caixa** dela, e o sistema o desconta do que outra requisição pode separar (10.2), do que outra aprovação reserva (9.3) e do que a entrega sem nova separação pode levar (7.5). Os números de saldo das telas — o *Disponível* do material, o *Saldo* da janela de separação, o *disponível* da Fila de separação — **não** descontam a caixa; só o separável desconta. Quando a requisição deixa de estar em andamento — cancelada, rejeitada ou excluída —, o que ela tinha na caixa volta a contar como livre, sem nenhum movimento de estoque; fisicamente, esse material precisa voltar à prateleira. Ela não se encerra com material na caixa (7.6), e a entregue por completo não tem caixa. Enquanto está na caixa, o material **só sai pela entrega**: a saída avulsa, a perda, o ajuste para menos sem localização, o bloqueio, a reserva manual, a remessa, o sucateamento e os estornos comparam com o livre fora da caixa e recusam, dizendo para qual requisição ele está separado (10.2). A contagem de uma prateleira (ajuste **com** localização) grava o que foi contado e avisa quando ficou abaixo da caixa (10.2). Para tirar da caixa o que não vai sair, o caminho é **Devolver à prateleira** (10.2b), que diminui o separado sem mover estoque.

---

### 10.6 Fila de separação — o que fazer agora, e em que ordem

A **Fila de separação** (menu do almoxarifado, logo abaixo de **Requisições (almox.)**) é a lista de trabalho do
almoxarife: mostra **só as requisições que têm algo a separar, conferir ou entregar**, na ordem em que devem ser
feitas, e o que falta em cada item. É **só consulta**: separar, conferir e entregar continuam na requisição (10.2 a
10.4 e 7.5), com as mesmas regras. O botão **Abrir** leva à tela de requisições com o detalhe daquela requisição. O
botão **Atualizar** recalcula a fila.

Quem vê: quem tem a permissão **separar e emitir** (Administrador e Almoxarife). O menu aparece para todos com acesso
ao almoxarifado; os demais veem *"Você não tem permissão para a fila de separação."*. Sem nenhuma requisição com
trabalho, a tela diz *"Nada para separar ou entregar agora."*.

**Quem entra.** Requisições ativas nos estados em que se pode separar (Aprovado, Aguard. Estoque, Aguard. Compra,
Totalmente Reservada, Parcialmente Reservada, Em Separação, Parcialmente Atendida) ou entregar (Em Separação, Pronta p/ Retirada, Parcialmente Atendida) e que tenham pelo menos uma das etapas abaixo. As demais não aparecem.

**As etapas — um chip para cada uma que se aplica.** Uma requisição pode ter mais de uma ao mesmo tempo.

| Chip | Quando aparece | Dá para agir agora? |
|---|---|---|
| **Separar** | Algum item é **separável agora**: o menor entre o que falta separar e o separável do item (10.2) é maior que zero — o mesmo número que a separação aceita | Sim |
| **Aguardando saldo** | Algum item falta separar e o separável dele é zero — falta material, o que está na prateleira já está na caixa de outros pedidos (10.2), o que há está em lote bloqueado, reprovado ou vencido (9.3), ou o que há do material já vai para um item anterior da mesma requisição (a divisão de 10.2 — então a mesma requisição pode mostrar *Separar* e *Aguardando saldo*); ou há separado a entregar, mas nada **entregável agora** — inclusive quando o disponível do material está negativo e nada dele sai pela entrega (7.5) | Não |
| **Conferir** | Material crítico separado sem a segunda conferência (10.3), com a requisição *Em Separação*. Para quem separou, o chip diz **"Conferir — você separou, peça a outra pessoa"** | Sim |
| **Separar de novo para conferir** | A mesma conferência pendente, num estado de separação que não é *Em Separação* (por exemplo, *Parcialmente Atendida*): o caminho é o botão **Separar de novo para conferir** (ou **Ajustar Separação** confirmado sem mudar nada), que volta a *Em Separação* (10.3) | Sim |
| **Conferência pendente — peça ao administrador** | A mesma conferência pendente com a requisição *Pronta p/ Retirada*, de onde a separação não reabre — devolver à prateleira (10.2b) leva a requisição de volta a *Em Separação* | Não |
| **Entregar** | Há separado não entregue, nenhuma conferência pendente, e algum item **entregável agora**: o separado ainda não entregue, limitado ao que a entrega deixa sair — zero quando o disponível do material está negativo, e sem o que só lote bloqueado, reprovado ou vencido cobriria, nem o lote que só tem saldo em prateleira bloqueada (7.5); com lote impedido no material, os itens do mesmo material dividem o que cabe no automático na ordem do pedido (o segundo pode ficar com 0), e a peça separada de um lote que não sai não conta — a mesma conta da janela de entrega (7.5) | Sim |
| **Reabrir separação** | Requisição num status anterior à separação (*Aprovado*, *Aguard. Estoque*, *Aguard. Compra*, *Parcialmente Reservada*, *Totalmente Reservada*) com material separado e ainda não entregue e nada separável agora: o caminho é **Iniciar Separação** → **📦 Reabrir separação** → entregar (10.2) | Sim |
| **Aguardando aprovação de valor** | No lugar de *Separar*, quando a separação ainda não começou de fato (nenhum item com quantidade separada nem entregue), a requisição não tem aprovação de valor e o valor dela (soma das quantidades solicitadas pelo custo atual) passa do limite **ativo naquele momento** (8.3). Requisição com material separado ou entregue nunca mostra este chip | Não |

A conta da aprovação de valor é feita na hora em que a fila é aberta, com a configuração vigente — se o limite baixou
ou o custo subiu depois da aprovação da requisição e a separação ainda não começou, a fila já mostra o bloqueio; com
material já separado ou entregue, a fila mostra *Separar* ou *Entregar* normalmente, porque a alçada não vale mais (8.3). A fila **não grava nada** e não
notifica ninguém: quem aplica a regra é a separação (8.3).

**A ordem.** De cima para baixo:

1. as requisições em que **dá para agir agora** (com *Separar*, *Conferir*, *Separar de novo para conferir*,
   *Reabrir separação* ou *Entregar*); as outras ficam embaixo, no grupo **"Aguardando"**;
2. a **urgência**: Crítico, depois Urgente, depois as demais;
3. a **data de necessidade**, a mais cedo primeiro; requisição sem data vem depois das que têm;
4. a **mais antiga** primeiro (ordem de chegada).

A prioridade da requisição não entra na ordem. Datas de necessidade antigas gravadas no formato *DD/MM/AAAA* não
ordenam corretamente entre si.

**Cada linha mostra** o número, a urgência, *"Necessário em DD/MM/AAAA"* (ou *"Sem data de necessidade"*), o
solicitante e o setor, *"Projeto: ⟨nome⟩"* quando a requisição tem projeto (veja o filtro abaixo), os chips, *"Separado por:
⟨nomes⟩"* quando já houve rodada de separação, e os itens com algo a fazer, assim:

> *"a separar 5 UN (separável agora 3) · a entregar 2 UN (entregável agora 2) · disponível 3 · separado de A-01 — L-7"*

Cada parte só aparece quando se aplica (*a separar* só se falta separar; *a entregar* só se há separado não entregue;
*separado de* só se o item tem endereço de separação — 10.2). O *separável agora* é o mesmo número que a separação aceita (10.2): dois itens do mesmo material na mesma requisição dividem o livre na ordem do pedido — o primeiro leva o que dá, o segundo o que sobra (a requisição pode mostrar *Separar* e *Aguardando saldo* ao mesmo tempo). O *disponível* da linha é o disponível do material somado ao que a reserva do item ainda segura: ele não desconta a caixa, então uma linha pode dizer *"a separar 4 PC (separável agora 0) · disponível 4"*. Em material com controle por lote, quando há saldo em lote *Bloqueado*, *Reprovado* ou vencido sem a liberação de vencimento, logo depois do *disponível* vem quanto está nesses lotes — o mesmo número do cartão **Em lote impedido** do extrato (6.9): *"a separar 5 UN (separável agora 4) · disponível 10 · 6 em lote impedido"*. O *disponível* continua com essas peças dentro (o *separável agora* já não as conta, 10.2), e o número pode passar do disponível quando há reserva sobre o material: com 8 reservadas, *"disponível 2 · 6 em lote impedido"*. Sem saldo em lote impedido, ou em material sem controle por lote, a parte não aparece.

#### Filtrar a fila por setor, projeto e localização

Quando a fila tem requisições, o topo mostra três filtros — **Setor**, **Projeto** e **Localização** —, cada um começando em **Todos**. Eles
só **escondem** requisições: a ordem continua a de cima, e o grupo **"Aguardando"** continua separado. Os três valem juntos (a requisição
tem de passar em todos). As opções de cada filtro saem das requisições que estão na fila naquele momento, em ordem alfabética.

- **Setor:** o setor da requisição (o mesmo que aparece ao lado do solicitante). Espaços no começo e no fim não contam: *"Produção"* e
  *" Produção "* são o mesmo setor. **Sem setor** junta as requisições sem setor preenchido.
- **Projeto:** o projeto da requisição; quando ela não tem projeto, o projeto da **OS cadastrada** que ela cita (7.1) — só quando esse projeto
  existe e é do **mesmo cliente** da OS (a OS e o projeto sem cliente contam como do mesmo), a mesma conferência do formulário e do detalhe da
  requisição; um projeto de outro cliente no cadastro da OS não conta, e a requisição fica em **Sem projeto**. A OS digitada só como
  texto, sem estar cadastrada, não traz projeto. Projeto sem nome (apagado do cadastro) aparece como *"Projeto #⟨número⟩"*. Dois projetos
  com o mesmo nome continuam separados, com o número ao lado: *"Linha 2 (#7)"* e *"Linha 2 (#12)"*. **Sem projeto** junta as que não têm nenhum dos dois.
- **Localização:** de onde pegar cada item — o endereço da dica (*"Pegar em …"*) e, para o que já foi separado, o endereço de separação
  (*"separado de …"*). A lista traz cada nível da árvore de localizações: escolher um nível mostra as requisições com algum item nele **ou
  abaixo dele** — *"ALM-GERAL / A"* inclui *"ALM-GERAL / A / A-01"*, mas não *"ALM-GERAL / AB"*. **Sem localização** mostra as requisições com
  algum item sem endereço: aguardando saldo, barrado pela aprovação de valor (a fila não dá dica), sem endereço para sugerir (*"Sem endereço para
  sugerir …"*), ou separado sem endereço de separação. A localização escolhe a **requisição** — os outros itens dela continuam na linha.

Com algum filtro escolhido, aparece *"Mostrando ⟨N⟩ de ⟨total⟩ requisições."* e o botão **Limpar filtros**, que volta os três a **Todos**. Se
nenhuma requisição passa, a tela diz *"Nenhuma requisição da fila com estes filtros."* — diferente de *"Nada para separar ou entregar
agora."*, que só aparece quando a fila está vazia de verdade.

As escolhas ficam guardadas **neste navegador**: **Atualizar**, **Abrir** uma requisição e voltar, ou fechar e abrir a tela não as perdem. Um
valor que sumiu da fila depois de **Atualizar** continua escolhido (a tela mostra a frase de nenhuma requisição) até ser trocado. Outro
computador ou outro navegador começa em **Todos**; um navegador que não guarda dados (janela anônima, bloqueio) também, e os filtros
funcionam do mesmo jeito enquanto a tela está aberta.

#### Agrupar a fila por setor ou por projeto

Ao lado dos filtros, **Agrupar** tem três opções: **Sem agrupar** (o padrão — a fila como descrita acima), **Por setor** e **Por projeto** (o
mesmo setor e o mesmo projeto dos filtros). Agrupada, a fila divide as requisições em **blocos**, cada um com um título: *"Setor: Produção —
2 requisições"*, *"Projeto: Linha 2 — 1 requisição"*, *"Sem setor — …"*, *"Sem projeto — …"* (o projeto com o mesmo rótulo do filtro: *"Linha 2
(#7)"* quando há dois com o mesmo nome; *"Projeto #⟨número⟩"* sem nome). **A ordem de urgência continua valendo:** o primeiro bloco é o da
requisição mais urgente da fila, o segundo o da mais urgente que sobrou, e assim por diante; dentro de cada bloco, as requisições ficam na
ordem da fila. O grupo **"Aguardando"** continua separado, no fim, com os seus próprios blocos. Os filtros valem antes: agrupar por setor
com o filtro de um projeto mostra os blocos de setor só daquele projeto. **Limpar filtros** não muda o agrupamento. A escolha fica guardada
neste navegador, como os filtros. Com a fila agrupada, **Imprimir lista de coleta (todas)** imprime na ordem em que as requisições aparecem
na tela (bloco por bloco).

#### Onde pegar cada item, e a ordem de coleta

Embaixo de cada item que dá para separar agora, a fila diz **de onde pegar**:

> *"Pegar em B-02 (ALM-GERAL / B-02) — lote L7 (vence 10/11/2026) · 5 UN — já vem escolhido no 'Sai de' ao separar"*

O endereço; entre parênteses, o caminho dele na árvore de localizações (só quando há mais de um nível — o almoxarifado conta como nível);
o lote e a validade, quando o material tem lote; e **quanto pegar ali**. É **só uma dica**: não reserva a prateleira, não grava nada e não
impede ninguém de tirar o material de lá. A separação continua aceitando qualquer endereço que ela aceitaria, e continua recusando o que
recusaria — se outra pessoa tirou o material depois que a fila foi aberta, separar do endereço sugerido é recusado com a frase de sempre
(*"Parafuso: O saldo em B-02 (2) não cobre a quantidade (5) — a saída tiraria de outros endereços"*) — e, se outra requisição separou dali depois que a fila foi aberta, com a conta do que ela separou (*"Parafuso: em B-02 há 5 para esta separação, mas 3 já está separado dali para outra requisição (⟨número⟩); sobra 2, que não cobre a quantidade (5). Escolha outro endereço ou reabra a janela para ver a sugestão atual"*, 10.2) —, e **Atualizar** traz uma dica nova.

**A janela de separação já vem com a dica escolhida.** Ao **Iniciar Separação**, o **Sai de** do item ainda não separado já vem no
endereço e lote da dica quando eles têm tudo (10.2) — por isso a linha termina com *"— já vem escolhido no 'Sai de' ao separar"*. Separar
dali grava a origem da separação, e a entrega — inclusive a de um clique — sai do mesmo endereço e lote. A linha termina com *"— escolha este
endereço no 'Sai de' ao separar"* quando a janela **não** vai escolher: a dica não tem tudo (*"Nenhum endereço tem tudo"*), ou o item já tem
parte separada no automático. A fila não sabe o saldo da hora em que a janela abre: se o endereço perdeu saldo nesse meio, a janela não
escolhe e diz *"Sugestão da fila: … — não veio escolhida; confira o saldo no 'Sai de' antes de escolher."* Quem troca o **Sai de** para
*"Qualquer endereço (automático)"* volta à regra de sempre: a entrega baixa pela localização padrão do material, depois a de mais saldo — e,
em material com **Controle por lote**, do lote que vence primeiro entre os que podem sair (7.5), que pode não ser o lote da dica; em material
com lote mas **sem** o controle ligado, a saída automática não escolhe lote: o lote da prateleira continua com o saldo e o que saiu fica numa
linha sem lote.

**Quais endereços podem ser sugeridos.** Os endereços em que o material tem saldo, **menos**:

- o saldo sem endereço;
- endereço bloqueado (3.4), inativo, ou de um almoxarifado inativo;
- endereço que fica dentro de uma área especial (3.3b) — quarentena/inspeção, expedição, sucata e devoluções nunca; área de materiais do
  cliente só para material de cliente. Vale **também** para a localização padrão do material. Separar dali continua aceito; só não é dica;
- lote que não está *Ativo* (4.2) e lote vencido sem liberação de vencimento (4.3), contando o dia pelo horário de Brasília.

**Quanto há livre em cada endereço.** O saldo do endereço (e lote) **menos** o que já foi separado **de lá** — com o endereço escolhido no
**Sai de** — e ainda não foi entregue, em qualquer requisição em andamento. O separado no automático não tem endereço e não é descontado. Em
material com série, o livre do lote é limitado também pelas séries *Em estoque* daquele lote (série bloqueada não conta), menos o separado do
lote. Em material com **Controle por lote** (sem série), quando o lote tem peça presa — bloqueada nele (quarentena, bloqueio pela qualidade
indicando o lote, reprovação na inspeção ainda sem destino, peça com terceiro) ou em inspeção —, o livre do endereço é limitado também pelo
que pode sair do **lote inteiro**, a mesma conta da separação com lote escolhido (10.2): saldo do lote em todos os endereços − em inspeção
nele − bloqueado nele − o separado dele, em qualquer endereço, por requisições em andamento (esta inclusive) − o já sugerido aos itens
anteriores do mesmo material. Exemplo: lote L1 com 4 e 3 bloqueadas nele, lote L2 com 4 — o pedido de 2 recebe a dica do L2, mesmo o L1
vencendo antes; o pedido de 1 continua recebendo o L1. Lote sem peça presa: só o saldo do endereço, como acima. Dentro da mesma requisição,
dois itens do mesmo material dividem: o segundo vê o endereço (e o lote) já descontado do que foi sugerido ao primeiro, na ordem do pedido. **Entre requisições diferentes, a dica também divide**, na ordem em que a Fila mostra as requisições (a que dá para fazer agora primeiro; depois
urgência, data de necessidade e data de criação — acima): a dica de cada requisição vê o endereço (e o lote) já descontado do que foi sugerido
às requisições que vêm **antes** dela na Fila. Exemplo: 3 em *SA-01* e 3 em *SB-01*, duas requisições de 3, uma *Urgente* e uma *Normal* — a
urgente recebe *"Pegar em SA-01 · 3"* e a normal *"Pegar em SB-01 · 3"*. A requisição que não recebe dica (aguardando aprovação de valor, ou sem
nada a separar agora) não tira nada das outras. Os filtros da Fila não mudam a divisão: a requisição escondida pelo filtro continua com a parte
dela. A divisão não vale para o item que já tem parte separada (abaixo): ele olha só o que está separado de lá — e o que é sugerido a ele é
descontado por **todas** as outras requisições, da frente e de trás, porque ele não pode receber outro endereço. E continua sendo **só dica**:
se uma requisição for separada de um endereço que não era o da dica dela, a dica de outra pode ficar velha — a separação recusa com a frase de
sempre e **Atualizar** traz a dica nova.

**Como o endereço é escolhido.** Os endereços que sobram são postos nesta ordem:

1. o lote com a **validade mais próxima** primeiro (lote sem validade e material sem lote por último);
2. a **localização padrão** do material;
3. o de **mais saldo livre**;
4. a **ordem de percurso** (abaixo).

A dica é o **primeiro dessa ordem que tem tudo** o que falta separar. Se nenhum tem tudo, a dica é o de **mais** saldo livre, com quanto
pegar ali, e embaixo: *"Nenhum endereço tem tudo: pegue 10 aqui. Se o resto for separado depois de outro endereço, o que sair daqui
continua saindo daqui na entrega."* A dica é sempre **um** endereço por item. Separar o resto de outro endereço numa segunda vez segue a regra
de 10.2: a parte já separada continua saindo do primeiro endereço, e a parte nova sai pela regra automática na entrega.

**Item que já tem parte separada.** Se o item já tem material separado (e não entregue) de um endereço escolhido, a dica é **sempre** esse
mesmo endereço e lote — nunca outro, mesmo que outro tenha tudo, porque o item guarda uma origem só: o que fosse separado do outro endereço
sairia pela regra automática na entrega, não de lá (10.2). Para contar o que está livre no endereço, a dica desconta só a parte já separada
dali, não a caixa inteira do item. Quando ele não tem o resto:

> *"Já separado de A-01: o resto não cabe lá. O que já foi separado continua saindo de lá; o resto, separado de outro endereço, sai no
> automático na entrega."*

Quando ele deixou de poder ser sugerido (ficou bloqueado, inativo, numa área especial, ou o lote foi bloqueado ou venceu):

> *"Já separado de A-01, que não pode mais ser sugerido (endereço bloqueado ou inativo, em área especial ou lote bloqueado/vencido).
> Confira antes de separar o resto: na entrega, o que já foi separado sai de lá — se lá não servir mais, a entrega pede para escolher de onde
> sai."*

Em material **com lote**, as duas frases *"Já separado de …"* trazem o lote (*"Já separado de A-01 — lote L1: …"*) e terminam com uma frase
sobre o lote; a de *"Nenhum endereço tem tudo"*, quando a dica tem lote, também. Em material com **Controle por lote** ligado: *"Na entrega,
o resto sai do lote que vence primeiro; para tirar de outro lote, escolha-o no 'Sai de'."* (7.5). Em material com lote e **sem** o controle
ligado: *"Na entrega, escolha o lote no 'Sai de': a saída automática não escolhe lote."* As mesmas frases saem no PDF da lista de coleta.

**Nada para sugerir.** Item separável sem nenhum endereço que sobre: sem a linha *"Pegar em"*, com *"Sem endereço para sugerir (o saldo está
sem endereço, em endereço bloqueado ou inativo, em área especial ou em lote bloqueado/vencido)."* O chip continua **Separar**: a separação
aceita. Quando os endereços existem mas o saldo deles já foi todo sugerido às requisições que vêm antes na Fila, a frase é outra:
*"Sem endereço livre agora: o saldo das prateleiras já foi indicado às requisições à frente na fila. Separe esta depois delas ou escolha o
endereço no 'Sai de'."* — também na lista de coleta impressa e, ao abrir **Iniciar Separação**, embaixo do **Sai de** (que fica em automático).
O item cujo endereço foi todo sugerido a um item anterior da **mesma** requisição continua com a frase *"Sem endereço para sugerir …"*. Requisição que mostra *Aguardando aprovação de valor* não recebe dica nenhuma.

**Material com parte retida.** O sistema guarda o que está em inspeção, bloqueado ou em poder de terceiros **por material**, não por
endereço: ele não sabe se as peças retidas estão na prateleira sugerida. Quando o material tem qualquer quantidade retida, a dica aparece
normalmente e, embaixo: *"Parte do saldo deste material está retida (em inspeção, bloqueada ou em terceiros) e o sistema não sabe em qual
endereço — confira antes de pegar."*

**A ordem de coleta.** Uma requisição com dica em **dois ou mais** itens ganha, abaixo dos itens, a lista **Ordem de coleta**, numerada: uma
linha por item, *"ALM-GERAL / A-01 — PORCA-188 · 2"* (e *" — lote L7"* quando há lote), na ordem em que se anda pelo almoxarifado. A ordem é
a do caminho na árvore de localizações — o almoxarifado, depois cada nível até o endereço —, comparando nível a nível com **número como
número** (*A-2* antes de *A-10*); o endereço pai vem antes dos que estão dentro dele; endereço sem almoxarifado vai por último. Dois itens no
mesmo endereço ficam na ordem do pedido. **Os itens da requisição continuam na ordem do pedido**: a ordem de coleta é uma lista à parte. Com
uma parada só, a lista não aparece (repetiria a linha do item).

#### Imprimir a lista de coleta

A fila imprime a dica em papel, para levar à prateleira:

- **Imprimir lista de coleta**, ao lado de **Abrir**, em cada requisição que tem pelo menos um item com endereço sugerido ou com aviso.
  Baixa *lista-coleta-⟨número da requisição⟩.pdf*.
- **Imprimir lista de coleta (todas)**, ao lado de **Atualizar**: um PDF só, *lista-coleta-fila-AAAA-MM-DD.pdf*, com uma seção por requisição
  que tem algo **a separar** e algo a imprimir, na ordem da fila — **só as que estão na tela**: com um filtro escolhido (10.6), as escondidas
  ficam de fora; cada seção leva a requisição inteira, inclusive os itens de outras localizações. Fica desabilitado quando nenhuma requisição
  visível se encaixa, ou enquanto a fila carrega. As requisições não são misturadas: cada seção é uma caixa.

Cada seção traz o título *"Lista de coleta — ⟨número⟩"*, a linha *"Fila carregada em DD/MM/AAAA HH:MM — a sugestão vale para esse momento;
recarregue a fila antes de imprimir de novo."*, o solicitante com o setor e a urgência (*"Solicitante: ⟨nome⟩ · ⟨setor⟩ · Urgência:
Normal"*), e a tabela **Nº · Endereço · Material · Lote · Qtd · OK**, **na ordem de coleta** (não na do pedido): o endereço com o caminho
entre parênteses (quando há mais de um nível), *"⟨código⟩ — ⟨nome⟩"*, o lote com *"vence DD/MM/AAAA"* (ou *"—"* sem lote), a quantidade a
pegar com a unidade, e uma caixinha vazia para marcar. O aviso e o alerta do item, quando há, saem numa linha logo abaixo da parada. Os itens
sem endereço sugerido que têm aviso vão num bloco **"Sem endereço sugerido"** no fim da seção (*"⟨código⟩ — ⟨nome⟩ · a separar ⟨q⟩ ⟨un⟩"* e
o aviso); sem nenhuma parada, a seção não tem tabela, só esse bloco. O papel não tem assinatura: é roteiro de trabalho — quem separou fica
registrado na separação (10.2).

O papel é feito **com o que a fila já mostra**, sem perguntar de novo ao servidor: é a fotografia do momento em que a fila foi carregada.
Clique **Atualizar** antes de imprimir de novo.

**A fila é uma fotografia.** Outra pessoa pode separar, entregar ou aprovar o mesmo material depois que a fila foi
aberta: uma requisição que estava em *Separar* ou *Entregar* pode ser recusada no
gesto. Clique **Atualizar** antes de ir à prateleira. Item de material com série aparece como entregável pelo saldo,
mesmo sem séries em estoque — a entrega pede as séries e recusa ali (7.5).


## 11. Transferências entre localizações

Transferir é **mudar o endereço** de um material dentro do almoxarifado — da prateleira A-01 para a B-02, por exemplo.

### 11.1 Por que fica dentro do formulário de Movimentação, e não em tela separada

Porque **a transferência é uma movimentação origem → destino**, e o formulário de Movimentações já tinha 90% dela: material, quantidade, motivo, seleção de lote, localização de origem e localização de destino. Criar uma tela dedicada duplicaria os mesmos campos, com as mesmas validações, para divergirem na primeira mudança. Escolher **Transferência** no seletor de Tipo faz aparecerem **origem e destino ao mesmo tempo** — a única diferença visível em relação a uma saída comum.

### 11.2 O que ela exige

| Exigência | Recusa |
|---|---|
| Origem **e** destino, os dois | *"Transferência requer origem e destino"* |
| Saldo suficiente **na localização de origem** | *"Saldo insuficiente na localização de origem"* |
| **Lote**, quando o material tem "Controle por lote" ligado | *"O material MAT-001 exige lote nesta movimentacao (controle por lote ligado)"* |
| Nenhuma das duas localizações bloqueada | *"Localização B-02 está bloqueada"* |
| O destino aceitar aquele tipo de material | *"Localização EPI não aceita o tipo de material 'Consumível'"* |
| **Uma série por unidade**, quando o material tem número de série | *"material com controle de serie: informe 2 serie(s) para 2 unidade(s) — recebidas 1"*; quantidade fracionária: *"material com controle de serie exige quantidade inteira"* |
| A série estar no estoque (em estoque ou bloqueada) | *"A série S3 não está no estoque (situação ENTREGUE) — só a peça presente muda de prateleira"* |
| A série ser do lote da transferência | *"A série S1 é do lote L1 — escolha o lote L1 na transferência"*; série sem lote numa transferência com lote: *"A série S1 não tem lote — deixe o lote em branco na transferência"* (no material com controle por lote: *"A série S1 não tem lote, e o material exige lote na transferência — ela não muda de prateleira por aqui"*) |
| A série não estar registrada em outra prateleira (ver 11.5) | *"A série S4 está na prateleira B, não na origem A — marque as séries que estão em A"* |

Note que a transferência **exige saldo na origem sempre**: não faz sentido tirar de uma prateleira o que não está nela.

**Vínculo e justificativa não são exigidos.** Mover material de prateleira é rotina, e operador obrigado a justificar rotina escreve "ok". O campo de motivo existe e é opcional; o que for escrito vai para o livro.

### 11.3 O que ela NÃO verifica — de propósito

**Situação do lote e vencimento do lote não são verificados na transferência.** No seletor de lote da Transferência, **todos** os lotes ficam selecionáveis: bloqueado, reprovado, vencido.

O motivo é prático e direto: **é exatamente assim que um lote reprovado vai parar na área de bloqueados.** Se a transferência checasse a situação, o material condenado ficaria preso na prateleira de produção sem nenhuma forma de ser levado para a área de segregação — a trava impediria justamente a operação que existe para resolver o problema.

O contraste é fácil de demonstrar: no mesmo material, mudando o tipo de **Transferência** para **Saída**, os mesmos lotes aparecem **desabilitados**, com o motivo escrito ao lado. A trava está onde deve estar — no **consumo**, não no **transporte**.

### 11.4 O que ela faz com o saldo

**A transferência não altera o total do material.** Ela debita a linha de saldo da origem e credita a do destino. No livro, a linha aparece **sem sinal** de + ou −, porque saldo anterior e saldo posterior são iguais. No extrato, o que muda é a tabela **Saldos por localização**.

### 11.5 Peça com número de série

Na Transferência de um material com número de série, o formulário mostra **"Séries a transferir *"**: as séries em estoque e as bloqueadas, cada uma com a posição em que consta (*"S1 · A-01"*, *"· sem prateleira"* quando não tem, *"· bloqueada"* quando está bloqueada), as da origem escolhida primeiro. Com o lote em branco aparecem só as séries sem lote; havendo séries em lote, a frase *"Há séries em lote: escolha o lote para vê-las."* Embaixo, *"Marque as séries que estão mudando de prateleira: cada uma passa a constar no destino."* e o contador *"1/2 série(s) selecionada(s)"*. Marcar um número diferente da quantidade e salvar dá *"Selecione exatamente a quantidade de séries informada"* e nada é enviado.

Cada série marcada passa a constar na posição de destino (a coluna Localização da aba **Séries**, em **Lotes e Séries**); a bloqueada muda de posição e continua bloqueada. A série registrada na origem ou sem posição é aceita. A série registrada em **outra** posição é recusada quando o registro daquela posição bate com o saldo dela (o número de séries presentes registradas ali não passa do saldo); quando não bate — mais séries registradas do que peças —, o registro não diz onde a peça está e a série é aceita. Séries que não constam na origem (sem posição, ou de registro que não bate) só são aceitas até o número de peças da origem que não têm série registrada; além disso: *"A série S2 não consta na prateleira A-01 — todas as peças de A-01 já têm série registrada; marque as séries que estão em A-01"*.

**Estornar** a transferência devolve o saldo à origem e leva as séries de volta à **origem**. Se alguma delas já não está presente na posição de destino (saiu, ou foi transferida de novo), o estorno é recusado e nada muda: *"Não é possível estornar: a série S1 não está mais na prateleira B-02 (saiu ou mudou de lugar depois da transferência)"* — estorne antes o que a tirou de lá. A transferência que não tem as séries registradas estorna só o saldo.

---

## 12. Devoluções ao estoque

Material entregue que volta ao almoxarifado é registrado em **Almoxarifado → Devoluções** — não pelo formulário de Movimentações. A diferença é o que a tela de Devoluções guarda e o formulário genérico não guardaria: **de qual entrega** o material está voltando, em **que condição**, com **que destino** e de **qual lote**.

> **Não confundir** com as outras duas devoluções do módulo, que são o caminho oposto — nas duas o material **sai** do prédio, de volta para quem é dele ou para quem o entregou:
>
> - a devolução **ao cliente** (16.7), pela tela Materiais de Clientes;
> - a devolução **ao fornecedor** (15b.4-ter), registrada dentro do documento de não conformidade que a decidiu, e que baixa o material reprovado.
>
> Aqui, na seção 12, o material **volta para o estoque** depois de ter sido entregue.

### 12.1 O formulário começa pelo material

A tela pede **primeiro o material**, e só depois oferece as entregas. É deliberado: pela requisição não se alcançaria a **saída manual** — material entregue no balcão, sem requisição, também precisa poder voltar.

Campos: material, quantidade, **motivo** (obrigatório), condição, destino, entrega de origem (opcional), lote e séries. Sem motivo, a tela barra antes de enviar: *"Informe o motivo da devolução"*; o servidor confere de novo com *"material_id, quantidade e motivo são obrigatórios"*.

**Motivos:** Sobra de projeto, Não utilizado, Item errado, Danificado, Recuperável, Sucata.

**Condições:** Boa, Suspeita, Danificada. A condição **sugere** um destino (Boa → Estoque, Suspeita → Quarentena, Danificada → Sucata), mas **não determina**: trocar o destino depois de escolher a condição mantém a sua escolha. Uma regra rígida criaria um caso sem saída — material bom que precisa ir para inspeção por outro motivo.

### 12.2 Citar a entrega original — opcional, mas validado

O vínculo com a saída original é **opcional**. Sem ele, é uma **devolução avulsa** — o caminho para sobra antiga ou material entregue antes de o sistema existir. Nesse caso não há teto de quantidade nem lote a herdar.

Quando a entrega **é** citada, o sistema valida sete coisas, cada uma com a recusa específica — uma mensagem genérica de "saída inválida" deixaria o operador sem saber se errou o material, se a entrega foi estornada ou se já devolveu tudo:

| Verificação | Recusa |
|---|---|
| A entrega existe | *"Movimentação de saída 12 não encontrada"* |
| A entrega não foi estornada | *"A saída 12 foi cancelada (estornada) — o estorno já devolveu o material"* |
| É do mesmo material | *"A saída 12 é de outro material"* |
| É de um tipo devolvível | *"A movimentação 12 é do tipo SUCATA e não é uma entrega devolvível (devolvíveis: SAIDA, SAIDA_PRODUCAO, SAIDA_MONTAGEM, SAIDA_ASSISTENCIA)"* |
| Não é de uma requisição excluída (a exclusão já devolveu o material — 7.6) | *"A saída 12 é de uma requisição excluída — a exclusão já devolveu o material ao estoque"* |
| Não é a saída de uma entrega de EPI (21-bis) — ela também não aparece na lista | *"Saída de entrega de EPI não pode ser devolvida — a ficha do colaborador continuaria dizendo que recebeu"* |
| Com número de série: cada série informada saiu nesta entrega | *"A série SN-9 não saiu na saída 12 — informe as séries desta entrega (a lista mostra as que estão fora) ou registre a devolução sem citar a entrega."* |

A entrega de uma requisição excluída também não aparece na lista. A série *Entregue* sem vínculo com a entrega (registro anterior a esse vínculo) é aceita; na devolução avulsa, qualquer série.

Só quatro tipos de saída são devolvíveis: **Saída**, **Saída para produção**, **Saída para montagem** e **Saída para assistência**. **Sucata, Perda e Ajuste negativo ficam de fora de propósito** — não se devolve o que foi descartado nem o que foi acertado por ajuste. A lista de entregas oferecida na tela usa exatamente o mesmo filtro, para a tela nunca oferecer algo que o servidor vai recusar.

### 12.3 O teto: quanto ainda pode ser devolvido

A conta é:

```
saldo devolvível = quantidade da entrega
                  − soma do que foi devolvido citando aquela entrega e não foi desfeito pelo livro
                  − peças com número de série daquela entrega que voltaram ao estoque por outra entrada
                  − o que uma exclusão da requisição interrompida no meio já devolveu daquela entrega
```

A terceira parcela vale para material com número de série. Uma peça que saiu naquela entrega e voltou ao estoque **sem citar a entrega** — por uma **Entrada** com o número dela, ou por uma devolução **avulsa** — já voltou: não pode ser devolvida de novo citando a entrega, mesmo que o controle por número de série tenha sido desligado depois (sem série, a devolução não tem como saber que é a mesma peça). A peça que voltou pela devolução que **cita** a entrega não entra nessa parcela — ela já está na segunda. A volta conta mesmo que a entrada que a trouxe tenha sido estornada depois: o sistema não distingue "voltou e foi desfeita" de "voltou", e prefere recusar a devolver em dobro. Duas consequências, ambas recusas e nunca crédito a mais:

- devolução **sem série** citando a entrega (Retrabalho, Sucata, ou com o controle desligado) e, depois, a volta de **uma** peça por uma Entrada: as duas contam, e a entrega pode ficar com saldo 0 com uma peça ainda fora — o sistema não sabe se a peça que voltou era a do retrabalho ou a outra. A peça que está fora volta pela **devolução avulsa** (sem citar a entrega);
- a entrada que trouxe as peças de volta, estornada: a entrega continua com saldo 0; o acerto é por **Ajuste**.

Uma peça que voltou antes de o sistema passar a guardar de que entrega ela tinha saído não é vista por essa parcela.

A quarta parcela só existe quando a **exclusão** da requisição foi interrompida no meio por um erro inesperado: parte das peças já voltou ao
estoque e a requisição continua na lista (7.6). O sistema soma o que essa exclusão já devolveu daquele material e reparte pelas entregas da
requisição na mesma ordem em que a exclusão devolve — a mais antiga primeiro, cada uma até o que ainda faltava voltar dela. Entregas de 2 e de 4,
a exclusão devolve a primeira e para: a primeira fica com saldo 0, a segunda continua com 4. As peças com número de série que a exclusão devolveu
já entram na terceira parcela e não são contadas de novo. Se a entrada de uma devolução de uma dessas entregas for estornada pelo livro depois
da exclusão interrompida, a repartição pode cair na entrega errada; depois de uma falha na exclusão, o caminho é excluir de novo logo.

A devolução para **Estoque** (como a de Quarentena e a de Sucata) espera a movimentação em curso do material e, nesse momento,
confere de novo. Se ela leva números de série e o controle por número de série foi desligado enquanto ela era gravada:

> *"O controle por número de série do material ⟨código⟩ foi desligado enquanto a devolução era gravada — nada foi gravado. Registre a devolução de novo."*

Se a entrega citada recebeu de volta, nesse meio-tempo, mais do que cabe (uma Entrada das mesmas peças):

> *"A saída ⟨n⟩ mudou enquanto a devolução era gravada — nada foi gravado. Tente de novo."*

Nos dois casos nada fica gravado; repetida, a devolução recebe a recusa com os números.

Devoluções parciais **somam**: de uma entrega de 10, devolver 6 e depois 4 cabe; 6 e depois 5, não.

Acima do teto, a recusa **diz o número** — sem ele o operador teria de adivinhar:

> *"Devolução acima do entregue: a saída 1 entregou 10, já foram devolvidos 4 e restam 6"*

Quando há peças que voltaram por outra entrada, a recusa diz quantas:

> *"Devolução acima do entregue: a saída 7 entregou 2, já foram devolvidos 0, 2 já voltaram ao estoque por uma entrada que não cita esta saída e restam 0"* (com uma só: *"1 já voltou ao estoque por uma entrada que não cita esta saída"*)

Quando uma exclusão interrompida já devolveu parte da entrega, a recusa diz quanto:

> *"Devolução acima do entregue: a saída 9 entregou 6, já foram devolvidos 0, 3 já voltaram ao estoque pela exclusão interrompida da requisição e restam 3"* (com uma só: *"1 já voltou ao estoque pela exclusão interrompida da requisição"*)

A tela mostra o mesmo número antes de enviar e barra localmente: *"Esta entrega ainda aceita 6 de devolução"*. As duas pontas usam **a mesma conta, sobre a mesma lista de tipos e o mesmo filtro de estorno** — se divergissem, a tela ofereceria devolver 6 e o servidor responderia que só cabem 4, sem o operador ter como saber quem está certo.

**O teto não distingue destino:** devolver 3 para Sucata consome os mesmos 3 do devolvível daquela entrega que uma devolução ao Estoque consumiria. O teto mede *quanto daquela entrega já voltou*, não *para onde voltou*.

Uma entrega **já devolvida por inteiro continua aparecendo na lista**, com saldo 0 e desabilitada. Se as peças voltaram por outra entrada, a linha diz isso em vez de "já devolvido por inteiro": *"2 já voltaram ao estoque por outra entrada"* (com devolução também: *"devolvido 1 · 1 já voltou ao estoque por outra entrada"*; com saldo: *"devolvível 1 · 1 já voltou ao estoque por outra entrada"*). Do mesmo jeito, o que uma exclusão interrompida já devolveu: *"2 já voltaram ao estoque pela exclusão interrompida da requisição"* (com saldo: *"devolvível 3 · 3 já voltaram ao estoque pela exclusão interrompida da requisição"*). Escondê-la faria o operador procurar uma entrega que o sistema decidiu não mostrar.

**Entregas antigas.** A lista abre com as **30 entregas mais recentes** daquele material, da mais nova para a mais antiga. Quando vêm 30, aparece abaixo do campo o botão **"Carregar entregas mais antigas"**: cada clique traz as 30 anteriores à última da lista e as acrescenta no fim, sem repetir nenhuma e sem desfazer a entrega já escolhida no campo. Enquanto carrega, o botão mostra *"Carregando…"* e não aceita outro clique. Quando o clique traz menos de 30 (ou nenhuma), o botão some e aparece *"Não há entregas mais antigas deste material."* — se o total for múltiplo exato de 30, o último clique volta vazio e mostra essa frase. Se a lista inicial já vem com menos de 30, nem o botão nem a frase aparecem. Assim toda entrega devolvível do material pode ser alcançada e citada, com o limite de quantidade e o lote herdado de sempre — a devolução avulsa fica para o que de fato não tem entrega registrada. Se a busca falhar, aparece *"Erro ao carregar entregas mais antigas"*; a lista e a escolha continuam como estavam e o botão volta a aceitar clique. Trocar de material recomeça a lista do zero, e o que estava sendo carregado para o material anterior é descartado. Depois de uma devolução registrada a janela fecha; ao abrir de novo, a lista recomeça pelas 30 mais recentes. Duas entregas registradas no mesmo segundo aparecem na ordem em que foram gravadas (a mais nova primeiro), e nenhuma se perde na passagem de uma página para a outra.

**Buscar entrega.** Escolhido o material, acima da lista aparece o campo **Buscar entrega** (*"Buscar entrega: requisição, OS ou data (DD/MM/AAAA)"*), com o botão **Buscar** — Enter no campo também busca, sem registrar a devolução. O que se digita decide como a busca procura:

- uma **data** no formato *DD/MM/AAAA* (ou *AAAA-MM-DD*) traz só as entregas daquele dia, pelo horário de Brasília (uma entrega das 22h30 é do dia em que aconteceu);
- qualquer outro texto traz as entregas cujo **número da requisição contém** o texto, sem diferenciar maiúsculas de minúsculas (*0101* acha *REQ-2026-0101*); os caracteres *%* e *_* valem como eles mesmos;
- um número sozinho, ou *OS* seguido do número (*12*, *OS 12*, *os12*), traz **também** as entregas daquela OS — a que aparece na lista como *OS 12*. Por isso a linha da entrega mostra a OS mesmo quando ela tem requisição: *"REQ-2026-0101 · OS 12 · …"*.

O resultado vem na mesma ordem (da mais nova para a mais antiga), de 30 em 30, e **"Carregar entregas mais antigas"** continua dentro da busca. Buscar desmarca a entrega escolhida no campo (ela pode não estar no resultado). Quando nada casa, aparece *"Nenhuma entrega deste material para ⟨texto⟩."*. O botão **Limpar** volta à lista de sempre; trocar de material também limpa a busca. Recusas, que aparecem na tela sem mudar a lista: *"Data inválida na busca: 31/02/2026 — use DD/MM/AAAA"* (uma data que não existe) e *"Busca muito longa — use até 60 caracteres"*.

O teto é conferido **no mesmo instante em que a devolução é gravada**: duas devoluções da mesma entrega ao mesmo tempo (duas abas) não passam juntas acima do teto — a segunda recebe a recusa com o número. E a entrega que alguém está estornando naquele instante também não recebe a devolução: *"A saída ⟨n⟩ tem um estorno em andamento que ainda não concluiu — nada foi gravado. Tente de novo em instantes; se a recusa continuar, o estorno foi interrompido: avise o administrador do almoxarifado."* — se o estorno concluir, a recusa passa a ser a da entrega estornada (*"A saída ⟨n⟩ foi cancelada (estornada) — o estorno já devolveu o material"*); se ele falhar, a devolução de novo passa. No sentido inverso, a entrega que já teve devolução não se estorna (6.10). A devolução **desfeita pelo livro** — a linha *Entrada de devolução* que ela gerou, estornada (6.10) — **deixa de contar** no teto, na tela e no servidor: o estorno tirou o material do estoque de novo, então ele está outra vez com quem o levou e pode ser devolvido. Vale só o estorno da entrada que a própria devolução gerou (a primeira *Entrada de devolução* com a referência `DEV-⟨número⟩`, do mesmo material) e só depois de ele concluir; uma entrada lançada à mão com essa referência não desfaz a devolução. Com número de série, as séries da devolução desfeita voltam a **Entregue** naquela entrega — a tela as oferece de novo. Uma devolução avulsa antiga sem a referência e a devolução para Retrabalho (que não gera entrada) continuam contando.

> Uma devolução **recusada não deixa registro**. Isso não é detalhe: uma linha fantasma contaria no "já devolvido" e encolheria **permanentemente** o devolvível daquela entrega.

### 12.4 Herança de lote — e de projeto/OS

Em material com "Controle por lote":

- **Com entrega citada**, o lote é **herdado da entrega** — o campo aparece em modo leitura, com o rótulo "Lote (herdado da entrega)", sem seletor. Não há o que escolher: o material voltou do lote de onde saiu. Vale também para a parte automática da entrega de requisição, que sai por lote (7.5). Se a saída citada **não** tem lote (o que os lotes que podem sair não cobriam), o seletor aparece e é obrigatório, como na devolução avulsa: *"Material com controle por lote: informe de qual lote é a devolução"*; quem chama pela integração sem informar recebe *"O material ⟨código⟩ exige lote nesta movimentacao (controle por lote ligado)"*.
- A lista de entregas que a tela oferece para citar mostra as **30** mais recentes do material. Uma entrega de requisição de material com controle de lote pode ter **várias** saídas (uma por lote), e todas contam nas 30. Entrega mais antiga que não aparece: devolva sem citar, escolhendo o lote.
- **Sem entrega citada** (avulsa), o lote é escolhido no seletor. Sem escolher, a tela barra: *"Material com controle por lote: informe de qual lote é a devolução"*.
- Um lote informado à mão **ganha** do herdado.
- Em material **sem** controle de lote, o lote é herdado **só** quando a entrega citada saiu de um lote (escolhido em **"Sai de"**, 7.5) e a devolução vai para **Estoque** ou **Quarentena** — o material volta ao lote de onde saiu. Na devolução para **Retrabalho**, que é uma saída, nada é herdado. Entrega sem lote não tem o que herdar.
- Em material **sem** controle de lote e **com número de série**, devolvido para **Estoque** ou **Quarentena** com o lote em branco e sem
  lote a herdar (devolução avulsa, ou a entrega citada não tinha lote), o lote é o da **saída que levou as peças**: a entrada, o bloqueio da
  quarentena e as séries ficam nesse lote. A conta vale só quando **todas** as séries marcadas já existem no material, estão fora do estoque e
  saíram **do mesmo lote** (a peça cuja devolução anterior foi desfeita conta pelo lote em que ficou). Séries que saíram de lotes diferentes (ou umas de um lote e outras sem lote) são recusadas: *"As séries informadas
  são de lotes diferentes (L1, L2): registre uma devolução para cada lote."* (os lotes em ordem de código, *"sem lote"* por último). A peça
  que saiu **sem lote** volta sem lote; série nova ou já em estoque no meio, também sem lote (e a recusa de sempre, para a que já está em
  estoque). Assim a peça de um lote bloqueado volta ao lote bloqueado e não sai de novo pela Saída. Se uma das séries passar a constar de
  outra saída enquanto a devolução é gravada: *"O lote das séries mudou enquanto a devolução era gravada — nada foi gravado. Registre a
  devolução de novo."* Na **Sucata** e no **Retrabalho** nada disso vale (não se informa série neles — 12.5).

O **projeto e a OS** seguem a mesma lógica: com entrega citada, a devolução **herda o projeto
e a OS da saída original** — é o que faz o relatório de custo por projeto (seção 21d) abater a
devolução do projeto certo. Um projeto/OS informado à mão **ganha** da herança; devolução
avulsa sem projeto informado fica sem projeto. A herança vale para **todos os destinos** da
devolução, inclusive Sucata (nas duas movimentações que ela gera).

### 12.5 Reativação de série

Devolver ao **Estoque** ou à **Quarentena** faz cada peça serializada voltar de **Entregue** para **Em estoque**, com o vínculo à saída original desfeito.

- A quantidade de séries marcadas tem de bater com a quantidade devolvida: *"Material com controle de série: informe 1 número(s) de série para 1 unidade(s) devolvida(s) — recebidos 0"*.
- **Nos destinos Sucata e Retrabalho não é possível informar série**, e a recusa **ensina o caminho** em vez de apenas negar: *"Devolução com número de série não é suportada no destino SUCATA. Devolva ao estoque e, em seguida, registre a baixa na tela Movimentações, que tem seletor de série."*
- Atenção à distinção: a limitação é *"não dá para informar a série aí"*, e **não** *"peça serializada não pode ir para sucata"*. Sem marcar série nenhuma, a devolução para Sucata continua passando normalmente.

### 12.6 Os destinos possíveis e o que cada um faz com o saldo

| Destino | O que acontece no saldo | O que aparece no livro |
|---|---|---|
| **Estoque** | Volta ao **físico** e ao **disponível** | Entrada de devolução |
| **Quarentena** | Volta ao **físico**, mas **não ao disponível** — fica bloqueado até a inspeção decidir, **no lote da peça** (15.3) | Entrada de devolução **+** Bloqueio, as duas com o mesmo lote |
| **Sucata** | **O saldo não muda**: entra e sai | Entrada de devolução **+** Sucata |
| **Retrabalho** | **Não altera saldo nenhum** | Apenas a linha de retrabalho |

O destino **Sucata** merece explicação, porque o comportamento surpreende: o material devolvido para sucata **já tinha saído do estoque na entrega**. Lançar só a baixa descontaria de novo um saldo que nunca voltou. Por isso ele **entra e sai** — o saldo final fica correto e o livro conta as duas coisas: voltou, e foi sucateada.

Uma trava específica protege esse caminho: **sucata com lote bloqueado é recusada antes de mexer no estoque**, porque a entrada passaria e a baixa falharia, deixando o material dentro sem poder sair:

> *"Lote L-001 está bloqueado e não pode ser sucateado por devolução. Resolva o status do lote primeiro (tela Lotes e Séries) e repita a devolução."*

**Os dois lançamentos dos destinos Quarentena e Sucata acontecem juntos, para o material.** A entrada e o bloqueio (ou a entrada e a baixa de sucata) entram na fila por material (9.3d) como uma operação só: uma separação, saída ou aprovação do mesmo material não cai entre eles. Por isso esses dois lançamentos comparam com o disponível de sempre, sem descontar a caixa de requisições (10.2) — a baixa de sucata tira exatamente o que a entrada acabou de pôr.

Toda devolução recebe uma referência própria no livro (no formato `DEV-<número>`), que amarra os lançamentos ao registro da devolução. Essa referência é **reservada**: lançar pela tela de Movimentações (ou pela integração) uma *Entrada de devolução* com referência nesse formato é recusado — *"A referência DEV-⟨número⟩ é reservada às devoluções — a entrada de devolução com essa referência só é registrada pela tela de Devoluções."*

### 12.7 Anexos da devolução

A lista de **Almoxarifado → Devoluções** tem uma coluna de ações com um ícone de **clipe** (*"Anexos e documentos desta devolução"*), que abre a janela **Anexos da devolução**, identificada pelo material e pela data. É onde ficam o **comprovante assinado** e as **fotos do estado em que o material voltou**.

**A devolução não se edita nem se cancela** — ela é um lançamento definitivo —, **mas aceita anexo a qualquer momento**, inclusive meses depois. Isso é deliberado, e é o caso normal: o comprovante costuma chegar dias depois do lançamento. As regras de formato, tamanho, permissão e registro de download estão em **15.2.4**.

---

## 13. Inventário e conferência de estoque

A tela é **Almoxarifado → Conferências de Estoque**. Toda **ação** do fluxo — criar, contar, concluir, cancelar e os relatórios — exige a permissão de **inventário** (Administrador, Almoxarife e Gestor); a **consulta** de conferências fica aberta a quem acessa o módulo, e o valor financeiro do impacto só aparece pelo relatório de acuracidade (13.7), que exige a permissão.

### 13.1 Como a contagem é montada — e o escopo

Ao criar uma conferência, o sistema gera um número (no formato `INV-…`) e **congela**, naquele instante, a quantidade esperada dos materiais ativos que casarem com o **escopo** escolhido. É uma contagem **por material**, não por prateleira.

O escopo é montado por filtros **combináveis** (todos opcionais; sem nenhum, entram todos os materiais ativos):

| Filtro | O que seleciona |
|---|---|
| **Categoria** | materiais daquela categoria — a lista oferecida é o **catálogo de categorias** da empresa (ver 2.1) |
| **Família** | materiais daquela família — o seletor só oferece **famílias raiz**, porque é a raiz que o cadastro de material vincula |
| **Classe ABC** | materiais da classe A, B ou C |
| **Somente críticos** | materiais marcados como críticos no cadastro |
| **Materiais de clientes** | materiais que pertencem a algum cliente |
| **Com saldo em terceiros** | materiais com alguma quantidade em poder de terceiros — para conferir **o que está no prédio** desses materiais (o esperado continua descontando a parte que está fora, 13.2) |

Os filtros se combinam por **E** (Classe A **e** críticos = só quem é as duas coisas). O escopo fica **gravado por escrito** na conferência (ex.: `Categoria: Elétrica + Classe A + Somente críticos`; sem filtro, `Geral`) e aparece na lista — é uma **fotografia do momento da criação**: renomear a família ou mudar a classe de um material depois não altera o texto nem os itens que entraram. Um escopo que não casa nenhum material cria a conferência **vazia** (o aviso diz "criada com 0 itens") — não é erro. Pela API, uma classe fora de A/B/C é recusada com:

> `Classe ABC inválida (use A, B ou C)`

Congelar é o ponto: a contagem compara o físico com o que o sistema achava **no momento em que a contagem começou**, não com um número que continua se movendo enquanto o operador anda pelo galpão. Por isso mesmo, **evite contar o escopo "com saldo em terceiros" enquanto uma remessa está saindo ou voltando**: o saldo não corre risco (o ajuste recompõe a parte em terceiros corretamente), mas a divergência falsa entra nas métricas de acuracidade (13.7).

### 13.2 O que o sistema considera "esperado" — e por quê

A fórmula é exatamente esta:

```
Qtd. Sistema = quantidade física − quantidade em poder de terceiros
```

**E só ela.** As outras três retenções — **reservado**, **bloqueado** e **em inspeção** — **continuam sendo cobradas** na contagem.

A razão é uma só, e vale a pena saber explicar:

| Situação | Está no prédio? | Entra no esperado? |
|---|---|---|
| Reservado para um projeto | **Sim**, na prateleira | **Sim** |
| Bloqueado pela qualidade | **Sim**, na área de bloqueados | **Sim** |
| Em inspeção / quarentena | **Sim**, aguardando decisão | **Sim** |
| Em poder de terceiros (galvanização, pintura, usinagem) | **Não** — está na empresa do fornecedor | **Não** |

"Bloqueado" é um **estado administrativo**, não uma ausência física — quem conta a prateleira vai esbarrar naquele material e tem de contá-lo. Já o material que foi para o beneficiador **não está lá para ser contado**: incluí-lo no esperado faria **toda contagem acusar uma diferença fantasma**, e o operador reduziria o saldo de material que existe e vai voltar.

> É a mesma distinção do disponível (6.1), mas com corte diferente — e por isso as duas contas não podem ser confundidas: **o disponível subtrai as quatro retenções; a contagem só pode subtrair uma.**

### 13.3 Contagem cega

Ao criar a conferência, o marcador **"Contagem cega"** decide se quem só tem permissão para
contar (perfil Almoxarife) vê a coluna "Qtd. Sistema" e a "Divergência" enquanto a contagem está
**Aberta**. Marcado, essas duas colunas ficam ocultas para quem não pode aplicar ajustes de
estoque; quem pode (Administrador, Gestor) sempre vê tudo, porque é quem vai decidir o ajuste.
Concluída ou cancelada, a conferência sempre mostra as colunas completas — é o registro
histórico, não faz sentido escondê-lo depois.

A blindagem é da **tela**, não do sistema inteiro: um usuário que também acessa a tela de
Materiais continua vendo o saldo lá. E a própria mensagem de recontagem (13.4) cita o percentual
de divergência — quem sabe quanto contou consegue calcular o número escondido fazendo a conta ao
contrário.

### 13.3b Dupla contagem — duas pessoas, dois pares de olhos

Ao criar a conferência, o marcador **"Dupla contagem"** exige que a **recontagem** de cada item
seja feita por uma pessoa **diferente** de quem fez a primeira contagem. Três mecanismos
sustentam isso:

1. **O número do colega fica escondido.** Enquanto a conferência está Aberta, quem abre um item
   contado por **outra** pessoa vê o campo de contagem **vazio** — ele conta o que está na
   prateleira, não confirma o que o colega digitou. Isso vale **com ou sem** contagem cega (a
   cega esconde o saldo do sistema; a dupla contagem esconde a contagem do colega — são duas
   proteções diferentes). O próprio autor continua vendo o que digitou, e quem pode aplicar
   ajustes (Administrador, Gestor) vê tudo.
2. **Sair do campo sem digitar não conta.** Só um valor **digitado na sessão** vira contagem —
   passar pelo campo com a tecla Tab não grava nada. Recontar confirmando o mesmo número é
   digitar o número.
3. **O primeiro contador pode corrigir o próprio número — até alguém recontar.** Errou a
   digitação? Corrija: a correção **não** conta como recontagem (o aviso de recontagem
   necessária continua lá, e quem reconta continua tendo de ser outra pessoa). Depois que o
   colega recontou, o primeiro contador não toca mais no item:

> `Dupla contagem: a recontagem deve ser feita por outra pessoa (primeira contagem: <nome>)`

Cada item mostra **quem contou** e **quem recontou** (`Contado por: … · Recontado por: …`).
Itens de conferências antigas, contados antes de a autoria existir, não mostram a linha.

**O que a flag não faz:** ela não obriga ninguém a recontar — item dentro da tolerância nunca é
recontado, e a conferência conclui normalmente. Por isso o relatório de acuracidade (13.7) traz
a coluna **Recontados**: um inventário "com dupla contagem" onde ninguém recontou nada tem
recontados = 0, e o selo vale o que esse número disser.

### 13.4 Contar

A tela lista, por linha: **Código**, **Material**, **Localização**, **Qtd. Sistema** (ou `—` em
modo cego, para quem não pode ajustar), **Qtd. Contada** (campo digitável), **Divergência** e
**Recontagem** (um aviso, quando se aplica — ver abaixo).

A divergência é calculada e gravada a cada item, assim que o campo perde o foco:

```
Divergência = quantidade contada − quantidade sistema
```

Positiva significa sobra física; negativa, falta. Contar o **mesmo item uma segunda vez** conta
como **recontagem** — não precisa dar o mesmo valor; a segunda contagem é a segunda chance, não
uma confirmação da primeira. (Com **dupla contagem** ligada, a segunda contagem tem de ser de
outra pessoa, e a segunda escrita do próprio autor é correção, não recontagem — 13.3b.)

**A contagem tem de ser um número maior ou igual a zero.** Zero **vale** — contar uma prateleira
vazia é contagem legítima. Texto, campo vazio enviado por engano ou número negativo são
recusados na hora, sem gravar nada:

> `Quantidade contada deve ser um número maior ou igual a zero`

Um valor recusado também **sai da tela**, voltando ao que estava salvo — ele não fica na coluna
de divergência confundindo a leitura.

**Empate de arredondamento não é divergência.** Quando o esperado nasce de uma subtração com
casas decimais (ex.: 30.3 no total, 30.1 em terceiros), o computador pode guardar
0.1999999999999993 em vez de 0.2 — e contar 0.2 é **acertar**. Diferenças menores que um
bilionésimo são tratadas como **exatas** em todos os lugares que leem divergência: a exigência
de recontagem, o ajuste na conclusão (nenhuma movimentação microscópica é disparada), o
relatório de acuracidade e o relatório de divergências.

**Tolerância e recontagem obrigatória.** Cada conferência tem uma tolerância (%) — definida na
criação, ou o padrão configurado do módulo quando não informada. Um item cuja divergência
percentual (sobre a quantidade do sistema) passa da tolerância e **ainda não foi recontado**
bloqueia a conclusão da conferência **inteira** — com ou sem aplicar ajustes:

> `Recontagem necessária antes de concluir: <código> - <percentual>% (limite <tolerância>%)`

Recontar aquele item (mesmo dando o mesmo número) libera a conclusão.

Item sem contagem informada fica em branco e **não vira ajuste** — só entram na apuração os itens efetivamente contados.

### 13.5 Concluir — com ou sem aplicar ajustes

Ao concluir, existe o marcador **"Aplicar ajustes automáticos ao concluir (saldos com divergência serão corrigidos)"**. Ele muda tudo:

| Marcador | O que acontece |
|---|---|
| **Desmarcado** | A conferência fecha e as divergências ficam **apenas registradas**. Nenhum saldo muda |
| **Marcado** | Cada item divergente vira uma **movimentação de ajuste** de verdade no livro, com o motivo `Ajuste de conferência INV-…`, o número da conferência e a justificativa digitada |

**Marcar "aplicar ajustes" exige uma justificativa** (pelo menos 5 caracteres) — sem ela, a
recusa é imediata, antes de tocar em qualquer material:

> `Justificativa deve ter pelo menos 5 caracteres`

**A permissão é dupla:** fechar a contagem exige o perfil de **inventário**; **aplicar os ajustes** exige, **além disso**, o perfil que pode **ajustar estoque** (Administrador e Gestor). Sem ele, a recusa é *"Sem permissão para aplicar ajustes de estoque na conclusão do inventário"*.

Na prática: **o almoxarife conta o inventário, mas quem homologa a divergência no saldo é Administrador ou Gestor.**

**O ajuste é recusado se deixaria alguma retenção maior que o novo total** — reservado, bloqueado, em inspeção ou em poder de terceiros — e, quando a contagem **reduz** o total, também o material separado na caixa de requisições e ainda não entregue (10.2), que aparece na mensagem como *"separada na caixa de requisição: ⟨q⟩"*. Uma contagem acima do que o sistema tem nunca é recusada por causa da caixa. A mensagem diz qual retenção pesa e o mínimo aceitável:

> `Ajuste bloqueado: <código>: Ajuste para <valor> <unidade> deixaria o disponível negativo (<retenção>: <valor>, mínimo aceitável: <valor> <unidade>). Resolva a retenção antes de ajustar para menos, ou ajuste para um valor maior ou igual ao mínimo.`

Se a divergência for de um material que pertence a um **cliente** e quem está concluindo não tem
a autorização especial para ajustar saldo de terceiro (16.8), a recusa é sobre isso — e tem
prioridade sobre a de retenção quando a mesma conferência tem os dois problemas:

> `Ajuste bloqueado — os seguintes materiais são de cliente e exigem a permissão "ajustar_material_cliente": <código> (<cliente>)`

**Material com número de série** tem duas regras próprias na conclusão com ajustes. A contagem tem de ser **inteira** — em fração, a conclusão é recusada:

> `Ajuste bloqueado: <código>: material com controle de serie exige contagem inteira`

E como a contagem diz quantas peças há, mas não **quais**, o ajuste muda só o saldo: ao concluir, os materiais com série que ficaram com as séries presentes diferentes do saldo aparecem num aviso fixo — *"Estes materiais com série ficaram com séries presentes diferentes do físico — regularize em Lotes e Séries:"* — com cada material *"(físico F, presentes P)"* e um link que abre a aba Séries dele em outra aba do navegador. A regularização (4.7) aceita exatamente essa diferença.

**A aplicação é tudo ou nada.** Se qualquer item da conferência for recusado (por retenção ou por
permissão), **nenhum** ajuste é aplicado — nem os que passariam sozinhos — e a conferência
continua Aberta. Resolva o motivo da recusa (libere a retenção, peça a autorização) e conclua de
novo. Enquanto a conclusão confere e aplica os ajustes, os materiais da conferência ficam na fila
por material (9.3d): uma separação, saída, reserva ou bloqueio desses materiais espera a conclusão
terminar, e nada muda o saldo deles entre a conferência e a aplicação. Se um ajuste falhar no meio
da aplicação, a conferência volta a Aberta e pode ser concluída de novo — o ajuste é absoluto, e
reaplicar o que já foi ajustado não dobra a quantidade.

**Uma conferência só conclui uma vez.** Tentar concluir de novo uma que já está Concluída ou
Cancelada é recusado:

> `Conferência não está aberta (status atual: <status>)`

Duas conclusões da mesma conferência clicadas ao mesmo tempo (duas abas, duas pessoas): só uma
conclui e aplica os ajustes; a outra recebe `Conferência não está aberta (status atual: CONCLUIDO)`
e não aplica nada.

O **impacto financeiro** é calculado **sempre** na conclusão — com ou sem aplicar ajustes — como
a soma, em reais, das divergências encontradas (valor absoluto: uma sobra de R$ 50 e uma falta
de R$ 50 na mesma conferência somam R$ 100 de impacto, não R$ 0 — é "quanto de erro este
inventário encontrou", não um líquido). Ele fica **gravado na conferência** com o custo do dia
da conclusão, e é o que o relatório de acuracidade (13.7) mostra depois. O aviso de sucesso o
exibe nos dois caminhos — aplicando:

> `Conferência concluída! Ajustes aplicados: <n> — impacto financeiro: R$ <valor>`

e concluindo **sem** aplicar (a divergência fica registrada, o saldo não muda):

> `Conferência concluída! 0 ajustes aplicados — divergências encontradas: R$ <valor> (nenhum ajuste aplicado)`

Depois de aplicar, os alertas de estoque mínimo dos materiais afetados são reavaliados
automaticamente.

> Antes de homologar uma conferência com ajustes, leia a seção 23 — há cuidados de operação que
> continuam valendo mesmo com a guarda de retenção.

### 13.6 Cancelar

Uma conferência **Aberta** pode ser cancelada, e cancelar **não altera saldo nenhum**. Cancelar **exige um motivo escrito de pelo menos 5 caracteres** — a mesma régua da justificativa de ajuste, porque descartar uma contagem inteira é tão sério quanto homologar a diferença dela. O botão de confirmar fica bloqueado até o motivo atingir esse tamanho; por integração, a recusa é *"Motivo do cancelamento deve ter pelo menos 5 caracteres"*.

Ficam gravados **quem cancelou, quando e por quê**, e o motivo passa a aparecer na própria lista de conferências, com a autoria e a data disponíveis ao passar o mouse. A coluna de encerramento da lista mostra a data do cancelamento.

Conferência já concluída não volta atrás: *"Conferência não está aberta (status atual: CONCLUIDO)"*. E se duas pessoas cancelarem a mesma conferência ao mesmo tempo, **apenas uma vale** — a segunda recebe a mesma recusa de situação, e o histórico não registra um cancelamento que não vigorou.

Uma movimentação de ajuste de inventário, uma vez aplicada, **não pode ser estornada** pelo botão
de estorno do livro de Movimentações — ela representa uma contagem física já homologada, e
desfazê-la sem uma nova contagem apagaria o rastro de que a contagem aconteceu. O caminho de
correção é abrir uma **nova conferência**.

### 13.7 Acuracidade — o inventário como número de gestão

O botão **Acuracidade**, na lista de conferências, mostra as métricas de todas as conferências
**concluídas** (as 500 mais recentes), uma linha por conferência:

| Coluna | O que significa |
|---|---|
| **Contados** | itens efetivamente contados **sobre o total** da conferência (`1 / 10` deixa claro que 9 itens nunca foram contados — uma acuracidade alta sobre poucos itens contados não se esconde atrás do percentual) |
| **Exatos / Divergentes** | contados que bateram com o esperado / que não bateram |
| **Recontados** | itens que receberam recontagem — é o número que sustenta o selo de dupla contagem (13.3b) |
| **Acuracidade** | `exatos ÷ contados × 100`. Sem nenhum item contado, mostra `—` (não 0% nem 100% — sem contagem não há acuracidade) |
| **Impacto Financeiro** | o valor gravado na conclusão (13.5), com o custo daquele dia. Conferências concluídas antes de o valor ser gravado mostram `—` (não medido na época — recalcular com o custo de hoje inventaria um número que nunca foi mostrado a ninguém) |

A linha de **agregado** soma tudo e calcula a acuracidade **ponderada por item contado**
(`total de exatos ÷ total de contados`) — uma conferência de 2 itens não pesa o mesmo que uma
de 200, como pesaria numa média simples de percentuais.

O relatório exige a permissão de **inventário**, como o resto do fluxo. O relatório de
**divergências de inventário** (da API de relatórios) segue a mesma régua: só conferências
concluídas, mesma permissão, e a mesma definição de divergência — uma contagem **em andamento**
não aparece em relatório nenhum, para as blindagens da contagem cega e da dupla contagem não
serem contornáveis por fora.

---

## 14. Recebimento de material

### 14.1 O que é um recebimento

Um recebimento é o documento que registra a chegada física do material no galpão. Ele nasce na tela **Almoxarifado → Recebimentos**, no botão **Novo Recebimento**, e pode ser criado de duas formas:

| Forma de recebimento | O que o sistema faz |
|---|---|
| **Pedido de compra** | Você escolhe o pedido numa lista; o sistema carrega **as linhas daquele pedido** com o **saldo que ainda falta receber** de cada material, e você ajusta a quantidade que chegou de verdade. Fornecedor, CNPJ (ou o **CPF**, no fornecedor pessoa física — o campo se chama *CNPJ / CPF do Fornecedor*) e o **valor unitário** vêm do pedido |
| **Nota fiscal (sem pedido)** | Você informa a nota, o fornecedor e digita os itens um a um |

> **O pedido de compra precisa existir no módulo Compras.** A lista da forma *Pedido de compra*
> mostra os pedidos lançados lá — se nenhum pedido tiver sido lançado, a lista aparece **vazia**.
> Quem cria, edita e exclui pedido de compra é o comprador, em **Compras → Pedidos de Compra**:
> **ver a seção 14b**.

**São só essas duas, e o sistema recusa qualquer outra.** A forma de recebimento é um de dois valores — *Nota fiscal* ou *Pedido de compra* — e nada além disso é aceito, nem ao criar o recebimento nem ao preencher os dados fiscais depois. Quem enviar outro valor por fora da tela (uma integração, um script) recebe:

> *"Dados inválidos — tipo_recebimento: forma de recebimento inválida (use NOTA_FISCAL ou PEDIDO_COMPRA)"*

**Cada item exige quantidade numérica maior que zero.** Item sem quantidade, com quantidade zero, negativa ou com texto no lugar do número é recusado, e a recusa nomeia o item e o campo:

> *"Dados inválidos — itens.0.quantidade: quantidade do item deve ser um número maior que zero"*

A mesma regra vale para a quantidade esperada, quando ela é informada: *"quantidade esperada do item deve ser um número maior que zero"*.

Se o pedido informado não existir, o sistema responde *"Pedido de compra não encontrado"*. Um recebimento sem nenhum item é recusado com *"Inclua ao menos um item"*.

### 14.1b A mesma nota do mesmo fornecedor não entra duas vezes

Duas entradas da mesma nota fiscal do mesmo fornecedor significariam o material creditado duas vezes no estoque e duas contas a pagar para a mesma nota. O sistema **recusa** a segunda, e diz **em qual documento** a nota já está:

> *"Nota fiscal 12345 já lançada no recebimento REC-… para este fornecedor"*

A recusa acontece nos **dois** momentos em que uma nota pode ser informada: ao **criar** o recebimento e ao **preencher os dados fiscais** depois. E um documento nunca acusa a si mesmo — salvar os dados fiscais duas vezes com a **própria** nota funciona normalmente.

**Como o sistema decide que é "o mesmo fornecedor".** Ele compara **três** identificações e considera o mesmo fornecedor se **qualquer uma** delas casar:

| Identificação | Como é comparada |
|---|---|
| Fornecedor escolhido no cadastro | pelo próprio registro do fornecedor |
| CNPJ | **só pelos dígitos** — `12.345.678/0001-00` e ` 12345678000100 ` são o mesmo |
| Nome digitado | **ignorando acento, maiúsculas e espaços repetidos** — `José Aços Ltda`, `JOSÉ  AÇOS LTDA` e `Jose Acos Ltda` são o mesmo |

Casar por **qualquer** uma é o que faz a regra valer no caminho real: um documento lançado com o fornecedor escolhido no cadastro (que traz nome **e** CNPJ) e outro com o nome digitado à mão são reconhecidos como o mesmo fornecedor. O número da nota também é comparado ignorando maiúsculas e espaços nas pontas.

**Três situações NÃO são nota repetida, de propósito:**

| Situação | Por que passa |
|---|---|
| Mesma nota, **fornecedores diferentes** | Duas empresas podem emitir nota com o mesmo número |
| Dois recebimentos **sem número de nota**, mesmo fornecedor | Receber por pedido de compra sem nota é legítimo |
| Mesma nota, **fornecedor não identificado** nos dois (sem cadastro, sem CNPJ e sem nome) | Tratar "sem fornecedor" como um fornecedor único juntaria documentos de origens diferentes |
| Mesma nota de um recebimento cujas **entradas foram todas estornadas** (e que não tem item ainda esperando entrar) | É o "lancei errado, estornei, relanço": o documento estornado deixa de ser dono da nota. Com **qualquer** entrada ainda valendo — ou um item ainda por processar —, a recusa continua |

**Relançar deixa duas contas a pagar.** O estorno não cancela a conta a pagar gerada pelo primeiro lançamento; o
relançamento gera outra. Quem relança uma nota precisa avisar o Financeiro para cancelar a primeira.

**Uma consequência que parece erro e não é:** se você **alterar o fornecedor** de um recebimento (ao preencher os dados fiscais) para o mesmo fornecedor de outro documento que já tem aquela nota, a partir dali ele passa a receber a recusa citando o outro documento. É o comportamento correto — os dois passaram a ser a mesma nota do mesmo fornecedor.

**O limite desta regra:** ela consulta e depois grava. Dois lançamentos **exatamente simultâneos** da mesma nota — duas pessoas salvando no mesmo instante — ainda podem passar os dois. O caso do dia a dia (a mesma pessoa lançando duas vezes, ou dois operadores em minutos diferentes) está coberto.

### 14.1c Receber contra um pedido de compra — parcial, saldo e excedente

Quando a forma é **Pedido de compra**, o recebimento deixa de ser uma digitação livre e passa a ser medido contra o pedido.

**O que a tela carrega.** Escolhido o pedido, aparece o bloco **"Itens do pedido"** com uma linha para cada item daquele pedido: o nome e o código do material, o texto **"Saldo pendente: N"** e um campo de quantidade ao lado, já editável.

**Recebimento parcial é o caso normal.** Digite em cada linha **a quantidade que realmente chegou**. Se um material do pedido não veio nesta carga, **deixe o campo vazio** — campo vazio significa *"esta linha não chegou"*, e a linha simplesmente não entra no recebimento. Ela **não** é registrada como zero. O que faltou continua como saldo do pedido e pode ser recebido depois, em outro documento.

**Como o saldo é calculado.** O saldo de um material num pedido é:

> **saldo = quantidade pedida − quantidade já recebida**, somando **todas as linhas daquele material** naquele pedido.

A soma por material é deliberada: um pedido pode ter **duas linhas do mesmo material** (preços ou prazos diferentes), e o que limita o recebimento é o total do material, não cada linha isolada. Por isso, quando você digita quantidade em duas linhas do mesmo material, o sistema **soma as duas** antes de comparar com o saldo — e, se a soma passar, o aviso aparece nas **duas** linhas.

Em quantidade fracionada, a diferença de arredondamento do computador não conta como excedente: um pedido de 0,3 kg
recebido em 0,1 e depois 0,2 aceita a segunda nota (o saldo calculado seria 0,19999… e não 0,2).

**Só o que entra no estoque consome o saldo.** Criar o recebimento **não** muda o saldo do pedido. O pedido só passa a contar quando o material **entra fisicamente no estoque**, o que acontece no **Processar Nota** (ou na aprovação direta do recebimento). Consequências práticas:

- um recebimento criado e ainda não processado **não** reduz o saldo — o pedido continua oferecendo o mesmo saldo até a entrada acontecer;
- processar a mesma nota duas vezes **não** conta duas vezes;
- **estornar** a entrada da nota (6.10) **devolve** o saldo ao pedido — a linha deixa de contar o que foi estornado, e
  a próxima nota daquele material é aceita sem autorização de excedente;
- **dois recebimentos criados contra o mesmo pedido, antes de qualquer um ser processado, são aceitos os dois** — cada um é medido contra o saldo que existia quando foi criado. Quem lança recebimento em duplicata contra o mesmo pedido precisa saber disso.

**O aviso que aparece enquanto você digita.** Passando do saldo, aparece embaixo da linha, em vermelho:

> *"Acima do saldo: 1 a mais que o saldo do pedido (4)"*

É só um aviso — ele não impede de digitar. Quem decide é o servidor, ao salvar.

**O que o sistema recusa, e com que mensagem.**

| Situação | O que acontece |
|---|---|
| Quantidade acima do saldo do material no pedido, **sem autorização** | Recusado: *"Quantidade recebida (5) maior que o saldo do pedido (4) para o material ⟨código⟩ — a autorização de excedente é de Compras ou do Administrador"*. **Nada é gravado**, e o que você digitou continua na tela |
| Marcar a autorização **sem ter a permissão** | Recusado: *"Autorizar recebimento acima do pedido exige a permissão "autorizar_excedente" (seu perfil: ⟨seu perfil⟩)."* |
| Pedido **sem itens lançados** no módulo Compras | A tela informa *"Pedido de compra ⟨número⟩ não tem itens lançados no módulo Compras."* e o botão de salvar fica desabilitado. O que falta é o Compras preencher as linhas do pedido |
| Pedido **já totalmente recebido** | A tela informa *"Este pedido já foi recebido por completo."* e o botão de salvar fica desabilitado |
| Item apontando para a **linha de outro material** do pedido | Recusado: *"Item do pedido #⟨número⟩ não é do material ⟨código⟩"*. Pela tela isso não acontece — ela sempre aponta para a linha certa |
| Pedido informado que **não existe** | Recusado: *"Pedido de compra não encontrado"* |

**Receber acima do pedido, quando é legítimo.** Se o fornecedor mandou mais do que o pedido e a empresa vai aceitar, quem tem **Autorizar recebimento acima do pedido** — **Compras** ou **Administrador** — vê a caixa **"Autorizo o recebimento acima do pedido"** no formulário. Ela **só aparece quando existe de fato uma linha acima do saldo**, e só para quem pode marcá-la. Marcada, o recebimento entra e a trilha de auditoria registra **"Excedente autorizado"**, **uma linha por item** excedente. O **Almoxarife** não vê essa caixa — é por isso que a recusa dele nomeia quem resolve, em vez de mandá-lo marcar algo (ver 5.5).

**O pedido some da lista quando fecha.** A lista da forma *Pedido de compra* mostra os pedidos que **ainda têm saldo a receber** — e também os pedidos que o Compras abriu e ainda **não preencheu** (que aparecem porque existem, mas não podem ser recebidos, conforme a tabela acima). **Pedido totalmente recebido não aparece mais na lista.**

**O preço vem do pedido.** A tela de recebimento por pedido **não pergunta o valor unitário** — preço é informação do pedido, não de quem descarrega a carga. Quando o valor não é informado, o sistema usa o **valor unitário da linha do pedido**, e é esse valor que entra no cálculo do **custo médio** do material na hora da entrada (ver 6.8). Se a nota vier com preço diferente do pedido, quem corrige é a **entrada fiscal**, antes de processar.

**Material que chega fora do pedido.** Um item cujo material **não está** no pedido não tem saldo contra o que ser medido, e por isso **não** é barrado nem avisado. Pela tela isso não se produz — ela oferece apenas as linhas do próprio pedido.

**Duas réguas, dois momentos.** O limite do **saldo do pedido** vale quando o recebimento é **criado**. Já o campo **"Qtd. conferida"** do painel de detalhe (14.2b) compara a contagem física com a **quantidade esperada daquele documento**. São medidas diferentes, em momentos diferentes, e cada uma tem a sua mensagem.

### 14.1d Escolher o fornecedor do recebimento — e o terceiro da remessa

No formulário do recebimento, o campo *"Buscar fornecedor (nome ou CNPJ)..."* procura entre **todos** os fornecedores ativos: depois de
uma pausa na digitação, o seletor ao lado passa a ter os que casam com o texto na razão social, no nome fantasia ou no CNPJ (até 50,
em ordem de razão social); com o campo vazio, os 50 primeiros. A busca ignora os espaços das pontas e as maiúsculas e minúsculas (também
as acentuadas); o acento conta; *%* e *_* valem como texto. Só a resposta da última busca muda o seletor; se a busca falhar, o seletor
fica como estava. Escolher o fornecedor copia o nome e o CNPJ para o recebimento, como antes. A **Nova remessa** a terceiro (seção 17) tem
o mesmo campo — *"Buscar terceiro (nome ou CNPJ)..."* —, e o terceiro já escolhido continua no seletor mesmo que uma busca seguinte não o
traga. Fornecedor inativo não aparece. Trocar o filtro da lista de recebimentos recarrega só a lista; os materiais, os pedidos de compra
pendentes e os fornecedores do formulário são carregados ao abrir a tela.

### 14.1e A OS do recebimento — o material que chega para um trabalho

O formulário do **Novo Recebimento** tem o campo **OS (opcional)**. Ele serve, sobretudo, para o material **do cliente** que chega para
industrialização (16.6): escolhida a OS, tudo o que entra por esse recebimento fica **reservado para a OS** (9.3e).

- **Nota fiscal (sem pedido):** o campo lista as OS **abertas** (as canceladas, concluídas e encerradas não aparecem), cada uma como
  *número — cliente* (ou só o número, se a OS não tem cliente), e a opção **Sem OS**. A lista é carregada ao abrir o formulário; se não
  carregar, o formulário avisa *"Não foi possível carregar as OS abertas — o recebimento pode seguir sem OS."* e o recebimento é registrado
  sem OS. Trocar a forma de recebimento limpa a OS escolhida.
- **Pedido de compra:** a OS é a **do pedido** (14b.2b). O campo mostra a OS do pedido escolhido (ou **Sem OS**) e não deixa trocar. A OS que
  vale é a do pedido **no momento em que a nota é processada** — se o comprador trocar a OS do pedido antes disso, vale a nova.
- A OS se escolhe **só ao registrar** o recebimento; os dados fiscais não a trocam. Ligar, pelos dados fiscais, um pedido de compra a um
  recebimento que tinha OS própria só é aceito se a OS do pedido for a mesma (e aí passa a valer a do pedido); senão: *"A OS do recebimento tem
  de ser a do pedido (⟨número da OS do pedido⟩)"* — ou *"(sem OS)"*, se o pedido não tem OS.
- A lista de recebimentos tem a coluna **OS** e o detalhe, o campo **OS** (*—* sem OS; *OS #⟨n⟩* se a OS foi apagada).

**O dono do material e o cliente da OS.** Material de cliente (2.8) só entra para uma OS **do mesmo cliente**. Num recebimento **sem pedido**
com OS aberta, ao salvar, cada item de material de cliente é conferido — e um item que não casa recusa o recebimento **inteiro**, sem gravar
nada:

> *"Material ⟨código⟩ pertence ao cliente ⟨dono⟩, mas a OS ⟨número⟩ é do cliente ⟨cliente da OS⟩"*
>
> *"Material ⟨código⟩ pertence ao cliente ⟨dono⟩, mas a OS ⟨número⟩ não tem cliente"*

(com vários itens ruins, as frases vêm juntas, separadas por *;*). Material **próprio** entra com a OS de qualquer cliente e com OS sem
cliente. A mesma conferência roda de novo no **Processar Nota** (o proprietário do material pode ter sido trocado entre registrar e
processar), com a frase precedida de *"Nao foi possivel dar entrada no estoque: "*, e nada entra.

Num recebimento **de pedido**, a conferência **não recusa**: o material de cliente cuja OS do pedido é de outro cliente, ou não tem cliente,
**entra normalmente, mas livre** — sem reserva para a OS e sem aviso na tela. Depois de processar uma nota de pedido com material de cliente,
confira em **Reservas** se a reserva da OS apareceu.

**Outras recusas** (para quem registra pela integração, já que a tela só oferece OS abertas): OS que não existe — *"OS #⟨n⟩ não
encontrada"*; OS fechada numa nota sem pedido — *"A OS ⟨número⟩ está ⟨situação⟩ — não aceita entrada nova"*; OS diferente da do pedido —
*"A OS do recebimento tem de ser a do pedido (⟨número⟩)"* (ou *"(sem OS)"*); valor que não é um número de OS — *"Dados inválidos — os_id: OS
inválida"*. A nota de **pedido** cuja OS já fechou não é recusada: entra como estoque (9.3e).

### 14.2 O caminho do recebimento até o estoque

O recebimento percorre quatro etapas, e a tela mostra em qual delas ele está:

```
ALMOXARIFADO  →  COMPRAS  →  FATURAMENTO  →  CONCLUÍDO
```

| Situação | Significado | Botão que avança |
|---|---|---|
| RECEBIDO | Material chegou, ainda não conferido | Iniciar conferência |
| EM_CONFERENCIA | Conferência física em andamento | Finalizar conferência |
| CONFERIDO_ALMOX | Almoxarifado conferiu | Encaminhar para Compras |
| EM_COMPRAS | Compras validando preço/pedido | Encaminhar para Faturamento |
| ENCAMINHADO_FATURAMENTO | Fila do faturamento | Iniciar entrada de NF |
| EM_ENTRADA_NF | Dados fiscais sendo digitados | **Processar Nota — Estoque + Contas a Pagar** |
| PROCESSADO | Estoque creditado e conta a pagar gerada | — (final) |

Tentar pular etapa é recusado com a mensagem nomeando a situação atual — por exemplo *"Não é possível "processar" no status atual (EM_COMPRAS)"*.

**A entrada no estoque acontece em um único momento: no botão "Processar Nota".** Antes dele, o recebimento existe como documento, mas o saldo do material ainda não mudou.

O botão abre a janela **Processar nota fiscal**, com a pergunta *"Processar nota fiscal? Isso dará entrada no estoque e gerará contas a pagar."* e a lista dos itens que vão entrar, cada um com o **endereço de destino** — a regra completa está em 14.3b. **Confirmar** dá a entrada; **Cancelar** fecha sem mexer em nada.

**Quanto entra de cada item.** Entra a quantidade **conferida** (14.2b). Item conferido com **0** — chegou zero — **não**
entra no estoque e não aparece na lista da janela; a nota é processada do mesmo jeito com os outros itens, e a
divergência do item zero continua registrada na não conformidade de quantidade. Item **sem** quantidade conferida
(campo deixado em branco) entra com a quantidade **esperada**.

**Uma nota é processada uma vez só.** Processar de novo uma nota já processada é recusado com *"Nota já processada"*.
E se dois processamentos da mesma nota começarem ao mesmo tempo (dois cliques, duas abas, duas pessoas), o segundo é
recusado com:

> *"Esta nota já está sendo processada"*

— a nota fica *Processado* com **uma** conta a pagar. A trava dura enquanto o processamento roda; se um processamento
for interrompido no meio (queda do servidor), ela se desfaz sozinha em 10 minutos e a nota pode ser processada de
novo — o que já tinha entrado não entra duas vezes.

**Ao terminar de processar, a nota reserva o que chegou para quem esperava** — as requisições que aguardavam o
material ficam com o que entrou livre, na ordem da fila de separação, e passam a *Parcialmente/Totalmente Reservada*
(9.3b). Isso vale para **Processar Nota** e para o **Aprovar** direto; se a reserva falhar, a nota fica processada do
mesmo jeito.

**Depois de processar, dois avisos por e-mail podem sair** — ao solicitante de cada requisição que esperava o material
(dizendo quanto ficou reservado para ela), e o aviso da nota para uma lista; as regras estão em 21c.1.

### 14.2b Conferir a quantidade que chegou

Enquanto o recebimento está com o almoxarifado — situações **RECEBIDO** e **EM_CONFERENCIA** —, cada item do painel de detalhe mostra **duas** quantidades e tem um campo para registrar a contagem física:

- em cima, a quantidade **recebida** (ou a esperada, enquanto ninguém contou);
- embaixo, **"Esperada: N"**;
- e o campo **"Qtd. conferida"**, onde se digita quanto chegou de verdade.

O botão **Salvar Conferência**, no fim do painel, grava as contagens digitadas. Ao terminar, aparece *"Conferência salva"*.

**A divergência aparece na hora de digitar**, embaixo do campo, em vermelho:

> *"Divergência: 13 a menos que o esperado (200)"*

Ela mostra a diferença e a quantidade esperada entre parênteses, e diz *a menos* ou *a mais*. Diferença muito pequena também aparece com precisão — `200,001` contra `200` mostra *"Divergência: 0.001 a mais que o esperado (200)"* — porque o sistema compara os números crus, não o número arredondado que a tela mostraria.

Registrar quantidade diferente da esperada também **dispara o aviso de divergência de recebimento** (21c) e **abre uma não conformidade** (15b), no mesmo instante — vale tanto ao salvar a conferência quanto ao salvar os dados fiscais. É um documento numerado por item divergente, e conferir o mesmo item de novo **atualiza** esse documento em vez de criar outro.

Se a abertura do documento falhar por qualquer motivo, **a conferência é salva do mesmo jeito**: o material chegou, e travar o registro por causa do documento deixaria saldo real fora do sistema. O item continua aparecendo no cartão *"Divergência de recebimento"* da central de alertas, que é exatamente a rede de segurança para esse caso (15b.7).

**Campo vazio não é zero.** Deixar "Qtd. conferida" em branco significa *"não contei este item"*: o sistema preserva a quantidade que já estava gravada e **não** desmarca a conferência que outra pessoa já tenha feito naquele item. Isso importa quando se salva a contagem de um item e os outros ficam em branco — os outros não são zerados nem desmarcados.

**E zero é zero.** Digitar **0** significa *"contei e não chegou nada"*: o item fica com quantidade recebida 0, a
divergência aparece, e no processamento ele **não** entra no estoque (14.2). A mesma régua vale em todo lugar que grava
a quantidade recebida — ao criar o recebimento, ao salvar a conferência e ao salvar os dados fiscais: em branco ou só
espaços é "não informado"; um número (inclusive escrito como texto, *" 4 "*) é gravado como número; qualquer outra coisa
é recusada antes de gravar nada:

> *"quantidade_recebida deve ser um número"*

**O campo só existe nessas duas situações.** Depois que o documento sai do almoxarifado, a quantidade já é base de custo médio e de conta a pagar, e corrigi-la pelo painel seria mexer no passado sem deixar rastro.

**Depois que o recebimento deu entrada no estoque, a conferência não o muda mais** — nem a quantidade, nem a situação. Vale também para quem chama a conferência por integração, sem a tela. Com o recebimento **PROCESSADO** ou **APROVADO**, ou com qualquer item que já entrou (a nota que entrou em parte), a conferência é recusada antes de gravar qualquer coisa:

> *"Recebimento já deu entrada no estoque — a conferência não pode mais mudar quantidade nem situação; se a contagem estava errada, corrija o estoque por um ajuste (perfil Administrador ou Almoxarife do almoxarifado)"*

As outras regras da conferência, na ordem em que o sistema as confere:

- **A conferência não aprova.** A situação *Aprovado* é a que a aprovação grava depois de dar entrada no estoque; pedida pela conferência, é recusada: *"A conferência não aprova o recebimento — a entrada no estoque é pelo "Aprovar" ou pelo "Processar Nota""*. Os outros resultados da conferência — *Reprovado*, *Parcialmente aprovado*, *Bloqueado* — continuam, e de qualquer um deles se volta a *Em conferência*.
- **Recebimento que não existe:** *"Recebimento não encontrado"*.
- **Durante o processamento da nota** (o *Processar Nota* ou o *Aprovar* em andamento, por até 10 minutos): *"Esta nota já está sendo processada"*.
- **A situação só muda enquanto o recebimento está na conferência** (*Recebido*, *Em conferência*, *Conferido — Almoxarifado*, *Reprovado*, *Parcialmente aprovado*, *Bloqueado*). Depois que ele seguiu para Compras ou Faturamento: *"A conferência já foi encerrada (situação atual: ⟨situação⟩) — a situação segue pelo fluxo do recebimento"*. A quantidade, sem mexer na situação, continua aceita até a entrada.
- Se o processamento começa enquanto a conferência está sendo gravada, o item que ainda não foi gravado recusa com uma dessas frases — ou com *"O recebimento mudou de situação enquanto a conferência era salva — recarregue e confira de novo"* — e os itens gravados antes ficam (com o aviso e a não conformidade deles).

**Nos dados fiscais, o item que já entrou só aceita o que já tem.** O modal da nota reenvia todos os campos de todos os itens; para o item que já está no estoque (a nota que entrou em parte — o *Processar Nota* falhou no meio), mandar outra quantidade, outro lote, outra validade, fabricação ou corrida, outras séries, outro valor unitário ou outro total é recusado **antes de gravar** — nada da nota é salvo naquele clique:

- a quantidade: *"Item já deu entrada no estoque — a quantidade dele não muda mais; se a contagem estava errada, corrija o estoque por um ajuste (perfil Administrador ou Almoxarife do almoxarifado)"*;
- o lote e as séries: *"Item já deu entrada no estoque — o lote e as séries dele ficaram registrados no estoque com o que a nota tinha na entrada e não mudam mais pela nota; para corrigir o estoque, o Administrador do almoxarifado estorna a entrada e dá a entrada de novo (o documento da nota continua como entrou, e o pedido de compra e a reserva de quem esperava voltam a esperar)"*;
- o valor unitário e o total: *"Item já deu entrada no estoque — o valor unitário e o total dele não mudam mais: a entrada no estoque já foi feita com o valor que a nota tinha"*.

A verificação é feita item a item, na ordem da nota, e dentro do item nesta ordem: quantidade, lote e séries, valores. O reenvio do **mesmo** valor passa — com espaços a mais, a data com hora ou escrita como DD/MM/AAAA, as séries em outra ordem ou com linhas em branco; um unitário ou total 0 ou vazio vale "não informado" e não muda nada. O ICMS, o IPI e a redução do ICMS do item que entrou continuam editáveis. No painel do recebimento, os campos *Vlr. unit.*, *Lote*, *Validade*, *Fabricação*, *Corrida* e *Séries* do item que entrou aparecem desabilitados, com a frase *"Já deu entrada no estoque — lote, séries e valor unitário não mudam mais por aqui."*; quando o *Processar Nota* falha no meio, o painel passa a mostrar assim os itens que acabaram de entrar, sem apagar o que foi digitado e não salvo nos outros. Os itens que não entraram continuam editáveis. Corrigir o **estoque** de um lote ou de séries que entraram errados é estornar a entrada no livro de Movimentações e dar uma nova **Entrada** com os certos — só o perfil Administrador do almoxarifado tem os dois gestos (o estorno é do Administrador e do Gestor; a Entrada, do Administrador e do Almoxarife). Numa nota contra pedido de compra, o estorno devolve ao pedido o que tinha entrado (e reabre o pedido que o recebimento fechou) e solta a reserva de quem esperava o material, e o documento da nota continua com o que entrou. Não há gesto que corrija o custo de uma entrada feita com valor errado: o estorno não desfaz o custo médio. Salvar os dados fiscais **com itens** durante o processamento da nota é recusado com *"Esta nota já está sendo processada"*; salvar só o cabeçalho continua aceito.

#### Receber mais do que o esperado exige autorização

Quantidade recebida **acima** da esperada é recusada, e a recusa vale em **qualquer momento em que a quantidade recebida é informada** — ao criar o recebimento, ao salvar a conferência e ao salvar os dados fiscais:

> *"Quantidade recebida (12) maior que a esperada (10) no item #11 — a autorização de excedente é de Compras ou do Administrador"*

A autorização é de **Administrador** e **Compras**. Quem tem essa permissão vê, no painel, a caixa:

> **"Autorizo o recebimento acima do pedido"**

Ela aparece **somente** quando existe de fato um item acima do esperado, e **somente** para quem pode marcá-la — quem não tem a permissão não vê controle nenhum, e é por isso que a mensagem de recusa nomeia **quem resolve** em vez de mandar marcar uma caixa. Marcada, o salvamento é aceito e o sistema escreve na trilha de auditoria o evento **"Excedente autorizado"**, **uma linha por item** excedente, com quem autorizou.

Quem envia a autorização sem ter a permissão (possível por fora da tela) recebe:

> *"Autorizar recebimento acima do pedido exige a permissão "autorizar_excedente" (seu perfil: ALMOXARIFE)."*

**O Almoxarife recebe material mas não autoriza o próprio excedente** — mesmo critério das duas assinaturas de sucateamento (seção 20): quem executa não é quem aprova a exceção.

**Como a regra decide, com precisão.** A recusa acontece quando **as duas** condições valem ao mesmo tempo:

```
quantidade recebida > quantidade esperada
        E
quantidade recebida > quantidade recebida já gravada no item
```

A segunda condição é o que faz a autorização valer **uma vez**: depois de autorizado, reenviar a **mesma** quantidade — ao preencher os dados fiscais, ao salvar a conferência de outro item, ao reabrir o painel — não é um ato novo de autorização, não pede a caixa de novo e **não** gera outra linha de auditoria. **Baixar** a quantidade também nunca pede autorização. Só **aumentar** sobre o que já está registrado pede.

**A recusa recusa o salvamento inteiro, não apenas o item problemático**, e nomeia **só o primeiro** item acima do esperado. Se a nota tiver dois itens excedentes, corrigir o primeiro e salvar de novo pode trazer a recusa do segundo. A trilha, ao contrário, escreve uma linha por item — cada uma **depois** de gravada a quantidade daquele item, de modo que nunca há linha de autorização para uma quantidade que não foi gravada.

**O que esta autorização NÃO mede:** ela compara a quantidade com a **esperada daquele item, naquele recebimento** — não com o saldo do pedido de compra. Um pedido de 10 unidades pode receber 25 em três recebimentos diferentes, cada um dentro do esperado do próprio documento.

### 14.3 O que é obrigatório para processar

O sistema só dá entrada quando os dados fiscais estão completos. Faltando qualquer um, ele recusa com *"Preencha antes de processar: …"* listando **todos** os que faltam de uma vez:

- número da nota fiscal;
- fornecedor (CNPJ ou nome);
- data de emissão da nota;
- data de entrada da nota;
- valor total da nota (tem de ser maior que zero).

Além disso, antes de mover qualquer saldo, o sistema verifica **item por item**:

| Verificação | Mensagem quando falha |
|---|---|
| Material precisa estar ativo | *"…: material inativo nao pode ser movimentado"* |
| Material de cliente exige número de documento | *"…: material do cliente ⟨razão social⟩ exige numero de documento (nota de remessa) para dar entrada"* |
| Material com controle de lote exige o campo Lote | *"…: preencha o campo Lote (o material tem controle por lote)"* |
| Material com controle de série exige um número de série por unidade | *"…: informe 10 serie(s) — recebidas 7"* |
| Material com controle de série não aceita quantidade quebrada | *"…: quantidade fracionaria com controle de serie"* |
| Localização de destino tem de aceitar aquele material | a razão específica da localização (3.4) |

Quando uma localização de destino é informada para a nota inteira (pela integração), ela é conferida **uma vez**, antes dos itens: tem de existir e estar ativa — *"Nao foi possivel dar entrada no estoque: Localização A-01 está inativa"*. O destino escolhido **para um item** (14.3b) é conferido junto com os outros problemas daquele item — existir, estar ativo e aceitar o material — e entra na mesma lista: *"Nao foi possivel dar entrada no estoque: ⟨MAT-1⟩: Localização ⟨X⟩ está inativa; ⟨MAT-2⟩: Localização ⟨Y⟩ está bloqueada"*.

 **Nenhum item entra enquanto houver um item com problema** — a nota é recusada inteira, você acerta e reprocessa. Isso evita o pior cenário do galpão: metade da nota no estoque e ninguém sabendo qual metade.

> **Atenção operacional:** lote e séries são lidos **do que está salvo**, não do que está digitado na tela. Preencha lote/séries e clique em **Salvar Dados Fiscais** antes de **Processar Nota**.

### 14.3b Onde cada item entra — o destino por item

Na janela **Processar nota fiscal**, cada item tem um seletor de **Destino**. A primeira opção é **"Padrão do
material"**, e é com ela que a janela abre: quem não mexer em nada processa a nota mandando cada item para o endereço
padrão do seu material — ou para "sem endereço", se o material não tiver padrão.

**Quais itens aparecem.** Só os que **vão entrar agora**: quantidade maior que zero — a **recebida**, ou a
**esperada** quando a recebida está em zero — e que ainda não entraram numa tentativa anterior (14.4). Se não sobrar
nenhum, a janela diz *"Nenhum item com quantidade a dar entrada."*

**Quais endereços são oferecidos.** Os **ativos**, menos os **bloqueados** e menos os que têm **sub-endereços** (um
endereço "pai" não aparece no Mapa como ocupado, então o que fosse guardado nele ficaria invisível). A lista não
distingue endereços de um almoxarifado desativado.

**Como o sistema decide o endereço de cada item**, nesta ordem:

1. o destino escolhido **para aquele item**;
2. senão, o destino informado **para a nota inteira** (só pela integração);
3. senão, o **endereço padrão** do material;
4. senão, "sem endereço".

**O aviso sobre o padrão.** Enquanto um item está em "Padrão do material", a janela avisa quando o padrão não serve:

| O que a janela diz | Quando |
|---|---|
| *"A localização padrão ⟨código⟩ não recebe este material (⟨motivo⟩) — escolha um destino."* | o padrão está bloqueado ou não aceita o tipo do material — a nota seria recusada |
| *"A localização padrão ⟨código⟩ está inativa — escolha um destino."* | o padrão está desativado — o material entraria num endereço que o Mapa não mostra |
| *"Sem localização padrão — o saldo entra sem endereço."* | o material não tem padrão |

Escolher um endereço para o item tira o aviso.

**Quando algo é recusado, a nota inteira é recusada** (14.3), a mensagem aparece **dentro da janela** e as escolhas
ficam como estavam: corrija o destino que a mensagem aponta e clique **Confirmar** de novo. Se a lista de endereços não
puder ser carregada, a janela avisa *"Não foi possível carregar as localizações — os itens entram na padrão do
material."* e processa assim mesmo.

**O endereço de entrada fica registrado no item.** É ele que a devolução ao fornecedor usa para saber de onde tirar a
peça reprovada (15b.4-ter).

**Quarentena não é um endereço.** O material retido para inspeção (14.6) é uma quantidade do material, não de um
endereço. Escolher como destino uma área chamada "Quarentena" guarda o material lá; depois da liberação ele **não se
move sozinho** — leve-o ao endereço definitivo por **Transferência** (11).

**Pela integração**, o destino por item vai em `destinos` — uma lista de pares item/endereço — no processamento, no
avanço de etapa para processar e na aprovação direta. Recusas, antes de qualquer item entrar:

| Mensagem | Quando |
|---|---|
| *"Destinos inválidos"* | não é uma lista, ou uma posição dela não é um par item/endereço |
| *"Item ⟨id⟩ não pertence a este recebimento"* | o item não é desta nota (inclusive um identificador que não é número) |
| *"Destino inválido para o item ⟨id⟩"* | o endereço não é um número inteiro positivo |
| *"Item ⟨id⟩ repetido nos destinos"* | o mesmo item aparece duas vezes |

O destino de um item que não vai entrar (quantidade zero ou já entrado) é **ignorado**, sem ser conferido: o item fica
onde entrou.

### 14.4 A mesma nota não duplica estoque — nem no mesmo documento, nem entre documentos

São **duas** proteções diferentes, nas duas formas de a mesma nota entrar duas vezes.

**1. Dentro do mesmo recebimento: o carimbo por item.** Cada item da nota é "carimbado" no momento exato em que entra no estoque. Quando você processa a nota de novo — por dois cliques seguidos, por recarregar a tela, ou porque a primeira tentativa parou no meio — o sistema **pula os itens que já foram carimbados** e só trabalha nos que faltam.

| Cenário | Resultado |
|---|---|
| Nota com item A (10 un) e item B; A entra, B falha | A fica com 10. Você acerta B e reprocessa |
| Reprocessamento depois de acertar B | A **continua com 10** (não vira 20); B entra agora |
| Clicar duas vezes em "Processar Nota" | Uma entrada só |
| Nota já concluída | *"Nota já processada"* |

O carimbo só é devolvido quando **nada** chegou a entrar naquele item. Depois que o saldo foi creditado, o carimbo fica — creditar duas vezes é um engano que não tem como ser desfeito sem rastro, e o sistema prefere recusar a repetir.

**2. Entre documentos diferentes: a mesma nota do mesmo fornecedor não é lançada duas vezes.** O carimbo acima protege o documento contra si mesmo, e nada mais — dois recebimentos *diferentes* com a mesma nota seriam duas entradas legítimas aos olhos dele. É a regra de **14.1b** que fecha esse caminho: a segunda tentativa é recusada com *"Nota fiscal ⟨número⟩ já lançada no recebimento REC-… para este fornecedor"*, tanto ao criar o recebimento como ao preencher os dados fiscais, e o sistema reconhece o mesmo fornecedor pelo cadastro, pelo CNPJ só-dígitos ou pelo nome ignorando acento.

**O que essa segunda proteção NÃO faz:** ela impede lançamentos **novos**; ela não corrige nota repetida que já esteja no sistema de antes. Se houver suspeita de que a mesma nota entrou duas vezes no passado, o saldo daquele material precisa ser conferido por inventário (seção 13) e corrigido por ajuste (6.2), com o motivo registrado.

### 14.5 O que a entrada cria junto com o saldo

Ao processar a nota, além de somar a quantidade ao saldo do material, o sistema:

- **cria o lote** quando o campo Lote foi preenchido, herdando da nota o fornecedor, a corrida, a data de fabricação, a validade e o número da nota fiscal; num lote que já existe, a validade dele é mantida (ou preenchida, se ele não tinha), com aviso — 4.3d;
- **cria os números de série** informados, cada um vinculado ao lote e à localização de entrada;
- **alimenta o custo médio** do material com o valor unitário do item da nota (fórmula em 21.2) — quando a nota traz valor. Nota sem valor (conserto, amostra, brinde, material de cliente) entra normalmente e **não mexe no custo**;
- **gera a conta a pagar** com a descrição "NF ⟨número⟩/⟨série⟩ — ⟨número do recebimento⟩";
- **grava tudo no livro de movimentações**, com o número do recebimento como documento vinculado.

**Material que exige certificado do fornecedor** entra normalmente no estoque, mas com o **lote bloqueado** até o certificado ser anexado — a regra completa está em 4.6. Mesma lógica de todo o módulo: o que está no galpão é registrado; o que se pode fazer com ele é que é controlado.

### 14.6 Item que exige inspeção entra retido — não é barrado

Material marcado como **crítico** no cadastro, com a configuração "Exigir inspeção para materiais críticos no recebimento" ligada, **entra no estoque normalmente** e, na mesma operação do recebimento, é **retido para inspeção**.

Isso é deliberado: o material está fisicamente no galpão desde que o caminhão descarregou. Negar a entrada faria o sistema afirmar que não existe algo que existe, e a inspeção passaria a decidir sobre um saldo que ainda não tinha entrado.

O efeito prático:

| | Antes da inspeção | Depois de aprovado |
|---|---|---|
| Aparece no estoque físico | Sim | Sim |
| Conta no valor do estoque | Sim | Sim |
| Entra na contagem de inventário | Sim | Sim |
| **Pode sair, ser reservado ou requisitado** | **Não** | Sim |
| Aparece na fila de Inspeções Pendentes | Sim | Não |

O item retido aparece na tela **Inspeções Pendentes** com a quantidade retida, o recebimento de origem, a nota fiscal e **há quantos dias está esperando**.

**A entrada e a retenção são dois lançamentos seguidos da mesma operação.** As aprovações de requisição, a saída avulsa e a reserva manual do mesmo material esperam a operação inteira (9.3d): nenhuma delas cai entre os dois lançamentos nem usa a quantidade que em seguida fica retida. Se, mesmo assim, um material crítico aparecer com disponível **negativo**, confira com a Qualidade antes de decidir a inspeção dele: aprovar esses itens libera um saldo que pode já ter saído da prateleira.

### 14.7 Anexos do recebimento

O painel de detalhe do recebimento termina com o bloco **Anexos**. É onde fica a **nota fiscal digitalizada**, o boleto e o certificado que veio com a carga.

O momento natural de usar é o do próprio registro: ao salvar um recebimento novo, o sistema **já abre o detalhe dele** — a nota ainda está na mão de quem recebeu, e o anexo entra sem trocar de tela. Trocar de recebimento na lista troca os anexos mostrados: o bloco sempre mostra os documentos do recebimento que está aberto no painel.

As regras de formato, tamanho, permissão e registro de download estão em **15.2.4**.

### 14.8 Quando a tela não consegue carregar — e por que a diferença importa

A tela de Recebimentos distingue, na cara, **"não existe nenhum"** de **"não consegui perguntar"**. São duas situações diferentes e duas telas diferentes, e confundi-las é o que leva alguém a lançar duas vezes a mesma nota fiscal.

| O que a tela mostra | O que significa | O que fazer |
|---|---|---|
| *"Nenhum recebimento registrado"*, com o botão **Registrar primeiro recebimento** | A consulta funcionou e **não há recebimento nenhum** cadastrado | Registrar |
| *"Não foi possível carregar os recebimentos."*, o motivo em letra menor e o botão **Tentar de novo** | A consulta **falhou** — servidor indisponível, rede caindo ou sessão expirada. **Nada se sabe** sobre o que existe ou não | Clicar em **Tentar de novo**. Se insistir, recarregar a tela: a sessão pode ter expirado |

**Nunca conclua que um recebimento não foi lançado a partir de uma lista que falhou.** Quando a carga falha, a lista **fica vazia de propósito**: o sistema prefere não mostrar nada a mostrar uma posição antiga passando por atual. O botão de atualizar da tela (a dica dele é *"Atualizar lista"*) tenta de novo a qualquer momento.

**No cadastro de um recebimento por nota fiscal**, a lista de materiais disponíveis para escolha é carregada junto com o formulário. Se essa carga falhar, aparece *"Não foi possível carregar a lista de materiais."* com um **Tentar de novo**, ao lado do campo de busca de material. **Isso avisa, não bloqueia:** o formulário continua utilizável e um recebimento **por pedido de compra** — em que os itens vêm do próprio pedido — pode ser registrado normalmente. O que não dá é digitar item à mão sem a lista, porque é dela que sai o material escolhido.

**Ao trocar de recebimento no painel de detalhe**, o painel **esvazia** enquanto o novo carrega: o número no alto fica como **"..."** e o corpo mostra o aviso de carregamento. Ele nunca mostra os dados de um recebimento com o número de outro. E se você clicar em dois recebimentos em sequência rápida, **vale o último clique** — a resposta atrasada do anterior é descartada, mesmo que chegue depois.

---

## 14b. Pedido de compra

O pedido de compra é o documento do comprador: ele diz **o que** a empresa pediu, **de quem** e **por
quanto**. É contra ele que o almoxarifado recebe (seção 14), e é ele que fecha a solicitação nascida
da Reposição (seção 21b). A tela é **Compras → Pedidos de Compra**. Um pedido nasce de três
maneiras: digitado nesta tela (14b.2), gerado de uma solicitação da Reposição (21b) ou gerado de
uma **cotação** com um clique (14c.9) — nos três casos ele é o mesmo documento, com as mesmas regras.

### 14b.1 A lista de pedidos

A aba mostra, por pedido: **Número**, **Fornecedor**, **Valor Total**, **Data Pedido**, **Previsão
Entrega**, **Status**, **OS** (o número da OS para a qual o pedido foi feito, ou `-` no pedido para estoque — 14b.2b) e os botões de
**editar** e **excluir**. O **Exportar Excel** traz a mesma coluna **OS**. Há busca por número do pedido ou razão
social do fornecedor, filtro por status, a caixa **"Só atrasados"** e o botão **Exportar Excel**. Sem
nenhum pedido cadastrado — e também quando um filtro não deixa nenhuma linha —, a lista mostra
*"Nenhum pedido encontrado"*.

Na coluna **Previsão Entrega**, o pedido em atraso mostra, ao lado da data, um selo vermelho com o
tamanho do atraso (14b.1b).

**As datas são mostradas exatamente como estão gravadas no pedido**, sem conversão de fuso: um pedido
com previsão `2026-09-16` aparece como **16/09/2026** em qualquer horário e em qualquer máquina.

**A lista não mostra quanto do pedido já chegou.** Quantidade pedida, quantidade recebida, saldo
pendente e a situação do recebimento (**ABERTO / PARCIAL / RECEBIDO**) são calculados pelo sistema,
mas aparecem **linha a linha no formulário de recebimento** (14.1c), não aqui. O **Status** desta
lista é outra coisa: é a declaração do comprador sobre o andamento do pedido.

### 14b.1b Atraso — quando o sistema marca um pedido como atrasado

Um pedido está **atrasado** quando as duas condições valem ao mesmo tempo:

1. a **Previsão de entrega** está preenchida e é **anterior a hoje**; e
2. o **Status** do pedido **não** é *Recebido*, *Cancelado* nem *Rejeitado*.

Os **dias de atraso** são a diferença, em dias inteiros, entre hoje e a previsão: previsão de ontem =
**1**; previsão de três dias atrás = **3**.

**O "hoje" é o dia do calendário de Brasília** (fuso *America/Sao_Paulo*), calculado
independentemente do relógio da máquina em que o sistema roda. Isso importa porque o servidor pode
estar configurado em horário universal, que está três horas à frente — sem essa regra, às 21h de
Brasília o sistema já acharia que é o dia seguinte e acusaria atraso em pedido que vence hoje.

**O que nunca atrasa, e por quê:**

| Situação | Por quê |
|---|---|
| Pedido **sem** previsão de entrega | O campo é opcional; sem promessa não há promessa quebrada |
| Previsão **igual a hoje** | *Vence hoje* não está atrasado — o fornecedor tem o dia inteiro. O selo aparece a partir de amanhã |
| Status *Recebido*, *Cancelado* ou *Rejeitado* | São os desfechos em que a cobrança não faz mais sentido |

Os outros quatro status — *Pendente* (o padrão), *Aprovado*, *Em Análise* e *Enviado* — **atrasam**.

**O atraso não é gravado em lugar nenhum.** Ele é calculado toda vez que a lista é lida: mudar a
previsão de entrega ou o status faz o selo aparecer ou sumir **imediatamente**, sem nenhuma rotina
intermediária e sem nada a reprocessar.

**Na tela.** Na coluna *Previsão Entrega*, ao lado da data, aparece o selo vermelho com o texto
**"Atrasado há 1 dia"** (um dia) ou **"Atrasado há 3 dias"** (dois ou mais).

**O filtro.** A caixa **"Só atrasados"**, na barra de filtros, deixa na lista apenas os pedidos
atrasados. Ela **combina** com a busca e com o filtro de status — dá para pedir os atrasados de um
fornecedor com um status específico — e vale também para o **Exportar Excel**, que sai com o que
está na tela. A caixa existe apenas na aba **Pedidos de Compra**; nas abas Fornecedores e Cotações
ela não aparece.

**No Excel.** A exportação traz duas colunas sobre isto (14b.7): **Atrasado**, com *Sim* ou *Não*, e
**Dias de atraso**, com o número — **vazio**, nunca zero, quando o pedido está no prazo.

**E o sistema avisa por e-mail.** O pedido atrasado gera um aviso na varredura diária de alertas,
descrito na seção 21c-bis.

> **Receber o material POR INTEIRO tira o pedido da lista de atrasados, automaticamente.** Quando a
> última remessa chega e o processamento da nota faz a quantidade recebida alcançar a quantidade
> pedida, o sistema grava **Status: Recebido** no pedido sozinho, e o selo de atraso cai junto —
> ninguém precisa lembrar de mudar o status à mão.
>
> A régua é **por material**: o pedido fecha quando, para **cada material** dele, o que entrou
> fisicamente no estoque por aquele pedido **≥** o que o pedido pediu daquele material (somando as
> linhas do mesmo material), contando só as linhas que têm material do cadastro (linha de frete ou
> serviço, sem material, não entra na conta). Chegar **mais** do que o pedido pediu de um material
> também conta como completo **para aquele material** — mas o que chegou a mais de um material **não
> paga** o que faltou de outro: um pedido de 10 A + 10 B que recebeu 25 de A e nada de B **não** fecha.
> Diferença de arredondamento de quantidade fracionada não impede o fechamento.
>
> **O que o automático NÃO faz** (e por isso o caminho manual da seção 14b.4b continua existindo):
> - **recebimento parcial não fecha nada** — enquanto faltar material, o pedido segue em aberto e
>   atrasado, e é isso que o alerta *"Pedido de compra recebido parcialmente"* (21c-bis) avisa;
> - **devolução ao fornecedor e sucata não reabrem o pedido**: o material entrou e saiu por decisão de
>   qualidade; se o fornecedor vai repor, quem reabre é o comprador, por 14b.4b. Já o **estorno** da
>   entrada da nota **reabre** o pedido que o fechamento automático tinha fechado (6.10);
> - **ele não mexe em pedido Cancelado nem Rejeitado**: se a nota chegar num pedido que você cancelou,
>   o material entra no estoque (ele está fisicamente no galpão) mas o status fica como você deixou.
>
> Toda mudança automática fica registrada na **trilha de auditoria** como *"Fechamento automático do
> pedido"*, com o nome de quem processou a nota — é onde você descobre por que um pedido seu mudou de
> status sem você ter tocado nele. A reabertura pelo estorno aparece como *"Reabertura automática do
> pedido"*, e o desconto da linha como *"Recebido do pedido estornado"*.

### 14b.2 Criar um pedido

**Compras → Pedidos de Compra → Novo Pedido** abre a tela **"Novo pedido de compra"**, com:

| Campo | O que é |
|---|---|
| **Fornecedor** | Obrigatório. Lista de razões sociais cadastradas; o padrão é *"Selecione o fornecedor"* |
| **Data do pedido** | Calendário, já preenchido com a data corrente |
| **Previsão de entrega** | Calendário, opcional |
| **Status** | *Pendente, Aprovado, Rejeitado, Em Análise, Enviado, Recebido, Cancelado* — o padrão é *Pendente* |
| **OS** | Opcional. *Estoque (sem OS)* (o padrão) ou a ordem de serviço para a qual a compra é feita — 14b.2b |
| **Observações** | Texto livre |
| **Itens do pedido** | Um ou mais materiais, cada um com **Quantidade** e **Valor unitário** |

**O número do pedido não é digitado: o sistema o gera.** A tela diz
*"O número do pedido é gerado pelo sistema."*, e ao abrir um pedido existente para editar diz
*"o número não é editável."*. O número segue o padrão dos documentos do sistema (seção 1.1) e é
garantidamente único, mesmo que duas pessoas salvem ao mesmo tempo.

**Os itens entram pela busca de material.** No campo *"Buscar material por código ou descrição..."*,
digite parte do código ou da descrição e clique em **Buscar material**; a tabela de resultados traz
**Código, Descrição e Unidade**, e o botão **+** (*"Adicionar ao pedido"*) põe o material na tabela
de itens. A busca traz no máximo **50** materiais **ativos** por vez — busca mais específica, lista
mais curta. Sem nenhum item, a tabela mostra *"Nenhum item adicionado"*.

O item entra com o **NCM** e o **peso unitário** do cadastro do material já preenchidos nos "detalhes" do item (IPI, NCM, peso e
observação); dá para mudar no pedido. O campo de NCM do pedido aceita até 10 caracteres: se o NCM do material for maior, o campo fica vazio
e o sistema grava o do material ao salvar. Quando o campo está vazio, a dica *"o do cadastro do material"* lembra isso. O pedido aberto pela
**Reposição** (21b.3d) também entra com o NCM e o peso do material; se o material não for achado pelo código, eles ficam vazios e o
sistema os completa ao salvar.

**A OS de cada item.** Cada item tem a coluna **OS** (opcional, até 60 caracteres): a OS que justifica a compra daquele item, digitada
ou escolhida entre as OS cadastradas que o campo sugere. Itens do mesmo pedido podem ter OS diferentes. Ela sai no documento (coluna
**OS**, só quando algum item tem), no Exportar Excel (coluna *OS do item*) e a busca da lista acha por ela. É **só justificativa**: não
separa material para OS nenhuma no recebimento — a OS de verdade é dada na liberação do material. Mais de 60 caracteres: *"OS do item: no
máximo 60 caracteres."*. Na importação por planilha, a coluna *OS do item* (ou *OS*, numa planilha de fora) vira a OS do item.

**O total é do sistema, não seu.** Cada linha mostra o **Subtotal** (`quantidade × valor unitário`) e
embaixo da tabela aparece **"Total: R$ …"**, que é a soma dos subtotais. Não existe campo de valor
total para digitar: o valor gravado é sempre o derivado dos itens.

> **Item sem preço é aceito — e a tela avisa o que você está deixando de acontecer:**
> *"Sem preço o custo médio do material não é alimentado no recebimento."*
>
> A razão é a da seção 6.8: quando o recebimento é feito contra o pedido, o valor unitário da
> **linha do pedido** é o que entra no cálculo do custo médio do material. Linha com preço **zero**
> não alimenta esse cálculo. Pedido aberto antes de fechar a cotação é caso legítimo — o aviso
> existe para a decisão ser sua, não do sistema.

Salvo o pedido, a tela volta para a lista e o número gerado aparece na mensagem de sucesso.

### 14b.2b Pedido para uma OS

Quando a compra é para atender uma ordem de serviço, o comprador escolhe a OS no campo **OS** do pedido. **Para a reserva, um pedido é de uma OS
ou é de estoque**: é a OS do cabeçalho que separa o material que chega. Itens com OS diferentes só se registram como justificativa, na
coluna OS de cada item (14b.2), que não reserva nada. Pedido com *Estoque (sem OS)* é o
pedido comum, sem nenhuma diferença.

**Quais OS aparecem.** O campo lista as OS **abertas** — todas menos as de status *cancelado*, *cancelada*, *concluido*, *concluida* ou
*encerrada* (sem diferença de maiúscula ou espaço) —, as 300 mais recentes, cada uma como *número — cliente*. Ao editar um pedido que já tem
uma OS, essa OS aparece no campo mesmo que tenha sido fechada depois ou seja mais antiga que as 300. Se a lista não puder ser carregada, a
tela avisa *"Não foi possível carregar as OS — o pedido pode ser salvo para estoque."* e o pedido pode ser salvo sem OS.

**Colocar, trocar ou tirar a OS** é pelo **editar** do pedido, com as mesmas regras do resto do pedido: só quem tem o módulo **Compras** (e
os administradores) e só **enquanto o pedido não teve recebimento** (14b.4) — depois disso o campo **OS** fica travado como os outros. Voltar
o campo para *Estoque (sem OS)* e salvar tira a OS do pedido. Salvar o pedido mantendo a OS que ele já tem é sempre aceito, mesmo que essa OS
tenha sido fechada ou apagada depois; o que é recusado é **escolher** uma OS fechada.

**O número da OS é o de agora.** A lista, o pedido aberto e o documento impresso mostram o número **atual** da OS (se a OS for renumerada,
o pedido mostra o número novo); se a OS não existir mais, aparece *OS #⟨número interno⟩*. O documento/PDF do pedido traz a linha
*OS: ⟨número⟩* no cabeçalho; o pedido de estoque não traz linha nenhuma.

**O que acontece com o material.** Quando a nota de um pedido com OS entra no estoque, o que entrou fica **reservado para a OS** — só a
requisição daquela OS o leva —, e se a OS for cancelada ou concluída, o material volta ao estoque comum (9.3e).

**OS que não está cadastrada.** No campo **OS**, a opção **OS não cadastrada — digitar** abre um campo de texto (até 60 caracteres) para
o número da OS como ele é conhecido. A OS digitada aparece na lista (coluna **OS**), é achada pela busca da lista, sai no Exportar Excel e
no documento (*OS: ⟨texto⟩*). Ela é **só texto**: o pedido continua sendo, para o estoque, um pedido de **estoque** — o material que chega
**não** fica reservado para OS nenhuma, a OS digitada não aparece no recebimento e não conta para o encerramento nem para a exclusão de
nenhuma OS. Trocar para uma OS da lista (ou para *Estoque (sem OS)*) apaga o texto.

**Pedidos que nascem de outro lugar.** O pedido gerado de uma cotação (14c.9) ou de uma solicitação da Reposição (21b.3d) nasce **sem**
OS, e a importação por planilha (14b.6) não lê OS: para vincular, edite o pedido antes do primeiro recebimento.

### 14b.3 O que o sistema recusa, e com que mensagem

| Situação | O que acontece |
|---|---|
| Salvar **sem nenhum item** | A tela recusa antes mesmo de chamar o servidor: *"Inclua ao menos um item no pedido de compra"* |
| Salvar **sem fornecedor** | *"Dados inválidos — fornecedor_id: fornecedor do pedido é obrigatório"* |
| Item **sem material** | *"material do item é obrigatório"* |
| OS digitada com mais de 60 caracteres | *"OS digitada: no máximo 60 caracteres."* |
| OS da lista **e** OS digitada no mesmo pedido (só por outro caminho; a tela troca uma pela outra) | *"Escolha a OS da lista ou digite, não os dois."* |
| OS digitada que não é texto (idem) | *"OS digitada inválida."* |
| Quantidade **zero, negativa ou não numérica** | *"quantidade do item do pedido deve ser um número maior que zero"* |
| Valor unitário **negativo** | *"valor unitário do item não pode ser negativo"* |
| **Status** fora dos sete valores | *"status do pedido inválido (use pendente, aprovado, rejeitado, em_analise, enviado, recebido ou cancelado)"* |
| **Data do pedido** que não seja uma data | *"data do pedido inválida (use AAAA-MM-DD)"* |
| **Previsão de entrega** que não seja uma data | *"previsão de entrega inválida (use AAAA-MM-DD)"* |
| Fornecedor que **não existe** | *"Fornecedor não encontrado"* — e **nada** é gravado |
| Material que **não existe** | *"Material não encontrado"* — e **nada** é gravado |
| **OS** que **não existe** (pela integração) | *"OS #⟨número interno⟩ não encontrada"* — e **nada** é gravado |
| **OS** cancelada, concluída ou encerrada (pela integração; a tela não as oferece) | *"A OS ⟨número⟩ está ⟨status⟩ — não aceita compra nova"*, com o status como está gravado na OS (ex.: *"A OS OS-171 está cancelado — não aceita compra nova"*) — e **nada** é gravado |
| **OS** que não é um número inteiro positivo (pela integração) | *"Dados inválidos — os_id: OS inválida"* |
| Pedido que **não existe** (abrir, editar ou excluir) | *"Pedido de compra não encontrado"* |

**As duas datas só aceitam o formato `AAAA-MM-DD` ou nada.** Campo de data em branco é gravado como
**vazio de verdade** (e não como texto vazio), o que importa para qualquer consulta que procure
pedidos com previsão vencida. Ao **editar**, apagar a data é gesto válido: ela volta a ficar em
branco.

**A recusa nomeia a posição do item.** Num pedido com três itens, o erro do segundo vem como
`itens.1` (a contagem começa em zero) — é assim que você sabe **qual** linha corrigir.

### 14b.4 Editar e excluir — e o que trava o pedido

Editar substitui os itens do pedido e **recalcula o valor total**. Excluir apaga o pedido **com os
itens dele**.

> **Os dois só valem enquanto nenhum recebimento tocou o pedido.** Depois disso:
>
> - editar é recusado com *"Pedido de compra ⟨número⟩ já teve recebimento — não pode mais ser
>   editado"*;
> - excluir é recusado com *"Pedido de compra ⟨número⟩ já teve recebimento — não pode ser
>   excluído"*.

**"Tocou o pedido" é mais amplo do que parece, e é deliberado.** A trava dispara em **duas**
situações:

1. alguma linha do pedido já tem **quantidade recebida** (o material entrou no estoque);
2. existe **documento de recebimento** apontando para uma linha deste pedido — **mesmo que esse
   recebimento ainda não tenha entrado no estoque**.

A segunda é a que surpreende: um recebimento **apenas criado**, ainda em conferência, já guarda o
elo com a linha do pedido. Trocar as linhas do pedido nessa janela deixaria o recebimento apontando
para uma linha que não existe mais, **sem nenhum aviso**. Por isso a trava é do **pedido inteiro**:
não há como corrigir só a observação ou só a previsão de entrega depois que a primeira carga chegou.
**A única exceção é o Status**, que tem caminho próprio (14b.4b).

**A lixeira não fica desabilitada** num pedido travado — a recusa de exclusão aparece depois da
tentativa, com a frase acima, e nada é gravado. Já o **formulário de edição avisa antes**: ao abrir
um pedido que já teve recebimento, ele mostra a faixa de aviso e desabilita os campos travados
(14b.4b).

**Excluir o pedido devolve a solicitação para a fila de compras.** As solicitações de compra que
estavam **vinculadas** a ele voltam para **Pendente** e soltam o vínculo; as que já estavam
**Recebida** ou **Cancelada** não se mexem, porque são estados finais (seção 21b.3b). O material
volta a ser sugerido pela régua normal da Reposição, e a solicitação volta a oferecer **Gerar
pedido**.

**Excluir o pedido também libera a cotação que o gerou** (14c.9): a cotação volta a mostrar `-` na
coluna *Pedido*, recupera o botão **Gerar pedido** e a lixeira e volta a poder ser editada ou excluída; o status
dela continua *Aprovado*.

### 14b.4b Alterar o status de um pedido que já teve recebimento

O **Status** é o único campo que continua editável depois do primeiro recebimento.

Este caminho **não** é o normal para o pedido que chegou inteiro — esse fecha sozinho (14b.1b) — nem
para o pedido cuja entrada foi **estornada**, que reabre sozinho (6.10). Ele existe para os casos em que
a decisão é sua: **reabrir** um pedido fechado cujo material voltou por **devolução** ao fornecedor ou
**sucata** (que não reabrem sozinhos), **fechar** um pedido que chegou por fora do sistema — ou dar por
encerrado um pedido com saldo aberto —, e mexer no status de um pedido **Cancelado** ou **Rejeitado**,
que o automático nunca toca.

**A mudança fica registrada.** Toda mudança de status por este caminho grava na trilha de auditoria
*"Mudança manual de status do pedido"*, com o status de antes, o de depois e quem mudou (salvar sem
mudar o status não grava nada). Isso tem um efeito: um pedido que **você** marcou *Recebido* **não** é
reaberto quando alguém estorna depois a entrada de uma nota dele — o estorno só devolve o saldo da
linha. A decisão de reabrir continua sua.

Clique no **lápis** do pedido na aba Pedidos de Compra. Se ele já teve recebimento, o formulário abre
com uma faixa de aviso no topo:

> *"Este pedido já teve recebimento — só o status pode ser alterado"*

Com a faixa na tela, ficam **desabilitados**: **Fornecedor**, **Data do pedido**, **Previsão de
entrega**, **Observações**, a **busca de material** e **todos os campos das linhas de item**
(quantidade, valor unitário e o botão de remover). Só o seletor **Status** continua ativo.

Escolha o status e clique em **Salvar pedido**:

- deu certo: aparece *"Status do pedido atualizado"* e a tela volta para a lista;
- falhou: a faixa vermelha diz *"Não foi possível atualizar o status do pedido."*;
- pedido apagado nesse meio tempo: *"Pedido de compra não encontrado"*;
- status fora dos sete valores (só alcançável fora da tela): *"status do pedido inválido (use
  pendente, aprovado, rejeitado, em_analise, enviado, recebido ou cancelado)"*.

**O que esse salvamento faz, exatamente: grava o status e nada mais.** Nenhuma linha de item é
tocada, o **valor total não é recalculado** e a quantidade já recebida de cada linha permanece
intacta. É por isso que ele é permitido onde a edição completa é recusada: a edição completa
substitui as linhas do pedido, e substituí-las **zeraria a quantidade recebida** — o pedido voltaria
a aparecer aberto, com o saldo inteiro, e o mesmo material poderia ser recebido duas vezes.

> **O sistema não julga qual status faz sentido.** Qualquer um dos sete é aceito, inclusive marcar
> como *Cancelado* um pedido cujo material já entrou no estoque. Não há fluxo de aprovação nem
> sequência obrigatória de status no módulo Compras (14b.8) — a escolha é do comprador, e o efeito
> visível é a coluna **Status**, o selo de atraso e os filtros.

### 14b.5 Fornecedor com pedido, cotação ou itens de preço não pode ser excluído

Na aba **Fornecedores**, a lixeira pergunta *"Tem certeza que deseja excluir este item?"* e, depois
da confirmação, recusa o fornecedor que tenha qualquer vínculo. As três verificações são feitas
**nesta ordem**, e a mensagem é a da primeira que encontrar algo:

| O fornecedor tem… | Mensagem |
|---|---|
| pelo menos um **pedido de compra** | *"Fornecedor possui pedidos de compra — não pode ser excluído"* |
| nenhum pedido, mas pelo menos uma **cotação** | *"Fornecedor possui cotações — não pode ser excluído"* |
| nem pedido nem cotação, mas **itens na lista de preços** (14c.5) | *"Fornecedor possui itens cadastrados — não pode ser excluído"* |
| nenhum dos três | *"Item excluído com sucesso"* |

Para excluí-lo mesmo assim é preciso desfazer os vínculos primeiro: apagar os pedidos dele (os que
já tiveram recebimento **não são apagáveis**, 14b.4), apagar as cotações dele (a cotação que já
gerou pedido só é excluível depois do pedido, 14c.8) e esvaziar a lista de itens pela tela de itens
e preços. As verificações são feitas
**antes** de qualquer tentativa de apagar, então a mensagem é a mesma em qualquer instalação. Inativar
o fornecedor (14c.3) é a alternativa quando o histórico precisa ficar.

### 14b.6 Importar uma planilha de pedidos

O botão **Importar planilha** (na tela de **novo** pedido) sobe de uma vez os pedidos que a empresa
já tem em Excel. Aceita `.xlsx`, `.xls` e `.csv`; a planilha é lida no próprio navegador.

**Como as linhas se transformam em pedidos.** Cada combinação de **ordem de compra × fornecedor**
vira **um** pedido. Duas linhas da mesma ordem com fornecedores **diferentes** viram **dois**
pedidos — nunca um só, porque o fornecedor do pedido é quem o recebimento copia para o documento de
entrada e para a conta a pagar.

O cabeçalho é lido sem diferenciar maiúsculas de minúsculas, e cada campo tem uma lista de grafias
aceitas:

| O que o sistema procura | Grafias aceitas no cabeçalho |
|---|---|
| Agrupador do pedido | `Pedido`, `Numero`, `Número`, `OC`, `Ordem`, `Ordem de compra`, `Pedido de compra` |
| Fornecedor | `CNPJ`, `Fornecedor`, `Razao social`, `Razão social`, `Razao_social`, `Fornecedor_nome` (e `Fornecedor_id`, `Id do fornecedor`) |
| Material | `Codigo`, `Código`, `Cod`, `SKU`, `Codigo_material`, `Codigo do material` |
| Quantidade | `Quantidade`, `Qtd`, `Qtde`, `Quant`, `Qtd.` |
| Valor unitário | `Valor unitario`, `Valor unitário`, `Preco`, `Preço`, `Valor`, `Vlr`, `Valor unit`, `Preco unit` (e as formas com acento) |
| Data do pedido | `Data`, `Data pedido`, `Data do pedido`, `Data_pedido`, `Emissao`, `Emissão`, `Data de emissão` |
| Previsão de entrega | `Previsao`, `Previsão`, `Entrega`, `Data de entrega`, `Previsao entrega`, `Previsão entrega`, `Previsao de entrega` |

**Coluna com outro nome não é lida.** Uma planilha cuja coluna de código se chame `Material` ou
`Item` tem **todas** as linhas recusadas. O caminho seguro é partir do **Exportar Excel** da própria
aba Pedidos (14b.7), cujo cabeçalho é exatamente o que a importação lê.

**O fornecedor é resolvido linha por linha, e nenhuma linha herda o fornecedor de outra.** Ele é
reconhecido pelo **CNPJ** (ignorando ponto, barra, traço e espaço), pela **razão social** exata
(ignorando maiúsculas) ou pelo **nome fantasia** exato. **Preencha a coluna de fornecedor em todas
as linhas:** a planilha que traz o CNPJ só na primeira linha da ordem tem as demais recusadas.

**O resultado vem em duas listas, e a diferença entre elas é o que importa:**

| Lista | O que significa | Mensagens |
|---|---|---|
| **Linhas ignoradas** | A linha **não entrou** em nenhum pedido | *"linha sem código de material"* · *"quantidade inválida"* · *"material não encontrado pelo código ⟨código⟩"* · *"fornecedor não encontrado"* |
| **Linhas importadas com aviso** | A linha **entrou**, e só um campo ficou em branco | *"previsão de entrega não reconhecida (use AAAA-MM-DD ou DD/MM/AAAA)"* · *"data do pedido não reconhecida (use AAAA-MM-DD ou DD/MM/AAAA)"* |

Cada recusa aparece como **"Linha ⟨n⟩: ⟨motivo⟩"** e cada aviso como
**"Linha ⟨n⟩ (⟨campo⟩): ⟨motivo⟩"**. **A linha 1 é a primeira linha de dados**, não o cabeçalho.
Sem nenhuma recusa, a caixa diz *"Nenhuma linha ignorada."*; as listas mostram no máximo **20**
itens cada, e o resto vira **"… e mais N linha(s)"**, para ficar claro que a lista está cortada.

**A caixa de resultado tem duas caras, e a cor é informação:**

- com pedidos criados, ela é **verde** e diz **"Importação concluída"**, seguida de quantos pedidos e
  quantos itens entraram e da lista dos números gerados;
- com **nenhum** pedido criado, ela é **vermelha** e diz
  **"Nenhum pedido importado — veja os motivos abaixo"**.

**Datas da planilha.** `AAAA-MM-DD`, `DD/MM/AAAA` e a data numérica que o Excel guarda por baixo são
convertidas automaticamente. O que não for reconhecido vira **vazio + aviso** (a linha entra: data é
informação, não regra). **Sem coluna de data, o pedido nasce com a data corrente**, nunca em branco.

**Preço.** Ausente, entra como **zero** (vale o aviso de 14b.2). **Negativo também entra como
zero**, e este é o único ajuste que a importação faz **sem avisar** — a alternativa seria recusar o
pedido inteiro por causa de uma célula.

**A origem fica registrada no pedido.** As observações de cada pedido importado dizem
**"Planilha: ⟨ordem de compra⟩"** — ou **"Importado de planilha (sem coluna de pedido)"**, quando a
planilha não tem coluna de ordem e tudo cai num pedido só. É a única pista de qual linha da planilha
virou qual número de pedido.

> **⚠️ Importar a mesma planilha duas vezes cria os pedidos duas vezes.** O sistema não tem como
> saber que aquela ordem já entrou, porque o número do pedido é gerado por ele e não vem da planilha.
> **Importe uma vez.** Se duplicar, apague os pedidos repetidos pela lixeira — e note que os que já
> tiverem recebimento não sairão (14b.4).

### 14b.7 Exportar

**Exportar Excel**, na aba Pedidos, gera **uma linha por item de pedido**, com as colunas **Número,
Fornecedor, Código, Descrição, Unidade, Quantidade, Valor Unitário, Valor Total, Status, Data,
Previsão Entrega, Atrasado** e **Dias de atraso**. Pedido sem item sai como uma linha com as colunas
de item vazias.

**As duas últimas colunas descrevem o prazo** (14b.1b): **Atrasado** traz *Sim* ou *Não*, e **Dias de
atraso** traz o número de dias — **em branco**, nunca zero, quando o pedido está no prazo, porque
"zero dias de atraso" não é a mesma afirmação que "não está atrasado" e seria lida errado num filtro
da planilha. As duas são do cabeçalho do pedido, então se repetem em todas as linhas de itens dele, e
a importação (14b.6) **as ignora**, como já ignora *Status* e *Valor Total*.

**O arquivo sai com o que está na tela:** busca, filtro de status e a caixa **"Só atrasados"** valem
para a exportação.

**As datas saem como estão gravadas no pedido** — é o que permite exportar e reimportar o mesmo
arquivo sem que *Data* e *Previsão Entrega* mudem de dia.

**Quantidade e Valor Unitário saem como número**, não como texto formatado — é o que permite que o
arquivo exportado seja **reimportado** pela própria tela (14b.6). O **Valor Total** sai formatado,
porque é coluna de leitura humana e a importação não a lê.

### 14b.8 Quem pode trabalhar com pedido de compra

**Quem tem acesso ao módulo Compras faz tudo dentro dele**: criar, editar e excluir pedido,
fornecedor e cotação. O módulo Compras **não tem perfis** como o Almoxarifado (seção 5) e **não tem
alçada por valor** — um pedido de qualquer valor é criado com um clique, e não existe fluxo de
aprovação de pedido.

**A única exceção** é o pedido criado **a partir de uma solicitação da Reposição** (seção 21b.3d):
esse exige, além do acesso ao módulo, a permissão de **gerenciar reposição e compras**. Sem ela, a
recusa é:

> *"Sem permissão para gerenciar reposição e compras — seu perfil é ⟨seu perfil⟩. Solicite acesso a
> um administrador."*

Quem decide é sempre o servidor (seção 5.2): o botão escondido na tela é conveniência, não barreira.

## 14c. Fornecedores e cotações

O fornecedor é o cadastro de quem vende para a empresa; a cotação é o registro de um preço que um
fornecedor deu — com as linhas de material cotadas — e é a origem de um pedido de compra (14c.9).
As duas telas ficam no módulo Compras: **Compras → Fornecedores** e **Compras → Cotações**. Os
grupos de fornecedores homologados têm tela própria, **Compras → Fornecedores homologados** (14c.5).

### 14c.1 A lista de fornecedores

A aba mostra, por fornecedor: **Razão Social** (com o nome fantasia embaixo), **CNPJ / CPF** (o CPF quando não há CNPJ), **Contato**,
**Email**, **Telefone**, **Status** (o selo *ativo* ou *inativo*) e os botões de **editar** e
**excluir**. Há busca por razão social, nome fantasia, CNPJ ou CPF (com ou sem pontos; maiúsculas, minúsculas e acentos não atrapalham:
"aços" acha "AÇOS"), e o Exportar traz uma coluna **CPF**. O filtro de status com as opções
**Todos os status**, **Ativo** e **Inativo**. A lista traz **todos** os fornecedores, inativos
inclusive — o filtro é que separa.

### 14c.2 Cadastrar e editar um fornecedor

**Compras → Fornecedores → Novo Fornecedor** abre a tela **"Novo fornecedor"** com a ficha inteira — todos
os campos já na primeira tela, sem precisar salvar e voltar para completar; o lápis de uma linha abre
**"Editar fornecedor"** com tudo preenchido. A ficha tem três blocos:

| Bloco | Campo | O que é |
|---|---|---|
| **Identificação** | **Razão social** | **Obrigatória.** É o único campo que a ficha exige |
| | **Nome fantasia**, **Inscrição estadual** | Texto livre, opcionais |
| | **CPF** | Opcional, para fornecedor **pessoa física**; máscara *000.000.000-00*. Os dígitos verificadores são conferidos. Um fornecedor tem **CPF ou CNPJ**, não os dois |
| | **CNPJ** | Opcional; ganha a máscara *00.000.000/0000-00* enquanto se digita. No cadastro **novo**, sair do campo com um CNPJ completo e válido consulta o CNPJ e **preenche** razão social, nome fantasia, endereço, cidade, estado, CEP, telefone e e-mail com o que a consulta trouxer. A **lupa** ao lado consulta a qualquer momento; na **edição** ela só preenche os campos que estão **vazios** — o que já foi digitado fica. CNPJ com dígito errado na lupa: *"CNPJ inválido. Verifique os dígitos."*; consulta que falha: *"Não foi possível consultar o CNPJ"*. O servidor não confere o CNPJ, e dois fornecedores podem ter o mesmo |
| | **Grupo homologado** | Opcional. *"Sem grupo"* ou um dos grupos ativos. Escolher *"Sem grupo"* na edição **tira** o fornecedor do grupo. Um fornecedor de grupo que foi desativado aparece como *"Grupo desativado (#⟨número⟩)"* e continua nele ao salvar |
| | **Status** | **Só na edição.** *Ativo* ou *Inativo*. Todo fornecedor **nasce ativo** |
| **Contato** | **Nome do vendedor**, **E-mail** | Texto livre, opcionais |
| | **Telefone da empresa**, **Telefone do vendedor** | Opcionais; ganham máscara enquanto se digita |
| **Endereço** | **CEP** | Opcional. Sair do campo com os 8 dígitos (ou a lupa) consulta o CEP e preenche **endereço**, **cidade** e **estado** — só os que estão vazios. *"CEP não encontrado"* quando o CEP não existe; *"Não foi possível consultar o CEP"* quando a consulta falha |
| | **Endereço**, **Cidade** | Texto livre, opcionais |
| | **Estado** | Uma das 27 siglas |

**Tudo em maiúsculas.** Razão social, nome fantasia, inscrição estadual, nome do vendedor (contato), endereço, cidade e estado aparecem
em maiúsculas enquanto se digita e são gravados assim, com os acentos ("são paulo" vira "SÃO PAULO"). O **e-mail** fica como foi
digitado; telefones, CEP, CNPJ e CPF não mudam. Um fornecedor cadastrado antes continua como estava até a ficha dele ser salva de novo —
inclusive ao vinculá-lo ou removê-lo de um grupo, que salva a ficha.

Salvar mostra *"Fornecedor salvo"* e volta para a lista. Salvar **sem razão social** (ou só com
espaços) é recusado pela própria ficha, antes de chamar o servidor, com a faixa vermelha
**"Razão social é obrigatória"**. A edição **reenvia todos os campos**: o que estiver em branco na
ficha fica em branco no cadastro.

Se o fornecedor tiver sido apagado por outra pessoa enquanto a tela estava aberta, a edição abre com a
faixa *"Fornecedor não encontrado"*.

**A foto do fornecedor.** Depois do Endereço, a ficha tem o bloco **Foto** — a **mesma** foto que aparece no cartão do fornecedor em
**Fornecedores homologados** (14c.5): trocada num lugar, aparece no outro. Sem foto, o quadro diz *"Sem foto"* e o botão é **Escolher foto**;
com foto, **Trocar foto** e **Tirar foto**. A nota embaixo: *"JPG, PNG, GIF ou WEBP · até 10 MB. A foto é gravada ao salvar."*

- Escolher a imagem mostra a prévia na hora, mas **nada é enviado até o Salvar**; Cancelar descarta a escolha. Ao salvar, primeiro o fornecedor
  é gravado e depois a foto é enviada — no cadastro novo é assim que a foto chega ao fornecedor recém-criado. A tela só volta para a lista (ou
  a janela do F2 só fecha) depois do envio, e o Salvar fica travado enquanto isso.
- A ficha recusa, antes de enviar, o arquivo que não é JPEG, PNG, GIF ou WEBP — *"Formato de imagem não suportado"* — e a imagem com mais de 10 MB — *"Arquivo grande demais (máximo 10 MB)"*.
  A foto anterior continua.
- **Tirar foto** apaga a prévia e mostra *"A foto sai ao salvar"*; ao salvar, o fornecedor fica sem foto (na ficha e no grupo homologado).
  Escolher outra imagem depois de **Tirar foto** vale a nova.
- Se a foto for recusada depois de o fornecedor já ter sido salvo, o fornecedor fica salvo e aparece *"Foto não pôde ser salva, mas o fornecedor foi salvo: ⟨motivo⟩"*.
- Salvar a ficha sem mexer na foto não a altera.

#### Cadastrar o fornecedor sem sair do pedido, da cotação ou do grupo — a tecla F2

Quem está montando um **pedido de compra** ou uma **cotação** e não acha o fornecedor na lista não
precisa sair da tela: a tecla **F2** — ou o botão **+ Novo fornecedor F2**, ao lado do campo
**Fornecedor** — abre a janela **"Novo fornecedor"** por cima do pedido, com a **mesma ficha completa**
de cima (o cursor já fica na razão social). Ao **Salvar**, a janela fecha, o fornecedor novo aparece
**no topo** da lista do campo **Fornecedor** e **já fica escolhido**, e aparece *"Fornecedor ⟨razão
social⟩ cadastrado e escolhido no pedido"* (na cotação, *"… escolhido na cotação"*). Tudo o que já estava
no pedido ou na cotação — itens, quantidades, preços, condições — continua como estava; o pedido em si
**não** é salvo junto: ele só é gravado quando se clica em **Salvar pedido**.

Como a janela se comporta:

- **Fecha sem gravar** pelo **×**, por **Cancelar** ou pela tecla **Esc**. **Clicar no fundo escuro não
  fecha** — a ficha tem muitos campos, e um clique fora não pode jogá-los fora. Ao fechar, o cursor volta
  para o campo onde estava quando o F2 foi apertado.
- A tecla **Tab** circula só dentro da janela enquanto ela está aberta.
- Se o servidor recusar o cadastro, a mensagem aparece **dentro da janela**, em vermelho, e a janela
  continua aberta com tudo o que foi digitado (as mensagens estão em 14c.4).
- O F2 **não faz nada** quando: o fornecedor do pedido está travado (pedido que já teve recebimento) —
  nesse caso o botão também não aparece; a cotação já virou pedido; a tela ainda está carregando; ou já
  há outra janela aberta por cima (a própria janela do F2, a busca do Ctrl+K, a ajuda do F1 ou do botão
  **?**, ou outra janela da tela). Também não vale o F2 segurado nem com Ctrl, Alt, Shift ou a tecla do
  sistema.

Na tela de um **grupo homologado**, o botão **Novo fornecedor (F2)** e a tecla F2 abrem a mesma janela,
com o **Grupo homologado** já escolhido e **travado** no grupo da tela (14c.5).

O F2 existe no pedido de compra, na cotação e na tela do grupo homologado. As telas do almoxarifado que
também escolhem fornecedor (remessas a terceiros e reposição) não têm o atalho.

### 14c.3 O que "Inativo" faz — e o que não faz

Inativar um fornecedor **não o apaga** e **não bloqueia tudo**. O efeito é este, tela por tela:

| Tela | Fornecedor inativo |
|---|---|
| **Compras → Fornecedores** (lista) | **Aparece**, com o selo *inativo*. O filtro *Ativo* o esconde; o filtro *Inativo* o isola |
| **Recebimento** (seção 14), seletor de fornecedor | **Não aparece.** O seletor lista só fornecedores ativos |
| **Fornecedores homologados → grupo** (14c.5) | **Aparece** no grupo em que estava, depois dos ativos, com o selo **"Inativo"** |
| **Fornecedores homologados → grupo → Vincular fornecedor** | **Não é oferecido** |
| **Pedido de compra** (14b.2), seletor de fornecedor | **Aparece**, e o pedido para ele é **aceito** |
| **Cotação** (14c.6), seletor de fornecedor | **Aparece**, e a cotação para ele é **aceita** |
| **Cotação → Gerar pedido** (14c.9) | **Recusado**: *"Fornecedor inativo — reative-o em Compras → Fornecedores antes de gerar o pedido"* |

Ou seja: inativar impede que material **sem pedido** entre em nome dele, impede que ele seja
**vinculado** a um grupo novo e impede que uma **cotação dele vire pedido** — e nada mais. Pedido
feito à mão e cotação continuam possíveis; a relação comercial não é cancelada pelo sistema. Para
voltar, basta editar e escolher *Ativo*.

Um fornecedor cadastrado sem status (o campo em branco) é mostrado como ativo na lista e na edição,
mas **não** aparece no seletor do Recebimento até ser salvo uma vez pelo lápis — o que grava *Ativo*.

### 14c.4 O que o sistema recusa no fornecedor, e com que mensagem

| Situação | O que acontece |
|---|---|
| Razão social vazia (ou só espaços) | A ficha recusa antes do servidor: *"Razão social é obrigatória"*. Pelo servidor, a mesma frase |
| CPF com os dígitos verificadores errados (ou com letras) | *"CPF inválido. Verifique os dígitos."* — na ficha e pelo servidor |
| CPF **e** CNPJ preenchidos (também quando outra pessoa preencheu o outro ao mesmo tempo) | *"Preencha o CPF ou o CNPJ, não os dois."* |
| Grupo que não é um número de grupo | *"Grupo inválido"* (a ficha só oferece grupos existentes; isto só ocorre por outro caminho) |
| Grupo que não existe | *"Grupo não encontrado"* |
| Grupo desativado (por exemplo, desativado por outra pessoa com a ficha aberta) | *"Grupo desativado — reative o grupo em Fornecedores homologados antes de vincular fornecedores"* |
| Status fora de *ativo* / *inativo* (só na edição) | *"Status inválido"* (idem: a ficha só oferece os dois) |
| Fornecedor que não existe (abrir ou editar) | *"Fornecedor não encontrado"* |
| Quem não tem acesso ao módulo Compras | *"Acesso negado ao módulo"* |
| Excluir fornecedor com pedido, cotação ou itens | As três frases de 14b.5, nessa ordem |

Todas aparecem na faixa vermelha da ficha — na tela **"Novo fornecedor"**/**"Editar fornecedor"** ou dentro
da janela do F2.

**Os outros caminhos que também editam fornecedor** são os modais da tela do grupo homologado (14c.5).
Todos gravam no mesmo cadastro; a diferença é que só a edição de **Compras → Fornecedores** tem o campo
**Status**, e só o modal **Editar fornecedor** do grupo tem a **foto**.

### 14c.5 Grupos de fornecedores homologados

**Compras → Fornecedores homologados** lista os grupos; abrir um grupo mostra um cartão por
fornecedor, **ativos primeiro**, cada um com o nome, o nome fantasia, a foto (quando houver), o
selo **"Inativo"** quando for o caso (passar o mouse sobre o selo mostra *"Fornecedor inativo —
reative em Compras › Fornecedores"*), e dois botões: **Editar fornecedor** (abre o modal com todos os
campos e a foto) e **Remover do grupo**. Clicar no cartão abre a tela **"Itens e preços – ⟨razão
social⟩"**, que é a lista de preços do fornecedor (é ela que conta como "itens cadastrados" na
recusa da lixeira, 14b.5).

- **Vincular fornecedor** abre o modal *"Vincular fornecedor ao grupo"*, que oferece os fornecedores
  **ativos** que ainda não estão neste grupo. Sem ninguém disponível, a frase é *"Todos os
  fornecedores ativos já estão em um grupo (inativos não podem ser vinculados) — ou cadastre um
  novo."*. Confirmar mostra *"Fornecedor adicionado ao grupo"*.
- **Novo fornecedor (F2)** (o outro botão da tela do grupo — ou a tecla **F2**, quando nenhuma outra janela
  está aberta) abre a janela *"Novo fornecedor"* com a **ficha completa** de 14c.2, com o **Grupo
  homologado** já escolhido e travado no grupo da tela. Salvar mostra *"Fornecedor cadastrado e vinculado
  ao grupo"* e a lista do grupo recarrega — o fornecedor nasce ativo e já dentro do grupo. Grupo
  desativado não oferece o botão.
- **Remover do grupo** pergunta *"Remover "⟨razão social⟩" deste grupo? O fornecedor continua
  cadastrado."* e, confirmado, mostra *"Fornecedor removido do grupo"* — o cartão sai do grupo e o
  fornecedor continua existindo em **Compras → Fornecedores**, sem grupo. O mesmo efeito se obtém
  escolhendo *"Sem grupo"* no lápis de Compras → Fornecedores.
- **Editar fornecedor** no modal grava e mostra *"Fornecedor atualizado"*. O modal **não** tem o
  campo Status — para inativar, use o lápis de Compras → Fornecedores.

### 14c.6 A lista de cotações

**Compras → Cotações** mostra, por cotação: **Número**, **Fornecedor**, **Valor Total**, **Data**,
**Validade**, **Status**, **Pedido** e os botões de ação. Há busca por número ou razão social do
fornecedor e o filtro de status com **Todos os status**, **Em Análise**, **Aprovado**, **Rejeitado**
e **Cancelado**. Sem nenhuma cotação — ou com um filtro que não deixa nenhuma —, a lista diz
*"Nenhuma cotação encontrada"*.

A coluna **Pedido** mostra `-` enquanto a cotação não gerou pedido de compra, e o número do pedido
(`PC-…`, clicável — abre a edição do pedido) depois que gerou (14c.9).

Os botões de ação de cada linha são até três: **Gerar pedido** (ícone de carrinho — só aparece na
cotação que ainda não tem pedido e cujo status é *Em Análise* ou *Aprovado*), **editar** (lápis) e
**excluir** (lixeira — só aparece na cotação que ainda não tem pedido; a rejeitada ou cancelada sem pedido também
tem lixeira).

**Exportar Excel** nesta aba gera uma linha por cotação com **Número, Fornecedor, Valor, Status,
Data, Validade** e, por último, **Pedido** (o número do pedido gerado, ou vazio).

### 14c.7 Criar e editar uma cotação

**Compras → Cotações → Nova Cotação** abre a tela **"Nova cotação"**, com o aviso *"O número é o do
documento do fornecedor e tem de ser único."*; o lápis abre **"Editar cotação"** com tudo
preenchido, inclusive as linhas. A cotação tem um cabeçalho e, abaixo dele, o bloco **"Itens da
cotação"**.

**O cabeçalho:**

| Campo | O que é |
|---|---|
| **Número** | **Obrigatório e digitado** — é o número do documento que o fornecedor mandou. O sistema não gera número de cotação. Tem de ser **único**; espaços nas pontas não contam |
| **Fornecedor** | **Obrigatório.** Lista de razões sociais; o padrão é *"Selecione o fornecedor"*. Fornecedores inativos aparecem e são aceitos na cotação — mas não na hora de gerar o pedido (14c.9) |
| **Data** | Calendário, já preenchido com o dia corrente de quem está usando |
| **Validade** | Calendário, opcional |
| **Valor total** | Tem **duas regras**, descritas abaixo: **somado** quando há linhas, **digitado** quando não há |
| **Status** | *Em Análise* (o padrão), *Aprovado*, *Rejeitado* ou *Cancelado* |
| **Observações** | Texto livre. Vai para o pedido gerado (14c.9) |

**Os itens.** No bloco **"Itens da cotação"**, digite parte do código ou da descrição de um material
do almoxarifado e clique em **"Buscar material"** (ou **Enter** no campo — a busca é disparada por
você, não a cada letra). Os materiais encontrados aparecem com um botão **+** (*"Adicionar à
cotação"*); clicar nele acrescenta uma linha à tabela com **Código, Descrição, Unidade, Quantidade,
Valor unitário, Subtotal** e a lixeira da linha. A linha nasce com **quantidade 1** e **valor
unitário vazio**; o mesmo material pode entrar mais de uma vez. Sem nenhuma linha, a tabela diz
*"Nenhum item adicionado"*. Abaixo da tabela, **"Total: R$ …"** é a soma de quantidade × valor
unitário de todas as linhas.

- **Quantidade** tem de ser um número **maior que zero**.
- **Valor unitário** pode ficar vazio: a linha entra com **0**, e a tela avisa em âmbar *"Item sem
  preço entra na cotação com valor unitário 0."* enquanto houver alguma linha sem preço. Não pode
  ser negativo.
- Toda linha é um material **do catálogo** do almoxarifado; não existe linha de texto livre.
- O código, a descrição e a unidade são **copiados do material no momento em que a cotação é
  gravada**: renomear o material depois não muda o texto das cotações já gravadas — até que a
  cotação seja editada e salva de novo, quando as linhas são regravadas com o texto atual.

**As duas regras do Valor total.**

1. **Com pelo menos uma linha**, o *Valor total* é **a soma das linhas** (quantidade × valor
   unitário, arredondada a duas casas). O campo fica **cinza e travado** mostrando a soma, e o que
   estiver digitado nele **é ignorado** ao gravar. Não há campo de desconto: um desconto do
   fornecedor entra no valor unitário das linhas.
2. **Sem nenhuma linha**, o *Valor total* é **digitado** — é a cotação "valor fechado", sem
   discriminar itens. Em branco grava **0**.

Ao remover a última linha, o campo volta a ser digitável com o valor que estava nele antes de a
primeira linha entrar.

Salvar mostra *"Cotação salva"* e volta para a lista. **A edição substitui a cotação inteira** —
cabeçalho e linhas — pelo que está na tela: uma linha removida some, uma linha alterada é regravada,
e o total é recalculado.

**O que cada status significa.** O status é a **declaração do comprador** sobre o que fez com aquele
preço: *Em Análise* enquanto está sendo avaliado, *Aprovado* quando foi o escolhido, *Rejeitado*
quando não foi, *Cancelado* quando a cotação deixou de valer. O sistema **não julga a sequência** —
qualquer um dos quatro pode ser gravado a qualquer momento — e **mudar o status, por si, não dispara
nada**: marcar *Aprovado* à mão não cria pedido. O que cria pedido é o botão **Gerar pedido**
(14c.9), que **grava *Aprovado* sozinho** ao gerar. *Rejeitado* e *Cancelado* tiram o botão da
linha.

### 14c.8 O que o sistema recusa na cotação, e com que mensagem

| Situação | O que acontece |
|---|---|
| Salvar **sem número** | A tela recusa antes do servidor: *"Número da cotação é obrigatório"* |
| Salvar **sem fornecedor** | A tela recusa antes do servidor: *"Fornecedor da cotação é obrigatório"* |
| **Número já usado** por outra cotação (ao criar ou ao editar) | *"Já existe uma cotação com o número ⟨número⟩"* — e **nada** é gravado |
| **Valor total negativo** (cotação sem linhas) | *"Dados inválidos — valor_total: valor total da cotação não pode ser negativo"*. A tela deixa digitar; é o servidor quem recusa |
| Linha com **quantidade vazia, zero ou negativa** | *"Dados inválidos — itens.⟨posição⟩.quantidade: quantidade do item da cotação deve ser um número maior que zero"* — a posição começa em **0** para a primeira linha |
| Linha com **valor unitário negativo** | *"Dados inválidos — itens.⟨posição⟩.valor_unitario: valor unitário do item da cotação não pode ser negativo"* |
| Linha cujo **material não existe mais** no catálogo | *"Material não encontrado"* — e **nada** é gravado, nem o cabeçalho |
| Linha **sem material** (só por outro caminho que não a tela) | *"Dados inválidos — itens.⟨posição⟩.material_id: material do item da cotação é obrigatório"* |
| Lista de itens que **não é uma lista** (só por outro caminho) | *"Dados inválidos — itens: itens da cotação devem ser uma lista"* |
| **Data** que não seja uma data | *"Dados inválidos — data_cotacao: data da cotação inválida (use AAAA-MM-DD)"* |
| **Validade** que não seja uma data | *"Dados inválidos — validade: validade da cotação inválida (use AAAA-MM-DD)"* |
| **Status** fora dos quatro valores | *"Dados inválidos — status: status da cotação inválido (use em_analise, aprovado, rejeitado ou cancelado)"* |
| Fornecedor que **não existe** | *"Fornecedor não encontrado"* — e **nada** é gravado |
| Cotação que **não existe** (abrir ou editar) | *"Cotação não encontrada"* |
| Editar uma cotação que **já gerou pedido** | A tela abre travada (14c.9); por outro caminho, *"Cotação ⟨número⟩ já gerou o pedido ⟨PC-…⟩ — não pode mais ser editada"* |

Os erros do servidor aparecem na **faixa vermelha dentro do formulário**, com a tela aberta e o que
você digitou preservado; só o sucesso aparece como aviso flutuante. **As duas datas** aceitam apenas
o formato de calendário ou nada — a tela usa o seletor de data do navegador, então os formatos
errados só chegam por outro caminho.

**Excluir uma cotação.** A lixeira pergunta *"Tem certeza que deseja excluir este item?"* e, depois
da confirmação:

- cotação **sem pedido gerado** (com ou sem linhas): é apagada **com as linhas dela** — *"Item
  excluído com sucesso"*;
- cotação **que já gerou pedido**: recusada com *"Cotação ⟨número⟩ já gerou o pedido ⟨PC-…⟩ — não
  pode ser excluída"*. Para excluí-la é preciso primeiro excluir o pedido (14c.9), o que libera a
  cotação.

A cotação que já gerou pedido não mostra a lixeira na lista; a recusa acima só aparece se a lista estiver
desatualizada (outra pessoa gerou o pedido depois de a lista abrir). Se o pedido já teve recebimento, ele não pode ser
excluído (14b.4), e a cotação fica sem lixeira para sempre. O fornecedor não depende da cotação para nada, mas a cotação impede excluir o fornecedor (14b.5).

### 14c.9 Gerar o pedido de compra a partir da cotação

O botão **Gerar pedido** (ícone de carrinho na linha da lista, 14c.6) cria um **pedido de compra**
(14b) a partir da cotação, num clique, e abre a tela **"Editar pedido de compra"** desse pedido.
Ele só aparece na cotação que **ainda não tem pedido** e cujo status é **Em Análise** ou
**Aprovado**.

**O que o pedido gerado recebe da cotação:** o **fornecedor**, **todas as linhas** (material,
quantidade e valor unitário — e por isso o código, a descrição e a unidade), as **observações** e o
**valor total** somado. O que ele **não** recebe e nasce com o padrão do pedido: **número** gerado
pelo sistema (`PC-…`), **Data do pedido = hoje**, **Previsão de entrega vazia** e **Status
Pendente**. A tela de edição abre justamente para você preencher a previsão e conferir o resto; o
pedido **já está gravado** quando ela abre — fechar sem salvar não o desfaz.

**O que acontece com a cotação:** ela passa a apontar para o pedido — a coluna **Pedido** mostra o
`PC-…` —, o status vira **Aprovado** (gerar o pedido **é** aprovar a cotação) e o botão **Gerar
pedido some** da linha. Ao gerar, aparece o aviso *"Pedido ⟨PC-…⟩ gerado da cotação ⟨número⟩"*.

**O pedido gerado é um pedido como outro qualquer:** aparece em **Compras → Pedidos de Compra**,
pode ser editado e exportado, entra no **Recebimento** (14.1c) com o saldo cheio, e o valor unitário
de cada linha — o preço da cotação — é o que o recebimento leva para o custo médio (seção 22). O
pedido **não guarda** de qual cotação nasceu; é a cotação que sabe qual pedido gerou.

**Uma cotação gera um pedido só.** Se o botão for acionado de novo por qualquer caminho — inclusive
dois cliques quase ao mesmo tempo, ou duas janelas abertas —, um deles cria o pedido e o outro é
recusado com *"Cotação ⟨número⟩ já gerou o pedido ⟨PC-…⟩"*; nenhum pedido a mais sobra. Na tela, o
botão fica desabilitado enquanto o primeiro clique está sendo processado.

**A cotação que gerou pedido fica travada.** O lápis abre a tela com a faixa âmbar *"Esta cotação já
gerou o pedido ⟨PC-…⟩ — não pode mais ser editada"* — o número é um link para a edição do pedido —,
todos os campos e o bloco de itens desabilitados, e sem o botão de salvar. Para corrigir uma
cotação já convertida, exclua o pedido (abaixo) e edite depois.

**O que Gerar pedido recusa, e com que mensagem** (o aviso aparece em vermelho na própria lista, e
nada é gravado):

| Situação | Mensagem |
|---|---|
| Cotação **sem nenhuma linha** (o botão aparece mesmo assim, porque a lista não carrega as linhas) | *"cotação sem itens não pode gerar pedido"* |
| Cotação **Rejeitado** ou **Cancelado** (o botão não aparece; só por outro caminho) | *"cotação rejeitado não pode gerar pedido"* / *"cotação cancelado não pode gerar pedido"* |
| Fornecedor da cotação **Inativo** (14c.3) | *"Fornecedor inativo — reative-o em Compras → Fornecedores antes de gerar o pedido"* — reative o fornecedor e gere de novo |
| Fornecedor que **não existe mais** | *"Fornecedor não encontrado"* |
| Cotação que **já gerou pedido** | *"Cotação ⟨número⟩ já gerou o pedido ⟨PC-…⟩"* |
| Cotação que **não existe** | *"Cotação não encontrada"* |
| Sem resposta do servidor (rede) | *"Não foi possível gerar o pedido"* |

É a única porta do módulo Compras que recusa fornecedor inativo: a cotação em si e o pedido feito à
mão continuam aceitando (14c.3).

**Excluir o pedido gerado libera a cotação.** A lixeira do pedido (14b.4 — só enquanto nenhum
recebimento o tocou) apaga o pedido e **solta o vínculo**: na aba Cotações a coluna *Pedido* volta a
`-`, o botão **Gerar pedido** reaparece e a cotação volta a poder ser editada ou excluída. O status
da cotação **continua Aprovado** — o sistema não o desfaz. Gerar de novo cria um pedido com **número
novo**, a partir das linhas **da cotação** — o que tiver sido alterado no pedido anterior (previsão,
quantidades) **não é reaproveitado**. Um pedido gerado que **já teve recebimento** não pode ser
excluído, e por isso a cotação dele fica presa a ele.

---

## 15. Inspeção e qualidade

### 15.1 A quarentena

"Quarentena" é o estado do material que entrou e está retido aguardando decisão da qualidade. Ele é patrimônio, está na prateleira, conta no inventário — mas **não está disponível**.

A retenção é **por item de recebimento**, e não por material. Isso importa: se o mesmo material chegou em duas notas diferentes e as duas retiveram, cada uma tem a sua fila e a sua decisão. Decidir uma não libera a outra.

### 15.2 A decisão de inspeção

Na tela **Almoxarifado → Inspeções**, o botão de decisão abre o formulário **Decidir Inspeção**, que já vem preenchido com a hipótese mais comum: **aprovado = tudo, reprovado = 0**.

Campos:

| Campo | Obrigatório | Observação |
|---|---|---|
| Quantidade aprovada | sim | pode ser 0 |
| Quantidade reprovada | sim | pode ser 0 |
| Encaminhamento | aparece quando há reprovado | Devolver ao fornecedor · Análise da Engenharia · Substituição |
| Observações | **sim quando há reprovado** | é o único registro do motivo da reprovação |
| Problemas identificados | não | Divergência de quantidade · Divergência dimensional · Certificado ausente · Dano físico · Material incorreto — **as duas primeiras são calculadas pelo sistema e aparecem travadas** |

**Duas das cinco caixas de "Problemas identificados" não aceitam opinião.**

- **Divergência de quantidade** é calculada comparando o que se esperava receber com o que foi
  registrado na conferência do item. A caixa aparece **travada**, marcada ou desmarcada conforme a
  conta. Marcá-la por fora não tem efeito: o registro grava o resultado do cálculo.
- **Divergência dimensional** é calculada a partir das medidas, quando há plano de inspeção
  (15.2.1). Sem medidas, ela continua sendo declaração do inspetor.

As outras três — **certificado ausente**, **dano físico** e **material incorreto** — continuam sendo
marcação do inspetor, porque nada no sistema as calcula: é um papel que faltou no envelope, uma
amassadura na chapa, uma peça trocada.

**A regra central: aprovado + reprovado tem de fechar exatamente com o retido.** Não fechar deixaria uma sobra presa em quarentena para sempre, sem fila que a mostrasse. Se não fechar, o sistema recusa com *"Aprovado + reprovado (85) tem de fechar com o retido (100)"* — nomeando os dois números.

Outras recusas:

| Situação | Mensagem |
|---|---|
| Item que não tem retenção nenhuma | *"Item não possui quantidade em inspeção retida"* |
| Valores não numéricos ou negativos | *"quantidade_aprovada e quantidade_reprovada têm de ser números não negativos"* |
| Alguém decidiu o mesmo item ao mesmo tempo | *"Item já foi decidido por outra inspeção"* |
| Encaminhamento fora da lista | *"Encaminhamento inválido: ⟨valor⟩"* |

Os três resultados possíveis:

| Decisão | Efeito |
|---|---|
| **Aprovar tudo** | a quantidade retida sai da retenção e vira **disponível** |
| **Reprovar tudo** | a quantidade retida sai da retenção e vira **bloqueada** |
| **Parcial** | a parte aprovada vira disponível e a parte reprovada vira bloqueada, **na mesma operação** |

A quantidade física do material **não muda** em nenhum dos três casos — o material continua na prateleira; o que muda é o que se pode fazer com ele. E decidir é uma operação única: aprovar e reprovar acontecem juntos, nunca em dois passos que poderiam ficar pela metade.

**A parte aprovada vai primeiro para quem esperava.** Logo depois da decisão, a quantidade aprovada é **reservada** para as requisições que esperavam aquele material, na ordem da **Fila de separação** — a urgente primeiro (9.3c). Essas requisições passam a **Parcialmente** ou **Totalmente Reservada**, e o solicitante recebe *"Material liberado para a sua requisição"* (21c.1). Só o que sobrar fica livre para quem for aprovado depois. A reserva é consequência da decisão, não condição: se ela falhar, a decisão vale do mesmo jeito.

**O campo Encaminhamento é a intenção da qualidade, não o ato.** Ele fica no registro da inspeção e
não move material nenhum. O que decide e o que executa o destino da parte reprovada é o documento de
**não conformidade** que a reprovação abre sozinha (15b): é lá que se escolhe entre aceitar, devolver,
substituir, mandar à Engenharia ou sucatear, e é lá que se registra que a devolução ao fornecedor
**aconteceu** — o gesto que de fato tira o material do prédio (15b.4-ter).

A tela de Inspeções tem duas abas: **Pendentes**, com a fila do que ainda não foi decidido, e **Histórico**, com o que já foi (15.2.3). O filtro de material do topo vale para as duas.

Uma decisão de inspeção **não pode ser estornada pelo livro de movimentações** — ela é o registro de um julgamento, não um lançamento de saldo a acertar. **Uma decisão já tomada pode ser LIDA, na aba Histórico, mas não pode ser desfeita nem corrigida:** não há como reabrir uma inspeção, mudar uma medida ou apagar uma decisão. O que continua recuperável é o **saldo**, por Bloquear/Desbloquear Material (15.3) — o **registro** da inspeção é imutável.

Perfil exigido: **inspecionar** (Administrador, Almoxarife e Qualidade).

### 15.2.1 Plano de inspeção e medidas dimensionais

O sistema guarda, por material, um **plano de inspeção**: a lista de características a medir. Cada característica tem **nome** (ex.: *Diâmetro externo*), **unidade**, **valor nominal** e **dois desvios**.

**Os desvios têm sinal, e não são "quanto para cada lado".** Uma tolerância simétrica de ±0,05 se escreve `-0,05` e `+0,05`. Uma tolerância **unilateral deslocada** — normal em ajuste de eixo — se escreve `+0,005` e `+0,021`, com os **dois** limites acima do nominal; nesse caso, uma peça no nominal exato está **fora**. A faixa aceita é `nominal + desvio inferior` até `nominal + desvio superior`, **incluindo os dois extremos**: peça no limite exato é conforme, que é o que a tolerância significa. O desvio inferior não pode ser maior que o superior — o sistema recusa com *"O desvio inferior não pode ser maior que o superior"*.

Duas características com o mesmo nome no mesmo material são recusadas: *"Já existe esta característica no plano deste material"*. Desativar uma característica libera o nome para ser recriado.

**Quando uma inspeção é registrada com medidas, a caixa "Divergência dimensional" deixa de ser opinião e passa a ser calculada:**

| Situação | O que o sistema faz |
|---|---|
| Alguma medida **fora** da faixa | Liga a divergência dimensional, **mesmo que ninguém tenha marcado** |
| Todas as medidas **dentro** da faixa | Desliga a divergência, **mesmo que a caixa tenha sido marcada** |
| **Nenhuma medida** informada | A caixa marcada à mão continua valendo, como sempre valeu |

Cada medida fica gravada com o valor medido, o veredito (conforme ou não), o instrumento usado e — importante — **o nominal e a tolerância que valiam no dia da inspeção**. Editar o plano depois **não** reescreve inspeções antigas: a medida continua contando a história do momento em que foi feita.

**Instrumento com calibração vencida não mede.** Se a medida declarar um instrumento que exige calibração e ele não tiver calibração vigente, a inspeção inteira é recusada — *"Ferramenta com calibração vencida ou sem calibração registrada (⟨nome do instrumento⟩)"*. A mesma frase cobre o instrumento vencido e o nunca calibrado. Instrumento inexistente ou desativado responde *"Ferramenta não encontrada"*. **Instrumento fora de uso também não mede**, mesmo com a calibração em dia: um instrumento *Baixado*, *Perdido*, *Avariado*, *Em manutenção* ou *Bloqueado* é recusado com *"Ferramenta ⟨situação⟩ não pode ser usada em medição (⟨nome do instrumento⟩)"* — a situação escrita como *baixada*, *perdida*, *avariada*, *em manutenção* ou *bloqueada* —, e nada é gravado. A situação é conferida **antes** da calibração: o instrumento perdido e vencido recebe a frase da situação. O instrumento *Disponível* ou *Emprestado* mede (o inspetor pode estar com ele emprestado). Uma inspeção com várias medidas em que um só instrumento não mede é recusada inteira — nenhuma medida e nenhuma inspeção ficam gravadas, e o item continua retido. **Declarar o instrumento é opcional**: a medida sem instrumento é aceita, e o que a regra garante é que um instrumento *declarado* e vencido não mede.

Outras recusas de medida, todas antes de qualquer efeito no saldo:

| Situação | Mensagem |
|---|---|
| Característica que não existe | *"Característica de plano de inspeção não encontrada: ⟨id⟩"* |
| Característica que é do plano de **outro** material | *"A característica "⟨nome⟩" não pertence ao plano de inspeção deste material"* |
| Valor com vírgula decimal, texto ou vazio | *"Valor medido inválido para "⟨característica⟩": informe um número (use ponto decimal)"* |

**Toda recusa acontece antes de o saldo se mover.** Uma inspeção recusada por qualquer um dos motivos acima deixa o material exatamente como estava: ainda retido, ainda na fila.

**Onde isto se faz hoje:** tudo por tela. O **cadastro do plano** é a janela **Plano de inspeção**, aberta pelo botão de mesmo nome em cada linha de **Almoxarifado → Materiais** (descrita em 15.2.2); o **registro das medidas** é o bloco **Medidas do plano**, dentro do formulário *Decidir Inspeção* (descrito logo abaixo); e a **leitura** do que já foi medido é a aba **Histórico** da tela de Inspeções (15.2.3). **O bloco de medidas só aparece para material cujo plano já foi cadastrado** — material sem plano abre o formulário exatamente como sem esta seção existir.

**O bloco "Medidas do plano" no formulário de decisão.** Quando o material tem plano, o formulário mostra **uma linha por característica ativa**, com o rótulo `Característica (unidade) — nominal N · faixa [inferior ; superior]` — a faixa já calculada como `nominal + desvio`, com o sinal de cada desvio, e escrita com as mesmas casas decimais do plano. Cada linha tem o campo do valor medido e um seletor de instrumento.

**O valor medido é digitado com ponto decimal, e o sistema não converte por conta própria.** Digitar `12,4` faz a inspeção inteira ser recusada com *"Valor medido inválido para "⟨característica⟩": informe um número (use ponto decimal)"*, o formulário continua aberto com o que foi digitado, e **nada é gravado**. É deliberado: converter a vírgula sem avisar transformaria `12,4` em `12`, uma medida dez vezes menor aceita em silêncio.

**Linha sem valor é ignorada.** Não é obrigatório medir todas as características para decidir: as linhas em branco simplesmente não entram, e o instrumento sem valor medido também não.

**O seletor de instrumento mostra o vencido, rotulado e desabilitado.** Instrumento com calibração vencida aparece na lista com o sufixo *"(calibração vencida)"* e não pode ser escolhido — o sistema recusaria de qualquer forma, e a tela evita o erro previsível. Instrumento fora de uso aparece com a situação e *"não mede"* — *"(baixada — não mede)"*, *"(perdida — não mede)"*, *"(avariada — não mede)"*, *"(em manutenção — não mede)"*, *"(bloqueada — não mede)"* —, também desabilitado; a situação vem no lugar do rótulo de calibração vencida (os dois não aparecem juntos). Instrumento que não exige calibração aparece normal.

**O instrumento em uso com restrição avisa, e não bloqueia.** O instrumento que voltou da manutenção *em uso com restrição* aparece com o sufixo *"(uso com restrição)"*; ao ser escolhido, aparece abaixo da linha *"Este instrumento voltou da manutenção em uso com restrição: ⟨observações⟩. Confira antes de medir."* (sem ponto a mais quando a observação já termina em ponto, exclamação, interrogação ou reticências; sem observação, *"Este instrumento voltou da manutenção em uso com restrição. Confira antes de medir."*). A medida é gravada normalmente com ele. A restrição mostrada é a da última manutenção concluída com condição informada.

**Quando o salvar é recusado por causa do instrumento** — fora de uso, calibração vencida, ou *"Ferramenta não encontrada"* (desativado com a janela aberta) —, a mensagem aparece, a janela continua aberta com os valores digitados, a lista de instrumentos é atualizada e a linha cujo instrumento sumiu ou deixou de medir volta para *"— sem instrumento —"*. Basta escolher outro instrumento (ou nenhum) e salvar de novo.

**A caixa "Divergência dimensional" trava assim que há medida.** Com pelo menos um valor preenchido, ela fica **desabilitada e desmarcada**, com a explicação ao lado: *"Derivada das medidas ao salvar — fora da tolerância liga sozinha"*. A marcação manual **não é enviada** nesse caso. Apagando todas as medidas, ela volta a ser clicável — e volta ao estado em que estava. Abaixo do bloco fica escrito, sempre: *"Com medidas preenchidas, a divergência dimensional é calculada só pelas características que você mediu. Divergência em algo que o plano não mede — ou numa característica do plano que você deixou em branco — vai em Observações."*

**Uma consequência que precisa ficar clara: a derivação olha as medidas informadas, não as características do plano.** Se o plano tem duas características e o inspetor mede apenas uma, dentro da tolerância, o sistema conclui que **não** houve divergência dimensional — mesmo que ele tenha visto a outra fora e marcado a caixa antes de digitar. A caixa trava com a **primeira** medida preenchida, não com a última. **Divergência em característica que não foi medida vai em Observações**, e é isso que o texto de ajuda diz.

**A tela não calcula tolerância.** Ela mostra a faixa para quem digita conferir a olho, mas o veredito conforme/não conforme é sempre do servidor. Por isso o aviso de sucesso traz o resultado: *"Inspeção registrada! Divergência dimensional: sim (2 medidas)"* — ou *"não"*, ou apenas *"Inspeção registrada!"* quando não houve medida nenhuma.

**Quem pode mexer no plano:** a permissão é **Gerenciar plano de inspeção**, dos perfis **Administrador**, **Qualidade** e **Engenharia** — quem especifica tolerância. **Ler** o plano é liberado a qualquer usuário do módulo, porque quem inspeciona precisa saber o que medir. Criar, editar e desativar característica aparece na **Auditoria**, sob a entidade **Plano de inspeção**, com o de/para dos valores. A **decisão de inspeção em si não aparece na Auditoria** — o registro dela são a linha do livro de movimentações e o próprio registro da inspeção.

### 15.2.2 Cadastrar o plano de inspeção

A janela **Plano de inspeção** abre pelo botão de mesmo nome em cada linha de **Almoxarifado → Materiais**. Ela lista as características **ativas** do material e, num bloco separado que abre e fecha, as **inativas**.

Cada linha tem **característica**, **unidade**, **valor nominal**, **desvio inferior** e **desvio superior** — e, ao lado, a **faixa resultante já calculada**: `[valor nominal + desvio inferior ; valor nominal + desvio superior]`. A faixa aparece enquanto se digita, e existe para tornar visível a regra que mais se erra: **os desvios têm sinal**. Um plano unilateral escrito `+0,005` e `+0,021` sobre nominal `10` mostra `[10.005 ; 10.021]`, com os dois limites **acima** do nominal; uma tolerância simétrica se escreve `-0,1` e `+0,1`.

**Valor nominal `0` é válido** (batimento, planeza, folga). **Desvio deixado em branco vale zero**, e uma característica com os dois desvios zerados é faixa de largura zero — a medida tem de bater o nominal exatamente. É plano válido, não plano vazio.

**Vírgula decimal é aceita** e convertida (`10,5` vale `10.5`). O que não é número é recusado **antes de qualquer envio**, com o motivo: *"Informe o valor nominal."* para campo vazio, e *"Valor medido inválido..."* — no plano, *"Valor nominal inválido: "⟨o que foi digitado⟩". Use ponto ou vírgula decimal (ex.: 10,5)."*

Recusas do sistema ao salvar:

| Situação | Mensagem |
|---|---|
| Duas características com o mesmo nome, ativas, no mesmo material | *"Já existe esta característica no plano deste material"* |
| Desvio inferior maior que o superior | *"O desvio inferior não pode ser maior que o superior"* |
| Salvar uma linha que não mudou | *"Nada mudou nesta característica."* (aviso, não erro — nada é enviado) |

**Desativar não apaga: libera o nome.** A característica sai da lista de ativas, deixa de aparecer no formulário de inspeção e **continua** aparecendo nas medidas já registradas. Como o nome fica livre, ele pode ser recriado — e aí **reativar a antiga é recusado**: *"Já existe uma característica ativa chamada "⟨nome⟩". Renomeie ou desative a outra antes de reativar esta."* Desativar algo que já estava inativo responde *"Esta característica já estava inativa."* — aviso, não erro.

**Editar o plano não reescreve inspeção antiga.** Cada medida guarda o nominal e a tolerância que valiam no dia, e é por isso que o plano pode ser corrigido à vontade. Pela mesma razão, **o material de uma característica não pode ser trocado**: seria mover a característica deixando as medidas já gravadas contando a história do material antigo. Quem errou o material desativa e cria no certo.

**Quem pode:** a permissão é **Gerenciar plano de inspeção**, dos perfis **Administrador**, **Qualidade** e **Engenharia** — quem especifica tolerância. Ela é **diferente** da de decidir inspeção: Almoxarife inspeciona e não cadastra plano; Engenharia cadastra plano e não inspeciona. Quem não tem a permissão vê *"Sem permissão para gerenciar o plano de inspeção — seu perfil é ⟨o seu⟩. Solicite acesso a um administrador."* e a janela não abre. **Ler** o plano é liberado a qualquer usuário do módulo, porque quem inspeciona precisa saber o que medir. Criar, editar e desativar característica aparece na **Auditoria**, sob a entidade **Plano de inspeção**, com o de/para dos valores.

### 15.2.3 Reler uma inspeção já decidida

A aba **Histórico**, na tela de Inspeções, lista as inspeções **já decididas**, da mais recente para a mais antiga: data, material (com código, recebimento e nota fiscal), quantidade aprovada e reprovada, os problemas identificados como etiquetas — ou **Conforme** quando não houve nenhum —, o responsável e a contagem de medidas no formato `2 (1 fora)`.

**Clicar na linha abre o detalhe daquela inspeção**: as medidas, numa tabela com característica, nominal, faixa, valor medido, conforme ou não conforme e o instrumento usado; e, abaixo delas, os **anexos** (seção 15.2.4). Inspeção decidida sem medida também abre — ela mostra *"Sem medidas registradas"* no lugar da tabela, e o bloco de anexos do mesmo jeito.

**Os valores são os do dia da medição, não os de hoje.** Cada medida guarda uma cópia do nominal e da tolerância que valiam no ato — mudar o plano depois não altera o que esta tabela mostra. É o que permite defender uma decisão meses depois.

**A leitura é só leitura:** não há como reabrir uma inspeção, corrigir uma medida ou desfazer uma decisão. Ler o histórico e as medidas é liberado a qualquer usuário do módulo — inclusive quem não tem perfil atribuído —, enquanto **decidir** continua exigindo a permissão de inspecionar.

**Limite da lista:** a aba mostra as **100 mais recentes** e não avisa quando há mais. Não há paginação nem filtro por data; o filtro de **material** do topo da tela é o caminho para chegar a uma inspeção antiga de uma peça específica.

**Se a lista não carregar**, a aba mostra *"Não foi possível carregar o histórico de inspeções."*, a mensagem que o servidor devolveu e um botão **Tentar de novo** — nunca *"Nenhuma inspeção decidida ainda."*, que faria concluir que não há inspeções quando na verdade não foi possível perguntar.


### 15.2.4 Anexos de documento — onde existem, o que o sistema aceita e quem pode o quê

O bloco **Anexos** é o lugar onde um documento fica **preso ao registro a que ele pertence**, dentro do sistema, em vez de viver numa pasta de rede ou no e-mail de quem recebeu. Ele existe em **seis** lugares do módulo, e é **o mesmo bloco em todos**: mesma lista, mesmas regras de arquivo, mesmas permissões, mesmo registro de quem baixou. Esta seção descreve as regras de uma vez; as seções de cada tela apontam para cá.

| Onde | Como chegar | O que costuma ficar ali |
|---|---|---|
| **Inspeção** | Inspeções → aba **Histórico** → clicar na linha; o bloco fica abaixo das medidas | certificado do fornecedor, relatório dimensional, fotos da peça |
| **Material** | Materiais → **clipe** na coluna de ações da linha → janela **Anexos do material** | ficha técnica, desenho, catálogo do fabricante |
| **Requisição** | Almoxarifado → Requisições → abrir a requisição; o bloco é o fim do painel de detalhe | desenho da peça, autorização, documento do pedido |
| **Recebimento** | Recebimentos → abrir o recebimento; o bloco é o fim do painel de detalhe | nota fiscal digitalizada, boleto, certificado que veio com a carga |
| **Devolução** | Devoluções → **clipe** na coluna de ações da linha → janela **Anexos da devolução** | comprovante assinado, foto do estado em que o material voltou |
| **Item de remessa a terceiros** | Remessas a Terceiros → abrir a remessa → **clipe** na linha **do item** → janela **Anexos do item da remessa** | certificado do serviço (galvanização, pintura, tratamento), laudo |

**Dois detalhes de comportamento que valem saber antes de procurar o bloco:**

- **O bloco só existe em registro já salvo.** Material em cadastro, requisição em rascunho, recebimento em digitação, devolução no formulário de criação e item de remessa ainda não salvo **não** têm o bloco nem o clipe: o documento precisa de um registro a que se prender, e ele só existe depois de gravado. O recebimento é o caso mais confortável, porque o sistema abre o detalhe dele assim que é salvo — a nota pode ser anexada no mesmo fôlego.
- **Na remessa a terceiros, o anexo é do ITEM, não da remessa.** Cada linha da tabela de itens tem o seu próprio clipe, e o documento anexado num item não aparece nos outros.

Cada anexo aparece com o **tipo**, a descrição (se houver), o nome do arquivo, o tamanho, **quem enviou** e **quando**. Registro sem nenhum documento mostra *"Nenhum anexo."*.

**O que o sistema aceita:**

| Regra | Comportamento |
|---|---|
| Formatos | PDF, JPG, PNG e WEBP. Outro formato é recusado com *"Anexo deve ser PDF ou imagem"* |
| Tamanho | Até 10 MB por arquivo. Acima: *"Arquivo excede o limite de 10 MB"* |
| Arquivo | Obrigatório. Enviar sem escolher devolve *"Arquivo é obrigatório"* |
| Registro de destino | Tem de existir. Se o registro (a inspeção, o material, a requisição, o recebimento, a devolução ou o item de remessa) não existir mais, o envio é recusado com *"Registro não encontrado para anexar"* e o arquivo é descartado |

**O nome que o sistema guarda no servidor não é o nome que você enviou.** O arquivo é gravado com um nome próprio e com a extensão correspondente ao **tipo real declarado no envio** — nunca a extensão que veio no nome. Um arquivo chamado `nota-fiscal.exe` enviado como PDF é guardado como PDF; nada com extensão executável chega ao servidor. O nome original continua guardado e é o que aparece na tela e o que você recebe ao baixar, **inclusive com acentos e traços longos**: `Certificado nº 123 — aço.pdf` volta exatamente assim.

**Baixar exige estar logado.** O anexo não é um endereço público: quem não estiver autenticado no sistema não alcança o arquivo, mesmo com o endereço em mãos. Isso vale para os anexos — outros arquivos do módulo, como a foto do material e o certificado do lote, seguem regra diferente.

**Remover esconde, não apaga.** O anexo removido some da lista imediatamente e a remoção fica na trilha de auditoria com quem removeu, mas **o arquivo continua guardado no servidor**. Isso é deliberado: uma linha de auditoria que aponta para um arquivo inexistente não prova nada. Tentar remover o mesmo anexo duas vezes devolve *"Anexo não encontrado"* em vez de repetir sucesso.

**Se o registro existir mas o arquivo tiver se perdido** — restauração de banco sem restauração dos arquivos, por exemplo — o download responde *"Arquivo do anexo não encontrado"*, mensagem diferente de *"Anexo não encontrado"*. A distinção importa: uma coisa é o documento ter sido removido, outra é o arquivo ter sumido do disco.

**Quem pode o quê:**

| Perfil | Ver e baixar | Anexar | Remover |
|---|---|---|---|
| Administrador, Almoxarife | sim | sim | **sim** |
| Compras, Produção, Engenharia, Gestor, Qualidade | sim | sim | não |
| Consulta | sim | não | não |

A permissão de **anexar** é larga porque anexar é ato de quem opera: compras anexa a nota fiscal do recebimento, a qualidade anexa o certificado e o relatório, a produção anexa o desenho. A de **remover** é estreita porque tirar um certificado de vista é apagar evidência. A tela **esconde** o que o perfil não pode — quem não anexa não vê o formulário, quem não remove não vê o botão de remover —, e mesmo que alguém alcance a operação por outro caminho o sistema recusa.

**Baixar fica registrado.** Enviar, baixar e remover anexo aparecem na tela de Auditoria como **Anexo enviado**, **Anexo baixado** e **Anexo removido**, com o nome de quem fez e a hora. O download é a **única leitura registrada** do módulo inteiro, e o motivo é a permissão larga: como qualquer pessoa com acesso ao almoxarifado baixa qualquer anexo, o registro é o que permite saber depois quem viu o quê.

**Onde anexo ainda NÃO existe, e é bom saber antes de procurar:**

- **Na remessa a terceiros como um todo.** O clipe é **por item**; a remessa inteira não tem um lugar próprio. Um documento que vale para a remessa toda — a nota de remessa, por exemplo — ou é anexado num dos itens, ou é repetido em cada um.
- **Durante a criação de qualquer registro.** Não há como anexar enquanto o material, a requisição, o recebimento, a devolução ou o item de remessa ainda está sendo digitado: é preciso salvar e abrir o registro.
- **Na lista, não há contador de anexos.** Nenhuma tela mostra "3 anexos" ao lado da linha — para saber se um registro tem documento, é preciso abrir o bloco. Isso é deliberado: um contador obrigaria o sistema a consultar os anexos de **cada linha** ao carregar a lista, e uma lista de centenas de materiais ficaria lenta por um dado que quase nunca é olhado.
- **Nas telas de Requisições de Material dos outros módulos** (Comercial, Frota, Compras, Financeiro, Fábrica e Engenharia). O bloco de anexos da requisição existe **apenas** em Almoxarifado → Requisições — ver 7.7.
### 15.3 Bloqueio e desbloqueio avulso

Nem todo bloqueio nasce da inspeção. Avaria encontrada na prateleira, material suspeito, material segurado por decisão da qualidade: para isso existem, no topo da tela de Inspeções, os botões **Bloquear Material** e **Desbloquear Material**.

Os dois exigem **material**, **quantidade** e **justificativa**, e nenhum dos três pode ficar em branco:

| Situação | Mensagem |
|---|---|
| Sem justificativa | *"Justificativa é obrigatória para bloqueio"* / *"Justificativa é obrigatória para desbloqueio"* |
| Quantidade em branco, zero, negativa ou não numérica | *"Quantidade é obrigatória para bloqueio e tem de ser um número maior que zero"* |
| Desbloquear mais do que está bloqueado | *"Quantidade bloqueada insuficiente: 30"* |

O desbloqueio **nunca satura em silêncio**: pedir para desbloquear 50 quando há 30 bloqueados é recusado, e não devolve 30 fingindo que devolveu 50.

**O bloqueado de cada lote.** O bloqueio que nasce de uma **devolução para Quarentena** (12.6) fica registrado com o **lote** da peça
devolvida — o lote da entrega citada, ou o informado na devolução. O bloqueio feito por **Bloquear Material** fica com o lote quando ele é
indicado na janela (abaixo); sem indicar, conta como *"Sem lote"*. O sistema guarda, para cada material:

```
bloqueado do lote L = bloqueios com o lote L − desbloqueios do lote L   (os estornados não contam)
sem lote            = bloqueado total do material − soma dos lotes        (nunca abaixo de zero)
```

Ao escolher o material no **Desbloquear Material**, a janela consulta essa conta. Se o material tem bloqueado em algum lote — com ou sem
controle por lote: uma peça de material sem controle que saiu de um lote e voltou para a Quarentena também conta —, aparece o campo
**Lote**, obrigatório, com uma opção por lote (*"L1 — 2 bloqueado(s)"*) e, se houver, *"Sem lote — 3"*. Sem escolher, o botão
**Confirmar** responde *"Selecione o lote"*. Sem bloqueado em lote nenhum, a janela não tem o campo e o desbloqueio tira do *"Sem lote"*.
Trocar de material na janela limpa o lote escolhido.

As recusas do desbloqueio, nesta ordem (só a primeira que se aplica aparece):

| Situação | Mensagem |
|---|---|
| Lote que não existe, ou que é de outro material | *"Lote nao encontrado"* / *"O lote informado pertence a outro material"* |
| Pedir mais que o bloqueado total do material | *"Quantidade bloqueada insuficiente: 5"* |
| Escolher um lote e pedir mais que o bloqueado dele | *"Quantidade bloqueada insuficiente no lote L1: 2 UN"* |
| Escolher *"Sem lote"* (ou não ter o campo) e pedir mais que o *"Sem lote"* | *"Informe o lote: só 3 UN bloqueado(s) sem lote — o resto está em lote (L1: 2)"* |
| Pela integração, um lote que não é número inteiro positivo | *"lote_id deve ser um número inteiro positivo"* |

**Bloquear indicando o lote.** Num material com **Controle por lote** e sem número de série, ao escolher o material no **Bloquear
Material** a janela mostra o campo **Lote**, opcional: *"Sem lote (não indicar)"* (o bloqueio de sempre) e uma opção por lote com saldo,
com quanto ele tem livre para bloquear (*"L1 — 3 livre(s) para bloquear"*); o lote sem nada livre aparece apagado. Material sem
controle por lote, ou com número de série, não mostra o campo. O que o lote tem livre para bloquear:

```
livre do lote = máximo(0, saldo do lote − em inspeção no lote − bloqueado no lote (quarentena e bloqueio avulso) − reprovado na inspeção
                do lote − em terceiro do lote − separado do lote na caixa de requisições em andamento, com ou sem reserva)
```

O bloqueio com lote também tem de caber no bloqueável do material (abaixo). As recusas do bloqueio com lote, nesta ordem (só a primeira
que se aplica aparece):

| Situação | Mensagem |
|---|---|
| Pela integração, um lote que não é número inteiro positivo | *"lote_id deve ser um número inteiro positivo"* |
| Lote que não existe, ou que é de outro material | *"Lote nao encontrado"* / *"O lote informado pertence a outro material"* |
| Material sem controle por lote, ou com número de série | *"Bloquear indicando o lote só vale para material com controle por lote e sem número de série"* |
| Pedir mais que o bloqueável do material | *"Saldo disponível insuficiente para bloquear: 4 UN"* |
| Pedir mais que o livre do lote | *"Saldo livre do lote L1 insuficiente para bloquear: 1 UN"* |

A peça bloqueada com o lote fica no lote: para liberá-la, escolha o lote no **Desbloquear Material** (o *"Sem lote"* não a alcança), e
quem entrega, separa ou tira escolhendo o lote (a **Saída** e a **Perda** de Movimentações, a devolução ao cliente, o retalho, o
sucateamento) já não a conta como saldo do lote (7.5, 4.4). O estorno da entrada desse lote também não deixa o lote com menos peças que as
bloqueadas nele (6.10).

Liberar sem dizer o lote **nunca** tira de um lote: o sistema não adivinha qual peça saiu da quarentena. Dois desbloqueios do mesmo lote no
mesmo instante não liberam mais do que o lote tem — o segundo recebe a mensagem do lote.

**Descartar a peça que está na quarentena.** Uma baixa que precisaria do bloqueado é recusada (*"Material bloqueado não pode ser
utilizado"*). O caminho é
liberar **do lote da peça** no **Desbloquear Material** e, em seguida, lançar a **Perda** (ou a sucata, pelo processo próprio — seção 20)
**do mesmo lote**. Assim o livro mostra a entrada da devolução, o bloqueio, o desbloqueio e a baixa, todos com o mesmo lote.

**Quem conta o bloqueado do lote.** A aprovação, a separação, a entrega (o **Sai de** e a escolha automática do lote) descontam o
bloqueado do lote no lote dele (7.5); a Saída e a Perda da tela de Movimentações também (4.4). A peça reprovada na inspeção e o material em terceiros têm o lote no próprio documento (a inspeção e a
remessa) e não aparecem no campo **Lote**: a parte reprovada que ainda está bloqueada entra no *"Sem lote"*.

**O bloqueio não passa do que existe e não está retido.** A quantidade a bloquear tem de caber em:

```
bloqueável = físico − bloqueado − em inspeção − em terceiros − separado na caixa de requisições sem reserva
```

O **reservado não entra na conta**: a qualidade continua podendo bloquear material reservado — quem bloqueia não precisa liberar a reserva de uma requisição para segurar a peça suspeita. O que está separado na caixa de uma requisição sem reserva que o cubra (10.2) não se bloqueia por aqui: ele só sai pela entrega. Acima do bloqueável:

> *"Saldo disponível insuficiente para bloquear: ⟨n⟩ ⟨un⟩"*

e, quando há caixa, a mensagem ganha no fim o trecho que diz quanto está separado e para quais requisições (10.2). O número mostrado é o bloqueável, nunca negativo. Atenção: bloquear material reservado que já foi separado para uma requisição, além do que estava livre, deixa o disponível do material negativo — e aí **nada** dele sai pela entrega, nem o que o bloqueio não tocou (7.5): a fila mostra *Aguardando saldo* e a recusa da entrega nomeia o bloqueio e a saída (liberar da reserva da requisição o que está retido, ou desbloquear).

Perfil exigido para bloquear e desbloquear: **ajustar estoque** (Administrador e Gestor). Ele é **diferente** do de decidir inspeção — quem decide inspeção não necessariamente pode bloquear material avulso.

**Há outros dois caminhos para tirar material do bloqueio, e nenhum deles passa por estes botões** —
os dois vivem no documento de **não conformidade** que a reprovação gerou:

- **aceitar** o documento (*Aceitar* ou *Aceitar sob desvio*) devolve ao disponível a quantidade que
  aquela inspeção reprovou, e quem faz isso é quem pode **decidir não conformidade** (Administrador e
  Qualidade) — ver **15b.4-bis**;
- **registrar a execução** de um documento decidido *Devolver ao fornecedor* **tira o material do
  prédio**: baixa o físico e o bloqueado juntos, e quem faz isso é quem pode registrar a execução do
  encaminhamento (Administrador, Qualidade e Compras) — ver **15b.4-ter**.

Os três caminhos existem de propósito e não se substituem: estes botões soltam **qualquer quantidade
de qualquer material**, a qualquer momento, e por isso continuam restritos ao ajuste de estoque; os
dois do documento agem **só sobre o que aquela inspeção reprovou**, uma vez, com o número do
documento gravado no livro.

### 15.4 O que material bloqueado deixa de poder fazer

Bloqueado é um **estado administrativo**, não uma ausência física. O material continua no galpão, continua valendo dinheiro e continua sendo contado no inventário.

| Operação | Material bloqueado |
|---|---|
| Sair (saída, produção, montagem, assistência) | **Não** |
| Ser sucateado ou baixado como perda | **Não** |
| Ser reservado para uma OS ou projeto | **Não** |
| Atender requisição | **Não** |
| Ser enviado a um terceiro | **Não** |
| Ser devolvido ao cliente dono | **Não** |
| Ser devolvido ao **fornecedor**, pelo registro da execução da não conformidade (15b.4-ter) | **Sim** — é a única saída que consome justamente a parcela bloqueada |
| Ser transferido de prateleira | Sim |
| Ser contado no inventário | **Sim** |
| Entrar no valor total do estoque | **Sim** |

A razão de tudo isso é uma só: material bloqueado sai do **saldo disponível** (6.1), e é o saldo disponível que autoriza qualquer saída. A tentativa de usar material bloqueado é recusada com *"Material bloqueado não pode ser utilizado"*.

A exceção da devolução ao fornecedor não é uma brecha nessa regra, é o outro lado dela: aquela baixa
existe **para** desfazer a retenção, baixa físico e bloqueado ao mesmo tempo e só nasce de dentro do
documento que decidiu devolver — o formulário de Movimentações não a oferece (6.3).

---

## 15b. Não conformidades

### 15b.1 O que é

Uma **não conformidade** é o documento que registra um problema com material que entrou — e, mais
importante, **o que se decidiu fazer a respeito**. Ela tem número próprio (`NC-` seguido de 16
caracteres), fica guardada para sempre e vive na tela **Almoxarifado → Não Conformidades**.

O documento serve a dois públicos que enxergam o mesmo fato de ângulos diferentes:

- o **almoxarifado**, que na conferência vê que chegou quantidade diferente da esperada;
- a **qualidade**, que na inspeção reprova parte do material.

São **um documento só**, com um campo dizendo a **origem** (*Recebimento* ou *Inspeção*). Dois
documentos separados dariam dois números para o mesmo problema.

### 15b.2 Como o documento nasce

Ele nasce **sozinho**, em três momentos:

| Momento | O que dispara | Origem e tipo |
|---|---|---|
| Conferência de recebimento | o campo **"Qtd. conferida"** salvo com quantidade diferente da esperada — é aqui que alguém **digita** o número (14.2b) | Recebimento · Quantidade |
| Preenchimento dos dados fiscais | o mesmo fato, pela segunda porta: o modal da NF **não tem campo de quantidade**, mas **reenvia** ao servidor a quantidade já gravada | Recebimento · Quantidade |
| Decisão de inspeção | quantidade reprovada maior que zero | Inspeção · o tipo mais específico |

**"Diferente" tem régua**, e é a mesma do resto do módulo: a diferença precisa ser maior que
0,000000001. Sem essa margem, uma conta com casas decimais — receber 20,1 kg em duas pesagens de 2,2
e 17,9 — produziria diferenças fantasmas da ordem de 0,000000000000003 e abriria documento contra
quem acertou.

**Quando a origem é a inspeção e há mais de um problema marcado** (por exemplo, dano físico **e**
certificado ausente), nasce **um** documento, com o tipo da causa mais específica, nesta ordem:
material incorreto → dano físico → dimensional → certificado ausente → quantidade. As outras
marcações ficam descritas no documento; o tipo serve para agrupar e filtrar, não para contar a
história inteira.

**Não existe botão de abrir um documento à mão.** A abertura manual existe no sistema, mas não tem
tela: registrar formalmente um certificado ausente **sem** reprovar na inspeção não tem caminho de
clique hoje.

### 15b.3 O fato é congelado; a decisão é gravada

No momento em que nasce, o documento **copia** o que se esperava, o que foi recebido e a diferença.
Esses números não são recalculados depois: o documento conta o que foi observado.

Enquanto o documento está **Aberto**, ele ainda acompanha o fato:

| O que você faz | O que acontece com o documento |
|---|---|
| Confere de novo com outra quantidade ainda divergente | **Os números são atualizados** — continua sendo **um** documento |
| Confere de novo e a diferença **desaparece** | O documento é **cancelado sozinho**, com o motivo: *"Divergência corrigida na reconferência: recebida ⟨X⟩ de ⟨Y⟩ esperada"* |
| Salva a conferência **sem mudar nada** depois de o documento ter sido decidido | **Nada acontece** — documento encerrado não reabre, e não nasce outro |
| Confere de novo um recebimento **que já deu entrada no estoque** | **A conferência é recusada** (14.2b) — o documento fica como está |

A última linha é a que mais importa: depois que a nota foi processada — material no estoque, conta a
pagar gerada —, o documento **não pode ser apagado nem reescrito** por uma correção posterior. Se a
contagem estava errada, o estoque se corrige por um **ajuste** (Movimentações), e o documento continua
contando o que foi observado na conferência.

### 15b.4 Decidir

A decisão é o que dá sentido ao documento. Na linha **Aberta**, o botão de decidir abre um
formulário com **seis** escolhas — e a **justificativa**:

| Decisão | Significa |
|---|---|
| **Aceitar** | o material serve como está |
| **Aceitar sob desvio** | está fora do especificado, mas serve nesta aplicação |
| **Devolver ao fornecedor** | volta para quem mandou |
| **Substituição** | o fornecedor manda outro no lugar |
| **Análise da Engenharia** | a Engenharia decide o destino |
| **Sucatear** | vira sucata |

**A justificativa é obrigatória.** Sem ela o sistema recusa com *"Justificativa é obrigatória para
decidir a não conformidade"* — é o único registro de **por quê**, que é a razão de o documento
existir. Decidir grava também **quem** decidiu e **quando**. A **decisão** é conferida **antes** da
justificativa: confirmar o formulário em branco mostra primeiro *"Escolha a decisão"*.

Depois de gravada a decisão, a tela **larga o filtro de status** e volta a mostrar *Todos os
status*, para que a linha recém-decidida **continue à vista** com a decisão e o nome de quem
decidiu — com o filtro preso em *Abertas* ela sumiria no mesmo instante em que fosse decidida. O
filtro de **origem**, se estiver escolhido, permanece.

Um documento só é decidido **uma vez**. Se alguém decidiu no intervalo, a segunda tentativa recebe
*"Esta não conformidade já foi encerrada"*.

**A decisão já nasce dizendo se ainda falta alguém executá-la.** No mesmo instante em que é gravada,
o documento recebe um **estado de execução**: as duas decisões de aceitação nascem como *Não se
aplica* (elas se executam ali mesmo), e as outras quatro nascem **Pendente**, esperando o segundo
gesto descrito em 15b.4-ter.

### 15b.4-bis O que a decisão faz com o saldo

**As duas decisões de aceitação liberam o material; as outras quatro não tocam no estoque.**

Quando o documento veio de uma **inspeção** e é a aceitação de uma reprovação, decidir **Aceitar**
ou **Aceitar sob desvio** faz o sistema devolver ao disponível, sozinho, a quantidade que aquela
inspeção reprovou — a mesma que estava em **bloqueado** (15.3). A movimentação nasce como um
**Desbloqueio** no livro, com o motivo *"Liberação por não conformidade"* e o **número do
documento** no campo de documento vinculado, e leva a justificativa da decisão. Logo em seguida, o
liberado é **reservado** para as requisições que esperavam aquele material, na ordem da **Fila de
separação** (9.3c), e o solicitante recebe *"Material liberado para a sua requisição"* (21c.1) — só o que
sobrar fica livre. A reserva é consequência da decisão: se ela falhar, a decisão vale do mesmo jeito.

**Decidir *Devolver ao fornecedor*, *Substituição*, *Análise da Engenharia* ou *Sucatear* não muda
saldo nenhum neste clique.** Essas quatro registram o que se **decidiu** e deixam o documento
**Pendente de execução**: falta alguém confirmar que o encaminhamento foi cumprido (15b.4-ter). Até
esse registro, o material reprovado continua **bloqueado** na prateleira.

Das quatro, **duas chegam a baixar estoque — e nunca no clique da decisão**:

- ***Devolver ao fornecedor*** baixa no **registro da execução** (15b.4-ter);
- ***Sucatear*** baixa pelo **processo de sucateamento** aberto na própria não conformidade — o botão
  **Solicitar sucateamento** (20.2b) —, na **segunda aprovação** do sucateamento, que é também o que
  registra a execução do documento.

*Substituição* e *Análise da Engenharia* não mexem em saldo nem quando executadas: pedir a reposição
ao fornecedor e cumprir o destino que a Engenharia definiu continuam sendo gestos próprios, nas telas
de sempre.

**A tela diz, em todos os casos, o que aconteceu com o saldo** — porque "não mexeu" é informação, e
não ausência dela. O aviso de sucesso da **decisão** traz uma destas frases:

| O que a tela diz | Quando |
|---|---|
| *"N liberado(s) do bloqueio"* | a aceitação liberou N unidades |
| *"Esta decisão não altera o saldo"* | a decisão é uma das quatro que deixam o documento pendente de execução |
| *"Esta não conformidade não tem material bloqueado para liberar"* | o documento veio de **recebimento** (faltar material não bloqueia nada), ou a inspeção não reprovou quantidade nenhuma |
| *"O material desta inspeção já havia sido liberado"* | outro documento da mesma inspeção já liberou |
| *"O material desta inspeção já saiu do estoque — a decisão foi registrada sem liberar saldo"* | o material daquela inspeção já foi **devolvido ao fornecedor** ou **sucateado** por outro documento — liberar soltaria bloqueio de outra origem |
| *"Não conformidade aberta manualmente não libera saldo"* | o documento foi criado à mão, e não pelo registro automático da reprovação |
| *"Material inativo — a decisão foi registrada sem liberar saldo"* | o material foi desativado no cadastro depois da reprovação |
| *"O material já havia sido desbloqueado fora do documento — a decisão foi registrada sem liberar saldo"* | o bloqueio do material é **menor** que a quantidade reprovada: alguém já o desbloqueou pela tela de Movimentações |

**A liberação acontece uma vez por inspeção, não por documento.** Se a mesma inspeção tiver mais de
um documento e os dois forem aceitos, só o primeiro libera; o segundo grava a decisão e avisa que o
material já havia sido liberado. ⚠️ **E a quantidade liberada é a reprovada INTEIRA daquela
inspeção** — se um documento da mesma inspeção tiver sido decidido *Devolver*, a aceitação do outro
solta também a parte que se pretendia devolver.

**Quando a parte reprovada já saiu pelo Desbloquear "Sem lote", a aceitação é recusada.** A aceitação libera sem dizer o lote, e por
isso só tira do *"Sem lote"* do material (15.3) — a reprovação conta lá. Se alguém já liberou parte dela pelo **Desbloquear Material**
escolhendo *"Sem lote"*, e o que sobrou sem lote não cobre a reprovação (o resto do bloqueado está em lotes), a decisão é recusada e o
documento continua Aberto: *"Não é possível liberar pela não conformidade: só 2 UN do bloqueado está sem lote e a reprovação tem 3 UN —
parte dela pode já ter sido liberada pelo Desbloquear (o resto do bloqueado está em lote: L1: 2). Bloqueie de novo, sem lote, o que falta
e aceite outra vez, ou registre outra decisão"*. Assim a aceitação nunca solta uma peça de um lote em quarentena.

**Dois estados conhecidos não travam o documento: ele fecha e a tela diz por quê.**

- **O material já foi desbloqueado à mão.** Se o bloqueio do material for menor que a quantidade
  reprovada — porque alguém desbloqueou pela tela de Movimentações —, a decisão **é gravada** e o
  saldo não muda.
- **O material foi desativado** no cadastro depois da reprovação: idem.

Em ambos, recusar a decisão deixaria o documento **aberto para sempre**, cobrando todo dia no
cartão de alerta, e a única saída seria registrar uma decisão falsa só para fechá-lo. **A recusa
continua valendo para falha inesperada do sistema:** aí a decisão **não** é gravada, e o documento
permanece Aberto para ser decidido de novo.

**A liberação não pode ser desfeita pelo livro.** A movimentação de *Desbloqueio* que a decisão
gera **recusa o estorno**, com *"Liberação por não conformidade não pode ser estornada pelo livro —
o documento continuaria dizendo 'aceito' com o material bloqueado"*. Estorná-la devolveria o
material ao bloqueio deixando o documento afirmando que ele foi aceito — e sem saída, porque um
documento decidido não se decide de novo. Um *Desbloqueio* **avulso** (15.3) continua estornável.

⚠️ **Dois portões: o bloqueio é do material, o status é do lote.** Em material com **controle por
lote**, liberar o documento **não reabilita o lote**. Se o lote estiver **Reprovado** (4), o saldo
disponível sobe e a saída continua sendo recusada com *"Lote ⟨código⟩ esta reprovado e nao pode ser
utilizado"*. Para o material sair, é preciso um segundo gesto: voltar o lote para **Ativo** na tela
de Lotes, com justificativa.

**A liberação vale só para inspeções decididas a partir da versão que a introduziu.** Reprovações
anteriores continuam saindo do bloqueio pelo caminho manual, na tela de Movimentações, com a
permissão **ajustar_estoque**. Não é limitação por descuido: se documentos pudessem liberar
reprovações antigas, bastaria criar um apontando para qualquer inspeção do passado para soltar
material bloqueado por outro motivo — sem passar pela permissão de ajuste de estoque. Pela mesma
razão, documento **aberto à mão** não libera.

### 15b.4-ter Registrar a execução — o segundo gesto

Decidir e executar são **dois atos separados, com donos e datas diferentes**. Quem decide diz o que
fazer com o material; quem registra a execução confirma que **foi feito**. O documento guarda os
dois, cada um com o seu autor e a sua data — e é isso que permite responder à pergunta que a
decisão sozinha não responde: *o material já saiu?*

- **Aceitar** e **Aceitar sob desvio** se executam no mesmo ato da decisão, porque é ali que elas
  liberam o material (15b.4-bis). Esses documentos nascem com execução **"Não se aplica"** e **não
  têm botão de execução**.
- **Devolver ao fornecedor**, **Substituição**, **Análise da Engenharia** e **Sucatear** deixam o
  documento com execução **"Pendente"**.

#### A coluna Execução

| O que aparece | Significa |
|---|---|
| *(um travessão)* | o documento **ainda não foi decidido** — não há execução a mostrar. É também o que aparece no documento **cancelado que nunca chegou a ser decidido**, porque ali também não havia cobrança nenhuma |
| **Pendente** | decidido, esperando alguém confirmar que o encaminhamento foi cumprido |
| **Executada** | cumprido — com o **nome de quem registrou** e a data e hora |
| **Não se aplica** | a decisão foi uma das duas de aceitação, que já se executou no clique da decisão |
| **Deixou de ser cobrada** | o documento foi **cancelado** enquanto a execução ainda estava Pendente — a decisão continua gravada, e a cobrança terminou (15b.4-quater) |

Travessão e *Pendente* são propositalmente diferentes: tratar documento não decidido como pendente
de execução faria a fila parecer maior do que é, com trabalho que ninguém decidiu ainda. E
*"Deixou de ser cobrada"* é propositalmente diferente do travessão: nesta linha **havia** uma
execução pendente e alguém a encerrou, com motivo — o travessão diria que nunca houve cobrança.

#### O botão e o modal

O botão **Registrar execução** aparece **só** na linha de documento **Decidido** com execução
**Pendente** — nas outras a operação seria recusada, e botão que erra sempre é armadilha, não
controle. Ele também **só aparece para quem tem a permissão**: é um dos dois botões desta tela que a
falta de perfil **esconde** em vez de recusar no clique (o outro é o de cancelar, 15b.4-quater), e
pela mesma razão nos dois — quem registra a execução (Compras) não é quem decide nem quem cancela
(Qualidade), e deixar o botão visível para a plateia errada seria um convite permanente a uma recusa
que não é engano dela. O botão de **decidir**, cuja plateia é a mesma de quem olha a lista, continua
recusando no clique. Quem autoriza continua sendo o servidor.

O botão abre o modal **"Registrar execução de ⟨número do documento⟩"**, que mostra o **material**, a
**decisão** gravada e um campo **Observações** — **opcional**, e é o lugar do número da nota de
devolução, da transportadora, de quem recebeu do outro lado.

O texto do modal muda com a decisão, porque o efeito muda:

- em **Devolver ao fornecedor**, ele pede que se confirme que o material **saiu de fato** para o
  fornecedor, e avisa que **é este registro que dá a baixa no estoque — antes dele o material segue
  retido**;
- em **Sucatear**, ele diz que o sucateamento do material reprovado é feito em **Solicitar
  sucateamento**, que a baixa acontece na **segunda aprovação** do sucateamento e que é ela que
  registra esta execução — e que aqui só se registra quando o sucateamento não é possível. Este
  modal tem um segundo campo, **Motivo para registrar sem baixa** (ver *A execução de Sucatear*,
  abaixo);
- em **Substituição** e **Análise da Engenharia**, ele diz que a decisão **não movimenta estoque**:
  o registro guarda a data, o autor e a observação de que o encaminhamento foi cumprido.

#### O que a execução de *Devolver ao fornecedor* faz com o saldo

**É ela que dá a baixa.** Sai a quantidade que aquela inspeção **reprovou**, baixando ao mesmo
tempo o **saldo físico** e o **saldo bloqueado** — é a única saída do módulo que consome justamente
a parcela bloqueada, que todas as outras são recusadas por tocar (15.4).

Em material com **controle por lote**, a baixa sai da **linha do lote que entrou naquele
recebimento**: o lote do item inspecionado, não uma escolha de tela.

**De qual endereço sai.** A baixa sai primeiro do **endereço onde aquele item do recebimento entrou** (14.3b) — mesmo
que o material tenha entrado em endereços diferentes na mesma nota, ou que o padrão tenha outras peças, boas. Se esse
endereço não tiver a quantidade inteira, o sistema completa com os outros endereços que têm o material, e o livro
registra o endereço de entrada como origem. Se o endereço de entrada tiver sido **desativado ou bloqueado** depois, a
execução não é recusada: a baixa sai como qualquer saída sem endereço declarado, começando pelo endereço padrão.

A movimentação aparece no **livro de movimentações** (6) com o motivo **"Devolução ao fornecedor"** e
com o **número do documento de não conformidade** no campo de documento vinculado. A observação que
você escreveu vai como justificativa do movimento; se você não escrever nada, o sistema grava uma
dizendo que aquilo é a execução da devolução decidida naquele documento.

**A trilha guarda a execução como um ato próprio**, e não como uma segunda versão da decisão: na
tela de Auditoria (5.8) ela aparece como *Não conformidade executada*, com quem registrou, quando, a
decisão que estava valendo e a observação como justificativa. São dois atos, com dois autores e duas
datas, e a trilha os separa.

⚠️ **A situação do lote continua valendo, e ela é verificada antes.** Lote **vencido** sai por aqui —
devolver ao fornecedor é uma das razões mais comuns de um lote vencido deixar o estoque, e barrá-lo
o deixaria preso para sempre. Mas lote **Bloqueado** ou **Reprovado** não sai nem por aqui: a
recusa é a mesma de qualquer saída (*"Lote ⟨código⟩ esta reprovado e nao pode ser utilizado"*), e
reabilitar o lote é um segundo gesto, na tela de Lotes, com justificativa.

⚠️ **A reprovação liberada pelo Desbloquear *"Sem lote"* não sai de novo por aqui.** A reprovação da inspeção fica no bloqueado
**sem lote** do material. Se ela já foi solta pelo **Desbloquear** sem indicar lote e o que resta bloqueado no material é de lote (outro
lote bloqueado), a execução é recusada antes de mexer em qualquer coisa — o documento continua decidido, com a execução pendente:

> *"Não é possível devolver pela não conformidade: só 0 UN do bloqueado está sem lote e a reprovação tem 2 UN — parte dela pode já ter sido
> liberada pelo Desbloquear (o resto do bloqueado está em lote: L2: 4). Bloqueie de novo, sem lote, o que falta e registre a execução outra
> vez, ou cancele a não conformidade"*

Quando o lote da inspeção já não tem as peças da reprovação (por exemplo, a entrada dele foi estornada), o fim da frase muda para *"O lote
L1 tem só 1 UN, menos que a reprovação: cancele a não conformidade"*. Sem nenhum lote bloqueado no material, vale a regra de sempre
(*"O material já havia saído do bloqueio — a execução foi registrada sem mover saldo"*, na tabela abaixo).

#### O aviso de sucesso

O aviso traz sempre *"Execução de ⟨número do documento⟩ registrada!"* e, quando há o que dizer sobre
o saldo, a frase que explica o que aconteceu com ele:

| O que a tela diz | Quando |
|---|---|
| *"⟨N⟩ devolvido(s) ao fornecedor"* | a devolução baixou N unidades — o caso normal |
| *"Esta execução não altera o saldo"* | a decisão é *Substituição* ou *Análise da Engenharia* — ou *Sucatear* num documento aberto à mão, em material com número de série, ou sem lote identificável |
| *"Só a não conformidade aberta pela reprovação da inspeção devolve material"* | o documento foi aberto à mão, e não pelo registro automático da reprovação |
| *"O material desta inspeção já havia sido devolvido"* | o material daquela inspeção já tinha saído |
| *"O material já havia saído do bloqueio — a execução foi registrada sem mover saldo"* | o bloqueio do material é **menor** que a quantidade reprovada: alguém já o soltou pela tela de Movimentações |
| *"Não há saldo físico deste material — a execução foi registrada sem mover saldo"* | o saldo físico não cobre a quantidade reprovada |
| *"Material inativo — a execução foi registrada sem mover saldo"* | o material foi desativado no cadastro depois da reprovação |
| *"Esta não conformidade não tem material reprovado para devolver"* | a inspeção do documento não tem quantidade reprovada |
| *"O material desta inspeção já havia sido liberado por outra não conformidade — a execução foi registrada sem mover saldo"* | outro documento da mesma inspeção foi **aceito** e já soltou a retenção daquela inspeção |
| *"O material desta inspeção já havia sido sucateado — a execução foi registrada sem mover saldo"* | o material daquela inspeção já foi para o **sucateamento** por outro documento |
| *"O material desta inspeção já havia sido devolvido ao fornecedor — a execução foi registrada sem mover saldo"* | (num *Sucatear*) o material daquela inspeção já foi **devolvido** por outro documento |
| *"Esta não conformidade não tem material reprovado para sucatear — a execução foi registrada sem mover saldo"* | (num *Sucatear*) a inspeção do documento não tem quantidade reprovada |
| *"A execução foi registrada sem baixa, pelo motivo informado — o material continua bloqueado"* | (num *Sucatear*) o sucateamento não era possível pelo lote ou por ser material de cliente, e o **Motivo para registrar sem baixa** foi preenchido |

#### A execução de *Sucatear* — o registro é a segunda aprovação do sucateamento

Num documento decidido **Sucatear**, quem dá a baixa **não** é este botão: é o sucateamento aberto
pela própria não conformidade (**Solicitar sucateamento**, 20.2b), na segunda aprovação — e é essa
aprovação que grava a execução do documento, com a data, o autor e a movimentação. Por isso o
**Registrar execução** de um *Sucatear* se comporta assim:

| Situação | O que acontece |
|---|---|
| O sucateamento **é possível** | **Recusa:** *"Esta não conformidade pede sucateamento: o almoxarifado registra em "Solicitar sucateamento" (duas aprovações) — a execução fica registrada na segunda aprovação."* |
| Já existe um sucateamento **esperando assinatura** para o documento | **Recusa:** *"Já existe o sucateamento SUC-⟨n⟩ desta não conformidade aguardando aprovação no almoxarifado."* |
| O **lote** do material reprovado não está **Ativo** (o caso típico do material com controle de certificado, cujo lote nasce Bloqueado) | **Recusa:** *"O lote ⟨L⟩ está ⟨status⟩ (⟨motivo do lote⟩): libere o lote para sucatear o reprovado, ou registre a execução sem baixa informando o motivo."* |
| O lote **não tem mais** a quantidade reprovada (saiu por outra saída) | **Recusa:** *"O lote ⟨L⟩ tem ⟨s⟩ ⟨un⟩ em estoque, menos que o reprovado (⟨q⟩) — o reprovado já saiu do lote; registre a execução sem baixa informando o motivo"* |
| O material é **de cliente** | **Recusa:** *"Material de cliente: o sucateamento precisa da OS ou do projeto do cliente — solicite pela API informando os_origem_id/projeto_origem_id, ou registre a execução sem baixa informando o motivo"* |
| O sucateamento é **impossível por saldo** (o material já saiu do bloqueio ou do físico, já foi devolvido, sucateado ou liberado, ou foi desativado) | Registra **sem mover saldo**, com a frase correspondente da tabela acima |

Nos três casos de **lote** e de **material de cliente**, preencher o campo **Motivo para registrar sem
baixa** faz o registro passar **sem baixa**: o material **continua bloqueado**, e o motivo fica
gravado nas observações da execução. Esse campo **não** destrava o caso em que o sucateamento é
possível, nem o que já tem sucateamento esperando assinatura — ali o caminho é o sucateamento (ou
rejeitá-lo, em *Sobras e Retalhos*, antes de registrar).

#### As quatro regras que quem executa precisa conhecer

**1. Só o documento que nasceu da reprovação de uma inspeção devolve material.** Documento aberto à
mão registra a execução e **não move saldo** — e a frase do aviso diz isso. A razão é a mesma da
liberação (15b.4-bis): abrir documento é permissão larga, e sem essa trava bastaria apontar um
documento para qualquer inspeção do passado para apagar material bloqueado sem passar nem pela
permissão de movimentar estoque nem pela de ajustar saldo.

**2. A devolução acontece uma vez por inspeção, não por documento.** Se o material daquela inspeção
já saiu, uma segunda tentativa **registra a execução e não baixa de novo** — e avisa que já havia
sido devolvido.

**3. A execução é registrada mesmo quando não há saldo a mover, e a mensagem diz o motivo.** Alguém
de fato embalou e despachou; o registro vale, e o que a tela explica é **por que o saldo não mudou**.
Recusar deixaria o documento cobrando execução na fila sem que ninguém pudesse dar por cumprido o
que já tinha sido cumprido. **A recusa continua valendo para falha inesperada do sistema:** aí
o documento **volta a Pendente** de execução — decidido, documentado, esperando nova tentativa. A
decisão **não** é desfeita, porque foi tomada em outro dia, por outra pessoa, e continua valendo.

**4. Material com número de série não é devolvido por esta tela.** Escolher **quais** peças voltam é
gesto de tela, e baixar a quantidade sem baixar as séries deixaria a peça já devolvida ainda
entregável pelo sistema. Quando o documento é **decidido**, **sem execução**, com a decisão *Devolver ao
fornecedor*, de material com número de série, aberto pela reprovação da inspeção, a janela **Registrar
execução** já avisa ao abrir — *"Este material tem controle por número de série: a devolução não é registrada aqui. Para devolver: (1) o Gestor, em Inspeções → Desbloquear Material, desbloqueia a quantidade reprovada; (2) o Almoxarife, em Movimentações → Saída, dá baixa das peças escolhendo os números de série; (3) a Qualidade cancela este documento, informando a baixa no motivo."* — e o botão **Registrar execução** fica apagado. Se a execução
chegar mesmo assim (a lista foi aberta antes de ligarem o controle de série), ela é recusada com
*"Material com controle de série não pode ser devolvido por aqui — o Gestor desbloqueia a quantidade reprovada em Inspeções, o Almoxarife dá baixa das peças em Movimentações → Saída escolhendo os números de série, e a Qualidade cancela este documento informando a baixa"*, sem gravar nada.

O caminho tem os três passos **nessa ordem** porque a peça reprovada está **bloqueada**: sem o
desbloqueio, a Saída de Movimentações é recusada quando tudo foi reprovado (*"Saldo insuficiente.
Disponível: 0 UN"*) e, quando só parte foi reprovada, tira do estoque livre e deixa uma peça boa presa
no bloqueio. No desbloqueio, a linha é **Sem lote** — o bloqueio da reprovação não guarda o lote, mesmo
em material com controle por lote. **Este documento não fica preso:** a Qualidade **cancela** o
documento dizendo a baixa no motivo (15b.4-quater). O cancelamento vale também para o caso em que o
sistema não consegue identificar o lote do material devolvido.

#### As recusas

| Situação | Mensagem |
|---|---|
| A decisão é *Aceitar* ou *Aceitar sob desvio* | *"Esta decisão não tem execução a registrar"* |
| O documento ainda está **Aberto** | *"Só é possível registrar a execução de uma não conformidade decidida"* |
| O documento foi **cancelado** | *"Esta não conformidade foi cancelada — não há execução a registrar"* |
| A execução já foi registrada | *"A execução desta não conformidade já foi registrada"* |
| Material com controle de número de série | *"Material com controle de série não pode ser devolvido por aqui — o Gestor desbloqueia a quantidade reprovada em Inspeções, o Almoxarife dá baixa das peças em Movimentações → Saída escolhendo os números de série, e a Qualidade cancela este documento informando a baixa"* |
| Material com controle por lote, e nenhum lote identificável no item recebido | *"Não foi possível identificar o lote do material devolvido"* |
| Perfil sem a permissão | *"Sem permissão para registrar a execução do encaminhamento — seu perfil é Almoxarife. Solicite acesso a um administrador."* |

#### A execução registrada não se desfaz

A execução **não se registra duas vezes**, e a movimentação de devolução **recusa o estorno** pelo
livro, com *"Devolução ao fornecedor não pode ser estornada pelo livro — o material voltaria
bloqueado com o documento dizendo que foi devolvido"* (6.10). O documento decidido também **não pode
ser decidido de novo**. Confirme com o material já embalado, não antes.

**O que tem saída é o contrário disso: o documento que ainda *não* foi executado.** Enquanto a
execução está Pendente, o documento pode ser **cancelado** por Administrador ou Qualidade
(15b.4-quater) — é o caminho para o encaminhamento que não se cumpre. Depois de registrada a
execução, não: aí a única resposta é *"A execução desta não conformidade já foi registrada — o
documento não pode ser cancelado"*.

#### A fila do que falta executar

A tela tem um **filtro de execução**, com quatro opções: *Qualquer execução*, *Pendentes de
execução*, *Já executadas* e *Sem execução a registrar*. **Pendentes de execução** é a fila de quem
executa.

Os dois filtros são **amarrados de propósito**, porque execução só existe em documento decidido:

- **escolher um estado de execução muda o filtro de status para *Decididas***;
- **escolher um status diferente de *Decididas* limpa o filtro de execução.**

Sem essa amarração, um estado de execução somado ao status padrão (*Abertas*) devolveria **lista
vazia sempre** — e quem olhasse leria "não há nada pendente de execução" quando a verdade é que a
pergunta nunca pôde ser respondida.

Depois de uma execução registrada com a fila *Pendentes de execução* ligada, a tela **larga o filtro
de execução** e volta a *Qualquer execução*, para que a linha recém-executada continue à vista com o
nome de quem registrou — presa na fila, ela sumiria no mesmo instante em que fosse executada. O
filtro de origem, se estiver escolhido, permanece.

**A fila sai por dois caminhos, e os dois são deliberados:** a **execução registrada** e o
**cancelamento do documento** (15b.4-quater). Não há um terceiro — a fila não esvazia com o tempo,
porque não tem prazo. Depois de um cancelamento a tela larga **os dois** filtros: o de execução
volta a *Qualquer execução* e o de status volta a *Todos os status*, porque o documento cancelado
não casa nem *Abertas* nem *Decididas* e, presos, os dois filtros esconderiam a linha que a pessoa
acabou de cancelar — justamente a que ela quer ver, com o motivo que digitou. O filtro de origem
permanece.

#### O painel de Alertas para de cobrar o que saiu

O cartão **Material reprovado** da central de alertas (21c-bis) deixa de listar a inspeção **cujo
material saiu de fato** — para o fornecedor ou para o sucateamento. Se a execução foi registrada **sem mover saldo** — qualquer
uma das frases acima que termina em "sem mover saldo" —, o aviso **continua** listando, porque o
material continua no galpão. O cartão mede **material movido**, não intenção registrada. Pela mesma
régua, **cancelar o documento não tira a inspeção deste cartão** (15b.4-quater): o cancelamento
encerra a cobrança da execução, e não move material. O que tira essa inspeção do cartão é o material
sair — ou a janela de dias do próprio cartão vencer, porque ele é aviso de evento e não fila.

#### O que a devolução NÃO faz

Registrar a execução é um lançamento de **estoque** e de **documento**, e nada além disso. Ela:

- **não** emite nota fiscal de devolução;
- **não** manda e-mail ao fornecedor — a única notificação possível é o aviso **interno** de
  movimentação, que sai para a lista de e-mails da empresa e só quando a chave *"Notificar
  movimentações por e-mail"* estiver ligada (21c.1);
- **não** pede material de reposição;
- **não** reabre o pedido de compra — a quantidade recebida do pedido **não** é reduzida, e o pedido
  continua registrando que aquela quantidade chegou;
- **não** mexe em contas a pagar.

O que ela faz é gravar quem executou e quando, baixar o material do estoque e deixar a linha no
livro. O acerto comercial com o fornecedor é combinado fora do sistema.

### 15b.4-quater Cancelar o documento — a saída quando o encaminhamento não se cumpre

Nem todo encaminhamento decidido pode ser executado pelo sistema. O caso mais comum é o material
com **número de série** decidido *Devolver ao fornecedor*: a execução recusa a baixa (a regra 4 de
15b.4-ter), a baixa das séries é feita na tela de **Movimentações**, e o documento continuaria
cobrando um gesto que ninguém consegue fazer por ali. **Cancelar o documento é a saída para isso** —
o registro do encerramento de uma cobrança que não tem como ser atendida.

A ordem prática nesse caso é esta: **primeiro** dá-se a baixa das peças em **Movimentações**,
escolhendo quais séries saem; **depois** a Qualidade cancela o documento, dizendo no motivo que a
baixa foi feita por lá. O documento fica no histórico com a decisão, com o motivo e com o nome de
quem o encerrou — e para de aparecer nas duas cobranças da execução.

**Quem pode: Administrador e Qualidade.** O **Compras não pode**, e a razão é de incentivo, não de
confiança: é ele quem registra a execução e é ele quem a fila cobra, então deixá-lo encerrar o
próprio documento seria deixá-lo limpar a própria fila sem passar por quem respondeu pelo material.
**Compras executa; não anula.** O **Almoxarife** também está fora, pelo mesmo critério das outras
ações desta família: quem opera o estoque não encerra o documento que julga o que ele recebeu. A
tentativa é recusada com *"Sem permissão para cancelar não conformidade — seu perfil é ⟨perfil⟩.
Solicite acesso a um administrador."*

Como no botão de execução, o botão **some** para quem não tem a permissão, em vez de recusar no
clique — a plateia dele é outra (Qualidade), e deixá-lo visível para quem opera a fila seria um
convite permanente a uma recusa que não é engano dessa pessoa. Quem decide continua sendo o
servidor.

#### Só documento decidido com execução pendente

O botão **Cancelar a não conformidade** aparece **só** na linha **Decidida** com execução
**Pendente**. Em qualquer outra situação a operação é recusada, e cada recusa tem a sua razão
própria:

| Situação | Mensagem |
|---|---|
| O documento **ainda não foi decidido** | *"Só é possível cancelar uma não conformidade já decidida — decida o documento, ou corrija a quantidade conferida"* |
| A decisão foi de **aceitação** (*Aceitar* ou *Aceitar sob desvio*), que já se executou no próprio clique | *"Esta decisão não deixou execução pendente — não há o que encerrar"* |
| A **execução já foi registrada** | *"A execução desta não conformidade já foi registrada — o documento não pode ser cancelado"* |
| O documento **já está cancelado** | *"Esta não conformidade já está cancelada"* |
| Outra pessoa mexeu no documento no mesmo instante | *"O documento mudou de estado durante o cancelamento — tente de novo"* |

A primeira recusa **nomeia as duas saídas certas** de propósito: um documento aberto ou se **decide**
(e aí, se for o caso, se cancela) ou se resolve **corrigindo a quantidade conferida** no recebimento,
que é o que o cancela sozinho (15b.3). Cancelar documento aberto à mão silenciaria uma divergência
que continua de pé, sem ninguém ter decidido nada sobre ela.

#### O motivo é obrigatório

O botão abre o modal **"Cancelar ⟨número do documento⟩"**, que mostra o material e a decisão gravada,
explica o que o cancelamento faz e pede o **Motivo**, com o lembrete *"Por que este documento não se
cumpre? Mínimo de 5 caracteres — é o que fica para quem auditar depois."*

**O motivo precisa de pelo menos 5 caracteres.** Abaixo disso o botão de confirmar fica
**desabilitado**, com o aviso *"O motivo precisa de pelo menos 5 caracteres."*; forçado, o sistema
recusa com *"O motivo do cancelamento deve ter pelo menos 5 caracteres"*. É o único registro de **por
que** a cobrança terminou.

Os dois botões do rodapé são **"Voltar"** e **"Cancelar documento"** — o secundário não se chama
"Cancelar", como nos outros modais desta tela, porque num modal cujo botão principal é *Cancelar
documento* duas palavras iguais seriam convite ao clique errado.

#### Cancelar NÃO apaga a decisão

Esta é a regra central, e o modal a diz com as mesmas palavras: **cancelar não apaga a decisão.** O
documento continua guardando **o que foi decidido, quem decidiu e quando**, com a justificativa da
decisão. O que termina é a **cobrança da execução**: o documento sai da fila *Pendentes de execução*
e do aviso de execução pendente (21c-bis).

O aviso de sucesso diz exatamente isso: *"Não conformidade ⟨número⟩ cancelada! Documento cancelado —
a decisão fica registrada, e a execução deixa de ser cobrada"*.

**Para mudar o rumo do material, não se reedita este documento:** cancela-se este, com o motivo, e
abre-se outro. Este fica no histórico.

#### O que o documento cancelado passa a mostrar

- o **status** vira **Cancelada**, e a coluna de decisão continua mostrando a decisão e quem decidiu;
- a coluna de **Execução** passa a dizer **"Deixou de ser cobrada"** — e um travessão, quando o
  documento cancelado nunca havia sido decidido;
- no painel de detalhes da linha aparece **"Motivo do cancelamento:"** com o texto que foi digitado;
- a linha registra **quem cancelou e quando** (*"Cancelada em ⟨data e hora⟩ por ⟨nome⟩"*), e é esse
  autor que distingue o cancelamento **feito por uma pessoa** do cancelamento **automático** da
  reconferência (15b.3), que não tem autor;
- na tela de **Auditoria** (5.8) o ato aparece como *Não conformidade cancelada*, com quem cancelou,
  o motivo como justificativa e o registro de que havia execução **Pendente** no instante do
  cancelamento — que é a informação que o motivo explica.

Para achar o documento depois, o filtro de status tem a opção **Canceladas** (e *Todos os status*).

#### Depois de cancelado, não há execução a registrar

Tentar registrar a execução de um documento cancelado é recusado com *"Esta não conformidade foi
cancelada — não há execução a registrar"*. E o documento cancelado **não volta**: decidi-lo de novo
é recusado com *"Esta não conformidade já foi encerrada"*.

#### O que o cancelamento humano NÃO reabre

O item **não volta** ao cartão *"Divergência de recebimento"* da central de alertas quando o
documento foi **decidido e depois cancelado por uma pessoa**. Isso é deliberado, e a régua é dupla:
o item só reaparece no cartão antigo se o documento cancelado **não tinha decisão** — que é o caso
do cancelamento automático da reconferência (15b.7). Cancelamento por pessoa sobre documento
decidido é um **encerramento**, como decidir: alguém olhou o problema, decidiu e registrou por que a
execução não se cumpre. Devolvê-lo ao cartão como "divergência não documentada" cobraria o que
ninguém pode atender — não existe tela para abrir um documento à mão (15b.2).

### 15b.5 Quem pode o quê

| Ato | Perfis |
|---|---|
| **Ver** a lista e os documentos | qualquer usuário com acesso ao módulo |
| **Abrir** um documento | Administrador · Almoxarife · Qualidade · Compras |
| **Decidir** | **Administrador · Qualidade** |
| **Registrar a execução** do encaminhamento | **Administrador · Qualidade · Compras** |
| **Cancelar** o documento decidido com execução pendente | **Administrador · Qualidade** |

Compras fica **fora da decisão** de propósito: ele recebe material e é quem trata com o fornecedor,
então decidir sobre a entrega do fornecedor que ele mesmo escolheu seria decidir em causa própria. A
tentativa é recusada com *"Sem permissão para decidir não conformidade — seu perfil é ⟨perfil⟩.
Solicite acesso a um administrador."*

**E Compras fica dentro da execução pela mesma lógica invertida:** quem fala com o fornecedor,
agenda a coleta e emite os documentos comerciais é quem sabe que o material saiu — negar-lhe o
registro obrigaria a pedir a outra área que confirmasse um fato que ela não viu. O **Almoxarife**
é o único perfil que **não** pode registrar a execução, mesmo movimentando estoque no dia a dia:
quem opera o estoque não confirma sozinho a saída do material que a qualidade reprovou, pelo mesmo
critério de "quem recebe não julga o próprio recebimento", do lado da baixa. A tentativa dele é
recusada com *"Sem permissão para registrar a execução do encaminhamento — seu perfil é Almoxarife.
Solicite acesso a um administrador."*

**E Compras fica fora do cancelamento, que é a terceira permissão desta família.** Cancelar não é
decidir (a decisão fica preservada) e não é executar, então é permissão à parte — e ela é de
**Administrador e Qualidade**. Dar o cancelamento a Compras seria dar a quem a fila cobra o poder de
limpar a própria fila; o Almoxarife fica fora pela mesma razão das outras duas. Resumindo a família
inteira: **a Qualidade decide e encerra; Compras executa; o Almoxarife não faz nenhuma das três.**

### 15b.6 O documento que ninguém decide

Um documento que fica **Aberto** mais dias que o configurado (padrão **7**; o campo é *Alerta de Não
Conformidade Parada (dias)*, em Configurações) aparece no cartão **"Não conformidade aberta"** da
central de alertas, com número, material, tipo, origem, dias parado e recebimento — e gera e-mail
com o assunto *"[Almoxarifado] Não conformidade aberta — NC-…"*.

**O aviso sai uma vez por documento.** Relembrar todo mês uma pendência parada geraria e-mail
eterno sem nenhum fato novo. **Decidir** tira o documento do cartão, sem nenhum gesto extra — e
também sai dele o documento que a reconferência cancelou sozinha, porque a divergência deixou de
existir (15b.3).

**Esse cartão cobra a decisão; quem cobra a execução é outro.** Um documento decidido que ninguém
executou **não** entra neste cartão e **não** gera este e-mail: ele é cobrado pelo cartão
**"Execução pendente"** (21c-bis) e pelo filtro *Pendentes de execução* da própria tela de Não
Conformidades (15b.4-ter).

**São dois avisos separados de propósito, e a separação é de destinatário e de prazo.** Este cobra a
**decisão**, e quem decide é a **Qualidade**; o outro cobra a **execução**, e quem executa é
**Compras**. Um cartão só somaria as duas cobranças no mesmo lugar e no mesmo e-mail — a Qualidade
recebendo cobrança de devolução que não é dela, Compras recebendo cobrança de decisão que não é
dele — e obrigaria os dois prazos a ser um só, quando na prática decidir leva dias e uma devolução
que depende do fornecedor leva semanas. Cada um tem a sua janela em Configurações.

### 15b.6-bis O documento decidido que ninguém executa

Um documento **decidido** cuja execução continua **Pendente** mais dias que o configurado (padrão
**7**; o campo é *Alerta de Execução Pendente da NC (dias)*, em **Almoxarifado → Configurações**)
aparece no cartão **"Execução pendente"** da central de alertas, com número, material, tipo,
origem, **a decisão** e há quantos dias foi decidida — e gera e-mail com o assunto
*"[Almoxarifado] Execução pendente — NC-…"*.

**O relógio conta desde a decisão**, não desde a abertura do documento: o que este aviso cobra é o
segundo gesto, e o prazo dele começa quando ficou combinado o que fazer.

**O aviso sai uma vez por documento**, como o de cima e pela mesma razão. Sai da condição de duas
maneiras: **registrando a execução** ou **cancelando o documento** (15b.4-quater).

**E o aviso nomeia a segunda saída, de propósito:** *"Execução impossível (número de série, lote não
identificável)? A Qualidade pode cancelar o documento em Almoxarifado → Não Conformidades."* O
motivo é de perfil, e vale entender: **quem recebe este aviso é quem executa** (a central é de
Administrador, Almoxarife, Gestor e Compras), e **quem cancela é a Qualidade**, que não vê a central.
Sem essa linha, o destinatário do aviso seria justamente alguém sem porta de saída — a execução
recusada pela regra da série, e o cancelamento fora do seu perfil. O aviso diz o caminho em vez de
deixar quem o recebe sem resposta.

### 15b.7 O cartão antigo de divergência mudou de significado

O item que virou documento **sai** do cartão *"Divergência de recebimento"* da central de alertas —
o mesmo problema em dois avisos ensina qualquer um a ignorar os dois.

Com isso, o cartão *"Divergência de recebimento"* passou a significar outra coisa: **"chegou
diferente e o documento não foi aberto"**. Ele é a rede de segurança para o caso raro de a abertura
automática falhar — e é por isso que a falha da abertura **não derruba** a conferência nem a decisão
de inspeção: o material entra, e o item continua visível no cartão antigo até alguém cuidar dele.

**Há uma segunda leitura, e ela é deliberada.** A régua não é *"o item tem documento"*: é *"o item
tem documento que ainda vale"* — e um documento cancelado **pode ou não** valer, dependendo de como
foi cancelado. Os dois casos são diferentes e o sistema os separa:

| Como o documento foi cancelado | O item volta ao cartão antigo? |
|---|---|
| **Sozinho, pela reconferência** — alguém corrigiu a quantidade e a divergência desapareceu (15b.3), e depois ela divergiu de novo. O documento morreu **sem decisão** e sem autor | **Sim.** Aquele documento registra um problema que **deixou de existir**; tratá-lo como "já documentado" esconderia o problema **novo** |
| **Por uma pessoa**, sobre documento **decidido**, com a execução pendente (15b.4-quater) | **Não.** Alguém olhou, decidiu e registrou por que a execução não se cumpre — é um encerramento, como decidir. Devolvê-lo ao cartão cobraria um documento novo que não existe caminho para abrir (15b.2) |

Resumindo o que quem olha o cartão precisa saber: **item em *"Divergência de recebimento"* significa
ou que o documento não pôde ser aberto, ou que a divergência voltou depois de uma correção.** Nos
dois casos a tela para conferir é **Não Conformidades**, filtrando por *Todos os status*.

### 15b.8 Anexos

Cada documento aceita anexos, pelo mesmo mecanismo das outras telas (15.2.4): o laudo do
fornecedor, a foto da peça amassada, o e-mail que autorizou a devolução. Eles ficam presos ao
documento e o download é autenticado.

---

## 16. Materiais de clientes

### 16.1 O que é

É material que **pertence ao cliente** e está guardado no nosso galpão — a chapa que o cliente manda para ser trabalhada, o equipamento que veio para reforma, a peça de reposição que o cliente comprou e deixou aqui.

No sistema, material de cliente **não é uma lista separada**: é material normal, com todos os recursos do módulo (lote, número de série, endereço de prateleira, extrato, etiqueta com QR, movimentações), **com um dono anotado**.

### 16.2 Como o dono é marcado

No cadastro do material (**Almoxarifado → Materiais → Novo**), existe a seção **Propriedade**. Ali se escolhe o cliente proprietário. Material sem cliente escolhido é **nosso**.

**É no cadastro que o material de cliente nasce** — não há uma tela separada de "cadastrar material de cliente".

**Trocar o dono depois que o material se movimentou exige a permissão de ajustar material de cliente (somente Administrador).** O extrato do material não guarda o dono de cada lançamento: a posição por cliente (16.9) soma tudo o que o material recebeu, consumiu e devolveu pelo dono **de hoje**. Trocar o dono, portanto, leva o saldo **e todo o histórico** de um dono para o outro — e, sem esta regra, tirar o cliente, ajustar como material nosso e devolver o cliente mudaria o número do cliente sem a autorização da seção 16.8.

A regra vale nos três sentidos — tirar o cliente (passar a GMP), dar o material a um cliente e passar de um cliente a outro — sempre que o material tem ao menos um destes:

- saldo maior que zero;
- alguma quantidade reservada, bloqueada, em inspeção ou em terceiros;
- qualquer lançamento no extrato, **inclusive estornado**.

Quem edita material sem a permissão (Almoxarife, Engenharia) recebe, ao salvar:

> *"Trocar o dono do material CHP-0001 (de cliente Metalúrgica X para estoque proprio (material nosso)) exige a permissao "ajustar_material_cliente" (seu perfil: ALMOXARIFE). O material ja tem saldo ou movimentacao, e a troca leva o saldo e o historico de um dono para o outro - mexe no numero que o cliente vai cobrar."*

Cada lado da troca aparece como *"cliente ⟨razão social⟩"* ou *"estoque proprio (material nosso)"*; um cliente que não existe mais em Clientes aparece como *"cliente #⟨número⟩"*. A recusa vem antes de qualquer outra verificação do cadastro e **nada daquele salvar é gravado** — nem os outros campos alterados junto. O sistema compara com o dono **gravado**: salvar o cadastro sem mexer no Proprietário (o formulário reenvia o mesmo dono) nunca é troca. Material **sem** saldo, sem retenção e sem nenhum lançamento troca de dono por quem edita material.

A troca feita pelo Administrador num material com histórico deixa, além do registro da edição, o registro de auditoria **Troca de dono** do material de cliente, com o nome do dono de antes, o de depois e o saldo. **Cuidado:** depois da troca, uma remessa a terceiro ainda aberta continua nomeando o dono antigo no documento — e, se só parte dos itens trocou de dono, sai com itens de dois donos. Ao passar o material a outro cliente, ou de nosso para um cliente, a garantia de 16.4 passa a ler o dono novo: requisição sem OS ou projeto **dele** deixa de poder sair, mesmo já separada. Ao passar para nosso, nada trava. Troque o dono de material parado.

Se outra pessoa trocar o dono enquanto alguém salva o mesmo cadastro, o salvar dessa pessoa é recusado sem gravar nada:

> *"O dono do material CHP-0001 mudou enquanto este cadastro era salvo — nada foi gravado. Recarregue o material e salve de novo."*

### 16.3 O selo de propriedade

Como material de cliente e material nosso convivem nas mesmas telas (catálogo de Materiais, livro de Movimentações, extrato do item, remessas), o sistema marca cada linha que não é nossa com um **selo com a razão social do cliente**.

Passando o mouse sobre o selo, aparece o texto completo:

> *"Material do cliente ⟨razão social⟩ — não entra no estoque próprio e só sai com OS ou projeto desse cliente"*

Nos seletores de material (onde não cabe um selo colorido), o dono entra no próprio texto da opção, entre colchetes: `CHP-0001 — Chapa 3/16" [cliente: Metalúrgica X]`.

### 16.4 A garantia: material de um cliente não sai para outro destino

Esta é a regra mais importante da seção, e ela é verificada **no momento da saída**, não depois.

**Material com dono só sai com OS ou projeto cujo cliente seja o mesmo dono.** O sistema não confia em texto digitado: ele lê o cliente da OS ou do projeto informado e compara com o dono do material.

| Situação | Mensagem da tela |
|---|---|
| Saída sem OS e sem projeto | *"Material CHP-0001 pertence ao cliente Metalúrgica X e so pode sair com OS ou projeto DESSE cliente. Informe a OS ou o projeto de Metalúrgica X."* |
| OS/projeto de **outro** cliente | *"Material CHP-0001 pertence ao cliente Metalúrgica X, mas a OS 4512 e do cliente Indústria Y. Material de cliente so pode ser aplicado em trabalho do proprio dono — troque o vinculo, ou use o material equivalente do estoque proprio."* |
| OS/projeto **interno** (sem cliente) | recusado pelo mesmo caminho — projeto sem cliente **não é curinga** |

Quando os dois lados existem, o **projeto** tem precedência sobre a OS na hora de identificar o cliente do vínculo.

**Na entrega de requisição**, o vínculo é o da requisição: o projeto dela e a **OS cadastrada** escolhida nela (7.2) — o número da OS apenas
digitado não conta como vínculo. Assim, a requisição de material de cliente com a OS cadastrada do próprio cliente entrega mesmo sem projeto;
com a OS de outro cliente, recusa com a frase da tabela acima, precedida do nome do material (*"⟨material⟩: Material CHP-0001 pertence ao
cliente Metalúrgica X, mas a OS 4512 e do cliente Indústria Y. …"*), e nada sai; sem OS cadastrada e sem projeto, recusa com a primeira frase
da tabela. A OS gravada na saída é a da requisição — **exceto** quando a requisição tem projeto e o cliente do projeto é diferente do cliente
da OS: aí a saída registra só o projeto (que é o vínculo que a regra aceitou), para que o material não apareça aplicado na OS de outro cliente.

O erro que essa regra impede é o mais caro da operação, e ele **não é erro de estoque**: o número fecha perfeitamente. É erro contratual — o cliente cobra onde a chapa dele foi aplicada, e a chapa foi para o equipamento de outro.

**Há uma saída que a garantia não cobre, e ela é da mesma família da devolução ao dono:** a
**devolução ao fornecedor**, registrada na execução de uma não conformidade (15b.4-ter), **não exige
OS nem projeto**. A regra existe para impedir que material de um cliente seja **aplicado** no
trabalho de outro; devolver ao fornecedor não aplica material em trabalho nenhum — manda de volta,
para quem entregou, o que a inspeção reprovou. Exigir vínculo ali travaria exatamente o caso em que
devolver é mais urgente: a chapa do cliente que chegou errada.

### 16.5 A movimentação emergencial NÃO fura essa garantia

No restante do módulo, uma movimentação marcada como **emergencial** com justificativa dispensa o vínculo obrigatório a OS/projeto, e a pendência de regularização fica registrada para depois (6.6).

**Para material de cliente, o emergencial não vale.** A tentativa é recusada com:

> *"Material CHP-0001 pertence ao cliente Metalúrgica X: saida emergencial nao e permitida para material de terceiro. O emergencial regulariza o vinculo depois, e material de cliente exige saber na hora em qual OS ou projeto DESSE cliente ele foi aplicado. Informe a OS ou o projeto do proprio cliente."*

**Por quê:** o emergencial existe para urgência no **nosso** estoque, onde errar o vínculo é um problema interno que se resolve depois. Consumir material de **outra empresa** sem dizer onde não é problema de pressa — é problema contratual. "Regularizo depois" não é resposta para o dono da chapa, porque quando chegar o "depois" ninguém mais vai lembrar em qual equipamento aquela chapa entrou.

### 16.6 Entrada de material de cliente

Material de cliente entra pela tela normal de **Recebimentos**, com uma exigência a mais: **o número do documento é obrigatório** (a nota de remessa do cliente). Sem ele:

> *"CHP-0001: material do cliente Metalúrgica X exige numero de documento (nota de remessa) para dar entrada"*

O documento é exigido **no recebimento**; a entrada lançada à mão em **Movimentações** não o exige (nem para material de cliente).

**A OS na entrada — material de cliente para industrialização.** Quando o cliente manda o material para um trabalho, escolha a **OS** no
recebimento (14.1e): o que entra fica reservado para essa OS (9.3e) e só a requisição dela o leva; a OS tem de ser **do mesmo cliente** dono do
material (nota sem pedido com OS de outro cliente, ou sem cliente, é recusada ao salvar). A OS é **opcional**: sem ela, o material entra no
estoque do cliente e sai por qualquer requisição com OS ou projeto desse cliente (16.4). A entrada lançada à mão em **Movimentações** com OS
**não** reserva para a OS nem confere o dono.

**Projeto não é exigido na entrada** — e isso é intencional. O mesmo cliente manda a mesma chapa para dois projetos diferentes; exigir projeto na entrada obrigaria a cadastrar dois materiais idênticos para o mesmo item físico do mesmo dono. O projeto é exigido na **saída**, que é onde ele existe de verdade.

Material **nosso** continua podendo entrar sem nota (entrada manual, devolução, ajuste de inventário).

### 16.7 Devolução ao cliente

Na tela **Almoxarifado → Materiais de Clientes**, cada linha com saldo tem o botão **Devolver**. Ele abre o formulário "Devolver ao cliente", com:

| Campo | Obrigatório |
|---|---|
| Quantidade | sim |
| **Número do documento de devolução** | **sim** |
| **Lote** (só material com controle por lote) | sim |
| **Séries a devolver** (só material com número de série) | sim — marcar exatamente a quantidade |
| **Sai de** (a prateleira de onde sai; em material com controle por lote, aparece depois de escolher o lote) | não — *"Qualquer endereço (automático)"* |

Sem documento, a operação é recusada com *"informe o numero do documento de devolucao"*. O botão fica desabilitado quando o item está com saldo zero, com o aviso *"Sem saldo para devolver"*.

**Material reservado e o livre.** O material de cliente que entra com uma OS fica reservado para ela, e a reserva prende o material: a
devolução só leva o **livre** — o físico menos o reservado, o bloqueado, o que está em inspeção, o que está com terceiros e o que já foi
separado para uma requisição sem reserva (a mesma conta que o sistema confere ao gravar). A janela mostra:

- no rótulo da quantidade, o livre quando ele é menor que o saldo: *"Quantidade (saldo: 5 UN — livre 2 UN)"*;
- com reserva ativa, embaixo da quantidade, para quem está reservado: *"Reservado: 2 UN para a OS 1234 e 1 UN sem OS. Livre para devolver: 2
  UN."* — as reservas somadas pela OS (o número da OS cadastrada; sem ela, a OS digitada na reserva); sem OS, pelo projeto da reserva
  (*"2 UN para o projeto Ponte"*); sem nenhum dos dois, *"sem OS"*;
- com a quantidade acima do livre, em vermelho, *"Estão livres só 2 UN deste material: devolva até 2 ou libere a reserva em Reservas."* (sem
  reserva, o que prende é bloqueio, inspeção, terceiro ou separação, e a frase termina em *"devolva até 2."*), e o **Confirmar devolução**
  fica desabilitado; quem envia mesmo assim recebe *"Saldo insuficiente. Disponível: 2 UN"*. Num material com lote, quando o aviso do lote
  escolhido (abaixo) já está na tela, este não aparece.

Para devolver o que está reservado, libere a reserva na tela **Reservas** e abra a janela de novo. Material que aceita saldo negativo (no
cadastro ou para todos os materiais) não tem rótulo, frase nem aviso — o sistema não limita a saída pela reserva —, salvo quando há material
separado para requisição sem reserva: aí o rótulo e o aviso dizem o livre (o físico menos o separado), sem a frase da reserva. Tudo isso é
o da hora em que a tela carregou.

**Material com número de série.** A janela lista as séries que estão em estoque, cada uma com o lote dela (*"B1 · lote L2"*), e um contador *"1/1 série(s) selecionada(s)"*. As regras:

- A série de lote **bloqueado**, **reprovado** ou **vencido** (sem a liberação do vencimento) vem apagada, sem poder ser marcada, com a situação ao lado (*"· lote L3 — Bloqueado: não sai"*), e embaixo da lista: *"Séries de lote bloqueado, reprovado ou vencido vêm apagadas: só saem depois que o lote for liberado na tela Lotes e Séries."* A devolução ao cliente não é descarte: o lote vencido também barra. Quem envia mesmo assim recebe *"Lote L3 esta bloqueado e nao pode ser utilizado"* (ou *"… reprovado …"*), e para o vencido *"Lote L3 vencido em AAAA-MM-DD nao pode sair para consumo. …"*.
- Com as séries marcadas de **um** lote, e o saldo desse lote cobrindo as marcadas, a janela diz *"As séries marcadas saem do lote L2."*, e a devolução é registrada nesse lote: o saldo do lote baixa, o histórico diz o lote e o estorno devolve ao lote. Se o saldo do lote não cobre a quantidade (uma série que ganhou o lote pela regularização, sem a peça estar no saldo do lote), a devolução sai do "sem lote", como uma série sem lote, e a janela não mostra a frase do lote.
- Séries de **lotes diferentes** (ou de um lote e sem lote) não saem numa devolução só: a janela mostra, em vermelho, *"As séries marcadas são de lotes diferentes (L1, L2): faça uma devolução para cada lote."* e **Confirmar devolução** para nessa mesma frase. Pela API a recusa é *"As series escolhidas sao de lotes diferentes (L1, L2): faca uma saida para cada lote"*.
- Marcar um número de séries diferente da quantidade para em *"Selecione exatamente a quantidade de séries informada"*.
- Séries todas sem lote: a devolução sai sem lote, sem frase.

**Material com controle por lote.** A janela mostra o campo **Lote** com os lotes do material que têm saldo, cada um com o saldo e a validade (*"L1 — saldo 3 — vence 31/01/2027"*); a devolução sai do lote escolhido e o histórico guarda o lote. As regras:

- O lote que não pode sair — **bloqueado**, **reprovado** ou **vencido** sem a liberação do vencimento — vem apagado, sem poder ser escolhido, com o motivo (*"LB — saldo 4 — Bloqueado: não sai"*, *"LX — saldo 1 — vence 15/09/2026 — Vencido: não sai"*), e embaixo: *"Lotes bloqueados, reprovados ou vencidos vêm apagados: só saem depois que o lote for liberado na tela Lotes e Séries."* O vencido **com** a liberação aparece com *"(vencido, liberado)"* e sai.
- Quando só um lote pode sair, ele já vem escolhido; com dois ou mais, a janela começa em *"Escolha o lote"*, e **Confirmar devolução** sem escolher para em *"Escolha o lote da devolução"*. Sem lote com saldo: *"Nenhum lote com saldo para este material."*
- O saldo mostrado é o que está no lote. Acima dele a recusa é *"Saldo insuficiente no lote L2. Disponível: 2 UN"*.
- **O livre do lote.** A reserva (por exemplo, a do material de cliente que entrou com uma OS) é do **material**, não de um lote. Por isso
  de nenhum lote sai mais que o **livre do material** — o físico menos o reservado, o bloqueado, o que está em inspeção, o que está com
  terceiros e o que já foi separado para uma requisição sem reserva. O livre de cada lote é o menor entre o que está guardado no lote e o
  livre do material. Quando ele é menor que o saldo, o rótulo o mostra (*"L1 — saldo 3 — livre 0"*) e, embaixo do campo, aparece *"Livre é o
  que não está reservado nem retido no material (a reserva é do material, não do lote): de nenhum lote sai mais que o livre."*. Com dois
  lotes de livre 2 cada, saem 2 no total, não 4. Com o lote escolhido e a quantidade acima do livre dele, a janela avisa, em vermelho, *"Do
  lote L1 estão livres só 2: devolva até 2 ou libere a reserva do material."* e o **Confirmar devolução** fica desabilitado; quem envia
  mesmo assim recebe *"Saldo insuficiente. Disponível: 2 UN"*. Material que aceita saldo negativo (no cadastro ou para todos os materiais)
  não tem livre no rótulo — o sistema não limita a saída pelo reservado —, salvo quando há material separado para requisição sem reserva:
  aí o livre é o físico menos o separado, e vale para qualquer lote. O livre é o da hora em que a janela abriu.
- Material com controle por lote **e** número de série: antes de escolher o lote, no lugar da lista, *"Escolha o lote para ver as séries dele."*; escolhido o lote, a lista mostra só as séries dele, e trocar de lote desmarca as séries. Série que ficou sem lote nesse material não aparece e não é devolvível por esta janela.
- Sem prateleira escolhida em **Sai de**, o sistema baixa do endereço do lote (6.7, item 6). A localização padrão do material não conta aqui: com ela bloqueada, a devolução sai do endereço livre onde o lote está guardado, sem aviso. Se o lote só tem saldo em endereço bloqueado, a recusa ao confirmar é *"Localização X-09 está bloqueada"*, com o código do endereço do lote — desbloqueie o endereço (ou transfira o lote para um endereço livre) e devolva de novo.

**De onde sai — o campo Sai de.** A janela lista as prateleiras que têm saldo **do lote da devolução**, cada uma com a quantidade que está
lá (*"A-01 (2)"*, *"A-01 — lote L1 (3)"*): em material com controle por lote, as do lote escolhido (trocar o lote volta o campo para o
automático); em material com série sem controle por lote, as do lote das séries marcadas quando elas são de um lote só e o saldo desse lote
cobre as séries; nos outros casos, as prateleiras do saldo sem lote. As regras:

- *"Qualquer endereço (automático)"* é o comportamento sem escolha: o sistema tira dos endereços com saldo, na ordem descrita em 6.7.
- Escolhida uma prateleira, a devolução sai **só dela**. Se a quantidade passa do que está lá, a janela avisa, em vermelho, *"Em A-01 há só
  2: devolva até 2 ou escolha outro endereço."* e o **Confirmar devolução** fica desabilitado; o sistema recusa com *"O saldo em A-01 (2)
  não cobre a quantidade (3) — a saída tiraria de outros endereços"* e nada sai. O histórico da devolução registra a prateleira escolhida.
- A prateleira **bloqueada** aparece apagada, sem poder ser escolhida, com *" — bloqueada"* no fim, e embaixo: *"Endereços bloqueados vêm
  apagados: desbloqueie o endereço para devolver de lá."*. Quem envia mesmo assim recebe *"Localização A-01 está bloqueada"*.
- A quantidade de cada prateleira é o que está nela, não o livre: a reserva para OS não desconta (a recusa vem pelo disponível, abaixo).
- Na peça com número de série, o sistema não confere se as séries marcadas estão na prateleira escolhida.
- A lista é a da hora em que a janela abriu; se não puder ser carregada, a janela mostra *"Não foi possível carregar os endereços do
  material"* e fica só o automático.

**Localização padrão bloqueada, na devolução sem lote.** A devolução que sai **sem lote** — material sem controle por lote e, num material com série, enquanto as séries marcadas não forem de um lote só — sai pela localização padrão; com ela bloqueada, o sistema recusa com *"Localização R5L-3 está bloqueada"* (com o código da localização), mesmo com a peça guardada em outro endereço. Por isso a janela avisa, em vermelho — *"A localização padrão deste material (R5L-3) está bloqueada: sem escolher de onde sai, a devolução será recusada. Escolha em "Sai de" um endereço livre ou desbloqueie a localização."* — e o botão **Confirmar devolução** fica desabilitado enquanto nenhuma prateleira estiver escolhida em **Sai de**. Escolhida uma prateleira livre, o aviso some e a devolução sai dela (a localização padrão não é conferida). Num material com série, marcar séries de um lote só cujo saldo do lote cubra as séries tira o aviso e habilita o botão (a devolução sai do lote delas); desmarcar, marcar uma série sem lote, ou marcar séries de um lote sem saldo que as cubra (a devolução sai sem lote) mantém o aviso. Material com controle por lote não tem o aviso — salvo o que aceita saldo negativo (no cadastro, ou com o saldo negativo ligado para todos os materiais): nele a saída com lote também confere a localização padrão, e o aviso continua. Sem prateleira livre para escolher: desbloqueie a localização (ou troque a localização padrão no cadastro), clique **Atualizar** e abra a janela de novo. O aviso é o da hora em que a tela carregou: se a localização for bloqueada com a janela aberta, a recusa vem ao confirmar.

A devolução ao cliente **é uma saída**: o material sai do prédio de volta para quem é dele, e o saldo baixa. Ela é isenta da regra de OS/projeto pelo motivo óbvio — o destino **é** o próprio dono. Como toda saída, compara com o **disponível**: o material de cliente que entrou com OS fica reservado para ela, e a devolução dele é recusada com *"Saldo insuficiente. Disponível: 0 UN"* até a reserva ser liberada — a janela avisa antes (*"Material reservado e o livre"*, acima).

### 16.8 Ajuste de material de cliente e a autorização especial

Ajustar o saldo de material de cliente **exige uma permissão própria**, mais estreita que a de ajustar estoque comum:

| Ação | Perfis |
|---|---|
| Ajustar estoque (material nosso) | Administrador, Gestor |
| **Ajustar material de cliente** | **somente Administrador** |
| **Estornar ajuste de material de cliente** | **somente Administrador** |
| **Trocar o dono de material com saldo ou movimentação** | **somente Administrador** (16.2) |

Quem não tem a permissão recebe:

> *"Ajustar o saldo do material CHP-0001, que pertence ao cliente Metalúrgica X, exige a permissao "ajustar_material_cliente" (seu perfil: GESTOR). Ajustar estoque de terceiro mexe no numero que o cliente vai cobrar."*

A verificação acontece **dentro do motor de estoque**, e não só na tela — de forma que qualquer ajuste lançado pela tela de Movimentações passa por ela. Todo ajuste de material de cliente deixa registro de auditoria **nomeando o cliente proprietário**, com o saldo anterior, o tipo de ajuste, a quantidade e a justificativa (que é obrigatória em qualquer ajuste).

**O estorno do ajuste segue a mesma regra.** Estornar um Ajuste (com ou sem localização, tenha ele subido ou baixado o saldo), um Ajuste positivo ou um Ajuste negativo de material de cliente desfaz no saldo do cliente a diferença que o ajuste aplicou — é um ajuste ao contrário —, e por isso também é **somente do Administrador**. O botão de estorno continua aparecendo no livro para quem pode estornar o material nosso (o Gestor); ao confirmar, o sistema recusa antes de mexer em qualquer coisa:

> *"Estornar o ajuste do material CHP-0001, que pertence ao cliente Metalúrgica X, exige a permissao "ajustar_material_cliente" (seu perfil: GESTOR). Estornar ajuste de estoque de terceiro mexe no numero que o cliente vai cobrar."*

O estorno feito pelo Administrador deixa, além da trilha de estorno de sempre, um registro de auditoria **Estorno de ajuste** do material de cliente nomeando o cliente proprietário, com o saldo antes e depois, o tipo do ajuste estornado e o motivo. Os **outros** estornos de material de cliente — de entrada, de saída, de devolução ao cliente, de transferência, de perda — seguem a regra comum do estorno (6.10: o perfil que pode ajustar estoque). O ajuste de inventário não se estorna por ninguém (13).

> Para acertar o saldo de um material de cliente, use sempre o **Ajuste** da tela de Movimentações — ver o cuidado registrado em 23.

### 16.9 A tela e o relatório de posição por cliente

Em **Almoxarifado → Materiais de Clientes**, escolhe-se o cliente e o sistema mostra a posição completa dele:

| Coluna | O que é |
|---|---|
| Código / Material / Un. | identificação do item |
| **Recebido** | tudo que entrou daquele material, somado do livro |
| **Consumido** | tudo que saiu por aplicação, perda, sucata, consumo em terceiro e devolução ao fornecedor |
| **Devolvido** | o que voltou para o cliente (coluna separada, de propósito) |
| **Saldo** | o que está no galpão agora |
| **Aplicado em** | a lista de OS e projetos onde aquele material foi usado, com a quantidade de cada — inclusive o que saiu por entrega de requisição, pela OS cadastrada e pelo projeto da requisição (16.4). É o que **saiu**: a devolução não abate aqui (o líquido da OS está no relatório **Consumo por OS**), e a OS escolhida na entrada (14.1e) não aparece — só onde foi aplicado |

Os números **saem do livro de movimentações**, não de contadores paralelos: a conta que o cliente faz de cabeça — **recebido − consumido − devolvido = saldo** — fecha. Movimentações estornadas não contam (o estorno é visível no livro, mas não pesa na posição). Material de cliente **inativo** não aparece nesta tela nem no relatório — por isso o sistema não deixa inativar material com saldo (2.11): o caminho é devolver ao cliente antes.

"Devolvido" é coluna separada porque o cliente precisa distinguir **o que virou peça** de **o que voltou para ele**. Perda no terceiro e consumo no processo entram em "Consumido", e não somem da tela: material que o cliente não vai receber de volta tem de aparecer em algum lugar. **Material do cliente devolvido ao fornecedor entra em "Consumido"** pela mesma razão — ele saiu do galpão e não vai voltar para o cliente, e deixá-lo fora tornaria a saída invisível e a conta da tela não fecharia.

O botão **PDF da posição** gera, no próprio navegador, um documento com:

- título "Posição de materiais — ⟨razão social⟩" e a data/hora em que a foto foi tirada;
- a tabela Código · Material · Un. · Recebido · Consumido · Devolvido · Saldo;
- o **saldo total**;
- a seção "Aplicações por OS / projeto" com Código · Aplicado em · Quantidade.

Linhas de consumo sem OS e sem projeto não entram no PDF — no documento do cliente, "aplicado em —" pareceria rastreabilidade perdida.

**Textos longos e números no PDF da posição.** Nenhum texto é cortado: o que não cabe na largura da coluna **continua na linha de baixo,
dentro da mesma coluna**, quebrando entre palavras (uma palavra maior que a coluna inteira é partida entre letras). Nenhuma letra é perdida
e nada passa por cima da coluna vizinha nem da margem da folha; a linha do item fica tão alta quanto a célula com mais linhas. O título com
a razão social também quebra em linhas dentro da folha. Um item nunca é partido entre duas páginas — se não cabe inteiro no fim da página,
vai todo para a seguinte, e toda página nova repete o cabeçalho da tabela. A coluna **Un.** comporta inteira qualquer unidade do cadastro
(inclusive *TAMBOR*). As quantidades (Recebido, Consumido, Devolvido, Saldo, a quantidade das aplicações e o saldo total) saem no **formato
brasileiro, com até 4 casas decimais**: *12,5*, *99.999,125*, *0,3*. Um número que não cabe na largura da coluna é escrito em **letra
menor** até caber numa linha só — ele nunca é partido em duas linhas, que leriam como dois números (só um valor acima de *9.999.999.999,9999*
numa coluna estreita passaria para a linha de baixo, sem perder nenhum algarismo). **A tela mostra os mesmos números no mesmo formato** —
Recebido, Consumido, Devolvido, Saldo, a quantidade de cada linha de **Aplicado em** e o saldo do rótulo *"Quantidade (saldo: ⟨n⟩ ⟨un⟩)"* da
janela **Devolver ao cliente**: *12,5*, *1.250,75*, *0,3*; um valor vazio aparece como *0*, como no papel. O campo de quantidade da janela
de devolução é digitado como qualquer campo numérico do navegador.

---

## 17. Material enviado a terceiros

### 17.1 O que é uma remessa

Quando o material sai do galpão para um serviço externo — **tratamento térmico, pintura, galvanização, corte, dobra, usinagem** — ele deixa de estar aqui, mas **continua sendo nosso**.

O documento que registra isso é a **remessa**, na tela **Almoxarifado → Remessas a Terceiros**.

Perfil exigido para criar, enviar, receber retorno, transformar, encerrar e cancelar: **remeter a terceiro** (Administrador e Almoxarife). Quem não tem recebe:

> *"Sem permissao para remessa a terceiros (acao: remessar_terceiro)"*

### 17.2 O documento de remessa

Botão **Nova remessa**. Campos:

| Campo | Obrigatório | Observação |
|---|---|---|
| Terceiro cadastrado (Compras) **ou** Nome do terceiro | **um dos dois** | o terceiro pode não estar cadastrado; digitar o nome é suficiente |
| Tipo de serviço | não | galvanização, pintura, corte… |
| Prazo previsto de retorno | não | é o que alimenta o aviso de remessa **Vencida** |
| OS / Projeto / Pedido de compra | não | vínculos do documento |
| Observações | não | |
| Itens (material + quantidade) | **ao menos um** | cada item pode ter lote, peso e observações próprios |

Recusas:

| Situação | Mensagem |
|---|---|
| Sem fornecedor nem nome | *"Informe o fornecedor (terceiro) da remessa"* |
| Remessa sem itens | *"A remessa precisa de ao menos um item"* |
| Quantidade zerada ou negativa | *"Quantidade do item da remessa deve ser maior que zero"* |
| Material inativo | *"Material CHP-0001 esta inativo e nao pode ir para o terceiro"* |
| Itens de donos diferentes | *"A remessa mistura materiais de donos diferentes (Metalúrgica X e estoque proprio (material nosso)). O documento de remessa nomeia UM proprietario — separe em remessas diferentes."* |

Essa última é a contrapartida de a remessa ser isenta da regra de OS/projeto: mandar galvanizar não é aplicar a chapa em ninguém, mas **o documento nomeia um proprietário**, e o dono fica gravado na remessa. Sem isso, a remessa seria um caminho para material de cliente sair do prédio sem rastro de propriedade.

A remessa recebe um número automático (formato `REM-…`, ver 1.1) e nasce na situação **ABERTA**.

O botão **PDF da remessa** gera o documento no navegador, para acompanhar o material. Ele só fica disponível com uma remessa aberta (é
preciso a lista de itens).

O documento traz: o título *"Remessa para terceiros — ⟨número⟩"*; o terceiro e o tipo de serviço; o prazo previsto e a situação; o
proprietário, quando o material é de cliente (*"Material de propriedade de ⟨cliente⟩"*); a frase de encerramento, quando a remessa foi
encerrada com baixa; a data em que foi gerado; a tabela **Código · Material · Un. · Qtde · Peso (kg)**; a linha *"⟨n⟩ item(ns) · quantidade
total: ⟨soma⟩"*; as **Observações**; e, no fim, os dois campos de assinatura — **Responsável GMP** e **Recebido pelo terceiro (nome /
data)**. É o papel que volta assinado pelo terceiro, por isso nada nele é cortado:

- **Textos longos quebram em linhas.** O que não cabe na largura da coluna continua na linha de baixo, dentro da mesma coluna, quebrando
  entre palavras (uma palavra maior que a coluna é partida entre letras); nenhuma letra é perdida, nada invade a coluna vizinha nem passa da
  margem. O título, o terceiro e o proprietário também quebram. Um item nunca é partido entre duas páginas.
- **Toda página nova diz de que remessa é.** A partir da segunda, cada página começa com *"Remessa para terceiros — ⟨número⟩
  (continuação)"*; se a página nova continua a tabela, o cabeçalho das colunas vem logo abaixo.
- **A assinatura fica junto do que é assinado.** A observação desce linha a linha e vira a página quando precisa; o rótulo *Observações:*
  nunca fica sozinho no pé da página (desce junto com a primeira linha). Os campos de assinatura vêm abaixo da última linha da observação
  e **na mesma página que ela**: se não cabem até o pé da folha, a última linha da observação desce junto com eles para a página seguinte.
  Sem observação, os campos de assinatura passam para a página seguinte só quando não cabem — e essa página diz de que remessa é.
- **Números no formato brasileiro**, com até 4 casas decimais (*0,3*, *1.250,75*), na quantidade, no peso e no total. Um número que não
  cabe na coluna é escrito em letra menor até caber numa linha — nunca partido em duas.

### 17.3 As situações pelas quais a remessa passa

```
ABERTA ──► ENVIADA ──► RETORNO_PARCIAL ──► ENCERRADA
   │           │              │  ▲   │
   │           │              └──┘   │
   └──────► CANCELADA ◄──────────────┘
```

| Situação | Significado | O que aconteceu com o saldo |
|---|---|---|
| **ABERTA** | remessa montada, itens escolhidos | **nada saiu** |
| **ENVIADA** | material saiu do galpão | sai do **disponível**, continua no **patrimônio** |
| **RETORNO_PARCIAL** | parte voltou | o que voltou virou disponível de novo; o resto segue retido |
| **ENCERRADA** | final | não há mais nada retido |
| **CANCELADA** | final | o que ainda estava lá fora voltou ao disponível |

**RETORNO_PARCIAL aceita vários retornos seguidos** — uma remessa pode receber quantos recebimentos forem necessários.

**ENCERRADA e CANCELADA não têm volta.** Reabrir uma remessa encerrada significaria ressuscitar uma retenção sem documento vivo por trás. Toda transição inválida é recusada com a frase que **nomeia a situação atual e os destinos possíveis**:

> *"Transicao invalida: remessa em ENCERRADA nao pode ir para ENVIADA. Permitidos a partir de ENCERRADA: nenhum (estado final)."*

Os movimentos de envio e de retorno de remessa também **não podem ser estornados pelo livro de movimentações**: *"Movimento de remessa a terceiro não pode ser estornado pelo livro — use a tela de Remessas para cancelar ou encerrar a remessa"*. Com a remessa já encerrada, portanto, não há estorno a fazer: se o encerramento foi lançado errado, o saldo se acerta por um lançamento novo de **Ajuste** na tela de Movimentações, com justificativa e pelo perfil que pode ajustar estoque — e o cuidado descrito em 23 se aplica.

### 17.4 O envio é tudo ou nada

O botão **Enviar** retém o saldo de **todos** os itens da remessa. Antes de mover qualquer coisa, o sistema soma o que a remessa pede **por material** (e não linha por linha) e compara com o disponível. Se faltar saldo em qualquer material, **a remessa inteira é recusada** e nada sai:

> *"Nao foi possivel enviar a remessa REM-MTHK5F35ABC12345: CHP-0001: disponivel 100 KG, a remessa pede 120 em 2 linhas; TB-0044: material inativo"*

A soma é por material porque **duas linhas do mesmo material são caso normal** (duas chapas do mesmo código, com lotes e pesos diferentes). Checar cada linha isoladamente deixaria passar duas linhas de 60 contra um disponível de 100.

A mensagem diz **quanto há, quanto foi pedido e em quantas linhas** — para o operador não olhar uma linha de 60, ver 100 disponíveis e concluir que o sistema está errado.

**O que está separado na caixa de uma requisição não vai para o terceiro.** O "disponível" que o envio compara é o **livre fora da caixa** (10.2): o disponível menos o separado e ainda não entregue, sem reserva, das requisições em andamento. Quando é a caixa que falta, o trecho daquele material na mensagem mostra esse livre (nunca negativo) e termina dizendo para quem o material está separado — os trechos de materiais diferentes continuam separados por `; `:

> *"Nao foi possivel enviar a remessa ⟨REM⟩: ⟨código⟩: disponivel 0 PC, a remessa pede 4 — 4 PC estão separados para a requisição ⟨número da requisição⟩ e só saem pela entrega (material perdido da caixa: devolva-o à prateleira na requisição e dê a baixa, ou peça ao administrador do almoxarifado para excluí-la)"*
Clicar em "Enviar" duas vezes não retém em dobro: cada item só é enviado uma vez.

### 17.5 Retorno parcial e o teto do que ainda pode voltar

Botão **Retorno**. Você escolhe **o item que voltou** (o seletor mostra "ainda no terceiro: 60 KG" em cada opção), a **quantidade** e, opcionalmente, a **nota fiscal do retorno**.

**O teto é por item, não por material.** Se a remessa levou duas chapas do mesmo código em duas linhas, cada linha tem o seu pendente próprio, e uma não devolve o que a outra mandou.

Recusas:

| Situação | Mensagem |
|---|---|
| Item de outra remessa | *"O item 42 pertence a outra remessa"* |
| Item que nunca foi enviado | *"O item CHP-0001 ainda nao foi enviado ao terceiro — nao ha o que retornar"* |
| Acima do pendente | *"Retorno acima do enviado: o item CHP-0001 enviou 100 KG, ja retornaram 40 e ainda estao no terceiro 60 — este recebimento pede 80"* |
| Remessa em situação que não recebe retorno | *"Remessa em ENCERRADA nao recebe retorno (recebem: ENVIADA, RETORNO_PARCIAL)"* |
| Material diferente do enviado | *"O retorno de material DIFERENTE do enviado (CHP-0001 vira outro codigo) nao e retorno simples: e transformacao. Use o botão "Transformar" na tela de Remessas a Terceiros …"* |

O recebimento de retorno também é **tudo ou nada**: se uma linha estourar o teto, o recebimento inteiro é recusado — creditar metade deixaria o operador sem saber o que já entrou.

**O retorno simples não credita estoque.** A quantidade sai da retenção e volta ao disponível; a quantidade física **não muda**, porque o material nunca deixou de ser patrimônio — ele só estava a 40 km. Creditar aqui contaria a mesma chapa duas vezes.

Quando o último pendente da remessa é liquidado, ela **encerra sozinha**, sem pedir destino nem justificativa — não houve perda a explicar.

### 17.6 Encerramento com destino obrigatório

Botão **Encerrar**. Se ainda houver material no terceiro, o sistema **exige dizer para onde ele foi**:

| Destino | Quando usar |
|---|---|
| **PERDA_NO_TERCEIRO** | "Perda no terceiro (sumiu ou foi danificado lá)" |
| **CONSUMIDO_NO_PROCESSO** | "Consumido no processo (virou cavaco / refugo)" |

Mais **justificativa**, também obrigatória. Sem destino, a recusa **diz quanto está em jogo e abre item por item**:

> *"A remessa REM-MTHK5F35ABC12345 tem 75 KG que nunca voltaram (CHP-0001: 50 KG; CHP-0002: 25 KG). Para encerrar, informe o destino desse saldo: PERDA_NO_TERCEIRO ou CONSUMIDO_NO_PROCESSO, mais a justificativa."*

Sem justificativa: *"Encerrar remessa com saldo pendente exige justificativa alem do destino"*. Destino fora da lista: *"Destino de encerramento invalido: … Validos: PERDA_NO_TERCEIRO, CONSUMIDO_NO_PROCESSO"*.

Os dois destinos dão **baixa definitiva**: a quantidade sai do patrimônio **e** da retenção, ao mesmo tempo, para **todos** os itens pendentes. Por que exigir destino e não só um texto livre: texto livre não tira o saldo da retenção, e a remessa ficaria encerrada com material preso para sempre em um estado que ninguém mais olharia.

Remessa que voltou inteira encerra **sem destino**, e isso é o correto — não havia pendência a destinar.

> **Cuidado de operação:** material que esteja **bloqueado** ao mesmo tempo em que tem saldo no terceiro pode ter o encerramento recusado com *"Material bloqueado não pode ser utilizado"* — a baixa do encerramento é uma saída, e saída de material bloqueado é barrada. Desbloqueie a quantidade necessária (15.3) antes de encerrar.

### 17.7 Cancelamento com estorno

Botão **Cancelar**. Exige **motivo** (*"Cancelar remessa exige motivo"* quando em branco).

| A partir de | O que acontece |
|---|---|
| ABERTA | nada é estornado — nada tinha saído |
| ENVIADA / RETORNO_PARCIAL | **só o que ainda está lá fora** volta ao disponível |

O que já voltou não é estornado de novo — estornar duas vezes negativaria a retenção. A tela avisa: *"O material que ainda estiver no terceiro volta para o disponível."*

**Cancelar é diferente de encerrar com destino:** no cancelamento o material **volta** (ou nunca saiu de verdade); no encerramento com destino ele **some do patrimônio**. São duas ações separadas de propósito — um botão único obrigaria a perguntar "voltou ou não?" toda vez.

### 17.8 A regra central: continua sendo nosso, mas sai do disponível

**Material no terceiro continua sendo patrimônio da empresa e sai do saldo disponível.**

| Enquanto está no terceiro | |
|---|---|
| Quantidade física (patrimônio) | **inalterada** |
| Saldo disponível | **reduzido** |
| Valor do estoque | **conta normalmente** |
| Pode sair, ser reservado, ser requisitado | **não** |
| Aparece na contagem de inventário | **não** |

O inverso também vale: o material separado na caixa de uma requisição não pode ser enviado ao terceiro (17.4, 10.2).

Essa é a única das quatro retenções que significa "não está no prédio", e é por isso que ela — e só ela — é descontada da quantidade esperada na conferência de estoque. A conta e a razão completa estão em 13.2.

### 17.9 Prazo e remessas vencidas

A remessa com **prazo previsto de retorno** já vencido e material ainda lá fora recebe na lista o selo **Vencida**, com o texto explicativo:

> *"O prazo combinado com o terceiro já passou e ainda há material lá fora"*

Vencida é a remessa **enviada** (ou com retorno parcial) cujo prazo é **anterior a hoje** — o dia do horário de Brasília: a de prazo hoje só fica vencida no dia seguinte. A mesma régua vale para o filtro de vencidas e para o aviso por e-mail.

### 17.10 Anexos do item da remessa

Abrindo uma remessa, **cada linha da tabela de itens** tem um ícone de **clipe** (*"Anexos e documentos deste item"*), que abre a janela **Anexos do item da remessa**, identificada pelo material daquele item. É onde fica o **certificado do serviço** — galvanização, pintura, tratamento térmico — e o laudo que volta com a peça.

**O anexo é do item, não da remessa.** Numa remessa com três materiais, o certificado anexado no primeiro item **não** aparece nos outros dois. E **item ainda não salvo não tem clipe**: as linhas que você acrescenta no formulário de uma remessa nova só passam a aceitar documento depois que a remessa é gravada e aberta de novo.

**A remessa como um todo não tem anexo próprio.** Um documento que vale para o embarque inteiro ou é anexado em um dos itens, ou é repetido em cada um. As regras de formato, tamanho, permissão e registro de download estão em **15.2.4**.

---

## 18. Transformação no terceiro

### 18.1 Quando usar

Quando **volta material diferente do que saiu**: a chapa foi para o corte e voltaram 40 peças mais uma sobra; o tubo foi para a usinagem e voltaram os eixos; a bobina foi para a dobra e voltaram perfis.

O botão é **Transformar** na tela de Remessas a Terceiros, com o aviso na própria tela:

> *"Use aqui quando **voltou material diferente do que saiu** (corte, dobra, usinagem). A chapa consumida sai do estoque de vez e os resultados entram como material próprio. Se a chapa voltou inteira, use **Retorno**."*

### 18.2 Como se registra

O formulário separa **dois números que não se misturam**:

| Campo | O que é |
|---|---|
| **Item transformado (a chapa)** | qual item enviado foi consumido — o seletor mostra "ainda no terceiro: 100 KG" |
| **Quantidade consumida da chapa** | **na unidade da chapa**. É só este número que desconta do que está no terceiro |
| **Custo do serviço do terceiro (R$)** | opcional — o valor total da nota do terceiro para esta transformação |
| **Nota fiscal do retorno** | opcional |
| **O que voltou** (lista) | cada resultado: material, quantidade **na unidade dele**, e classificação |

A tela é explícita: *"Na unidade da chapa. É só este número que desconta do que está no terceiro — as peças que voltaram têm a unidade delas e não entram nesta conta."*

Isso não é detalhe: comparar 40 peças (UN) com uma chapa de 100 (KG) seria somar laranja com maçã. O teto do item continua sendo medido **na unidade do que saiu**, exatamente como no retorno simples.

Os resultados são adicionados um a um pelo botão **Adicionar resultado** e aparecem numa tabela (Código · Material · Qtd. · Un. · Classificação), com botão de remover. Enquanto você não confirma, nada acontece: *"Nenhum resultado ainda. A chapa só é baixada quando você confirmar."*

O botão **Confirmar transformação** executa tudo de uma vez: a chapa é baixada e os resultados entram no estoque **no mesmo evento**. A tela confirma com *"Transformação registrada — a chapa foi baixada e os resultados entraram no estoque"*.

### 18.3 A classificação: peça ou sobra

Cada resultado tem de ser classificado, e **não há padrão** — o campo é obrigatório:

| Classificação | Rótulo na tela | Efeito no custo |
|---|---|---|
| **PECA** | "Peça (recebe o custo rateado da chapa)" | recebe rateio |
| **SOBRA** | "Sobra / retalho (entra a custo zero)" | entra a **custo zero** |

Não há padrão de propósito: um padrão "Peça" faria a sobra virar peça por omissão e entrar carregando rateio — que é exatamente o que a regra de custo existe para impedir (21.3).

O que "virou cavaco" **não é resultado e não tem linha**: é a diferença entre o consumido e o que voltou, e já foi baixada junto com a chapa.

### 18.4 O material resultante tem de existir, e tem de ter o mesmo dono

**O sistema não cria material sozinho.** Se o material do resultado não estiver cadastrado:

> *"O material 88 do resultado nao existe. Cadastre o material resultante primeiro (Almoxarifado > Materiais > Novo, ou o atalho "Criar material resultante" na tela de Remessas) e refaca a transformacao — o sistema nao cria material sozinho a partir de um formulario de retorno."*

O atalho **Criar material resultante**, dentro do próprio modal, cadastra na hora pedindo só **nome** e **unidade** — *"O código é gerado pela família da chapa e o proprietário é herdado dela — a peça cortada de uma chapa do cliente continua sendo do cliente."* (Esse atalho exige a permissão de **criar material**, que é diferente da de remeter a terceiro.)

Outras recusas:

| Situação | Mensagem |
|---|---|
| Material do resultado inativo | *"O material PC-0010 do resultado esta inativo — reative o cadastro antes de transformar para ele"* |
| Resultado igual à chapa | *"O resultado CHP-0001 e o MESMO material da chapa enviada. Chapa que volta como ela mesma nao e transformacao: use o retorno simples da remessa."* |
| Nenhum resultado informado | *"A transformacao do item CHP-0001 precisa de ao menos um resultado (peca ou sobra) — se a chapa voltou inteira, use o retorno simples"* |
| Remessa em situação errada | *"Remessa em ABERTA nao recebe transformacao (recebem: ENVIADA, RETORNO_PARCIAL)"* |
| Acima do pendente | mesmo teto e mesma mensagem do retorno simples (17.5) |

**A regra do dono, sem exceção:** a peça resultante tem de ter **o mesmo proprietário da chapa**.

> *"A peca resultante tem dono diferente da chapa: CHP-0001 e de Metalúrgica X e PC-0010 e de estoque proprio (material nosso). A transformacao nao pode mudar o proprietario do material — cadastre o material resultante com o mesmo proprietario da chapa, ou escolha outro material de destino."*

A guarda é **simétrica** — vale nos dois sentidos. O caso perigoso não é chapa de um cliente virar peça de outro: é **chapa de cliente virar peça nossa**, o que converteria material de terceiro em patrimônio da empresa em silêncio, com o número certo em todo relatório e nada estranho aparecendo em lugar nenhum. O caminho inverso é igualmente errado — presentear o cliente com material nosso.

### 18.5 O rendimento aparece depois, e nunca barra

Depois de confirmada a transformação, a tela mostra um aviso informativo:

> *"Rendimento: 93.75% (saíram 80 kg, voltaram 75 kg)"*

**O rendimento nunca impede a operação.** Ele é calculado **depois** do efeito, aparece como informação e não bloqueia nada. Quando não há como calculá-lo, a tela diz **quais** materiais estão sem peso cadastrado:

> *"rendimento nao calculavel — peso unitario nao cadastrado em: CHP-0001, PC-0010"*

E lista **todos** de uma vez, não só o primeiro — para não obrigar o operador a acertar um cadastro, tentar de novo, descobrir o segundo, e assim por diante.

A fórmula e as condições de cálculo estão em 21.4. A razão de o rendimento nunca bloquear é a mesma que vale em todo o módulo: **peso unitário é campo opcional no cadastro**, e travar o operador por causa de um campo em branco pararia o galpão.

---

## 19. Sobras e retalhos

A tela é **Almoxarifado → Sobras e Retalhos**, aba **Retalhos**. Retalho é o pedaço aproveitável
que sobra quando uma chapa, tubo ou barra é parcialmente usada. No sistema, ele é **duas coisas ao
mesmo tempo**: um **material do catálogo com saldo real** (o "material do retalho" — meia chapa não
é chapa, então ela tem cadastro próprio) e uma **ficha dimensional** (dimensões restantes, norma,
espessura, diâmetro, largura, comprimento, peso aproximado, localização, responsável e os vínculos
com o material de origem e o lote de onde a peça veio).

### 19.1 Gerar retalho — os dois modos

O botão **Gerar retalho** (exige a permissão de movimentar estoque) pede o material de **origem**
(o que foi cortado) e o material do **retalho** (o que representa o pedaço no catálogo). O
checkbox **"Baixar o material de origem agora"** escolhe entre dois modos, e a diferença é o que
acontece com o saldo:

| Modo | Quando usar | O que acontece |
|---|---|---|
| **Com baixa** (checkbox marcado) | O corte está acontecendo agora — a peça ainda está no estoque | O sistema lança a **saída** do material de origem (com lote, OS/projeto e as regras normais de saída) **e** a **entrada do retalho**, no mesmo ato. Se qualquer uma das pontas falhar, a outra é desfeita — nunca fica saída sem retalho |
| **Sem baixa** (desmarcado) | A peça já saiu do estoque antes (foi entregue por requisição) e a sobra está voltando do chão de fábrica | Só a **entrada do retalho** é lançada — o texto da tela avisa: *"nada é baixado agora, só o retalho é creditado"* |

Regras que o sistema aplica ao gerar:

- **O material do retalho tem de existir — o sistema não cria sozinho.** A recusa ensina o
  caminho: *"O material do retalho 999 nao existe. Cadastre o material do retalho primeiro
  (Almoxarifado > Materiais > Novo, ou o atalho 'Criar material do retalho' na tela de Sobras e
  Retalhos) e refaca a geracao — o sistema nao cria material sozinho a partir de um formulario de
  retalho."* O atalho **Criar material do retalho**, dentro do próprio modal, cadastra na hora com
  o código gerado pela família da origem.
- **Dono e categoria são herdados do material de origem** no atalho de criação — e a geração
  **recusa** um material de retalho com dono diferente do original, nomeando os dois donos.
  Retalho de chapa de cliente continua sendo do cliente; sem essa regra, um corte transformaria
  material de terceiro em material próprio sem ninguém perceber.
- **Retalhar um material "para ele mesmo" é recusado**: *"O retalho CHP-3MM e o mesmo material da
  origem. Meia chapa nao e chapa: cadastre (ou escolha) um material proprio para o retalho."*
- **Origem com controle de lote exige o lote** no modo com baixa: *"O material CHP-01 controla
  lote: informe o lote de origem (lote_origem_id) para gerar retalho com baixa — o retalho herda a
  rastreabilidade do lote da chapa, e a propria saida exige o lote de qualquer forma."* No modo
  sem baixa o lote é opcional, mas, se informado, é validado (tem de ser um lote daquele
  material).
- **Material com número de série não gera retalho com baixa** — não há campo para dizer qual série
  está sendo cortada. A recusa aponta a saída: baixar a peça pela tela de Movimentações (que tem
  seletor de série) e registrar o retalho no modo sem baixa. A janela avisa assim que o material de origem
  é escolhido: a caixa **"Baixar o material de origem agora"** fica apagada e desmarcada (trocar a origem
  para uma com série desmarca a caixa e esconde os campos da baixa), e abaixo dela aparece *"Este material
  tem controle por número de série: a peça não é baixada aqui. Baixe a peça em Movimentações → Saída (lá
  se escolhe o número de série) e gere o retalho com a opção de baixar desmarcada."* A saída de
  Movimentações registra a série e o lote dela; o retalho, depois, entra sem baixar nada. Se a baixa
  chegar ao sistema por outro caminho, a recusa é *"O material ⟨código⟩ tem controle de serie e a geracao
  de retalho nao tem campo para dizer QUAL numero de serie esta sendo cortado. Baixe a peca pela tela de
  Movimentacoes (que tem seletor de serie) e depois registre o retalho aqui no modo "peca ja baixada do
  estoque"."* e nada é gravado. Se o controle de série for ligado no material enquanto o retalho
  é gerado, a baixa confere de novo e recusa: *"material com controle de serie: informe 1 serie(s) para 1
  unidade(s) — recebidas 0"*, sem gravar nada. Pelo mesmo motivo, o material **do
  retalho** não pode ter controle de série.
- **O retalho entra sempre sem custo.** O projeto já pagou a peça inteira na saída; creditar o
  retalho com valor contaria o mesmo aço duas vezes no patrimônio. A entrada a custo zero **não
  apaga** o custo médio que o material do retalho já tenha.
- **Quantidade do retalho em branco entra 1** — o corte devolve uma peça, e é o caso comum.

Ao confirmar, a tela avisa qual dos dois modos aconteceu — *"Retalho gerado — o material de origem
foi baixado"* ou *"Retalho gerado — nada foi baixado (a peça já tinha saído do estoque)"* — e o
modal de **etiqueta** abre sozinho com a etiqueta daquele retalho (4.8). Imprimir é opcional.

### 19.2 A lista, a edição e o status

A lista mostra origem → retalho, dimensões restantes, peso, localização, status e responsável,
com filtros por status, material de origem e busca por norma/dimensão/descrição. O selo de
proprietário aparece quando o retalho é de cliente. O nome do retalho é um link para o **extrato**
do material.

Cada linha tem **Editar** (status, localização, observações e a marca **Reutilizável**) — toda
edição fica auditada com o antes e o depois. Os status são **Disponível**, **Consumida** e
**Sucateada**; mudar o status é registro de cadastro, **não move saldo** — o saldo vive no
material do retalho e só muda por movimentação.

### 19.3 A sugestão de retalho antes de cortar material novo

Quando alguém lança uma **Saída** de um material que tem retalho aproveitável parado, o formulário
de Movimentações mostra um aviso — *"Existem N retalho(s) deste material — considere usá-los antes
de baixar do estoque principal."* — com o link **Ver retalhos**. É **aviso, não trava**: o
almoxarife pode ter motivo legítimo para usar o material inteiro (o retalho pode não servir para a
peça). Só contam na sugestão os retalhos **Disponíveis**, marcados como **Reutilizáveis** e cujo
material do retalho ainda tem saldo disponível maior que zero.

---

## 20. Sucateamento

A tela é **Almoxarifado → Sobras e Retalhos**, aba **Sucateamentos**. Sucatear é tirar material do
patrimônio de forma definitiva — e, por isso, **não é um lançamento de uma pessoa só**: é um
processo com solicitação, **duas aprovações de pessoas diferentes**, baixa automática na segunda
aprovação e registro do destino final (venda ou descarte).

**Sucata não aparece no formulário de Movimentações.** Os únicos caminhos que geram uma baixa de
sucata são este processo e a devolução com destino Sucata (12.6). **Perda** continua no formulário
de Movimentações — a exigência de dupla aprovação vale só para sucateamento.

### 20.1 Solicitar

O botão **Solicitar sucateamento** (exige a permissão de movimentar estoque) pede material,
quantidade, lote (quando o material controla lote), classificação, peso estimado, projeto/OS de
origem e **justificativa obrigatória**. O botão **Sucatear**, na linha de um retalho, abre o mesmo
formulário já preenchido com o material daquele retalho.

O próprio modal explica a natureza do passo: *"A solicitação não move saldo nenhum — a baixa só
sai do estoque quando as DUAS assinaturas (almoxarifado e gestão) fecharem o processo."*

O que o sistema valida já na solicitação (para a recusa não esperar duas assinaturas):

- **Justificativa em branco é recusada**: *"Justificativa e obrigatoria para sucatear: a baixa
  SUCATA exige o motivo escrito, e ele fica no livro de movimentacoes como a unica explicacao de
  por que o material sumiu do patrimonio."*
- **Saldo disponível insuficiente é recusado com os números**: *"Saldo disponivel insuficiente
  para sucatear CHP-01: disponivel 20 UN, solicitado 30. O disponivel ja desconta reservado,
  bloqueado, em inspecao e em poder de terceiros — sucatear alem dele apagaria material que esta
  comprometido com outra OS."* O disponível comparado aqui é o **livre fora da caixa** (10.2): o
  material separado na caixa de uma requisição, sem reserva, não se sucateia. Quando é a caixa que
  falta, o número mostrado é esse livre (nunca negativo), a frase do disponível ganha *"e o separado
  na caixa de requisições"* depois de *"em poder de terceiros"*, e a mensagem termina com o trecho
  *" — ⟨quantidade⟩ ⟨un⟩ estão separados para a requisição ⟨número da requisição⟩ e só saem pela
  entrega (material perdido da caixa: devolva-o à prateleira na requisição e dê a baixa, ou peça
  ao administrador do almoxarifado para excluí-la)"*. Se o material for separado depois da solicitação,
  a baixa das duas assinaturas confere de novo pela mesma régua e também é recusada.
- **Material com controle de lote sem lote informado é recusado**, e o lote informado tem de ser
  daquele material.
- **Material com número de série não passa pelo processo** — não há campo para dizer qual série
  está sendo sucateada; a recusa manda baixar a peça pela tela de Movimentações, que tem o
  seletor de série.
- **Material de cliente exige o vínculo do dono** (OS/projeto do próprio cliente), com a mesma
  regra e a mesma mensagem da saída comum (16.4).

⚠️ **Este formulário baixa sempre do DISPONÍVEL — nunca do material bloqueado.** Material
**reprovado na inspeção** se sucateia pela não conformidade (20.2b). Se a inspeção reprovou só
parte do que chegou (10 chegaram, 3 reprovadas), o material tem 7 disponíveis e 3 bloqueados: um
pedido de 3 por **este** formulário é **aceito**, e as duas aprovações baixam 3 peças **aprovadas** —
as reprovadas continuam bloqueadas no galpão.

A **classificação** é texto livre com seis sugestões que aparecem ao digitar: aço carbono, inox,
alumínio, cobre, cavaco, misto. Ela agrupa o relatório financeiro — vale combinar a grafia com a
equipe.

### 20.2 As duas aprovações — e por que precisam ser de pessoas diferentes

O processo exige **duas assinaturas**, em qualquer ordem:

| Perna | Quem pode assinar |
|---|---|
| **Almoxarifado** | Administrador, Almoxarife |
| **Gestão** | Administrador, Gestor |

Três regras de segregação, todas verificadas pelo servidor (a tela apenas esconde os botões de
quem não pode):

1. **Quem solicitou não aprova** — nenhuma das duas pernas: *"Quem solicitou o sucateamento nao
   aprova a propria solicitacao — em nenhuma das duas pernas. Peca a assinatura de outra pessoa do
   almoxarifado e da gestao."*
2. **Cada perna exige a permissão daquela perna** — a recusa diz qual permissão faltou e qual é o
   seu perfil.
3. **A mesma pessoa não assina as duas pernas — nem o Administrador**, que tem as duas
   permissões: *"Voce ja assinou a perna almoxarifado deste sucateamento e nao pode assinar tambem
   a perna gestao: dupla aprovacao com a mesma pessoa nas duas pernas e uma assinatura com dois
   carimbos. A segunda assinatura tem de ser de outra pessoa."* Essa regra vale até para cliques
   simultâneos em duas abas.

**A baixa acontece na segunda assinatura.** A primeira só assina: *"Perna assinada — falta a
assinatura da outra perna para a baixa sair"* — e o saldo **não muda**. A segunda fecha o
processo: *"Sucateamento aprovado nas duas pernas — a baixa foi emitida no estoque"* — é neste
momento que o total e o disponível caem e a linha de sucata entra no livro, com a justificativa da
solicitação e a referência `SUC-<número>` amarrando o lançamento ao processo.

**Se o saldo mudou entre a solicitação e a segunda assinatura**, a baixa é recusada com a mensagem
de saldo (com os números) e o sistema **desfaz a assinatura recém-dada sozinho**: o processo volta
a "Solicitado", a assinatura anterior é preservada, e a reversão fica registrada no histórico.
Nunca existe processo "aprovado" sem a baixa correspondente no livro.

**De onde sai a baixa.** Se existe uma **área de sucata** (3.3b) — ou uma posição dentro dela —, **ativa**, **não
bloqueada**, em que o saldo **sem lote** do material **cobre a quantidade inteira** do sucateamento, a baixa sai **de
lá**, e só de lá; com mais de uma que cubra, sai da de maior saldo. Em qualquer outro caso — nenhuma área de sucata, a
área não cobre tudo, o saldo está espalhado em duas posições da área, ou o sucateamento é de material com lote —, a
baixa sai como qualquer saída sem endereço informado: da posição padrão primeiro e, se faltar, dos outros endereços. A
baixa nunca mistura "um pouco da área e o resto da prateleira".

Se, entre a primeira e a segunda assinatura, alguém tirar material da área de sucata que ia ser a origem, a segunda
assinatura é recusada com *"O saldo em ⟨área⟩ (⟨saldo⟩) não cobre a quantidade (⟨quantidade⟩) — a saída tiraria de
outros endereços"* e a assinatura é desfeita, como acima. Assinar de novo resolve: a nova tentativa escolhe a origem
outra vez pela regra deste parágrafo.

### 20.2b Sucatear o material reprovado na inspeção — pela não conformidade

O material reprovado numa inspeção fica **bloqueado** (15.3), e o formulário de 20.1 só baixa o
disponível. O caminho dele é a **não conformidade** que a reprovação abriu: decidida **Sucatear**
(15b.4), a linha dela na tela **Não Conformidades** ganha o botão **Solicitar sucateamento**.

**Quem vê o botão:** quem pode movimentar estoque (Administrador e Almoxarife) — a Qualidade decide,
o almoxarifado solicita, almoxarifado e gestão aprovam. O botão aparece na não conformidade aberta
**automaticamente pela reprovação da inspeção**, **decidida Sucatear**, **não cancelada**, e cuja
execução **ainda não tem baixa** — inclusive a que já aparece como *Executada* sem baixa nenhuma.

**A janela.** Mostra o material e a decisão, e explica: *"Vai para o sucateamento toda a quantidade
reprovada na inspeção, do lote dela. Solicitar não movimenta estoque: o pedido espera as duas
aprovações (almoxarifado e gestão) em Sobras e Retalhos › Sucateamentos, e a segunda dá a baixa do
material bloqueado e registra a execução desta não conformidade."* A **justificativa** (obrigatória)
vem preenchida com a da decisão; classificação, peso estimado e observações são opcionais. **Material,
quantidade e lote não se escolhem** — vêm da inspeção: a quantidade reprovada **inteira**, do lote
do item inspecionado. Ao confirmar: *"Sucateamento SUC-⟨n⟩ solicitado para ⟨NC⟩. A baixa do
material reprovado acontece na segunda aprovação, em Sobras e Retalhos › Sucateamentos."*

**As aprovações são as de 20.2**, com as mesmas três regras de segregação. Na fila, o pedido traz o
selo **Origem: ⟨NC⟩** e a frase *"Material reprovado — baixa do material bloqueado, não do
disponível"*. Na segunda aprovação: *"Sucateamento aprovado nas duas pernas — a baixa do material
bloqueado (reprovado na ⟨NC⟩) foi emitida no estoque"*. Nesse momento:

- o **físico** e o **bloqueado** caem juntos pela quantidade reprovada — o **disponível não muda**
  (as peças aprovadas não são tocadas); se o bloqueado já não cobre a quantidade, a aprovação é
  recusada com *"Sucateamento acima do que está bloqueado: há ⟨b⟩ ⟨un⟩ bloqueado(s) (físico: ⟨a⟩)"* e
  desfeita;
- a linha de **Sucata** entra no livro com o lote, a referência `SUC-⟨n⟩` e o número da não
  conformidade como documento vinculado — e conta no relatório financeiro de sucata como qualquer
  outra;
- a não conformidade fica **Executada**, com essa movimentação; e a inspeção sai do cartão
  **Material reprovado**.

**De onde sai a baixa.** De uma **área de sucata** (3.3b) — ou posição dentro dela — onde o saldo do
material (do **lote** reprovado, quando o material controla lote) cubra a quantidade inteira; senão, do **endereço onde aquele item do
recebimento entrou** (completando com os outros, se faltar, como na devolução ao fornecedor —
15b.4-ter); senão, como qualquer saída sem endereço declarado.

**O que a solicitação recusa** — na ordem em que o sistema confere:

| Situação | Mensagem |
|---|---|
| O documento foi cancelado | *"Esta não conformidade foi cancelada — não há sucateamento a solicitar"* |
| O documento ainda não foi decidido | *"Só é possível sucatear o material de uma não conformidade decidida"* |
| A decisão não é Sucatear | *"A decisão desta não conformidade não é Sucatear — o material reprovado só vai para o sucateamento por essa decisão"* |
| A execução do documento já tem baixa | *"O material desta não conformidade já saiu do estoque"* |
| O documento foi aberto à mão | *"Só a não conformidade aberta pela reprovação da inspeção sucateia material reprovado"* |
| A inspeção não tem quantidade reprovada | *"Esta não conformidade não tem material reprovado para sucatear"* |
| O material da inspeção já foi sucateado | *"O material desta inspeção já foi sucateado"* |
| … já foi devolvido ao fornecedor | *"O material desta inspeção já havia sido devolvido ao fornecedor"* |
| … já foi liberado por outra não conformidade | *"O material desta inspeção já havia sido liberado por outra não conformidade"* |
| Material inativo | *"O material ⟨código⟩ esta inativo e nao pode ser movimentado — reative o cadastro antes de sucatear"* |
| Material com número de série | *"Material com controle de série não pode ser sucateado por aqui — dê baixa pela tela de Movimentações"* |
| Material com lote e o lote não identificável | *"Não foi possível identificar o lote do material reprovado"* |
| O lote não está **Ativo** | *"O lote ⟨L⟩ está ⟨status⟩ — o estoque não baixa lote fora de ATIVO, nem para sucata. Mude o status do lote antes de sucatear"* |
| O bloqueado é menor que a reprovação | *"O material já havia saído do bloqueio — há ⟨b⟩ ⟨un⟩ bloqueado(s), a reprovação foi de ⟨r⟩"* |
| O físico é menor que a reprovação | *"Não há saldo físico deste material para sucatear — físico ⟨a⟩ ⟨un⟩, reprovado ⟨r⟩"* |
| O lote não tem mais a quantidade reprovada | *"O lote ⟨L⟩ tem ⟨s⟩ ⟨un⟩ em estoque, menos que o reprovado (⟨q⟩) — o reprovado já saiu do lote; registre a execução sem baixa informando o motivo"* |
| A reprovação já saiu pelo **Desbloquear** *"Sem lote"* e o resto do bloqueado é de lote (outro lote bloqueado) | *"Não é possível sucatear pela não conformidade: só ⟨s⟩ ⟨un⟩ do bloqueado está sem lote e a reprovação tem ⟨q⟩ ⟨un⟩ — parte dela pode já ter sido liberada pelo Desbloquear (o resto do bloqueado está em lote: ⟨L2: 4⟩). Bloqueie de novo, sem lote, o que falta e solicite outra vez, ou cancele a não conformidade"* — a reprovação fica no bloqueado **sem lote**; sem esta conferência o sucateamento tiraria peças livres do lote |
| Já há um sucateamento esperando assinatura para o documento | *"Já existe um sucateamento solicitado para esta não conformidade (SUC-⟨n⟩) — aprove ou rejeite esse antes"* |
| Material de cliente sem OS/projeto do cliente | a mensagem da guarda do dono (16.4) — a janela não tem esses campos; só pela API |
| Justificativa em branco | *"justificativa é obrigatória para sucatear"* |

**Se algo mudou entre o pedido e a segunda aprovação**, a aprovação é recusada e **desfeita** (o
pedido volta a *Solicitado*), com a causa: o documento foi cancelado (*"A não conformidade ⟨NC⟩ foi
cancelada — o sucateamento não baixa material de documento cancelado"*; a outra perna, antes de
assinar, recusa com *"A não conformidade foi cancelada — recuse este sucateamento."*), ou o material
da inspeção saiu por outro caminho (*"O material desta inspeção já foi sucateado — a assinatura foi
desfeita"*, e as variantes *"já havia sido devolvido ao fornecedor"* e *"já havia sido liberado por
outra não conformidade"*), ou a reprovação saiu pelo **Desbloquear** *"Sem lote"* com outro lote bloqueado
(*"Não é possível sucatear pela não conformidade: só ⟨s⟩ ⟨un⟩ do bloqueado está sem lote e a reprovação tem
⟨q⟩ ⟨un⟩ — … Bloqueie de novo, sem lote, o que falta e assine outra vez, ou rejeite o sucateamento"*; quando o
lote já não tem as peças da reprovação, o fim é *"O lote ⟨L⟩ tem só ⟨n⟩ ⟨un⟩, menos que a reprovação: rejeite o
sucateamento"*). Só a assinatura recém-feita é desfeita; a do outro balcão fica.

**A baixa não se desfaz pelo livro.** O estorno dessa sucata é recusado: *"Sucateamento de material
reprovado não pode ser estornado pelo livro — o material voltaria ao estoque disponível com a não
conformidade dizendo que foi sucateado"*. Corrigir um sucateamento indevido é um **ajuste** de
estoque, com justificativa. O estorno de uma sucata do processo comum (20.1) continua possível.

**A quantidade sai uma vez por inspeção.** Depois de sucateado, o material daquela inspeção não sai
de novo por outro documento: a devolução ao fornecedor registra *"O material desta inspeção já havia
sido sucateado — a execução foi registrada sem mover saldo"*, e a aceitação registra sem liberar.

### 20.3 Rejeitar e cancelar

- **Rejeitar** (permitido a quem pode aprovar qualquer uma das duas pernas) exige **motivo
  obrigatório**, que fica no histórico. Não há efeito de saldo — nada tinha saído.
- **Cancelar** é **só do próprio solicitante**, enquanto o processo está em "Solicitado", com
  confirmação e sem exigir motivo — desistir do próprio pedido não precisa de justificativa. Quem
  tentar cancelar pedido alheio é recusado: *"So o solicitante (Fulano) cancela o proprio
  sucateamento. Para recusar a solicitacao de outra pessoa use Rejeitar, que exige motivo e fica
  no historico."*

### 20.4 O destino final: vendida ou descartada

Depois de aprovado (e baixado), o botão **Registrar destino** (mesmo grupo de quem aprova)
declara o que foi feito com a sucata:

- **Vendida** — exige o **valor da venda** maior que zero: *"Informe o valor da venda da sucata
  (valor_venda maior que zero) — o destino VENDIDA alimenta o relatorio financeiro de sucata, e
  venda sem valor nao e venda."* O **comprovante** (PDF ou imagem) pode ser anexado.
- **Descartada** — sem exigência de valor; o comprovante também é aceito.

Registrar destino **não move saldo** — o material saiu do estoque na segunda assinatura; aqui se
declara o que foi feito com ele. Vendida e Descartada são estados finais.

### 20.5 Os status do sucateamento

| Status | Significado |
|---|---|
| **Solicitado** | Aguardando as assinaturas — o saldo ainda não mudou |
| **Aprovado** | As duas pernas assinaram e **a baixa já saiu do estoque** — falta registrar o destino |
| **Vendida** | Destino registrado com valor (e comprovante, quando anexado) — final |
| **Descartada** | Destino registrado sem venda — final |
| **Rejeitado** | Recusado por um aprovador, com motivo no histórico — final |
| **Cancelado** | Desistência do próprio solicitante antes de qualquer assinatura fechar — final |

Toda ação do processo fica auditada: solicitação, cada assinatura, rejeição, cancelamento,
destino e a reversão automática de assinatura quando a baixa é recusada.

---

## 21. Ferramentas e calibração

### 21.1 O que é uma ferramenta, e por que ela não é estoque

Ferramenta é **patrimônio emprestável** — uma furadeira, um paquímetro, um torquímetro —, não um
item que se consome. Ela tem uma tela própria (**Almoxarifado → Ferramentas**), separada da tela
de materiais, e não passa pelo motor de movimentações: emprestar e devolver uma ferramenta não
altera saldo de nenhum material, não gera entrada nem saída no livro de movimentações. A conexão
com um material do catálogo (campo opcional) é só referência — não é controle de estoque.

Cada ferramenta tem um destes status: **Disponível**, **Emprestada**, **Bloqueada**, **Em
manutenção**, **Avariada**, **Perdida** ou **Baixada** (21.5). Só existe um caminho entre dois status por vez — por
exemplo, uma ferramenta emprestada não pode ser bloqueada diretamente; ela precisa voltar a
disponível primeiro (com a devolução).

### 21.2 O ciclo de empréstimo

Todo empréstimo é feito **com o termo de responsabilidade assinado** (21.2b), com o colaborador presente. **Emprestar** (na linha da
ferramenta) abre a janela *"Emprestar ferramenta"* com:

- **Colaborador** — a lista dos colaboradores **ativos** do cadastro da Fábrica, mostrando *nome (setor)*; **sem** a matrícula, de propósito: é
  ela que o colaborador vai digitar. Não existe empréstimo para nome digitado: quem não está no cadastro precisa ser cadastrado. O nome e o
  setor gravados no empréstimo são os do cadastro naquele momento;
- **Data prevista de devolução** e **Observações** (até 1000 caracteres), opcionais;
- o **texto do termo** vigente, com rolagem, sob o título *"Termo de responsabilidade — versão ⟨n⟩"* (e o selo *"Texto provisório"*, se for o
  caso — 21.2b);
- **Assinatura do colaborador** — ele assina no quadro e toca **Confirmar assinatura** (*"Assinatura confirmada"*; **Refazer assinatura**
  descarta);
- **Matrícula — digitada pelo colaborador** — ele digita a própria matrícula.

Se a ferramenta voltou da manutenção **em uso com restrição**, a janela mostra o aviso da restrição logo abaixo do código e do nome; ele não
impede o empréstimo (21.5).

**Emprestar** muda a ferramenta para **Emprestada** e responde *"Ferramenta emprestada — termo ⟨número⟩ assinado"*. A mudança é **atômica**:
se duas pessoas tentarem emprestar a mesma ferramenta ao mesmo instante, exatamente uma consegue — nunca as duas ficam "donas" da mesma
ferramenta; e o empréstimo, o termo e a assinatura são gravados juntos ou nenhum é.

O sistema confere, e recusa com a mensagem:

| O que confere | Mensagem |
|---|---|
| Colaborador escolhido (a tela) | *"Selecione o colaborador"* |
| Assinatura feita | *"A assinatura do colaborador é obrigatória"* |
| A assinatura é uma imagem PNG de verdade (a tela sempre manda PNG) | *"A assinatura deve ser uma imagem PNG"* |
| Colaborador existente e ativo | *"O colaborador é obrigatório"*, *"Colaborador #⟨id⟩ não encontrado"*, *"Colaborador ⟨nome⟩ não está ativo"* |
| O colaborador tem matrícula no cadastro | *"Colaborador ⟨nome⟩ sem matrícula cadastrada — não é possível confirmar a identidade"* |
| A matrícula foi digitada | *"O colaborador deve digitar a própria matrícula para assinar o termo"* |
| A matrícula digitada é a do cadastro (maiúscula/minúscula e espaços não contam; zero à esquerda conta) | *"A matrícula informada não confere com a do colaborador"* |
| O texto que o colaborador leu ainda é o vigente | *"O texto do termo mudou (versão ⟨n⟩) — releia e assine de novo"* (21.2b) |
| Data prevista válida; observações até 1000 | *"Data prevista de devolução inválida"*, *"Observações deve ter no máximo 1000 caracteres"* |
| Calibração vigente, quando a ferramenta exige (21.3) | *"Ferramenta com calibração vencida ou sem calibração registrada"* |
| A ferramenta está **Disponível** | *"Ferramenta não está disponível (status atual: ⟨status⟩)"* |
| Ninguém a emprestou no mesmo instante | *"A ferramenta não está disponível"* |

Nenhuma recusa grava nada (nem a imagem da assinatura fica no servidor). Se a gravação falhar por um erro do banco, a resposta diz que
*nada foi gravado* e que pode tentar de novo.

**Tocar "Emprestar" de novo não duplica.** Cada tentativa leva uma chave; se a resposta se perder, a tela diz *"Sem resposta do servidor — o
empréstimo pode ter sido registrado. Toque em "Emprestar" de novo: o reenvio não duplica."*, e o novo toque, se o primeiro tinha chegado —
mesmo que ainda estivesse sendo gravado —, responde *"Empréstimo já estava registrado (termo ⟨número⟩) — o envio repetido não duplicou"*.
Mexer em qualquer campo ou refazer a assinatura começa uma tentativa nova.

Devolver fecha o empréstimo (fica registrada a data real de devolução) e a ferramenta volta a
**Disponível**, liberada para um novo empréstimo. Tentar devolver um empréstimo que já foi
fechado (ou que não existe) recusa com:
> `Empréstimo não encontrado`

A tela de Empréstimos destaca os que já passaram da data prevista de devolução — isso é um
**aviso visual**, não um bloqueio: a ferramenta continua emprestada normalmente até alguém
devolvê-la ou registrar uma ocorrência sobre ela. A devolução não pede assinatura.

### 21.2b O termo de responsabilidade

**O texto.** O texto que o colaborador lê e assina é do **Administrador**, na aba **Texto do termo** da tela de Ferramentas (só ele a vê).
A aba mostra *"Versão vigente: ⟨n⟩"*, quando e por quem foi salva, o campo **Texto do termo** (até 20000 caracteres) e o **Histórico** com o
texto de cada versão. **Salvar nova versão** cria a versão seguinte — *"Versão ⟨n⟩ do termo salva — os próximos empréstimos assinam este
texto"* — e nenhuma versão se edita nem se apaga. Recusas: *"O texto do termo é obrigatório"* (vazio ou só espaços), *"O texto do termo deve
ter no máximo 20000 caracteres"*, *"O texto é igual ao da versão vigente"* (espaços nas pontas não contam) e, se outro administrador salvou
uma versão depois que a sua tela abriu, *"Outra versão do termo acabou de ser salva — recarregue"* (a tela recarrega a vigente e o histórico e
mantém o seu texto no campo). O sistema vem com uma versão 1 que começa por *"TEXTO PROVISÓRIO — substituir pelo termo da empresa."*: enquanto
um texto que comece assim for o vigente, a tela mostra o selo **Texto provisório** no empréstimo e nos termos assinados com ele. **Antes de
usar o empréstimo, o administrador salva o texto aprovado pela empresa.**

**O texto que muda no meio.** O colaborador assina o texto que viu. Se uma versão nova for salva entre a abertura da janela de empréstimo e o
**Emprestar**, o empréstimo é recusado (*"O texto do termo mudou (versão ⟨n⟩) — releia e assine de novo"*), a tela avisa *"O texto do termo
mudou — releia e assine de novo"*, mostra o texto novo e descarta a assinatura.

**O que fica guardado.** No ato do empréstimo o sistema grava o **termo** (número *TERMO-…*), que **não se edita nem se apaga** — nem pela tela,
nem direto no banco (o banco recusa): a ferramenta como estava (patrimônio, número de série, nome), o colaborador como estava no cadastro
(nome, matrícula, setor), a versão do texto e a impressão digital desse texto, a data prevista, quem registrou e a hora **do servidor**; e a
**evidência** da assinatura — a imagem, que a identidade foi confirmada pela matrícula, o endereço de rede e o aparelho (navegador) de onde
veio. Por ser uma fotografia, editar a ferramenta depois (outra série, outro nome), devolver ou registrar avaria/perda **não** muda o termo: ele
mostra o que foi assinado.

**Ver o termo.** Na aba **Empréstimos** (só para quem gerencia ferramentas — 21.6), a coluna **Termo** tem o botão **Termo**; os empréstimos
feitos antes da exigência mostram *"Anterior à exigência do termo"* (pela integração: *"Este empréstimo não tem termo assinado (anterior à
exigência)"*). O termo mostra: **Versão do texto**, **Ferramenta**, **Colaborador** (com matrícula e setor), **Matrícula confirmada pelo
colaborador** (*"Sim — digitou ⟨matrícula⟩ (confere com o cadastro)"*; a matrícula digitada não é gravada — só que ela conferiu), **Devolução
prevista**, **Assinado em** (com quem registrou), o **Código de verificação**, o **texto da versão assinada** (não o vigente) e a imagem da
assinatura. **PDF do termo** relê o termo e baixa *termo-⟨número⟩.pdf* com tudo isso; se a imagem da assinatura não carregar, ela sai como
*"(imagem da assinatura indisponível)"* e a tela avisa. No PDF, o texto do termo e as linhas de identificação (ferramenta, colaborador,
devolução prevista, quem registrou, matrícula confirmada, assinatura) **quebram pela largura do papel** — texto longo, em caixa alta ou
nome comprido continua na linha de baixo, sem passar da margem e sem perder letra; os parágrafos e as linhas em branco do texto são
mantidos. Dentro de cada parágrafo, o texto sai **como foi escrito**: o recuo do começo do parágrafo e os espaços repetidos entre as
palavras são impressos como estão. Três ajustes do papel: a **tabulação** sai como **quatro espaços** (a letra do PDF não tem tabulação);
onde uma linha longa continua na de baixo, os espaços daquele ponto ficam na quebra (a linha de baixo começa na palavra); e espaço no fim de
uma linha não aparece. Por isso o papel não é uma cópia caractere a caractere do texto assinado quando o texto tem tabulação ou quebra no
meio de espaços repetidos, e o código *"Texto da versão ⟨n⟩ (SHA-256)"* não se recalcula a partir do papel — quem confere o texto é o
**Verificar integridade**, abaixo.

**Verificar integridade** (no termo) responde *"Íntegro"* ou *"Adulterado: ⟨motivo⟩"* — a mesma régua da entrega de EPI (21-bis.4): a impressão
digital do arquivo, a do registro (com o segredo do servidor, que também tem de estar no backup do servidor) e os elos com o registro anterior
e o seguinte, mais duas conferências próprias: *texto do termo alterado* (o texto guardado daquela versão não é mais o que foi assinado) e
*empréstimo reapontado* (o empréstimo aponta hoje para outra ferramenta ou outro colaborador que não os do termo). Os termos fazem parte da mesma
**cadeia** das entregas de EPI: **Verificar cadeia**, na tela de Entrega de EPI, confere os dois.

### 21.3 Calibração — o que trava o empréstimo

Nem toda ferramenta precisa de calibração (só instrumentos de medição — o cadastro tem o campo
**"Exige calibração"**). Para as que exigem, o sistema guarda um **histórico** de calibrações
(data da calibração, data de validade, certificado anexo opcional, observações) — não existe um
campo único "última calibração" na ferramenta: a validade é sempre lida do **registro mais
recente**.

Uma ferramenta que exige calibração só empresta se a calibração mais recente ainda estiver
**dentro da validade** — até o fim do próprio dia da validade, no horário de Brasília (a mesma régua vale para a medição na inspeção). Sem nenhum registro, ou com a validade já passada, o empréstimo é
recusado:
> `Ferramenta com calibração vencida ou sem calibração registrada`

Registrar uma nova calibração com validade futura destrava o empréstimo imediatamente — não
precisa de nenhuma outra ação. A data de validade tem de ser **posterior** à data da calibração;
se não for, o registro é recusado:
> `Data de validade deve ser posterior à data de calibração`

Ferramenta **baixada** não recebe calibração (21.5).

O **painel de calibrações** (aba Calibrações) lista as ferramentas que exigem calibração,
separadas em **vencidas** e **a vencer** (dentro do prazo configurável, 30 dias por padrão), com os dias que faltam contados a partir de hoje
(a que vence hoje aparece em *a vencer* com 0 dia; a de ontem, em *vencidas* com −1). Uma
ferramenta que nunca foi calibrada aparece na lista de vencidas. Um empréstimo fica **vencido** a partir do dia seguinte ao da devolução
prevista.

### 21.4 Avaria e perda

Registrar uma ocorrência de **Avaria** ou **Perda** muda a ferramenta para o status
correspondente. Se a ferramenta estava **emprestada** no momento, o empréstimo em aberto é
**fechado automaticamente pela própria ocorrência** — não é preciso (nem é possível) devolver
antes: uma ferramenta perdida não tem como ser devolvida fisicamente. Cada ocorrência aceita uma
foto opcional e o nome do responsável.

Um tipo de ocorrência fora de Avaria/Perda é recusado:
> `Tipo de ocorrência inválido`

Registrar ocorrência só é permitido com a ferramenta **Disponível** ou **Emprestada** — sobre uma
ferramenta já Bloqueada ou Em manutenção, a recusa é:
> `Ferramenta não pode registrar ocorrência (status atual: <status>)`

### 21.5 Bloqueio, manutenção e reencontro

**Bloquear** tira a ferramenta de circulação por decisão administrativa (não é defeito — é, por
exemplo, "aguardando inventário" ou "reservada para um evento"). Exige uma justificativa de pelo
menos 5 caracteres; sem isso:
> `Justificativa deve ter pelo menos 5 caracteres`

Só ferramenta **Disponível** bloqueia:
> `Ferramenta não pode ser bloqueada (status atual: <status>)`

**Desbloquear** (também com justificativa) devolve a ferramenta a Disponível; tentar desbloquear
uma que não está bloqueada recusa com a mensagem simétrica
(`Ferramenta não está bloqueada (status atual: <status>)`).

**Manutenção**: iniciar tira a ferramenta de circulação (status **Em manutenção**) — aceita
ferramenta **Disponível** ou **Avariada** (é o caminho de conserto de uma avaria); ferramenta
**emprestada** não entra em manutenção direto — devolva primeiro:
> `Ferramenta não pode entrar em manutenção (status atual: EMPRESTADA)`

**Concluir a manutenção** registra a data de fim e pede duas escolhas:

| Campo | Opções |
|---|---|
| **Condição do item** (obrigatória) | *Em condições de uso*, *Em uso com restrição*, *Inservível* |
| **Destino** | *Volta ao uso* (já marcado) ou *Baixa (descarte)* |

Concluir sem escolher a condição é recusado pela tela: *"Escolha a condição do item"*. As combinações:

- **Volta ao uso** devolve a ferramenta a **Disponível** — "voltar ao responsável" é isso, seguido do **Emprestar** de sempre.
- **Em uso com restrição** exige descrever a restrição no campo, que passa a se chamar **Qual é a restrição**; sem ela:
  > `Descreva a restrição nas observações`
- **Inservível** não volta ao uso — escolher *Inservível* já muda o destino para a baixa; forçar *Volta ao uso*:
  > `Ferramenta inservível não volta ao uso — escolha a baixa`
- **Baixa (descarte)** exige o motivo, no campo **Motivo da baixa**; sem ele:
  > `Informe o motivo da baixa nas observações`

  Com o motivo, aparece *"Manutenção concluída — ferramenta baixada"* e a ferramenta fica **Baixada**.

Pela integração, a condição continua opcional — inclusive na baixa: destino *Baixa* com o motivo e sem a condição é aceito, e a condição
fica em branco.

**A restrição fica à vista.** **Em uso com restrição** com *Volta ao uso* deixa a ferramenta *Disponível* (ela circula normalmente), mas a
lista passa a mostrar, na coluna **Status**, o selo amarelo **Em uso com restrição** e, embaixo, *"Restrição: ⟨o texto escrito⟩"* — para
**todos** os usuários do módulo, inclusive quem não tem a permissão **Ferramentas** (é instrução de uso da peça). O selo aparece em qualquer
status (inclusive *Emprestada* e *Em manutenção*), **menos** na *Baixada*. O **Emprestar** de uma ferramenta com restrição mostra, logo
abaixo do código e do nome:
> *"Esta ferramenta voltou da manutenção em uso com restrição: ⟨texto⟩. Confira antes de emprestar."*

O aviso **não bloqueia**: o empréstimo segue igual ao de qualquer ferramenta disponível. Se o texto já termina em ponto, exclamação ou
interrogação, o aviso não acrescenta outro ponto.

Como o sistema decide se há restrição: vale a **última manutenção concluída em que a condição do item foi informada**. Se ela foi *Em uso
com restrição*, o selo mostra o texto dela; se foi *Em condições de uso* ou *Inservível*, não há selo. Uma manutenção concluída **sem**
condição (só possível pela integração) **não conta** — não apaga uma restrição anterior. Manutenção ainda aberta não conta. Duas concluídas
no mesmo segundo: vale a registrada por último. Na prática: a restrição sai quando a ferramenta passa por outra manutenção concluída *Em
condições de uso*; uma nova *Em uso com restrição* troca o texto. Não existe botão para retirar a restrição à mão.

Qualquer recusa deixa a manutenção aberta e a janela com o que foi escolhido. A condição e o destino ficam gravados na manutenção, e a
**Auditoria** mostra *Fim de manutenção* (com os dois) e, na baixa, *Baixa de ferramenta* (com o motivo). Concluir uma manutenção que já foi
concluída (ou que não existe) recusa com `Manutenção não encontrada`.

**Baixada** é o estado da ferramenta descartada. Ela continua na lista (o filtro de status tem *Baixada*) e com o histórico, mas **não
circula**: não empresta, não entra em manutenção, não registra ocorrência, não bloqueia, **não recebe calibração e não é editada** — a
linha só oferece **Reverter baixa** —, e sai do painel de calibrações, mesmo que a calibração dela ainda esteja válida. Registrar uma
calibração ou salvar uma edição de uma ferramenta baixada (por exemplo, numa janela aberta antes da baixa, ou pela integração) é recusado,
com o nome da ferramenta entre parênteses, e nada é gravado (o certificado anexado é descartado):
> `Ferramenta baixada não pode ser calibrada (<nome>)`
> `Ferramenta baixada não pode ser editada (<nome>)`

A recusa vale para qualquer campo, inclusive um salvar sem mudança, e vem antes das outras (a data de validade inválida, o patrimônio de
outra ferramenta). Vale também quando a baixa acontece no mesmo instante da gravação. Para corrigir um dado de uma baixada, primeiro
**Reverter baixa**. Na lista, a coluna **Calibração** da baixada mostra
*"—"* (não *Vigente* nem *Vencida*). Um instrumento baixado — como o perdido, o avariado, o em manutenção e o bloqueado — **não mede na inspeção** (ver 15.2.1). Pela integração, emprestar uma baixada responde
`Ferramenta não está disponível (status atual: BAIXADA)`. A baixa só acontece ao concluir uma manutenção: uma ferramenta *Avariada* vai
para a baixa passando por **Iniciar manutenção**.

**Reverter baixa** desfaz uma baixa feita por engano: pede justificativa de pelo menos 5 caracteres, devolve a ferramenta a **Disponível**
(*"Baixa revertida — a ferramenta voltou a ficar disponível"*) e fica na Auditoria como *Reversão de baixa*. Numa ferramenta que não está
baixada:
> `Ferramenta não está baixada (status atual: <status>)`

A ferramenta revertida volta **sem** o selo de restrição quando a baixa veio de *Inservível*. Se a baixa foi feita com *Em uso com
restrição* + *Baixa (descarte)* (ou pela integração, sem condição, depois de uma restrição), ela volta **com** o selo — e, no primeiro caso,
o texto do selo é o **motivo da baixa**, porque a manutenção guarda um texto só (o da restrição e o do motivo são o mesmo campo).

**Reencontrar** só vale para ferramenta **Perdida** — devolve a Disponível, com justificativa
obrigatória. Tentar reencontrar uma ferramenta que não está perdida:
> `Ferramenta não está perdida (status atual: <status>)`

### 21.6 Cadastro e perfis

Cadastrar uma ferramenta (**Nova ferramenta**) exige código de patrimônio e nome; os demais campos (tipo, setor
responsável, material de referência, número de série, localização, se exige calibração,
observações) são opcionais. O código de patrimônio é único — cadastrar um repetido recusa:
> `Código de patrimônio já cadastrado`

**Editar** (botão em toda linha da lista, em qualquer status **menos** *Baixada* — ver 21.5) abre **"Editar ferramenta"** com os mesmos
campos já preenchidos. **Salvar** grava todos de uma vez: o campo opcional deixado em branco **apaga** o
valor que estava gravado. Sucesso: *"Ferramenta atualizada"*, e a lista e o painel de calibrações se
atualizam. Código ou nome em branco são recusados na própria tela (*"Informe o código de patrimônio"*,
*"Informe o nome da ferramenta"*), e trocar o código para o de **outra** ferramenta é recusado com a mesma
frase do cadastro, *"Código de patrimônio já cadastrado"* — nesses casos a janela continua aberta com o
que foi digitado. O **status** não se edita: ele muda só pelas ações da linha (emprestar, devolver,
bloquear, manutenção, ocorrência, reencontrar), e editar uma ferramenta emprestada não a tira de quem
está com ela. Um material de referência ou uma localização gravados que não aparecem na lista da tela
aparecem como *"Material #⟨número⟩"* / *"Localização #⟨número⟩"* e
continuam gravados ao salvar, a não ser que se escolha outro (ou *—*, que apaga).

Marcar **"Exige calibração"** numa ferramenta sem calibração vigente faz o **próximo** empréstimo ser
recusado (21.3); desmarcar libera. Se duas pessoas editarem a mesma ferramenta ao mesmo tempo, vale o
que foi salvo por último.

**Toda ação de escrita** (cadastrar, editar, emprestar, devolver, bloquear, desbloquear, manutenção,
baixa, reverter baixa, ocorrência, calibração, reencontrar) exige a permissão **Ferramentas** —
Administrador ou Almoxarife (ver 5.5). Essa permissão é **independente** da permissão de
movimentar estoque: é possível autorizar alguém a mexer em ferramentas sem autorizar a mexer no
estoque de materiais, e vice-versa. Ler a lista de ferramentas, o histórico e o painel de calibrações é livre para
qualquer usuário do módulo — mas, na lista, **com quem** a ferramenta emprestada está só aparece (*"com ⟨nome⟩"*, embaixo do nome) para quem
tem a permissão **Ferramentas**; os outros veem o status **Emprestada**, sem o nome. **A aba Empréstimos, o termo e a verificação do termo**
também são só dessa permissão: mostram quem está com cada ferramenta, a matrícula e a assinatura — para os outros perfis a aba nem aparece. O
relatório **Ferramentas emprestadas** (21d) segue a mesma regra. **Editar o texto do termo** (21.2b) é uma permissão separada,
só do **Administrador**: quem colhe a assinatura não redige o compromisso.

Toda ação de escrita fica registrada na auditoria do módulo, com o usuário responsável.

---

## 21-bis. Entrega de EPI

A tela é **Almoxarifado → Entrega de EPI**, com três abas: **Nova entrega**, **Entregas** e **Ficha por colaborador**. Ela registra a entrega
de equipamento de proteção individual ao colaborador, com a **assinatura feita na tela** (tablet ou celular) e a **matrícula digitada pelo
próprio colaborador**, e guarda isso de um jeito que permite provar depois **quem recebeu, o quê, quando, e que o registro não foi
alterado** (NR-6).

### 21-bis.1 Quem pode

Só quem tem a permissão **Entregar EPI** — **Administrador** e **Almoxarife** (5.5). Ela vale para **tudo** nesta tela: registrar a entrega,
ver a lista, verificar, abrir a ficha e a lista de colaboradores — e para o relatório **EPI por colaborador** (21d). Fora dela, o histórico de
movimentações não mostra a quem um EPI foi entregue: a justificativa de uma saída de entrega de EPI que traga o nome do colaborador
(*"Entrega de EPI a ⟨nome⟩ (⟨matrícula⟩)"*) aparece, para quem não tem a permissão, como *"Entrega de EPI (dados do colaborador restritos)"* —
no relatório **Histórico de movimentações** e na planilha dele, na tela **Movimentações** e no **Extrato** do material. Os outros perfis veem o item no menu e, ao abrir, só:
*"Seu perfil não acessa a entrega de EPI — só o almoxarife e o administrador do módulo registram entregas e consultam fichas."*

### 21-bis.2 O que precisa estar cadastrado

- **O EPI.** Um material é tratado como EPI quando o **tipo de material** cadastrado é de EPI, ou o tipo é *epi*, ou a **categoria** é
  *EPIs*. Só esses aparecem na lista de EPIs da tela. No cadastro do material (2.4), **Nº do CA** e **Validade do CA**.
- **O colaborador**, na tela de colaboradores da Fábrica, **ativo** e com **matrícula**.

### 21-bis.3 Registrar a entrega

Na **Nova entrega**: **Colaborador** (a lista dos ativos, mostrando nome e setor — **sem** a matrícula, de propósito: é ela que o colaborador
vai digitar), **EPI** (com a busca por código, nome ou CA; ao escolher, a tela mostra *"CA: ⟨número⟩ · validade: ⟨data⟩"*), **Quantidade**
(inteira), e os opcionais **Tamanho** (até 20 caracteres), **Motivo** (*Primeira entrega*, *Troca*, *Perda*, *Dano*) e **Observação** (até 500).
O colaborador assina no quadro e toca **Confirmar assinatura**, e digita a **própria matrícula** no campo **Matrícula — digitada pelo
colaborador**. **Registrar entrega**.

O sistema confere, e recusa com a mensagem:

| O que confere | Mensagem |
|---|---|
| Assinatura enviada | *"A assinatura do colaborador é obrigatória"* |
| A assinatura é uma imagem PNG de verdade (a tela sempre manda PNG) | *"A assinatura deve ser uma imagem PNG"* |
| Imagem até 2 MB | *"Arquivo grande demais (máximo 2 MB)"* |
| Quantidade inteira e maior que zero | *"Quantidade de EPI deve ser inteira"* |
| Tamanho, motivo, observação | *"Tamanho deve ter no máximo 20 caracteres"*, *"Motivo inválido"*, *"Observação deve ter no máximo 500 caracteres"* |
| Colaborador escolhido, existente e ativo | *"O colaborador é obrigatório"*, *"Colaborador #⟨id⟩ não encontrado"*, *"Colaborador ⟨nome⟩ não está ativo"* |
| O colaborador tem matrícula no cadastro | *"Colaborador ⟨nome⟩ sem matrícula cadastrada — não é possível confirmar a identidade"* |
| A matrícula foi digitada | *"O colaborador deve digitar a própria matrícula para confirmar o recebimento"* |
| A matrícula digitada é a do cadastro (maiúscula/minúscula e espaços não contam; zero à esquerda conta) | *"A matrícula informada não confere com a do colaborador"* |
| EPI escolhido e existente | *"O EPI é obrigatório"*, *"Material #⟨id⟩ não encontrado"* |
| O material é EPI | *"Material ⟨código⟩ não é EPI"* |
| EPI sem controle de série nem de lote | *"EPI ⟨código⟩ com controle de série/lote não é suportado nesta etapa"* |
| CA cadastrado | *"EPI ⟨código⟩ sem número de CA cadastrado"* |
| CA vigente: vencido é a validade **anterior** ao dia de hoje (Brasília); no próprio dia ainda vale; sem validade cadastrada, passa | *"O CA ⟨número⟩ do EPI ⟨código⟩ venceu em ⟨dd/mm/aaaa⟩"* |
| Saldo | a recusa de sempre da saída (6.7), ex.: *"Saldo insuficiente. Disponível: ⟨n⟩ ⟨unidade⟩"* |

A tela antecipa as recusas do CA (o aviso vermelho aparece ao escolher o EPI, e o envio não sai), a da quantidade, a da assinatura e a da
matrícula vazia, com as mesmas frases.

Aceita, a entrega: (1) **baixa o estoque** — uma **saída** com o número da entrega (*EPI-…*) no documento e a justificativa *"Entrega de EPI
⟨número⟩"* — só o número: o histórico de movimentações é de todos os perfis, e quem recebeu fica na entrega, que é restrita (21-bis.1); (2) grava a **entrega** e a **evidência** — a imagem, a hora **do servidor**, quem entregou, uma cópia do nome,
matrícula, setor e CPF do colaborador naquele momento, o CA e a validade do CA naquele momento, que a identidade foi **confirmada pela
matrícula**, o endereço de rede e o aparelho (navegador) de onde veio; (3) responde *"Entrega ⟨número⟩ registrada para ⟨nome⟩ — ⟨matrícula⟩.
Código de verificação: XXXX-XXXX-XXXX"*.

**O registro não se edita nem se apaga** — nem pela tela, nem direto no banco (o banco recusa). A **saída** da entrega também não se desfaz
pelas telas de sempre: o estorno (6.10) responde *"Saída de entrega de EPI não pode ser estornada pelo livro — a ficha do colaborador
continuaria dizendo que recebeu"*, e a devolução (12) *"Saída de entrega de EPI não pode ser devolvida — a ficha do colaborador continuaria
dizendo que recebeu"* (ela nem aparece entre as saídas que se podem devolver). Não existe devolução de EPI.

**Tocar "Registrar entrega" de novo não duplica.** Cada tentativa de envio leva uma chave; se a resposta se perder (rede do galpão), a tela diz
*"Sem resposta do servidor — a entrega pode ter sido registrada. Toque em "Registrar entrega" de novo: o reenvio não duplica."*, e o novo
toque, se a primeira tinha chegado, responde *"Entrega ⟨número⟩ já estava registrada — o envio repetido não duplicou"* — sem uma segunda saída
do estoque. Mexer em qualquer campo ou refazer a assinatura começa uma tentativa nova.

**Quando a gravação falha no meio.** A baixa do estoque acontece antes da gravação da entrega; se a gravação falhar, o sistema desfaz a baixa
e responde *"Não foi possível gravar a entrega de EPI — nada foi gravado: a saída do estoque foi desfeita. Pode tentar de novo. (…)"*. Se nem a
baixa puder ser desfeita (falha do banco, ou uma devolução registrada pela integração citando aquela saída no mesmo instante — desfazer a
saída por cima da devolução contaria o material duas vezes), a resposta é *"Não foi possível gravar a entrega de EPI e a saída do estoque NÃO
pôde ser desfeita: a movimentação #⟨id⟩ (⟨número⟩) ficou registrada sem evidência de entrega. A assinatura foi preservada no servidor. Avise o
administrador antes de entregar de novo. (…)"* — a saída fica no livro, sem entrega na ficha, e cabe ao administrador decidir (estornar a
saída em Movimentações e, se o colaborador levou o EPI, registrar a entrega de novo). Se a saída for estornada por alguém no mesmo instante:
*"A saída da entrega ⟨número⟩ foi estornada enquanto a entrega era gravada — nada foi gravado. Faça a entrega de novo."*

### 21-bis.4 Como o sistema garante que o registro não foi alterado

Cada entrega tem duas impressões digitais:

- a **do arquivo** — calculada sobre a imagem da assinatura como foi gravada; trocar um único ponto da imagem muda essa impressão;
- a **do registro** (o *código de verificação*; a tela mostra os 12 primeiros caracteres em grupos de 4) — calculada sobre todos os campos da
  entrega e da evidência (quem, o quê, quanto, CA, quando, quem entregou, a confirmação pela matrícula, o endereço e o aparelho, a impressão
  do arquivo) **com um segredo do servidor que não fica no banco de dados**. Quem tiver acesso só ao banco e aos arquivos não consegue
  recalcular a impressão de um registro alterado.

E as entregas formam uma **cadeia**: cada evidência guarda um **número de ordem** (1, 2, 3…, sem repetir) e a impressão do registro **anterior**,
dentro da sua própria impressão. Apagar uma entrega deixa um buraco na numeração; alterar uma, mesmo com o segredo, quebra o elo da seguinte.

**Verificar integridade** (aba **Entregas**, por linha) relê o arquivo e o registro e responde *"Íntegro"* ou *"Adulterado: ⟨motivo⟩"*, onde o
motivo é *arquivo ausente*, *arquivo alterado*, *registro alterado*, *registro anterior apagado*, *elo com o anterior quebrado*, *registro
posterior apagado* ou *elo com o posterior quebrado*.

**Verificar cadeia** (aba **Entregas**, no topo) percorre todas as evidências — as das entregas de EPI **e** as dos termos de responsabilidade
de ferramenta (21.2b), que dividem a mesma numeração — e responde *"Cadeia íntegra — ⟨n⟩ registros"* ou *"Cadeia com problema — ⟨n⟩
ocorrências"*, com uma linha por problema: *"#⟨número de ordem⟩ ⟨número da entrega ou do termo⟩: ⟨motivo⟩"*, onde o motivo é *registro apagado*
(o número de ordem que falta), *elo quebrado*, *arquivo ausente*, *arquivo alterado*, *registro alterado*, *entrega sem evidência*, *fora da
cadeia*, *registro apagado no fim da cadeia* (a última evidência sumiu), e, dos termos, *termo sem evidência*, *texto do termo alterado*,
*termo apagado no fim da tabela* e *empréstimo reapontado*; *contexto desconhecido* aparece só se houver uma evidência de um tipo que o servidor
não sabe conferir (não é prova de adulteração). O botão fica nesta tela (que é de quem entrega EPI); pela integração, a verificação da cadeia aceita também quem gerencia ferramentas.

**O segredo do servidor precisa estar no backup do servidor.** Ele fica numa variável de ambiente do servidor ou num arquivo de segredos do
diretório de dados, e o backup do sistema (Configurações → Backup) **não** o leva — de propósito, porque o mesmo arquivo guarda a chave dos
logins. Um servidor restaurado sem o segredo certo acusa *registro alterado* em **todas** as entregas: o registro continua lá, mas a
verificação só volta a dizer *"Íntegro"* com o segredo de volta. Depois de toda restauração, **Verificar cadeia** tem de dizer *"Cadeia
íntegra"*.

O que a verificação **não** pega: quem tiver o banco, os arquivos **e** o segredo pode reescrever uma entrega e todas as seguintes. A matrícula
é **confirmação** de identidade, não senha.

### 21-bis.5 A lista e a ficha

**Entregas** lista as entregas, das mais recentes para as mais antigas, com número, data (dia de Brasília), colaborador, EPI, CA, quantidade,
tamanho, motivo, quem entregou e a verificação; filtra por colaborador, EPI e período (**De**/**Até**, dias de Brasília).

**Ficha por colaborador** (a aba, ou **Ficha** na linha da lista): nome, matrícula, setor e CPF **mascarado** (*\*\*\*.\*\*\*.\*\*\*-NN*, só os
dois últimos dígitos; sem CPF ou com menos de dois dígitos, *—*) e as entregas com data, EPI, CA, validade do CA, quantidade, tamanho, motivo,
quem entregou, **matrícula confirmada**, **aparelho**, a **imagem da assinatura** e o código. Colaborador **excluído** do cadastro continua com
ficha, pelos dados guardados na entrega mais recente, com o selo *"Excluído do cadastro"*. **Gerar PDF** relê a ficha (a imagem de cada
assinatura abre por um link que vale cerca de 15 minutos) e baixa *ficha-epi-⟨nome⟩.pdf*, com a imagem e a impressão completa do registro de
cada entrega; assinatura que não carrega sai como *"(imagem da assinatura indisponível)"* e a tela avisa quantas.

**Textos longos no PDF da ficha.** A tabela de entregas do PDF tem as colunas *Data*, *EPI* (código — nome), *CA*, *Validade CA*, *Qtd*,
*Tam.*, *Motivo* e *Entregue por*. Nenhum texto é cortado: o que não cabe na largura da coluna **continua na linha de baixo, dentro da
mesma coluna**, quebrando entre palavras (uma palavra maior que a coluna inteira é partida entre letras). Nenhuma letra é perdida e nada
passa por cima da coluna vizinha nem da margem da folha. A linha da entrega fica tão alta quanto a célula com mais linhas — o código do
registro, a matrícula confirmada, o aparelho e a imagem da assinatura vêm abaixo dela. Os textos comuns cabem numa linha só: datas,
CA como *45.678/2024*, quantidade de até 5 dígitos, *Primeira entrega* e um nome de quem entregou do tamanho de *Joao Almoxarife*; um nome
como *Maria Aparecida dos Santos Oliveira* ocupa duas linhas. O título e as linhas do topo da ficha (nome, matrícula, setor, CPF) também
quebram quando não cabem. Na quebra entre palavras some o espaço entre elas — o papel mostra o texto, não uma cópia caractere a caractere
do que foi gravado; quem confere se o registro é o original é o **Verificar** da entrega (21-bis.4).

**As duas provas do ato, na ficha.** Cada entrega da ficha — na tela e no PDF — diz o que a evidência guardou no momento da entrega:

- **Matrícula confirmada** (no PDF, *"Matrícula confirmada pelo colaborador: …"*): *"Sim — digitou ⟨matrícula⟩ (confere com o cadastro)"*
  quando o colaborador digitou a matrícula e ela conferiu. A matrícula mostrada é a **do cadastro no dia da entrega** (a cópia guardada na
  entrega), não a de hoje: se o cadastro mudar de *M-100* para *M-200*, o topo da ficha passa a dizer *M-200* e a entrega continua *"Sim —
  digitou M-100 (confere com o cadastro)"*. Como a conferência ignora maiúsculas e espaços, quem digitou *m 100* aparece como *"digitou
  M-100"* — o texto diz qual matrícula conferiu, não o que foi teclado letra a letra (o sistema não guarda o que foi digitado). Entrega sem
  essa prova: *"Não registrada"*.
- **Aparelho** (no PDF, *"Aparelho: …"*): o texto de identificação do navegador de onde veio a assinatura, **exatamente como foi gravado**,
  sem tradução; sem a prova, *"Não registrado"*. Na tela, a coluna mostra os 40 primeiros caracteres seguidos de *…*, e o texto inteiro ao
  parar o mouse em cima. No PDF, o texto sai inteiro: quando não cabe numa linha, continua nas de baixo, recuadas, sem passar da margem.

As duas linhas aparecem em todas as entregas, inclusive nas que não têm a prova (com *"Não registrada"* / *"Não registrado"*): a falta da prova
também é informação para quem audita. O **endereço de rede** de onde veio a entrega fica guardado e dentro da impressão do registro (21-bis.4),
mas não sai na ficha. Uma entrega do PDF não é dividida entre duas páginas: se ela não cabe inteira no fim da página, começa na seguinte
(a exceção seria uma entrega mais alta que uma página inteira, o que só uma matrícula ou um nome de centenas de caracteres produziria; e um
nome de colaborador de milhares de caracteres faria o topo da ficha passar da folha).

---

## 21b. Reposição e compras

A tela é **Almoxarifado → Reposição e Compras**, com três abas: **Sugestões de Compra**,
**Estoque Parado** e **Solicitações**. Toda a tela exige a permissão de **gerenciar reposição**
(Administrador, Gestor e Compras — o Almoxarife **não** tem, de propósito: ele conta e
movimenta, mas decidir compra é gestão). Quem não tem a permissão vê um painel de "sem
permissão" com o motivo — nunca uma lista vazia. Material de cliente não entra em nenhuma
conta desta tela.

### 21b.1 Quando um material é sugerido — as três réguas e o chão

O sistema calcula, por material, um **ponto de reposição efetivo** (a coluna "Ponto (origem)"
diz qual régua valeu):

| Régua | Quando vale | `origem` |
|---|---|---|
| **Ponto de Reposição** da ficha, quando > 0 | vence as outras | Cadastrado |
| senão, **consumo médio diário × Prazo de Reposição (dias)** — quando há consumo na janela e prazo preenchido | "pedir quando o estoque só cobre o tempo de entrega"; a célula mostra a conta (`x/dia × Nd`) | Calculado |
| **Estoque Mínimo é o CHÃO de qualquer régua** | se a régua vencedora der menos que o mínimo, vale o mínimo | Mínimo |

Material sem nenhuma régua (tudo zerado) nunca é sugerido. O **consumo médio diário** é a soma
de todas as saídas do livro (qualquer tipo que baixa patrimônio, inclusive sucata e perda —
devolução **não** é descontada) nos últimos N dias, dividida por N — N é a configuração
**Janela do Consumo Médio (dias)**, padrão 90, e a legenda da aba mostra o valor em uso.

A **posição** do material é `disponível + a caminho`, onde "a caminho" soma as solicitações de
compra abertas criadas nos últimos **Horizonte da Solicitação (dias)** — padrão 60:

- a solicitação **Pendente** conta a quantidade inteira;
- a solicitação **Vinculada** a um pedido conta **só o que ainda falta chegar para ela** — o que ela pediu menos o que
  as notas do pedido já entregaram para ela (seção 21b.3b). Uma solicitação de 10 com 4 já recebidos conta 6: os 4
  já estão no disponível e não contam duas vezes;
- a solicitação vinculada a um pedido **encerrado** (*Recebido* à mão, *Cancelado* ou *Rejeitado*) conta **zero** — o
  pedido não vai trazer mais nada;
- a solicitação vinculada a um pedido que **já entregou todo** o material dela conta **zero**.

O "a caminho" de uma solicitação vinculada não é limitado pelo que o pedido comprou: uma solicitação de 100 ligada a um
pedido de 5 conta 100 enquanto o pedido estiver em andamento — a decisão de comprar menos é do comprador, que cancela a
solicitação ou gera outro pedido. O material é sugerido quando `posição < ponto efetivo`.
Consequências práticas:

- **O que já foi pedido não é pedido de novo** — gerar a solicitação tira o material da lista.
- **Pendência insuficiente sugere só o complemento** — se falta 100 e há 10 pedidos, a
  sugestão é 90.
- **Solicitação velha (além do horizonte) deixa de contar** — o material volta à lista, e a
  linha mostra o aviso de que **há solicitação antiga aberta** (título do ícone na coluna
  "A caminho").

### 21b.2 Quanto o sistema sugere

> **alvo = o maior entre Estoque Máximo e o ponto efetivo** · **sugerida = alvo − posição**,
> nunca menor que o **Lote Econômico** (quando preenchido)

O valor estimado é `sugerida × custo unitário` (mesma fonte de custo do resto do sistema:
custo médio, ou o do cadastro quando não há médio). As sugestões saem **agrupadas por
fornecedor** (o do cadastro do material), em ordem alfabética, com total de itens e valor por
grupo; materiais sem fornecedor ficam no grupo **"Sem fornecedor definido"**, sempre por
último. Um detalhe honesto: comprar o **lote econômico** pode levar o saldo acima da máxima —
e aí o material aparecerá como Excesso no Estoque Parado; não é erro, é o lote mínimo do
fornecedor.

**Risco de parada:** material **crítico** com disponível **zero** ganha o badge vermelho, e o
contador do resumo conta **todos** os críticos zerados — inclusive os que já têm solicitação a
caminho, porque papel não segura produção; o risco só sai quando material chega.

### 21b.3 Gerar solicitações

Cada linha tem um checkbox (todos marcados ao abrir; há o "selecionar todos" por grupo). O
botão **Gerar solicitações** pergunta antes:

> `Gerar <N> solicitação(ões) de compra no valor estimado de <R$ X>?`

As **quantidades são sempre as calculadas pelo servidor no momento do clique** — a tela
escolhe *quais* materiais, nunca *quanto* — e o painel de resultado lista cada solicitação
criada com a quantidade real gravada. Cada criação fica registrada na auditoria. As
solicitações aparecem na aba **Solicitações** (pendentes e vinculadas a pedido, com o motivo).

Também existe a varredura **verificar mínimos** (pela API), que percorre os materiais próprios
abaixo do mínimo e cria as solicitações que faltam — cada solicitação criada por ela registra na
auditoria **quem disparou a varredura**. Ela **não** cria solicitação para o material que já
tem uma solicitação **Pendente**, nem para o que tem uma **Vinculada** a pedido em andamento
(não encerrado) criada dentro do horizonte. Fora do horizonte, a vinculada antiga deixa de
segurar — um pedido esperado há mais de 60 dias pode ganhar uma segunda solicitação, que o
comprador cancela se o pedido ainda vier.

### 21b.3b O ciclo da solicitação — vincular, receber, cancelar

Uma solicitação de compra passa por, no máximo, três estados:

- **Pendente** — recém-criada. Enquanto pendente (ou vinculada), ela conta como "a caminho" na
  matemática da sugestão, dentro do horizonte configurado.
- **Vinculada** — alguém a amarrou a um **pedido de compra** do módulo Compras, normalmente pelo
  botão **Gerar pedido** desta mesma aba (seção 21b.3d). O vínculo é
  validado nas duas pontas: pedido inexistente é recusado com "Pedido de compra não
  encontrado", e solicitação já finalizada, com "Solicitação já finalizada (RECEBIDA ou
  CANCELADA) — não pode ser vinculada a um pedido". Vincular a um pedido que **já recebeu todo**
  o material da solicitação também é recusado: "O pedido ⟨número⟩ já recebeu todo o ⟨nome do
  material⟩: vincule a solicitação a outro pedido" (o pedido sem número aparece como #⟨id⟩).
  Vincular de novo a **outro** pedido substitui o vínculo anterior — e a chegada do pedido
  antigo deixa de fechar esta solicitação (só o vínculo atual fecha); o que já tinha chegado
  para ela pelo primeiro pedido continua dela.
- **Recebida** ou **Cancelada** — os dois estados finais. Uma solicitação finalizada não pode
  ser cancelada de novo nem re-vinculada. A **Recebida** só volta a **Vinculada** por um
  caminho: o estorno da entrada que a tinha atendido (seção 6.10). A **Cancelada** nunca volta.

**O que chegou para cada solicitação.** Cada vez que uma nota de um pedido é processada (pelo
processamento da nota ou pela aprovação direta do recebimento), o que entrou de cada material é
**atribuído** às solicitações vinculadas àquele pedido e material, por ordem de criação — cada
uma recebe até o que falta para ela, e o que sobrar não é de nenhuma. Esse registro é gravado
uma vez, na entrada, e não é recalculado depois: cancelar uma solicitação não passa o que ela
recebeu para outra, e uma nota que entrou **antes** de a solicitação ser ligada ao pedido não
conta para ela. Na aba **Solicitações**, a solicitação vinculada mostra ao lado do status
**"chegou ⟨X⟩ de ⟨Y⟩"** (X é o que chegou para ela; Y, o que ela pediu) quando alguma coisa já
chegou, e **"pedido encerrado — nada a caminho"** quando o pedido dela foi encerrado
(*Recebido* à mão, *Cancelado* ou *Rejeitado*). A solicitação Pendente não mostra nenhum dos
dois.

**Recebida (automático).** Ao processar uma nota do pedido vinculado, a solicitação vira
**Recebida**, com registro na auditoria que diz a regra que a fechou, quando:

| Regra (na auditoria) | Quando |
|---|---|
| `MATERIAL_COMPLETO` | o pedido completou o material dela — tudo o que foi pedido daquele material no pedido chegou. Fecha todas as solicitações daquele material no pedido |
| `SOLICITADO_RECEBIDO` | o que chegou **para ela** já cobre o que ela pediu, mesmo com o pedido ainda trazendo mais. Vale por solicitação: num pedido de 10 com duas solicitações (6 e 4), a nota de 6 fecha a de 6 e deixa a de 4 vinculada |
| `SEM_LINHA_NO_PEDIDO` | o pedido não tem linha do material dela (vínculo feito pela API a um pedido de outro material) — fecha na primeira nota processada do pedido |

A nota **parcial** não fecha: a solicitação continua vinculada, mostrando quanto chegou, e
conta só o que falta como "a caminho" (seção 21b.1). A nota de **outro** material do mesmo
pedido também não fecha. Pedido encerrado não fecha a solicitação: ela continua vinculada,
com o aviso de pedido encerrado, até o comprador cancelá-la ou re-vinculá-la — e enquanto
isso não conta nada como "a caminho", então o material volta à sugestão.

**Volta a Pendente (automático).** Se o **pedido de compra** ao qual ela estava vinculada for
**excluído** no módulo Compras, a solicitação volta a **Pendente** e solta o vínculo — o material
voltará a ser sugerido pela régua normal, e a linha volta a oferecer **Gerar pedido**. Solicitação
já **Recebida** ou **Cancelada** não é afetada: são estados finais.

**Cancelada (manual).** Na aba **Solicitações**, o botão **Cancelar** pede confirmação —
"Cancelar esta solicitação de compra? A justificativa ficará registrada." — e em seguida a
**justificativa**, que é obrigatória: vazia, a tela nem chama o servidor; pela API, a recusa é
"Justificativa obrigatória para cancelar a solicitação". A justificativa fica gravada na
auditoria. Cancelar uma solicitação **vinculada** é permitido e **não altera o pedido de
compra** — o pedido é documento do módulo Compras e continua o fluxo dele normalmente.

### 21b.3c O contexto do material — decidir a compra sem sair da tela

Na aba de sugestões, o botão **Ver contexto** expande, dentro da própria linha, um painel com
o retrato do material:

- **Disponível, Reservado e Em terceiros** — os mesmos números do motor de estoque;
- **Consumo médio diário**, com a janela em dias usada no cálculo;
- **Último custo de entrada** — o valor unitário da última linha de nota fiscal recebida com
  valor para aquele material, com a data. Entradas lançadas por outros caminhos (ajuste,
  devolução, entrada manual sem nota) **não** entram nessa régua — se o material nunca
  recebeu nota com valor, o campo fica vazio;
- **as solicitações de compra abertas** do material (pendentes e vinculadas), com quantidade
  e data.

O painel guarda o resultado em memória para não reconsultar a cada clique — mas **Gerar
solicitações** e **Atualizar** descartam essa memória na hora: um painel aberto reconsulta
sozinho e mostra os números novos. O botão vira **Ocultar contexto** enquanto o painel está
aberto.

### 21b.3d Gerar o pedido de compra a partir da solicitação

Na aba **Solicitações**, cada solicitação **Pendente** tem o botão **Gerar pedido** (a dica do botão
é *"Abre o pedido de compra já preenchido com este material"*). É o caminho que transforma a
necessidade calculada aqui em documento de compra.

**O botão não cria o pedido nesta tela — ele leva você ao formulário do comprador.** O pedido abre
em **"Novo pedido de compra"** (seção 14b.2) com **o material, o código e a quantidade da
solicitação já preenchidos** na tabela de itens. O que falta é o que só o comprador decide:
**fornecedor** e **valor unitário**. Salvo o pedido, a solicitação passa a **Vinculada**.

**A linha da Reposição só muda quando você volta.** A tela de Reposição não se atualiza enquanto
você está no módulo Compras: reabra a aba **Solicitações** para ver o status novo. Se o vínculo não
puder ser feito, o formulário avisa que **o pedido foi criado mas a solicitação não pôde ser
vinculada** — o pedido existe, e a solicitação continua Pendente.

**Quando o botão não aparece**, e cada caso é deliberado:

| Situação | Por quê |
|---|---|
| Solicitação **Vinculada** | Ela já tem pedido; um segundo pedido sobrescreveria o vínculo do primeiro, e a chegada do pedido antigo deixaria de fechá-la |
| Solicitação **Recebida** ou **Cancelada** | São estados finais, e nem aparecem nesta aba |
| Você **não tem** a permissão de gerenciar reposição | É a mesma permissão de toda esta tela |
| Você **não tem acesso ao módulo Compras** | O destino do botão está atrás desse acesso: clicar terminaria numa tela de acesso negado |

A verificação do módulo Compras usa a mesma informação de permissões que monta o menu, que é
guardada por alguns minutos — uma permissão **recém-concedida** pode levar até **cinco minutos**
para o botão aparecer. E quando essa informação ainda não está carregada, o botão **aparece**: é
melhor deixar clicar e receber a recusa do servidor do que esconder a ação de quem pode.

**Vincular é ato de quem tem a permissão desta tela, não só do módulo Compras.** Mesmo salvando o
pedido pelo formulário do comprador, é a permissão de **gerenciar reposição e compras** que autoriza
mexer na solicitação — sem ela a recusa é *"Sem permissão para gerenciar reposição e compras — seu
perfil é ⟨seu perfil⟩. Solicite acesso a um administrador."*, e **nada** é gravado: nem o pedido, nem
o vínculo.

### 21b.4 Estoque Parado

Três selos **independentes** (um material pode carregar mais de um):

| Selo | Regra |
|---|---|
| **Excesso** | saldo atual acima do Estoque Máximo (quando máximo > 0) |
| **Sem consumo** | nenhuma saída no livro nos últimos N dias (ou nunca) — N é **Dias Sem Consumo**, padrão 180 |
| **Obsoleto** | sem consumo **e** sem nenhuma entrada no mesmo período — não entra, não sai, só ocupa |

Cada linha mostra o **valor parado** (`saldo × custo unitário`) e as datas da última entrada e
saída (`—` quando nunca houve). Os **cartões do topo são o retrato do estoque parado
inteiro** — o filtro por tipo muda a lista, não os cartões (a legenda da aba diz isso). A
lista mostra os 500 itens de maior valor parado. Só entram materiais ativos, próprios e com
saldo.

### 21b.5 As três configurações — e a validação

Em **Configurações → Configurações Gerais**: **Janela do Consumo Médio (dias)**, **Dias Sem
Consumo (estoque parado)** e **Horizonte da Solicitação (dias)**. As três exigem **número
inteiro maior que zero** — valor inválido é recusado na tela antes de salvar e também pela
API:

> `Configuração "<chave>" deve ser um número de dias maior que zero`

## 21c. Notificações por e-mail

O sistema tem uma central de avisos por e-mail. Nenhum aviso é enviado na hora da operação:
tudo entra numa **fila**, e um processo automático tenta enviar em segundo plano — assim, uma
falha do servidor de e-mail nunca trava uma movimentação, uma devolução ou uma remessa.

### 21c.1 O que gera aviso

- **Movimentações de estoque** (entrada, saída, ajuste manual, movimentos de terceiros que
  baixam saldo e a devolução ao fornecedor) — **somente se a chave "Notificar movimentações por e-mail" estiver ligada**
  em Configurações; ela vem desligada de fábrica. O e-mail traz tipo, número, data/hora,
  usuário, material, quantidade, **saldo anterior e posterior**, lote e séries quando houver,
  projeto/OS/cliente, motivo, justificativa e um link direto para o livro de movimentações.
- **Ferramenta com devolução vencida** — um lembrete por dia (o dia do horário de Brasília), por empréstimo vencido.
- **Solicitações de compra geradas** pela tela de Reposição — um único e-mail-resumo por
  geração, listando materiais e quantidades.
- **Devolução que ficou parcial** — quando parte de uma devolução grava e o restante é
  recusado pelo motor, o aviso sai com o motivo, sem substituir o erro que o operador vê.
- **Estoque zerado** — apenas para material **sem estoque mínimo cadastrado** (quem tem mínimo
  já é coberto pelo alerta de mínimo). Dispara quando uma movimentação zera o saldo físico;
  enquanto continuar zerado, não repete; repor e zerar de novo gera novo aviso. Material
  inativo e material de cliente não geram esse aviso. A régua é o **saldo físico**: material
  totalmente reservado ainda está na prateleira e não conta como zerado.
- **Lote vencendo** — varredura diária dos lotes ativos com saldo cuja validade está dentro da
  janela configurada (30 dias de fábrica, contados de hoje), **incluindo lotes já vencidos com saldo**. Um aviso
  por validade: mudou a validade do lote, pode avisar de novo; no mesmo dia seguinte, não. Quando a validade é corrigida (4.3c), o aviso ainda não enviado da data antiga sai da fila.
  Lote cujo vencimento foi **liberado** por decisão registrada não entra.
- **Remessa a terceiro vencida** — varredura diária pela mesma régua da tela de remessas.
- **Pedido de compra atrasado** — varredura diária dos pedidos de compra com previsão de entrega
  vencida e status que ainda cobra entrega (14b.1b). Um aviso por **prazo prometido**: enquanto a
  previsão for a mesma, não repete; renegociado o prazo e vencido de novo, avisa outra vez.
- **Não conformidade aberta** — varredura diária dos documentos de não conformidade (15b) que
  continuam **sem decisão** há mais dias que o configurado (7 de fábrica). O aviso diz o número
  da NC, o material, o tipo, a origem, há quantos dias está parado e o recebimento de origem.
  **Um aviso por documento, para sempre:** relembrar periodicamente uma pendência parada geraria
  e-mail eterno sem nenhum fato novo, e o dado que o destinatário precisa — *"esta NC está
  parada"* — não muda enquanto ninguém decide. Decidir tira o documento da condição, sem nenhum
  gesto extra, e o mesmo vale para o documento que a reconferência cancela sozinha.
- **Execução pendente** — varredura diária dos documentos de não conformidade **já decididos** cuja
  execução do encaminhamento (15b.4-ter) segue **pendente** há mais dias que o configurado (7 de
  fábrica), contados **desde a decisão**. O aviso diz o número, o material, o tipo, a origem, **a
  decisão** — que é o que quem lê precisa saber para saber o que executar —, há quantos dias foi
  decidida e o recebimento de origem; o assunto é *"[Almoxarifado] Execução pendente — NC-…"*. E ele
  **nomeia a saída**: *"Execução impossível (número de série, lote não identificável)? A Qualidade
  pode cancelar o documento em Almoxarifado → Não Conformidades."* **Um aviso por documento, para
  sempre**, pela mesma razão do de cima. Registrar a execução ou cancelar o documento tira a linha
  da condição. É alerta **separado** do *"Não conformidade aberta"*, e não uma versão mais larga
  dele: aquele cobra a **decisão** (dona: a Qualidade), este cobra a **execução** (dono: Compras),
  e as duas janelas são reguláveis à parte porque decidir leva dias e uma devolução que depende do
  fornecedor leva semanas.
- **Pedido de compra recebido parcialmente** — varredura diária dos pedidos que
  receberam **parte** do material e ainda têm saldo pendente. O aviso diz o pedido, o fornecedor,
  quanto foi pedido, quanto chegou, **quanto falta** e a previsão de entrega (ou *"não informada"*,
  quando o pedido não tem prazo cadastrado). Um aviso por **saldo**: enquanto faltar a mesma
  quantidade, não repete; chegou mais material e ainda sobrou saldo, avisa outra vez com o número
  novo. Pedido **Cancelado**, **Rejeitado** ou já marcado **Recebido** não entra — nos três casos a
  decisão já é do comprador. Quando a última remessa fecha o pedido, ele sai deste alerta **e** sai
  do alerta de atrasado, porque o status passa a *Recebido* sozinho (14b.1b).
  > Um detalhe de tempo, para não assustar: o aviso é montado pela varredura e enviado alguns minutos
  > depois. Se o pedido for completado nesse intervalo, o e-mail já estava na fila e **sai de todo
  > jeito** — ele era verdade quando foi escrito. Basta conferir o pedido na aba Compras: lá o estado
  > é sempre o de agora.
- **Material chegou para a sua requisição** (aviso ao solicitante) — quando uma nota é processada (ou o recebimento é
  aprovado direto) e um material **entrou disponível** (não retido para inspeção), o **solicitante** de cada requisição
  que o esperava recebe **um** e-mail. "Esperava" é decidido **item a item**: a requisição está ativa, numa situação de
  onde ainda se separa — **exceto Em separação** (o almoxarife já está com ela) —, e tem item daquele material em que
  falta material, pela mesma conta da reserva na chegada (9.3b): **o que ainda falta entregar, menos o que o item já tem
  reservado por outro motivo que não esta nota**. Material de cliente só aparece para a requisição que tem o projeto
  do dono (a saída recusaria as demais). Um e-mail por requisição por nota, para o
  e-mail do cadastro do usuário; usuário inativo ou sem e-mail não recebe (sem erro). **Ligado de fábrica**, pela chave
  *"Avisar o Solicitante quando o Material Chega"* (21c.6). Assunto *"[Almoxarifado] Chegou material da sua requisição
  REQ-…"*; o corpo diz a requisição, a situação dela, o recebimento e, por material, quanto entrou e quanto está
  pendente na requisição. Antes do aviso, a nota já reservou o que chegou para quem esperava (9.3b), e o e-mail conta
  isso: cada material que ganhou reserva para esta requisição diz *"⟨cód⟩ — ⟨nome⟩: entrou ⟨q⟩ ⟨un⟩ (pendente na
  requisição: ⟨p⟩ ⟨un⟩; reservado para a sua requisição: ⟨r⟩ ⟨un⟩)"*, e a frase final é uma de três:
  - todo material listado ganhou reserva — *"O material indicado como reservado fica guardado para a sua requisição —
    outra requisição não pode levá-lo. A separação é feita pelo almoxarifado."*;
  - parte ganhou, parte não — *"Só o material indicado como reservado fica guardado para a sua requisição; o restante
    ainda não está reservado — a separação é feita pelo almoxarifado."*;
  - nenhum ganhou — *"O material ainda não está reservado para a sua requisição — a separação é feita pelo
    almoxarifado."*
  O e-mail só lista os materiais que ganharam reserva para esta requisição ou que a nota trouxe **fora de lote impedido**
  e ainda têm saldo livre que pode sair (o disponível menos o saldo em lote bloqueado, reprovado ou vencido, 9.3b); quem
  esperava e não ganhou nada — com o saldo todo reservado a outras requisições, ou com o que chegou todo num lote
  bloqueado — **não** recebe o aviso daquela nota (será avisado na próxima). O link abre a lista **Minhas Requisições** do módulo de onde a requisição saiu (Comercial,
  Compras, Fábrica, …); sem módulo de origem, a lista de requisições do almoxarifado. Material que entrou **retido
  para inspeção** não gera este aviso — ele ainda pode ser reprovado; o aviso dele vem quando a inspeção o libera (o
  próximo item). Uma requisição que continua esperando recebe um aviso **a cada nota** daquele material.
- **Material liberado para a sua requisição** (aviso ao solicitante, na liberação) — quando a **inspeção aprova**
  material retido, ou a **não conformidade** do reprovado é decidida **Aceitar**/**Aceitar sob desvio**, o liberado é
  reservado para quem esperava (9.3c) e o solicitante de cada requisição que ganhou reserva — ou que ainda tem saldo
  livre do material para separar — recebe **um** e-mail por decisão. Mesmas regras de quem esperava, do material de
  cliente e do e-mail do usuário que o aviso da chegada; governado pela mesma chave *"Avisar o Solicitante quando o
  Material Chega"*. Assunto *"[Almoxarifado] Material liberado para a sua requisição REQ-…"*. A primeira linha diz a
  porta: *"O material que a sua requisição aguardava foi aprovado na inspeção e está no estoque."* ou *"O material que
  a sua requisição aguardava foi liberado pela não conformidade NC-… e está no estoque."* — ou, quando quem liberou foi o
  **lote** (o certificado anexado, a situação de volta a *Ativo* ou o vencimento liberado — 9.3c-bis), *"O lote ⟨L⟩ do
  material que a sua requisição aguardava foi liberado e está no estoque."*; cada liberação do lote avisa de novo, mesmo
  que o mesmo lote já tenha sido liberado antes. Depois: a requisição, a
  situação dela (já com a reserva), o recebimento e a linha do material — *"⟨cód⟩ — ⟨nome⟩: liberado ⟨q⟩ ⟨un⟩
  (pendente na requisição: ⟨p⟩ ⟨un⟩; reservado para a sua requisição: ⟨r⟩ ⟨un⟩)"* (sem a parte do reservado quando não
  houve reserva) — e a frase final: *"O material indicado como reservado fica guardado para a sua requisição — outra
  requisição não pode levá-lo. A separação é feita pelo almoxarifado."* com reserva, ou *"O material ainda não está
  reservado para a sua requisição — a separação é feita pelo almoxarifado."* sem. Sem reserva, o aviso só sai se há saldo
  livre do material que pode sair (o disponível menos o saldo em lote impedido). Duas inspeções da mesma nota (dois
  itens) avisam duas vezes; a mesma decisão nunca avisa duas vezes. Na tela **Notificações**, aparece no filtro
  *Aviso ao requisitante*. A requisição **Em separação** ganha a reserva, mas não recebe este aviso.
- **Entrada de recebimento** (aviso da nota) — um e-mail **por nota** que deu entrada no estoque, com o recebimento, a
  nota fiscal, o fornecedor, o pedido de compra (quando há), data/hora, quem processou, cada item que entrou com a
  quantidade, o endereço e *"disponível"*, *"retido para inspeção"* ou, para o item livre que entrou num lote bloqueado,
  reprovado ou vencido de material com controle por lote, *"em lote bloqueado, reprovado ou vencido (não sai até o lote
  ser liberado)"* (o retido diz *"retido para inspeção"* mesmo nesse lote), e as requisições que aguardavam aqueles
  materiais (com o nome de quem pediu). Item que chegou **zero** não aparece; nota em que nada entrou não gera aviso.
  **Desligado de fábrica**, pela chave *"Avisar Entrada de Recebimento por E-mail"* (21c.6). Assunto *"[Almoxarifado]
  Entrada confirmada — REC-…"*, seguido de *" — NF …"* quando a nota tem número. O link abre a lista de Recebimentos.
  Processar a mesma nota de novo não manda outro; estornar depois uma entrada da nota **não** corrige o aviso já
  enviado.

Os dois avisos de recebimento são montados **depois** que a nota termina de entrar e **nunca** atrapalham o
processamento: se falharem, a nota fica processada do mesmo jeito. Só a nota processada (ou o recebimento aprovado
direto) os gera — entrada avulsa, devolução ao estoque e retorno de terceiro não. A liberação de material retido tem
o aviso próprio (*Material liberado para a sua requisição*, acima), que também nunca derruba a decisão da inspeção ou
da não conformidade.

O que **não** gera aviso de movimentação, de propósito: reservas e liberações, envio e retorno
de remessa a terceiro (a remessa tem o aviso próprio de vencida) e os ajustes aplicados pela
**conclusão de conferência de inventário** — uma conferência aplica dezenas de ajustes de uma
vez e viraria uma rajada de e-mails; o resultado da conferência se consulta na própria tela de
inventário.

### 21c.2 Destinatários — e o interruptor geral

Cada família de evento tem sua lista de e-mails em Configurações: **entradas, saídas, ajustes,
terceiros** e **compras** (aceitam vários endereços). Família sem lista preenchida usa a lista
geral de **Alertas de Estoque** como reserva — e nesse caso vale o checkbox **"Notificar por
e-mail"** da tela de Alertas: desligado, nada que dependa da lista geral é enviado (inclusive
o e-mail de movimentação que cairia nela). Família **com** lista própria ignora o checkbox: o
destino foi escolhido explicitamente. As solicitações de compra usam a lista própria de compras
e não dependem do checkbox de alertas.

O **aviso da nota** (entrada de recebimento) vai para a lista **"Destinatários — Entrada de Recebimento"**; vazia, para
a lista de **Compras** e, sem ela, para a lista geral de e-mails de Compras. Tudo vazio: o aviso da nota não é gerado
(sem erro), e o aviso ao solicitante sai do mesmo jeito — ele vai para o e-mail de quem pediu, não para uma lista.
Nenhum dos dois depende do checkbox de alertas.

Atenção ao volume com a chave de movimentações ligada: cada item de um fluxo em lote gera um
e-mail — entregar uma requisição de 10 itens gera 10 avisos.

### 21c.3 Retentativas, falha e o aviso ao administrador

Quando um envio falha (por exemplo, servidor de e-mail não configurado — o motivo aparece
literal na tela: `SMTP não configurado`), a notificação continua **pendente** e o sistema
tenta de novo sozinho, esperando mais a cada falha (10 minutos, depois 20, 40...). Ao esgotar
o número de tentativas (5, configurável), a notificação vira **falha definitiva** e **um**
aviso é enviado à lista geral de alertas — um só por notificação, mesmo que ela volte a falhar
depois de um reenvio manual.

### 21c.4 A tela Notificações

Em **Almoxarifado → Notificações** (perfis Gestor e Administrador; os demais recebem a recusa
de permissão — a tela mostra o motivo, nunca uma lista vazia): três cartões com o total de
**pendentes, enviadas e falhas** do conjunto inteiro, filtros por status e por evento (os avisos de recebimento
aparecem no filtro como **"Entrada de recebimento"** e **"Aviso ao requisitante"**; o filtro de evento oferece também os alertas do
sistema — *"Calibração vencendo"*, *"Estoque sem consumo"*, *"Não conformidade aberta"* e os demais da central de Alertas, com o título
deles), e cada
linha com destinatários, tentativas, o motivo literal da última falha e as datas de criação e
envio. Filtro de status inválido pela API responde:

> `Status inválido (use PENDENTE, ENVIADO ou FALHA)`

- **Reenviar** (por linha): volta a notificação para a fila e processa na hora. Em linha **já
  enviada**, o botão pede confirmação — `Esta notificação já foi enviada. Reenviar mesmo assim
  envia o e-mail de novo aos mesmos destinatários.` — porque reenviar aí duplica o e-mail de
  verdade. Notificação inexistente responde `Notificação não encontrada`.
- **Processar fila agora**: dispara o processo em segundo plano imediatamente e informa o
  resultado no formato `N processada(s): X enviada(s), Y reagendada(s), Z falha(s)` —
  "reagendada" é retentativa marcada para mais tarde; "falha" é desistência definitiva.

### 21c.5 Movimentação cancelada não vira e-mail

Estornar uma movimentação cujo aviso ainda **não saiu** suprime o aviso: a linha vira falha com
o motivo `Movimentação cancelada antes do envio`, e tentar reenviá-la é recusado com
`Movimentação cancelada — notificação não pode ser reenviada`. Se o aviso **já tinha saído**,
não há e-mail de correção — o livro de movimentações é a fonte da verdade.

### 21c.6 As configurações — e a validação

Em **Configurações → Configurações Gerais**: as chaves liga/desliga — **"Notificar movimentações por e-mail"**,
**"Avisar Entrada de Recebimento por E-mail"** (desligada de fábrica) e **"Avisar o Solicitante quando o Material
Chega"** (ligada de fábrica) —, que **só aceitam 0 ou 1** (outro valor é recusado com `Configuração "<chave>" deve ser
0 ou 1`, por exemplo `Configuração "notificar_movimentacoes" deve ser 0 ou 1`), o intervalo do
processador da fila em minutos e o máximo de tentativas (**número inteiro maior que zero** —
`Configuração "<chave>" deve ser um número inteiro maior que zero`), as janelas em dias — lote
vencendo, calibração, quarentena parada, reserva parada, **retirada parada** (*Alerta de Retirada Parada (dias)*, padrão 3) e eventos — (`Configuração "<chave>"
deve ser um número de dias maior que zero`) e as listas
de destinatários (texto livre) — inclusive **"Destinatários — Entrada de Recebimento"**, a do aviso da nota. Mudar o **intervalo do processador** só passa a valer depois de
reiniciar o sistema; o espaçamento das retentativas muda imediatamente.

**As credenciais têm uma tela só, e é de propósito.** A **senha do servidor de e-mail (SMTP)** e a
**chave de API do WhatsApp** só se alteram em **Configurações → Alertas de Estoque**. Tentar
gravá-las por qualquer outro caminho de configuração é recusado, apontando o lugar certo:

> `Configuração "alertas_smtp_pass" só pode ser alterada em Configurações → Alertas de Estoque`

A recusa acontece **antes de qualquer gravação**: se o mesmo salvamento trouxer outras
configurações válidas junto, **nenhuma delas é aplicada** — não existe salvamento pela metade. Uma
chave secreta enviada em branco também é recusada; apagar uma credencial é feito na tela dela.

**E as credenciais não voltam.** Quando o sistema devolve as configurações para a tela, senha de
SMTP e chave de API saem sempre como `********` se houver valor gravado, e **em branco** se não
houver — nunca o valor real, e nunca `********` para uma credencial que não existe (isso faria a
tela dizer "já configurado" sobre algo em branco). Reenviar `********` pela tela de Alertas de
Estoque **não** troca a credencial: o sistema entende que ela não foi alterada.

**Uma exceção consciente:** o **endereço do webhook do WhatsApp** volta inteiro para a tela,
porque é um campo que o administrador edita e corrige — devolvê-lo mascarado faria o próximo
Salvar gravar a máscara no lugar do endereço. Quem administra o módulo, portanto, enxerga o
endereço completo, inclusive os parâmetros. Se o seu webhook levar o token dentro da própria URL,
trate o acesso de administrador do Almoxarifado como acesso a essa credencial. No **histórico**,
onde o registro é permanente, o endereço continua sendo guardado sem os parâmetros.

## 21c-bis. A central de Alertas

A tela **Almoxarifado → Alertas** reúne, num lugar só, as condições que o sistema vigia — e ela é **ao vivo**: cada cartão mostra o total da condição naquele momento (`Central de alertas operacionais — avaliação ao vivo das condições que a varredura diária notifica`). Resolvida a condição (a ferramenta foi calibrada, a requisição foi entregue), a linha some da central na hora; o e-mail que já tiver sido enviado permanece na tela de Notificações, como histórico.

**O que a central vigia** (um cartão por alerta, com **Detalhes** expandindo linha a linha):

| Alerta | A condição, com precisão |
|---|---|
| Calibração vencendo | ferramenta ativa que exige calibração com a última validade vencida ou vencendo dentro da janela configurada; ferramenta que **nunca** foi calibrada conta como vencida |
| Estoque sem consumo | material próprio, ativo e com saldo, sem nenhuma saída dentro da janela de dias sem consumo (a mesma da Reposição) |
| Estoque excessivo | material próprio com quantidade atual acima da quantidade máxima cadastrada (quando há máxima) |
| Quarentena parada | item de recebimento com quantidade retida em inspeção cujo recebimento é mais velho que a janela configurada. **Atenção:** o relógio é a data do recebimento — uma nota que demorou a ser processada dispara o alerta logo no início da quarentena real |
| Materiais sem endereço | material ativo sem localização padrão e sem nenhum saldo endereçado — **material de cliente conta**, porque endereçá-lo é trabalho do almoxarife (mesma régua do relatório de mesmo nome) |
| Requisição atrasada | requisição ativa, em qualquer status em que ainda possa ser atendida, com a data de necessidade **anterior a hoje** (horário de Brasília: a de prazo hoje só aparece no dia seguinte) — só entra quem **preencheu** a data de necessidade |
| Reserva parada | reserva ativa criada há mais dias que a janela configurada, ou com a data de expiração **anterior a hoje** (horário de Brasília — a mesma régua da expiração, 9.7) |
| Separado aguardando retirada | requisição ativa em *Pronta p/ Retirada* cuja **última liberação para retirada** foi há **mais** dias que a janela configurada (padrão **3**, dias corridos — liberada há 3 dias e 1 hora entra, há 2 dias e 23 horas não). Uma linha por requisição, a mais antiga primeiro, com **Requisição**, **Solicitante**, **Setor**, **OS**, **Itens na caixa** (os itens com material separado e ainda não entregue — a mesma conta do botão **Liberar para Retirada**; item já todo entregue numa rodada anterior não conta), **Liberada em** e **Dias** (dias completos). Sai do cartão quando a requisição deixa de estar pronta: entregue (inteira ou em parte — a entrega parcial a leva a *Parcialmente Atendida*, que não é cobrada por este cartão, mesmo com material ainda na caixa), **Devolver à prateleira** (volta a *Em Separação*) ou excluída. Liberada de novo, o relógio recomeça da nova liberação. As requisições que já estavam prontas quando este alerta passou a existir contam a partir da liberação registrada na trilha de auditoria ou, sem ela, da última alteração da requisição (o alerta pode chegar depois, nunca antes) |
| Material reprovado | inspeção de recebimento com quantidade reprovada, dentro da janela de eventos, **e cujo material ainda não saiu de fato para o fornecedor**. A inspeção some do cartão quando alguém registra a execução de uma não conformidade decidida *Devolver ao fornecedor* **e a baixa acontece** (15b.4-ter) — o cartão mede material movido, não intenção registrada. Se a execução foi registrada **sem mover saldo** (qualquer uma das frases que terminam em "sem mover saldo"), a linha **continua** aqui, porque o material continua no galpão |
| Divergência de recebimento | item cuja quantidade recebida difere da esperada, dentro da janela de eventos, **e que ainda não virou não conformidade** (15b.7). **Quem produz esse número é o campo "Qtd. conferida"** do painel do recebimento (14.2b) — digitar uma quantidade diferente da esperada e salvar a conferência é o gesto que cria a divergência; a entrada fiscal, quando altera a quantidade, também. Como a não conformidade nasce no mesmo instante, este cartão tende a ficar **vazio** na operação normal: ver item aqui significa que o documento **não foi aberto** |
| Não conformidade aberta | documento de não conformidade (15b) ainda **sem decisão** há mais dias que o configurado (padrão 7) — uma linha por documento, com número, material, tipo, origem, dias parado e recebimento. Decidir tira a linha, sem nenhum gesto extra, e o mesmo vale para o documento que a reconferência cancela sozinha |
| Execução pendente | documento de não conformidade **já decidido** cuja **execução** do encaminhamento (15b.4-ter) segue pendente há mais dias que o configurado (padrão 7). **O relógio conta desde a decisão**, não desde a abertura do documento — uma linha por documento, com número, material, tipo, origem, **a decisão** e há quantos dias foi decidida. Sai da lista quando a execução é registrada **ou** quando o documento é cancelado (15b.4-quater). O aviso **nomeia essa saída** no próprio texto: *"Execução impossível (número de série, lote não identificável)? A Qualidade pode cancelar o documento em Almoxarifado → Não Conformidades."* |
| Divergência de inventário | conferência concluída com pelo menos um item divergente, dentro da janela de eventos — **uma linha por conferência**, com a contagem de itens (nunca o valor em reais) |
| Lotes sem certificado | resumo dos lotes com saldo cujo material exige certificado do fornecedor e que estão sem o arquivo — inclui lote bloqueado (o caso mais comum, porque o lote que exige certificado nasce travado) e material de cliente |

**Quatro desses avisos nascem no ATO, não na varredura.** Reprovar material numa inspeção, registrar quantidade diferente da esperada — no campo **"Qtd. conferida"** ao salvar a conferência, ou na entrada fiscal — e concluir uma conferência com divergência disparam o e-mail no mesmo instante do fato; a varredura diária continua olhando a janela de eventos como rede de segurança, e o mesmo fato **não** é avisado duas vezes. Se o envio falhar, o ato acontece do mesmo jeito — a inspeção é gravada, o estoque se move, a conferência conclui: o aviso nunca segura a operação.

Um detalhe que o operador precisa entender: a janela de eventos olha a **última atualização** do documento. Mexer num recebimento antigo que tem divergência nunca comunicada faz o aviso nascer ali — é a rede de segurança, não repetição.

**E um aviso de evento não é uma fila de pendência.** A janela do cartão *Material reprovado* é configurável (padrão **7** dias) e a inspeção **sai dele sozinha** passado o prazo, devolvida ou não — o cartão diz "isto aconteceu nos últimos dias", não "isto ainda falta fazer". Quem cobra o que falta executar são dois outros lugares, e nenhum dos dois esvazia com o tempo: o cartão **Execução pendente**, que só sai por execução registrada ou por cancelamento do documento, e o filtro **Pendentes de execução** da tela de Não Conformidades (15b.4-ter), que não tem prazo nenhum. Pelo mesmo motivo, registrar a devolução **não** cancela o e-mail de material reprovado: ele saiu uma única vez, no instante da reprovação.

**Uma nota de operação que vale saber antes de receber o aviso.** Quem vê a central — e recebe o e-mail de *Execução pendente* — é quem **executa** (Administrador, Almoxarife, Gestor e Compras); quem **cancela** o documento é a **Qualidade**, que não vê a central. É exatamente por isso que o texto do aviso **diz o caminho** em vez de só cobrar: sem essa linha, o único destinatário do aviso seria alguém sem nenhuma porta de saída para o documento — a execução recusada e o cancelamento fora do seu perfil. Na prática: Compras recebe o aviso, vê que a execução é impossível e pede à Qualidade que cancele o documento com o motivo.

**E-mail: um aviso por situação, não um por dia.** A varredura roda diariamente, mas cada situação gera um único e-mail: calibração avisa uma vez por validade; requisição atrasada e reserva parada, uma vez cada; separado aguardando retirada, uma vez **por liberação** (a caixa parada há 30 dias recebe um aviso só; devolvida à prateleira e liberada de novo, passada a janela, avisa outra vez — duas liberações da mesma requisição dentro do mesmo segundo contam como uma); sem consumo e excessivo re-lembram no máximo uma vez por mês enquanto persistirem; materiais sem endereço é um resumo semanal com a contagem, e lotes sem certificado um resumo mensal (o mês e a semana são os do calendário de Brasília: no último dia do mês, à noite, o aviso ainda é o do mês corrente). Nos avisos de ato, cada fato avisa uma vez: uma inspeção reprovada, uma conferência concluída, e — no caso da quantidade recebida — cada valor divergente diferente. Corrigir a quantidade e errar de novo com outro número é fato novo e avisa outra vez; salvar o mesmo número duas vezes, não. Os avisos saem para a mesma lista de e-mails dos alertas de estoque, e o interruptor geral de e-mail dos alertas desliga todos — a central, por ser leitura ao vivo, continua funcionando mesmo com o e-mail desligado.

**O texto do aviso de caixa parada.** Assunto *"[Almoxarifado] Separado aguardando retirada — ⟨número da requisição⟩"*; o corpo, uma linha cada: *"Requisição: ⟨número⟩"*, *"Solicitante: ⟨nome⟩"*, *"Setor: ⟨setor⟩"* e *"OS: ⟨OS⟩"* (um traço quando não há), *"Itens na caixa: ⟨n⟩"*, *"Liberada para retirada em: ⟨data e hora de Brasília⟩"* e *"Aguardando há: ⟨n⟩ dia(s)"*. Vai para a lista de e-mails dos alertas — não para o solicitante.

**Quem vê.** A central é dos perfis Administrador, Almoxarife, Gestor e Compras (ela expõe quantidades exatas e valor parado em reais). Perfil sem a permissão vê o painel *"Dados indisponíveis no momento"* — nunca uma central vazia.

**Se um alerta falhar ao ser avaliado**, o cartão dele mostra o erro e os demais continuam funcionando — na tela e na varredura diária.

## 21d. Relatórios e indicadores

Em **Almoxarifado → Relatórios** cada perfil vê um menu com os relatórios que pode consultar,
agrupados por assunto (Estoque, Movimentações, Gestão, Terceiros e clientes). Quem não tem a
permissão de um relatório simplesmente não o vê no menu; forçar o endereço responde
"Sem permissão para este relatório", e um nome inexistente, "Relatório não encontrado".

- **Consultar**: escolha o relatório, preencha os filtros declarados (datas, cliente, OS —
  cada relatório mostra os seus; os obrigatórios bloqueiam a consulta até serem preenchidos) e
  clique Consultar. O rodapé traz a **régua** do relatório quando há o que declarar, e o aviso
  "mostrando os primeiros N" quando o resultado bate no teto daquele relatório (Histórico de
  movimentações e Divergências de inventário mostram no máximo 500 linhas; Materiais mais
  consumidos, os 10 maiores).
- **Exportar XLSX**: disponível nos relatórios tabulares; a planilha traz exatamente as
  colunas da tela, com os mesmos rótulos, e baixa como `<relatório>-<data>.xlsx` (a data de hoje no horário de Brasília). As
  datas com hora saem no **horário de Brasília**, como na tela (*"2026-10-19 22:30:00"* para o lançamento das 22h30 de 19/10). Relatórios
  de composição (Sucata — financeiro, Posição por cliente, Indicadores) não têm exportação:
  "Relatório sem exportação tabular".
- **Números de consumo podem diferir entre relatórios, por régua declarada**: os relatórios
  de consumo (por OS, por período, mais consumidos) contam apenas as saídas diretas de
  produção; o indicador de giro conta tudo que debita o patrimônio (incluindo sucata e
  perda). Cada rodapé diz qual régua usa.

### Consumo por OS

No grupo **Movimentações**. Uma linha por material e OS, com **Código**, **Material**, **Total consumido**, **Devolvido**, **Líquido** e
**OS** (o código interno da OS — o mesmo que se digita no filtro **OS**). Filtros opcionais: **OS**, **Data início** e **Data fim**. Ordem: do
maior consumido para o menor.

- **Total consumido** — as saídas diretas com a OS, não estornadas: a saída lançada em **Movimentações** com a OS e a **entrega de
  requisição** ligada a uma **OS cadastrada** (7.2, 16.4). A requisição que só tem o número da OS digitado não leva a OS para a saída, e as
  entregas registradas antes de a entrega passar a gravar a OS também não a têm — nos dois casos a saída não aparece em OS nenhuma aqui
  (ela continua no **Extrato** do material e no **Histórico de movimentações**).
- **Devolvido** — o que voltou daquela OS, não estornado: as devoluções com a OS (a devolução que cita uma saída herda a OS dela; a avulsa,
  a OS informada) de destino **Estoque** ou **Quarentena**, e o estorno feito ao **excluir uma requisição entregue** (que leva a OS da saída
  que estorna). A devolução de destino **Sucata** **não** conta: a peça não voltou a ser usável. O estorno de uma devolução a tira do
  devolvido.
- **Líquido** = **Total consumido** − **Devolvido**.
- **Cada lançamento conta pela data dele.** Com período, o líquido pode ficar negativo: a saída em setembro e a devolução de 3 em outubro, consultando só outubro, dão *0 / 3 / −3*. A OS que só teve devolução no
  período, ou só devolução avulsa (sem saída citada), aparece com consumido 0 e líquido negativo — mesmo sem filtro de período.

O rodapé diz: *"Total consumido conta apenas saídas diretas (SAIDA, SAIDA_PRODUCAO, SAIDA_MONTAGEM, SAIDA_ASSISTENCIA) — régua histórica
deste relatório; o indicador de giro conta todo débito de patrimônio. Devolvido soma as devoluções (estoque e quarentena) e o estorno da
exclusão de requisição entregue; devolução para sucata não conta (a peça não voltou a ser usável). Líquido = consumido − devolvido. Cada
lançamento conta pela data dele: com filtro de período o líquido pode ficar negativo (saída antes do período, devolução dentro)."* A planilha
exportada traz as mesmas colunas.

Uma devolução para **Quarentena** conta como devolvida mesmo que a peça seja sucateada depois na inspeção — o relatório olha o destino
declarado na devolução, não o destino final da peça.

O quadro **Consumo por O.S.** do **Dashboard** é um resumo deste relatório: soma só o **Total consumido** por OS, nos últimos 30 ou 90
dias, e mostra as dez maiores. A OS que no período só teve devolução não aparece; sem nenhuma OS com consumo, o quadro diz *"Nenhum consumo
vinculado a O.S. no período"*.

### Saldo por lote, séries e saldos comprometidos

No grupo **Estoque**, visíveis para todo perfil com acesso ao módulo:

- **Localizações vazias** — as posições ativas sem material, pela mesma regra do Mapa de Áreas, com endereço,
  almoxarifado, tipo, **Bloqueada** e **Filhas ocupadas**. A regra e as três leituras da nota estão em 3.7.
- **Saldo por lote** — uma linha por lote com saldo, com **Validade**, **Status do lote**, **Situação**,
  **Saldo atribuído** e **Físico total do material**. O saldo de um lote é o **atribuído** a ele: as saídas
  que não informam lote (a entrega de EPI, a entrega de requisição de material sem controle de lote) e
  o ajuste de saldo total não baixam de lote nenhum. Na entrega de requisição de material **com**
  controle de lote, a parte automática baixa do lote que vence primeiro, e só o que os lotes que podem
  sair não cobrem sai sem lote (7.5). Por isso o relatório acrescenta, por material, a linha **"Sem lote
  atribuído"** = físico − soma dos lotes, que **pode ser negativa**. A conta sempre fecha:
  **soma dos lotes + Sem lote atribuído = físico total**. Exemplo: entrada de 100 no lote A, entrega
  de EPI de 30 (sem lote) → lote A **100**, Sem lote atribuído **−30**, físico **70**. A nota do relatório diz:
  *"O saldo de cada lote é o ATRIBUÍDO a ele. Saídas que não informam lote (a entrega de EPI, ou a de
  requisição de material sem controle de lote) e o ajuste de saldo total não baixam de lote nenhum — elas
  aparecem na linha "Sem lote atribuído", que pode ser negativa. Na entrega de requisição de material com
  controle de lote, o automático baixa do lote que vence primeiro; o que os lotes que podem sair (não
  bloqueados, reprovados ou vencidos sem liberação) não cobrem também sai sem lote. Lote + Sem lote
  atribuído = físico total. Lote negativo aparece (material que permite saldo negativo). Material com
  controle de lote que nunca teve lote aparece só com a linha "Sem lote atribuído". Materiais inativos
  ficam fora. Situação = por que o lote não sai para uso (Bloqueado, Reprovado, Vencido em dd/mm/aaaa ou
  Validade a corrigir, as palavras do extrato do material); vazia quando o lote pode sair (inclusive o
  vencido com o vencimento liberado)."*
  A **Situação** usa as mesmas palavras e a mesma régua da tabela **Saldos por localização** do extrato
  (6.9): *Bloqueado*, *Reprovado*, *Vencido em DD/MM/AAAA* (validade antes de hoje, no horário de Brasília,
  sem a liberação de vencimento), as duas juntas separadas por ponto (*Bloqueado · Vencido em 12/11/2026*),
  *Validade a corrigir: ⟨texto⟩* quando a validade gravada não está no formato de data, e *Impedido* para
  outra situação que não seja *Ativo*. O lote *Ativo* sem vencimento, o que vence hoje, o de validade futura
  e o vencido **com** a liberação de vencimento ficam com a *Situação* vazia (*—* na tela, célula em branco
  na planilha), e a linha **"Sem lote atribuído"** também. A situação aparece mesmo com o controle por lote
  desligado no material (a saída que cita o lote continua recusada, 4.2 e 4.3). Com 4 no lote *L1* Ativo,
  6 no *L2* Bloqueado e 3 no *L4* Ativo vencido ontem: *L1* —, *L2* *Bloqueado*, *L4* *Vencido em ⟨ontem⟩*;
  depois de **Liberar vencimento** do *L4*, —. A planilha exportada tem a coluna logo depois de *Status do
  lote*.
  Regras de quem aparece: lote com saldo **zero** não aparece; lote **negativo** aparece (material
  que permite saldo negativo); material com controle de lote que **nunca teve lote** aparece só com a
  linha "Sem lote atribuído"; material **inativo** fica fora.
- **Séries em estoque** — uma linha por número de série **em estoque** ou **bloqueado** (os presentes
  no almoxarifado), com material, número, status e lote. Séries entregues, sucateadas ou estornadas
  não aparecem.
- **Saldos comprometidos** — os materiais **ativos** com **alguma** retenção **ou** com saldo em lote
  impedido, com **Físico, Reservado, Bloqueado, Em inspeção, Em terceiros**, **Disponível** (físico menos
  as quatro retenções — o mesmo número do relatório Estoque atual) e **Em lote impedido** (abaixo).
  Material sem retenção e sem saldo em lote impedido não aparece; material inativado também não (como
  em Materiais bloqueados). Com 4 peças no lote *L1* Ativo e 6 no *L2* Bloqueado, sem nenhuma retenção,
  o material aparece com as quatro retenções em 0, *Disponível 10* e *Em lote impedido 6*; liberado o
  *L2* (situação *Ativo*), ele sai do relatório.

Os três incluem **material de cliente**, com o nome do dono na coluna **Cliente** — ao contrário do
Estoque atual, que só lista o estoque próprio porque soma valor.

**Em lote impedido**, nos relatórios **Estoque atual** e **Saldos comprometidos** (logo depois do
**Disponível**, na tela e na planilha), é o mesmo número do cartão **Em lote impedido** do extrato
(6.9) e da lista de Materiais: em material com **controle por lote**, o saldo dos lotes *Bloqueado*,
*Reprovado* ou vencidos sem a liberação de vencimento, menos o que já está em **Bloqueado**, em
terceiros ou em inspeção sem lote conhecido (a conta está em 9.3). Com o *L2* Bloqueado com 6 e 2 peças
bloqueadas sem lote conhecido, o relatório mostra *Bloqueado 2* e *Em lote impedido 4* — os dois não
se somam. O **Disponível** não desconta esse número, e ele também não desconta o reservado: com 8
reservadas, *Disponível 2* e *Em lote impedido 6*. Material sem controle por lote mostra 0. A nota do
Estoque atual diz: *"Disponível = físico menos o reservado, o bloqueado, o em inspeção e o em terceiros.
Em lote impedido = o que está em lote bloqueado, reprovado ou vencido, fora o que já é contado como
bloqueado, em terceiros ou em inspeção: não é descontado do Disponível, mas não sai para uso até o lote
ser liberado na tela Lotes e Séries."*; a do Saldos comprometidos: *"Materiais ativos com saldo
reservado, bloqueado, em inspeção, em terceiros ou em lote impedido. Disponível = físico menos essas
quatro retenções. Em lote impedido = o que está em lote bloqueado, reprovado ou vencido, fora o que já
aparece em Bloqueado, Em terceiros ou Em inspeção: não é descontado do Disponível, mas não sai para uso
até o lote ser liberado na tela Lotes e Séries. Material inativado não aparece aqui (como em "Materiais
bloqueados")."*. Qual lote está impedido, o extrato do material mostra (6.9).

### Histórico de movimentações — filtros por grupo, usuário e centro de custo

Além de material, tipo (o código do tipo, sem diferença de maiúsculas nem de espaço nas pontas — *saida* vale *SAIDA*) e período, o
**Histórico de movimentações** (grupo Movimentações) filtra por:

- **Grupo (ENTRADA, SAIDA, AJUSTE, DEVOLUCAO ou TRANSFERENCIA)** — traz todos os tipos daquele grupo
  (ENTRADA pega entrada de compra, manual, por devolução, retalho etc.; aceita minúsculas). Os grupos
  **se sobrepõem**: o ajuste positivo está em ENTRADA e em AJUSTE, e o negativo em SAIDA e em AJUSTE —
  não some grupos. Outra palavra é recusada:
  *"Grupo de movimento inválido: COMPRAS (use ENTRADA, SAIDA, AJUSTE, DEVOLUCAO ou TRANSFERENCIA)"*.
- **Usuário (parte do nome)** — um `%`, `_` ou `\` digitado vale como letra. Os espaços das pontas não contam e maiúsculas e minúsculas
  são equivalentes, inclusive nas letras acentuadas (*"joão"* acha *"JOÃO"*); o acento conta, e um nome antigo com letras acentuadas
  maiúsculas e minúsculas misturadas só é achado com a mesma grafia.
- **Centro de custo (id)** — o número do centro de custo.
- **Motivo (cadastro)** — uma lista com *"Todos"* e os motivos cadastrados (6.4b), inclusive os desativados, marcados
  *"(desativado)"*. Traz só as movimentações gravadas **escolhendo aquele motivo da lista** — também as feitas antes de
  ele ser renomeado; uma movimentação com o mesmo texto **digitado** não entra. Se a lista não carregar, o campo diz
  *"Não foi possível carregar as opções"* e o relatório roda sem esse filtro. Pela API, um identificador que não é
  número inteiro positivo é recusado com *"Parâmetro "motivo_id" deve ser um número inteiro positivo"*.

A coluna **Quantidade** é quanto o estoque mudou, **sem sinal** — a mesma conta da tela **Movimentações** (6.9): na saída e na entrada, a
quantidade lançada; no **Ajuste**, que se lança com o novo total, a diferença (o Ajuste de 10 para 7 sai **3**, o de 10 para 12 sai **2**); o estorno
de um ajuste, o que o estorno mudou; o Ajuste para o mesmo total, **0**; a transferência, o bloqueio e a reserva, que não mudam o total, a
quantidade movida. Ao lado vêm **Saldo antes** e
**Saldo após** (o total do material antes e depois), de onde se lê se subiu ou desceu. A nota do relatório diz isso na tela.

As colunas **Motivo** e **Justificativa** (logo depois de **Saiu de**), **Usuário** e **Centro de custo** (código e
nome) saem na tela e no Excel. A coluna **Saiu de** (entre **Saldo após** e **Motivo**) diz, numa saída ou num ajuste que tirou
peças, de quais prateleiras elas saíram e quanto de cada uma — *"A-01 3 · B-02 3"*, *"B-02 1 · posição padrão 4"*, *"sem endereço 2"*, números com
vírgula (*"A-01 1,5"*) —, a mesma conta da linha *"Saiu de"* da tela **Movimentações** e do **Extrato** (6.9); vazia (*"—"* na tela) quando o lançamento não tirou
peças ou foi registrado antes de o sistema guardar de onde tirou. O relatório
mostra as 500 movimentações mais recentes do filtro e não inclui as canceladas; o histórico completo
de um material, sem teto e com as canceladas, é a tela **Movimentações** filtrada por ele. A justificativa de uma saída de entrega de EPI
que traga o nome do colaborador aparece, para quem não tem a permissão **Entregar EPI**, como *"Entrega de EPI (dados do colaborador
restritos)"* — na tela e na planilha (21-bis.1).

### EPI por colaborador e Ferramentas emprestadas — os relatórios de pessoa

Os dois ficam no grupo **Gestão** e dizem **quem** recebeu ou está com o quê; por isso só aparecem para o **Administrador** e o **Almoxarife**:
o **EPI por colaborador** exige a permissão **Entregar EPI**, e o **Ferramentas emprestadas**, a permissão **Ferramentas** (5.5). Para os
outros perfis eles não estão no menu; pelo endereço direto, *"Sem permissão para este relatório"*.

**EPI por colaborador** lista as entregas de EPI feitas pela tela **Entrega de EPI** (21-bis), uma linha por entrega, das mais recentes para
as mais antigas, com: **Entregue em** (data e hora de Brasília), **Número** (*EPI-…*), **Colaborador**, **Matrícula**, **Setor**, **Código**,
**EPI**, **CA**, **Validade do CA**, **Quantidade**, **Tamanho**, **Motivo** (*Primeira entrega*, *Troca*, *Perda* ou *Dano*), **Entregue
por** e **Assinatura**. Colaborador, matrícula, setor, EPI, CA e validade são os **gravados na entrega** — o que valia naquele dia, mesmo que o
cadastro tenha mudado depois.

- **Assinatura** diz *Sim* quando a entrega tem a assinatura registrada e *Não* quando não tem — como toda entrega pela tela grava a
  assinatura junto, *Não* indica um registro fora do normal. A coluna **não** confere a integridade: isso é o **Verificar** e o **Verificar
  cadeia** da tela de EPI (21-bis.4).
- Filtros, todos opcionais: **Colaborador** — a lista dos colaboradores **ativos** do cadastro (*"Todos"* no topo); as entregas de quem não
  está mais ativo aparecem sem esse filtro. **EPI (id do material)** — o número interno do material. **De** e **Até** — os dias de Brasília
  da entrega, a mesma régua da aba **Entregas** (uma entrega às 22h30 de 21/10 é de 21/10).
- A nota do relatório diz a fonte e que os empréstimos de ferramenta cadastrada como EPI **não** entram nele — esses estão em **Ferramentas
  emprestadas**.
- **Exportar XLSX** traz as mesmas colunas, com **Entregue em** na hora de Brasília.

**Ferramentas emprestadas** lista as ferramentas emprestadas em aberto, de qualquer tipo, com **Patrimônio**, **Ferramenta**,
**Colaborador**, **Setor**, **Retirada em** e **Status**.

### Custo por projeto

No grupo **Gestão**, o relatório **Custo por projeto** (visível para quem tem a permissão de
gerenciar reposição) mostra, por projeto e com filtro opcional de período: **Consumido**,
**Devolvido**, **Líquido** (consumido menos devolvido) e o número de **Movimentações**. As
regras, que o rodapé do próprio relatório também declara:

- **Consumido** soma todas as saídas com projeto associado — incluindo perdas, sucatas e
  ajustes negativos vinculados a projeto. **Devolvido** soma as devoluções; a devolução ao
  cliente, apesar do nome, é uma **saída** e conta no consumido.
- **A devolução herda o projeto da saída original.** Ao devolver citando a entrega, o projeto
  e a OS da saída vêm junto automaticamente (informar outro projeto no formulário da
  devolução prevalece sobre a herança). Vale também na devolução para sucata, nas duas
  movimentações que ela gera.
- **O custo aplicado é o custo atual do material, retroativo.** O extrato de movimentações não
  guarda o custo de cada movimento; quando chega uma nota nova que muda o custo médio, o
  valor de períodos já consultados **muda junto**. Quem fecha número de mês com este
  relatório precisa saber disso.
- Materiais de clientes ficam fora (o patrimônio é deles), e movimentação sem projeto também —
  o total geral de consumo do estoque é o indicador de **giro**, que usa a mesma régua mas
  sem o recorte por projeto.
- As datas do filtro comparam o **dia no horário de Brasília** — padrão de todos os
  relatórios: um lançamento feito às 22h30 de 19/10 entra no dia 19.

### Indicadores gerenciais

O relatório **Indicadores** aceita uma janela em dias (vazia, usa a mesma janela do consumo
médio da Reposição; valor inválido responde "Parâmetro \"janela_dias\" deve ser um número
inteiro maior que zero") e traz oito blocos. Materiais de clientes ficam fora de giro, cobertura,
rupturas, valor e ajustes; os blocos de requisição contam a requisição inteira. A tela mostra os
três blocos de requisição e o de ajustes pelo nome técnico do campo (*requisicoes_no_prazo*,
*requisicoes_integrais*, *ajustes*); a nota do rodapé traz a régua de cada um.

- **Giro**: valor consumido na janela dividido pelo valor do estoque ATUAL — é uma
  aproximação declarada (o sistema não guarda histórico diário de estoque).
- **Cobertura (dias)**: para cada material com consumo na janela, disponível ÷ consumo médio
  diário; o número exibido é a **mediana**; materiais sem consumo na janela são contados à
  parte. Mediana 0 significa que nenhum material teve consumo na janela.
- **Rupturas**: materiais próprios e ativos cujo saldo **físico** tocou zero na janela por
  uma saída ou por ajuste de inventário, com a data da primeira ocorrência. Material 100%
  reservado não conta (fisicamente está na prateleira); material inativado sai do histórico.
- **Valor do estoque por grupo**: soma do valor por categoria de material.
- **Tempo médio de atendimento**: horas entre a criação e a **entrega completa** da
  requisição, considerando todo o histórico (não é limitado pela janela); entregas parciais
  não contam até completarem. Requisição excluída fica fora.
- **Requisições no prazo** (*requisicoes_no_prazo*): entram as requisições cuja **data de
  necessidade** (7.2) está entre o início da janela e hoje. **No prazo** é a que teve a
  entrega **completa** até o dia do prazo; **fora do prazo** é todo o resto que entrou —
  entregue depois do prazo, entregue só em parte, encerrada sem completar, ou ainda aberta com
  o prazo vencido (inclusive a pendente que ninguém aprovou):
  > **% no prazo = no prazo ÷ (no prazo + fora do prazo) × 100**, com duas casas.
  A requisição com prazo **hoje** que ainda não foi entregue **não entra** na conta (o dia não
  acabou) — aparece à parte, em *em_aberto_no_dia*. A requisição sem data de necessidade, ou com
  data fora do formato *AAAA-MM-DD* (as antigas), também não entra — as criadas na janela são
  contadas à parte, em *sem_data_valida*. Rascunho, rejeitada, cancelada e excluída ficam fora de tudo. **As datas
  comparam o dia no horário de Brasília:** "hoje" é o de Brasília, e uma entrega completa feita
  às 22h do dia do prazo conta **no prazo**. Sem nenhuma
  requisição para medir, o percentual fica vazio (*—*), nunca 0%.
- **Requisições integrais** (*requisicoes_integrais*): das requisições **finalizadas** na
  janela — entregues por completo ou encerradas —, **integral** é a que teve todos os itens
  entregues na quantidade pedida; a encerrada sem completar conta como *encerradas_incompletas*:
  > **% integrais = integrais ÷ (integrais + encerradas incompletas) × 100**.
  Devolução depois da entrega não desfaz a integral. Requisição ainda aberta (parcial ou não)
  não entra até ser finalizada.
- **Ajustes** (*ajustes*): quantos lançamentos de ajuste — AJUSTE, AJUSTE_POSITIVO,
  AJUSTE_NEGATIVO e AJUSTE_INVENTARIO — foram feitos na janela, no total e por tipo. Os
  estornados não contam (nem o lançamento estornado, nem a linha do estorno); material inativado
  conta. Conta **lançamentos**, não quantidade: cada material tem sua unidade, e o AJUSTE grava o
  saldo final, não a diferença. O detalhe por motivo está em **Ajustes por motivo**, abaixo.
- **Tempo de recebimento** (*tempo_recebimento*): para cada recebimento, as horas entre o
  **registro da chegada** no sistema e a **última entrada no estoque** dos itens:
  > **horas = (hora da última entrada no estoque − hora do registro do recebimento) × 24**,
  e o bloco mostra a **média** (*media_horas*) e a **mediana** (*mediana_horas*), com duas casas, e
  quantos entraram na conta (*considerados*). Entra só o recebimento que **entrou inteiro** — todos os
  itens com quantidade deram entrada — e cuja última entrada está na janela. O que entrou **em parte**
  (o processamento parou no meio e o resto espera ser processado de novo) fica fora da média e é
  contado à parte, em *incompletos*; o que ainda não entrou nada não aparece. Depois de o recebimento
  ser **Processado** ou **Aprovado**, nada mais entra por ele: um item sem entrada não o torna incompleto.
  Item sem quantidade não conta. A inspeção depois da entrada não muda a conta (o material de inspeção
  entra no estoque retido, e é essa entrada que vale). Materiais de clientes e materiais inativados
  **entram**; a entrada estornada continua contando. Recebimentos processados antes de o sistema
  registrar a hora da entrada não aparecem. Sem nenhum recebimento na conta, média e mediana ficam
  vazias (*—*), nunca 0.

**Entrega em frações completa.** Uma requisição entregue em várias partes fracionárias (dez
entregas de 0,1, por exemplo) passa a **Entregue** quando a soma alcança o pedido, e a reserva
do item fecha como **Consumida** — a diferença de arredondamento do computador
(0,9999999999999999 em vez de 1) não deixa nada pendente.

O painel inicial do almoxarifado mostra cinco desses números em cartões — giro, rupturas,
tempo de atendimento, **"Requisições no prazo"** e **"Tempo médio de recebimento"** —, com a janela na
legenda. O cartão de prazo tem a legenda *"Janela de N dias · prazo vencido até hoje · entrega completa
até o dia"*; sem nada para medir, mostra *"—"* e *"sem requisições com prazo no período"*. O de
recebimento mostra a média em horas (*"6.50h"*) e a legenda *"Janela de N dias · da chegada à entrada
no estoque · mediana M.MMh"*; sem recebimento na conta, *"—"* e *"sem recebimentos concluídos no
período"*; com recebimentos que entraram em parte, *"⟨n⟩ com entrada incompleta, fora da conta"*. Se os indicadores
falharem, apenas os cartões mostram o erro — o restante do painel continua.

### Ajustes por motivo

No grupo **Movimentações**, visível para todo perfil com acesso ao módulo, com filtros opcionais
**Data início**, **Data fim** e **Material**. Uma linha por motivo, com **Origem**, **Motivo
(id)**, **Motivo**, **Ajustes** (quantos lançamentos), **Materiais** (quantos materiais
diferentes) e **Último em**, do maior número de ajustes para o menor:

- **Origem "Cadastro"** — ajustes feitos escolhendo um motivo da lista (6.4b). O motivo aparece
  pelo **nome atual**: renomear um motivo junta as linhas antigas a ele (o livro continua com o
  nome da época); motivo desativado aparece com *"(desativado)"*.
- **Origem "Inventário"** — os ajustes da conclusão de uma conferência de inventário, na linha
  *"Ajuste de conferência de inventário"* (o inventário não usa a lista de motivos).
- **Origem "Texto livre"** — todos os outros, juntos em *"Sem motivo do cadastro"* — **mesmo que
  o texto digitado seja igual ao nome de um motivo** da lista.

Mesma régua do bloco **Ajustes** dos indicadores: os quatro tipos de ajuste, sem os estornados,
materiais de clientes fora, material inativado conta; as datas comparam o dia no horário de Brasília. O total bate
com o bloco Ajustes e com o **Histórico de movimentações** filtrado pelo grupo AJUSTE **só no mesmo
recorte** — os indicadores contam uma janela móvel até agora, e o histórico mostra só as 500 linhas
mais recentes e inclui materiais de clientes. Material inválido no filtro (pela API) é recusado com
*"Parâmetro "material_id" deve ser um número inteiro positivo"*.

### Perdas por motivo

No grupo **Gestão**, visível só para os perfis **Administrador**, **Gestor** e **Compras** (para os outros
perfis a chave não aparece e, pelo endereço direto, a resposta é *"Sem permissão para este relatório"*), com
filtros opcionais **Data início**, **Data fim** e **Material**. Uma linha por **tipo** e **motivo**:

| Coluna | O que conta |
|---|---|
| **Tipo** | *PERDA* (perda no almoxarifado) ou *PERDA_TERCEIRO* (perda de material que estava num terceiro) |
| **Origem** / **Motivo (id)** / **Motivo** | o motivo da lista (6.4b), pelo **nome atual** (desativado aparece com *"(desativado)"*); sem motivo da lista, *"Texto livre"* / *"Sem motivo do cadastro"* |
| **Lançamentos** | quantas perdas |
| **Materiais** | quantos materiais diferentes |
| **Valor (custo atual)** | a soma de quantidade perdida × custo do material, em centavos |
| **Último em** | a perda mais recente da linha |

Do maior valor para o menor. O custo é o **atual** do material — o custo médio, ou o custo unitário quando
ainda não há média — e não o da época da perda: o livro não guarda o custo de cada lançamento, então o valor
de um período fechado muda quando chega nota nova (a mesma régua do **Custo por projeto** e da **Sucata —
financeiro**). A quantidade não é somada (cada material tem sua unidade). Ficam fora: as perdas estornadas, a
**sucata** (relatório próprio), os ajustes negativos e os materiais de **clientes**; material inativado conta.
As datas comparam o dia no horário de Brasília. Material inválido no filtro (pela API) é recusado com *"Parâmetro
"material_id" deve ser um número inteiro positivo"*.

### Qualidade por fornecedor

No grupo **Gestão**, visível para todo perfil com acesso ao módulo, com filtros opcionais **Data
início** e **Data fim** (sobre a data do recebimento, dia no horário de Brasília; data inválida devolve a lista
vazia). Uma linha por fornecedor:

| Coluna | O que conta |
|---|---|
| **Fornecedor** | o nome que veio no recebimento mais recente do grupo |
| **Agrupado por** | o que juntou a linha: *"CNPJ ⟨como veio⟩"*, *"Cadastro #⟨número⟩"* ou *"Nome digitado"* |
| **Recebimentos** | quantos recebimentos do fornecedor no período |
| **Itens conferidos (conferência finalizada)** | itens de recebimentos em que alguém clicou **"Finalizar Conferência"** (o recebimento guarda quando isso aconteceu pela primeira vez) |
| **Itens com divergência** / **Com falta** / **Com sobra** | itens conferidos com quantidade recebida diferente da esperada |
| **% divergência** | itens com divergência ÷ itens conferidos × 100 |
| **Inspeções** / **Inspeções com reprovação** | inspeções decididas dos itens do fornecedor, e as que reprovaram alguma quantidade |
| **% rejeição** | inspeções com reprovação ÷ inspeções × 100 |

Como o sistema decide:

- **Conferido é conferência finalizada.** Todo item de recebimento já nasce com a quantidade
  recebida igual à esperada; só o gesto **"Finalizar Conferência"** prova que alguém contou.
  Recebimento apenas salvo, ou aprovado sem passar pela conferência, não tem item conferido.
- **Divergência é uma vez por item**, pelo estado atual da conferência (inclusive o excedente
  autorizado, que conta como sobra); as não conformidades que a divergência abriu não somam de
  novo. **No recebimento de pedido, a esperada é o saldo da linha do pedido:** uma entrega
  parcial combinada com o fornecedor conta como **falta** — a mesma régua do alerta de
  divergência.
- **Rejeição é por inspeção.** Só material crítico passa por inspeção; inspeção antiga sem
  quantidade fica fora. Liberar depois por não conformidade, ou devolver ao fornecedor, **não**
  muda o índice — ele mede a entrega do fornecedor.
- **Os índices contam itens e inspeções, não quantidades** — o mesmo fornecedor entrega em
  unidades diferentes, que não se somam.
- **O fornecedor é agrupado pelo CNPJ do recebimento** (pontos, barra, hífen e espaços não
  importam), senão pelo fornecedor do cadastro, senão pelo nome digitado. A mesma empresa pode
  aparecer em mais de uma linha quando os recebimentos não trazem o mesmo CNPJ — uma nota com
  CNPJ e outra só com o nome, por exemplo; a coluna **Agrupado por** mostra a diferença. Pelo
  nome digitado, letras acentuadas em maiúsculas e minúsculas podem separar o mesmo nome.
- Materiais de clientes ficam fora. Sem item conferido, ou sem inspeção, o índice correspondente
  fica vazio (*—*), não 0.

## 22. Como o sistema calcula

Esta seção é a que permite explicar os números do sistema a terceiros.

### 22.1 Saldo disponível

O material tem **uma** quantidade física e **quatro** retenções. O saldo disponível é a subtração das quatro (a tabela das parcelas está em 6.1):

> **disponível = quantidade física − reservada − bloqueada − em inspeção − em terceiros**

Consequências:

- **É o disponível que autoriza qualquer saída.** Saída, sucata, perda, devolução ao cliente, reserva, envio a terceiro e atendimento de requisição — todos comparam contra o disponível. Recusa típica: *"Saldo insuficiente. Disponível: 40 KG"*; ao reservar: *"Saldo disponível insuficiente: 40"*; ao enviar a terceiro: *"Saldo disponível insuficiente para enviar ao terceiro: 40 KG"*.
- **As portas avulsas descontam também a caixa das requisições.** A saída, a perda, o ajuste para menos sem localização, o bloqueio avulso, a reserva manual, a remessa, o sucateamento e os estornos comparam com o **livre fora da caixa**:

  > **livre fora da caixa = disponível − caixa sem reserva**, em que a caixa sem reserva é a soma, pelos itens de requisição em andamento do material, de `máximo(0, separado − entregue − reserva ativa da requisição para o item)`

  O disponível mostrado nas telas continua sendo o da fórmula acima; a entrega da requisição e as reservas que o sistema cria para requisições comparam com ele. A regra completa e a lista das portas estão em 10.2.
- **As três primeiras retenções não tiram nada do patrimônio nem da contagem.** O material está lá.
- **A quarta tira da contagem**, porque não está lá (13.2).
- **O consumo contra uma reserva não é bloqueado pela própria reserva.** Quem reservou pode consumir: na hora do consumo, a parte reservada que está sendo usada é somada de volta antes da comparação (9.4).

- **Valor do estoque usa a quantidade física, não o disponível** — material reservado, bloqueado ou em inspeção continua sendo patrimônio e continua valendo dinheiro.

### 22.1b Quantidades: seis casas decimais

**Toda quantidade do almoxarifado é guardada com no máximo seis casas decimais.** A régua vale para o módulo inteiro, para qualquer unidade de medida — não há precisão diferente por unidade (UN, KG, M, L contam todas até o milionésimo).

**A quantidade digitada é arredondada a seis casas ao entrar**, em toda movimentação, reserva e requisição. Uma entrada de 1,0000004 grava **1** — no saldo e na linha do livro de movimentações, que passam a dizer o mesmo número; 0,3333333 grava 0,333333. Quantidade com mais de seis casas **não é recusada**, porque conversões de unidade produzem frações legítimas (um terço de caixa); ela é guardada com seis.

**Tudo que o sistema grava sai arredondado a seis casas:** o físico, o reservado, o bloqueado, o em inspeção e o em terceiros do material; o saldo de cada endereço e de cada lote; a reserva e o quanto dela já foi usado; o solicitado, o separado e o entregue de cada item de requisição; o retornado da remessa; o recebido da nota; e o saldo antes e depois de cada linha do livro. Três entradas de 0,7, 0,2 e 0,1 deixam o estoque em **1**; uma baixa de 0,1 sobre 0,3 deixa **0,2**. O disponível (22.1) também é arredondado a seis casas depois da subtração.

**Ao comparar, o pedido igual ao que existe sempre passa — e nunca passa mais do que existe.** Toda verificação de saldo (saída, transferência, reserva, bloqueio e desbloqueio, envio e retorno de terceiro, inspeção, separação, entrega, devolução, estorno) aceita o pedido quando ele é **menor ou igual** ao disponível com uma margem de um bilionésimo (0,000000001) — só o bastante para absorver o resíduo que o computador deixa ao somar decimais. A margem é menor que meia unidade da sexta casa: com 0,2 disponível, uma saída de **0,200001** é recusada:

> *"Saldo insuficiente. Disponível: 0.2 PC"*

e uma reserva de 0,200001, com *"Saldo disponível insuficiente: 0.2"*. As mensagens de recusa mostram sempre o número arredondado, com ponto decimal.

**Quantidade que arredonda a zero** (0,0000004, por exemplo) é tratada como zero, e cada porta dá a recusa de quantidade inválida que já dava:

| Onde | O que aparece |
|---|---|
| Movimentação | *"material_id, tipo e quantidade são obrigatórios"* |
| Reserva | *"Quantidade da reserva deve ser maior que zero"* |
| Item de requisição | *"Dados inválidos — itens.0.quantidade: quantidade deve ser maior que zero"* (o número é a posição do item) |

A exceção é o **Ajuste com localização**, em que zero é um valor legítimo: um ajuste de 0,0000004 num endereço **zera** aquele endereço.

**O reservado não guarda sobra.** Quando a última reserva ativa de um material é liberada ou consumida, o que sobrar no reservado do material abaixo de 0,0001 é zerado — é resíduo de arredondamento de reservas antigas com muitas casas (três reservas de um terço contra um reservado de 1), não material retido.

**Quantidades antigas com resíduo.** Um saldo gravado antes desta regra pode estar guardado como 0,9999999999999999 em vez de 1. Ele **não impede gesto nenhum** — a comparação com margem aceita o pedido de 1 —, mas aparece com muitas casas na tela até a primeira movimentação do material, que regrava o número arredondado. Para limpar de uma vez, ver 23, ponto 5.

### 22.2 Custo médio ponderado

**A fórmula, aplicada a cada entrada com custo informado:**

> **custo médio novo = ( saldo anterior × custo unitário atual + quantidade que entra × custo informado ) ÷ ( saldo anterior + quantidade que entra )**
>
> arredondado a **4 casas decimais**.
>
> Quando o saldo anterior é **zero**, o custo médio passa a ser simplesmente o **custo informado** — não há histórico para ponderar.

Na mesma operação, o **custo unitário** do material passa a valer o custo informado (é o "último custo de compra").

**Exemplo:**

| | Quantidade | Custo unitário | Valor |
|---|---|---|---|
| Saldo anterior | 100 KG | R$ 10,00 | R$ 1.000,00 |
| Entrada | 50 KG | R$ 13,00 | R$ 650,00 |
| **Resultado** | **150 KG** | **R$ 11,00** | **R$ 1.650,00** |

`(100 × 10,00 + 50 × 13,00) ÷ 150 = 1.650 ÷ 150 = 11,00`

**Qual custo o sistema usa quando pergunta "quanto vale uma unidade?":**

> Se o **custo médio** for maior que zero, ele manda. Caso contrário, vale o **custo unitário** do cadastro. Se nenhum dos dois existir, vale zero.

Essa é a leitura usada em **todo** o sistema — dashboard, relatório de posição de estoque, valoração de requisição (8.3), valor da chapa na transformação — de modo que duas telas que respondem à mesma pergunta devolvem o mesmo número.

**O que alimenta o custo:**

| Operação | Alimenta o custo médio? |
|---|---|
| Entrada por **nota fiscal** (Processar Nota), com valor unitário na linha do item | **Sim** |
| Entrada manual pela tela de Movimentações com custo digitado | **Sim** |
| Entrada de resultado de transformação classificado como **peça** | **Sim** (com o custo rateado) |
| Entrada de resultado classificado como **sobra** | **Não** (entra sem custo; não apaga o custo que o material já tinha) |
| **Entrada de retalho** (Sobras e Retalhos → Gerar retalho) | **Não** — sempre sem custo, pela mesma razão da sobra: o projeto já pagou a peça inteira na saída (seção 19) |
| Nota **sem** valor (conserto, amostra, brinde, material de cliente) | **Não** |
| Entrada sem custo informado | **Não** |

**O que NÃO altera o custo:**

| Operação | Efeito no custo |
|---|---|
| **Qualquer saída** (saída, produção, sucata, perda, devolução ao cliente, consumo em terceiro) | **nenhum** |
| **Estorno / cancelamento de movimentação** | **nenhum** |
| Transferência entre prateleiras | nenhum |
| Bloqueio, desbloqueio, quarentena, decisão de inspeção | nenhum |
| Reserva e liberação de reserva | nenhum |

Saída não muda custo médio porque a média ponderada é uma média **de aquisição**: tirar unidades não muda quanto elas custaram. E o estorno não reverte o custo porque uma reversão exata é indefinida depois que outras entradas já entraram no meio — o caminho para acertar um custo errado é **uma nova entrada com o custo certo**, não um estorno.

> **Nota importante para quem apresenta o sistema:** o custo médio é alimentado **daqui para frente**. Materiais que nunca receberam uma entrada com valor mostram o custo unitário do cadastro, que é a informação disponível — não há custo médio inventado.

### 22.3 Rateio de custo na transformação

**A regra:** o valor da chapa consumida é distribuído **por quantidade, entre as peças**; a **sobra entra a custo zero**; o custo do serviço do terceiro **soma** quando informado.

**As fórmulas:**

> **valor total = ( custo unitário da chapa × quantidade consumida ) + custo do serviço**
>
> **custo unitário de cada peça = valor total ÷ soma das quantidades classificadas como PECA** (arredondado a 4 casas)
>
> **custo de cada sobra = 0**

**Exemplo — uma chapa que vira 40 peças mais uma sobra grande:**

Chapa de R$ 1.000,00 consumida por inteiro, sem custo de serviço, resultando em 40 peças iguais e 1 sobra que corresponde a cerca de um terço da chapa.

| Resultado | Classificação | Quantidade | Custo unitário aplicado | Valor |
|---|---|---|---|---|
| Peça cortada | PECA | 40 UN | R$ 25,0000 | R$ 1.000,00 |
| Retalho | SOBRA | 1 UN | R$ 0,0000 | R$ 0,00 |
| **Total** | | | | **R$ 1.000,00** |

`1.000,00 ÷ 40 = 25,00 por peça`

**Por que a sobra entra a zero.** O rateio por quantidade não quebra entre as peças — elas são iguais, e dividir por 40 dá o mesmo resultado que dividir por peso. **Ele quebraria na sobra.** Se o retalho entrasse no divisor como se fosse mais uma linha, seriam 41 linhas e cada uma levaria `1.000,00 ÷ 41 = R$ 24,3902`, ou seja R$ 24,39 tanto para cada peça quanto para o retalho.

Repare que a peça até ficaria **um pouco mais barata** (R$ 24,39 contra R$ 25,00) — o problema não é o tamanho da diferença, é o que a conta **afirma**: que **uma unidade de retalho vale o mesmo que uma peça pronta**. No mundo real isso é falso. Sobra de corte não vale, por unidade, o que vale uma peça acabada — vale menos, e o quanto menos depende do formato e da massa daquele pedaço.

E não há como medir esse "quanto menos" dentro do sistema, porque **peso unitário é campo opcional** no cadastro: sem ele, qualquer valor entre zero e R$ 24,39 seria um número arbitrado pelo sistema em cima de um pedaço cuja utilidade futura ninguém conhece. Por isso **zero é a escolha conservadora**, e ela tem três consequências boas:

1. **o patrimônio nunca infla** — nenhum valor é atribuído a um pedaço que talvez nunca seja usado;
2. **o total sempre fecha** — as 40 peças a R$ 25,00 somam exatamente os R$ 1.000,00 que saíram da chapa, sem sobra de valor para explicar;
3. **se a sobra for vendida como sucata um dia, ela aparece como ganho** — nunca como uma perda inventada contra um custo que o sistema tinha atribuído sozinho.

**O custo do serviço do terceiro** é opcional e é o **valor total da nota daquela transformação**. Se informado, soma ao valor a ratear — *"a peça não é peça sem o corte"*. Se em branco, não entra: o sistema **não estima**. No mesmo exemplo, com R$ 200,00 de serviço:

`(1.000,00 + 200,00) ÷ 40 = R$ 30,00 por peça`; sobra continua em R$ 0,00; total R$ 1.200,00.

**A garantia: o valor que sai é igual ao valor que entra.**

> **soma de ( quantidade × custo unitário aplicado ) de todas as linhas = valor total**

O sistema calcula essa soma e a compara com o valor total a cada transformação, tolerando apenas o arredondamento de 4 casas. A diferença tem nome — **resíduo** — e, quando existe, é registrada na justificativa do movimento de baixa da chapa, visível no livro de movimentações.

**Dois casos de fronteira, tratados de propósito:**

| Caso | O que o sistema faz |
|---|---|
| **Nenhuma peça, só sobra** | permitido. Não há divisor, todas as linhas ficam a custo zero e o valor **evapora** — registrado na justificativa como "R$ 1.000 sem destino (nenhuma peca no resultado — so sobra)". A chapa que voltou só como retalho é exatamente o caso em que o valor foi consumido pelo processo; inflar o retalho para "fechar a conta" seria inventar patrimônio |
| **Chapa sem custo cadastrado** | permitido e silencioso. Material sem custo é caso real; a transformação roda com custo zero, que é a **verdade**, e não com um custo estimado |

E o rateio roda **antes** de qualquer efeito: classificação inválida ou quantidade zerada recusam a transformação inteira antes de a chapa ser baixada — *"Quantidade do resultado deve ser maior que zero (material 88: 0)"*, *"Classificacao invalida no resultado do material 88: X. Validas: PECA, SOBRA"*.

### 22.4 Rendimento

**A fórmula:**

> **peso que saiu = peso unitário da chapa × quantidade consumida**
>
> **peso que voltou = soma de ( quantidade de cada resultado × peso unitário daquele material )**
>
> **rendimento % = ( peso que voltou ÷ peso que saiu ) × 100** — apresentado com **2 casas decimais**

Note que **peças e sobras entram os dois** no peso que voltou: o rendimento mede massa recuperada, e retalho é massa recuperada.

**Exemplo:** chapa de 80 kg consumida por inteiro; voltaram 40 peças de 1,5 kg (60 kg) e uma sobra de 15 kg.

`(60 + 15) ÷ 80 × 100 = 93,75%` — o que não fechou (5 kg) virou cavaco no corte.

**Condição para ser calculável:** todos os materiais envolvidos — a chapa e cada resultado — precisam ter **peso unitário cadastrado e maior que zero**. Faltando qualquer um, o sistema devolve "não calculável" **nomeando os materiais que faltam**, e a transformação segue gravada normalmente.

**Peso zero conta como não cadastrado** — peso zero não existe fisicamente, e tratá-lo como válido daria "rendimento 0%" com cara de resultado.

**Rendimento acima de 100% é calculado e mostrado, não recusado.** Ver "116%" na tela é o que faz alguém ir conferir o cadastro de peso; recusar esconderia a divergência. O rendimento nunca é validado contra um mínimo e nunca impede a operação.


### 22.5 O dia e a hora de um registro

O sistema guarda o instante de cada registro no horário universal (três horas à frente de Brasília) e o mostra e conta assim:

- **A hora mostrada** nas Movimentações (lista e estorno), no Extrato do material, no Dashboard (últimas movimentações e requisições
  abertas), nos Recebimentos, nas Requisições, na Auditoria e nas Notificações é a de **Brasília**.
- **O dia** de um registro é o de Brasília no filtro *De*/*Até* da lista de **Movimentações** e em toda a **Fábrica** (seção da Fábrica,
  acima): uma movimentação ou um apontamento às 22h30 de 19/10 entra no dia 19.
- Um registro que guarda **só a data** (a presença, o prazo de uma ordem de produção) é comparado com o *hoje* de Brasília.
- **Os relatórios do Almoxarifado** (seção 21d: *Consumo por O.S.*, *Histórico de movimentações*, *Ajustes por motivo*, *Perdas por
  motivo*, *Materiais mais consumidos*, *Consumo por período*, *Sucata (financeiro)* — o lançamento e a venda —, *Custo por projeto*,
  *Qualidade de fornecedores*), a planilha exportada, o indicador *Requisições no prazo* e o **Dashboard** (*Movimentações Hoje*, o gráfico
  dos últimos 7 dias e o período dos quadros de consumo) também contam o dia de **Brasília**: a lista das Movimentações e o *Histórico de
  movimentações* dão as mesmas linhas para o mesmo período.
- **As reservas e os alertas:** a expiração (9.7), a validade calculada e os alertas *Reserva parada* e *Requisição atrasada* comparam a
  data com o *hoje* de Brasília.
- **Os dias em espera** das Inspeções pendentes (*"hoje"*, *"há N dias"*) contam da hora real do recebimento, em blocos de 24 horas: *"há 1
  dia"* a partir de 24 h, *"hoje"* antes — o recebimento de ontem às 10h, visto hoje às 9h, ainda mostra *"hoje"*.
- **As datas sem hora do Almoxarifado** — o vencimento do empréstimo e a validade da calibração das ferramentas (seção 21), a validade do
  lote (seção 4), o prazo da remessa a terceiro (seção 17) e o vencimento padrão da conta a pagar gerada pelo recebimento — comparam com o
  *hoje* de Brasília: o que vence hoje só fica vencido no dia seguinte. As chaves dos avisos mensais e semanais (21c-bis) usam o mês e a
  semana de Brasília.
- **Fora do Almoxarifado, Frotas e o Financeiro** também contam o dia de Brasília: em **Frotas**, os alertas de documento (vencimento até
  hoje + os dias de antecedência do documento, 30 se não informado), de CNH (até hoje + 30, só motorista ativo), de revisão (até hoje + 15, ou
  o km atual a 500 km da revisão) e de multa pendente (até hoje + 15), o consumo baixo (a média dos abastecimentos desde hoje − 60 abaixo de
  70% do esperado), a lista de documentos *vencendo* e os cartões *Combustível no mês*, *Checklists hoje* e *Manutenção vencida* (revisão
  marcada para antes de hoje, ou o km já alcançado). Os **dias restantes** de cada alerta são a data menos hoje, em dias de calendário (hoje =
  *"0 dia(s) restantes"*; ontem = *"Vencido há 1 dia(s)"*), e a cor sai deles: documento vencido é crítico, até 7 dias é alto, acima disso
  médio; CNH vencida é crítica, senão alta; revisão vencida (ou com o km alcançado) é crítica, senão média. Os formulários *Nova Manutenção*,
  *Novo Abastecimento* e *Novo Checklist* abrem com a data de hoje. No **Financeiro**, as *vencidas* dos cartões *Contas a receber* e *Contas
  a pagar* do painel são as pendentes ou parciais com vencimento **antes** de hoje; a receita do gráfico soma as recebidas e as pendentes com
  vencimento até hoje; o *Período* *Este Mês*, *Este Trimestre* e *Este Ano* das listas começa no dia 1 do mês, do trimestre e do ano de
  Brasília; e as datas (vencimento, pagamento, recebimento, fluxo de caixa) aparecem no dia gravado, na tela e na planilha.
- **No Comercial,** o lembrete e a validade da proposta são datas sem hora e contam o *hoje* de Brasília:
  - no **sino** do painel do Comercial, o lembrete de antes de hoje sai *Vencido*, o de hoje sai *Hoje* (os dois contam no número vermelho)
    e os de amanhã até hoje + 7 saem *Próximos 7 dias*; os de depois não aparecem. A lista vem na ordem da data;
  - nas **Atividades**, o lembrete até hoje tem prioridade *ALTA* e os outros *MEDIA*; na tabela de lembretes do painel, o lembrete até hoje
    (inclusive o de hoje) sai *⚠️ Vencido*, os outros *✓ OK*;
  - a **Previsão de Fechamento** (painel do Comercial, aba Vendas) mostra até 20 propostas *enviadas* com validade a partir de hoje, na
    ordem da validade; os *"N dias restantes"* são a validade menos hoje, em dias de calendário (hoje = 0), e o selo é *Urgente* até 7 dias,
    *Atenção* até 15 e *Normal* acima. A probabilidade é a gravada na proposta; sem ela, 80% (até 7 dias), 60% (até 15) ou 40%;
  - as datas que a proposta grava sozinha são as de hoje: a *Data de fechamento* preenchida ao marcar a proposta como *Aprovada (ganha)* ou
    *Perdida / Rejeitada* (no formulário, ao salvar sem data e no *Aceitar*); a validade do **Gerar proposta** (hoje + os dias de *Validade
    (dias)*: o número é lido até a primeira casa não numérica — *7,9* vale 7 —, zero ou texto sem número valem 15, o campo vazio deixa a proposta sem validade, e mais de 36 500 dias valem
    15); e a data da atividade *Aprovação de Desconto* do aprovador;
  - a **Data de Emissão** impressa na capa do documento da proposta (preview e PDF) é o dia, em Brasília, em que a proposta foi criada — a
    proposta criada às 22h sai com a data desse dia, em qualquer reimpressão. A validade não é impressa no documento;
  - as telas mostram o lembrete e a validade no dia gravado (o sino, as Atividades — cartão, janela do lembrete e calendário, onde o lembrete
    fica no dia dele às 9h —, a tabela de lembretes, a previsão), o mês certo no gráfico *Tendências Mensais*, e a *Criada em*, a *Enviada em*
    e os históricos da proposta na hora de Brasília. Um lembrete com data ilegível aparece *-*, vai para o fim da lista e não entra no
    calendário;
  - os **relatórios por mês** contam o dia e o mês de Brasília em que a proposta foi criada: a *Evolução de Propostas (Últimos 6 Meses)*
    dos **Relatórios** agrupa pelo mês de criação as propostas criadas a partir do mesmo dia de 6 meses atrás (a primeira barra é parcial);
    *Clientes que Precisam de Visita* lista os clientes ativos sem proposta (*Última Proposta*: *Nunca*) ou cuja última proposta foi
    criada **antes** de hoje − 90 dias (até 20, os de mais propostas primeiro); nas **Visitas Técnicas**, a regra recomendada *"Cliente teve
    propostas nos últimos 90 dias"* passa quando o cliente tem proposta criada **a partir** de hoje − 90 dias (ela pesa na pontuação e,
    com ela, na prioridade *Alta*/*Média*/*Baixa*); e o gráfico *Tendências Mensais* do painel agrupa pelo mês de criação os últimos 12
    meses. A proposta criada às 22h do último dia do mês conta nesse mês. A *Última Proposta* aparece no dia de Brasília (ilegível: *-*);
  - o **filtro do painel** (*Filtros* → *De*/*Até*) compara com o dia de Brasília em que a proposta foi criada, os dois dias incluídos; os
    atalhos preenchem *Até* com hoje (o dia do computador) e *De* com o dia 1 do mês (*Este mês*), o dia 1 de dois meses antes (*Últimos 3
    meses*) ou 1º de janeiro (*Este ano*). Os gráficos *Tendências Mensais* e a aba *Vendas* não usam o filtro;
  - o marcador `{{proposal.date}}`, escrito numa cláusula da proposta, sai com a mesma data da *Data de Emissão* da capa, em
    *DD/MM/AAAA*. O preview editável mostra a cláusula já com a data no lugar do marcador; ao **Salvar**, o marcador continua gravado na
    cláusula enquanto o usuário não mexer no valor impresso (vale para qualquer marcador `{{…}}`, no título e no texto): editar outra
    cláusula não regrava a do marcador; editar outro trecho da própria cláusula grava o texto novo com o marcador; reescrever ou apagar o
    valor impresso grava o que foi digitado, sem o marcador. Continuam gravando o valor escrito: o marcador de bloco (`{{#if …}}`,
    `{{#each …}}`) numa cláusula editada; o valor que fica entre duas edições separadas da mesma cláusula; dois valores lado a lado que se
    confundem com o texto vizinho; e, na cláusula de um parágrafo só que o preview divide entre páginas, o valor entre a edição e o ponto da
    divisão;
  - os arquivos baixados (o PDF dos Relatórios e o PNG de um gráfico ampliado) levam no nome a data de hoje, do computador.
  - em **Custos de Viagem**, a regra recomendada *Atividade Recente* (ao escolher o cliente) conta os dias de calendário de Brasília entre
    hoje e o dia em que a última proposta **ativa** do cliente foi criada: com **90 ou menos** ela aparece atendida, com *"Última proposta há N
    dias"* (hoje = 0). É a mesma régua da regra *"Cliente teve propostas nos últimos 90 dias"* das **Visitas Técnicas** — para o mesmo
    cliente as duas concordam. Uma proposta com data de criação ilegível não conta. A regra não bloqueia o registro.
- **A hora de criação no núcleo, em Custos de Viagem e nas Solicitações de Compra** aparece na hora de **Brasília**, no formato de cada tela:
  o *Cadastrado em* da planilha de **Clientes** e da lista e da planilha de **Usuários** (*DD/MM/AAAA*); a *Data/Hora* da tabela e da
  planilha dos **Logs** (*DD/MM/AAAA, HH:MM:SS*); em **Custos de Viagem**, a *Autorização #n* (no **Editar**, *DD/MM/AAAA, HH:MM*), o
  *Enviado por … em* dos **Comprovantes** e a *Alteração #n* do **Histórico** (*DD/MM/AAAA, HH:MM:SS*); a *Data* das **Minhas Solicitações de
  Compra** (*DD/MM/AAAA, HH:MM:SS*); e a data da última alteração de cada modelo em *Templates Salvos* (editor do modelo da proposta,
  **Carregar Template**). O registro sem data aparece *—* na tela e vazio na planilha; um valor que não é data aparece como foi gravado.
  A coluna *Data* da lista de **Custos de Viagem** mostra o dia da viagem como foi cadastrado — o mesmo dia em que o filtro *Data
  Início*/*Data Fim* a encontra.
- **O filtro *Data início*/*Data fim* dos Logs** (Administração → Logs) escolhe os registros pelo dia de **Brasília** em que aconteceram, os
  dois dias incluídos: o registro das 22h30 de 20/10 entra no filtro de 20/10.
- **As Aprovações, as Ordens de Serviço e as Tarefas** mostram as datas no calendário e no relógio de **Brasília**:
  - em **Comercial → Aprovações**, a *Data* da lista, a *Data da Solicitação* do detalhe e a data da decisão (*Aprovado Por … em …*, *Data da
    Rejeição*) são a hora de Brasília, em *DD/MM/AAAA às HH:MM*; sem data, *-*; um valor que não é data aparece como foi gravado;
  - a *Data Abertura* e a *Data Prevista* da OS aparecem no dia cadastrado (*DD/MM/AAAA*) no cartão das **Ordens de Serviço** do Comercial e no
    **Ver Detalhes**, na lista de **Fábrica → Ordens de Serviço**, na prévia ao criar a OS (**Ver Preview**) e no cartão do **Quadro de
    Produção**; sem data (ou com um valor que não é data), *-*. Na aba **Propostas Aprovadas**, a *Data Aprovação* é o dia de Brasília da
    última alteração da proposta;
  - uma OS é **vencida** quando a *Data Prevista* é **anterior a hoje** (o dia de Brasília) e a OS não está concluída: no dia previsto ela
    ainda está no prazo; no dia seguinte, vence. É a mesma régua do cartão *Vencidas*, do filtro **Vencidas** e do ⚠️ com o destaque do
    cartão. A OS sem data prevista nunca é vencida; a cancelada com a data passada conta como vencida;
  - o **PDF da OS** imprime a abertura no dia cadastrado; a *DATA DE ENTREGA PREVISTA* é a *Data Entrega* do formulário da OS e, se ela estiver
    em branco, a *Data Prevista*; a data do rodapé de conferência é a *Data Conferência* do formulário e, se ela estiver em branco, o dia de
    Brasília em que o PDF foi gerado. O rodapé leva também o *Conferente (Nome Legível)* e o *Responsável (Assinatura)* como foram digitados,
    e o topo, a *Revisão* e o *Vendedor*. O PDF já guardado de uma OS mostra o que estava salvo quando foi gerado (**Gerar PDF** gera de novo);
  - nas **Tarefas**, o prazo do cartão aparece no dia cadastrado (o mesmo do campo *Prazo* ao abrir a tarefa); *Criada* (no cartão) e *Criada
    em* (ao abrir) são o dia e a hora de Brasília em que a tarefa foi criada, e *Resolvida* a hora em que foi concluída.
- **O formulário da OS na Fábrica** (**Fábrica → Ordens de Serviço**, **Editar** e **Nova OS**) grava tudo o que mostra: os campos básicos
  (número, revisão, cliente, projeto, tipo, prioridade, status, abertura, prevista, responsável, valor, descrição, observações), as datas de
  *Entrada Pedido*, *Entrega*, *Ordem Produção* e *Conferência*, o vendedor e o orçamento aprovado, o contrato e o pedido (frete, montagem, nível
  de necessidade, equipamento, quantidade), os dados do equipamento, as documentações marcadas, as configurações, a inspeção e o teste final
  (aprovado/reprovado, conferente, assinatura). Ao reabrir, os campos voltam como foram salvos. Os textos desses campos ficam como foram
  digitados; tipo, prioridade, descrição e observações são gravados em MAIÚSCULAS. Um campo de texto deixado em branco volta, ao reabrir, com o
  valor padrão da tela (*Revisão* 00, *Frete* EXW, *Montagem* Inclusa, *Nível Necessidade* Normal, *Equipamento* PADRÃO, *Área de Instalação*
  Segura) e é salvo assim no próximo **Salvar**. A OS criada pelo Comercial (a partir da proposta aprovada) só grava os campos básicos; os
  outros ficam em branco (quantidade 1) até alguém salvar o formulário da Fábrica. Uma gravação que não traz um desses campos (a do Comercial,
  ou uma integração) não o apaga. Um valor inválido — vindo de uma integração, ou uma data com ano antes de 1900 digitada no calendário (ex.: *01/05/0202*) — é recusado,
  a tela mostra a mensagem e nada da OS é salvo: *"Data de entrega inválida. Use
  uma data no formato AAAA-MM-DD."* (e *"Data de entrada do pedido inválida. …"*, *"Data da ordem de produção inválida. …"*, *"Data da
  conferência inválida. …"* — só vale um dia que existe no calendário, de 1900 em diante, sem hora), *"Quantidade inválida. Use um número inteiro maior que
  zero."*, *"Teste final inválido. Use verdadeiro ou falso."*, *"Documentações inválidas. Envie um objeto JSON."*, *"Configurações do
  equipamento inválidas. Envie um objeto JSON."* e *"Checklist de inspeção inválido. Envie um objeto JSON."*.
- **A tela de detalhes da OS** (**Ver Detalhes** nas **Ordens de Serviço** do Comercial, **Ver OS** nas **Propostas Aprovadas**) mostra as
  especificações técnicas de cada item: as gravadas no item da OS valem sobre as do cadastro do produto. Clicando num valor, ele pode ser
  alterado; o **SALVAR ALTERAÇÕES** grava, de cada item alterado, o conjunto de especificações que a tela mostra para ele, e é esse conjunto que
  aparece ao reabrir e que o PDF gerado depois imprime (no lugar das do produto). Sem nada alterado, a tela diz *"Nenhuma alteração para
  salvar."* e nada é enviado. Se outra pessoa salvou o mesmo item depois que a tela foi aberta, nada é gravado e aparece *"O item foi alterado ao
  mesmo tempo por outra pessoa. Recarregue a tela e salve de novo."*; se as observações do item não estão no formato que guarda as
  especificações, *"As observações deste item não estão no formato esperado; as especificações não foram salvas."*. Os itens são salvos um a
  um: na primeira recusa a tela para, mostra a frase, e o item recusado e os seguintes continuam por salvar; enquanto salva, os valores não abrem para edição. O **GERAR PDF** sai do que está salvo: com uma alteração ainda não salva, ele não gera e avisa *"Há alterações não salvas nas especificações: clique em SALVAR ALTERAÇÕES antes de gerar o PDF."*. Um valor deixado em branco some da
  tabela e, salvo assim, não aparece mais nem na tela nem no PDF. Quando a OS não tem itens próprios (os itens vêm só da proposta), as
  especificações aparecem só para consulta, sem o botão de salvar, com a frase *"Os itens desta OS vêm da proposta: as especificações são só
  para consulta."*; se a leitura dos itens da OS falhar, a frase é *"Não foi possível carregar os itens desta OS: as especificações abaixo são as da proposta, só para consulta. Recarregue a tela para editar."*
- **O Chat, Compras e o Almoxarifado** mostram a data e a hora de **Brasília**, no formato de cada lugar:
  - no **Chat**, a hora de cada mensagem é a do relógio (*HH:MM*) para a de hoje, *Ontem* para a de ontem e a data (*DD/MM/AA*) para as
    anteriores; o separador entre os dias diz *Hoje*, *Ontem* ou a data (*DD/MM/AAAA*); na lista de conversas, ao lado do nome, a hora (hoje),
    *Ontem* ou a data (*DD/MM*). A mensagem que chega enquanto a conversa está aberta e as antigas carregadas ao rolar seguem a mesma régua. Uma
    mensagem com a data ilegível aparece sem hora e sem separador, e a seguinte compara o dia com a última mensagem legível antes dela;
  - em **Compras**, o *Salva em* da planilha do fornecedor (na página do fornecedor e no **Visualizar**) é a hora de Brasília em que ela foi
    salva (*DD/MM/AAAA, HH:MM:SS*); a coluna *Cadastrado em* do Excel de fornecedores é o dia de Brasília do cadastro (sem data, *-*; um valor
    que não é data aparece como foi gravado). As outras datas de Compras (pedido, previsão de entrega, cotação, validade) mostram o dia gravado;
  - no **Almoxarifado**, o *(anexado em …)* do certificado do lote (seção 4.6) e a data de cada anexo de documento são o dia de Brasília
    (*DD/MM/AAAA*; um valor que não é data aparece como foi gravado; o anexo sem data não mostra data); a *Retirada* dos empréstimos de
    ferramenta (seção 21) é o dia de Brasília, em *AAAA-MM-DD*;
  - o *Gerado em* do **documento de remessa** (seção 17.2) e do **PDF de posição do cliente** (seção 16.9) é o dia do computador de quem gera o
    PDF — os dois são montados no navegador; o *Prazo previsto* da remessa é o dia cadastrado.
- **Ainda pelo horário universal** (a data pode sair um dia adiantada das 21h à meia-noite): os indicadores do painel antigo do Operacional
  (OEE, manutenção e inspeções do dia), que nenhum menu abre.
- O deslocamento usado é o atual do horário de Brasília (três horas, sem horário de verão).

### 22.6 A lista mostra o último filtro pedido

Nas listas que buscam no servidor a cada troca de filtro — no Almoxarifado, Movimentações, Requisições, Recebimentos, Reservas, Inspeções
(pendentes e histórico), Não conformidades, Materiais e o Dashboard ao trocar o período; e as listas da Fábrica —, só a resposta do
**último** pedido muda a tela: a de um filtro anterior que chegue depois, o aviso de erro dela e o fim do *carregando* dela são ignorados.
Nos **Relatórios** (seção 21d), clicar em outro relatório com uma consulta em andamento descarta a consulta: o relatório novo abre vazio, com
**Consultar** liberado, e **Exportar XLSX** exporta o relatório aberto com os filtros da última consulta dele (o nome do arquivo leva a data
de hoje).

### 22.7 Salvar ou excluir um cadastro do Comercial que não existe mais

No Comercial, salvar, desativar ou excluir um registro que não existe mais (apagado por outra pessoa enquanto a tela estava aberta, ou um
endereço com um número que não existe) não grava nada e diz por quê: *"Cliente não encontrado"* (salvar ou desativar um cliente),
*"Oportunidade não encontrada"* (salvar ou excluir uma oportunidade) e *"Atividade não encontrada"* (salvar ou excluir uma atividade). No
**Editar** do cliente a frase aparece num alerta e o formulário fica aberto; ao desativar pela lista de clientes aparece *"Erro ao desativar
cliente"*, e no calendário de **Atividades** *"Erro ao atualizar atividade. Tente novamente."* ou *"Erro ao excluir atividade. Tente
novamente."*. A razão social e o título vazios são recusados antes (*"Razão social é obrigatória"*, *"Título é obrigatório"*). Desativar um
cliente que já está inativo continua aceito. O **lembrete de proposta** que aparece no calendário de Atividades não é uma atividade: o
clique nele abre só a janela do lembrete (**Visualizar Proposta** e **Remover Lembrete**), não a de editar atividade — o lembrete se muda na
própria proposta. Uma atividade criada com o tipo *Lembrete* é uma atividade e abre a janela de editar como as outras.

---

## 23. Cuidados na operação

Cinco pontos que valem para o dia a dia e que não se deduzem das telas. Nenhum deles impede o trabalho — todos dizem **por qual caminho** fazer.

**1. A conferência de estoque é a ferramenta da contagem física — use-a para isso.** A
homologação de uma conferência com ajustes vira uma movimentação de verdade no livro: o saldo do
material recebe a quantidade contada (mais o que estiver em poder de terceiros, que nunca é
contável fisicamente — 13.2), com autor, justificativa e data registrados, e a divergência fica
no histórico. É exatamente o que uma contagem de galpão precisa: você conta a prateleira, o
sistema aplica e audita.

**2. Para acertar o saldo de um material de cliente, use o Ajuste da tela de Movimentações — ou a conferência de inventário, que agora exige a mesma autorização.** A permissão especial (restrita a Administrador, descrita em 16.8) é verificada nos dois caminhos, com o registro de auditoria nomeando o cliente proprietário. Correção de saldo de material que pertence a um cliente é o número que ele vai conferir e cobrar: faça-a por um caminho que peça essa autorização e deixe esse rastro.

**3. Não intercale, no mesmo material, homologação de inventário e contagem por localização.** A homologação escreve o total do material; a contagem por prateleira recalcula o total a partir da soma das posições. Se você homologar uma conferência e, em seguida, fizer uma contagem por localização naquele mesmo material, o total passa a vir das posições — e o número homologado é substituído. Escolha um dos dois caminhos por material: ou o total vem da conferência, ou vem da soma das prateleiras.

**4. Um ajuste que deixaria alguma retenção maior que o total é recusado — exceto quando o ajuste é escopado a uma localização específica.** Para o ajuste do material inteiro (o caminho que a tela de Movimentações usa sem escolher uma prateleira, e o caminho que toda conferência de inventário usa), o sistema **recusa** e diz qual retenção pesa e o mínimo aceitável (13.5) — reservado, bloqueado, em inspeção e em poder de terceiros continuam protegidos automaticamente, e, no ajuste que reduz o total, também o material separado na caixa de requisições (10.2). **A única exceção é o ajuste escopado a uma localização/prateleira específica**: ali o total só é conhecido depois de somar todas as posições, e essa combinação não tem a mesma guarda — nem das retenções, nem da caixa: um ajuste com localização pode deixar o total abaixo do que está separado para uma requisição, e a entrega dela passa a ser limitada pelo que sobrou (7.5). Quando isso acontece com material separado sem reserva, a gravação vem com um aviso que diz quanto está separado, para qual requisição, e o caminho (10.2). Do mesmo modo, um material com 8 unidades bloqueadas cujo total, ajustado por localização, cai para 1, ainda fica com a retenção maior que o total, e o disponível calculado (6.1) vira negativo sem aviso. Para esse caso específico, a ordem correta continua sendo soltar a retenção primeiro:

| Retenção a soltar | Caminho próprio |
|---|---|
| **Reservado** | liberar a reserva na tela de Reservas (9.6) |
| **Bloqueado** | Desbloquear Material, na tela de Inspeções (15.3) |
| **Em inspeção** | decidir a inspeção — aprovar ou reprovar (15.2) |
| **Em poder de terceiros** | receber o retorno, encerrar com destino ou cancelar a remessa (17.5 a 17.7) |

Com as retenções resolvidas, o ajuste por localização também fica seguro e o disponível volta a fechar.

**5. Quantidades antigas com muitas casas (0,9999999999999999 no lugar de 1) se limpam com a rotina de normalização — que é opcional e é o administrador quem manda rodar.** Elas não prendem gesto nenhum (22.1b) e cada material se limpa sozinho na primeira movimentação; a rotina serve para limpar de uma vez o que está parado. O suporte tem uma **consulta de conferência** que lista cada quantidade guardada com resíduo — material, endereço, reserva, item de requisição, remessa e nota —, com o valor de hoje. A **rotina de normalização que o suporte roda**:

- **por padrão só lista** — mostra, por tipo de quantidade, quantos registros mudariam e de que valor para que valor, e **não grava nada**; só grava quando o administrador manda **aplicar**;
- roda **com o servidor parado**, como qualquer escrita direta no banco, e grava tudo ou nada;
- **arredonda a seis casas** cada quantidade com resíduo;
- onde o total do material **batia** com a soma dos seus endereços (ou o reservado com a soma das reservas ativas), **recalcula o total a partir deles**, para que continuem batendo depois do arredondamento — três endereços de um terço viram 0,333333 cada e o total vira **0,999999**, não 1; onde o total **já não batia** antes, só arredonda (a divergência é outro problema e não é apagada calada — ela continua para o inventário);
- **não reescreve o livro de movimentações** — o histórico guarda os números como foram registrados;
- rodar de novo não muda nada.

Um caso raro fica de fora da margem e só a rotina resolve: um saldo antigo guardado exatamente no meio da sétima casa (0,0010995, por exemplo) aceita a saída de 0,0011 e deixa o estoque em **−0,000001**. Rodar a rotina antes de movimentar esse material evita (ela grava 0,0011); se já aconteceu, um Ajuste corrige o −0,000001.

---

## 24. Onde pedir ajuda e o que este documento não cobre

**Quando o sistema recusa alguma coisa, leia a mensagem inteira antes de procurar ajuda.** Este módulo foi construído para que a recusa diga três coisas: o que faltou, com que números, e **por qual caminho** resolver — qual tela abrir, qual perfil pedir, qual documento informar. Boa parte das dúvidas se resolve na própria frase.

**Se o problema for de permissão**, a mensagem informa qual é o seu perfil e qual ação faltou; quem resolve é um usuário com perfil **Administrador** do módulo, em Configurações → aba "Perfis de Acesso" (5.6).

**Se o problema for de dado**, o extrato do material (6.9) e o livro de movimentações mostram a história completa do item — quem lançou, quando, com que motivo, e qual era o saldo antes e depois. Toda operação relevante fica registrada (5.7).

**Este documento não cobre:**

- **instalação, atualização e configuração de servidor** do sistema — nada aqui trata de ambiente, acesso à rede, cópias de segurança ou implantação. Isso inclui a tela **Configurações do Sistema** do CRM (empresa, servidor de e-mail, backup), que é do sistema inteiro e não do Almoxarifado: as configurações **do módulo** ficam em Almoxarifado → Configurações, e são essas que este manual descreve. **Uma ressalva sobre a aba Backup dessa tela do sistema, porque a aparência engana:** dos três campos dela, apenas **"Manter Backups (dias)"** tem efeito — ele define por quantos dias as cópias do banco são guardadas, com um mínimo de 3 e um máximo de 10 cópias mantidas, e um valor vazio ou inválido cai no padrão de 30 dias em vez de apagar tudo. **"Backup Automático" e "Frequência" não fazem nada**: não existe agendamento no servidor, e marcá-los como "Ativado / Diário" não cria uma rotina diária. As cópias são feitas **quando o servidor é iniciado** e quando alguém baixa o backup pela tela;
- **o funcionamento interno dos outros módulos** com os quais o Almoxarifado conversa (Compras, Contas a Pagar, Ordens de Serviço, Projetos, Clientes). Este manual descreve apenas o que o Almoxarifado faz com essa informação: o pedido de compra que alimenta um recebimento, a conta a pagar gerada ao processar a nota, a OS ou o projeto que dá destino a uma saída;
- **o que ainda não existe no sistema.** O manual descreve o comportamento de hoje. Se uma função que você espera não está descrita aqui, o mais provável é que ela ainda não exista — e não que exista escondida numa tela. Quando uma decisão de escopo é deliberada, o texto diz isso explicitamente ("não é modelado", "não bloqueia", "é registro de cadastro").
