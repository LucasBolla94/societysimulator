// Onde desenhar uma pessoa entre dois ticks.
// Na Gênese: linha reta entre a posição anterior e a atual.
// Na Cidade: ao longo da rota pelas ruas (assim ninguém atravessa prédios nas esquinas).

import type { Pessoa } from '../simulacao/entidades';
import { pontoDaRota } from '../simulacao/cidade';

export function posicaoVisual(p: Pessoa, alpha: number): [number, number, number | null] {
  const d = p.cid;
  if (d && d.rota && d.rotaD && d.s1 > d.s0) {
    const [x, z, ang] = pontoDaRota(d.rota, d.rotaD, d.s0 + (d.s1 - d.s0) * alpha);
    return [x, z, ang];
  }
  return [p.px + (p.x - p.px) * alpha, p.pz + (p.z - p.pz) * alpha, null];
}
