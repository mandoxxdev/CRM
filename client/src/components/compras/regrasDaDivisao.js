/**
 * Etapa 324 (RN-324.01 a .07, B131) — um item do pedido DIVIDIDO entre destinos: OS, departamento ou estoque geral, cada um com a sua
 * quantidade (ex. do Compras: 100 kg -> OS 1897 40 kg, OS 1898 30 kg, Estoque geral 30 kg). O fornecedor continua recebendo um item
 * só: o documento do pedido não muda. Quem decide é o servidor (`services/compras/destinosDoItem.js`); a tela confere ANTES de
 * mandar, com as MESMAS literais, para dizer qual item está errado sem uma viagem.
 *
 * Funções puras: a linha de destino da tela é `{ chave, tipo, os_id, os_numero, setor, quantidade }` (strings, como os inputs).
 */
export const TIPOS_DE_DESTINO = [
  { valor: 'os', rotulo: 'OS' },
  { valor: 'setor', rotulo: 'Departamento' },
  { valor: 'estoque', rotulo: 'Estoque geral' },
];

export const LITERAL_OS_DO_DESTINO = 'Escolha a OS do destino.';
export const LITERAL_SETOR_DO_DESTINO = 'Escolha o departamento do destino.';
export const LITERAL_QTD_DO_DESTINO = 'A quantidade de cada destino deve ser maior que zero.';
export const LITERAL_ESTOQUE_REPETIDO = 'O estoque geral só pode aparecer uma vez nos destinos do item.';

const texto = (v) => (v == null ? '' : String(v));
let sequencia = 0;

/** Quantidade como o servidor escreve nas literais (`formatarQuantidade`): até 4 casas, vírgula. */
export const formatarQtd = (n) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 }).format(Number(n) || 0);
const em4Casas = (n) => Math.round((Number(n) || 0) * 10000);

export const literalSomaDosDestinos = (item, soma, qtd) => `Os destinos do item ${item} somam ${formatarQtd(soma)} e o item tem `
  + `${formatarQtd(qtd)}: a soma dos destinos deve ser igual à quantidade do item.`;
export const literalDestinoRepetido = (rotulo) => `Destino repetido no item: ${rotulo}. Junte as quantidades numa linha só.`;

export const novoDestino = (dados = {}) => ({
  chave: `destino-${(sequencia += 1)}`, tipo: 'os', os_id: '', os_numero: '', setor: '', quantidade: '', ...dados,
});

export const estaDividido = (item) => Array.isArray(item && item.destinos) && item.destinos.length > 0;

/** Soma das quantidades dos destinos (as vazias contam 0). */
export const somaDosDestinos = (destinos) => (destinos || []).reduce((s, d) => s + em4Casas(d.quantidade), 0) / 10000;
/** Quanto falta distribuir (negativo = passou da quantidade do item). */
export const faltaDistribuir = (item) => (em4Casas(item.quantidade) - em4Casas(somaDosDestinos(item.destinos))) / 10000;

export const custoDaParte = (quantidade, valorUnitario) => Math.round((Number(quantidade) || 0) * (Number(valorUnitario) || 0) * 100) / 100;

export const rotuloDoDestino = (d) => {
  if (d.tipo === 'os') return `OS ${texto(d.os_numero) || `#${texto(d.os_id)}`}`;
  if (d.tipo === 'setor') return texto(d.setor);
  return 'Estoque geral';
};

/**
 * O que impede salvar a divisão deste item, na ordem do servidor: `null` se está certa (ou se o item não está dividido).
 * `rotuloDoItem` é o código do material (o servidor usa o mesmo na literal da soma).
 */
export function problemaDaDivisao(item, rotuloDoItem) {
  if (!estaDividido(item)) return null;
  for (const d of item.destinos) {
    if (!(Number(d.quantidade) > 0)) return LITERAL_QTD_DO_DESTINO;
    if (d.tipo === 'os' && texto(d.os_id) === '') return LITERAL_OS_DO_DESTINO;
    if (d.tipo === 'setor' && texto(d.setor).trim() === '') return LITERAL_SETOR_DO_DESTINO;
  }
  if (item.destinos.filter((d) => d.tipo === 'estoque').length > 1) return LITERAL_ESTOQUE_REPETIDO;
  if (faltaDistribuir(item) !== 0) return literalSomaDosDestinos(rotuloDoItem, somaDosDestinos(item.destinos), Number(item.quantidade) || 0);
  const vistos = new Set();
  for (const d of item.destinos) {
    if (d.tipo === 'estoque') continue; // eslint-disable-line no-continue
    const k = d.tipo === 'os' ? `os:${texto(d.os_id)}` : `setor:${texto(d.setor).trim().toLowerCase()}`;
    if (vistos.has(k)) return literalDestinoRepetido(rotuloDoDestino(d));
    vistos.add(k);
  }
  return null;
}

/** O que vai no `POST`/`PUT` (sempre a lista, vazia sem divisão: o `PUT` substitui as linhas e os destinos junto). */
export const destinosParaPayload = (destinos) => (destinos || []).map((d) => ({
  tipo: d.tipo,
  os_id: d.tipo === 'os' ? Number(d.os_id) : null,
  setor: d.tipo === 'setor' ? texto(d.setor).trim() : null,
  quantidade: Number(d.quantidade),
}));

/** Do `GET /compras/pedidos/:id` (e do rascunho, que guarda no mesmo formato) para as linhas da tela. */
export const destinosDaOrigem = (lista) => (Array.isArray(lista) ? lista : [])
  .filter((d) => d && ['os', 'setor', 'estoque'].includes(d.tipo))
  .map((d) => novoDestino({
    tipo: d.tipo,
    os_id: d.os_id == null ? '' : String(d.os_id),
    os_numero: texto(d.os_numero),
    setor: texto(d.setor),
    quantidade: d.quantidade == null ? '' : String(d.quantidade),
  }));

/** O formato guardado no rascunho e levado pela cópia (sem a `chave` da tela). */
export const destinosParaGuardar = (destinos) => (destinos || []).map((d) => ({
  tipo: d.tipo, os_id: texto(d.os_id), os_numero: texto(d.os_numero), setor: texto(d.setor), quantidade: texto(d.quantidade),
}));
