// ============================================================
// CONSTRUÇÕES EM 3D (low-poly)
// - Um CANTEIRO DE OBRAS genérico para tudo (estacas, andaime, pilha de material)
//   que vai "subindo" com o progresso.
// - Quando a obra termina, vira o modelo da construção.
// Depois dá para trocar cada modelo por um .glb do Blender (docs/06-modelos-3d.md).
// ============================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Construcao, TipoConstrucao } from '../simulacao/entidades';
import type { Mundo } from '../simulacao/mundo';
import { progresso } from '../simulacao/construcoes';

function pintar(geo: THREE.BufferGeometry, cor: number): THREE.BufferGeometry {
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

/** Telhado de duas águas (prisma triangular). */
function telhado(largura: number, profundidade: number, altura: number, y: number, cor: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-largura / 2, 0); s.lineTo(largura / 2, 0); s.lineTo(0, altura); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: profundidade, bevelEnabled: false });
  g.translate(0, y, -profundidade / 2);
  return pintar(g, cor);
}

function criarGeometrias(): Record<TipoConstrucao | 'canteiro' | 'andaime', THREE.BufferGeometry> {
  const madeira = 0x8a6440, madeiraEsc = 0x5e4128, palha = 0xd9b45a, couro = 0xa8784a, barro = 0xc99a6b, pedra = 0x9c968e, telha = 0x9a4b32, porta = 0x3b2a1c, janela = 0x2a3440;

  const tenda = mergeGeometries([
    pintar(new THREE.ConeGeometry(1.7, 2.6, 7).translate(0, 1.3, 0), couro),
    pintar(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 4).translate(0.12, 2.75, 0), madeiraEsc),
    pintar(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 4).translate(-0.12, 2.75, 0.05), madeiraEsc),
    B(0.6, 0.9, 0.1, 0, 0.45, 1.35, porta),
  ])!;

  const cabana = mergeGeometries([
    pintar(new THREE.CylinderGeometry(1.8, 1.9, 1.7, 9).translate(0, 0.85, 0), madeira),
    pintar(new THREE.ConeGeometry(2.5, 2.2, 9).translate(0, 2.75, 0), palha),
    B(0.7, 1.2, 0.15, 0, 0.6, 1.85, porta),
  ])!;

  const casaBarro = mergeGeometries([
    B(4.2, 2.2, 3.4, 0, 1.1, 0, barro),
    telhado(4.8, 4.0, 1.7, 2.2, palha),
    B(0.8, 1.5, 0.12, 0, 0.75, 1.72, porta),
    B(0.6, 0.55, 0.12, -1.35, 1.35, 1.72, janela),
    B(0.6, 0.55, 0.12, 1.35, 1.35, 1.72, janela),
  ])!;

  const casaPedra = mergeGeometries([
    B(5, 2.7, 4, 0, 1.35, 0, pedra),
    B(5.1, 0.25, 4.1, 0, 0.12, 0, 0x7d776f),
    telhado(5.8, 4.6, 2.1, 2.7, telha),
    B(0.6, 1.6, 0.6, 1.6, 4.0, -0.8, 0x7d776f),
    B(0.9, 1.8, 0.12, 0, 0.9, 2.02, porta),
    B(0.7, 0.7, 0.12, -1.6, 1.6, 2.02, janela),
    B(0.7, 0.7, 0.12, 1.6, 1.6, 2.02, janela),
  ])!;

  const pedras: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    pedras.push(pintar(new THREE.DodecahedronGeometry(0.28, 0).translate(Math.cos(a) * 1.05, 0.18, Math.sin(a) * 1.05), 0x8f8a84));
  }
  const fogueira = mergeGeometries([
    ...pedras,
    pintar(new THREE.CylinderGeometry(0.12, 0.12, 1.5, 5).rotateZ(Math.PI / 2).rotateY(0.6).translate(0, 0.2, 0), madeiraEsc),
    pintar(new THREE.CylinderGeometry(0.12, 0.12, 1.5, 5).rotateZ(Math.PI / 2).rotateY(-0.6).translate(0, 0.25, 0), madeiraEsc),
    // troncos para sentar em volta
    pintar(new THREE.CylinderGeometry(0.22, 0.22, 1.8, 6).rotateZ(Math.PI / 2).translate(0, 0.2, 3.2), madeira),
    pintar(new THREE.CylinderGeometry(0.22, 0.22, 1.8, 6).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(3.2, 0.2, 0), madeira),
    pintar(new THREE.CylinderGeometry(0.22, 0.22, 1.8, 6).rotateZ(Math.PI / 2).translate(0, 0.2, -3.2), madeira),
  ])!;

  const deposito = mergeGeometries([
    B(2.4, 1.6, 2, 0, 0.8, 0, madeira),
    telhado(2.8, 2.4, 0.9, 1.6, palha),
    B(0.7, 1.1, 0.1, 0, 0.55, 1.02, porta),
  ])!;

  const celeiro = mergeGeometries([
    B(7, 3.6, 5.4, 0, 1.8, 0, 0x8b3a2b),
    telhado(7.8, 6.0, 2.8, 3.6, 0x5a3424),
    B(2, 2.6, 0.15, 0, 1.3, 2.72, 0x5e2a1f),
    B(2.1, 0.12, 0.17, 0, 1.3, 2.75, 0xe8e0d0),
  ])!;

  // canteiro de obras genérico: estacas nos cantos, travessas, pilha de troncos e pedras
  const canteiroPartes: THREE.BufferGeometry[] = [];
  for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) canteiroPartes.push(B(0.14, 1.0, 0.14, x, 0.5, z, madeiraEsc));
  canteiroPartes.push(B(3.3, 0.06, 0.06, 0, 0.9, -1.6, 0xe9d36b), B(3.3, 0.06, 0.06, 0, 0.9, 1.6, 0xe9d36b), B(0.06, 0.06, 3.3, -1.6, 0.9, 0, 0xe9d36b), B(0.06, 0.06, 3.3, 1.6, 0.9, 0, 0xe9d36b));
  for (let i = 0; i < 4; i++) canteiroPartes.push(pintar(new THREE.CylinderGeometry(0.13, 0.13, 1.6, 6).rotateZ(Math.PI / 2).translate(2.4, 0.14 + i * 0.22 - (i > 2 ? 0.2 : 0), 1.2 - (i % 3) * 0.28), madeira));
  canteiroPartes.push(pintar(new THREE.DodecahedronGeometry(0.3, 0).translate(2.3, 0.2, -0.6), 0x8f8a84), pintar(new THREE.DodecahedronGeometry(0.25, 0).translate(2.6, 0.18, -1.0), 0x8f8a84));
  const canteiro = mergeGeometries(canteiroPartes)!;
  // andaime que sobe com o progresso
  const andaime = mergeGeometries([
    B(0.1, 1, 0.1, -1.4, 0.5, -1.4, madeira), B(0.1, 1, 0.1, 1.4, 0.5, -1.4, madeira), B(0.1, 1, 0.1, -1.4, 0.5, 1.4, madeira), B(0.1, 1, 0.1, 1.4, 0.5, 1.4, madeira),
    B(2.9, 0.08, 0.5, 0, 1, -1.4, madeira), B(2.9, 0.08, 0.5, 0, 1, 1.4, madeira),
    B(2.6, 0.9, 2.6, 0, 0.45, 0, 0xb08a62),
  ])!;

  return { tenda, cabana, casa_barro: casaBarro, casa_pedra: casaPedra, fogueira, deposito, celeiro, canteiro, andaime };
}

export class ConstrucoesVisual {
  readonly grupo = new THREE.Group();
  private geos = criarGeometrias();
  private mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  private matVazia = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, color: 0x7a7a7a });
  private chama: THREE.Mesh;
  private chamas: THREE.InstancedMesh;
  private objs = new Map<number, { obj: THREE.Object3D; tipo: string; pronta: boolean; abandonada: boolean }>();
  private ultimo = 0;

  constructor() {
    this.chama = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.2, 6).translate(0, 0.75, 0), new THREE.MeshBasicMaterial({ color: 0xffa230 }));
    this.chamas = new THREE.InstancedMesh(this.chama.geometry, this.chama.material as THREE.Material, 400);
    this.chamas.count = 0;
    this.chamas.frustumCulled = false;
    this.grupo.add(this.chamas);
  }

  dispose(): void {
    for (const g of Object.values(this.geos)) g.dispose();
    this.mat.dispose(); this.matVazia.dispose();
    this.chama.geometry.dispose(); (this.chama.material as THREE.Material).dispose();
    this.grupo.clear();
    this.objs.clear();
  }

  private criarObj(o: Construcao, m: Mundo): THREE.Object3D {
    const y = m.terreno.altura(o.x, o.z);
    const g = new THREE.Group();
    g.position.set(o.x, y - 0.05, o.z);
    g.rotation.y = o.rot;
    if (o.pronta) {
      const mesh = new THREE.Mesh(this.geos[o.tipo], o.abandonada ? this.matVazia : this.mat);
      g.add(mesh);
    } else {
      const escala = Math.max(0.8, ({ tenda: 0.8, cabana: 1, casa_barro: 1.25, casa_pedra: 1.5, fogueira: 0.7, deposito: 0.8, celeiro: 1.9 } as Record<string, number>)[o.tipo]);
      const c = new THREE.Mesh(this.geos.canteiro, this.mat);
      c.scale.setScalar(escala);
      const a = new THREE.Mesh(this.geos.andaime, this.mat);
      a.name = 'andaime';
      a.scale.set(escala, 0.05, escala);
      g.add(c, a);
    }
    return g;
  }

  atualizar(m: Mundo, agora: number): void {
    // sincroniza com a simulação quando algo mudou (ou a cada 1 s para o andaime subir)
    if (m.mudouConstrucoes || agora - this.ultimo > 1000) {
      this.ultimo = agora;
      m.mudouConstrucoes = false;
      for (const [id, v] of this.objs) {
        const o = m.construcoes.get(id);
        if (!o || o.pronta !== v.pronta || o.tipo !== v.tipo || o.abandonada !== v.abandonada) { this.grupo.remove(v.obj); this.objs.delete(id); }
      }
      for (const o of m.construcoes.values()) {
        let v = this.objs.get(o.id);
        if (!v) {
          v = { obj: this.criarObj(o, m), tipo: o.tipo, pronta: o.pronta, abandonada: o.abandonada };
          this.objs.set(o.id, v);
          this.grupo.add(v.obj);
        }
        if (!o.pronta) {
          const a = v.obj.getObjectByName('andaime');
          if (a) a.scale.y = Math.max(0.05, progresso(o) * 2.2) * (v.obj.children[0].scale.x);
        }
      }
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
