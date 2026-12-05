// ============================================================
// PESSOAS EM 3D: bonecos low-poly montados por partes
// (pernas, tronco, braços, cabeça, cabelo, olhos e sombra),
// com andar animado, tons de pele, cabelo e roupa herdados.
// Tudo com "instancing": milhares de pessoas numa única chamada de desenho por parte.
// ============================================================

import * as THREE from 'three';
import type { Pessoa } from '../simulacao/entidades';
import type { Mundo } from '../simulacao/mundo';
import { emocaoDominante, COR_EMOCAO } from '../simulacao/emocoes';
import { MATERIAIS, type Material } from '../simulacao/entidades';

const COR_MATERIAL: Record<Material, number> = { madeira: 0x8a6440, pedra: 0x9c968e, palha: 0xd9b45a, barro: 0x9a6b45, couro: 0xa8784a };

export type ModoCor =
  | 'natural' | 'sexo' | 'idade' | 'fome' | 'estado' | 'emocao' | 'povo' | 'idioma'
  | 'amabilidade' | 'extroversao' | 'abertura' | 'responsabilidade' | 'instabilidade';

const COR_ESTADO: Record<string, number> = {
  vagando: 0x9fb4c8, 'indo-comer': 0x7ed957, comendo: 0x3fae3f, cacando: 0xe08a2e, dormindo: 0x4b5fa8,
  socializando: 0xf2d43a, 'seguindo-mae': 0xd99be0, domesticando: 0x8d6e63, pastoreando: 0xa1887f,
  roubando: 0x111111, brigando: 0xff2020, consolando: 0xff9ec7, isolado: 0x5b7fd1, 'com-medo': 0x9b7fe0,
  construindo: 0x1fb5c9, 'indo-casa': 0x6d4c41,
};

const PELE = [new THREE.Color(0xf6dcc0), new THREE.Color(0xd9a77a), new THREE.Color(0xa86f45), new THREE.Color(0x5c3a24)];
const CABELO = [new THREE.Color(0xe8c66a), new THREE.Color(0x9a6233), new THREE.Color(0x4a2c17), new THREE.Color(0x161210)];
const GRISALHO = new THREE.Color(0xc9c9c9);

function paleta(lista: THREE.Color[], t: number, out: THREE.Color): THREE.Color {
  const x = Math.min(0.999, Math.max(0, t)) * (lista.length - 1);
  const i = Math.floor(x);
  return out.copy(lista[i]).lerp(lista[i + 1], x - i);
}

interface Parte {
  mesh: THREE.InstancedMesh;
  local: THREE.Matrix4; // posição da parte no corpo (para as partes que não se mexem)
}

export class Personagens {
  readonly grupo = new THREE.Group();
  private capacidade = 0;
  private partes: Record<string, Parte> = {};
  modoCor: ModoCor = 'natural';

  private base = new THREE.Matrix4();
  private tmp = new THREE.Matrix4();
  private loc = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private c1 = new THREE.Color();
  private c2 = new THREE.Color();

  constructor(capacidade: number) {
    this.criar(capacidade);
  }

  private criar(capacidade: number): void {
    this.descartar();
    this.capacidade = capacidade;
    const lambert = (cor = 0xffffff) => new THREE.MeshLambertMaterial({ color: cor, flatShading: true });
    const mk = (nome: string, geo: THREE.BufferGeometry, mat: THREE.Material, local = new THREE.Matrix4()) => {
      const mesh = new THREE.InstancedMesh(geo, mat, capacidade);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.grupo.add(mesh);
      this.partes[nome] = { mesh, local };
    };
    const at = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);

    // pernas (pivô no quadril)
    const perna = new THREE.BoxGeometry(0.17, 0.8, 0.2).translate(0, -0.4, 0);
    mk('pernaE', perna, lambert());
    mk('pernaD', perna.clone(), lambert());
    // tronco
    const tronco = new THREE.CylinderGeometry(0.27, 0.21, 0.64, 7).scale(1, 1, 0.68).translate(0, 1.12, 0);
    mk('tronco', tronco, lambert());
    // braços (pivô no ombro)
    const braco = new THREE.BoxGeometry(0.12, 0.6, 0.13).translate(0, -0.29, 0);
    mk('bracoE', braco, lambert());
    mk('bracoD', braco.clone(), lambert());
    // mãos (cor de pele) presas ao braço
    const mao = new THREE.BoxGeometry(0.11, 0.11, 0.11).translate(0, -0.64, 0);
    mk('maoE', mao, lambert());
    mk('maoD', mao.clone(), lambert());
    // cabeça
    mk('cabeca', new THREE.IcosahedronGeometry(0.19, 1).scale(1, 1.08, 1), lambert(), at(0, 1.63, 0));
    // cabelo (calota no topo) + cabelo longo (só aparece nas mulheres)
    mk('cabelo', new THREE.SphereGeometry(0.205, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), lambert(), at(0, 1.66, -0.015));
    mk('cabeloLongo', new THREE.BoxGeometry(0.34, 0.36, 0.11).translate(0, 0, 0), lambert(), at(0, 1.5, -0.13));
    // olhos
    const olhos = new THREE.BoxGeometry(0.035, 0.05, 0.02);
    const o1 = olhos.clone().translate(-0.065, 1.66, 0.175), o2 = olhos.clone().translate(0.065, 1.66, 0.175);
    const geoOlhos = new THREE.BufferGeometry();
    const pos = new Float32Array([...o1.toNonIndexed().attributes.position.array, ...o2.toNonIndexed().attributes.position.array]);
    geoOlhos.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geoOlhos.computeVertexNormals();
    mk('olhos', geoOlhos, new THREE.MeshBasicMaterial({ color: 0x1a1a1a }));
    // carga nas costas (materiais de construção)
    mk('carga', new THREE.BoxGeometry(0.36, 0.42, 0.22), lambert(), at(0, 1.18, -0.26));
    // sombra redonda no chão
    const sombra = new THREE.CircleGeometry(0.42, 12).rotateX(-Math.PI / 2).translate(0, 0.04, 0);
    mk('sombra', sombra, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }));
  }

  private descartar(): void {
    for (const p of Object.values(this.partes)) {
      this.grupo.remove(p.mesh);
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
      p.mesh.dispose();
    }
    this.partes = {};
  }

  dispose(): void { this.descartar(); }

  /** minPorSeg = quantos minutos do jogo passam por segundo real (para o passo acompanhar a velocidade). */
  atualizar(m: Mundo, alpha: number, agora: number, minPorSeg = 12): void {
    if (m.pessoas.length > this.capacidade) this.criar(Math.ceil(m.pessoas.length * 1.5));
    const P = this.partes;
    const n = m.pessoas.length;
    const t = m.terreno;
    const tempo = agora / 1000;
    // passos por segundo proporcionais à velocidade na tela (≈ 0,3 unidade por minuto do jogo)
    const velTela = 0.3 * minPorSeg;
    const freq = velTela > 14 ? 0 : Math.min(14, 2.6 * velTela + 0.5);
    let iLongo = 0, iCarga = 0;

    for (let i = 0; i < n; i++) {
      const p = m.pessoas[i];
      const x = p.px + (p.x - p.px) * alpha, z = p.pz + (p.z - p.pz) * alpha;
      const idade = m.idadeAnos(p);
      const esc = 0.42 + 0.58 * Math.min(1, idade / 16);
      const y = t.altura(x, z);
      const andando = (p.x - p.px) ** 2 + (p.z - p.pz) ** 2 > 0.0004;
      const dormindo = p.estado === 'dormindo';

      // ---- matriz base: posição, direção, tamanho (deitado se dormindo) ----
      if (dormindo) {
        this.e.set(-Math.PI / 2, Math.PI / 2 - p.direcao, 0, 'YXZ');
        this.v.set(x, y + 0.22 * esc, z);
      } else {
        this.e.set(0, Math.PI / 2 - p.direcao, 0);
        this.v.set(x, y, z);
      }
      // dormindo dentro de casa: não aparece
      const vis = p.emCasa ? 0 : esc;
      this.base.compose(this.v, this.q.setFromEuler(this.e), this.s.set(vis, vis, vis));

      // ---- animação: andar, brigar, conversar ----
      const fase = tempo * freq * p.genVelocidade + p.id * 1.7;
      let pernaA = 0, bracoA = 0, bracoAberto = 0.07;
      if (!dormindo && andando && freq > 0) { pernaA = Math.sin(fase) * 0.55; bracoA = -Math.sin(fase) * 0.5; }
      const faseLenta = tempo * 3 + p.id;
      if (p.estado === 'brigando' && !andando) { bracoA = -1.4 + Math.sin(faseLenta * 3) * 0.6; bracoAberto = 0.25; }
      if (p.fala && !andando && !dormindo) { bracoA = -0.3 + Math.sin(faseLenta) * 0.25; }
      if (p.estado === 'com-medo') bracoAberto = 0.35;

      const setLocal = (nome: string, idx: number) => P[nome].mesh.setMatrixAt(idx, this.tmp.multiplyMatrices(this.base, P[nome].local));
      const setMovel = (nome: string, px: number, py: number, rx: number, rz: number) => {
        this.loc.compose(this.v.set(px, py, 0), this.q.setFromEuler(this.e.set(rx, 0, rz)), this.s.set(1, 1, 1));
        P[nome].mesh.setMatrixAt(i, this.tmp.multiplyMatrices(this.base, this.loc));
      };
      setMovel('pernaE', -0.1, 0.8, pernaA, 0);
      setMovel('pernaD', 0.1, 0.8, -pernaA, 0);
      setLocal('tronco', i);
      setMovel('bracoE', -0.33, 1.4, bracoA, -bracoAberto);
      setMovel('bracoD', 0.33, 1.4, p.estado === 'brigando' ? -bracoA : -bracoA, bracoAberto);
      setMovel('maoE', -0.33, 1.4, bracoA, -bracoAberto);
      setMovel('maoD', 0.33, 1.4, p.estado === 'brigando' ? -bracoA : -bracoA, bracoAberto);
      setLocal('cabeca', i);
      setLocal('cabelo', i);
      setLocal('olhos', i);
      // sombra fica no chão (sem deitar)
      this.loc.compose(this.v.set(x, y, z), this.q.identity(), this.s.set(vis * (dormindo ? 1.6 : 1), 1, vis * (dormindo ? 1.6 : 1)));
      P.sombra.mesh.setMatrixAt(i, this.loc);
      if (!p.emCasa) {
        let maior: Material | null = null, q = 0.5;
        for (const k of MATERIAIS) if (p.carga[k] > q) { q = p.carga[k]; maior = k; }
        if (maior) {
          P.carga.mesh.setMatrixAt(iCarga, this.tmp.multiplyMatrices(this.base, P.carga.local));
          P.carga.mesh.setColorAt(iCarga++, this.c2.set(COR_MATERIAL[maior]));
        }
      }
      if (p.sexo === 'F' && idade > 4 && !p.emCasa) { P.cabeloLongo.mesh.setMatrixAt(iLongo, this.tmp.multiplyMatrices(this.base, P.cabeloLongo.local)); P.cabeloLongo.mesh.setColorAt(iLongo++, this.corCabelo(p, idade)); }

      // ---- cores ----
      const pele = paleta(PELE, p.pele, this.c1);
      P.cabeca.mesh.setColorAt(i, pele);
      P.maoE.mesh.setColorAt(i, pele);
      P.maoD.mesh.setColorAt(i, pele);
      P.cabelo.mesh.setColorAt(i, this.corCabelo(p, idade));
      const roupa = this.corRoupa(p, idade);
      P.tronco.mesh.setColorAt(i, roupa);
      P.bracoE.mesh.setColorAt(i, roupa);
      P.bracoD.mesh.setColorAt(i, roupa);
      const calca = this.c2.copy(roupa).multiplyScalar(0.55);
      if (this.modoCor === 'natural') calca.setHSL((p.roupa + 0.08) % 1, 0.25, 0.25);
      P.pernaE.mesh.setColorAt(i, calca);
      P.pernaD.mesh.setColorAt(i, calca);
    }
    for (const nome in P) {
      const mesh = P[nome].mesh;
      mesh.count = nome === 'cabeloLongo' ? iLongo : nome === 'carga' ? iCarga : n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private corCabelo(p: Pessoa, idade: number): THREE.Color {
    const c = paleta(CABELO, p.cabelo, this.c2);
    if (idade > 50) c.lerp(GRISALHO, Math.min(1, (idade - 50) / 25));
    return c;
  }

  private corRoupa(p: Pessoa, idade: number): THREE.Color {
    const c = this.c1;
    switch (this.modoCor) {
      case 'natural': return c.setHSL(p.roupa, 0.42, 0.42);
      case 'sexo': return c.set(p.sexo === 'M' ? 0x3d7bd9 : 0xd94f70);
      case 'idade': return c.setHSL(0.6 - Math.min(1, idade / 80) * 0.6, 0.75, 0.5);
      case 'fome': return c.setHSL(0.33 * (1 - p.fome / 100), 0.85, 0.5);
      case 'estado': return c.set(COR_ESTADO[p.estado] ?? 0xffffff);
      case 'emocao': return c.set(COR_EMOCAO[emocaoDominante(p.emocoes, p.p).nome]);
      case 'povo': return c.setHSL((p.grupoId * 0.618) % 1, 0.7, 0.5);
      case 'idioma': return c.setHSL((p.idiomaNativo * 0.381) % 1, 0.7, 0.5);
      default: {
        const v = p.p[this.modoCor] / 100;
        return c.setHSL(0.66 * (1 - v), 0.8, 0.5);
      }
    }
  }
}
