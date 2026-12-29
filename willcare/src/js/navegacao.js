// Cabeçalho, menu do celular, seção atual, barra fixa e aviso de acordeão.
import { $, $$, COMPUTADOR, avisar, criar } from './pagina.js';

function menuDoCelular() {
  const link = $('[data-menu-abrir]');
  const menu = $('#menu');
  if (!link || !menu?.showModal) return; // sem diálogo, o link continua levando ao rodapé

  const abrir = criar('button', { type: 'button', className: link.className }, 'Menu');
  abrir.setAttribute('aria-haspopup', 'dialog');
  abrir.setAttribute('aria-controls', 'menu');
  link.replaceWith(abrir);

  abrir.addEventListener('click', () => menu.showModal());
  menu.addEventListener('click', (evento) => {
    if (evento.target.closest('a, [data-menu-fechar]')) menu.close();
  });
  COMPUTADOR.addEventListener('change', () => menu.open && menu.close());
}

function secaoAtual() {
  const links = new Map();
  for (const link of $$('.cabecalho-menu a[href^="#"], .menu nav a[href^="#"]')) {
    const secao = document.getElementById(link.hash.slice(1));
    if (secao) links.set(secao, [...(links.get(secao) ?? []), link]);
  }
  // Uma linha imaginária a 40% da tela decide em que seção a pessoa está.
  const observador = new IntersectionObserver((entradas) => {
    for (const { target, isIntersecting } of entradas) {
      for (const link of links.get(target)) {
        if (isIntersecting) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      }
    }
  }, { rootMargin: '-40% 0px -60% 0px' });
  for (const secao of links.keys()) observador.observe(secao);
}

function barraDoCelular() {
  const barra = $('[data-barra]');
  if (!barra) return;
  const visiveis = new Set();
  let digitando = false;
  const atualizar = () => {
    barra.classList.toggle('recolhida', digitando || visiveis.size > 0);
    barra.classList.add('pronta');
  };

  const observador = new IntersectionObserver((entradas) => {
    for (const { target, isIntersecting } of entradas) visiveis[isIntersecting ? 'add' : 'delete'](target);
    atualizar();
  });
  for (const alvo of $$('[data-acoes-abertura], #contratar')) observador.observe(alvo);

  const ehCampo = (alvo) => alvo instanceof Element && alvo.matches('input:not([type="radio"], [type="checkbox"]), select, textarea');
  document.addEventListener('focusin', ({ target }) => { digitando = ehCampo(target); atualizar(); });
  document.addEventListener('focusout', ({ relatedTarget }) => { digitando = ehCampo(relatedTarget); atualizar(); });
}

export function iniciarNavegacao() {
  const cabecalho = $('[data-cabecalho]');
  const aoRolar = () => cabecalho.classList.toggle('rolou', scrollY > 8);
  addEventListener('scroll', aoRolar, { passive: true });
  aoRolar();

  menuDoCelular();
  secaoAtual();
  barraDoCelular();
  // "toggle" não sobe na árvore; por isso a escuta é na fase de captura.
  document.addEventListener('toggle', ({ target }) => target.matches('details') && avisar('layout'), true);
}
