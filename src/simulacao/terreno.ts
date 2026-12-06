// Terreno: uma ilha gerada a partir da seed.
// Altura < 0 = água. Guardamos uma grade de alturas e lemos com interpolação.

import { Aleatorio } from './aleatorio';

export class Terreno {
  readonly tamanho: number;
  readonly resolucao: number; // pontos por lado
  readonly alturas: Float32Array;
  private readonly passo: number;
  /** Mapa rápido de terra/água (1 byte por unidade) para checagens rápidas. */
  private terra!: Uint8Array;
  private ladoTerra = 0;

  /**
   * @param plano metade do lado de um quadrado plano no meio da ilha (para a cidade). 0 = ilha natural.
   */
  constructor(tamanho: number, seed: number, resolucao = 160, readonly plano = 0, readonly costa = false) {
    this.tamanho = tamanho;
    this.resolucao = resolucao;
    this.passo = tamanho / (resolucao - 1);
    this.alturas = new Float32Array(resolucao * resolucao);
    const rng = new Aleatorio(seed * 7919 + 13);
    const ruido = criarRuido(rng);
    const meio = tamanho / 2;
    for (let j = 0; j < resolucao; j++) {
      for (let i = 0; i < resolucao; i++) {
        const x = i * this.passo - meio;
        const z = j * this.passo - meio;
        const d = Math.hypot(x, z) / meio; // 0 no centro, 1 na borda
        const n =
          ruido(x / 140, z / 140) * 1.0 + ruido(x / 60, z / 60) * 0.45 + ruido(x / 25, z / 25) * 0.18;
        // formato de ilha: alto no meio, cai para o mar nas bordas
        let h = (1 - Math.pow(d, 2.2)) * 1.15 + n * 0.65 - 0.35;
        h = h > 0 ? h * 22 : h * 12;
        if (plano > 0) {
          // cidade: chão plano no meio, subindo suave para os morros em volta
          const fora = Math.max(Math.abs(x), Math.abs(z)) - plano;
          const t = Math.min(1, Math.max(0, fora / 60));
          const suave = t * t * (3 - 2 * t);
          h = 1.2 * (1 - suave) + Math.max(h, fora < 120 ? 1.2 : h) * suave;
          if (costa) {
            // cidade na costa: a leste vira praia e mar; a oeste sobe um morro (o lugar seguro)
            if (x > plano - 6) {
              const p = x - (plano - 6);
              const praia = p < 14 ? 1.2 - p * 0.07 : 0.22 - (p - 14) * 0.35;
              h = Math.min(h, praia + n * (p > 20 ? 1.5 : 0));
            } else if (x < -plano) {
              const p = -plano - x;
              h = Math.max(h, 1.2 + Math.min(1, p / 50) ** 1.3 * 26 + n * 3);
            }
          }
        }
        this.alturas[j * resolucao + i] = h;
      }
    }
    this.ladoTerra = Math.ceil(tamanho);
    this.terra = new Uint8Array(this.ladoTerra * this.ladoTerra);
    for (let j = 0; j < this.ladoTerra; j++)
      for (let i = 0; i < this.ladoTerra; i++)
        this.terra[j * this.ladoTerra + i] = this.altura(i + 0.5 - meio, j + 0.5 - meio) > 0.6 ? 1 : 0;
  }

  /** Altura do chão em (x, z), com interpolação. */
  altura(x: number, z: number): number {
    const meio = this.tamanho / 2;
    let fx = (x + meio) / this.passo;
    let fz = (z + meio) / this.passo;
    const r = this.resolucao - 1;
    if (fx < 0) fx = 0;
    if (fz < 0) fz = 0;
    if (fx > r) fx = r;
    if (fz > r) fz = r;
    const i = Math.min(Math.floor(fx), r - 1);
    const j = Math.min(Math.floor(fz), r - 1);
    const tx = fx - i;
    const tz = fz - j;
    const a = this.alturas;
    const n = this.resolucao;
    const h00 = a[j * n + i];
    const h10 = a[j * n + i + 1];
    const h01 = a[(j + 1) * n + i];
    const h11 = a[(j + 1) * n + i + 1];
    return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
  }

  ehTerra(x: number, z: number): boolean {
    const meio = this.tamanho / 2;
    const i = Math.floor(x + meio), j = Math.floor(z + meio);
    if (i < 0 || j < 0 || i >= this.ladoTerra || j >= this.ladoTerra) return false;
    return this.terra[j * this.ladoTerra + i] === 1;
  }

  /** Sorteia um ponto em terra firme. */
  pontoEmTerra(rng: Aleatorio): [number, number] {
    const meio = this.tamanho / 2;
    for (let t = 0; t < 2000; t++) {
      const x = rng.entre(-meio, meio);
      const z = rng.entre(-meio, meio);
      if (this.ehTerra(x, z)) return [x, z];
    }
    return [0, 0];
  }

  /** Sorteia um ponto em terra perto de (cx, cz). */
  pontoPerto(rng: Aleatorio, cx: number, cz: number, raio: number): [number, number] {
    for (let t = 0; t < 60; t++) {
      const x = cx + rng.normal(0, raio);
      const z = cz + rng.normal(0, raio);
      if (this.ehTerra(x, z)) return [x, z];
    }
    return [cx, cz];
  }
}

/** Ruído suave 2D (value noise) gerado pela seed. */
function criarRuido(rng: Aleatorio): (x: number, z: number) => number {
  const N = 256;
  const valores = new Float32Array(N * N);
  for (let i = 0; i < valores.length; i++) valores[i] = rng.num() * 2 - 1;
  const v = (i: number, j: number) => valores[((j & (N - 1)) * N + (i & (N - 1))) | 0];
  const suave = (t: number) => t * t * (3 - 2 * t);
  return (x: number, z: number) => {
    const i = Math.floor(x);
    const j = Math.floor(z);
    const tx = suave(x - i);
    const tz = suave(z - j);
    const a = v(i, j) * (1 - tx) + v(i + 1, j) * tx;
    const b = v(i, j + 1) * (1 - tx) + v(i + 1, j + 1) * tx;
    return a * (1 - tz) + b * tz;
  };
}
