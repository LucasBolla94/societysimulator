// ============================================================
// EMOÇÕES: o que a pessoa SENTE agora (muda rápido).
// Base científica resumida em docs/16-emocoes.md
//
// Modelo:
//  - cada emoção vai de 0 a 100
//  - tem um "nível de repouso" (base) que vem da personalidade
//  - um acontecimento empurra a emoção para cima (com força que depende da personalidade)
//  - com o tempo ela volta para a base (decaimento exponencial, com meia-vida própria)
//  - Instabilidade alta = emoções negativas mais fortes e mais demoradas (ruminação)
// ============================================================

import type { Personalidade } from './config';

export type NomeEmocao = 'felicidade' | 'raiva' | 'curiosidade' | 'medo' | 'tristeza' | 'amor';
export type Emocoes = Record<NomeEmocao, number>;

export const EMOCOES: NomeEmocao[] = ['felicidade', 'raiva', 'curiosidade', 'medo', 'tristeza', 'amor'];

export const EMOJI: Record<NomeEmocao, string> = {
  felicidade: '😊', raiva: '😠', curiosidade: '🤔', medo: '😨', tristeza: '😢', amor: '❤️',
};
export const NOME_EMOCAO: Record<NomeEmocao, string> = {
  felicidade: 'Felicidade', raiva: 'Raiva', curiosidade: 'Curiosidade', medo: 'Medo', tristeza: 'Tristeza', amor: 'Amor',
};
export const COR_EMOCAO: Record<NomeEmocao, string> = {
  felicidade: '#f2d43a', raiva: '#ef4b4b', curiosidade: '#4fc3f7', medo: '#9b7fe0', tristeza: '#5b7fd1', amor: '#ff6fa8',
};

/** Meia-vida de cada emoção, em horas do jogo (valores padrão; ficam na Config). */
export const MEIA_VIDA_PADRAO: Record<NomeEmocao, number> = {
  felicidade: 12, // alegria dura ~1,5 dia
  raiva: 8, // irritação passa rápido (o rancor fica guardado nas RELAÇÕES, não aqui)
  curiosidade: 4, // interesse/surpresa é curto
  medo: 2, // medo é das emoções mais curtas
  tristeza: 40, // tristeza é a que mais dura (luto)
  amor: 48, // a paixão do momento; o vínculo duradouro fica nas relações
};

/** Nível de repouso de cada emoção, a partir da personalidade (0–100). */
export function emocoesBase(p: Personalidade): Emocoes {
  const n = p.instabilidade / 100, e = p.extroversao / 100, a = p.amabilidade / 100, o = p.abertura / 100;
  return {
    felicidade: 35 + 25 * e - 20 * n,
    raiva: 4 + 10 * n + 8 * (1 - a),
    curiosidade: 8 + 25 * o,
    medo: 3 + 12 * n,
    tristeza: 3 + 14 * n - 5 * e,
    amor: 5 + 8 * a,
  };
}

export function novasEmocoes(p: Personalidade): Emocoes {
  return emocoesBase(p);
}

/**
 * Faz as emoções voltarem para a base com o passar do tempo.
 * Pessoas com Instabilidade alta "ruminam": emoções negativas demoram mais para passar.
 */
// cache por personalidade (base e fator de decaimento não mudam a cada hora): deixa a simulação bem mais rápida
const cache = new WeakMap<Personalidade, { inst: number; horas: number; mv: Record<NomeEmocao, number>; base: Emocoes; fator: Emocoes }>();

export function decairEmocoes(em: Emocoes, p: Personalidade, horas: number, meiaVida: Record<NomeEmocao, number>): void {
  let c = cache.get(p);
  if (!c || c.inst !== p.instabilidade || c.horas !== horas || c.mv !== meiaVida) {
    const ruminacao = 1 + (p.instabilidade / 100) * 0.8;
    const fator = {} as Emocoes;
    for (const k of EMOCOES) {
      const negativa = k === 'raiva' || k === 'medo' || k === 'tristeza';
      fator[k] = Math.pow(0.5, horas / (meiaVida[k] * (negativa ? ruminacao : 1)));
    }
    c = { inst: p.instabilidade, horas, mv: meiaVida, base: emocoesBase(p), fator };
    cache.set(p, c);
  }
  const b = c.base, f = c.fator;
  em.felicidade = b.felicidade + (em.felicidade - b.felicidade) * f.felicidade;
  em.raiva = b.raiva + (em.raiva - b.raiva) * f.raiva;
  em.curiosidade = b.curiosidade + (em.curiosidade - b.curiosidade) * f.curiosidade;
  em.medo = b.medo + (em.medo - b.medo) * f.medo;
  em.tristeza = b.tristeza + (em.tristeza - b.tristeza) * f.tristeza;
  em.amor = b.amor + (em.amor - b.amor) * f.amor;
}

/**
 * Sensibilidade: quanto um acontecimento mexe nesta pessoa.
 * Ex.: quem tem Instabilidade alta sente medo e raiva mais forte;
 * quem tem Amabilidade alta sente mais amor; Abertura alta → mais curiosidade.
 */
export function sensibilidade(k: NomeEmocao, p: Personalidade): number {
  const n = p.instabilidade / 100, e = p.extroversao / 100, a = p.amabilidade / 100, o = p.abertura / 100;
  switch (k) {
    case 'felicidade': return 0.7 + 0.5 * e;
    case 'raiva': return 0.6 + 0.6 * n + 0.4 * (1 - a);
    case 'curiosidade': return 0.4 + 1.0 * o;
    case 'medo': return 0.5 + 0.9 * n;
    case 'tristeza': return 0.6 + 0.8 * n;
    case 'amor': return 0.6 + 0.6 * a;
  }
}

/** Soma um estímulo à emoção, ajustado pela personalidade, com teto em 100. */
export function sentir(em: Emocoes, p: Personalidade, k: NomeEmocao, quanto: number): void {
  const v = quanto * sensibilidade(k, p);
  em[k] = Math.max(0, Math.min(100, em[k] + v * (v > 0 ? (100 - em[k]) / 100 : 1)));
}

/** A emoção mais forte agora (acima da base), para mostrar o ícone. */
export function emocaoDominante(em: Emocoes, p: Personalidade): { nome: NomeEmocao; forca: number } {
  const base = emocoesBase(p);
  let melhor: NomeEmocao = 'felicidade', forca = -1;
  for (const k of EMOCOES) {
    const f = em[k] - base[k] * 0.5;
    if (f > forca) { forca = f; melhor = k; }
  }
  return { nome: melhor, forca: em[melhor] };
}

/**
 * Contágio emocional numa conversa: as emoções do ouvinte chegam um pouco
 * mais perto das do falante (mais forte entre pessoas próximas).
 */
export function contagiar(ouvinte: Emocoes, falante: Emocoes, proximidade: number, taxa: number): void {
  const t = taxa * (0.5 + Math.max(0, proximidade) / 200);
  for (const k of EMOCOES) {
    if (falante[k] > ouvinte[k]) ouvinte[k] += (falante[k] - ouvinte[k]) * t;
  }
}
