// Fonte única de verdade do conteúdo comercial. Site e back-end leem daqui.
// PREÇOS: `precoMensal` fica null até a WillCare informar o valor.
// Com null o site mostra "Valor na proposta". Com número (ex.: 49.9) mostra R$ 49,90/mês.

export const EMPRESA = {
  nome: 'WillCare',
  nomeCompleto: 'WillCare Gerenciamento',
  whatsapp: '5531971264856',
  whatsappExibicao: '(31) 97126-4856',
  horario: 'Das 9h às 17h',
};

// condicao: null = sem ressalva informada; texto = ressalva que precisa aparecer junto do item.
export const BENEFICIOS = [
  {
    id: 'telemedicina',
    nome: 'Telemedicina',
    parceiro: 'Rapidoc',
    resumo: 'Consulta por vídeo com clínico geral, a qualquer dia e hora, sem sair de casa.',
    precoMensal: null,
    coberturas: [
      { nome: 'Clínico geral por vídeo, 24 horas', condicao: null },
      { nome: 'Consultas com especialistas, com agendamento', condicao: 'As especialidades variam conforme o plano.' },
      { nome: 'Sessões de psicologia', condicao: 'Conforme o plano contratado.' },
      { nome: 'Consultas de nutrição', condicao: 'Conforme o plano contratado.' },
      { nome: 'Receitas, atestados e pedidos de exame digitais', condicao: 'Enviados por e-mail ou SMS, quando o médico indicar.' },
      { nome: 'Vital Scan: sinais vitais por uma selfie em vídeo', condicao: 'Não substitui avaliação médica.' },
      { nome: 'Inclusão de dependentes', condicao: 'Conforme o plano contratado.' },
    ],
  },
  {
    id: 'farmacia',
    nome: 'Farmácia',
    parceiro: 'RD Saúde (Droga Raia e Drogasil)',
    resumo: 'Desconto em medicamentos na Droga Raia e na Drogasil, pelo convênio Univers.',
    precoMensal: null,
    coberturas: [
      { nome: 'Desconto em medicamentos genéricos e de marca', condicao: 'O percentual depende do plano contratado.' },
      { nome: 'Desconto em exames, vacinas e serviços farmacêuticos', condicao: 'Conforme o plano e a loja.' },
      { nome: 'Lembretes de uso e de recompra do tratamento', condicao: 'Em planos elegíveis.' },
      { nome: 'Vacinação na empresa ou na farmácia', condicao: 'Campanhas agendadas para contratos de empresas.' },
    ],
  },
  {
    id: 'vantagens',
    nome: 'Vantagens do dia a dia',
    parceiro: 'Grupo Zelo (Du Benefícios)',
    resumo: 'Clube de descontos, cashback, cinema e cuidado para o seu pet, com carteirinha virtual.',
    precoMensal: null,
    coberturas: [
      { nome: 'Clube de descontos em lojas físicas e online', condicao: null },
      { nome: 'Cashback, ingressos de cinema e giftcards', condicao: 'Pelo site ou aplicativo do clube.' },
      { nome: 'Descontos em clínicas, hospitais e laboratórios parceiros', condicao: 'Na rede parceira.' },
      { nome: 'Teleconsulta para pets', condicao: 'Conforme o plano contratado.' },
      { nome: 'Carteirinha virtual por CPF', condicao: 'Para titulares e dependentes elegíveis.' },
    ],
  },
  {
    id: 'funeraria',
    nome: 'Assistência funerária',
    parceiro: 'Grupo Zelo',
    resumo: 'Alguém para resolver tudo, dos documentos à cerimônia, quando a família mais precisa.',
    precoMensal: null,
    coberturas: [
      { nome: 'Orientação e apoio com a documentação', condicao: 'Taxas conforme o plano e o município.' },
      { nome: 'Remoção e preparação', condicao: null },
      { nome: 'Urna, ornamentação e coroa de flores', condicao: 'Conforme o plano contratado.' },
      { nome: 'Velório e kit lanche', condicao: 'Conforme o plano contratado.' },
      { nome: 'Sepultamento', condicao: 'Taxas conforme o plano e o município.' },
      { nome: 'Cremação', condicao: 'Quando incluída no plano ou contratada como adicional.' },
      { nome: 'Traslado terrestre ou aéreo', condicao: 'Com limite de distância definido em contrato.' },
      { nome: 'Rede nacional em mais de 2.000 cidades', condicao: 'Rede de atendimento do Grupo Zelo.' },
    ],
  },
];

export const PERFIS = [
  { id: 'individual', nome: 'Para mim' },
  { id: 'familia', nome: 'Para minha família' },
  { id: 'empresa', nome: 'Para minha empresa' },
];

export const AVISO_LEGAL =
  'Benefícios prestados por empresas parceiras. Coberturas, limites, carências e faixas etárias seguem o termo de adesão de cada benefício. Telemedicina e clube de descontos não são plano de saúde.';
