// Os seres do mundo: pessoas, coelhos e lobos.
// Só dados aqui. As regras de comportamento ficam em mundo.ts.

import type { Personalidade } from './config';

export type EstadoPessoa =
  | 'vagando'
  | 'indo-comer'
  | 'comendo'
  | 'cacando'
  | 'dormindo'
  | 'fugindo'
  | 'socializando'
  | 'seguindo-mae';

export interface Memoria {
  minuto: number;
  texto: string;
}

export interface Pessoa {
  id: number;
  nome: string;
  sexo: 'M' | 'F';
  nascimento: number; // minuto do jogo em que nasceu
  geracao: number;

  // posição (px/pz = posição no tick anterior, para o desenho ficar suave)
  x: number;
  z: number;
  px: number;
  pz: number;
  direcao: number;
  alvoX: number;
  alvoZ: number;
  estado: EstadoPessoa;
  timer: number; // ticks até reavaliar a decisão
  alvoArbusto: number;
  alvoCoelho: Coelho | null;
  /** Lembra onde achou comida da última vez (-1e9 = não sabe). */
  lugarComidaX: number;
  lugarComidaZ: number;

  // 1. Necessidades (0–100)
  fome: number;
  energia: number;
  saude: number;
  social: number;

  // 2. Personalidade (Big Five) + genes
  p: Personalidade;
  genVelocidade: number;

  // inventário simples
  comida: number;

  // família
  paiId: number;
  maeId: number;
  parceiroId: number;
  gravidaDesde: number; // -1 = não grávida
  paiDoBebe: number;
  ultimoParto: number;
  filhos: number;

  // 4. Memória (eventos marcantes)
  memorias: Memoria[];
}

export interface Coelho {
  id: number;
  x: number;
  z: number;
  px: number;
  pz: number;
  direcao: number;
  nascimento: number;
  vivo: boolean;
}

export interface Lobo {
  id: number;
  x: number;
  z: number;
  px: number;
  pz: number;
  direcao: number;
  nascimento: number;
  fome: number;
  saude: number;
  vivo: boolean;
}

export const TRACOS: (keyof Personalidade)[] = [
  'abertura',
  'responsabilidade',
  'extroversao',
  'amabilidade',
  'instabilidade',
];

export const NOME_TRACO: Record<keyof Personalidade, string> = {
  abertura: 'Abertura',
  responsabilidade: 'Responsabilidade',
  extroversao: 'Extroversão',
  amabilidade: 'Amabilidade',
  instabilidade: 'Instabilidade',
};
