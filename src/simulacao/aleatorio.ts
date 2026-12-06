// Gerador de números aleatórios com "seed".
// Mesma seed = mesma sequência = mesma história (experimentos justos).
// A simulação NUNCA usa Math.random().

export class Aleatorio {
  private s: number;

  constructor(seed: number) {
    this.s = seed >>> 0 || 1;
  }

  /** Estado interno (para salvar e carregar mundos). */
  get estado(): number { return this.s; }
  set estado(v: number) { this.s = v >>> 0; }

  /** Número entre 0 e 1 (algoritmo mulberry32). */
  num(): number {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  entre(min: number, max: number): number {
    return min + (max - min) * this.num();
  }

  inteiro(min: number, maxInclusivo: number): number {
    return Math.floor(this.entre(min, maxInclusivo + 1));
  }

  chance(p: number): boolean {
    return this.num() < p;
  }

  /** Distribuição normal (curva de sino). */
  normal(media = 0, desvio = 1): number {
    const u = 1 - this.num();
    const v = this.num();
    return media + desvio * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  escolher<T>(lista: readonly T[]): T {
    return lista[Math.floor(this.num() * lista.length)];
  }

  /** Embaralha a lista no lugar (Fisher–Yates). */
  embaralhar<T>(lista: T[]): T[] {
    for (let i = lista.length - 1; i > 0; i--) {
      const j = Math.floor(this.num() * (i + 1));
      [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    return lista;
  }
}

export function limitar(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}
