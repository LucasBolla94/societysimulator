// ============================================================
// RECURSOS NATURAIS: de onde vêm os materiais de construção.
//   🪵 madeira → árvores (são cortadas e voltam a crescer em anos)
//   🪨 pedra   → pedreiras (afloramentos nas encostas, acabam)
//   🌾 palha   → capim do pasto (o mesmo que vacas e ovelhas comem)
//   🟤 barro   → barreiros na beira da água (não acabam)
//   🟫 couro   → vem dos animais (caça ou abate)
// ============================================================

import { MINUTOS_POR_DIA } from './config';
import { Grade } from './grade';
import type { Material, Pessoa } from './entidades';
import type { Mundo } from './mundo';

export const MADEIRA_MAX = 20;

export class Recursos {
  readonly arvoreX: Float32Array;
  readonly arvoreZ: Float32Array;
  arvoreMadeira: Float32Array;
  readonly pedraX: Float32Array;
  readonly pedraZ: Float32Array;
  pedraQtd: Float32Array;
  readonly barroX: Float32Array;
  readonly barroZ: Float32Array;
  readonly gradeArvores: Grade;
  readonly gradePedras: Grade;
  readonly gradeBarro: Grade;

  constructor(m: Mundo) {
    const c = m.cfg, t = m.terreno, rng = m.rng;
    // árvores: em bosques, sem árvores no alto das montanhas
    const nArv = c.arvores;
    this.arvoreX = new Float32Array(nArv);
    this.arvoreZ = new Float32Array(nArv);
    this.arvoreMadeira = new Float32Array(nArv);
    const bosques: [number, number][] = [];
    for (let i = 0; i < Math.max(6, Math.round(nArv / 90)); i++) bosques.push(t.pontoEmTerra(rng));
    for (let i = 0; i < nArv; i++) {
      let x = 0, z = 0;
      for (let k = 0; k < 15; k++) {
        [x, z] = rng.chance(0.7) ? t.pontoPerto(rng, ...rng.escolher(bosques), 30) : t.pontoEmTerra(rng);
        if (t.altura(x, z) < 16) break;
      }
      this.arvoreX[i] = x; this.arvoreZ[i] = z;
      this.arvoreMadeira[i] = rng.entre(MADEIRA_MAX * 0.5, MADEIRA_MAX);
    }
    // pedreiras: nas encostas
    const nPed = c.pedreiras;
    this.pedraX = new Float32Array(nPed);
    this.pedraZ = new Float32Array(nPed);
    this.pedraQtd = new Float32Array(nPed);
    for (let i = 0; i < nPed; i++) {
      let x = 0, z = 0;
      for (let k = 0; k < 40; k++) {
        [x, z] = t.pontoEmTerra(rng);
        const h = t.altura(x, z);
        if (h > 7 && h < 22) break;
      }
      this.pedraX[i] = x; this.pedraZ[i] = z;
      this.pedraQtd[i] = c.pedraPorPedreira;
    }
    // barreiros: na beira da água
    const barros: [number, number][] = [];
    for (let k = 0; k < 20000 && barros.length < c.barreiros; k++) {
      const [x, z] = t.pontoEmTerra(rng);
      const h = t.altura(x, z);
      if (h > 0.6 && h < 2.2 && (!t.ehTerra(x + 4, z) || !t.ehTerra(x - 4, z) || !t.ehTerra(x, z + 4) || !t.ehTerra(x, z - 4))) barros.push([x, z]);
    }
    this.barroX = Float32Array.from(barros.map((b) => b[0]));
    this.barroZ = Float32Array.from(barros.map((b) => b[1]));

    this.gradeArvores = new Grade(c.tamanhoMapa, 12);
    this.gradeArvores.reconstruir(nArv, (i) => this.arvoreX[i], (i) => this.arvoreZ[i]);
    this.gradePedras = new Grade(c.tamanhoMapa, 12);
    this.gradePedras.reconstruir(nPed, (i) => this.pedraX[i], (i) => this.pedraZ[i]);
    this.gradeBarro = new Grade(c.tamanhoMapa, 12);
    this.gradeBarro.reconstruir(this.barroX.length, (i) => this.barroX[i], (i) => this.barroZ[i]);
  }

  /** Uma vez por dia: árvores cortadas voltam a crescer devagar. */
  crescer(m: Mundo): void {
    const ganho = MADEIRA_MAX / (m.cfg.anosParaArvoreCrescer * m.cfg.diasPorAno);
    const a = this.arvoreMadeira;
    for (let i = 0; i < a.length; i++) if (a[i] < MADEIRA_MAX) a[i] = Math.min(MADEIRA_MAX, a[i] + ganho);
  }

  /**
   * Procura o lugar mais perto para coletar um material.
   * Devolve [índice, x, z] ou null. Para palha o índice é a célula de pasto.
   */
  procurar(m: Mundo, p: Pessoa, mat: Material, raio = 160): [number, number, number] | null {
    let melhor = -1, dMin = raio * raio, bx = 0, bz = 0;
    if (mat === 'madeira') {
      this.gradeArvores.vizinhos(p.x, p.z, raio, (k) => {
        if (this.arvoreMadeira[k] < 4) return; // árvore muito nova: deixa crescer
        const d = (this.arvoreX[k] - p.x) ** 2 + (this.arvoreZ[k] - p.z) ** 2;
        if (d < dMin) { dMin = d; melhor = k; bx = this.arvoreX[k]; bz = this.arvoreZ[k]; }
      });
    } else if (mat === 'pedra') {
      this.gradePedras.vizinhos(p.x, p.z, raio * 1.5, (k) => {
        if (this.pedraQtd[k] < 1) return;
        const d = (this.pedraX[k] - p.x) ** 2 + (this.pedraZ[k] - p.z) ** 2;
        if (d < dMin * 2.25) { dMin = d / 2.25; melhor = k; bx = this.pedraX[k]; bz = this.pedraZ[k]; }
      });
    } else if (mat === 'barro') {
      this.gradeBarro.vizinhos(p.x, p.z, raio * 1.5, (k) => {
        const d = (this.barroX[k] - p.x) ** 2 + (this.barroZ[k] - p.z) ** 2;
        if (d < dMin * 2.25) { dMin = d / 2.25; melhor = k; bx = this.barroX[k]; bz = this.barroZ[k]; }
      });
    } else if (mat === 'palha') {
      // capim alto perto: procura em volta
      const g = m.gradeArbustos;
      for (let tent = 0; tent < 14; tent++) {
        const r = tent < 4 ? 8 : tent < 9 ? 25 : 60;
        const x = p.x + m.rng.entre(-r, r), z = p.z + m.rng.entre(-r, r);
        if (!m.terreno.ehTerra(x, z)) continue;
        const cel = g.indiceCelula(x, z);
        if (m.pasto[cel] > 45) return [cel, x, z];
      }
      return null;
    } else return null; // couro: só de animais
    return melhor >= 0 ? [melhor, bx, bz] : null;
  }

  /** Coleta 1 tick de trabalho. Devolve quanto conseguiu pegar. */
  coletar(m: Mundo, mat: Material, idx: number): number {
    if (idx < 0) return 0;
    if (mat === 'madeira') {
      const q = Math.min(0.5, this.arvoreMadeira[idx] ?? 0); // cortar e rachar madeira leva tempo
      this.arvoreMadeira[idx] -= q;
      return q;
    }
    if (mat === 'pedra') {
      const q = Math.min(0.4, this.pedraQtd[idx] ?? 0);
      this.pedraQtd[idx] -= q;
      return q;
    }
    if (mat === 'barro') return 0.8;
    if (mat === 'palha') {
      if (m.pasto[idx] < 20) return 0;
      m.pasto[idx] -= 2;
      return 1;
    }
    return 0;
  }
}

export function diasDesde(m: Mundo, minuto: number): number {
  return (m.minuto - minuto) / MINUTOS_POR_DIA;
}
