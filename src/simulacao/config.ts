// ============================================================
// CONFIGURAÇÃO: todos os "botões" do jogo ficam aqui.
// Nenhum número de regra deve ficar escondido em outro arquivo.
// ============================================================

import { MEIA_VIDA_PADRAO, type NomeEmocao } from './emocoes';

/** Traços de personalidade (modelo Big Five), de 0 a 100. */
export interface Personalidade {
  abertura: number;
  responsabilidade: number;
  extroversao: number;
  amabilidade: number;
  instabilidade: number;
}

export interface Config {
  // ---------- Mundo ----------
  seed: number;
  tamanhoMapa: number; // largura da ilha em unidades (≈ metros "de jogo")
  modo: 'genese' | 'era-moderna';

  // ---------- População ----------
  populacaoInicial: number; // padrão 2.000; pode ir até populacaoMaxima
  populacaoMaxima: number; // limite de segurança (100.000 para PCs fortes)
  gruposIniciais: number; // quantos grupos (tribos) no início

  // ---------- Personalidade inicial (média e variação) ----------
  personalidadeMedia: Personalidade;
  personalidadeVariacao: number; // desvio padrão dos traços

  // ---------- Evolução ----------
  mutacao: number; // 0 a 100: quanto os filhos podem nascer diferentes dos pais

  // ---------- Comida ----------
  arbustos: number; // arbustos com frutas
  frutosPorDia: number; // quanto cada arbusto regenera por dia
  frutosMaxPorArbusto: number;
  saciedadeFruta: number; // quanto 1 fruta reduz a fome
  saciedadeCarne: number; // quanto 1 refeição de carne reduz a fome

  // ---------- Corpo ----------
  fomePorDia: number; // quanto a fome sobe por dia
  energiaGastaPorHora: number;
  energiaRecuperadaPorHora: number;
  idadeAdulta: number; // anos
  idadeMaxFertil: number; // anos (mulheres)
  gestacaoDias: number;
  intervaloMinFilhosAnos: number;
  chanceFilhoPorDia: number; // chance de gravidez por dia para um casal bem alimentado
  expectativaVida: number; // anos (a partir daí a chance de morrer sobe rápido)

  // ---------- Animais (só vacas e ovelhas, começam selvagens) ----------
  vacasIniciais: number;
  ovelhasIniciais: number;
  rebanhosIniciais: number;
  animaisMax: number;
  pastoCrescimentoPorDia: number; // quanto o capim de cada pedaço do mapa cresce por dia (0–100)
  facilidadeDomesticacao: number; // 1 = realista; 3 = bem mais fácil
  leitePorVacaPorDia: number; // comida que cada vaca adulta dá ao dono por dia

  // ---------- Recursos e construções ----------
  arvores: number;
  anosParaArvoreCrescer: number;
  pedreiras: number;
  pedraPorPedreira: number;
  barreiros: number;
  velocidadeConstrucao: number; // 1 = normal

  // ---------- Economia ----------
  conchasPorDia: number; // conchas novas que aparecem nas praias por dia
  trocasParaMoeda: number; // quantas trocas precisam acontecer antes de alguém pensar em dinheiro
  facilidadeDescobertas: number; // 1 = normal (adobe, alvenaria…)

  // ---------- Emoções ----------
  meiaVidaEmocoes: Record<NomeEmocao, number>; // em horas do jogo
  contagioEmocional: number; // 0–1: quanto as emoções passam numa conversa

  // ---------- Conflitos ----------
  permitirRoubos: boolean;
  permitirBrigas: boolean;
  tendenciaRoubo: number; // 1 = normal

  // ---------- Idiomas ----------
  idiomasDiferentesPorGrupo: boolean; // cada grupo inicial com idioma próprio
  diferencaEntreIdiomas: number; // 0–1: quanto os idiomas dos grupos diferem no início
  mudancaIdiomaPorAno: number; // fração das palavras que muda por ano
  idiomasEraModerna: 'reais' | 'inventados';

  // ---------- Cidade (modo Era Moderna) — ver docs/19-cidades.md ----------
  nomeCidade: string; // vazio = sorteia um nome
  quadras: number; // quarteirões por lado (0 = automático pela população)
  idiomaCidade: 'pt' | 'en' | 'es' | 'fr'; // idioma principal (com idiomas reais)
  imigrantes: number; // 0–0.7: parte da população que veio de fora e fala outro idioma
  religioes: { catolica: number; evangelica: number; budista: number; nenhuma: number }; // proporções
  salarioMinimo: number; // R$ por mês
  precoComida: number; // R$ por refeição feita em casa
  aluguelMedio: number; // R$ por mês
  impostoInicial: number; // 0–0.5 (parte do salário e das vendas que vai para a prefeitura)
  desempregoInicial: number; // 0–0.6
  familiasComCarro: number; // 0–1
  anosEntreEleicoes: number;
  chanceIncendio: number; // 1 = normal
  chanceDoenca: number; // 1 = normal
  permitirCorrupcao: boolean;
  permitirProtestos: boolean;
  // ---------- Experimento: tsunami anunciado (só no modo Cidade) ----------
  tsunamiAtivo: boolean; // a cidade fica na costa e os cientistas avisam do tsunami
  tsunamiAnos: number; // daqui a quantos anos a onda chega
  tsunamiAltura: number; // altura prevista da onda (metros); a real varia ±25%
  tsunamiCerteza: number; // 0–1: quão certos os cientistas estão (muda quanto o povo acredita)

  // ---------- Acompanhamento de personagens ----------
  pausarNosAvisos: boolean;
  segundosPausaAviso: number;
  acompanharFilhos: boolean; // filhos de acompanhados entram na lista sozinhos

  // ---------- Tempo ----------
  segundosPorDia: number; // em 1x: 1 dia do jogo = 120 segundos reais (2 minutos)
  diasPorAno: number; // anos normais: 365
  velocidades: number[]; // lista de velocidades disponíveis

  // ---------- Ciência (Fase 3+) ----------
  descobertasSempreCorretas: boolean; // false = podem acreditar em ideias erradas e a ciência corrige
  velocidadeDescobertas: number; // 1 = realista

  // ---------- Poderes de deus ----------
  raioMeteoro: number;
  frutosChuvaDeComida: number;
}

/** Velocidades: câmera lenta (0.1–0.5), 1–5, 10–25 de 5 em 5, depois 50, 75, 100 e de 50 em 50 até 500. */
export const VELOCIDADES_PADRAO = [
  0.1, 0.25, 0.5, 1, 2, 3, 4, 5, 10, 15, 20, 25, 50, 75, 100, 150, 200, 250, 300, 350, 400, 450, 500,
];

export const CONFIG_PADRAO: Config = {
  seed: 42,
  tamanhoMapa: 700,
  modo: 'genese',

  populacaoInicial: 2000,
  populacaoMaxima: 100000,
  gruposIniciais: 10,

  personalidadeMedia: {
    abertura: 50,
    responsabilidade: 50,
    extroversao: 50,
    amabilidade: 50,
    instabilidade: 50,
  },
  personalidadeVariacao: 18,

  mutacao: 10,

  arbustos: 6000,
  frutosPorDia: 1.6,
  frutosMaxPorArbusto: 8,
  saciedadeFruta: 16,
  saciedadeCarne: 55,

  fomePorDia: 35,
  energiaGastaPorHora: 5.5,
  energiaRecuperadaPorHora: 12,
  idadeAdulta: 16,
  idadeMaxFertil: 45,
  gestacaoDias: 270,
  intervaloMinFilhosAnos: 2,
  chanceFilhoPorDia: 0.006,
  expectativaVida: 62,

  vacasIniciais: 260,
  ovelhasIniciais: 420,
  rebanhosIniciais: 26,
  animaisMax: 5000,
  pastoCrescimentoPorDia: 8,
  facilidadeDomesticacao: 1,
  leitePorVacaPorDia: 1.5,

  arvores: 1900,
  anosParaArvoreCrescer: 8,
  pedreiras: 90,
  pedraPorPedreira: 400,
  barreiros: 80,
  velocidadeConstrucao: 1,
  facilidadeDescobertas: 1,
  conchasPorDia: 2,
  trocasParaMoeda: 80,

  meiaVidaEmocoes: { ...MEIA_VIDA_PADRAO },
  contagioEmocional: 0.12,

  permitirRoubos: true,
  permitirBrigas: true,
  tendenciaRoubo: 1,

  idiomasDiferentesPorGrupo: true,
  diferencaEntreIdiomas: 0.6,
  mudancaIdiomaPorAno: 0.02,
  idiomasEraModerna: 'inventados',

  nomeCidade: '',
  quadras: 0,
  idiomaCidade: 'pt',
  imigrantes: 0.08,
  religioes: { catolica: 0.5, evangelica: 0.3, budista: 0.03, nenhuma: 0.17 },
  salarioMinimo: 1500,
  precoComida: 12,
  aluguelMedio: 900,
  impostoInicial: 0.15,
  desempregoInicial: 0.08,
  familiasComCarro: 0.45,
  anosEntreEleicoes: 4,
  chanceIncendio: 1,
  chanceDoenca: 1,
  permitirCorrupcao: true,
  permitirProtestos: true,
  tsunamiAtivo: false,
  tsunamiAnos: 50,
  tsunamiAltura: 12,
  tsunamiCerteza: 0.7,

  pausarNosAvisos: true,
  segundosPausaAviso: 30,
  acompanharFilhos: true,

  segundosPorDia: 120,
  diasPorAno: 365,
  velocidades: VELOCIDADES_PADRAO,

  descobertasSempreCorretas: false,
  velocidadeDescobertas: 1,

  raioMeteoro: 25,
  frutosChuvaDeComida: 400,
};

/** Configurações salvas para testes rápidos. Cada preset só muda o que precisa. */
export const PRESETS: Record<string, { nome: string; descricao: string; mudancas: Partial<Config> }> = {
  padrao: { nome: 'Padrão', descricao: 'Ilha equilibrada, 2.000 pessoas em 10 povos com idiomas próprios', mudancas: {} },
  pequeno: {
    nome: 'Vila pequena',
    descricao: '300 pessoas: bom para acompanhar personagens de perto',
    mudancas: { populacaoInicial: 300, arbustos: 1500, vacasIniciais: 60, ovelhasIniciais: 100, rebanhosIniciais: 8, tamanhoMapa: 400, gruposIniciais: 3, arvores: 650, pedreiras: 35, barreiros: 40 },
  },
  agressivo: {
    nome: 'Povo agressivo',
    descricao: 'Pouca amabilidade e muita instabilidade emocional',
    mudancas: { personalidadeMedia: { abertura: 50, responsabilidade: 40, extroversao: 50, amabilidade: 20, instabilidade: 80 } },
  },
  escassez: {
    nome: 'Escassez de comida',
    descricao: 'Metade da comida: fome, raiva e roubos',
    mudancas: { frutosPorDia: 0.8, vacasIniciais: 120, ovelhasIniciais: 200 },
  },
  babel: {
    nome: 'Babel',
    descricao: '20 povos pequenos com idiomas bem diferentes',
    mudancas: { gruposIniciais: 20, diferencaEntreIdiomas: 0.9 },
  },
  construtores: {
    nome: 'Construtores',
    descricao: 'Descobertas e obras mais rápidas: vilas aparecem logo',
    mudancas: { velocidadeConstrucao: 2.5, facilidadeDescobertas: 4 },
  },
  pastores: {
    nome: 'Pastores',
    descricao: 'Muitos animais e domesticação mais fácil',
    mudancas: { vacasIniciais: 600, ovelhasIniciais: 900, facilidadeDomesticacao: 3 },
  },
  um_idioma: {
    nome: 'Um só idioma',
    descricao: 'Todos falam a mesma língua no início',
    mudancas: { idiomasDiferentesPorGrupo: false },
  },
  grande: {
    nome: 'Mundo grande (PC forte)',
    descricao: '20.000 pessoas num mapa maior',
    mudancas: { populacaoInicial: 20000, tamanhoMapa: 2000, arbustos: 60000, vacasIniciais: 2500, ovelhasIniciais: 4000, rebanhosIniciais: 200, animaisMax: 40000, gruposIniciais: 40, arvores: 15000, pedreiras: 700, barreiros: 600 },
  },
};

// ---------- presets do modo Cidade (Era Moderna) ----------
const CIDADE: Partial<Config> = { modo: 'era-moderna', populacaoInicial: 1200, segundosPorDia: 480, idiomasEraModerna: 'reais', gruposIniciais: 1 };
Object.assign(PRESETS, {
  cidade: { nome: '🏙️ Cidade de hoje', descricao: 'Cidade moderna com 1.200 pessoas: trabalho, escola, comércio, polícia, eleições', mudancas: { ...CIDADE } },
  cidade_pequena: { nome: '🏘️ Cidade pequena', descricao: '400 pessoas: todo mundo se conhece', mudancas: { ...CIDADE, populacaoInicial: 400 } },
  cidade_grande: { nome: '🌆 Cidade grande (PC forte)', descricao: '4.000 pessoas, muitos prédios', mudancas: { ...CIDADE, populacaoInicial: 4000 } },
  cidade_imigrantes: { nome: '🌍 Cidade de imigrantes', descricao: '45% vieram de fora e falam inglês, espanhol ou francês', mudancas: { ...CIDADE, imigrantes: 0.45 } },
  cidade_crise: { nome: '📉 Cidade em crise', descricao: 'Desemprego de 25%, salários baixos, comida cara', mudancas: { ...CIDADE, desempregoInicial: 0.25, salarioMinimo: 1100, precoComida: 18, aluguelMedio: 1100 } },
  cidade_tsunami: { nome: '🌊 Experimento: tsunami em 50 anos', descricao: '500 pessoas numa cidade na costa. Os cientistas avisam: em 50 anos um tsunami vai chegar. O povo escolhe os prefeitos e decide se faz algo. (Cada ano dura 60 dias para dar tempo de ver.)', mudancas: { ...CIDADE, populacaoInicial: 500, diasPorAno: 60, tsunamiAtivo: true, nomeCidade: 'Porto Esperança' } },
  cidade_tensa: { nome: '⚠️ Cidade tensa', descricao: 'Pouca amabilidade, muita instabilidade: crimes, brigas e protestos', mudancas: { ...CIDADE, personalidadeMedia: { abertura: 45, responsabilidade: 40, extroversao: 55, amabilidade: 28, instabilidade: 72 } } },
});

/** Junta a configuração padrão com um preset e com mudanças extras. */
export function criarConfig(preset = 'padrao', extras: Partial<Config> = {}): Config {
  const p = PRESETS[preset] ?? PRESETS.padrao;
  const c: Config = structuredClone(CONFIG_PADRAO);
  Object.assign(c, structuredClone(p.mudancas), structuredClone(extras));
  c.populacaoInicial = Math.min(c.populacaoInicial, c.populacaoMaxima);
  return c;
}

// ---------- Constantes de tempo (derivadas) ----------
export const MINUTOS_POR_DIA = 1440;
/** Cada "tick" da simulação avança 10 minutos do jogo. */
export const MINUTOS_POR_TICK = 10;
export const TICKS_POR_DIA = MINUTOS_POR_DIA / MINUTOS_POR_TICK;
