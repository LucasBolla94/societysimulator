// ============================================================
// CONFIGURAÇÃO: todos os "botões" do jogo ficam aqui.
// Nenhum número de regra deve ficar escondido em outro arquivo.
// ============================================================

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
  saciedadeCarne: number; // quanto caçar 1 coelho reduz a fome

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

  // ---------- Animais ----------
  coelhosIniciais: number;
  coelhosMax: number;
  lobosIniciais: number;
  lobosMax: number;
  lobosAtacamPessoas: boolean;

  // ---------- Tempo ----------
  segundosPorDia: number; // em 1x: 1 dia do jogo = 30 segundos reais
  diasPorAno: number; // anos normais: 365
  velocidades: number[]; // lista de velocidades disponíveis

  // ---------- Ciência (Fase 3+) ----------
  descobertasSempreCorretas: boolean; // false = podem acreditar em ideias erradas e a ciência corrige
  velocidadeDescobertas: number; // 1 = realista

  // ---------- Poderes de deus ----------
  raioMeteoro: number;
  frutosChuvaDeComida: number;
}

/** Velocidades: 1–5, 10–25 de 5 em 5, depois 50, 75, 100 e de 50 em 50 até 500. */
export const VELOCIDADES_PADRAO = [
  1, 2, 3, 4, 5, 10, 15, 20, 25, 50, 75, 100, 150, 200, 250, 300, 350, 400, 450, 500,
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

  coelhosIniciais: 2500,
  coelhosMax: 4500,
  lobosIniciais: 70,
  lobosMax: 220,
  lobosAtacamPessoas: true,

  segundosPorDia: 30,
  diasPorAno: 365,
  velocidades: VELOCIDADES_PADRAO,

  descobertasSempreCorretas: false,
  velocidadeDescobertas: 1,

  raioMeteoro: 25,
  frutosChuvaDeComida: 400,
};

/** Configurações salvas para testes rápidos. Cada preset só muda o que precisa. */
export const PRESETS: Record<string, { nome: string; descricao: string; mudancas: Partial<Config> }> = {
  padrao: { nome: 'Padrão', descricao: 'Mundo equilibrado, 2.000 pessoas', mudancas: {} },
  pequeno: {
    nome: 'Vila pequena',
    descricao: '300 pessoas: bom para acompanhar indivíduos',
    mudancas: { populacaoInicial: 300, arbustos: 1500, coelhosIniciais: 800, lobosIniciais: 30, tamanhoMapa: 400, gruposIniciais: 3 },
  },
  agressivo: {
    nome: 'Povo agressivo',
    descricao: 'Pouca amabilidade e muita instabilidade emocional',
    mudancas: { personalidadeMedia: { abertura: 50, responsabilidade: 40, extroversao: 50, amabilidade: 20, instabilidade: 80 } },
  },
  escassez: {
    nome: 'Escassez de comida',
    descricao: 'Metade da comida: quem sobrevive?',
    mudancas: { frutosPorDia: 0.8, coelhosIniciais: 1200 },
  },
  lobos: {
    nome: 'Terra dos lobos',
    descricao: 'Muitos lobos famintos',
    mudancas: { lobosIniciais: 400, lobosMax: 1000 },
  },
  grande: {
    nome: 'Mundo grande (PC forte)',
    descricao: '20.000 pessoas num mapa maior',
    mudancas: { populacaoInicial: 20000, tamanhoMapa: 2000, arbustos: 60000, coelhosIniciais: 20000, coelhosMax: 50000, lobosIniciais: 1000, lobosMax: 3000, gruposIniciais: 40 },
  },
};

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
