/**
 * Formatação do Controle de Industrialização (Etapa 291). A API manda valores como TEXTO decimal ("1234.56", "260.0000") — RN-291.02;
 * aqui só se formata para mostrar, nunca se faz conta com float.
 */
export const reais = (txt) => {
  if (txt === null || txt === undefined || txt === '') return '—';
  const neg = String(txt).startsWith('-');
  const [i, d = '00'] = String(txt).replace('-', '').split('.');
  return `${neg ? '−' : ''}R$ ${i.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${(d + '00').slice(0, 2)}`;
};

/** Quantidade sem os zeros à direita: "260.0000" → "260"; "2.5000" → "2,5". */
export const qtd = (txt) => {
  if (txt === null || txt === undefined || txt === '') return '—';
  const neg = String(txt).startsWith('-');
  const [i, d = ''] = String(txt).replace('-', '').split('.');
  const dec = d.replace(/0+$/, '');
  return `${neg ? '−' : ''}${i.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}${dec ? `,${dec}` : ''}`;
};

/** Valor unitário com as casas que vieram, sem zeros à direita além de 2: "8.7650000000" → "8,765". */
export const unitario = (txt) => {
  if (txt === null || txt === undefined || txt === '') return '—';
  const [i, d = ''] = String(txt).split('.');
  let dec = d.replace(/0+$/, '');
  if (dec.length < 2) dec = (dec + '00').slice(0, 2);
  return `${i.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${dec}`;
};

export const data = (s) => {
  if (!s) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(s);
};

export const dataHora = (s) => {
  if (!s) return '';
  const d = new Date(String(s).includes('T') ? s : `${String(s).replace(' ', 'T')}Z`);
  return Number.isNaN(d.getTime()) ? String(s) : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const cnpj = (s) => {
  const d = String(s || '').replace(/\D/g, '');
  return d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : (s || '');
};

/** Texto digitado em pt-BR ("1.234,56") → texto da API ("1234.56"); vazio → ''. */
export const paraApi = (s) => {
  const t = String(s == null ? '' : s).trim().replace(/\s|R\$/g, '');
  if (!t) return '';
  return t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
};

/** Texto da API ("1234.56") → para editar em pt-BR ("1234,56"). */
export const paraCampo = (s) => (s === null || s === undefined ? '' : String(s).replace('.', ','));

export const STATUS_ORDEM = {
  aberta: { rotulo: 'Aberta', cor: 'cinza' },
  em_andamento: { rotulo: 'Em andamento', cor: 'azul' },
  concluida: { rotulo: 'Concluída', cor: 'verde' },
  cancelada: { rotulo: 'Cancelada', cor: 'vermelho' },
};

export const STATUS_DOC = {
  na_fila: { rotulo: 'Na fila', cor: 'cinza' },
  processando: { rotulo: 'Lendo…', cor: 'azul' },
  extraido: { rotulo: 'Lido', cor: 'verde' },
  precisa_revisao: { rotulo: 'Revisar', cor: 'laranja' },
  erro: { rotulo: 'Erro', cor: 'vermelho' },
};

export const STATUS_NOTA = {
  extraido: { rotulo: 'Conferida', cor: 'verde' },
  revisado: { rotulo: 'Revisada', cor: 'verde' },
  precisa_revisao: { rotulo: 'Revisar', cor: 'laranja' },
};

export const TIPO_NOTA = {
  venda: { rotulo: 'Venda', cor: 'azul' },
  devolucao: { rotulo: 'Devolução', cor: 'roxo' },
  remessa: { rotulo: 'Remessa', cor: 'cinza' },
  indefinido: { rotulo: 'Tipo a definir', cor: 'laranja' },
};

export const VINCULO = {
  automatico: { rotulo: 'Automático', cor: 'verde' },
  confirmado: { rotulo: 'Confirmado', cor: 'verde' },
  sugerido: { rotulo: 'Sugerido', cor: 'laranja' },
  sem_orcamento: { rotulo: 'Sem orçamento', cor: 'cinza' },
};

export const ORIGEM = { xml: 'XML', pdf: 'PDF', ia: 'Leitura automática', manual: 'Digitada' };

export const LIMITE_CONFIANCA = 0.9; // RN-291.21: abaixo disto o campo aparece marcado na revisão

export const erroDaApi = (e, padrao) => (e && e.response && e.response.data && e.response.data.error) || padrao;
