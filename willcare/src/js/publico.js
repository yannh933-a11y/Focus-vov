// Faixa do topo: Para você, Para a família, Para empresas. Troca o fim do título, o apoio e o botão da abertura.
// Cada opção é um link com o próprio endereço (?para=empresa): dá para compartilhar e funciona vindo das outras páginas.
import { $, $$, COMPUTADOR, avisar } from './pagina.js';

const PARAMETRO = 'para';
const PADRAO = 'individual';
const TEXTOS = {
  individual: {
    fim: 'cuidar de você.',
    apoio: 'A WillCare reúne telemedicina, desconto em medicamentos, clube de vantagens e assistência funerária, em todo o Brasil e sem limite de idade para aderir.',
    botao: 'Contratar',
  },
  familia: {
    fim: 'toda a família.',
    apoio: 'Consulta por vídeo, desconto na farmácia, vantagens do dia a dia e amparo na hora da perda. A inclusão de dependentes segue o plano contratado.',
    botao: 'Contratar para a família',
  },
  empresa: {
    fim: 'a sua equipe.',
    apoio: 'Telemedicina, farmácia e vantagens para quem trabalha com você, com um só atendimento e uma proposta para o tamanho da sua empresa.',
    botao: 'Pedir uma proposta',
  },
};

export function iniciarPublico() {
  const fim = $('[data-publico-fim]');
  if (!fim) return; // fora da página inicial os links só navegam
  const links = $$('[data-publico]');

  function mostrar(id, { animar = false } = {}) {
    const { apoio, botao, fim: texto } = TEXTOS[id];
    for (const link of links) {
      if (link.dataset.publico === id) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    fim.textContent = texto;
    $('[data-publico-apoio]').textContent = apoio;
    $('[data-publico-botao]').textContent = botao;
    avisar('publico', { perfil: id });
    avisar('layout');
    if (!animar || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const deslize = COMPUTADOR.matches ? 'translateY(35%)' : 'none';
    fim.animate([{ opacity: 0, transform: deslize }, { opacity: 1, transform: 'none' }], { duration: COMPUTADOR.matches ? 420 : 180, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  }

  for (const link of links) {
    link.addEventListener('click', (evento) => {
      if (evento.button || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      const id = link.dataset.publico;
      const endereco = new URL(location.href);
      if (id === PADRAO) endereco.searchParams.delete(PARAMETRO);
      else endereco.searchParams.set(PARAMETRO, id);
      history.replaceState(history.state, '', endereco);
      mostrar(id, { animar: true });
    });
  }

  const inicial = new URLSearchParams(location.search).get(PARAMETRO);
  if (Object.hasOwn(TEXTOS, inicial ?? '')) mostrar(inicial);
}
