// Etapa 178 (T2, RN-178.09) — Ficha de EPI por colaborador, gerada no NAVEGADOR. Molde: utils/posicaoClientePdf.js — o montador
// (`montarFichaEpi`) e puro e testavel sem DOM nem binario; so `gerarFichaEpiPdf` toca no jspdf e na rede (a imagem da assinatura).
//
// E o documento de RECUPERACAO da NR-6: quem recebeu, o que, quando, com que CA, e a prova (a assinatura e o hash do registro, que
// o "Verificar integridade" da tela recalcula no servidor). Por isso o descritor carrega o hash inteiro, nao o abreviado da tela.

import jsPDF from 'jspdf';
import { formatarDataDoBanco, hojeLocalISO, lerInstanteDoBanco } from './dataLocal';
import { resolveMaterialPhotoUrl } from './resolveMaterialPhotoUrl';
import { rotuloMotivo } from './epiEntrega';
// Etapa 183 (RN-183.03): o MESMO texto do termo de ferramenta. De termoFerramenta (sem imports), nao de termoFerramentaPdf: aquele
// importa carregarImagemComoDataUrl daqui e fecharia um ciclo.
import { matriculaConfirmadaTexto } from './termoFerramenta';
// Etapa 186 (T6, B1231): a quebra por largura vem do helper sem imports (sem ciclo: pdfTexto nao importa nada).
import { linhasPorLargura, utilDasColunas } from './pdfTexto';

const txt = (v) => (v === null || v === undefined || String(v).trim() === '' ? '—' : String(v));

// Regra da Etapa 170 (RN-170.04): o instante do servidor (`criado_em`, ISO UTC) no dia LOCAL — o de Brasilia no site. Cortar os 10
// primeiros caracteres dava o dia UTC (das 21h a meia-noite, o de amanha). Ilegivel -> '—' (nao *Invalid Date*).
const diaDoInstante = (instante) => {
  const d = lerInstanteDoBanco(instante);
  return d ? formatarDataDoBanco(hojeLocalISO(d)) : '—';
};

// Etapa 183 (RN-183.04): o aparelho e o User-Agent gravado na evidencia, LITERAL (e prova; interpretar seria adivinhar), aparado.
const SEM_APARELHO = 'Não registrado';
const textoDoAparelho = (ua) => String(ua ?? '').trim() || SEM_APARELHO;

// Etapa 183, Fase 5 (M1): a quebra das linhas da evidencia e por LARGURA medida no jsPDF (na fonte corrente), nao por contagem — 110
// caracteres de 'W' na fonte 7 iam a 280 mm (a folha tem 210). Corte por CARACTERE (nao por palavra): a juncao das linhas e o texto
// gravado, literal — o splitTextToSize come o espaco da quebra, e o aparelho e prova. `medir` recebe o texto como sera desenhado.
export function quebrarPorLargura(medir, texto, { rotulo = '', largura, larguraDemais = largura }) {
  const linhas = [];
  let atual = '';
  for (const ch of String(texto)) {
    const primeira = linhas.length === 0;
    if (atual !== '' && medir((primeira ? rotulo : '') + atual + ch) > (primeira ? largura : larguraDemais)) {
      linhas.push(atual);
      atual = ch;
    } else {
      atual += ch;
    }
  }
  linhas.push(atual);
  return linhas;
}

// Etapa 185 (B1208, B1215, B1216, B1217) — a tabela da ficha cabe na folha. Antes cada celula era cortada por CONTAGEM de letras numa
// linha so, sem medir: "Joao Almoxarife" ia a 198,6 mm (a margem e 196), um nome de 25 letras saia da folha (214), o EPI comprido
// invadia a coluna do CA e perdia o fim, e "Primeira entrega" saia "Primeira entreg". A ficha e a prova da NR-6 — quem entregou, o que,
// com que CA: nada pode ser perdido. Agora cada celula QUEBRA em quantas linhas precisar (a linha da entrega fica mais alta) e as colunas
// foram redistribuidas (medidas com o jsPDF real) para os textos comuns caberem numa linha so. Nenhuma coluna em x = 28 (M + 14): e o
// recuo das linhas seguintes do aparelho.
const COLUNAS = [14, 32, 82, 102, 121, 131, 143, 168]; // = M, M + 18, M + 68, M + 88, M + 107, M + 117, M + 129, M + 154
// Largura util: ate 1 mm antes da proxima coluna; a ultima (Entregue por) ate a margem direita.
const UTIL_DA_COLUNA = utilDasColunas(COLUNAS);

// Quebra por PALAVRA, medida na fonte corrente: `linhasPorLargura` de ./pdfTexto (Etapa 186, B1231 — a conta que morava aqui, com o
// aparar a direita da emenda M1, virou o helper compartilhado com a remessa e a posicao do cliente). Diferente do aparelho
// (quebrarPorLargura, corte por letra, B1207): ali a juncao das linhas tem de ser o texto literal impresso como prova.

// Etapa 377 (RN-377.12): voltou tudo? Sem `quantidade_devolvida` (resposta de antes), a data da devolucao basta.
export const devolvidaInteira = (e) => !!e?.devolvido_em
  && (e.quantidade_devolvida === undefined || Number(e.quantidade_devolvida) >= Number(e.quantidade));

// Etapa 361 (RN-361.04, B1785, B1789): a troca da entrega para a tela e o PDF. `data_troca` (AAAA-MM-DD) e `dias_uso` vem do servidor.
export function trocaDaEntrega(e, hoje) {
  const dia = typeof e?.data_troca === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.data_troca) ? e.data_troca : null;
  if (!dia) return { troca: null, trocaVencida: false, trocaTexto: null };
  const troca = formatarDataDoBanco(dia, '—', { soData: true });
  const dias = Number(e.dias_uso);
  const prazo = Number.isInteger(dias) && dias > 0 ? ` (${dias} ${dias === 1 ? 'dia' : 'dias'} de uso)` : '';
  // Etapa 362 (RN-362.04, B1796): a entrega devolvida nao esta mais com o colaborador — a troca passada nao sai como "vencida".
  // Etapa 377 (RN-377.12): a devolvida so em parte ainda esta, e vence.
  return { troca, trocaVencida: dia < hoje && !devolvidaInteira(e), trocaTexto: `Troca prevista em: ${troca}${prazo}` };
}

// Etapa 362 (RN-362.04/11, B1796): a devolucao da entrega — `devolvido_em` e o instante da devolucao (UTC), mostrado no dia de Brasilia.
// Etapa 377 (RN-377.09, RN-377.12): em partes, a frase diz quanto voltou e cada volta; `devolvidoEm` so quando voltou TUDO.
export function devolucaoDaEntrega(e) {
  const d = e?.devolvido_em ? lerInstanteDoBanco(e.devolvido_em) : null;
  if (!d) return { devolvidoEm: null, devolvidoTexto: null, devolvidoEmParte: null };
  const dia = formatarDataDoBanco(hojeLocalISO(d));
  const inteira = devolvidaInteira(e);
  const vezes = (e.devolucoes || []).filter((x) => !x.desfeita_em);
  const partes = vezes.map((x) => `${Number(x.quantidade)} em ${diaDoInstante(x.devolvido_em)}`);
  const conta = `${Number(e.quantidade_devolvida)} de ${Number(e.quantidade)}`;
  return {
    devolvidoEm: inteira ? dia : null,
    devolvidoEmParte: inteira ? null : `${conta} em ${dia}`,
    devolvidoTexto: inteira && vezes.length < 2 ? `Devolvido em: ${dia}` : `Devolvido: ${conta}${partes.length ? ` (${partes.join(', ')})` : ` em ${dia}`}`,
  };
}

/** Descritor da ficha — a moeda entre a tela, o teste e o renderizador. */
export function montarFichaEpi({ colaborador, entregas = [], geradoEm } = {}) {
  const c = colaborador || {};
  const excluido = !!c.excluido;
  // Etapa 361 (RN-361.04, B1785): "vencida" = a data de troca e anterior ao dia em que a ficha e gerada (o dia de Brasilia).
  const hoje = hojeLocalISO(lerInstanteDoBanco(geradoEm) || new Date());
  const linhas = (entregas || []).map((e) => ({
    id: e.id,
    numero: txt(e.numero),
    data: diaDoInstante(e.criado_em),
    epi: [e.material_codigo, e.material_nome].filter(Boolean).join(' — ') || '—',
    ca: txt(e.ca_numero),
    validadeCa: formatarDataDoBanco(e.ca_validade, '—', { soData: true }),
    quantidade: String(Number(e.quantidade || 0)),
    tamanho: txt(e.tamanho),
    motivo: e.motivo ? rotuloMotivo(e.motivo) : '—',
    entreguePor: txt(e.entregue_por_nome),
    assinaturaUrl: resolveMaterialPhotoUrl(e.arquivo_url),
    hash: e.registro_sha256 || '—',
    // Etapa 183 (RN-183.03): a matricula DA ENTREGA (snapshot do ato, no HMAC), nao a do cadastro de hoje (c.matricula).
    matriculaConfirmada: matriculaConfirmadaTexto({ confirmado_por_matricula: e.confirmado_por_matricula }, { matricula: e.matricula }),
    aparelho: textoDoAparelho(e.user_agent),
    // Etapa 361 (RN-361.04/07, B1789): a troca prevista, calculada no servidor com os dias GRAVADOS na entrega. Sem dias, null (a ficha
    // e o PDF saem como antes).
    ...trocaDaEntrega(e, hoje),
    ...devolucaoDaEntrega(e),
  }));
  return {
    titulo: `Ficha de EPI — ${c.nome || 'colaborador'}`,
    excluido,
    avisoExcluido: excluido ? 'Colaborador excluído do cadastro — dados da data da entrega' : null,
    colaborador: {
      nome: txt(c.nome),
      matricula: txt(c.matricula),
      setor: txt(c.setor),
      cpf: txt(c.cpf_mascarado),
    },
    geradoEm: formatarDataDoBanco(hojeLocalISO(lerInstanteDoBanco(geradoEm) || new Date())),
    cabecalho: ['Data', 'EPI', 'CA', 'Validade CA', 'Qtd', 'Tam.', 'Motivo', 'Entregue por'],
    linhas,
    total: linhas.length,
    // Etapa 361 (B1789): a tela so mostra a coluna Troca em quando alguma entrega tem data de troca.
    temTroca: linhas.some((l) => !!l.troca),
  };
}

/** Le a imagem da assinatura como data URL PNG (o addImage do jspdf). Falha -> null (a ficha sai com o aviso, nao quebra). */
export async function carregarImagemComoDataUrl(url) {
  if (!url) return null;
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return await new Promise((resolve) => {
      const leitor = new FileReader();
      leitor.onload = () => resolve(typeof leitor.result === 'string' ? leitor.result : null);
      leitor.onerror = () => resolve(null);
      leitor.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** Desenha e dispara o download. `carregarImagem` injetavel (teste). */
export async function gerarFichaEpiPdf(dados, { carregarImagem = carregarImagemComoDataUrl } = {}) {
  const doc = montarFichaEpi(dados);
  const imagens = await Promise.all(doc.linhas.map((l) => carregarImagem(l.assinaturaUrl)));
  const pdf = new jsPDF({ format: 'a4', orientation: 'portrait', unit: 'mm' });
  const M = 14;
  // Etapa 183, Fase 5 (M1): a largura util e de margem a margem (M a 196); as linhas seguintes do aparelho vem recuadas (M + 14).
  // Etapa 185 (emenda M3): declarada aqui em cima — o cabecalho da ficha tambem a usa (abaixo dele seria ReferenceError, TDZ).
  const LARGURA_UTIL = 196 - M;
  let y = 18;

  // Etapa 185 (RN-185.05, B1218): cada bloco do cabecalho quebra por largura MEDIDA na fonte corrente (o setFontSize vem antes) e avanca
  // o passo de hoje POR LINHA (emenda M2) — com nome curto todo y e o de antes. Nome do colaborador nao tem tamanho maximo no cadastro:
  // com ~66+ letras o titulo ja passava da margem.
  const blocoQuebrado = (texto, passo) => {
    linhasPorLargura(pdf, texto, LARGURA_UTIL).forEach((s) => {
      pdf.text(s, M, y);
      y += passo;
    });
  };
  pdf.setFontSize(14);
  blocoQuebrado(doc.titulo, 6);
  pdf.setFontSize(9);
  pdf.text(`Gerado em ${doc.geradoEm}`, M, y);
  y += 6;
  blocoQuebrado(`Nome: ${doc.colaborador.nome}    Matrícula: ${doc.colaborador.matricula}`, 5);
  blocoQuebrado(`Setor: ${doc.colaborador.setor}    CPF: ${doc.colaborador.cpf}`, 5);
  if (doc.avisoExcluido) blocoQuebrado(doc.avisoExcluido, 5);
  y += 3;

  const cabecalho = () => {
    doc.cabecalho.forEach((h, i) => pdf.text(h, COLUNAS[i], y));
    y += 2;
    pdf.line(M, y, 196, y);
    y += 5;
  };
  cabecalho();

  const RECUO_APARELHO = 14;
  const RODAPE = 287;
  doc.linhas.forEach((l, idx) => {
    // As linhas da evidencia (fonte 7) sao quebradas ANTES de desenhar, para a altura da entrega ser conhecida: do comeco s a divisoria,
    // 4 (linha da tabela -> hash) + 3 por linha de confirmacao e de aparelho + 2 + (25 com imagem | 8 sem). A entrega so comeca nesta
    // pagina se a divisoria (o ultimo traco; o fundo da imagem fica 2,5 acima) couber ate o rodape. O limiar fixo de antes (y > 235)
    // supunha 3 linhas de aparelho; por largura sao de 1 a 5 (300 'W'), mais as da matricula, que nao tem tamanho maximo no cadastro.
    pdf.setFontSize(7);
    const linhasConfirmacao = pdf.splitTextToSize(`Matrícula confirmada pelo colaborador: ${l.matriculaConfirmada}`, LARGURA_UTIL);
    const linhasAparelho = quebrarPorLargura((s) => pdf.getTextWidth(s), l.aparelho,
      { rotulo: 'Aparelho: ', largura: LARGURA_UTIL, larguraDemais: LARGURA_UTIL - RECUO_APARELHO });
    // Etapa 377 (RN-377.12): a devolucao em varias vezes pode passar da margem — quebra por palavra, como as celulas.
    const linhasDevolucao = l.devolvidoTexto ? linhasPorLargura(pdf, l.devolvidoTexto, LARGURA_UTIL) : [];
    pdf.setFontSize(9);
    // Etapa 185 (RN-185.01/02/04): as celulas quebram na fonte 9 (medidas DEPOIS do setFontSize(9) — emenda M3), e a altura da entrega
    // conta as linhas da celula mais alta: 4 mm por linha da tabela, no lugar do 4 fixo de uma linha so.
    const celulas = [l.data, l.epi, l.ca, l.validadeCa, l.quantidade, l.tamanho, l.motivo, l.entreguePor];
    const linhasCelula = celulas.map((c, i) => linhasPorLargura(pdf, String(c), UTIL_DA_COLUNA[i]));
    const n = Math.max(...linhasCelula.map((ls) => ls.length));
    const altura = 4 * n + 3 * (linhasConfirmacao.length + linhasAparelho.length + (l.trocaTexto ? 1 : 0) + linhasDevolucao.length) + 2 + (imagens[idx] ? 25 : 8);
    if (y + altura > RODAPE) { pdf.addPage(); y = 18; cabecalho(); }
    // cada linha da celula num text proprio (nao text(array)), em y + 4·j; o hash vem depois da celula mais alta
    linhasCelula.forEach((ls, i) => ls.forEach((s, j) => pdf.text(s, COLUNAS[i], y + 4 * j)));
    y += 4 * n;
    pdf.setFontSize(7);
    pdf.text(`Entrega ${l.numero} · registro (HMAC-SHA256): ${l.hash}`, M, y); // Fase 5: o registro e HMAC com segredo do servidor
    // Etapa 361 (RN-361.07, B1789): a troca prevista, so na entrega com dias de uso (sem eles, o PDF de antes).
    if (l.trocaTexto) {
      y += 3;
      pdf.text(l.trocaTexto, M, y);
    }
    // Etapa 362 (RN-362.11, B1796): a devolucao, so na entrega devolvida (sem ela, o PDF de antes).
    linhasDevolucao.forEach((s) => {
      y += 3;
      pdf.text(s, M, y);
    });
    // Etapa 183 (RN-183.03/04): as provas da evidencia do ato. Passo de 3 mm na fonte 7; o aparelho continua recuado, sem rotulo.
    linhasConfirmacao.forEach((s) => {
      y += 3;
      pdf.text(s, M, y);
    });
    linhasAparelho.forEach((s, i) => {
      y += 3;
      pdf.text(i === 0 ? `Aparelho: ${s}` : s, i === 0 ? M : M + RECUO_APARELHO, y);
    });
    pdf.setFontSize(9);
    y += 2;
    if (imagens[idx]) {
      pdf.addImage(imagens[idx], 'PNG', M, y, 60, 22.5);
      y += 25;
    } else {
      y += 4;
      pdf.text('(imagem da assinatura indisponível)', M, y);
      y += 4;
    }
    pdf.line(M, y, 196, y);
    y += 5;
  });

  if (doc.linhas.length === 0) pdf.text('Nenhuma entrega de EPI registrada.', M, y);

  const nome = String(dados?.colaborador?.nome || 'colaborador').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\W+/g, '-').toLowerCase();
  pdf.save(`ficha-epi-${nome}.pdf`);
  // Etapa 178 (T3): quantas assinaturas sairam "indisponivel" — a tela avisa, em vez de entregar a ficha da NR-6 sem elas em silencio.
  return { ...doc, assinaturasIndisponiveis: imagens.filter((img) => !img).length };
}
