// ============================================================
// VACAS, OVELHAS E CERCADOS em 3D (low-poly, com instancing)
// ============================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Mundo } from '../simulacao/mundo';

function pintar(geo: THREE.BufferGeometry, cor: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(cor);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.deleteAttribute('uv');
  return g;
}

const COR_VACA = [0xf2efe8, 0x2b2522, 0x8a5a3b, 0xb5733f, 0xd8c7a8];
const COR_OVELHA = [0xf4efe4, 0xe9e1d0, 0xd8d2c6, 0x8f8a84, 0x3a3532];

export class AnimaisVisual {
  readonly grupo = new THREE.Group();
  private corpoVaca: THREE.InstancedMesh;
  private detVaca: THREE.InstancedMesh;
  private corpoOvelha: THREE.InstancedMesh;
  private detOvelha: THREE.InstancedMesh;
  private sombras: THREE.InstancedMesh;
  private postes: THREE.InstancedMesh;
  private capacidade: number;
  private ultimoCercado = 0;

  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private c = new THREE.Color();

  constructor(capacidade: number) {
    this.capacidade = capacidade;
    const mat = () => new THREE.MeshLambertMaterial({ flatShading: true });
    const matV = () => new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true });

    // vaca: corpo (cor da pelagem) + detalhes (cabeça, pernas, chifres, focinho)
    const corpoV = new THREE.BoxGeometry(0.85, 0.72, 1.5).translate(0, 1.0, 0);
    const detV = mergeGeometries([
      pintar(new THREE.BoxGeometry(0.44, 0.46, 0.52).translate(0, 1.22, 0.95), 0xffffff),
      pintar(new THREE.BoxGeometry(0.34, 0.22, 0.12).translate(0, 1.08, 1.24), 0xe8a9a0),
      pintar(new THREE.ConeGeometry(0.05, 0.22, 5).rotateZ(-1.1).translate(0.27, 1.5, 0.9), 0xe8e0c8),
      pintar(new THREE.ConeGeometry(0.05, 0.22, 5).rotateZ(1.1).translate(-0.27, 1.5, 0.9), 0xe8e0c8),
      pintar(new THREE.BoxGeometry(0.16, 0.66, 0.16).translate(0.28, 0.33, 0.52), 0xffffff),
      pintar(new THREE.BoxGeometry(0.16, 0.66, 0.16).translate(-0.28, 0.33, 0.52), 0xffffff),
      pintar(new THREE.BoxGeometry(0.16, 0.66, 0.16).translate(0.28, 0.33, -0.52), 0xffffff),
      pintar(new THREE.BoxGeometry(0.16, 0.66, 0.16).translate(-0.28, 0.33, -0.52), 0xffffff),
      pintar(new THREE.BoxGeometry(0.06, 0.5, 0.06).translate(0, 1.05, -0.78), 0xffffff),
    ])!;
    this.corpoVaca = new THREE.InstancedMesh(corpoV, mat(), capacidade);
    this.detVaca = new THREE.InstancedMesh(detV, matV(), capacidade);

    // ovelha: corpo de lã fofo + cabeça e pernas escuras
    const corpoO = new THREE.IcosahedronGeometry(0.5, 1).scale(1, 0.85, 1.3).translate(0, 0.78, 0);
    const detO = mergeGeometries([
      pintar(new THREE.BoxGeometry(0.26, 0.3, 0.36).translate(0, 0.92, 0.66), 0x2a2522),
      pintar(new THREE.BoxGeometry(0.12, 0.08, 0.2).rotateZ(0.5).translate(0.17, 1.0, 0.6), 0x2a2522),
      pintar(new THREE.BoxGeometry(0.12, 0.08, 0.2).rotateZ(-0.5).translate(-0.17, 1.0, 0.6), 0x2a2522),
      pintar(new THREE.BoxGeometry(0.1, 0.45, 0.1).translate(0.2, 0.22, 0.38), 0x2a2522),
      pintar(new THREE.BoxGeometry(0.1, 0.45, 0.1).translate(-0.2, 0.22, 0.38), 0x2a2522),
      pintar(new THREE.BoxGeometry(0.1, 0.45, 0.1).translate(0.2, 0.22, -0.38), 0x2a2522),
      pintar(new THREE.BoxGeometry(0.1, 0.45, 0.1).translate(-0.2, 0.22, -0.38), 0x2a2522),
    ])!;
    this.corpoOvelha = new THREE.InstancedMesh(corpoO, mat(), capacidade);
    this.detOvelha = new THREE.InstancedMesh(detO, matV(), capacidade);

    this.sombras = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.75, 12).rotateX(-Math.PI / 2).translate(0, 0.05, 0),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false }),
      capacidade,
    );
    // cercados: postes de madeira em volta do curral de cada dono
    this.postes = new THREE.InstancedMesh(
      mergeGeometries([
        pintar(new THREE.BoxGeometry(0.16, 1.1, 0.16).translate(0, 0.55, 0), 0x8a6a45),
        pintar(new THREE.BoxGeometry(0.08, 0.08, 2.6).translate(0, 0.85, 1.3), 0x9c7a50),
        pintar(new THREE.BoxGeometry(0.08, 0.08, 2.6).translate(0, 0.45, 1.3), 0x9c7a50),
      ])!,
      matV(),
      4000,
    );
    for (const mesh of [this.corpoVaca, this.detVaca, this.corpoOvelha, this.detOvelha, this.sombras, this.postes]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.grupo.add(mesh);
    }
  }

  dispose(): void {
    for (const mesh of [this.corpoVaca, this.detVaca, this.corpoOvelha, this.detOvelha, this.sombras, this.postes]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    }
  }

  atualizar(m: Mundo, alpha: number, agora: number): void {
    const t = m.terreno;
    let nv = 0, no = 0, ns = 0;
    const max = this.capacidade;
    for (const a of m.animais) {
      if (!a.vivo) continue;
      const x = a.px + (a.x - a.px) * alpha, z = a.pz + (a.z - a.pz) * alpha;
      const idade = (m.minuto - a.nascimento) / 1440 / m.cfg.diasPorAno;
      const esc = (a.especie === 'vaca' ? 0.55 : 0.5) + Math.min(1, idade / (a.especie === 'vaca' ? 2 : 1)) * 0.5;
      const andando = (a.x - a.px) ** 2 + (a.z - a.pz) ** 2 > 0.001;
      const bob = andando ? Math.abs(Math.sin(agora / 160 + a.id)) * 0.06 : 0;
      this.m4.compose(this.v.set(x, t.altura(x, z) + bob, z), this.q.setFromEuler(this.e.set(0, Math.PI / 2 - a.direcao, 0)), this.s.set(esc, esc, esc));
      if (a.especie === 'vaca' && nv < max) {
        this.corpoVaca.setMatrixAt(nv, this.m4);
        this.detVaca.setMatrixAt(nv, this.m4);
        const cor = this.c.set(COR_VACA[Math.floor(a.cor * COR_VACA.length) % COR_VACA.length]);
        this.corpoVaca.setColorAt(nv, cor);
        this.detVaca.setColorAt(nv++, cor.lerp(new THREE.Color(0x000000), 0.15));
      } else if (a.especie === 'ovelha' && no < max) {
        this.corpoOvelha.setMatrixAt(no, this.m4);
        this.detOvelha.setMatrixAt(no, this.m4);
        this.corpoOvelha.setColorAt(no, this.c.set(COR_OVELHA[a.cor > 0.93 ? 4 : Math.floor(a.cor * 4)]));
        this.detOvelha.setColorAt(no++, this.c.set(0xffffff));
      }
      if (ns < max) {
        this.m4.compose(this.v.set(x, t.altura(x, z), z), this.q.identity(), this.s.set(esc, 1, esc * 1.3));
        this.sombras.setMatrixAt(ns++, this.m4);
      }
    }
    this.corpoVaca.count = nv; this.detVaca.count = nv;
    this.corpoOvelha.count = no; this.detOvelha.count = no;
    this.sombras.count = ns;
    for (const mesh of [this.corpoVaca, this.detVaca, this.corpoOvelha, this.detOvelha, this.sombras]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    if (agora - this.ultimoCercado > 1000) { this.ultimoCercado = agora; this.atualizarCercados(m); }
  }

  /** Um cercado redondo em volta do curral de quem tem animais. */
  private atualizarCercados(m: Mundo): void {
    let k = 0;
    const N = 12, R = 7;
    for (const p of m.pessoas) {
      if ((m.rebanhoDe.get(p.id) ?? 0) === 0 || p.curralX < -1e8) continue;
      for (let i = 0; i < N && k < 4000; i++) {
        const ang = (i / N) * Math.PI * 2;
        const x = p.curralX + Math.cos(ang) * R, z = p.curralZ + Math.sin(ang) * R;
        if (i === 0) continue; // a "porteira"
        // cada poste aponta para o próximo (as travessas ligam um ao outro)
        const prox = ((i + 1) / N) * Math.PI * 2;
        const nx = p.curralX + Math.cos(prox) * R, nz = p.curralZ + Math.sin(prox) * R;
        const rot = Math.atan2(nx - x, nz - z);
        this.m4.compose(this.v.set(x, m.terreno.altura(x, z) - 0.05, z), this.q.setFromEuler(this.e.set(0, rot, 0)),
          this.s.set(1, 1, i === N - 1 ? 0.01 : Math.hypot(nx - x, nz - z) / 2.6));
        this.postes.setMatrixAt(k++, this.m4);
      }
    }
    this.postes.count = k;
    this.postes.instanceMatrix.needsUpdate = true;
  }
}
