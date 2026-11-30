/**
 * Barra de formatação ao editar a proposta (27/11/2026: "devo poder colocar em NEGRITO; deve abrir tipo um editor de texto").
 * O jsdom não implementa o comando de edição do navegador: `execCommand` é simulado aqui e o teste confere que a barra o chama
 * certo (e só com a seleção dentro do texto editável). A gravação do HTML com <b> é a da digitação (o evento input), já coberta.
 */
import { instalarBarraDeFormatacao, editavelDaSelecao, COMANDOS_FORMATACAO } from './barraDeFormatacao';

const SELETOR = '.proposal-page[data-generated="1"] [data-clausula-campo="conteudo"]';

function montarDoc() {
  document.body.innerHTML = `
    <div class="proposal-page" data-generated="1">
      <div data-clausula-key="k1">
        <div data-clausula-campo="titulo" contenteditable="true">1. OBJETO</div>
        <div data-clausula-campo="conteudo" contenteditable="true"><p>A atuação da GMP terá caráter consultivo.</p></div>
      </div>
    </div>
    <p id="fora">texto fora</p>`;
  document.execCommand = jest.fn(() => true);
  document.queryCommandState = jest.fn((cmd) => cmd === 'bold');
}
function selecionar(el) {
  const r = document.createRange();
  r.selectNodeContents(el);
  const s = window.getSelection();
  s.removeAllRanges();
  s.addRange(r);
}
const conteudo = () => document.querySelector('[data-clausula-campo="conteudo"] p');

beforeEach(() => { montarDoc(); });

test('instala uma vez so, fora das paginas, sem ser editavel; com os 5 botoes (4 sem a lista)', () => {
  const b1 = instalarBarraDeFormatacao(document, SELETOR);
  const b2 = instalarBarraDeFormatacao(document, SELETOR);
  expect(b1).toBe(b2);
  expect(document.querySelectorAll('#ppe-barra-formatacao')).toHaveLength(1);
  expect(b1.closest('.proposal-page')).toBeNull();
  expect(b1.getAttribute('contenteditable')).toBe('false');
  expect([...b1.querySelectorAll('button')].map((b) => b.getAttribute('data-cmd'))).toEqual(COMANDOS_FORMATACAO.map((c) => c.cmd));
  document.getElementById('ppe-barra-formatacao').remove();
  const semLista = instalarBarraDeFormatacao(document, SELETOR, { comLista: false });
  expect([...semLista.querySelectorAll('button')].map((b) => b.getAttribute('data-cmd'))).not.toContain('insertUnorderedList');
});

test('aparece com o cursor no corpo da clausula (e marca o negrito ligado); some fora dele e no titulo', () => {
  const barra = instalarBarraDeFormatacao(document, SELETOR);
  selecionar(conteudo());
  barra.atualizar();
  expect(barra.style.display).toBe('flex');
  expect(barra.querySelector('[data-cmd="bold"]').getAttribute('aria-pressed')).toBe('true');
  expect(barra.querySelector('[data-cmd="italic"]').getAttribute('aria-pressed')).toBe('false');
  selecionar(document.getElementById('fora'));
  barra.atualizar();
  expect(barra.style.display).toBe('none');
  selecionar(document.querySelector('[data-clausula-campo="titulo"]'));
  barra.atualizar();
  expect(barra.style.display).toBe('none');
});

test('o botao aplica o comando do navegador no trecho selecionado; sem selecao no texto editavel, nao faz nada', () => {
  const barra = instalarBarraDeFormatacao(document, SELETOR);
  selecionar(conteudo());
  barra.querySelector('[data-cmd="bold"]').click();
  expect(document.execCommand).toHaveBeenCalledWith('bold', false, null);
  barra.querySelector('[data-cmd="insertUnorderedList"]').click();
  expect(document.execCommand).toHaveBeenLastCalledWith('insertUnorderedList', false, null);
  document.execCommand.mockClear();
  selecionar(document.getElementById('fora'));
  barra.querySelector('[data-cmd="bold"]').click();
  expect(document.execCommand).not.toHaveBeenCalled();
});

test('apertar o botao nao tira a selecao do texto (mousedown sem efeito padrao)', () => {
  const barra = instalarBarraDeFormatacao(document, SELETOR);
  const ev = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
  barra.querySelector('[data-cmd="bold"]').dispatchEvent(ev);
  expect(ev.defaultPrevented).toBe(true);
});

test('editavelDaSelecao: so o elemento do seletor que esta editavel', () => {
  selecionar(conteudo());
  expect(editavelDaSelecao(document, SELETOR)).toBe(document.querySelector('[data-clausula-campo="conteudo"]'));
  document.querySelector('[data-clausula-campo="conteudo"]').setAttribute('contenteditable', 'false');
  expect(editavelDaSelecao(document, SELETOR)).toBeNull();
});
