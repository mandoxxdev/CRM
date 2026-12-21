/**
 * Etapa 82 (RN-82.02/04/05) — URL assinada para as fotos da proposta e os avatares.
 *
 * Ate a 81 `/api/uploads/proposta-fotos` e `/api/uploads/avatares` eram `express.static` publicos:
 * deslogado, com o nome na mao, qualquer um baixava a foto de equipamento de uma proposta ou o
 * rosto de um funcionario. Agora as duas pastas so servem com `?exp=&sig=` (assinador da T1,
 * `services/almoxarifado/urlUpload.js`), com DOMINIO proprio por pasta — a assinatura de uma nao
 * vale na outra, nem no chat, nem no almoxarifado.
 *
 * Validade pela vida da tela que mostra a imagem (decisao B37):
 *  - fotos da proposta: 12 h (sessao longa de edicao do preview e o "Imprimir"), balde de 1 h;
 *  - avatares: 24 h (a vida do JWT; o usuario fica no localStorage e e renovado no /auth/me).
 *
 * O banco NAO muda: `proposta_fotos.arquivo` e `usuarios.foto_url` continuam guardando o nome; a
 * assinatura e feita na SAIDA, aqui. Modulo puro (segredo injetado) para ser testado de verdade —
 * o index.js nao esta no harness.
 */
const path = require('path');
const { criarAssinadorUpload } = require('./almoxarifado/urlUpload');

const PASTAS = Object.freeze({
  fotoProposta: Object.freeze({
    prefixo: '/api/uploads/proposta-fotos', dominio: 'proposta-fotos-v1', minutos: 720, baldeMinutos: 60,
  }),
  avatares: Object.freeze({
    prefixo: '/api/uploads/avatares', dominio: 'avatares-v1', minutos: 1440, baldeMinutos: 60,
  }),
  // Frota Etapa 5 (RN-F5.06): fotos do registro e do cupom do abastecimento. 2 h (+ balde de 30 min): a vida de uma lista aberta no
  // celular ou na mesa do gestor; a lista relida (F5, voltar ao painel) assina de novo.
  frotasAnexos: Object.freeze({
    prefixo: '/api/uploads/frotas-anexos', dominio: 'frotas-anexos-v1', minutos: 120, baldeMinutos: 30,
  }),
  // Fotos de cadastro (fornecedor, grupo homologado, material de escritorio): 12 h, a vida de uma tela de cadastro aberta no dia.
  fornecedores: Object.freeze({
    prefixo: '/api/uploads/fornecedores', dominio: 'fornecedores-v1', minutos: 720, baldeMinutos: 60,
  }),
  gruposCompras: Object.freeze({
    prefixo: '/api/uploads/grupos-compras', dominio: 'grupos-compras-v1', minutos: 720, baldeMinutos: 60,
  }),
  materiaisEscritorio: Object.freeze({
    prefixo: '/api/uploads/materiais-escritorio', dominio: 'materiais-escritorio-v1', minutos: 720, baldeMinutos: 60,
  }),
});

// So o nome: o valor gravado e o nome do arquivo, mas um valor legado com caminho (ou com `..`)
// nao pode virar assinatura de outra coisa — o middleware recusa `/` de qualquer jeito.
function nomeDoArquivo(valor) {
  const v = String(valor == null ? '' : valor).trim();
  if (!v) return '';
  return path.basename(v.replace(/\\/g, '/'));
}

function criarAssinadoresCrm(segredoRaiz) {
  const fotoProposta = criarAssinadorUpload(segredoRaiz, PASTAS.fotoProposta);
  const avatares = criarAssinadorUpload(segredoRaiz, PASTAS.avatares);

  /** URL RELATIVA assinada (`/api/uploads/proposta-fotos/<nome>?exp=&sig=`), ou null sem nome. */
  function assinarFotoProposta(arquivo) {
    const nome = nomeDoArquivo(arquivo);
    return nome ? fotoProposta.assinar(nome) : null;
  }

  /** Linha de `proposta_fotos` (ou a resposta montada) + `url` assinada. */
  function comUrlFotoProposta(foto) {
    if (!foto) return foto;
    return { ...foto, url: assinarFotoProposta(foto.arquivo) };
  }

  /**
   * `foto_src` do avatar: SEMPRE uma chave (null sem foto). Se faltasse, o `mergeUserPermissions`
   * do client manteria o `foto_src` velho do localStorage depois de remover a foto.
   */
  function fotoSrcAvatar(fotoUrl) {
    const nome = nomeDoArquivo(fotoUrl);
    return nome ? avatares.assinar(nome) : null;
  }

  /** Foto de cadastro: a URL assinada, a imagem embutida (`data:`) como esta, ou null sem foto. */
  const daPasta = (assinador) => (foto) => {
    if (/^data:image\//i.test(String(foto || ''))) return String(foto);
    const nome = nomeDoArquivo(foto);
    return nome ? assinador.assinar(nome) : null;
  };
  const fornecedores = criarAssinadorUpload(segredoRaiz, PASTAS.fornecedores);
  const gruposCompras = criarAssinadorUpload(segredoRaiz, PASTAS.gruposCompras);
  const materiaisEscritorio = criarAssinadorUpload(segredoRaiz, PASTAS.materiaisEscritorio);

  return {
    fotoProposta, avatares, assinarFotoProposta, comUrlFotoProposta, fotoSrcAvatar,
    fornecedores, gruposCompras, materiaisEscritorio,
    fotoSrcFornecedor: daPasta(fornecedores), fotoSrcGrupoCompras: daPasta(gruposCompras), fotoUrlMaterialEscritorio: daPasta(materiaisEscritorio),
  };
}

module.exports = { criarAssinadoresCrm, PASTAS };
