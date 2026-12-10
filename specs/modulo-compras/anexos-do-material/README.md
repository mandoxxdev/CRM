# Anexos no cadastro de materiais (Compras)

> **Status:** 🟢 entregue na Etapa 310 (10/12/2026, `cf9ea92a`). RN-AM.01 a 05 com testes (`comprasAnexosDoMaterial.api.test.js`, 6 cenários;
> `MateriaisCompras.test.js`, 3). A RN-AM.02 dizia "proposta: 50 MB, mais os documentos de escritório e desenho comuns se o serviço aceitar
> sem risco": ficou **50 MB** e **xlsx/docx** além de PDF e imagem; desenho (DWG) **não** entrou — o tipo do arquivo que o navegador manda
> não é confiável para ele e o servidor nomeia a extensão pelo tipo. Pendente de deploy: o limite do proxy (A13 de `docs/compras-novidades-por-etapa.md`). Estimativa: item 3 de
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md`.
> Pedido (André, 10/12/2026): *"disponibilizar o feature de anexar documentos no cadastro de materiais, pois há materiais que acompanham
> alguns arquivos um pouco extensos que os documentam"*.

## O que já existe (medido em 10/12/2026)

- Anexo genérico do almoxarifado: tabela `anexos_documento_almoxarifado` (`server/services/almoxarifado/schema.js:2607`), serviço
  `anexoService.js` com a entidade **`material`** já aceita (`anexoService.js:30-44`), pasta `uploads/almoxarifado-anexos` fora do
  estático; rotas `/api/almoxarifado/anexos` (`routes/almoxarifado/extended.js:1948-2061`) com perfis do **Almoxarifado**
  (`anexar_documento`, `visualizar`, `remover_anexo`), **10 MB**, só PDF ou imagem.
- Tela: só a lista do Almoxarifado abre `AnexosModal` do material (`MateriaisAlmoxarifado.js:255`). O cadastro do Compras
  (`MaterialAlmoxarifadoForm.js` com `ROTAS_COMPRAS`) não tem anexos, e o comprador sem perfil do Almoxarifado toma 403.
- Backup: o `GET /api/backup` leva a pasta inteira de dados, anexos inclusive.

## Regras

- **RN-AM.01:** o Compras inclui, baixa e remove anexos do material pela seção **Anexos** do cadastro (editar), com o portão do Compras
  (`portaCompras`: ler com a leitura do Compras, incluir e remover com `editar_material`).
- **RN-AM.02:** limite do material maior que o geral (proposta: **50 MB**), mesmos tipos (PDF e imagem) mais os documentos de escritório
  e desenho comuns se o serviço aceitar sem risco; acima do limite, a mensagem de arquivo grande que o sistema já usa.
- **RN-AM.03:** material novo: a seção aparece depois de salvar (precisa do código do material), como a foto.
- **RN-AM.04 (regra "cadastro é do Compras"):** o Almoxarifado vê e baixa (consulta do material e o botão da lista), **sem** incluir nem
  remover. Isto fecha a contradição de hoje: a lista do Almoxarifado deixa incluir e remover anexo de material.
- **RN-AM.05:** remover é exclusão lógica (o serviço já faz), e baixar fica no registro de auditoria (já fica).

## Fora / atenção

- Proxy na frente do servidor (Coolify): nenhum limite de tamanho no repositório; arquivo grande pode ser barrado antes de chegar.
  Registrar na letra C para conferir no deploy.
