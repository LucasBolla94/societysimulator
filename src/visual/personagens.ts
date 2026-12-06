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
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pintar } from './construcoesVisual';
import { posicaoVisual } from './posicao';
import type { Profissao } from '../simulacao/entidades';

const UNIFORME: Partial<Record<Profissao, number>> = { policial: 0x1f3f8f, bombeiro: 0xc0392b, medico: 0xf4f4f4, enfermeiro: 0x9fd8d0, operario: 0xe07a1f, cozinheiro: 0xf4f4f4, garcom: 0x222222, religioso: 0x2a2a2a };
export const COR_PROFISSAO: Partial<Record<Profissao, number>> = {
  crianca: 0xffd84a, estudante: 0xf0b450, universitario: 0xe08a2e, aposentado: 0xb0b0b0, desempregado: 0x6b4a2e, 'do-lar': 0xc8a0d0,
  vendedor: 0x3c9a5b, caixa: 0x3c9a5b, padeiro: 0xe8d6a8, farmaceutico: 0x2fae8a, cozinheiro: 0xf4f4f4, garcom: 0x444444, bartender: 0x8a4fc0,
  operario: 0xe07a1f, gerente: 0x2f4f7f, analista: 0x4f7fbf, professor: 0x7a5ad0, medico: 0xffffff, enfermeiro: 0x9fd8d0, policial: 0x1f3f8f,
  bombeiro: 0xc0392b, prefeito: 0xffd700, servidor: 0x7f8f9f, religioso: 0x2a2a2a, empresario: 0xd4af37,
};

/** O que a pessoa está fazendo com as mãos: golpear (machado, picareta, martelo, enxada) ou abaixar (colher, catar). */
function gestoTrabalho(p: Pessoa): 'golpe' | 'abaixar' | null {
  if (p.estado !== 'construindo' && p.estado !== 'juntando') return null;
  const t = p.tarefa;
  if (!t || t.startsWith('levando') || t.startsWith('pegando') || t.startsWith('sem ')) return null;
  if (t.indexOf('palha') >= 0 || t.indexOf('conchas') >= 0) return 'abaixar';
  return 'golpe';
}

/** Formato de cada carga nas costas: feixe de toras, cesto de pedras, fardo de palha, saco de barro, couro enrolado. */
function geometriasCarga(): Record<Material, THREE.BufferGeometry> {
  const j = (l: THREE.BufferGeometry[]) => mergeGeometries(l)!;
  return {
    madeira: j([0, 1, 2].map((i) => pintar(new THREE.CylinderGeometry(0.08, 0.08, 0.75, 6).rotateZ(Math.PI / 2).translate((i - 1) * 0.04, (i === 1 ? 0.13 : 0), (i - 1) * 0.06), i === 1 ? 0xa57d52 : 0x8a6440))),
    pedra: j([
      pintar(new THREE.CylinderGeometry(0.2, 0.16, 0.3, 7), 0x7a5a32),
      pintar(new THREE.DodecahedronGeometry(0.11, 0).translate(-0.06, 0.18, 0), 0x9c968e),
      pintar(new THREE.DodecahedronGeometry(0.1, 0).translate(0.08, 0.17, 0.03), 0x7d776f),
    ]),
    palha: j([pintar(new THREE.CylinderGeometry(0.17, 0.17, 0.55, 8).rotateZ(Math.PI / 2), 0xd9b45a), pintar(new THREE.CylinderGeometry(0.175, 0.175, 0.05, 8).rotateZ(Math.PI / 2), 0xa8843a)]),
    barro: j([pintar(new THREE.SphereGeometry(0.2, 7, 5).scale(1, 1.25, 0.8), 0x9a6b45), pintar(new THREE.CylinderGeometry(0.05, 0.08, 0.1, 5).translate(0, 0.27, 0), 0x6b4a2e)]),
    couro: j([pintar(new THREE.CylinderGeometry(0.11, 0.11, 0.6, 7).rotateZ(Math.PI / 2), 0xa8784a)]),
  };
}

export type ModoCor =
  | 'natural' | 'sexo' | 'idade' | 'fome' | 'estado' | 'emocao' | 'povo' | 'idioma' | 'profissao' | 'renda' | 'alerta'
  | 'amabilidade' | 'extroversao' | 'abertura' | 'responsabilidade' | 'instabilidade';

const COR_ESTADO: Record<string, number> = {
  vagando: 0x9fb4c8, 'indo-comer': 0x7ed957, comendo: 0x3fae3f, cacando: 0xe08a2e, dormindo: 0x4b5fa8,
  socializando: 0xf2d43a, 'seguindo-mae': 0xd99be0, domesticando: 0x8d6e63, pastoreando: 0xa1887f,
  roubando: 0x111111, brigando: 0xff2020, consolando: 0xff9ec7, isolado: 0x5b7fd1, 'com-medo': 0x9b7fe0,
  construindo: 0x1fb5c9, 'indo-casa': 0x6d4c41, juntando: 0x2e7d32, trocando: 0xff66cc,
  trabalhando: 0x2f7fd0, estudando: 0xf0b450, 'em-casa': 0x9a8a7a, comprando: 0x3c9a5b, almocando: 0xe0a030, 'no-bar': 0x8a4fc0,
  passeando: 0x7ed957, 'na-igreja': 0xffffff, visitando: 0xff9ec7, 'no-hospital': 0xd92b2b, preso: 0xe07a1f, 'a-caminho': 0xbfc8d4,
  patrulhando: 0x1f3f8f, 'apagando-fogo': 0xff5a1f, 'procurando-emprego': 0x6b4a2e, assaltando: 0x111111, fugindo: 0xff2020,
  protestando: 0xffd200, 'fazendo-campanha': 0xd4af37,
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
    // carga nas costas: um formato para cada material
    const cargas = geometriasCarga();
    for (const k of MATERIAIS) mk(`carga_${k}`, cargas[k], new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), at(0, 1.2, -0.3));
    // ferramenta na mão direita (cabo + cabeça), presa ao braço
    mk('ferramenta', mergeGeometries([
      pintar(new THREE.BoxGeometry(0.045, 0.045, 0.62).translate(0, -0.64, 0.24), 0x6b4a2e),
      pintar(new THREE.BoxGeometry(0.08, 0.2, 0.1).translate(0, -0.64, 0.53), 0x8c8c92),
    ])!, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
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
    let iLongo = 0, iFerr = 0;
    const iCarga: Record<Material, number> = { madeira: 0, pedra: 0, palha: 0, barro: 0, couro: 0 };
    const animar = minPorSeg > 0 && freq > 0;

    for (let i = 0; i < n; i++) {
      const p = m.pessoas[i];
      const [x, z, angRota] = posicaoVisual(p, alpha);
      if (angRota !== null) p.direcao = angRota; // vira nas esquinas suavemente
      const idade = m.idadeAnos(p);
      const esc = 0.42 + 0.58 * Math.min(1, idade / 16);
      const y = t.altura(x, z);
      const andando = (p.x - p.px) ** 2 + (p.z - p.pz) ** 2 > 0.0004;
      const dormindo = p.estado === 'dormindo';

      // trabalhando parado: golpeando (machado, picareta, martelo) ou abaixado (colhendo, catando)
      const gesto = !andando && !dormindo ? gestoTrabalho(p) : null;
      const faseT = animar ? tempo * 5.5 + p.id * 0.7 : 0;
      const golpe = gesto === 'golpe' ? Math.pow(0.5 + 0.5 * Math.sin(faseT), 2) : 0; // 1 = braços no alto
      const inclinar = gesto === 'abaixar' ? 0.55 + Math.sin(faseT * 0.6) * 0.06 : gesto === 'golpe' ? 0.22 * (1 - golpe) : 0;

      // ---- matriz base: posição, direção, tamanho (deitado se dormindo) ----
      if (dormindo) {
        this.e.set(-Math.PI / 2, Math.PI / 2 - p.direcao, 0, 'YXZ');
        this.v.set(x, y + 0.22 * esc, z);
      } else {
        this.e.set(inclinar, Math.PI / 2 - p.direcao, 0, 'YXZ');
        this.v.set(x, y, z);
      }
      // dormindo dentro de casa: não aparece
      const vis = p.emCasa || (p.cid?.deCarro && p.cid.rota) ? 0 : esc; // de carro: quem aparece é o carro
      this.base.compose(this.v, this.q.setFromEuler(this.e), this.s.set(vis, vis, vis));

      // ---- animação: andar, brigar, conversar ----
      const fase = tempo * freq * p.genVelocidade + p.id * 1.7;
      let pernaA = 0, bracoA = 0, bracoAberto = 0.07;
      if (!dormindo && andando && freq > 0) { pernaA = Math.sin(fase) * 0.55; bracoA = -Math.sin(fase) * 0.5; }
      const faseLenta = tempo * 3 + p.id;
      if (p.estado === 'brigando' && !andando) { bracoA = -1.4 + Math.sin(faseLenta * 3) * 0.6; bracoAberto = 0.25; }
      if (p.fala && !andando && !dormindo) { bracoA = -0.3 + Math.sin(faseLenta) * 0.25; }
      if (p.estado === 'com-medo') bracoAberto = 0.35;
      if (gesto === 'golpe') { bracoA = -0.5 - golpe * 2.1; bracoAberto = 0.04; }
      if (gesto === 'abaixar') { bracoA = -0.75 + Math.sin(faseT * 1.3) * 0.3; bracoAberto = 0.12; }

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
      if (gesto === 'golpe' && !p.emCasa) {
        // a ferramenta segue o braço direito
        this.loc.compose(this.v.set(0.33, 1.4, 0), this.q.setFromEuler(this.e.set(-bracoA, 0, bracoAberto)), this.s.set(1, 1, 1));
        P.ferramenta.mesh.setMatrixAt(iFerr++, this.tmp.multiplyMatrices(this.base, this.loc));
      }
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
          // quanto mais carrega, maior o volume nas costas
          const tam = 0.6 + Math.min(1, q / 8) * 0.55;
          const parte = P[`carga_${maior}`];
          this.loc.copy(parte.local).scale(this.s.set(tam, tam, tam));
          parte.mesh.setMatrixAt(iCarga[maior]++, this.tmp.multiplyMatrices(this.base, this.loc));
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
      mesh.count = nome === 'cabeloLongo' ? iLongo : nome === 'ferramenta' ? iFerr : nome.startsWith('carga_') ? iCarga[nome.slice(6) as Material] : n;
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
      case 'natural': {
        // na cidade: uniforme de quem está trabalhando (polícia, bombeiro, saúde, fábrica)
        const u = p.cid && (p.estado === 'trabalhando' || p.estado === 'patrulhando' || p.estado === 'apagando-fogo' || p.cid.chamado) ? UNIFORME[p.cid.profissao] : undefined;
        if (u !== undefined) return c.set(u);
        if (p.estado === 'preso') return c.set(0xe07a1f);
        return c.setHSL(p.roupa, 0.42, 0.42);
      }
      case 'profissao': return c.set(p.cid ? COR_PROFISSAO[p.cid.profissao] ?? 0xaaaaaa : 0xaaaaaa);
      case 'renda': {
        const v = Math.min(1, Math.log10(Math.max(1, p.dinheiro)) / 5);
        return c.setHSL(0.33 * v, 0.8, 0.45);
      }
      case 'alerta': { const a = (p.cid?.alerta ?? 0) / 100; return c.setHSL(0.6 - a * 0.6, 0.85, 0.5); }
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
