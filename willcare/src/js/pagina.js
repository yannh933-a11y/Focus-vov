// Ajudas pequenas usadas por mais de um módulo.
export const $ = (seletor, raiz = document) => raiz.querySelector(seletor);
export const $$ = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];

export const COMPUTADOR = matchMedia('(min-width: 64rem)');

export const avisar = (nome, detail) => document.dispatchEvent(new CustomEvent(`willcare:${nome}`, { detail }));

// criar('p', { className: 'nota' }, 'texto', outroElemento): o texto entra sempre como texto, nunca como HTML.
export function criar(tag, propriedades = {}, ...filhos) {
  const elemento = Object.assign(document.createElement(tag), propriedades);
  elemento.append(...filhos);
  return elemento;
}
