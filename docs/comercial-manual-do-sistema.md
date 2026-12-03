# Comercial — manual do sistema

Como o Comercial funciona hoje, para quem opera ou apresenta o sistema. Organizado pelo que a pessoa faz.

---

## Industrialização por encomenda

O cliente compra o material no nome dele e manda entregar na GMP para ser industrializado. Cada encomenda é uma **ordem de
industrialização** (código `IND-AAAA-NNNN`), aberta em **Comercial → Industrialização**. Quem não tem acesso ao Comercial não abre a tela nem
recebe os dados.

### Abrir a ordem

**Nova ordem** pede o cliente (obrigatório), uma descrição e, se já se souber, o valor do pedido, a entrada recebida (com a data) e se o
material comprado pelo cliente **abate do pedido**. Sem cliente: *"Escolha o cliente."* Valor que não é número: *"Valor inválido: use números
(ex.: 1234,56)."* A ordem nasce *Aberta* e passa a *Em andamento* quando recebe o primeiro arquivo.

### Subir notas e propostas

Na aba **Documentos**, arrastam-se os arquivos ou clica-se para escolher: até **100 por envio**, até **25 MB cada**. O sistema descobre o que
é cada arquivo **pelo conteúdo**, não pelo nome:

- **XML de NF-e** — lido inteiro: cabeçalho, itens, totais, chave de acesso, informações complementares e local de entrega.
- **PDF com texto** — se tem chave de acesso ou a palavra DANFE, é **nota**; senão, é **proposta** de fornecedor. Se o XML da mesma chave já
  foi lido, o PDF fica só como cópia (*"Nota já lida pelo XML; o PDF fica como cópia."*). Se o XML chega depois, ele substitui a nota lida do
  PDF e mantém os vínculos que alguém já confirmou.
- **PDF escaneado ou foto** — com a leitura automática ligada no servidor, é lido e vai **sempre** para a revisão. Sem ela: *"Documento
  escaneado: sem leitura automática configurada. Lance a nota ou o orçamento à mão."* (botões *Lançar nota* e *Lançar orçamento* na linha do
  arquivo).
- Outro formato: *"Formato não reconhecido (use XML de NF-e, PDF ou imagem)."*

Os arquivos são lidos **um de cada vez**, em segundo plano; a tela acompanha sozinha. Recusas: o mesmo arquivo na mesma ordem — *"Este
arquivo já está nesta ordem."*; nota que já está em outra ordem — *"Esta nota já está na ordem IND-…."*; mais de 100 — *"Envie no máximo 100
arquivos por vez."*; acima de 25 MB — *"Arquivo grande demais (máximo 25 MB)."*

### Como a nota é conferida

Toda nota passa por estas contas. **O total da nota nunca é recalculado** — vale o do documento; a conta só aponta a divergência.

| Conta | Tolerância | Mensagem quando não fecha |
|---|---|---|
| Soma dos itens = total dos produtos | R$ 0,02 | *"A soma dos itens (R$ …) não bate com o total dos produtos (R$ …)."* |
| Produtos − desconto + ST + FCP-ST + frete + seguro + outras + II + IPI = total da nota | R$ 0,02 | *"Produtos − desconto + impostos + frete + outras dá R$ …, mas o total da nota é R$ …."* |
| Quantidade × unitário = valor do item (com todas as casas do unitário) | R$ 0,02 | *"Item N: quantidade × unitário dá R$ …, o item diz R$ …."* |
| Chave de acesso com 44 dígitos e dígito verificador correto | — | *"Chave de acesso inválida (dígito verificador não confere)."* |

Avisos que não reprovam: fornecedor sem cadastro no Compras (*"Fornecedor (CNPJ …) ainda não está cadastrado no Compras."*) e, em nota de
venda, destinatário diferente do cliente da ordem (*"O destinatário (…) não é o cliente da ordem — confira se é por conta e ordem."*).

### Venda, devolução, remessa

O **tipo** sai do CFOP dos itens (o que aparece mais vezes):

- **Venda** — CFOP 51xx, 54xx, 61xx e 64xx que não sejam de devolução nem de remessa. Soma no material.
- **Devolução** — CFOP de devolução (ex.: 1201, 1202, 5202, 5411, 5556, 6202). **Subtrai** do material. Na devolução emitida pelo cliente, o
  fornecedor é o destinatário da nota.
- **Remessa** — CFOP de remessa (5901, 5902, 5924, 5925, 5949, 6901, 6902, 6924, 6925, 6949). Aparece, mas **não entra** na conta nem no
  orçamento.
- **A definir** — CFOP fora dessas listas (ex.: 5910, bonificação) ou empate. *"O CFOP 5910 não diz se é venda, devolução ou remessa:
  escolha o tipo."* A nota fica **fora da conta** até alguém escolher.

Refaturamento não tem tratamento especial: a devolução (negativa) e a nova venda aparecem as duas e se anulam na soma.

### Revisão

A aba **Revisão** junta o que precisa de olho humano: notas lidas de PDF ou foto, notas com conta que não fecha, tipo a definir, arquivos sem
lançamento e vínculos sugeridos. O arquivo original fica ao lado dos campos. Campo em **amarelo**: o sistema leu com menos de 90% de certeza.
Campo em **vermelho**: a conta não fecha. **Conferi: marcar como revisada** grava quem conferiu e quando, e aceita as divergências que
estavam na tela — se alguém mudar os valores depois, a conferência volta a valer. Recusas: sem tipo — *"Escolha o tipo da nota (venda,
devolução ou remessa) antes de marcar como revisada."*; *Ler de novo* numa nota revisada — *"Esta nota já foi revisada; reprocessar
desfaria as correções."*

Nota ainda não revisada **entra na conta**, e a apuração avisa: *"A conta inclui N notas não revisadas."*

### Ligar cada item ao orçamento

Cada item de nota de venda ou devolução é ligado a um item de orçamento **do mesmo fornecedor e da mesma ordem**:

1. Se alguém já ligou esse código desse fornecedor antes, o sistema repete a escolha (o "de-para" aprendido).
2. Senão, compara: código igual vale 100%; sem código igual, pesa as medidas escritas na descrição (40%), as palavras da descrição
   (35%), a proximidade do valor unitário (15%) e a da quantidade (10%).
3. **Automático** com 75% ou mais e um só candidato; **sugerido** a partir de 45% ou com mais de um candidato forte; abaixo disso, **sem
   orçamento**. O sugerido **não conta** no faturado do orçamento até alguém confirmar (aparece em "fora do orçado" como vínculo a
   confirmar).
4. **Unidade diferente nunca liga sozinha** — fica sugerido para confirmar.

Confirmar a sugestão (ou escolher outro item) grava a escolha como **confirmada** e ensina o de-para. Escolher "sem orçamento" também é uma
decisão e fica. **Refazer vínculo** liga de novo tudo o que não foi confirmado à mão. Item sem orçamento **não bloqueia** a apuração.

### Apuração

Calculada ao vivo, em centavos (sem arredondamento de ponto flutuante):

- **Material bruto** = soma do total das notas de venda.
- **Devoluções** = soma do total das notas de devolução, negativa.
- **Material líquido** = bruto + devoluções.
- **Total pago** = entrada + parcelas.
- **Saldo a pagar** = pedido − pago − material líquido, quando o material **abate do pedido**; senão, pedido − pago. Sem o valor do pedido:
  *"Informe o valor do pedido para calcular o saldo a pagar."*
- **Total orçado** = soma dos orçamentos; **diferença** = material líquido − orçado.
- **Por item de orçamento**: orçado, faturado (somando todas as notas; devolução baixa) e **a faturar**, que pode ficar negativo.
- **Fora do orçado**: item faturado acima do orçado, item sem orçamento (a devolução dele aparece negativa) e vínculo ainda a confirmar.

Valor do pedido, "abate do pedido" e cada pagamento guardam **quem informou e quando**. Pagamento sem data: *"Informe a data do
pagamento."*

### Orçamentos

Lidos da proposta em PDF (com a leitura automática) ou lançados à mão em **Novo orçamento** (número obrigatório: *"Informe o número do
orçamento."*). Proposta de várias páginas com o cabeçalho e o total repetidos: os itens de todas as páginas entram uma vez, e o total uma vez.
Desconto do item em reais.

### Relatório para o cliente

**Gerar relatório** congela a apuração daquele momento numa **versão** (v1, v2…), com quem gerou e quando; notas que chegarem depois não
mudam uma versão já gerada. Cada versão tem:

- **Planilha** com 4 abas — *Resumo* (as três partes, a apuração, os pagamentos, a conferência com os orçamentos, o fora do orçado e os
  avisos), *Notas Fiscais* (com o link **Abrir** para o arquivo original de cada nota, que abre sem login), *Materiais* e *Orçamentos*
  (com o saldo por item). Número de nota, série, número de orçamento e código ficam como texto (zeros à esquerda preservados); valores, como
  números.
- **PDF** no layout da GMP, com o mesmo conteúdo. Se o gerador de PDF do servidor não responder, a versão sai só com a planilha: *"A planilha
  foi gerada, mas o PDF não: o gerador de PDF do servidor não respondeu. Gere uma nova versão mais tarde para ter o PDF."*

Toda folha leva no rodapé *"Apuração versão N · gerada em … · por …"*.
