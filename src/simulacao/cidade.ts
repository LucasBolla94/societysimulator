// ============================================================
// CIDADE (modo Era Moderna) — geração e estrutura
//
// A cidade é uma malha de ruas (como um tabuleiro). Cada quarteirão é
// dividido em lotes: casas, prédios, lojas, escritórios, fábricas,
// escolas, hospital, delegacia, bombeiros, prefeitura, igrejas, parques.
// Tudo é gerado pela seed: a mesma seed dá a mesma cidade.
//
// Ver docs/19-cidades.md
// ============================================================

import { querPrevencao, type EstadoTsunami } from './tsunami';
import { Aleatorio } from './aleatorio';
import type { Config, Personalidade } from './config';
import { MINUTOS_POR_DIA } from './config';
import { TRACOS, type DadosCidade, type Pessoa, type Profissao, type Religiao } from './entidades';
import type { Mundo } from './mundo';
import { gerarNome, gerarSobrenome } from './nomes';
import { ajustarRelacao } from './comportamento';
import { NOMES_RUAS, NOME_IDIOMA_REAL, type CodigoIdioma } from './idiomasReais';
import { criarProtoIdioma, type Idioma } from './idiomas';

// ------------------------------------------------------------
// TIPOS
// ------------------------------------------------------------
export type TipoPredio =
  | 'casa' | 'predio' | 'mercado' | 'padaria' | 'farmacia' | 'restaurante' | 'bar' | 'loja' | 'escritorio' | 'fabrica'
  | 'escola' | 'universidade' | 'hospital' | 'delegacia' | 'bombeiros' | 'prefeitura' | 'igreja' | 'templo' | 'parque' | 'praca';

/** Lado da rua para onde o prédio está virado. */
export type Frente = 'N' | 'S' | 'L' | 'O';

export interface Predio {
  id: number;
  tipo: TipoPredio;
  nome: string;
  x: number; z: number; // centro
  w: number; d: number; // largura (x) e profundidade (z)
  andares: number;
  frente: Frente;
  portaX: number; portaZ: number; // na calçada, em frente à porta
  ruaX: number; ruaZ: number; ruaTipo: 'H' | 'V'; // ponto da rua mais perto da porta
  rua: string; numero: number;
  unidades: number; // moradias (casa = 1; prédio = apartamentos)
  vagas: Partial<Record<Profissao, number>>; // empregos que o lugar oferece
  publico: boolean;
  donoId: number;
  caixa: number; // dinheiro do negócio (R$)
  receitaMes: number; despesaMes: number; receitaHoje: number;
  aberto: boolean; // negócio funcionando (false = fechado, "aluga-se")
  fogo: number; // 0 = sem fogo; cresce até destruir (2.5)
  destruidoAte: number; // -1 = inteiro
  religiao?: Religiao;
  cor: number; // variação de cor (0–1)
  leitos?: number; // hospital
}

export type Plataforma = 'seguranca' | 'social' | 'economia' | 'prevencao';
export const NOME_PLATAFORMA: Record<Plataforma, string> = { seguranca: 'Mais Segurança', social: 'Cuidar das Pessoas', economia: 'Menos Impostos', prevencao: 'Proteger do Tsunami' };

export interface Politica {
  imposto: number; // 0–0.5
  policia: number; saude: number; educacao: number; auxilio: number; // partes do orçamento (somam ~1)
  prevencao?: number; // experimento tsunami: parte da verba livre que vai para a proteção (0–1)
}

export interface Candidato { id: number; plataforma: Plataforma; votos: number; alerta?: number }

export interface EstadoCidade {
  nome: string;
  idioma: CodigoIdioma;
  quadras: number; // por lado
  Q: number; // tamanho do quarteirão (com a rua)
  RUA: number; // largura da rua (com calçadas)
  L: number; // metade do lado da cidade
  ruasX: number[]; ruasZ: number[]; // posição das ruas verticais e horizontais
  nomesRuasX: string[]; nomesRuasZ: string[];
  predios: Predio[];
  despensa: Record<string, number>; // comida guardada por casa ("predio:apto")
  dividas: Record<string, number>; // meses de aluguel atrasado por casa
  proprietarios: Record<string, boolean>; // casa própria (não paga aluguel)
  caixa: number; // dinheiro da prefeitura
  prefeitoId: number;
  plataforma: Plataforma;
  politica: Politica;
  aprovacao: number; // 0–100
  proximaEleicao: number; // minuto
  campanhaDesde: number; // -1 = sem campanha
  candidatos: Candidato[];
  desviado: number; // dinheiro desviado pelo prefeito atual (se houver corrupção)
  escandalos: number;
  demanda: number; // força da economia (1 = normal; crise < 1)
  crisesAte: number;
  protestoAte: number;
  // contadores
  crimesHoje: number; crimesMes: number; presosTotal: number; incendiosTotal: number; falenciasTotal: number; aberturasTotal: number;
  eleicoes: number;
  epidemiaAte: number;
  resultado: Candidato[]; // última eleição
  aprovacaoHist: number[];
  semTeto: number;
  tsunami?: EstadoTsunami; // só no experimento do tsunami
}

/** Empregos: quanto ganha (em salários mínimos), escolaridade mínima e turno. */
export type Turno = 'comercial' | 'loja' | 'noite' | 'restaurante' | 'plantao' | 'fabrica' | 'escola' | 'igreja';
export const PROFISSOES: Record<Profissao, { nome: string; salario: number; escolaridade: number; turno: Turno; emoji: string }> = {
  crianca: { nome: 'Criança', salario: 0, escolaridade: 0, turno: 'comercial', emoji: '🧒' },
  estudante: { nome: 'Estudante', salario: 0, escolaridade: 0, turno: 'escola', emoji: '🎒' },
  universitario: { nome: 'Universitário(a)', salario: 0, escolaridade: 1, turno: 'comercial', emoji: '🎓' },
  aposentado: { nome: 'Aposentado(a)', salario: 1, escolaridade: 0, turno: 'comercial', emoji: '👴' },
  desempregado: { nome: 'Desempregado(a)', salario: 0, escolaridade: 0, turno: 'comercial', emoji: '📄' },
  'do-lar': { nome: 'Cuida da casa', salario: 0, escolaridade: 0, turno: 'comercial', emoji: '🏠' },
  vendedor: { nome: 'Vendedor(a)', salario: 1.2, escolaridade: 1, turno: 'loja', emoji: '🛍️' },
  caixa: { nome: 'Caixa de mercado', salario: 1.1, escolaridade: 0, turno: 'loja', emoji: '🧾' },
  padeiro: { nome: 'Padeiro(a)', salario: 1.3, escolaridade: 0, turno: 'fabrica', emoji: '🥖' },
  farmaceutico: { nome: 'Farmacêutico(a)', salario: 3.5, escolaridade: 3, turno: 'loja', emoji: '💊' },
  cozinheiro: { nome: 'Cozinheiro(a)', salario: 1.5, escolaridade: 0, turno: 'restaurante', emoji: '👨‍🍳' },
  garcom: { nome: 'Garçom/Garçonete', salario: 1.1, escolaridade: 0, turno: 'restaurante', emoji: '🍽️' },
  bartender: { nome: 'Bartender', salario: 1.2, escolaridade: 0, turno: 'noite', emoji: '🍸' },
  operario: { nome: 'Operário(a)', salario: 1.6, escolaridade: 0, turno: 'fabrica', emoji: '🏭' },
  gerente: { nome: 'Gerente', salario: 4.5, escolaridade: 2, turno: 'comercial', emoji: '👔' },
  analista: { nome: 'Analista de escritório', salario: 3.5, escolaridade: 2, turno: 'comercial', emoji: '💼' },
  professor: { nome: 'Professor(a)', salario: 3, escolaridade: 3, turno: 'escola', emoji: '👩‍🏫' },
  medico: { nome: 'Médico(a)', salario: 9, escolaridade: 3, turno: 'plantao', emoji: '🩺' },
  enfermeiro: { nome: 'Enfermeiro(a)', salario: 3, escolaridade: 2, turno: 'plantao', emoji: '💉' },
  policial: { nome: 'Policial', salario: 3.5, escolaridade: 1, turno: 'plantao', emoji: '👮' },
  bombeiro: { nome: 'Bombeiro(a)', salario: 3.5, escolaridade: 1, turno: 'plantao', emoji: '🧑‍🚒' },
  prefeito: { nome: 'Prefeito(a)', salario: 12, escolaridade: 0, turno: 'comercial', emoji: '🏛️' },
  servidor: { nome: 'Servidor(a) público(a)', salario: 2.5, escolaridade: 1, turno: 'comercial', emoji: '🗂️' },
  religioso: { nome: 'Líder religioso(a)', salario: 2, escolaridade: 1, turno: 'igreja', emoji: '⛪' },
  empresario: { nome: 'Dono(a) de negócio', salario: 5, escolaridade: 1, turno: 'comercial', emoji: '💰' },
};

/** Informações de cada tipo de lugar. */
export const LUGARES: Record<TipoPredio, { nome: string; emoji: string; abre: number; fecha: number; domingo: boolean; publico: boolean }> = {
  casa: { nome: 'Casa', emoji: '🏠', abre: 0, fecha: 24, domingo: true, publico: false },
  predio: { nome: 'Prédio residencial', emoji: '🏢', abre: 0, fecha: 24, domingo: true, publico: false },
  mercado: { nome: 'Mercado', emoji: '🛒', abre: 7, fecha: 22, domingo: true, publico: false },
  padaria: { nome: 'Padaria', emoji: '🥖', abre: 6, fecha: 20, domingo: true, publico: false },
  farmacia: { nome: 'Farmácia', emoji: '💊', abre: 7, fecha: 23, domingo: true, publico: false },
  restaurante: { nome: 'Restaurante', emoji: '🍽️', abre: 11, fecha: 23, domingo: true, publico: false },
  bar: { nome: 'Bar', emoji: '🍺', abre: 16, fecha: 26, domingo: true, publico: false },
  loja: { nome: 'Loja', emoji: '🛍️', abre: 9, fecha: 20, domingo: false, publico: false },
  escritorio: { nome: 'Escritório', emoji: '💼', abre: 8, fecha: 18, domingo: false, publico: false },
  fabrica: { nome: 'Fábrica', emoji: '🏭', abre: 6, fecha: 22, domingo: false, publico: false },
  escola: { nome: 'Escola', emoji: '🏫', abre: 7, fecha: 18, domingo: false, publico: true },
  universidade: { nome: 'Universidade', emoji: '🎓', abre: 7, fecha: 22, domingo: false, publico: true },
  hospital: { nome: 'Hospital', emoji: '🏥', abre: 0, fecha: 24, domingo: true, publico: true },
  delegacia: { nome: 'Delegacia', emoji: '🚓', abre: 0, fecha: 24, domingo: true, publico: true },
  bombeiros: { nome: 'Corpo de Bombeiros', emoji: '🚒', abre: 0, fecha: 24, domingo: true, publico: true },
  prefeitura: { nome: 'Prefeitura', emoji: '🏛️', abre: 8, fecha: 17, domingo: false, publico: true },
  igreja: { nome: 'Igreja', emoji: '⛪', abre: 7, fecha: 21, domingo: true, publico: false },
  templo: { nome: 'Templo budista', emoji: '🛕', abre: 7, fecha: 20, domingo: true, publico: false },
  parque: { nome: 'Parque', emoji: '🌳', abre: 6, fecha: 22, domingo: true, publico: true },
  praca: { nome: 'Praça', emoji: '⛲', abre: 0, fecha: 24, domingo: true, publico: true },
};

export const NOME_RELIGIAO: Record<Religiao, string> = { catolica: 'Católica', evangelica: 'Evangélica', budista: 'Budista', nenhuma: 'Sem religião' };

// ------------------------------------------------------------
// TAMANHO
// ------------------------------------------------------------
export const Q = 30; // quarteirão + rua
export const RUA = 8; // largura da rua com calçadas
export const VEL_A_PE = 22; // unidades por tick (10 min)
export const VEL_CARRO = 65;
export const VEL_EMERGENCIA = 110;

/** Quantos quarteirões por lado a cidade precisa para a população. */
export function quadrasPara(cfg: Config): number {
  if (cfg.quadras > 0) return Math.max(4, Math.min(40, Math.round(cfg.quadras)));
  return Math.max(5, Math.min(36, Math.round(Math.sqrt(cfg.populacaoInicial / 13))));
}
/** Metade do lado da cidade (para o terreno ficar plano ali). */
export function metadeCidade(cfg: Config): number {
  return (quadrasPara(cfg) * Q) / 2;
}

// ------------------------------------------------------------
// GERAÇÃO
// ------------------------------------------------------------
const PREFIXO_CIDADE = ['Nova', 'Santa', 'São', 'Porto', 'Vila', 'Bela', 'Monte', 'Campo', 'Vale', 'Rio'];
const NUCLEO_CIDADE = ['Itaré', 'Miraluz', 'Avelina', 'Cordeiral', 'Brisamar', 'Valdora', 'Alvorada', 'Serena', 'Aurélia', 'Jaciara', 'Marindó', 'Esmeril', 'Tarumã', 'Celestina', 'Poranga'];

/** Cria a cidade (ruas e prédios) e a população com casas, empregos e escolas. */
export function criarCidade(m: Mundo): void {
  const cfg = m.cfg;
  const rng = new Aleatorio(cfg.seed * 977 + 31);
  const idioma: CodigoIdioma = cfg.idiomasEraModerna === 'reais' ? cfg.idiomaCidade : 'pt';
  const N = quadrasPara(cfg);
  const L = (N * Q) / 2;
  const ruasX: number[] = [], ruasZ: number[] = [];
  for (let i = 0; i <= N; i++) { ruasX.push(-L + i * Q); ruasZ.push(-L + i * Q); }
  const nomesRuas = [...NOMES_RUAS[idioma].nomes];
  rng.embaralhar(nomesRuas);
  const meio = Math.floor(N / 2);
  const nomeRua = (i: number, vertical: boolean) => {
    const base = nomesRuas[(i * 2 + (vertical ? 1 : 0)) % nomesRuas.length];
    const av = i === meio || i === 0 || i === N;
    const t = NOMES_RUAS[idioma];
    return idioma === 'en' ? `${base} ${av ? t.avenida : t.rua}` : `${av ? t.avenida : t.rua} ${base}`;
  };
  const c: EstadoCidade = {
    nome: cfg.nomeCidade || `${rng.escolher(PREFIXO_CIDADE)} ${rng.escolher(NUCLEO_CIDADE)}`,
    idioma, quadras: N, Q, RUA, L, ruasX, ruasZ,
    nomesRuasX: ruasX.map((_, i) => nomeRua(i, true)), nomesRuasZ: ruasZ.map((_, i) => nomeRua(i, false)),
    predios: [], despensa: {}, dividas: {}, proprietarios: {},
    caixa: cfg.populacaoInicial * 600, prefeitoId: 0, plataforma: 'economia',
    politica: { imposto: cfg.impostoInicial, policia: 0.3, saude: 0.3, educacao: 0.3, auxilio: 0.1 },
    aprovacao: 55, proximaEleicao: 0, campanhaDesde: -1, candidatos: [], desviado: 0, escandalos: 0,
    demanda: 1, crisesAte: -1, protestoAte: -1,
    crimesHoje: 0, crimesMes: 0, presosTotal: 0, incendiosTotal: 0, falenciasTotal: 0, aberturasTotal: 0, eleicoes: 0,
    epidemiaAte: -1, resultado: [], aprovacaoHist: [], semTeto: 0,
  };
  m.cidade = c;
  gerarPredios(m, c, rng);
  criarPopulacao(m, c, rng);
  // primeira eleição: daqui a 1 ano (o prefeito inicial já está no cargo)
  c.proximaEleicao = m.minuto + Math.round(cfg.diasPorAno * 0.9) * MINUTOS_POR_DIA;
}

/** Quadra (i,j) → zona. */
function zonaDe(N: number, i: number, j: number): 'centro' | 'anel' | 'suburbio' | 'industria' {
  const cx = (i + 0.5) / N - 0.5, cz = (j + 0.5) / N - 0.5;
  const r = Math.max(Math.abs(cx), Math.abs(cz)) * 2; // 0 no meio, 1 na borda
  if (j === N - 1 && i >= Math.floor(N * 0.55)) return 'industria'; // um canto da cidade é industrial
  if (r < 0.34) return 'centro';
  if (r < 0.7) return 'anel';
  return 'suburbio';
}

function gerarPredios(m: Mundo, c: EstadoCidade, rng: Aleatorio): void {
  const cfg = m.cfg;
  const N = c.quadras;
  const pop = cfg.populacaoInicial;
  const livres: [number, number][] = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) livres.push([i, j]);
  const ocupada = new Set<string>();
  const pegar = (i: number, j: number) => { ocupada.add(`${i},${j}`); };
  const meio = Math.floor(N / 2);

  // quarteirões especiais (inteiros)
  const especiais: TipoPredio[] = ['praca', 'prefeitura'];
  especiais.push('hospital');
  for (let k = 1; k < Math.ceil(pop / 3000); k++) especiais.push('hospital');
  const nEscolas = Math.max(1, Math.round((pop * 0.17) / 380));
  for (let k = 0; k < nEscolas; k++) especiais.push('escola');
  if (pop >= 700) especiais.push('universidade');
  const nParques = Math.max(1, Math.round((N * N) / 22));
  for (let k = 0; k < nParques; k++) especiais.push('parque');

  // praça no meio, prefeitura ao lado
  const posicoes = new Map<TipoPredio, [number, number][]>();
  const marcar = (t: TipoPredio, i: number, j: number) => { pegar(i, j); if (!posicoes.has(t)) posicoes.set(t, []); posicoes.get(t)!.push([i, j]); };
  marcar('praca', meio, meio);
  marcar('prefeitura', Math.min(N - 1, meio + 1), meio);
  // o resto espalhado no anel (longe uns dos outros)
  const candidatos = livres.filter(([i, j]) => !ocupada.has(`${i},${j}`) && zonaDe(N, i, j) !== 'industria');
  rng.embaralhar(candidatos);
  for (const t of especiais.slice(2)) {
    let melhor: [number, number] | null = null, melhorNota = -1e9;
    for (const [i, j] of candidatos.slice(0, 60)) {
      if (ocupada.has(`${i},${j}`)) continue;
      let dist = 1e9;
      for (const lista of posicoes.values()) for (const [a, b] of lista) dist = Math.min(dist, Math.abs(a - i) + Math.abs(b - j));
      const zona = zonaDe(N, i, j);
      const nota = Math.min(dist, 5) + (zona === 'anel' ? 1.5 : zona === 'centro' && t !== 'parque' ? 1 : 0) + rng.num();
      if (nota > melhorNota) { melhorNota = nota; melhor = [i, j]; }
    }
    if (melhor) marcar(t, melhor[0], melhor[1]);
  }

  // cada quarteirão vira lotes
  const lotes: { i: number; j: number; k: number; zona: string }[] = [];
  const quadrasCasas = new Set<string>();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const chave = `${i},${j}`;
    const zona = zonaDe(N, i, j);
    if (ocupada.has(chave)) continue;
    if (zona === 'industria') { marcar('fabrica', i, j); continue; }
    // quarteirão de casas (8 casas) ou de 4 lotes
    const casas = zona === 'suburbio' ? rng.chance(0.78) : zona === 'anel' ? rng.chance(0.38) : false;
    if (casas) { quadrasCasas.add(chave); continue; }
    for (let k = 0; k < 4; k++) lotes.push({ i, j, k, zona });
  }

  // tipos dos lotes: garante o mínimo de cada serviço e enche o resto pela zona
  const minimo: [TipoPredio, number][] = [
    ['mercado', Math.max(1, Math.round(pop / 420))], ['padaria', Math.max(1, Math.round(pop / 550))], ['farmacia', Math.max(1, Math.round(pop / 700))],
    ['restaurante', Math.max(1, Math.round(pop / 320))], ['bar', Math.max(1, Math.round(pop / 300))], ['loja', Math.max(1, Math.round(pop / 260))],
    ['delegacia', Math.max(1, Math.round(pop / 1800))], ['bombeiros', Math.max(1, Math.round(pop / 2500))],
    ['igreja', Math.max(1, Math.round((pop * (cfg.religioes.catolica + cfg.religioes.evangelica)) / 600))],
    ['templo', pop * cfg.religioes.budista >= 25 ? 1 : 0],
  ];
  rng.embaralhar(lotes);
  const tipoLote = new Map<number, TipoPredio>();
  let li = 0;
  // serviços públicos de bairro ficam no anel; comércio prefere o centro e as esquinas
  for (const [t, n] of minimo) {
    for (let q = 0; q < n && li < lotes.length; q++) {
      // procura um lote na zona que combina
      const quer = t === 'delegacia' || t === 'bombeiros' || t === 'igreja' || t === 'templo' ? 'anel' : rng.chance(0.5) ? 'centro' : 'anel';
      let idx = lotes.findIndex((l, x) => !tipoLote.has(x) && l.zona === quer);
      if (idx < 0) idx = lotes.findIndex((_, x) => !tipoLote.has(x));
      if (idx < 0) break;
      tipoLote.set(idx, t);
    }
  }
  lotes.forEach((l, x) => {
    if (tipoLote.has(x)) return;
    const r = rng.num();
    let t: TipoPredio;
    if (l.zona === 'centro') t = r < 0.34 ? 'escritorio' : r < 0.78 ? 'predio' : r < 0.86 ? 'loja' : r < 0.91 ? 'restaurante' : r < 0.95 ? 'bar' : 'padaria';
    else if (l.zona === 'anel') t = r < 0.66 ? 'predio' : r < 0.74 ? 'loja' : r < 0.8 ? 'escritorio' : r < 0.86 ? 'mercado' : r < 0.91 ? 'bar' : r < 0.96 ? 'restaurante' : 'padaria';
    else t = r < 0.6 ? 'predio' : r < 0.72 ? 'mercado' : r < 0.84 ? 'bar' : r < 0.92 ? 'padaria' : 'loja';
    tipoLote.set(x, t);
  });

  // ---- cria os prédios ----
  const novo = (tipo: TipoPredio, x: number, z: number, w: number, d: number, andares: number, frente: Frente): Predio => {
    const p: Predio = {
      id: m.proximoId++, tipo, nome: LUGARES[tipo].nome, x, z, w, d, andares, frente,
      portaX: x, portaZ: z, ruaX: x, ruaZ: z, ruaTipo: 'H', rua: '', numero: 0,
      unidades: 0, vagas: {}, publico: LUGARES[tipo].publico, donoId: 0, caixa: 0, receitaMes: 0, despesaMes: 0, receitaHoje: 0,
      aberto: true, fogo: 0, destruidoAte: -1, cor: rng.num(),
    };
    calcularPorta(c, p);
    c.predios.push(p);
    return p;
  };
  const x0 = (i: number) => c.ruasX[i] + RUA / 2; // começo do miolo do quarteirão
  const z0 = (j: number) => c.ruasZ[j] + RUA / 2;
  const miolo = Q - RUA; // 22

  // quarteirões inteiros
  for (const [t, lista] of posicoes) {
    for (const [i, j] of lista) {
      const cx = x0(i) + miolo / 2, cz = z0(j) + miolo / 2;
      const frente: Frente = j < meio ? 'S' : 'N';
      const tam = t === 'praca' || t === 'parque' ? [miolo, miolo, 0] : t === 'hospital' ? [18, 16, 5] : t === 'prefeitura' ? [16, 12, 3] : t === 'universidade' ? [19, 17, 4] : t === 'escola' ? [18, 14, 2] : [20, 18, 2];
      const p = novo(t, cx, cz, tam[0], tam[1], tam[2], t === 'prefeitura' ? 'O' : frente);
      if (t === 'hospital') p.leitos = 30 + p.andares * 10;
    }
  }
  // quarteirões de casas: 4 casas viradas para cada uma das duas ruas horizontais
  for (const chave of quadrasCasas) {
    const [i, j] = chave.split(',').map(Number);
    for (let lado = 0; lado < 2; lado++) {
      for (let k = 0; k < 4; k++) {
        const cx = x0(i) + 2.75 + k * 5.5;
        const cz = z0(j) + (lado === 0 ? 5.5 : miolo - 5.5);
        novo('casa', cx, cz, 4.6, 6.5, rng.chance(0.25) ? 2 : 1, lado === 0 ? 'N' : 'S');
      }
    }
  }
  // lotes (2×2 por quarteirão, 11×11 cada)
  lotes.forEach((l, x) => {
    const t = tipoLote.get(x)!;
    const lx = l.k % 2, lz = Math.floor(l.k / 2);
    const cx = x0(l.i) + 5.5 + lx * 11, cz = z0(l.j) + 5.5 + lz * 11;
    const frente: Frente = lz === 0 ? 'N' : 'S';
    let andares = 1, w = 9.5, d = 9.5;
    if (t === 'predio') andares = l.zona === 'centro' ? rng.inteiro(8, 18) : l.zona === 'anel' ? rng.inteiro(4, 9) : rng.inteiro(3, 5);
    else if (t === 'escritorio') andares = l.zona === 'centro' ? rng.inteiro(10, 24) : rng.inteiro(4, 8);
    else if (t === 'mercado') { andares = 1; w = 10.4; d = 10.4; }
    else if (t === 'igreja' || t === 'templo') andares = 2;
    else if (t === 'delegacia' || t === 'bombeiros') andares = 2;
    else andares = rng.chance(0.6) ? 1 : 2; // comércio com sobrado
    novo(t, cx, cz, w, d, andares, frente);
  });

  // nomes de rua e número, unidades e vagas
  for (const p of c.predios) {
    p.unidades = p.tipo === 'casa' ? 1 : p.tipo === 'predio' ? p.andares * 4 : 0;
    p.vagas = vagasIniciais(p, pop);
    if (p.tipo === 'igreja') p.religiao = rng.chance(cfg.religioes.catolica / Math.max(0.01, cfg.religioes.catolica + cfg.religioes.evangelica)) ? 'catolica' : 'evangelica';
    if (p.tipo === 'templo') p.religiao = 'budista';
  }
  // garante uma igreja de cada (se houver fiéis)
  const igrejas = c.predios.filter((p) => p.tipo === 'igreja');
  if (igrejas.length >= 2 && cfg.religioes.catolica > 0 && cfg.religioes.evangelica > 0) {
    if (!igrejas.some((p) => p.religiao === 'catolica')) igrejas[0].religiao = 'catolica';
    if (!igrejas.some((p) => p.religiao === 'evangelica')) igrejas[1].religiao = 'evangelica';
  }
}

/** Porta: no meio do lado virado para a rua. Também guarda o ponto da rua e o endereço. */
export function calcularPorta(c: EstadoCidade, p: Predio): void {
  const meiaW = p.w / 2, meiaD = p.d / 2;
  const off = 0.9; // calçada
  // rua mais perto em cada direção
  const iz = Math.round((p.z + c.L) / c.Q), ix = Math.round((p.x + c.L) / c.Q);
  if (p.frente === 'N' || p.frente === 'S') {
    // rua horizontal acima (N, z menor) ou abaixo (S, z maior)
    const jRua = p.frente === 'N' ? Math.floor((p.z + c.L) / c.Q) : Math.ceil((p.z + c.L) / c.Q);
    const zr = c.ruasZ[Math.max(0, Math.min(c.quadras, jRua))];
    p.portaX = p.x; p.portaZ = zr + (p.frente === 'N' ? RUA / 2 - off : -(RUA / 2 - off));
    p.ruaX = p.x; p.ruaZ = zr; p.ruaTipo = 'H';
    p.rua = c.nomesRuasZ[Math.max(0, Math.min(c.quadras, jRua))];
    p.numero = Math.max(1, Math.round((p.x + c.L) * 2)) * 2 + (p.frente === 'N' ? 0 : 1);
  } else {
    const iRua = p.frente === 'O' ? Math.floor((p.x + c.L) / c.Q) : Math.ceil((p.x + c.L) / c.Q);
    const xr = c.ruasX[Math.max(0, Math.min(c.quadras, iRua))];
    p.portaX = xr + (p.frente === 'O' ? RUA / 2 - off : -(RUA / 2 - off)); p.portaZ = p.z;
    p.ruaX = xr; p.ruaZ = p.z; p.ruaTipo = 'V';
    p.rua = c.nomesRuasX[Math.max(0, Math.min(c.quadras, iRua))];
    p.numero = Math.max(1, Math.round((p.z + c.L) * 2)) * 2 + (p.frente === 'O' ? 0 : 1);
  }
  void meiaW; void meiaD; void iz; void ix;
}

/** Empregos que cada lugar oferece no começo. */
function vagasIniciais(p: Predio, pop: number): Partial<Record<Profissao, number>> {
  switch (p.tipo) {
    case 'mercado': return { caixa: 3, vendedor: 2, gerente: 1 };
    case 'padaria': return { padeiro: 2, vendedor: 1 };
    case 'farmacia': return { farmaceutico: 1, vendedor: 2 };
    case 'restaurante': return { cozinheiro: 2, garcom: 3, gerente: 1 };
    case 'bar': return { bartender: 2, garcom: 1 };
    case 'loja': return { vendedor: 3, gerente: 1 };
    case 'escritorio': return { analista: Math.max(4, p.andares * 2), gerente: Math.max(1, Math.round(p.andares / 4)) };
    case 'fabrica': return { operario: 26, gerente: 2, analista: 2 };
    case 'escola': return { professor: Math.max(6, Math.round((pop * 0.17) / 25 / Math.max(1, Math.round((pop * 0.17) / 380)))), servidor: 3 };
    case 'universidade': return { professor: 14, servidor: 4 };
    case 'hospital': return { medico: Math.max(4, Math.round(pop / 300)), enfermeiro: Math.max(6, Math.round(pop / 150)), servidor: 4 };
    case 'delegacia': return { policial: Math.max(6, Math.round(pop / 110)) };
    case 'bombeiros': return { bombeiro: Math.max(5, Math.round(pop / 200)) };
    case 'prefeitura': return { servidor: Math.max(6, Math.round(pop / 120)) };
    case 'igreja': case 'templo': return { religioso: 1 };
    case 'parque': return { servidor: 1 };
    default: return {};
  }
}

// ------------------------------------------------------------
// POPULAÇÃO
// ------------------------------------------------------------
export const chaveCasa = (casa: number, apto: number) => `${casa}:${apto}`;

function novosDados(): DadosCidade {
  return {
    casa: 0, apto: 0, trabalho: 0, profissao: 'crianca', salario: 0, escola: 0, escolaridade: 0, religiao: 'nenhuma', fe: 0, carro: false,
    lugar: 0, destino: 0, atividade: 'em-casa', ate: 0, rota: null, rotaD: null, s0: 0, s1: 0, deCarro: false,
    presoAte: -1, doente: 0, contagioso: false, faltas: 0, desempregadoDesde: -1, admissao: 0, voto: 0, vitimaAte: -1, chamado: 0, ficha: 0,
  };
}
export { novosDados as novosDadosCidade };

function sortearReligiao(rng: Aleatorio, r: Config['religioes']): Religiao {
  const tot = r.catolica + r.evangelica + r.budista + r.nenhuma || 1;
  let x = rng.num() * tot;
  if ((x -= r.catolica) < 0) return 'catolica';
  if ((x -= r.evangelica) < 0) return 'evangelica';
  if ((x -= r.budista) < 0) return 'budista';
  return 'nenhuma';
}

function criarPopulacao(m: Mundo, c: EstadoCidade, rng: Aleatorio): void {
  const cfg = m.cfg;
  const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

  // ---- idiomas: o da cidade + os dos imigrantes ----
  const idiomas = new Map<CodigoIdioma, Idioma>();
  const usarReais = cfg.idiomasEraModerna === 'reais';
  const criarIdioma = (cod: CodigoIdioma, i: number): Idioma => {
    const base = criarProtoIdioma(m.rng, m.proximoId++);
    if (usarReais) { base.real = cod; base.nome = NOME_IDIOMA_REAL[cod]; }
    else if (i > 0) base.nome = base.nome + ' ' + i;
    m.idiomas.set(base.id, base);
    idiomas.set(cod, base);
    return base;
  };
  criarIdioma(c.idioma, 0);
  const estrangeiros = (['en', 'es', 'fr', 'pt'] as CodigoIdioma[]).filter((x) => x !== c.idioma).slice(0, 3);
  if (cfg.imigrantes > 0) estrangeiros.forEach((cod, i) => criarIdioma(cod, i + 1));
  const idiomaLocal = idiomas.get(c.idioma)!;

  // ---- moradias disponíveis (embaralhadas) ----
  const moradias: { casa: number; apto: number; tipo: 'casa' | 'apto' }[] = [];
  for (const p of c.predios) {
    if (p.tipo === 'casa') moradias.push({ casa: p.id, apto: 0, tipo: 'casa' });
    if (p.tipo === 'predio') for (let a = 1; a <= p.unidades; a++) moradias.push({ casa: p.id, apto: Math.ceil(a / 4) * 100 + ((a - 1) % 4) + 1, tipo: 'apto' });
  }
  rng.embaralhar(moradias);
  let iMoradia = 0;

  // ---- famílias ----
  const estilo = () => ({ pele: rng.num(), cabelo: rng.num(), roupa: rng.num() });
  const pers = (): Personalidade => {
    const p = {} as Personalidade;
    for (const t of TRACOS) p[t] = limitar(rng.normal(cfg.personalidadeMedia[t], cfg.personalidadeVariacao), 0, 100);
    return p;
  };
  const familias: Pessoa[][] = [];
  const minDia = MINUTOS_POR_DIA * cfg.diasPorAno;
  let total = 0;
  while (total < cfg.populacaoInicial) {
    const r = rng.num();
    const imigrante = cfg.imigrantes > 0 && rng.chance(cfg.imigrantes);
    const lingua = imigrante ? rng.escolher(estrangeiros) : c.idioma;
    const idi = idiomas.get(lingua) ?? idiomaLocal;
    const grupo = imigrante ? 2 + estrangeiros.indexOf(lingua) : 1;
    const sobrenome = gerarSobrenome(rng);
    const religiao = sortearReligiao(rng, cfg.religioes);
    const e = estilo();
    const membros: { idade: number; sexo: 'M' | 'F'; papel: 'adulto' | 'filho' }[] = [];
    if (r < 0.42) { // casal com filhos
      const ia = rng.entre(27, 52);
      membros.push({ idade: ia, sexo: 'M', papel: 'adulto' }, { idade: limitar(ia + rng.normal(-1.5, 3), 20, 60), sexo: 'F', papel: 'adulto' });
      const nf = rng.inteiro(1, 3);
      for (let k = 0; k < nf; k++) membros.push({ idade: limitar(rng.entre(0, ia - 20), 0, 24), sexo: rng.chance(0.5) ? 'M' : 'F', papel: 'filho' });
    } else if (r < 0.57) { // casal sem filhos
      const ia = rng.entre(22, 45);
      membros.push({ idade: ia, sexo: 'M', papel: 'adulto' }, { idade: limitar(ia + rng.normal(-1, 3), 19, 60), sexo: 'F', papel: 'adulto' });
    } else if (r < 0.67) { // mãe ou pai solo
      const ia = rng.entre(22, 48);
      membros.push({ idade: ia, sexo: rng.chance(0.8) ? 'F' : 'M', papel: 'adulto' });
      const nf = rng.inteiro(1, 2);
      for (let k = 0; k < nf; k++) membros.push({ idade: limitar(rng.entre(0, ia - 18), 0, 20), sexo: rng.chance(0.5) ? 'M' : 'F', papel: 'filho' });
    } else if (r < 0.88) { // mora sozinho(a)
      membros.push({ idade: rng.chance(0.7) ? rng.entre(19, 40) : rng.entre(40, 85), sexo: rng.chance(0.5) ? 'M' : 'F', papel: 'adulto' });
    } else { // casal de idosos
      const ia = rng.entre(62, 85);
      membros.push({ idade: ia, sexo: 'M', papel: 'adulto' }, { idade: limitar(ia + rng.normal(-2, 3), 58, 90), sexo: 'F', papel: 'adulto' });
    }
    // casa: famílias com filhos preferem casas; quem mora só, apartamentos
    let k = -1;
    const querCasa = membros.length >= 3 ? 0.65 : membros.length === 1 ? 0.2 : 0.4;
    for (let tries = iMoradia; tries < Math.min(moradias.length, iMoradia + 12); tries++) {
      if ((moradias[tries].tipo === 'casa') === rng.chance(querCasa)) { k = tries; break; }
    }
    if (k < 0) k = iMoradia;
    if (k >= moradias.length) break; // cidade cheia
    [moradias[iMoradia], moradias[k]] = [moradias[k], moradias[iMoradia]];
    const mor = moradias[iMoradia++];
    const chave = chaveCasa(mor.casa, mor.apto);
    const predio = c.predios.find((p) => p.id === mor.casa)!;
    c.despensa[chave] = rng.entre(8, 25);
    c.dividas[chave] = 0;
    c.proprietarios[chave] = rng.chance(mor.tipo === 'casa' ? 0.55 : 0.3);

    const fam: Pessoa[] = [];
    for (const mb of membros) {
      const p = m.novaPessoa({
        x: predio.portaX, z: predio.portaZ, sexo: mb.sexo, p: pers(), genVel: rng.normal(1, 0.06),
        nascimento: m.minuto - mb.idade * minDia, geracao: 1, grupoId: grupo, idioma: idi.id,
        pele: limitar(e.pele + rng.normal(0, imigrante ? 0.1 : 0.3), 0, 1),
        cabelo: limitar(e.cabelo + rng.normal(0, 0.3), 0, 1),
        roupa: rng.num(), sobrenome,
      });
      p.cid = novosDados();
      p.cid.casa = mor.casa; p.cid.apto = mor.apto; p.cid.lugar = mor.casa;
      p.emCasa = true;
      p.fome = rng.entre(10, 35);
      p.cid.religiao = mb.papel === 'filho' && rng.chance(0.85) ? religiao : rng.chance(0.85) ? religiao : sortearReligiao(rng, cfg.religioes);
      p.cid.fe = p.cid.religiao === 'nenhuma' ? 0 : limitar(rng.normal(45, 25), 0, 100);
      // fala o idioma da cidade? imigrantes: depende de quanto tempo (adultos 15–75%, crianças mais)
      if (imigrante) p.fluencia[idiomaLocal.id] = limitar(mb.idade < 15 ? rng.entre(50, 95) : rng.entre(10, 75), 0, 100);
      fam.push(p);
    }
    // laços de família
    const adultos = fam.filter((_, x) => membros[x].papel === 'adulto');
    const filhos = fam.filter((_, x) => membros[x].papel === 'filho');
    if (adultos.length === 2) m.unir(adultos[0], adultos[1], false);
    for (const f of filhos) {
      const mae = adultos.find((a) => a.sexo === 'F'), pai = adultos.find((a) => a.sexo === 'M');
      if (mae) { f.maeId = mae.id; mae.filhos++; }
      if (pai) { f.paiId = pai.id; pai.filhos++; }
      const reg = m.registro.get(f.id)!;
      reg.maeId = f.maeId; reg.paiId = f.paiId;
      for (const a of adultos) { ajustarRelacao(a, f.id, rng.entre(55, 90)); ajustarRelacao(f, a.id, rng.entre(40, 85)); }
      for (const g of filhos) if (g !== f) ajustarRelacao(f, g.id, rng.entre(20, 70));
    }
    // carro: famílias com mais renda têm mais chance (renda definida depois; aqui por sorte)
    const temCarro = rng.chance(cfg.familiasComCarro);
    for (const p of fam) if (p.cid) p.cid.carro = temCarro && m.idadeAnos(p) >= 18;
    familias.push(fam);
    total += fam.length;
  }

  // ---- escolaridade, escola e emprego ----
  const pessoas = m.pessoas;
  for (const p of pessoas) {
    const d = p.cid!;
    const idade = m.idadeAnos(p);
    if (idade < 18) { d.escolaridade = 0; continue; }
    const nota = (p.p.responsabilidade + p.p.abertura) / 200 + rng.normal(0, 0.18);
    d.escolaridade = nota > 0.72 ? 3 : nota > 0.58 ? 2 : nota > 0.4 ? 1 : 0;
  }
  const escolas = c.predios.filter((x) => x.tipo === 'escola');
  const universidade = c.predios.find((x) => x.tipo === 'universidade');
  const pertoDe = <T extends Predio>(lista: T[], x: number, z: number) => lista.reduce((a, b) => ((b.x - x) ** 2 + (b.z - z) ** 2 < (a.x - x) ** 2 + (a.z - z) ** 2 ? b : a));
  const porId = new Map(c.predios.map((x) => [x.id, x]));

  // vagas (lista com uma entrada por posto)
  const postos: { predio: Predio; prof: Profissao }[] = [];
  for (const pr of c.predios) for (const [prof, n] of Object.entries(pr.vagas)) for (let k = 0; k < (n ?? 0); k++) postos.push({ predio: pr, prof: prof as Profissao });
  rng.embaralhar(postos);
  const livres = new Set(postos.map((_, i) => i));

  // donos de negócio (um por comércio)
  const adultosAtivos = pessoas.filter((p) => { const i = m.idadeAnos(p); return i >= 24 && i < 64; });
  rng.embaralhar(adultosAtivos);
  for (const pr of c.predios) {
    if (pr.publico || pr.tipo === 'casa' || pr.tipo === 'predio' || pr.tipo === 'parque' || pr.tipo === 'praca' || pr.tipo === 'igreja' || pr.tipo === 'templo') continue;
    const dono = adultosAtivos.find((p) => p.cid!.profissao === 'crianca' && (p.p.abertura + p.p.responsabilidade + p.p.extroversao) / 3 > 48 + rng.entre(-8, 8));
    if (!dono) continue;
    const d = dono.cid!;
    d.profissao = 'empresario'; d.trabalho = pr.id; d.escolaridade = Math.max(1, d.escolaridade);
    pr.donoId = dono.id;
    pr.nome = nomeNegocio(rng, pr.tipo, dono);
    pr.caixa = 4000 + rng.entre(0, 20000) * (pr.tipo === 'fabrica' || pr.tipo === 'escritorio' ? 3 : 1);
    dono.dinheiro += rng.entre(3000, 30000);
  }
  for (const pr of c.predios) if (!pr.donoId) pr.nome = nomePublico(rng, c, pr);

  const salarioDe = (prof: Profissao, esc: number) => Math.round(cfg.salarioMinimo * PROFISSOES[prof].salario * (1 + esc * 0.15) * rng.entre(0.9, 1.25));
  for (const p of pessoas) {
    const d = p.cid!;
    const idade = m.idadeAnos(p);
    if (d.profissao === 'empresario') { d.salario = salarioDe('empresario', d.escolaridade); continue; }
    if (idade < 4) { d.profissao = 'crianca'; continue; }
    if (idade < 18) { d.profissao = idade < 6 ? 'crianca' : 'estudante'; const e = pertoDe(escolas, p.x, p.z); d.escola = e.id; continue; }
    if (idade >= 65) { d.profissao = 'aposentado'; d.salario = cfg.salarioMinimo; continue; }
    if (idade < 24 && universidade && d.escolaridade >= 1 && rng.chance(0.45)) { d.profissao = 'universitario'; d.escola = universidade.id; continue; }
    if (rng.chance(cfg.desempregoInicial)) { d.profissao = 'desempregado'; d.desempregadoDesde = m.minuto - rng.inteiro(5, 200) * MINUTOS_POR_DIA; continue; }
    // emprego compatível mais perto de casa
    let melhor = -1, melhorD = 1e12;
    let vistos = 0;
    for (const i of livres) {
      const po = postos[i];
      if (PROFISSOES[po.prof].escolaridade > d.escolaridade) continue;
      const dd = (po.predio.x - p.x) ** 2 + (po.predio.z - p.z) ** 2 - PROFISSOES[po.prof].salario * 4000; // salário melhor compensa distância
      if (dd < melhorD) { melhorD = dd; melhor = i; }
      if (++vistos > 220) break;
    }
    if (melhor < 0) { d.profissao = rng.chance(0.3) ? 'do-lar' : 'desempregado'; if (d.profissao === 'desempregado') d.desempregadoDesde = m.minuto; continue; }
    livres.delete(melhor);
    const po = postos[melhor];
    d.profissao = po.prof; d.trabalho = po.predio.id; d.salario = salarioDe(po.prof, d.escolaridade);
    d.admissao = m.minuto - rng.inteiro(30, 3000) * MINUTOS_POR_DIA;
  }
  // as vagas que sobraram continuam abertas (quem estiver desempregado pode conseguir)
  // dinheiro guardado: alguns meses de salário (mais para quem é mais responsável)
  for (const p of pessoas) {
    const d = p.cid!;
    if (m.idadeAnos(p) < 18) continue;
    p.dinheiro += Math.round(Math.max(d.salario, cfg.salarioMinimo * 0.5) * rng.entre(0.3, 4) * (0.5 + p.p.responsabilidade / 100));
    if (d.salario > cfg.salarioMinimo * 4 && !d.carro) d.carro = rng.chance(0.6);
  }
  // colegas de trabalho, vizinhos e colegas de escola já se conhecem
  const porLugar = new Map<number, Pessoa[]>();
  for (const p of pessoas) {
    const lugares = [p.cid!.trabalho, p.cid!.escola, p.cid!.casa].filter(Boolean);
    for (const l of lugares) { if (!porLugar.has(l)) porLugar.set(l, []); porLugar.get(l)!.push(p); }
  }
  for (const grupo of porLugar.values()) {
    if (grupo.length < 2) continue;
    for (const p of grupo) for (let k = 0; k < Math.min(6, grupo.length - 1); k++) {
      const o = rng.escolher(grupo);
      if (o !== p && Math.abs(m.idadeAnos(o) - m.idadeAnos(p)) < 25) ajustarRelacao(p, o.id, rng.entre(3, 22));
    }
  }
  void porId;

  // prefeito(a) inicial: alguém conhecido e extrovertido
  const cand = pessoas.filter((p) => { const i = m.idadeAnos(p); return i >= 35 && i < 70; })
    .sort((a, b) => b.p.extroversao + b.p.responsabilidade * 0.5 - (a.p.extroversao + a.p.responsabilidade * 0.5))[0];
  if (cand) assumirPrefeitura(m, cand, plataformaDe(cand), false);
}

// ------------------------------------------------------------
// NOMES
// ------------------------------------------------------------
export function nomeNegocio(rng: Aleatorio, tipo: TipoPredio, dono: Pessoa): string {
  const n = dono.nome, s = dono.sobrenome;
  const da = dono.sexo === 'F' ? 'da' : 'do';
  switch (tipo) {
    case 'mercado': return rng.escolher([`Mercado ${s}`, `Supermercado ${s}`, `Mercadinho ${da} ${n}`, `Mercado Bom Preço ${s}`]);
    case 'padaria': return rng.escolher([`Padaria ${s}`, `Panificadora ${n}`, `Padaria Pão ${da} ${n}`]);
    case 'farmacia': return rng.escolher([`Farmácia ${s}`, `Drogaria ${s}`]);
    case 'restaurante': return rng.escolher([`Restaurante ${s}`, `Cantina ${da} ${n}`, `Sabor ${da} ${n}`]);
    case 'bar': return rng.escolher([`Bar ${da} ${n}`, `Boteco ${s}`, `Bar ${s}`]);
    case 'loja': return rng.escolher([`${n} Modas`, `Loja ${s}`, `Casa ${s}`, `${s} Calçados`, `Magazine ${s}`]);
    case 'escritorio': return rng.escolher([`${s} & Associados`, `Grupo ${s}`, `${s} Consultoria`, `Edifício ${s}`]);
    case 'fabrica': return rng.escolher([`Indústria ${s}`, `Metalúrgica ${s}`, `Têxtil ${s}`, `Alimentos ${s}`]);
    default: return `${LUGARES[tipo].nome} ${s}`;
  }
}

function nomePublico(rng: Aleatorio, c: EstadoCidade, p: Predio): string {
  const s = gerarSobrenome(rng);
  switch (p.tipo) {
    case 'casa': return 'Casa';
    case 'predio': return rng.escolher([`Edifício ${s}`, `Residencial ${s}`, `Condomínio ${s}`]);
    case 'escola': return rng.escolher([`Escola Municipal ${gerarNome(rng, rng.chance(0.5) ? 'F' : 'M')} ${s}`, `Escola Estadual ${s}`]);
    case 'universidade': return `Universidade de ${c.nome}`;
    case 'hospital': return rng.escolher([`Hospital Municipal de ${c.nome}`, `Hospital Santa ${rng.escolher(['Luzia', 'Clara', 'Helena', 'Rita'])}`]);
    case 'delegacia': return `Delegacia de Polícia ${rng.escolher(['Central', 'do Bairro', 'Norte', 'Sul'])}`;
    case 'bombeiros': return 'Corpo de Bombeiros';
    case 'prefeitura': return `Prefeitura de ${c.nome}`;
    case 'igreja': return p.religiao === 'evangelica' ? rng.escolher(['Igreja Evangélica Nova Vida', 'Igreja Batista da Esperança', 'Assembleia da Paz', 'Igreja Luz do Caminho']) : rng.escolher(['Igreja Matriz de São José', 'Paróquia Nossa Senhora da Paz', 'Igreja de Santo Antônio', 'Capela São Francisco']);
    case 'templo': return 'Templo Budista Flor de Lótus';
    case 'parque': return `Parque ${rng.escolher(['das Águas', 'Ecológico', 'dos Ipês', 'Municipal', 'da Cidade', 'do Lago'])}`;
    case 'praca': return 'Praça Central';
    default: return `${LUGARES[p.tipo].nome} ${s}`;
  }
}

// ------------------------------------------------------------
// POLÍTICA (usada na criação e nas eleições)
// ------------------------------------------------------------
export function plataformaDe(p: Pessoa): Plataforma {
  const t = p.p;
  if (p.cid?.alerta !== undefined && querPrevencao(p)) return 'prevencao';
  if (t.amabilidade + t.abertura > 115) return 'social';
  if (t.responsabilidade > 55 && t.abertura < 55) return 'seguranca';
  return 'economia';
}

export function politicaDe(pl: Plataforma): Politica {
  if (pl === 'seguranca') return { imposto: 0.15, policia: 0.42, saude: 0.25, educacao: 0.25, auxilio: 0.08 };
  if (pl === 'social') return { imposto: 0.2, policia: 0.2, saude: 0.33, educacao: 0.3, auxilio: 0.17 };
  if (pl === 'prevencao') return { imposto: 0.18, policia: 0.25, saude: 0.28, educacao: 0.33, auxilio: 0.14 };
  return { imposto: 0.1, policia: 0.3, saude: 0.3, educacao: 0.3, auxilio: 0.1 };
}

export function assumirPrefeitura(m: Mundo, p: Pessoa, pl: Plataforma, registrar = true): void {
  const c = m.cidade!;
  const antigo = m.porId.get(c.prefeitoId);
  const prefeitura = c.predios.find((x) => x.tipo === 'prefeitura');
  if (antigo && antigo !== p && antigo.cid) {
    // ex-prefeito volta a ser servidor (ou fica sem cargo)
    antigo.cid.profissao = 'servidor';
    antigo.cid.salario = Math.round(m.cfg.salarioMinimo * PROFISSOES.servidor.salario);
  }
  c.prefeitoId = p.id;
  c.plataforma = pl;
  c.politica = politicaDe(pl);
  c.desviado = 0;
  if (p.cid && prefeitura) {
    if (p.cid.trabalho) { const velho = c.predios.find((x) => x.id === p.cid!.trabalho); if (velho && velho.donoId === p.id) velho.donoId = 0; }
    p.cid.profissao = 'prefeito'; p.cid.trabalho = prefeitura.id; p.cid.salario = Math.round(m.cfg.salarioMinimo * PROFISSOES.prefeito.salario);
  }
  if (!registrar) { m.evento(`🏛️ ${p.nome} ${p.sobrenome} é o(a) prefeito(a) de ${c.nome} (proposta: ${NOME_PLATAFORMA[pl]}).`, 'marco', [p.id]); return; }
}

// ------------------------------------------------------------
// ROTAS PELAS RUAS
// ------------------------------------------------------------
interface PontoRede { x: number; z: number; t: 'H' | 'V' }

/** O ponto de rua mais perto de (x, z). */
export function pontoNaRede(c: EstadoCidade, x: number, z: number): PontoRede {
  const lim = (v: number) => Math.max(-c.L, Math.min(c.L, v));
  const xr = c.ruasX[Math.max(0, Math.min(c.quadras, Math.round((x + c.L) / c.Q)))];
  const zr = c.ruasZ[Math.max(0, Math.min(c.quadras, Math.round((z + c.L) / c.Q)))];
  return Math.abs(x - xr) < Math.abs(z - zr) ? { x: xr, z: lim(z), t: 'V' } : { x: lim(x), z: zr, t: 'H' };
}

const ruaMaisPerto = (lista: number[], v: number) => lista.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));

/**
 * Caminho pelas ruas de A até B (em "L" ou em "U"), andando pelo lado da calçada.
 * Devolve a lista de pontos [x0, z0, x1, z1, ...].
 */
export function rotaPelaRede(c: EstadoCidade, a: PontoRede, b: PontoRede, lado: number): number[] {
  const pts: [number, number][] = [];
  if (a.t === 'H' && b.t === 'H') {
    if (a.z !== b.z) { const xc = ruaMaisPerto(c.ruasX, (a.x + b.x) / 2); pts.push([xc, a.z], [xc, b.z]); }
  } else if (a.t === 'H' && b.t === 'V') pts.push([b.x, a.z]);
  else if (a.t === 'V' && b.t === 'H') pts.push([a.x, b.z]);
  else if (a.x !== b.x) { const zc = ruaMaisPerto(c.ruasZ, (a.z + b.z) / 2); pts.push([a.x, zc], [b.x, zc]); }
  const r: number[] = [a.x + (a.t === 'V' ? lado : 0), a.z + (a.t === 'H' ? lado : 0)];
  for (const [x, z] of pts) r.push(x + lado, z + lado);
  r.push(b.x + (b.t === 'V' ? lado : 0), b.z + (b.t === 'H' ? lado : 0));
  return r;
}

/** Distâncias acumuladas de uma rota. */
export function distanciasRota(r: number[]): number[] {
  const d = [0];
  for (let i = 2; i < r.length; i += 2) d.push(d[d.length - 1] + Math.hypot(r[i] - r[i - 2], r[i + 1] - r[i - 1]));
  return d;
}

/** Ponto da rota depois de andar a distância s. */
export function pontoDaRota(r: number[], d: number[], s: number): [number, number, number] {
  if (s <= 0) return [r[0], r[1], 0];
  const n = d.length;
  if (s >= d[n - 1]) {
    const i = n - 1;
    const ang = n >= 2 ? Math.atan2(r[2 * i + 1] - r[2 * i - 1], r[2 * i] - r[2 * i - 2]) : 0;
    return [r[2 * i], r[2 * i + 1], ang];
  }
  let i = 1;
  while (d[i] < s) i++;
  const t = (s - d[i - 1]) / Math.max(1e-6, d[i] - d[i - 1]);
  const x0 = r[2 * i - 2], z0 = r[2 * i - 1], x1 = r[2 * i], z1 = r[2 * i + 1];
  return [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, Math.atan2(z1 - z0, x1 - x0)];
}

/** Encontra um prédio pelo id. */
export function predioDe(m: Mundo, id: number): Predio | undefined {
  const c = m.cidade;
  if (!c || !id) return undefined;
  if (!m.cacheCidade || m.cacheCidade.size !== c.predios.length) m.cacheCidade = new Map(c.predios.map((p) => [p.id, p]));
  return m.cacheCidade.get(id);
}

/** Endereço para mostrar na ficha. */
export function endereco(pr: Predio, apto = 0): string {
  return `${pr.rua}, ${pr.numero}${apto ? ` · apto ${apto}` : ''}`;
}
