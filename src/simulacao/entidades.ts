// Os seres do mundo: pessoas, vacas e ovelhas.
// Só dados aqui. As regras de comportamento ficam em mundo.ts e comportamento.ts.

import type { Personalidade } from './config';
import type { Emocoes } from './emocoes';

export type EstadoPessoa =
  | 'vagando'
  | 'indo-comer'
  | 'comendo'
  | 'cacando'
  | 'dormindo'
  | 'socializando'
  | 'seguindo-mae'
  | 'domesticando'
  | 'pastoreando'
  | 'roubando'
  | 'brigando'
  | 'consolando'
  | 'isolado'
  | 'com-medo'
  | 'construindo'
  | 'indo-casa'
  | 'juntando' // juntando material ou conchas para guardar em casa
  | 'trocando'; // indo negociar com alguém

// ------------------------------------------------------------
// MATERIAIS E CONSTRUÇÕES
// ------------------------------------------------------------
export type Material = 'madeira' | 'pedra' | 'palha' | 'barro' | 'couro';
export const MATERIAIS: Material[] = ['madeira', 'pedra', 'palha', 'barro', 'couro'];
export const NOME_MATERIAL: Record<Material, string> = { madeira: 'madeira', pedra: 'pedra', palha: 'palha', barro: 'barro', couro: 'couro' };
export const EMOJI_MATERIAL: Record<Material, string> = { madeira: '🪵', pedra: '🪨', palha: '🌾', barro: '🟤', couro: '🟫' };
export type Materiais = Record<Material, number>;
export function materiaisVazios(): Materiais { return { madeira: 0, pedra: 0, palha: 0, barro: 0, couro: 0 }; }

export type TipoConstrucao = 'tenda' | 'cabana' | 'casa_barro' | 'casa_pedra' | 'fogueira' | 'deposito' | 'celeiro' | 'ampliacao';

/** Bens que podem ser trocados: os materiais e a comida. */
export type Bem = Material | 'comida';

export interface Construcao {
  id: number;
  tipo: TipoConstrucao;
  x: number;
  z: number;
  rot: number;
  donoId: number; // quem começou (família); 0 = do grupo
  grupoId: number;
  comunitaria: boolean;
  pronta: boolean;
  entregue: Materiais;
  trabalhoFeito: number; // pessoa-horas
  iniciadaEm: number;
  concluidaEm: number;
  ultimoTrabalho: number;
  estoque: number; // comida guardada
  substitui: number; // id da construção que esta vai substituir (melhoria) ou ampliar (ampliação)
  abandonada: boolean;
  quartos: number; // ampliações feitas (cada uma = mais gente cabe)
  guardado: Materiais; // materiais guardados na casa (sobras, estoque para o futuro, para trocar)
  req?: Partial<Materiais>; // materiais pedidos (só ampliação: depende do tamanho da casa)
  reqTrabalho?: number;
}

export interface Memoria {
  minuto: number;
  texto: string;
}

/** Um acontecimento registrado (para avisos, biografias e roteiros). */
export interface Ocorrencia {
  minuto: number;
  tipo: string;
  texto: string;
  envolvidos: number[];
  importancia: 1 | 2 | 3; // 1 = pequeno, 2 = importante, 3 = marcante
  /** Por que aconteceu: emoção e traço que motivaram (para virar história). */
  motivo?: string;
}

export interface Fala {
  texto: string; // no idioma inventado
  traducao: string; // em português
  ate: number; // minuto do jogo em que o balão some
  falhou: boolean; // não se entenderam
}

export interface Pessoa {
  id: number;
  nome: string;
  sobrenome: string; // nome da família (filhos herdam do pai, ou da mãe se não houver pai)
  sexo: 'M' | 'F';
  nascimento: number;
  geracao: number;
  grupoId: number; // povo de origem

  x: number;
  z: number;
  px: number;
  pz: number;
  direcao: number;
  alvoX: number;
  alvoZ: number;
  estado: EstadoPessoa;
  timer: number;
  alvoArbusto: number;
  alvoAnimal: Animal | null;
  alvoPessoaId: number;
  lugarComidaX: number;
  lugarComidaZ: number;

  // necessidades
  fome: number;
  energia: number;
  saude: number;
  social: number;

  // personalidade e emoções
  p: Personalidade;
  emocoes: Emocoes;
  genVelocidade: number;

  // relações: id da outra pessoa → afeto (-100 a 100)
  relacoes: Map<number, number>;

  // idioma
  idiomaNativo: number;
  fluencia: Record<number, number>; // idiomaId → 0–100
  fala: Fala | null;

  // conhecimento e posses
  conhece: Set<string>;
  comida: number;
  carga: Materiais; // materiais que está carregando
  conchas: number; // dinheiro (depois que alguém inventa a moeda)
  troca: { comId: number; bem: Bem; qtd: number } | null; // negócio em andamento
  larId: number; // casa onde mora (0 = sem casa)
  obraId: number; // obra em que está trabalhando (0 = nenhuma)
  tarefa: string; // o que está fazendo na obra (para mostrar na ficha)
  emCasa: boolean; // dormindo dentro de casa (fica invisível)
  alvoRecurso: number; // índice do recurso que está coletando (-1 = nenhum)
  curralX: number;
  curralZ: number;
  /** Pessoa de quem quer reclamar com os outros (fofoca/denúncia). 0 = ninguém. */
  queixaId: number;
  /** Minuto da última briga (para não brigar todo dia). */
  ultimaBriga: number;

  // família
  paiId: number;
  maeId: number;
  parceiroId: number;
  gravidaDesde: number;
  paiDoBebe: number;
  ultimoParto: number;
  filhos: number;

  // aparência (genética, herdada)
  pele: number; // 0 = clara … 1 = escura
  cabelo: number; // 0 = loiro … 1 = preto
  roupa: number; // matiz da roupa 0–1

  memorias: Memoria[];
  marcos: Ocorrencia[]; // acontecimentos importantes da vida (para a biografia)
}

export type Especie = 'vaca' | 'ovelha';

export interface Animal {
  id: number;
  especie: Especie;
  sexo: 'M' | 'F';
  x: number;
  z: number;
  px: number;
  pz: number;
  direcao: number;
  nascimento: number;
  fome: number;
  saude: number;
  rebanhoId: number; // rebanho selvagem (0 = nenhum)
  donoId: number; // 0 = selvagem / sem dono
  mansidao: number; // 0 = selvagem … 100 = domesticado
  cor: number; // variação de pelagem 0–1
  vivo: boolean;
}

export interface Rebanho {
  id: number;
  especie: Especie;
  x: number;
  z: number;
  alvoX: number;
  alvoZ: number;
}

/** Ficha mínima de qualquer pessoa que já existiu (para árvore genealógica). */
export interface RegistroPessoa {
  id: number;
  nome: string;
  sobrenome?: string;
  sexo: 'M' | 'F';
  nascimento: number;
  morte: number; // -1 = viva
  causa: string;
  paiId: number;
  maeId: number;
  grupoId: number;
}

export const TRACOS: (keyof Personalidade)[] = ['abertura', 'responsabilidade', 'extroversao', 'amabilidade', 'instabilidade'];

export const NOME_TRACO: Record<keyof Personalidade, string> = {
  abertura: 'Abertura',
  responsabilidade: 'Responsabilidade',
  extroversao: 'Extroversão',
  amabilidade: 'Amabilidade',
  instabilidade: 'Instabilidade',
};

export const NOME_ESTADO: Record<EstadoPessoa, string> = {
  vagando: 'Passeando', 'indo-comer': 'Indo comer', comendo: 'Comendo', cacando: 'Caçando', dormindo: 'Dormindo',
  socializando: 'Conversando', 'seguindo-mae': 'Seguindo a mãe', domesticando: 'Tentando domesticar um animal',
  pastoreando: 'Cuidando do rebanho', roubando: 'Roubando!', brigando: 'Brigando!', consolando: 'Consolando alguém',
  isolado: 'Triste, sozinho(a)', 'com-medo': 'Com medo, procurando o grupo',
  construindo: 'Trabalhando numa obra', 'indo-casa': 'Indo para casa',
  juntando: 'Juntando coisas para guardar', trocando: 'Indo negociar',
};
