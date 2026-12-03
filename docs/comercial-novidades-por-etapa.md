# Comercial — novidades por etapa (documento de apresentação)

> **Para que serve:** o documento para **apresentar à empresa** o que mudou no Comercial, em linguagem de usuário — cada etapa diz o que
> dá para ver na tela, o que mudou por baixo e um roteiro curto para demonstrar ao vivo. Os equivalentes: `docs/almoxarifado-novidades-por-etapa.md`
> e `docs/compras-novidades-por-etapa.md`. Este começou em 03/12/2026, com a primeira feature do Comercial com spec própria.
>
> **Onde o desenvolvimento está:** **2026-12-03 — Etapa 291 entregue** (`6b84715` a `35f1824`, na `main` local): **Comercial →
> Industrialização** — a ordem de industrialização por encomenda, da subida das notas e propostas em lote até o relatório para o cliente
> (B1 a B8). Guia de uso e teste: `docs/comercial-guia-industrializacao.md`.

---

## ⚠️ Leia antes de apresentar — o que exige decisão ou ação sua

### A. Para rodar em produção antes do deploy

- **A1 (Etapa 291).** Nada obrigatório: as tabelas `ind_*` nascem sozinhas na primeira chamada. **Opcional:** para a leitura automática
  de PDF escaneado, foto e proposta em PDF, defina `ANTHROPIC_API_KEY` no servidor (Coolify → variáveis). Sem ela tudo funciona, mas esses
  arquivos ficam para lançar à mão (B4). Para ter uma ordem de demonstração numa base de **teste**:
  `cd server && node scripts/seed-industrializacao-exemplo.js --aplicar` (sem `--aplicar` só mostra o que faria — **não rode em produção**:
  a ordem fictícia se misturaria com as reais).

### B. Decisões que eu tomei e você pode reverter

- **B1 (291) Fornecedor é o cadastro do Compras.** O pedido previa uma tabela de fornecedor própria. **Escolhido:** usar a de Compras (regra
  do CLAUDE.md, "cadastro é do Compras"); nota de fornecedor não cadastrado guarda nome e CNPJ do documento, avisa e funciona igual.
  **Descartado:** cadastro de fornecedor dentro da Industrialização (seria a segunda porta de cadastro que o Compras pediu para não existir).
- **B2 (291) Sem baixar o XML pela SEFAZ a partir da chave.** Exige certificado digital da empresa no servidor. **Escolhido:** o PDF com
  texto acha a chave e, se o XML da mesma chave já subiu, o PDF vira só a cópia; se o XML chegar depois, ele substitui a nota lida do PDF
  e mantém os vínculos que alguém confirmou. **Para reverter:** instalar o certificado e eu ligo a consulta.
- **B3 (291) Leitura de PDF por extrator próprio**, sem biblioteca nova (o pedido manda perguntar antes de dependência nova). Lê PDFs
  gerados por sistema (DANFE, propostas exportadas). **Descartado:** `pdf-parse`/`pdfjs` — melhores em PDFs exóticos; se aparecer PDF com
  texto que não é lido, é a primeira coisa a reconsiderar (pergunta sua).
- **B4 (291) IA só com a chave configurada, chamada direto pela API** (sem o pacote da Anthropic, pelo mesmo motivo de B3). Sem a chave,
  escaneado e foto entram como "lançar à mão", **nunca** como nota em branco. Com a chave, **tudo** o que a IA lê vai para a revisão.
- **B5 (291) Nota de tipo indefinido fica fora da conta.** CFOP que não está nas listas de venda, devolução ou remessa (ex.: 5910,
  bonificação) não soma nem subtrai até alguém escolher o tipo na revisão; a apuração avisa. **Descartado:** tratar como venda (somaria
  brinde como material comprado).
- **B6 (291) Unidade diferente nunca liga sozinha.** Item da nota em PC contra orçamento em UN, mesmo com o mesmo código, fica *sugerido*
  para confirmar. **Descartado:** ligar pelo código e converter — a conversão não existe nos documentos.
- **B7 (291) O link do arquivo original no relatório não expira.** É assinado (não dá para adivinhar outro), mas quem tiver o relatório abre
  a nota sem login enquanto o arquivo existir. **Descartado:** expirar em N dias — o relatório é guardado pelo cliente e o link morreria.
  Se preferir expirar, é uma linha.
- **B8 (291) PDF do relatório falhou → a versão sai só com a planilha**, com aviso na tela. **Descartado:** perder a versão inteira (o
  usuário gerava de novo sem saber por quê). Visto ao vivo numa máquina sem Chrome.

### C. Furos conhecidos em operação

- **C1 (291)** Nota não revisada **entra** na conta (com o aviso "A conta inclui N notas não revisadas."). Quem gera o relatório antes de
  revisar manda o número com o aviso junto — é de propósito (o pedido quer a conta ao vivo), mas vale saber.

### D. Limitações declaradas

- **D1 (291)** Sem tela própria para cadastrar fornecedor (B1) e sem consulta à SEFAZ (B2).
- **D2 (291)** A leitura de PDF com texto, sem IA, pega cabeçalho e totais da DANFE pela chave e pelos rótulos; os **itens** de uma DANFE em
  PDF só vêm pelo XML ou pela IA. Sem os dois, a nota fica para completar à mão (com a mensagem "Nota sem itens: lance os itens ou suba o
  XML.").

### E. Verificações que não rodaram aqui

- **E1 (291)** O **PDF** do relatório não foi gerado nesta máquina (sem Chrome instalado; os testes de PDF da proposta falham pelo mesmo
  motivo). O caminho é o mesmo Chromium da proposta, que funciona em produção; a planilha foi conferida aberta (4 abas, identificadores
  como texto, link assinado abrindo o XML sem login e recusando token adulterado). **Confira o PDF no primeiro uso em produção.**
- **E2 (291)** A leitura por IA foi testada com um leitor simulado (sem chave real aqui).

---

## Etapa 291 — Controle de Industrialização por Encomenda (2026-12-03)

O cliente compra o material **no nome dele** e manda entregar na GMP para ser industrializado. Até aqui, saber quanto material já tinha
chegado, contra qual orçamento do fornecedor, e quanto o cliente ainda devia era trabalho de planilha, nota a nota. Agora cada encomenda
tem uma **ordem**: sobe-se tudo de uma vez — XML das notas, DANFE em PDF, propostas dos fornecedores — e o sistema lê, confere as contas,
liga cada item ao orçamento e mostra o saldo. O que nenhum documento traz (valor do pedido, entrada, parcelas e se o material abate do
pedido) é perguntado e fica registrado com quem informou e quando.

### Antes → Agora

| Antes | Agora |
|---|---|
| Notas e propostas conferidas à mão numa planilha | Comercial → Industrialização: sobe até 100 arquivos de uma vez e o sistema lê |
| Total da nota conferido com calculadora | Soma dos itens, fórmula do total e quantidade × unitário conferidos; o que não fecha vai para a revisão marcado em vermelho |
| Devolução e refaturamento confundiam a conta | Devolução entra negativa pelo tipo da nota; refaturamento é só outra venda — as duas aparecem e se anulam |
| "Quanto desse orçamento já veio?" | Por item: orçado, faturado e a faturar — negativo com alerta quando veio mais que o orçado |
| Relatório montado à mão | Botão **Gerar relatório**: planilha com 4 abas e PDF da GMP, congelados numa versão (quem e quando) |

### As regras, com o cenário exato

1. **O mesmo arquivo não entra duas vezes.** Suba o mesmo XML de novo → o arquivo aparece com *"Este arquivo já está nesta ordem."*
2. **Nota de outra ordem.** Suba numa ordem o XML de uma nota que já está em outra → erro *"Esta nota já está na ordem IND-2026-0001."*
3. **Tipo a definir.** Nota com CFOP 5910 → selo *Tipo a definir*, aviso *"O CFOP 5910 não diz se é venda, devolução ou remessa: escolha o
   tipo."*, e na Apuração *"1 nota está fora da conta até alguém escolher o tipo (venda, devolução ou remessa)."*
4. **Marcar como revisada sem tipo.** Na Revisão, *Conferi* numa nota ainda *a definir* → *"Escolha o tipo da nota (venda, devolução ou
   remessa) antes de marcar como revisada."*
5. **Reprocessar nota revisada.** *Ler de novo* no arquivo de uma nota já revisada → *"Esta nota já foi revisada; reprocessar desfaria as
   correções."*
6. **Acima do orçado.** Orçamento com 260 kg de chapa e duas linhas de 260 kg na mesma nota → em Orçamentos, *A faturar −260* com alerta; na
   Apuração, *Fora do orçado: Acima do orçado*.
7. **Saldo.** Pedido R$ 50.000,00, entrada R$ 15.000,00, material líquido R$ 5.717,80 com "abate do pedido" marcado → *Saldo a pagar R$
   29.282,20*. Desmarcado → R$ 35.000,00.
8. **Sem valor do pedido.** → saldo *"informe o pedido"* e o aviso *"Informe o valor do pedido para calcular o saldo a pagar."*
9. **Relatório congelado.** Gere a versão 1, suba outra nota, abra a v1 de novo → os números da v1 não mudam; a v2 traz a nota nova.

### Roteiro de teste manual (clicável)

Está em `docs/comercial-guia-industrializacao.md`, seção "Roteiro de teste".

### O que a etapa NÃO cobre

Cadastro de fornecedor (é do Compras), consulta à SEFAZ, itens de DANFE em PDF sem XML e sem IA (D2), e o PDF do relatório não foi
conferido nesta máquina (E1).
