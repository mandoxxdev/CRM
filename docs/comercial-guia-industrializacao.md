# Comercial → Industrialização — guia de uso e de teste

> **Onde o desenvolvimento parou (03/12/2026):** a Etapa 291 entregou a feature inteira do pedido — ordem, subida em lote, leitura de
> XML e PDF, revisão, vínculo com o orçamento, apuração e relatório (planilha + PDF). Falta para 🟢: conferir o **PDF** do relatório em
> produção (aqui não há Chrome) e, se quiserem leitura de escaneado e foto, configurar a chave da IA no servidor. Detalhes e decisões:
> `docs/comercial-novidades-por-etapa.md`.

## Para que serve

O cliente compra o material **no nome dele** e manda entregar na GMP para ser industrializado. A ordem de industrialização junta, num
lugar só, as notas fiscais desse material e as propostas dos fornecedores, e responde três perguntas: **quanto material entrou**, **contra
qual orçamento** e **quanto o cliente ainda tem a pagar**.

## Como usar

1. **Comercial → Industrialização → Nova ordem.** Escolha o cliente (digite parte do nome ou do CNPJ). Valor do pedido, entrada e "o
   material abate do pedido" podem ser informados agora ou depois, na aba Apuração.
2. **Documentos:** arraste os arquivos (ou clique para escolher) — XML das notas, DANFE em PDF, propostas em PDF, fotos. Vários de uma vez
   (até 100 por envio, 25 MB cada). A lista mostra cada arquivo sendo lido e o que ele virou: *NF 6668 · R$ 4.607,80 · Venda*, *Orçamento
   …*, ou o motivo de não ter lido.
3. **Revisão:** tudo o que precisa de um olho humano aparece aqui — notas lidas de PDF ou foto, contas que não fecham, tipo a definir,
   arquivos sem lançamento e vínculos sugeridos. O arquivo original fica ao lado dos campos; amarelo = o sistema não teve certeza, vermelho
   = a conta não fecha. Corrija, **Gravar**, e **Conferi: marcar como revisada**.
4. **Notas** e **Materiais:** a lista das notas (abra para ver os itens) e todos os itens de todas as notas, com o vínculo ao orçamento.
   Quando o sistema só sugere, aparece o botão com a sugestão — um clique confirma, e da próxima vez o mesmo código liga sozinho.
5. **Orçamentos:** as propostas dos fornecedores. Por item: orçado, faturado e **a faturar** (negativo com ⚠ quando veio mais que o
   orçado). *Novo orçamento* para lançar à mão; *Refazer vínculo* liga de novo os itens das notas (não mexe no que alguém confirmou).
6. **Apuração:** valor do pedido, "abate do pedido" e os pagamentos (entrada e parcelas), editáveis — o saldo recalcula ao lado. Embaixo,
   o que ficou **fora do orçado** e o botão **Gerar relatório**, que congela uma versão (planilha com 4 abas e PDF) e guarda o histórico.

## Roteiro de teste (clicável)

Base de teste: `cd server && node scripts/seed-industrializacao-exemplo.js --aplicar` cria a ordem *EXEMPLO - estrutura metalica* com 4
notas e 1 orçamento. Ou faça à mão:

1. **Nova ordem** para um cliente, pedido `50.000,00`, entrada `15.000,00`, "abate do pedido" marcado → abre a ordem, KPIs *Pago R$
   15.000,00*.
2. **Orçamentos → Novo orçamento:** número `ORC-1`, item `CHAPA ACO 1020`, un. `KG`, qtd `260`, unitário `8,765` → total R$ 2.278,90.
3. **Documentos:** suba um XML de NF-e com duas linhas de 260 kg dessa chapa → *Lido*. Em **Orçamentos**, a chapa mostra *Faturado 520* e
   *A faturar −260* com ⚠.
4. Suba **o mesmo XML de novo** → *"Este arquivo já está nesta ordem."*
5. Suba um XML de **devolução** (CFOP 5202) → na Apuração, *Devoluções* negativa e o material líquido cai.
6. Suba um XML com CFOP **5910** → em Revisão, *"O CFOP 5910 não diz se é venda, devolução ou remessa: escolha o tipo."*; tente
   **Conferi** sem escolher → *"Escolha o tipo da nota (venda, devolução ou remessa) antes de marcar como revisada."*; escolha *Remessa* e
   confira → sai da fila e não entra na conta.
7. **Apuração:** confira *Saldo a pagar = pedido − pagamentos − material líquido*. Desmarque "abate do pedido" → saldo = pedido −
   pagamentos.
8. **Gerar relatório** → v1 na lista de versões; baixe o **XLSX**: abas *Resumo*, *Notas Fiscais* (com *Abrir* levando ao arquivo original),
   *Materiais*, *Orçamentos*; rodapé "Apuração versão 1 · gerada em … · por …". Suba outra nota e gere a v2 → a v1 baixada de novo não
   mudou.
9. Sem Chrome no servidor: o relatório sai com o aviso *"A planilha foi gerada, mas o PDF não: o gerador de PDF do servidor não respondeu.
   Gere uma nova versão mais tarde para ter o PDF."* e a versão fica sem o botão PDF.

## O que não cobre

- **Cadastro de fornecedor** — é do Compras. Nota de fornecedor sem cadastro funciona, com o aviso *"Fornecedor (CNPJ …) ainda não está
  cadastrado no Compras."*
- **Baixar o XML na SEFAZ** pela chave (precisa do certificado digital).
- **Itens de DANFE em PDF** sem o XML e sem a leitura automática: o cabeçalho e os totais vêm; os itens, à mão.
- **Escaneado e foto** sem a chave da IA no servidor: ficam para lançar à mão (*"Documento escaneado: sem leitura automática configurada.
  Lance a nota ou o orçamento à mão."*).
