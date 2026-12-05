// ============================================================
// CONSTRUÇÕES EM 3D (low-poly)
// - Obra: fundação no chão + pilhas do material entregue + a construção
//   "subindo" de baixo para cima (corte por um plano) + andaime que acompanha.
// - Pronta: modelos mais detalhados, desenhados em lote (InstancedMesh por tipo).
// - Ampliações aparecem como um cômodo novo encostado na casa.
// Depois dá para trocar cada modelo por um .glb do Blender (docs/06-modelos-3d.md).
// ============================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MATERIAIS, type Construcao, type Material, type TipoConstrucao } from '../simulacao/entidades';
import type { Mundo } from '../simulacao/mundo';
import { TIPOS, materiaisPedidos, trabalhoPedido } from '../simulacao/construcoes';

export function pintar(geo: THREE.BufferGeometry, cor: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(cor);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}
const B = (w: number, h: number, d: number, x: number, y: number, z: number, cor: number) => pintar(new THREE.BoxGeometry(w, h, d).translate(x, y, z), cor);
const CIL = (r1: number, r2: number, h: number, seg: number, x: number, y: number, z: number, cor: number) => pintar(new THREE.CylinderGeometry(r1, r2, h, seg).translate(x, y, z), cor);
const juntar = (lista: THREE.BufferGeometry[]) => mergeGeometries(lista)!;

/** Telhado de duas águas (prisma triangular). */
function telhado(largura: number, profundidade: number, altura: number, y: number, cor: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-largura / 2, 0); s.lineTo(largura / 2, 0); s.lineTo(0, altura); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: profundidade, bevelEnabled: false });
  g.translate(0, y, -profundidade / 2);
  return pintar(g, cor);
}

const COR = {
  madeira: 0x8a6440, madeiraEsc: 0x5e4128, madeiraClara: 0xa57d52, palha: 0xd9b45a, palhaEsc: 0xb8923e, couro: 0xa8784a, couroEsc: 0x7d5532,
  barro: 0xc99a6b, barroEsc: 0xa97a4e, pedra: 0x9c968e, pedraEsc: 0x7d776f, pedraClara: 0xb5afa6, telha: 0x9a4b32, telhaEsc: 0x7c3a26,
  porta: 0x3b2a1c, janela: 0x2a3440, celeiro: 0x8b3a2b,
};

type ChaveGeo = TipoConstrucao | 'anexo_tenda' | 'anexo_cabana' | 'anexo_casa_barro' | 'anexo_casa_pedra';

function criarGeometrias(): Record<ChaveGeo, THREE.BufferGeometry> {
  // ⛺ tenda: cone de couro com faixas, varas aparecendo e a entrada aberta
  const tenda = juntar([
    pintar(new THREE.ConeGeometry(1.7, 2.6, 8).translate(0, 1.3, 0), COR.couro),
    pintar(new THREE.CylinderGeometry(1.25, 1.42, 0.18, 8).translate(0, 0.75, 0), COR.couroEsc),
    pintar(new THREE.CylinderGeometry(0.62, 0.75, 0.14, 8).translate(0, 1.85, 0), COR.couroEsc),
    ...[0, 1, 2, 3].map((i) => pintar(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 4).rotateZ((i - 1.5) * 0.25).translate((i - 1.5) * 0.08, 2.8, 0), COR.madeiraEsc)),
    B(0.7, 1.0, 0.12, 0, 0.5, 1.32, COR.porta),
  ]);

  // 🛖 cabana: parede de troncos em pé, porta com batente, telhado de palha em duas camadas
  const troncos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.25) continue; // vão da porta
    troncos.push(CIL(0.17, 0.19, 1.75, 5, Math.cos(a) * 1.75, 0.87, Math.sin(a) * 1.75, i % 2 ? COR.madeira : COR.madeiraClara));
  }
  const cabana = juntar([
    ...troncos,
    CIL(1.65, 1.7, 1.6, 10, 0, 0.8, 0, COR.madeiraEsc),
    pintar(new THREE.ConeGeometry(2.6, 1.5, 10).translate(0, 2.25, 0), COR.palhaEsc),
    pintar(new THREE.ConeGeometry(1.9, 1.5, 10).translate(0, 2.95, 0), COR.palha),
    CIL(0.05, 0.05, 0.7, 4, 0, 3.8, 0, COR.madeiraEsc),
    B(0.75, 1.25, 0.1, 0, 0.62, 1.72, COR.porta),
    B(0.95, 0.12, 0.16, 0, 1.3, 1.74, COR.madeiraEsc),
  ]);

  // 🏠 casa de barro: base de pedra, paredes de adobe com esteios de madeira, beiral, janelas com tramela
  const casaBarro = juntar([
    B(4.4, 0.35, 3.6, 0, 0.17, 0, COR.pedraEsc),
    B(4.2, 2.0, 3.4, 0, 1.3, 0, COR.barro),
    ...[[-2.05, -1.65], [2.05, -1.65], [-2.05, 1.65], [2.05, 1.65]].map(([x, z]) => B(0.22, 2.1, 0.22, x, 1.3, z, COR.madeiraEsc)),
    B(4.4, 0.18, 3.6, 0, 2.3, 0, COR.madeiraEsc),
    telhado(5.0, 4.3, 1.7, 2.35, COR.palha),
    B(0.15, 0.15, 4.4, 0, 4.05, 0, COR.palhaEsc),
    B(0.85, 1.55, 0.12, 0, 0.95, 1.72, COR.porta),
    B(1.05, 0.14, 0.16, 0, 1.78, 1.74, COR.madeiraEsc),
    B(0.6, 0.5, 0.12, -1.35, 1.5, 1.72, COR.janela),
    B(0.6, 0.5, 0.12, 1.35, 1.5, 1.72, COR.janela),
    B(0.75, 0.08, 0.2, -1.35, 1.22, 1.76, COR.madeiraEsc),
    B(0.75, 0.08, 0.2, 1.35, 1.22, 1.76, COR.madeiraEsc),
    B(0.6, 0.5, 0.12, 2.12, 1.5, 0, COR.janela),
  ]);

  // 🏡 casa de pedra: pedras de canto, chaminé, telhado com fiadas, porta em arco (aproximado)
  const cantos: THREE.BufferGeometry[] = [];
  for (const [x, z] of [[-2.5, -2], [2.5, -2], [-2.5, 2], [2.5, 2]]) {
    for (let k = 0; k < 5; k++) cantos.push(B(k % 2 ? 0.55 : 0.4, 0.5, k % 2 ? 0.4 : 0.55, x, 0.3 + k * 0.52, z, k % 2 ? COR.pedraClara : COR.pedraEsc));
  }
  const fiadas: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const t = k / 4;
    const y = 2.75 + t * 2.0, larg = 5.9 * (1 - t) + 0.3;
    fiadas.push(B(larg, 0.09, 4.8, 0, y, 0, k % 2 ? COR.telha : COR.telhaEsc));
  }
  const casaPedra = juntar([
    B(5.2, 0.3, 4.2, 0, 0.15, 0, COR.pedraEsc),
    B(5, 2.6, 4, 0, 1.45, 0, COR.pedra),
    ...cantos,
    telhado(5.9, 4.7, 2.1, 2.75, COR.telha),
    ...fiadas,
    B(0.7, 2.0, 0.7, 1.6, 3.9, -0.9, COR.pedraEsc),
    B(0.85, 0.15, 0.85, 1.6, 4.95, -0.9, COR.pedraClara),
    B(0.95, 1.8, 0.12, 0, 1.0, 2.02, COR.porta),
    B(1.15, 0.2, 0.2, 0, 2.0, 2.05, COR.pedraClara),
    B(0.7, 0.7, 0.12, -1.6, 1.7, 2.02, COR.janela),
    B(0.7, 0.7, 0.12, 1.6, 1.7, 2.02, COR.janela),
    B(0.85, 0.12, 0.25, -1.6, 1.3, 2.08, COR.pedraClara),
    B(0.85, 0.12, 0.25, 1.6, 1.3, 2.08, COR.pedraClara),
  ]);

  // 🔥 fogueira: roda de pedras, lenha cruzada e troncos para sentar
  const pedras: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    pedras.push(pintar(new THREE.DodecahedronGeometry(0.26, 0).translate(Math.cos(a) * 1.05, 0.16, Math.sin(a) * 1.05), i % 2 ? COR.pedra : COR.pedraEsc));
  }
  const fogueira = juntar([
    ...pedras,
    pintar(new THREE.CircleGeometry(0.9, 10).rotateX(-Math.PI / 2).translate(0, 0.06, 0), 0x2b2520),
    ...[0.6, -0.6, 1.8].map((r, i) => pintar(new THREE.CylinderGeometry(0.11, 0.11, 1.4, 5).rotateZ(Math.PI / 2).rotateY(r).translate(0, 0.18 + i * 0.05, 0), COR.madeiraEsc)),
    ...[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((a) => pintar(new THREE.CylinderGeometry(0.22, 0.24, 1.8, 6).rotateZ(Math.PI / 2).rotateY(a).translate(Math.sin(a) * 3.2, 0.22, Math.cos(a) * 3.2), COR.madeira)),
  ]);

  // 📦 depósito: em cima de estacas (longe dos bichos e da umidade)
  const deposito = juntar([
    ...[[-1, -0.8], [1, -0.8], [-1, 0.8], [1, 0.8]].map(([x, z]) => B(0.16, 0.7, 0.16, x, 0.35, z, COR.madeiraEsc)),
    B(2.5, 0.12, 2.1, 0, 0.72, 0, COR.madeiraEsc),
    B(2.3, 1.3, 1.9, 0, 1.43, 0, COR.madeira),
    ...[-0.8, -0.27, 0.27, 0.8].map((x) => B(0.06, 1.3, 0.05, x, 1.43, 0.97, COR.madeiraEsc)),
    telhado(2.9, 2.5, 0.9, 2.08, COR.palha),
    B(0.6, 0.12, 0.9, 0, 0.42, 1.4, COR.madeira), // escadinha
  ]);

  // 🏚️ celeiro: grande, portas com X, janela no alto, telhado escuro
  const celeiro = juntar([
    B(7.2, 0.3, 5.6, 0, 0.15, 0, COR.pedraEsc),
    B(7, 3.5, 5.4, 0, 2.0, 0, COR.celeiro),
    ...[-3.45, 3.45].flatMap((x) => [-2.65, 2.65].map((z) => B(0.25, 3.6, 0.25, x, 2.0, z, 0xe8e0d0))),
    telhado(7.9, 6.1, 2.8, 3.75, 0x5a3424),
    B(2.2, 2.6, 0.15, 0, 1.6, 2.72, 0x5e2a1f),
    B(0.12, 3.3, 0.17, 0, 1.6, 2.76, 0xe8e0d0).rotateZ(0),
    pintar(new THREE.BoxGeometry(0.12, 3.3, 0.06).rotateZ(0.7).translate(0, 1.6, 2.8), 0xe8e0d0),
    pintar(new THREE.BoxGeometry(0.12, 3.3, 0.06).rotateZ(-0.7).translate(0, 1.6, 2.8), 0xe8e0d0),
    B(1.0, 0.8, 0.12, 0, 4.4, 2.88, COR.janela),
  ]);

  // cômodos de ampliação (um para cada tipo de casa)
  const anexo_tenda = juntar([pintar(new THREE.ConeGeometry(1.0, 1.6, 7).translate(0, 0.8, 0), COR.couro)]);
  const anexo_cabana = juntar([
    CIL(1.05, 1.1, 1.3, 8, 0, 0.65, 0, COR.madeira),
    pintar(new THREE.ConeGeometry(1.5, 1.4, 8).translate(0, 2.0, 0), COR.palha),
  ]);
  const anexo_casa_barro = juntar([
    B(2.3, 0.3, 2.3, 0, 0.15, 0, COR.pedraEsc),
    B(2.2, 1.7, 2.2, 0, 1.15, 0, COR.barroEsc),
    telhado(2.7, 2.6, 1.1, 2.0, COR.palhaEsc),
    B(0.5, 0.42, 0.1, 0, 1.3, 1.12, COR.janela),
  ]);
  const anexo_casa_pedra = juntar([
    B(2.7, 2.2, 2.6, 0, 1.15, 0, COR.pedraClara),
    ...[[-1.3, -1.25], [1.3, -1.25], [-1.3, 1.25], [1.3, 1.25]].map(([x, z]) => B(0.35, 2.3, 0.35, x, 1.15, z, COR.pedraEsc)),
    telhado(3.2, 3.1, 1.4, 2.25, COR.telhaEsc),
    B(0.55, 0.55, 0.1, 0, 1.4, 1.32, COR.janela),
  ]);

  return {
    tenda, cabana, casa_barro: casaBarro, casa_pedra: casaPedra, fogueira, deposito, celeiro,
    ampliacao: anexo_casa_barro, anexo_tenda, anexo_cabana, anexo_casa_barro, anexo_casa_pedra,
  };
}

/** Pilhas de material no canteiro (o tamanho mostra quanto já foi entregue). */
function criarPilhas(): Record<Material, THREE.BufferGeometry> {
  const toras: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const fila = i < 3 ? 0 : i < 5 ? 1 : 2;
    const pos = i < 3 ? i : i < 5 ? i - 3 : 0;
    toras.push(pintar(new THREE.CylinderGeometry(0.15, 0.15, 1.6, 6).rotateX(Math.PI / 2).translate((pos - (fila === 0 ? 1 : fila === 1 ? 0.5 : 0)) * 0.3, 0.15 + fila * 0.26, 0), i % 2 ? COR.madeira : COR.madeiraClara));
  }
  const pedras: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) pedras.push(pintar(new THREE.DodecahedronGeometry(0.22 + (i % 3) * 0.04, 0).translate(Math.cos(i * 2.1) * 0.35 * (i % 4 ? 1 : 0), 0.18 + (i > 4 ? 0.25 : 0), Math.sin(i * 2.1) * 0.35 * (i % 4 ? 1 : 0)), i % 2 ? COR.pedra : COR.pedraEsc));
  return {
    madeira: juntar(toras),
    pedra: juntar(pedras),
    palha: juntar([CIL(0.38, 0.38, 0.8, 8, 0, 0.38, 0, COR.palha).rotateZ(Math.PI / 2), CIL(0.39, 0.39, 0.06, 8, 0, 0.38, 0, COR.palhaEsc).rotateZ(Math.PI / 2)]),
    barro: juntar([pintar(new THREE.SphereGeometry(0.5, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1), COR.barroEsc)]),
    couro: juntar([CIL(0.16, 0.16, 0.9, 6, 0, 0.16, 0, COR.couro).rotateZ(Math.PI / 2), CIL(0.16, 0.16, 0.9, 6, 0, 0.16, 0.35, COR.couroEsc).rotateZ(Math.PI / 2)]),
  };
}

/** Tamanho no chão de cada obra (para a fundação e o andaime). */
const PEGADA: Record<string, [number, number]> = {
  tenda: [3.2, 3.2], cabana: [3.9, 3.9], casa_barro: [4.4, 3.6], casa_pedra: [5.2, 4.2], fogueira: [2.6, 2.6],
  deposito: [2.6, 2.2], celeiro: [7.2, 5.6], ampliacao: [2.6, 2.6],
};

interface ObjObra {
  grupo: THREE.Group;
  obra: THREE.Mesh;
  plano: THREE.Plane;
  alturaMax: number;
  postes: THREE.Mesh[];
  tabuas: THREE.Mesh;
  pilhas: Partial<Record<Material, THREE.Mesh>>;
  chave: string;
}

export class ConstrucoesVisual {
  readonly grupo = new THREE.Group();
  private geos = criarGeometrias();
  private pilhaGeo = criarPilhas();
  private mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private matAndaime = new THREE.MeshLambertMaterial({ color: COR.madeiraClara, flatShading: true });
  private geoPoste = new THREE.BoxGeometry(0.1, 1, 0.1).translate(0, 0.5, 0);
  private geoFundacao = new THREE.BoxGeometry(1, 0.18, 1).translate(0, 0.09, 0);
  private matFundacao = new THREE.MeshLambertMaterial({ color: 0x8a7a66, flatShading: true });
  private chama: THREE.Mesh;
  private chamas: THREE.InstancedMesh;
  private lotes = new Map<ChaveGeo, THREE.InstancedMesh>();
  private obras = new Map<number, ObjObra>();
  private alturas = new Map<string, number>();
  private ultimo = 0;
  private assinatura = '';

  constructor() {
    this.chama = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.2, 6).translate(0, 0.75, 0), new THREE.MeshBasicMaterial({ color: 0xffa230 }));
    this.chamas = new THREE.InstancedMesh(this.chama.geometry, this.chama.material as THREE.Material, 400);
    this.chamas.count = 0;
    this.chamas.frustumCulled = false;
    this.grupo.add(this.chamas);
    for (const [k, g] of Object.entries(this.geos)) {
      g.computeBoundingBox();
      this.alturas.set(k, g.boundingBox!.max.y);
    }
  }

  dispose(): void {
    for (const g of Object.values(this.geos)) g.dispose();
    for (const g of Object.values(this.pilhaGeo)) g.dispose();
    for (const l of this.lotes.values()) l.dispose();
    for (const o of this.obras.values()) (o.obra.material as THREE.Material).dispose();
    this.mat.dispose(); this.matAndaime.dispose(); this.matFundacao.dispose();
    this.geoPoste.dispose(); this.geoFundacao.dispose();
    this.chama.geometry.dispose(); (this.chama.material as THREE.Material).dispose();
    this.grupo.clear();
    this.obras.clear();
    this.lotes.clear();
  }

  /** Qual modelo a obra vira (a ampliação usa o cômodo do tipo da casa). */
  private chaveDe(o: Construcao, m: Mundo): ChaveGeo {
    if (o.tipo !== 'ampliacao') return o.tipo;
    const casa = m.construcoes.get(o.substitui);
    return casa ? (`anexo_${casa.tipo}` as ChaveGeo) : 'anexo_casa_barro';
  }

  // ---------------- obras ----------------
  private criarObra(o: Construcao, m: Mundo): ObjObra {
    const chave = this.chaveDe(o, m);
    const y = m.terreno.altura(o.x, o.z);
    const grupo = new THREE.Group();
    grupo.position.set(o.x, y - 0.05, o.z);
    grupo.rotation.y = o.rot;
    const [lx, lz] = PEGADA[o.tipo] ?? [3, 3];
    // fundação (marca no chão)
    const fund = new THREE.Mesh(this.geoFundacao, this.matFundacao);
    fund.scale.set(lx + 0.3, 1, lz + 0.3);
    // a construção, cortada na altura do progresso
    const plano = new THREE.Plane(new THREE.Vector3(0, -1, 0), y);
    const matObra = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, clippingPlanes: [plano], side: THREE.DoubleSide });
    const obra = new THREE.Mesh(this.geos[chave], matObra);
    // andaime: 4 postes + tábuas na altura do trabalho
    const postes: THREE.Mesh[] = [];
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const pm = new THREE.Mesh(this.geoPoste, this.matAndaime);
      pm.position.set(sx * (lx / 2 + 0.35), 0, sz * (lz / 2 + 0.35));
      postes.push(pm);
    }
    const tabuas = new THREE.Mesh(new THREE.BoxGeometry(lx + 0.9, 0.07, 0.45), this.matAndaime);
    tabuas.position.z = lz / 2 + 0.35;
    // pilhas de material ao lado
    const pilhas: Partial<Record<Material, THREE.Mesh>> = {};
    let k = 0;
    for (const mat of MATERIAIS) {
      if (!materiaisPedidos(o)[mat]) continue;
      const pm = new THREE.Mesh(this.pilhaGeo[mat], this.mat);
      pm.position.set(lx / 2 + 1.3, 0, -lz / 2 + 0.6 + k * 1.1);
      pilhas[mat] = pm;
      k++;
    }
    grupo.add(fund, obra, ...postes, tabuas, ...Object.values(pilhas));
    this.grupo.add(grupo);
    return { grupo, obra, plano, alturaMax: this.alturas.get(chave) ?? 3, postes, tabuas, pilhas, chave };
  }

  private atualizarObra(v: ObjObra, o: Construcao): void {
    const pede = materiaisPedidos(o);
    let req = 0, ent = 0;
    for (const k of MATERIAIS) { const r = pede[k] ?? 0; req += r; ent += Math.min(r, o.entregue[k]); }
    const fracTrabalho = Math.min(1, o.trabalhoFeito / trabalhoPedido(o));
    // a parede só sobe com trabalho; antes disso aparece só o começo (alicerce)
    const h = 0.15 + fracTrabalho * (v.alturaMax - 0.15);
    v.plano.constant = v.grupo.position.y + h;
    const altPoste = Math.max(0.6, Math.min(v.alturaMax, h + 0.5));
    for (const pm of v.postes) pm.scale.y = altPoste;
    v.tabuas.position.y = Math.max(0.3, h - 0.25);
    v.tabuas.visible = fracTrabalho > 0.02;
    // pilhas: material entregue que ainda não foi usado
    for (const k of MATERIAIS) {
      const pm = v.pilhas[k];
      if (!pm) continue;
      const r = pede[k] ?? 1;
      const resto = (o.entregue[k] / r) * (1 - fracTrabalho);
      const esc = resto < 0.03 ? 0 : 0.45 + resto * 0.75;
      pm.scale.setScalar(esc);
    }
    void req; void ent;
  }

  // ---------------- construções prontas (em lote) ----------------
  private reconstruirLotes(m: Mundo): void {
    const porChave = new Map<ChaveGeo, { o: Construcao; dx: number; dz: number; rot: number }[]>();
    const add = (k: ChaveGeo, item: { o: Construcao; dx: number; dz: number; rot: number }) => {
      if (!porChave.has(k)) porChave.set(k, []);
      porChave.get(k)!.push(item);
    };
    for (const o of m.construcoes.values()) {
      if (!o.pronta || o.tipo === 'ampliacao') continue;
      add(o.tipo, { o, dx: 0, dz: 0, rot: o.rot });
      // cômodos das ampliações, encostados na casa (mesma regra da simulação)
      const q = o.quartos ?? 0;
      const raio = TIPOS[o.tipo].raio;
      for (let i = 0; i < q; i++) {
        const lado = i % 2 === 0 ? 1 : -1;
        const ang = o.rot + (lado > 0 ? 0 : Math.PI) + Math.floor(i / 2) * (Math.PI / 2);
        add(`anexo_${o.tipo}` as ChaveGeo, { o, dx: Math.cos(ang) * (raio + 1.2), dz: Math.sin(ang) * (raio + 1.2), rot: o.rot + i * 0.3 });
      }
    }
    for (const l of this.lotes.values()) l.count = 0;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const branco = new THREE.Color(1, 1, 1), cinza = new THREE.Color(0.5, 0.5, 0.5);
    for (const [k, lista] of porChave) {
      let lote = this.lotes.get(k);
      if (!lote || lote.instanceMatrix.count < lista.length) {
        if (lote) { this.grupo.remove(lote); lote.dispose(); }
        lote = new THREE.InstancedMesh(this.geos[k], this.mat, Math.ceil(lista.length * 1.5) + 8);
        lote.frustumCulled = false;
        this.lotes.set(k, lote);
        this.grupo.add(lote);
      }
      lista.forEach((it, i) => {
        const x = it.o.x + it.dx, z = it.o.z + it.dz;
        m4.compose(p.set(x, m.terreno.altura(x, z) - 0.05, z), q.setFromAxisAngle(up, it.rot), s);
        lote!.setMatrixAt(i, m4);
        lote!.setColorAt(i, it.o.abandonada ? cinza : branco);
      });
      lote.count = lista.length;
      lote.instanceMatrix.needsUpdate = true;
      if (lote.instanceColor) lote.instanceColor.needsUpdate = true;
    }
  }

  atualizar(m: Mundo, agora: number): void {
    if (m.mudouConstrucoes || agora - this.ultimo > 1000) {
      this.ultimo = agora;
      m.mudouConstrucoes = false;
      // obras: cria/remove/atualiza
      for (const [id, v] of this.obras) {
        const o = m.construcoes.get(id);
        if (!o || o.pronta || this.chaveDe(o, m) !== v.chave) {
          this.grupo.remove(v.grupo);
          (v.obra.material as THREE.Material).dispose();
          v.tabuas.geometry.dispose();
          this.obras.delete(id);
        }
      }
      let assinatura = '';
      for (const o of m.construcoes.values()) {
        if (o.pronta) { assinatura += `${o.id}${o.tipo[0]}${o.quartos ?? 0}${o.abandonada ? 'a' : ''},`; continue; }
        let v = this.obras.get(o.id);
        if (!v) { v = this.criarObra(o, m); this.obras.set(o.id, v); }
        this.atualizarObra(v, o);
      }
      // prontas: só refaz o lote quando algo mudou
      if (assinatura !== this.assinatura) { this.assinatura = assinatura; this.reconstruirLotes(m); }
    }
    // chamas das fogueiras tremulando (mais fortes à noite)
    let n = 0;
    const noite = m.ehNoite || m.hora > 18;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (const o of m.construcoes.values()) {
      if (o.tipo !== 'fogueira' || !o.pronta || n >= 400) continue;
      const f = (noite ? 1.1 : 0.6) * (0.85 + Math.sin(agora / 90 + o.id) * 0.1 + Math.sin(agora / 37 + o.id * 3) * 0.08);
      m4.compose(p.set(o.x, m.terreno.altura(o.x, o.z) + 0.1, o.z), q.identity(), s.set(f, f * (1 + Math.sin(agora / 60 + o.id) * 0.15), f));
      this.chamas.setMatrixAt(n++, m4);
    }
    this.chamas.count = n;
    this.chamas.instanceMatrix.needsUpdate = true;
  }
}
