/**
 * Máscara de moeda (BRL) para campos de digitação.
 *
 * Extraído de ProdutoForm.js, onde nasceu como função local. Virou utilitário quando o campo
 * de valor dos acessórios da proposta precisou do mesmo comportamento: nesta base já houve
 * lógica duplicada que divergiu em silêncio (o nome do arquivo do PDF chegou a ter cinco
 * implementações diferentes), então a segunda cópia vira módulo em vez de copiar-e-colar.
 *
 * COMO A DIGITAÇÃO FUNCIONA: o campo é `type="text"` e o usuário digita só dígitos, que
 * entram pela direita como centavos — teclar 8, 7, 9, 0 mostra 0,08 → 0,87 → 8,79 → 87,90.
 * É o comportamento de caixa registradora, o mesmo do resto do sistema. `type="number"` não
 * serve aqui: ele não aceita ponto de milhar e mostraria "8790" cru, que foi a reclamação.
 */

/**
 * Formata para exibição no campo: 8790 -> "8.790,00". Devolve string vazia para valor
 * ausente, para o campo poder ficar em branco com o placeholder à mostra em vez de "0,00".
 */
export function formatarMoedaBR(valor) {
  const n = Number(valor);
  if (valor === '' || valor == null || !isFinite(n)) return '';
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Converte o que foi digitado no valor a guardar: descarta tudo que não é dígito e trata o
 * resto como centavos. "R$ 8.790,00" -> "8790". Campo apagado devolve '' (e não 0), para
 * distinguir "sem valor" de "zero" — o componente decide o que fazer com cada caso.
 */
export function digitadoParaValor(texto) {
  const digitos = String(texto == null ? '' : texto).replace(/\D/g, '');
  return digitos ? String(Number(digitos) / 100) : '';
}

/**
 * Le o valor digitado LIVRE (sem a mascara acima), no formato brasileiro: "1.500", "1.500,00", "1500,5", "R$ 1500" -> 1500 / 1500,5.
 * Um ponto seguido de uma ou duas casas e decimal ("1500.50", colado de planilha); seguido de tres, e milhar. O que for ambiguo ou nao
 * for numero ("1,500.00", "12,345", "abc", "-5") -> `null`: quem chama recusa, em vez de gravar um valor que a pessoa nao digitou.
 */
export function lerValorBR(texto) {
  const t = String(texto == null ? '' : texto).replace(/^\s*R\$/i, '').replace(/\s/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d{0,2})?$/.test(t) || /^\d+(,\d{0,2})?$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
  if (/^\d+\.\d{1,2}$/.test(t)) return Number(t);
  return null;
}

/** Como `lerValorBR`, aceitando o sinal de menos na frente ("-1.500,00", "- R$ 10", "R$ -10"): o saldo de uma conta bancaria. */
export function lerSaldoBR(texto) {
  const m = /^\s*(?:R\$\s*)?[-−](.*)$/i.exec(String(texto == null ? '' : texto));
  if (!m) return lerValorBR(texto);
  const v = lerValorBR(m[1]);
  return v ? -v : v; // null continua null; "-0" vira 0
}
