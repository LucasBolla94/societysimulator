// ============================================================
// CIDADE EM 3D (low-poly)
// - Ruas com faixas e faixas de pedestre, calçadas, gramados
// - Prédios com janelas desenhadas por um shader (acendem à noite)
// - Casas com telhado, lojas com toldo e letreiro, escritórios de vidro
// - Escola, hospital, delegacia, bombeiros, prefeitura, igrejas, templo, fábricas
// - Parques com árvores e lago, praça com chafariz, postes de luz
// - Carros andando (de verdade: são as pessoas indo de carro), viaturas, caminhões de bombeiro
// - Fogo e fumaça nos prédios em chamas; ruínas dos destruídos
// Tudo em lote (InstancedMesh) para ficar leve.
// ============================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Mundo } from '../simulacao/mundo';
import { LUGARES, RUA, type EstadoCidade, type Predio, type TipoPredio } from '../simulacao/cidade';
import { pintar } from './construcoesVisual';
import { posicaoVisual } from './posicao';
import { TsunamiVisual } from './tsunamiVisual';

// ------------------------------------------------------------
// MATERIAL COM JANELAS (shader): janelas desenhadas pela posição no mundo,
// então qualquer prédio, de qualquer tamanho, ganha janelas certinhas.
// ------------------------------------------------------------
interface OpcoesJanela { andar: number; coluna: number; janW: number; janH: number; vidro: number; vitrine?: boolean; luz?: number }

function materialComJanelas(o: OpcoesJanela, noite: { value: number }, chao: number): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: false, flatShading: true });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNoite = noite;
    sh.uniforms.uChao = { value: chao };
    sh.uniforms.uAndar = { value: o.andar };
    sh.uniforms.uColuna = { value: o.coluna };
    sh.uniforms.uJanW = { value: o.janW };
    sh.uniforms.uJanH = { value: o.janH };
    sh.uniforms.uVidro = { value: new THREE.Color(o.vidro) };
    sh.uniforms.uVitrine = { value: o.vitrine ? 1 : 0 };
    sh.uniforms.uLuz = { value: o.luz ?? 0.5 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundo;\nvarying vec3 vNormalMundo;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wposJ = vec4(transformed, 1.0);
        vec3 nrmJ = objectNormal;
        #ifdef USE_INSTANCING
          wposJ = instanceMatrix * wposJ;
          nrmJ = mat3(instanceMatrix) * nrmJ;
        #endif
        wposJ = modelMatrix * wposJ;
        vMundo = wposJ.xyz;
        vNormalMundo = normalize(mat3(modelMatrix) * nrmJ);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vMundo; varying vec3 vNormalMundo;
        uniform float uNoite, uChao, uAndar, uColuna, uJanW, uJanH, uVitrine, uLuz; uniform vec3 uVidro;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float acesoJ = 0.0;
        if (abs(vNormalMundo.y) < 0.5) {
          float yJ = vMundo.y - uChao;
          float fy = fract(yJ / uAndar);
          float horiz = abs(vNormalMundo.x) > 0.5 ? vMundo.z : vMundo.x;
          float fx = fract(horiz / uColuna);
          float mx = (1.0 - uJanW) * 0.5;
          float jan = step(0.3, fy) * step(fy, 0.3 + uJanH) * step(mx, fx) * step(fx, 1.0 - mx);
          if (yJ < 0.45) jan = 0.0;
          if (uVitrine > 0.5 && yJ < uAndar) jan = step(0.12, fy) * step(fy, 0.8) * step(0.06, fx) * step(fx, 0.94);
          float semente = fract(sin(dot(vec3(floor(yJ / uAndar), floor(horiz / uColuna), floor(vMundo.x * 0.07 + vMundo.z * 0.05)), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          acesoJ = jan * step(1.0 - uLuz, semente) * uNoite;
          vec3 vidro = mix(uVidro, vec3(1.0, 0.86, 0.55), acesoJ);
          diffuseColor.rgb = mix(diffuseColor.rgb, vidro, jan);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.8, 0.45) * acesoJ * 0.85;`);
  };
  return mat;
}

const CORES_PREDIO = [0xd9c9b0, 0xc9b8a0, 0xe0d6c8, 0xb8a58e, 0xd4b49a, 0xa9b7c2, 0xcfc3a8, 0xe6dccf, 0xbfa48a, 0x9fb0a8];
const CORES_CASA = [0xf2e2c4, 0xe8c9a0, 0xd9e6d0, 0xf0d0c0, 0xd8dfe8, 0xf4ecd8, 0xe9d3a8, 0xcfe0e8, 0xf0c8a8, 0xe0e0d0];
const CORES_TELHADO = [0xa04a32, 0x8c3f2b, 0x6e4b3a, 0x5a5a66, 0xb35a3c];
const CORES_TOLDO = [0xd9483b, 0x2f7fd0, 0x3c9a5b, 0xe0a030, 0x8a4fc0, 0xe06a9a];
const CORES_CARRO = [0xd9483b, 0x2f7fd0, 0xeeeeee, 0x222222, 0x8a8f96, 0xe0c030, 0x3c9a5b, 0x7a2a2a];

export class CidadeVisual {
  readonly grupo = new THREE.Group();
  private noite = { value: 0 };
  private chao: number;
  private lotes = new Map<string, THREE.InstancedMesh>();
  private carros: THREE.InstancedMesh;
  private chamas: THREE.InstancedMesh;
  private fumaca: THREE.InstancedMesh;
  private lampadas: THREE.InstancedMesh;
  private matLampada: THREE.MeshBasicMaterial;
  private rotulos: { sprite: THREE.Sprite; pr: Predio; chave: string }[] = [];
  private tsunami?: TsunamiVisual;
  private ultimo = 0;
  private assinatura = '';
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private v = new THREE.Vector3();
  private cor = new THREE.Color();
  private up = new THREE.Vector3(0, 1, 0);

  constructor(private m: Mundo) {
    const c = m.cidade!;
    this.chao = m.terreno.altura(0, 0) + 0.06;
    this.montarChao(c);
    this.montarParquesEPracas(c);
    // carros (os que andam)
    const corpo = pintar(new THREE.BoxGeometry(2.2, 0.6, 1.1).translate(0, 0.5, 0), 0xffffff);
    const cabine = pintar(new THREE.BoxGeometry(1.2, 0.45, 1.0).translate(-0.15, 1.0, 0), 0xffffff);
    const rodas = [[-0.7, 0.55], [0.7, 0.55], [-0.7, -0.55], [0.7, -0.55]].map(([x, z]) => pintar(new THREE.CylinderGeometry(0.22, 0.22, 0.15, 8).rotateX(Math.PI / 2).translate(x, 0.22, z), 0x1a1a1a));
    const vidro = pintar(new THREE.BoxGeometry(1.25, 0.3, 1.02).translate(-0.15, 1.02, 0), 0x2a3440);
    const carroGeo = mergeGeometries([corpo, cabine, vidro, ...rodas])!;
    // cor por instância só nas partes brancas: usamos vertexColors × instanceColor
    this.carros = new THREE.InstancedMesh(carroGeo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 1200);
    this.carros.count = 0; this.carros.frustumCulled = false;
    // fogo e fumaça
    this.chamas = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 2.4, 6).translate(0, 1.2, 0), new THREE.MeshBasicMaterial({ color: 0xff8a20 }), 600);
    this.chamas.count = 0; this.chamas.frustumCulled = false;
    this.fumaca = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x555555, transparent: true, opacity: 0.55 }), 900);
    this.fumaca.count = 0; this.fumaca.frustumCulled = false;
    // postes: lâmpada acende à noite
    this.matLampada = new THREE.MeshBasicMaterial({ color: 0x333333 });
    const nPostes = (c.quadras + 1) ** 2;
    const poste = new THREE.InstancedMesh(pintar(new THREE.CylinderGeometry(0.08, 0.1, 4.2, 5).translate(0, 2.1, 0), 0x50555c), new THREE.MeshLambertMaterial({ vertexColors: true }), nPostes);
    this.lampadas = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.18, 0.5).translate(0, 4.25, 0), this.matLampada, nPostes);
    let k = 0;
    for (const x of c.ruasX) for (const z of c.ruasZ) {
      this.m4.makeTranslation(x + RUA / 2 - 0.4, this.chao, z + RUA / 2 - 0.4);
      poste.setMatrixAt(k, this.m4); this.lampadas.setMatrixAt(k, this.m4); k++;
    }
    this.grupo.add(this.carros, this.chamas, this.fumaca, poste, this.lampadas);
    if (c.tsunami) { this.tsunami = new TsunamiVisual(m, this.chao); this.grupo.add(this.tsunami.grupo); }
    m.mudouConstrucoes = true;
  }

  dispose(): void {
    this.grupo.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else if (mat) { const sm = mat as THREE.SpriteMaterial; sm.map?.dispose(); mat.dispose(); }
    });
    this.grupo.clear();
  }

  // ---------------- chão: ruas, calçadas, faixas ----------------
  private montarChao(c: EstadoCidade): void {
    const y = this.chao;
    const lado = c.L * 2;
    // base (calçada/concreto) da cidade inteira
    const base = new THREE.Mesh(new THREE.BoxGeometry(lado + RUA + 6, 0.3, lado + RUA + 6), new THREE.MeshLambertMaterial({ color: 0xb9b6ae }));
    base.position.set(0, y - 0.16, 0);
    this.grupo.add(base);
    // asfalto
    const asfalto = new THREE.MeshLambertMaterial({ color: 0x3b3e44 });
    const largAsf = RUA - 2.2;
    const nRuas = c.ruasX.length * 2;
    const ruas = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.06, 1), asfalto, nRuas);
    let k = 0;
    for (const x of c.ruasX) { this.m4.compose(this.v.set(x, y + 0.01, 0), this.q.identity(), this.s.set(largAsf, 1, lado + largAsf)); ruas.setMatrixAt(k++, this.m4); }
    for (const z of c.ruasZ) { this.m4.compose(this.v.set(0, y + 0.012, z), this.q.identity(), this.s.set(lado + largAsf, 1, largAsf)); ruas.setMatrixAt(k++, this.m4); }
    this.grupo.add(ruas);
    // faixas tracejadas no meio das ruas
    const tracos: [number, number, boolean][] = [];
    for (const x of c.ruasX) for (let z = -c.L; z < c.L; z += 4) if (!c.ruasZ.some((rz) => Math.abs(rz - z) < RUA / 2 + 1)) tracos.push([x, z, true]);
    for (const z of c.ruasZ) for (let x = -c.L; x < c.L; x += 4) if (!c.ruasX.some((rx) => Math.abs(rx - x) < RUA / 2 + 1)) tracos.push([x, z, false]);
    const faixa = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.02, 1.6), new THREE.MeshBasicMaterial({ color: 0xe8d36a }), tracos.length);
    tracos.forEach(([x, z, vert], i) => { this.m4.compose(this.v.set(x, y + 0.05, z), this.q.setFromAxisAngle(this.up, vert ? 0 : Math.PI / 2), this.s.set(1, 1, 1)); faixa.setMatrixAt(i, this.m4); });
    this.grupo.add(faixa);
    // faixas de pedestre nas esquinas
    const listras: [number, number, number][] = [];
    for (const x of c.ruasX) for (const z of c.ruasZ) {
      for (let s = -2; s <= 2; s++) {
        listras.push([x + s * 0.9, z + RUA / 2 + 0.2, 0]);
        listras.push([x + RUA / 2 + 0.2, z + s * 0.9, 1]);
      }
    }
    const zebra = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.02, 1.4), new THREE.MeshBasicMaterial({ color: 0xf2f2f2 }), listras.length);
    listras.forEach(([x, z, r], i) => { this.m4.compose(this.v.set(x, y + 0.05, z), this.q.setFromAxisAngle(this.up, r ? Math.PI / 2 : 0), this.s.set(1, 1, 1)); zebra.setMatrixAt(i, this.m4); });
    this.grupo.add(zebra);
  }

  // ---------------- parques e praças (fixos) ----------------
  private montarParquesEPracas(c: EstadoCidade): void {
    const y = this.chao;
    const verdes = c.predios.filter((p) => p.tipo === 'parque' || p.tipo === 'praca' || p.tipo === 'casa' || p.tipo === 'escola' || p.tipo === 'universidade' || p.tipo === 'hospital' || p.tipo === 'prefeitura' || p.tipo === 'igreja');
    // gramados (casas têm quintal; parques são verdes; praça é calçada clara)
    const grama = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.08, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), verdes.length);
    verdes.forEach((p, i) => {
      const [w, d] = p.tipo === 'casa' ? [5.3, 10.6] : [Q_MIOLO(c), Q_MIOLO(c)];
      const cz = p.tipo === 'casa' ? p.z + (p.frente === 'N' ? 1.2 : -1.2) : p.z;
      this.m4.compose(this.v.set(p.x, y + 0.02, cz), this.q.identity(), this.s.set(w, 1, d));
      grama.setMatrixAt(i, this.m4);
      grama.setColorAt(i, this.cor.set(p.tipo === 'praca' ? 0xd8d2c4 : p.tipo === 'casa' ? 0x7fb069 : 0x6aa85a));
    });
    this.grupo.add(grama);
    // árvores (parques, praças e algumas nas calçadas)
    const pontos: [number, number, number][] = [];
    const rnd = mulberry(this.m.cfg.seed + 5);
    for (const p of c.predios) {
      if (p.tipo === 'parque') for (let i = 0; i < 26; i++) { const x = p.x + (rnd() - 0.5) * p.w * 0.9, z = p.z + (rnd() - 0.5) * p.d * 0.9; if (Math.hypot(x - p.x, z - p.z) > 4.5 && Math.abs(x - p.x) > 1.2 && Math.abs(z - p.z) > 1.2) pontos.push([x, z, 0.8 + rnd() * 0.6]); }
      if (p.tipo === 'praca') for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; pontos.push([p.x + Math.cos(a) * 8.5, p.z + Math.sin(a) * 8.5, 0.9]); }
      if (p.tipo === 'casa' && rnd() < 0.35) pontos.push([p.x + (rnd() - 0.5) * 3, p.z + (p.frente === 'N' ? 3.6 : -3.6), 0.55]);
    }
    const tronco = pintar(new THREE.CylinderGeometry(0.18, 0.25, 1.6, 5).translate(0, 0.8, 0), 0x6e4b30);
    const copa = pintar(new THREE.IcosahedronGeometry(1.5, 0).translate(0, 2.6, 0), 0x3f8f45);
    const arv = new THREE.InstancedMesh(mergeGeometries([tronco, copa])!, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), Math.max(1, pontos.length));
    pontos.forEach(([x, z, e], i) => {
      this.m4.compose(this.v.set(x, y, z), this.q.setFromAxisAngle(this.up, rnd() * 6), this.s.set(e, e, e));
      arv.setMatrixAt(i, this.m4);
      arv.setColorAt(i, this.cor.setHSL(0.28 + rnd() * 0.08, 0.5, 0.75 + rnd() * 0.3));
    });
    this.grupo.add(arv);
    // caminhos em cruz, lagos, bancos, chafariz
    const extras: THREE.BufferGeometry[] = [];
    for (const p of c.predios) {
      if (p.tipo === 'parque') {
        extras.push(pintar(new THREE.BoxGeometry(p.w, 0.04, 1.6).translate(p.x, y + 0.08, p.z), 0xd9cfb4));
        extras.push(pintar(new THREE.BoxGeometry(1.6, 0.04, p.d).translate(p.x, y + 0.08, p.z), 0xd9cfb4));
        if (p.id % 2 === 0) extras.push(pintar(new THREE.CylinderGeometry(3.2, 3.2, 0.06, 14).translate(p.x + p.w / 4, y + 0.09, p.z + p.d / 4), 0x4f9fd8));
        for (const [bx, bz] of [[-3, 2], [3, -2], [2, 3], [-2, -3]]) extras.push(pintar(new THREE.BoxGeometry(1.6, 0.4, 0.5).translate(p.x + bx, y + 0.3, p.z + bz), 0x7a5232));
      }
      if (p.tipo === 'praca') {
        extras.push(pintar(new THREE.CylinderGeometry(3.6, 3.8, 0.7, 16).translate(p.x, y + 0.35, p.z), 0xc8c0b0));
        extras.push(pintar(new THREE.CylinderGeometry(3.2, 3.2, 0.1, 16).translate(p.x, y + 0.66, p.z), 0x5aaee0));
        extras.push(pintar(new THREE.CylinderGeometry(0.4, 0.6, 2.2, 8).translate(p.x, y + 1.4, p.z), 0xc8c0b0));
        extras.push(pintar(new THREE.CylinderGeometry(1.2, 0.3, 0.4, 10).translate(p.x, y + 2.5, p.z), 0xc8c0b0));
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; extras.push(pintar(new THREE.BoxGeometry(1.8, 0.4, 0.5).rotateY(-a).translate(p.x + Math.cos(a) * 6, y + 0.3, p.z + Math.sin(a) * 6), 0x7a5232)); }
      }
    }
    if (extras.length) this.grupo.add(new THREE.Mesh(mergeGeometries(extras)!, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
  }

  // ---------------- prédios (em lote, refeito quando algo muda) ----------------
  private lote(chave: string, geo: () => THREE.BufferGeometry, mat: () => THREE.Material, n: number): THREE.InstancedMesh {
    let l = this.lotes.get(chave);
    if (!l || l.instanceMatrix.count < n) {
      if (l) { this.grupo.remove(l); l.dispose(); }
      l = new THREE.InstancedMesh(geo(), mat(), Math.max(4, Math.ceil(n * 1.3)));
      l.frustumCulled = false;
      this.lotes.set(chave, l);
      this.grupo.add(l);
    }
    return l;
  }

  private reconstruirPredios(): void {
    const c = this.m.cidade!;
    const y = this.chao;
    type Item = { m: THREE.Matrix4; cor: number };
    const listas = new Map<string, Item[]>();
    const add = (k: string, x: number, yy: number, z: number, sx: number, sy: number, sz: number, rot: number, cor: number) => {
      if (!listas.has(k)) listas.set(k, []);
      listas.get(k)!.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, yy, z), new THREE.Quaternion().setFromAxisAngle(this.up, rot), new THREE.Vector3(sx, sy, sz)), cor });
    };
    const ANDAR = 3.1;
    for (const p of c.predios) {
      const rotF = p.frente === 'N' ? Math.PI : p.frente === 'S' ? 0 : p.frente === 'O' ? -Math.PI / 2 : Math.PI / 2; // frente para a rua
      const fx = Math.sin(rotF), fz = Math.cos(rotF); // direção da frente
      const corBase = CORES_PREDIO[Math.floor(p.cor * CORES_PREDIO.length)];
      if (p.destruidoAte >= 0) { add('ruina', p.x, y, p.z, p.w, 1.2, p.d, 0, 0x2a2622); continue; }
      const h = Math.max(1, p.andares) * ANDAR;
      const fechado = !p.aberto;
      switch (p.tipo) {
        case 'casa': {
          const hc = p.andares * 2.8;
          add('casa', p.x, y, p.z, p.w, hc, p.d * 0.75, 0, CORES_CASA[Math.floor(p.cor * CORES_CASA.length)]);
          add('telhado', p.x, y + hc, p.z, p.w + 0.6, 1.6, p.d * 0.75 + 0.5, 0, CORES_TELHADO[Math.floor(p.cor * 13) % CORES_TELHADO.length]);
          add('porta', p.x + fx * (p.d * 0.375 + 0.01), y, p.z + fz * (p.d * 0.375 + 0.01), 0.9, 1.9, 0.08, rotF, 0x5a3a22);
          break;
        }
        case 'predio':
          add('predio', p.x, y, p.z, p.w, h, p.d, 0, corBase);
          add('topo', p.x + 1.5, y + h, p.z - 1.2, 2.2, 1.2, 1.6, 0, 0x8a8f96); // casa de máquinas / caixa d'água
          add('porta', p.x + fx * (p.d / 2 + 0.01), y, p.z + fz * (p.d / 2 + 0.01), 1.6, 2.4, 0.1, rotF, 0x2a3440);
          break;
        case 'escritorio':
          add('escritorio', p.x, y, p.z, p.w, h, p.d, 0, 0x9fb6c8 + Math.floor(p.cor * 3) * 0x040404);
          add('topo', p.x, y + h, p.z, p.w * 0.5, 1.5, p.d * 0.5, 0, 0x7a8088);
          break;
        case 'mercado': case 'padaria': case 'farmacia': case 'restaurante': case 'bar': case 'loja': {
          add(fechado ? 'comercioFechado' : 'comercio', p.x, y, p.z, p.w, h, p.d, 0, fechado ? 0x9a948c : corBase);
          const toldo = p.tipo === 'farmacia' ? 0x3c9a5b : p.tipo === 'mercado' ? 0xd9483b : CORES_TOLDO[Math.floor(p.cor * CORES_TOLDO.length)];
          if (!fechado) {
            add('toldo', p.x + fx * (p.d / 2 + 0.7), y + 2.7, p.z + fz * (p.d / 2 + 0.7), p.w * 0.9, 0.18, 1.5, rotF, toldo);
            add('placa', p.x + fx * (p.d / 2 + 0.12), y + ANDAR * Math.min(p.andares, 1) + 0.35, p.z + fz * (p.d / 2 + 0.12), p.w * 0.7, 0.8, 0.12, rotF, toldo);
          }
          break;
        }
        case 'fabrica':
          add('fabrica', p.x, y, p.z, p.w, 7, p.d, 0, 0xa59a8c);
          for (let i = 0; i < 4; i++) add('serrote', p.x - p.w / 2 + p.w * (i + 0.5) / 4, y + 7, p.z, p.w / 4, 2.4, p.d, 0, 0x6a6e74);
          add('chamine', p.x + p.w / 3, y + 7, p.z - p.d / 3, 1, 9, 1, 0, 0x8a4a3a);
          break;
        case 'escola': case 'universidade':
          add('publico', p.x, y, p.z, p.w, h, p.d, 0, p.tipo === 'escola' ? 0xf0b450 : 0xd8c8a8);
          add('quadra', p.x + fx * (p.d / 2 + 2.6), y + 0.05, p.z + fz * (p.d / 2 + 2.6), 8, 0.06, 3.6, rotF, 0x4a8fd0);
          add('mastro', p.x - p.w / 2 - 1, y, p.z + fz * (p.d / 2 + 1), 0.12, 6, 0.12, 0, 0xdddddd);
          add('bandeira', p.x - p.w / 2 - 0.4, y + 5.2, p.z + fz * (p.d / 2 + 1), 1.2, 0.7, 0.05, 0, 0x2f9a4a);
          break;
        case 'hospital':
          add('publico', p.x, y, p.z, p.w, h, p.d, 0, 0xf2f2f2);
          add('cruz', p.x, y + h + 0.05, p.z, 4.2, 0.15, 1.2, 0, 0xd92b2b);
          add('cruz', p.x, y + h + 0.05, p.z, 1.2, 0.15, 4.2, 0, 0xd92b2b);
          add('faixaCor', p.x, y + 1.6, p.z, p.w + 0.1, 0.5, p.d + 0.1, 0, 0xd92b2b);
          break;
        case 'delegacia':
          add('publico', p.x, y, p.z, p.w, h, p.d, 0, 0xe8e8ee);
          add('faixaCor', p.x, y + 2.9, p.z, p.w + 0.1, 0.6, p.d + 0.1, 0, 0x1f3f8f);
          break;
        case 'bombeiros':
          add('publico', p.x, y, p.z, p.w, h, p.d, 0, 0xc0392b);
          add('portao', p.x + fx * (p.d / 2 + 0.02) - 2, y, p.z + fz * (p.d / 2 + 0.02), 3, 3.4, 0.1, rotF, 0xeeeeee);
          add('portao', p.x + fx * (p.d / 2 + 0.02) + 2, y, p.z + fz * (p.d / 2 + 0.02), 3, 3.4, 0.1, rotF, 0xeeeeee);
          add('torre', p.x + p.w / 2 - 1, y, p.z - p.d / 2 + 1, 2, h + 4, 2, 0, 0xa93226);
          break;
        case 'prefeitura':
          add('publico', p.x, y, p.z, p.w, h, p.d, 0, 0xf4efe4);
          for (let i = -2; i <= 2; i++) add('coluna', p.x + fx * (p.d / 2 + 1.2) + (fz !== 0 ? i * 2.6 : 0), y, p.z + fz * (p.d / 2 + 1.2) + (fx !== 0 ? i * 2.6 : 0), 0.7, h, 0.7, 0, 0xf8f6f0);
          add('telhado', p.x + fx * (p.d / 2 + 1.2), y + h, p.z + fz * (p.d / 2 + 1.2), fz !== 0 ? 14 : 3, 2, fz !== 0 ? 3 : 14, 0, 0xe8e2d4);
          add('cupula', p.x, y + h, p.z, 4, 4, 4, 0, 0x7fa8b8);
          break;
        case 'igreja':
          add('publico', p.x, y, p.z, p.w * 0.7, h + 1, p.d, 0, 0xf2ead8);
          add('telhado', p.x, y + h + 1, p.z, p.w * 0.7 + 0.6, 2.6, p.d + 0.4, 0, 0x8c3f2b);
          add('torreIgreja', p.x + fx * (p.d / 2 - 1.2), y, p.z + fz * (p.d / 2 - 1.2), 2.4, h + 7, 2.4, 0, 0xf2ead8);
          add('agulha', p.x + fx * (p.d / 2 - 1.2), y + h + 7, p.z + fz * (p.d / 2 - 1.2), 1.8, 3, 1.8, 0, 0x8c3f2b);
          break;
        case 'templo':
          for (let i = 0; i < 3; i++) {
            const e = 1 - i * 0.25;
            add('publico', p.x, y + i * 3, p.z, p.w * 0.6 * e, 2.4, p.d * 0.6 * e, 0, 0xc0392b);
            add('pagode', p.x, y + i * 3 + 2.4, p.z, p.w * 0.85 * e, 1.2, p.d * 0.85 * e, Math.PI / 4, 0x2a2a2a);
          }
          break;
        default: break;
      }
    }
    // geometrias (unitárias: a escala dá o tamanho)
    const caixa = () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const telhado = () => {
      const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 1); s.closePath();
      return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
    };
    const lambert = () => new THREE.MeshLambertMaterial({ flatShading: true });
    const janelas: Record<string, OpcoesJanela> = {
      predio: { andar: 3.1, coluna: 2.2, janW: 0.5, janH: 0.42, vidro: 0x34404e, luz: 0.55 },
      escritorio: { andar: 3.1, coluna: 1.6, janW: 0.86, janH: 0.62, vidro: 0x3d5a78, luz: 0.35 },
      comercio: { andar: 3.1, coluna: 2.4, janW: 0.5, janH: 0.45, vidro: 0x2e3c4a, vitrine: true, luz: 0.7 },
      comercioFechado: { andar: 3.1, coluna: 2.4, janW: 0.5, janH: 0.45, vidro: 0x55524c, vitrine: true, luz: 0 },
      publico: { andar: 3.1, coluna: 2.6, janW: 0.6, janH: 0.45, vidro: 0x34404e, luz: 0.3 },
      fabrica: { andar: 7, coluna: 4, janW: 0.6, janH: 0.25, vidro: 0x3a4652, luz: 0.5 },
      casa: { andar: 2.8, coluna: 2.3, janW: 0.42, janH: 0.38, vidro: 0x3a4a5a, luz: 0.6 },
    };
    for (const l of this.lotes.values()) l.count = 0;
    for (const [k, itens] of listas) {
      const geo = k === 'telhado' || k === 'serrote' ? telhado : k === 'cupula' ? () => new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2) : k === 'agulha' || k === 'pagode' ? () => new THREE.ConeGeometry(0.7, 1, 4).translate(0, 0.5, 0) : k === 'coluna' || k === 'chamine' || k === 'mastro' ? () => new THREE.CylinderGeometry(0.5, 0.5, 1, 8).translate(0, 0.5, 0) : caixa;
      const mat = janelas[k] ? () => materialComJanelas(janelas[k], this.noite, this.chao) : lambert;
      const l = this.lote(k, geo, mat, itens.length);
      itens.forEach((it, i) => { l.setMatrixAt(i, it.m); l.setColorAt(i, this.cor.set(it.cor)); });
      l.count = itens.length;
      l.instanceMatrix.needsUpdate = true;
      if (l.instanceColor) l.instanceColor.needsUpdate = true;
    }
    this.criarRotulos();
  }

  // ---------------- nomes dos lugares (placas flutuantes) ----------------
  private criarRotulos(): void {
    const c = this.m.cidade!;
    for (const r of this.rotulos) { this.grupo.remove(r.sprite); (r.sprite.material as THREE.SpriteMaterial).map?.dispose(); r.sprite.material.dispose(); }
    this.rotulos = [];
    for (const pr of c.predios) {
      if (pr.tipo === 'casa' || pr.tipo === 'predio') continue;
      const txt = `${LUGARES[pr.tipo].emoji} ${pr.destruidoAte >= 0 ? `${pr.nome} (destruído)` : pr.nome}`;
      const tex = texturaPlaca(txt, !pr.aberto || pr.destruidoAte >= 0);
      const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
      const sp = new THREE.Sprite(mat);
      const alt = pr.tipo === 'parque' || pr.tipo === 'praca' ? 5 : pr.tipo === 'fabrica' ? 12 : Math.max(1, pr.andares) * 3.1 + 2.5;
      sp.position.set(pr.x, this.chao + alt, pr.z);
      sp.renderOrder = 5;
      sp.visible = false;
      this.grupo.add(sp);
      this.rotulos.push({ sprite: sp, pr, chave: txt });
    }
  }

  // ---------------- a cada quadro ----------------
  atualizar(m: Mundo, alpha: number, agora: number, camera: THREE.Camera, mostrarPlacas: boolean): void {
    const c = m.cidade!;
    const h = m.hora;
    this.tsunami?.atualizar(m, agora);
    this.noite.value = h >= 18.5 || h < 6 ? 1 : h > 17.5 ? (h - 17.5) : h < 7 ? 1 - (h - 6) : 0;
    this.matLampada.color.set(this.noite.value > 0.3 ? 0xfff2b0 : 0x444444);
    // prédios: só refaz quando algo muda (incêndio, falência, reconstrução…)
    if (m.mudouConstrucoes || agora - this.ultimo > 1500) {
      this.ultimo = agora;
      m.mudouConstrucoes = false;
      let ass = '';
      for (const pr of c.predios) ass += `${pr.aberto ? 1 : 0}${pr.destruidoAte >= 0 ? 1 : 0}${pr.nome.length}${pr.andares},`;
      if (ass !== this.assinatura) { this.assinatura = ass; this.reconstruirPredios(); }
    }
    // carros: pessoas a caminho de carro (viatura azul, caminhão vermelho)
    let n = 0;
    for (const p of m.pessoas) {
      const d = p.cid;
      if (!d || !d.rota || !d.deCarro || n >= 1200) continue;
      const [x, z, ang] = posicaoVisual(p, alpha);
      const policia = d.profissao === 'policial' && (d.chamado || p.estado === 'patrulhando');
      const bombeiro = d.profissao === 'bombeiro' && d.chamado;
      const esc = bombeiro ? 1.5 : 1;
      this.m4.compose(this.v.set(x, this.chao, z), this.q.setFromAxisAngle(this.up, -(ang ?? p.direcao)), this.s.set(esc, esc, esc));
      this.carros.setMatrixAt(n, this.m4);
      this.carros.setColorAt(n, this.cor.set(policia ? 0x1f3f8f : bombeiro ? 0xd92b2b : CORES_CARRO[p.id % CORES_CARRO.length]));
      n++;
    }
    this.carros.count = n;
    this.carros.instanceMatrix.needsUpdate = true;
    if (this.carros.instanceColor) this.carros.instanceColor.needsUpdate = true;
    // fogo e fumaça
    let nc = 0, nf = 0;
    const t = agora / 1000;
    for (const pr of c.predios) {
      if (pr.fogo <= 0) continue;
      const topo = this.chao + (pr.tipo === 'casa' ? pr.andares * 2.8 : Math.max(1, pr.andares) * 3.1);
      const k = Math.min(1.6, 0.4 + pr.fogo * 0.5);
      for (let i = 0; i < 6 && nc < 600; i++) {
        const ox = ((i * 37) % 7 - 3) / 3.5 * pr.w * 0.4, oz = ((i * 53) % 5 - 2) / 2.5 * pr.d * 0.35;
        const f = k * (0.8 + 0.25 * Math.sin(t * 9 + i * 2 + pr.id));
        this.m4.compose(this.v.set(pr.x + ox, topo - 0.3, pr.z + oz), this.q.identity(), this.s.set(f, f * 1.3, f));
        this.chamas.setMatrixAt(nc++, this.m4);
      }
      for (let i = 0; i < 8 && nf < 900; i++) {
        const fase = (t * 0.35 + i / 8) % 1;
        const e = 0.8 + fase * 2.4 * k;
        this.m4.compose(this.v.set(pr.x + Math.sin(i * 2.3 + t * 0.3) * 1.5 * fase, topo + 2 + fase * 14, pr.z + fase * 4), this.q.identity(), this.s.set(e, e, e));
        this.fumaca.setMatrixAt(nf++, this.m4);
      }
    }
    // fumaça das chaminés das fábricas (mais fraca)
    for (const pr of c.predios) {
      if (pr.tipo !== 'fabrica' || !pr.aberto || pr.destruidoAte >= 0 || h < 6 || h >= 22) continue;
      for (let i = 0; i < 4 && nf < 900; i++) {
        const fase = (t * 0.25 + i / 4) % 1;
        const e = 0.5 + fase * 1.6;
        this.m4.compose(this.v.set(pr.x + pr.w / 3 + fase * 3, this.chao + 16 + fase * 8, pr.z - pr.d / 3), this.q.identity(), this.s.set(e, e, e));
        this.fumaca.setMatrixAt(nf++, this.m4);
      }
    }
    this.chamas.count = nc; this.chamas.instanceMatrix.needsUpdate = true;
    this.fumaca.count = nf; this.fumaca.instanceMatrix.needsUpdate = true;
    // placas com nomes: só as mais perto da câmera
    const cam = camera.position;
    const perto = this.rotulos.map((r) => ({ r, d: Math.hypot(r.pr.x - cam.x, r.pr.z - cam.z, (this.chao - cam.y) * 0.5) })).sort((a, b) => a.d - b.d);
    perto.forEach(({ r, d }, i) => {
      const vis = mostrarPlacas && i < 14 && d < 220;
      r.sprite.visible = vis;
      if (vis) { const k = Math.max(0.6, Math.min(3, d / 45)); r.sprite.scale.set(8 * k, 1.1 * k, 1); }
    });
  }
}

const Q_MIOLO = (c: EstadoCidade) => c.Q - RUA + 0.4;

function texturaPlaca(texto: string, apagada: boolean): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 640; cv.height = 88;
  const ctx = cv.getContext('2d')!;
  ctx.font = 'bold 40px "Segoe UI","Segoe UI Emoji",sans-serif';
  const w = Math.min(cv.width - 8, ctx.measureText(texto).width + 40);
  ctx.fillStyle = apagada ? 'rgba(60,60,60,0.85)' : 'rgba(20,24,34,0.82)';
  const x = (cv.width - w) / 2;
  ctx.beginPath();
  ctx.roundRect(x, 8, w, 70, 18);
  ctx.fill();
  ctx.fillStyle = apagada ? '#bbb' : '#fff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(texto, cv.width / 2, 45, w - 24);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Aleatório simples só para a decoração (não mexe na simulação). */
function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type { TipoPredio };
