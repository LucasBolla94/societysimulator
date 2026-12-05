// ============================================================
// VISUAL 3D: a "câmera de TV" que filma a simulação.
// Só LÊ o estado do mundo. Nunca muda as regras.
// Formas simples low-poly geradas no código (depois: modelos .glb do Blender).
// ============================================================

import * as THREE from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Aleatorio } from '../simulacao/aleatorio';
import type { Pessoa } from '../simulacao/entidades';
import type { Mundo } from '../simulacao/mundo';

export type ModoCor =
  | 'sexo' | 'idade' | 'fome' | 'estado'
  | 'amabilidade' | 'extroversao' | 'abertura' | 'responsabilidade' | 'instabilidade';

const COR_ESTADO: Record<string, number> = {
  vagando: 0x9fb4c8, 'indo-comer': 0x7ed957, comendo: 0x3fae3f, cacando: 0xe08a2e, dormindo: 0x4b5fa8,
  fugindo: 0xff3b3b, socializando: 0xf2d43a, 'seguindo-mae': 0xd99be0,
};

export class Cena {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controles: MapControls;
  private mundo!: Mundo;
  private terrenoMesh?: THREE.Mesh;
  private grupoMundo = new THREE.Group();

  private corpos?: THREE.InstancedMesh;
  private cabecas?: THREE.InstancedMesh;
  private coelhosMesh?: THREE.InstancedMesh;
  private lobosMesh?: THREE.InstancedMesh;
  private arbustosMesh?: THREE.InstancedMesh;
  private anel: THREE.Mesh;
  private sol: THREE.DirectionalLight;
  private ceu: THREE.HemisphereLight;
  private efeitos: { obj: THREE.Object3D; inicio: number; dur: number; atualizar: (t: number) => void }[] = [];

  modoCor: ModoCor = 'sexo';
  selecionada: Pessoa | null = null;
  seguir = false;

  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private cor = new THREE.Color();
  private raycaster = new THREE.Raycaster();
  private ultimaCorArbustos = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.5, 6000);
    this.controles = new MapControls(this.camera, canvas);
    this.controles.enableDamping = true;
    this.controles.maxPolarAngle = Math.PI * 0.47;
    this.controles.minDistance = 8;
    this.controles.screenSpacePanning = false;

    this.ceu = new THREE.HemisphereLight(0xcfe8ff, 0x5b7a3a, 1.2);
    this.sol = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.scene.add(this.ceu, this.sol, this.grupoMundo);

    this.anel = new THREE.Mesh(
      new THREE.TorusGeometry(1.6, 0.18, 6, 24),
      new THREE.MeshBasicMaterial({ color: 0xffd23f }),
    );
    this.anel.rotation.x = -Math.PI / 2;
    this.anel.visible = false;
    this.scene.add(this.anel);

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  /** Monta a cena para um mundo novo. */
  montar(mundo: Mundo): void {
    this.mundo = mundo;
    // libera a memória do mundo anterior (senão "Novo mundo" vai acumulando memória)
    this.grupoMundo.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
    });
    this.grupoMundo.clear();
    this.selecionada = null;
    const t = mundo.terreno;
    const tam = t.tamanho;

    // ---------- terreno low-poly ----------
    const geo = new THREE.PlaneGeometry(tam, tam, t.resolucao - 1, t.resolucao - 1);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, t.alturas[i]);
    const plano = geo.toNonIndexed();
    const p2 = plano.attributes.position;
    const cores = new Float32Array(p2.count * 3);
    const rng = new Aleatorio(mundo.cfg.seed + 99);
    for (let f = 0; f < p2.count; f += 3) {
      const h = (p2.getY(f) + p2.getY(f + 1) + p2.getY(f + 2)) / 3;
      const c = corTerreno(h, rng.num());
      for (let k = 0; k < 3; k++) cores.set([c.r, c.g, c.b], (f + k) * 3);
    }
    plano.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    plano.computeVertexNormals();
    this.terrenoMesh = new THREE.Mesh(plano, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    this.grupoMundo.add(this.terrenoMesh);

    // ---------- água ----------
    const agua = new THREE.Mesh(
      new THREE.PlaneGeometry(tam * 4, tam * 4, 1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0x3a8fd0, transparent: true, opacity: 0.85 }),
    );
    agua.position.y = 0.2;
    this.grupoMundo.add(agua);

    // ---------- árvores (só decoração) ----------
    const tronco = new THREE.CylinderGeometry(0.35, 0.5, 2.5, 5).translate(0, 1.25, 0);
    const copa = new THREE.ConeGeometry(2.2, 5.5, 6).translate(0, 5, 0);
    pintar(tronco, 0x7a5232);
    pintar(copa, 0x2f7d3a);
    const arvoreGeo = mergeGeometries([tronco, copa])!;
    const nArv = Math.round((tam * tam) / 260);
    const arvores = new THREE.InstancedMesh(arvoreGeo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), nArv);
    let k = 0;
    for (let i = 0; i < nArv * 3 && k < nArv; i++) {
      const [x, z] = t.pontoEmTerra(rng);
      const h = t.altura(x, z);
      if (h > 16) continue; // sem árvores no topo das montanhas
      const esc = rng.entre(0.6, 1.3);
      this.m4.compose(this.v.set(x, h - 0.2, z), this.q.setFromEuler(this.e.set(0, rng.entre(0, 6), 0)), this.s.set(esc, esc * rng.entre(0.8, 1.3), esc));
      arvores.setMatrixAt(k, this.m4);
      this.cor.setHSL(0.3 + rng.entre(-0.05, 0.05), 0.5, rng.entre(0.75, 1.05));
      arvores.setColorAt(k++, this.cor);
    }
    arvores.count = k;
    this.grupoMundo.add(arvores);

    // ---------- arbustos com frutas ----------
    const nArb = mundo.arbustoX.length;
    const arbGeo = new THREE.IcosahedronGeometry(1.1, 0).scale(1, 0.75, 1);
    this.arbustosMesh = new THREE.InstancedMesh(arbGeo, new THREE.MeshLambertMaterial({ flatShading: true }), Math.max(1, nArb));
    for (let i = 0; i < nArb; i++) {
      const x = mundo.arbustoX[i], z = mundo.arbustoZ[i];
      this.m4.compose(this.v.set(x, t.altura(x, z) + 0.4, z), this.q.identity(), this.s.set(1, 1, 1));
      this.arbustosMesh.setMatrixAt(i, this.m4);
    }
    this.arbustosMesh.count = nArb;
    this.atualizarCorArbustos();
    this.grupoMundo.add(this.arbustosMesh);

    // ---------- pessoas: corpo + cabeça ----------
    this.criarMalhasPessoas(Math.max(mundo.cfg.populacaoInicial * 2, 4000));

    // ---------- animais ----------
    const coelhoGeo = new THREE.BoxGeometry(0.5, 0.4, 0.75).translate(0, 0.2, 0);
    this.coelhosMesh = new THREE.InstancedMesh(coelhoGeo, new THREE.MeshLambertMaterial({ color: 0xefe6da }), Math.max(10, mundo.cfg.coelhosMax + 2000));
    const loboGeo = mergeGeometries([
      pintar(new THREE.BoxGeometry(0.7, 0.7, 1.7).translate(0, 0.75, 0), 0x6b6f78),
      pintar(new THREE.BoxGeometry(0.5, 0.5, 0.6).translate(0, 1.05, 1.0), 0x585c64),
    ])!;
    this.lobosMesh = new THREE.InstancedMesh(loboGeo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), Math.max(10, mundo.cfg.lobosMax + 200));
    this.coelhosMesh.frustumCulled = false;
    this.lobosMesh.frustumCulled = false;
    this.grupoMundo.add(this.coelhosMesh, this.lobosMesh);

    // câmera olhando para o maior grupo de pessoas
    const p0 = mundo.pessoas[0];
    const cx = p0 ? p0.x : 0, cz = p0 ? p0.z : 0;
    this.controles.target.set(cx, t.altura(cx, cz), cz);
    this.camera.position.set(cx + 60, t.altura(cx, cz) + 70, cz + 90);
    this.controles.maxDistance = tam * 1.4;
    this.scene.fog = new THREE.Fog(0x9fd0f0, tam * 0.9, tam * 2.6);
  }

  /** Cria (ou recria maiores) as malhas das pessoas. */
  private criarMalhasPessoas(capacidade: number): void {
    for (const m of [this.corpos, this.cabecas]) {
      if (!m) continue;
      this.grupoMundo.remove(m);
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.dispose();
    }
    const corpoGeo = new THREE.CylinderGeometry(0.32, 0.42, 1.25, 6).translate(0, 0.62, 0);
    const cabecaGeo = new THREE.IcosahedronGeometry(0.3, 0).translate(0, 1.5, 0);
    this.corpos = new THREE.InstancedMesh(corpoGeo, new THREE.MeshLambertMaterial({ flatShading: true }), capacidade);
    this.cabecas = new THREE.InstancedMesh(cabecaGeo, new THREE.MeshLambertMaterial({ color: 0xf0c8a0, flatShading: true }), capacidade);
    this.corpos.frustumCulled = false;
    this.cabecas.frustumCulled = false;
    this.grupoMundo.add(this.corpos, this.cabecas);
  }

  // =========================================================
  // DESENHAR UM QUADRO
  // =========================================================
  desenhar(alpha: number, agora: number): void {
    const m = this.mundo;
    if (!m) return;
    this.cicloDia();
    this.atualizarPessoas(alpha);
    this.atualizarAnimais(alpha);
    if (agora - this.ultimaCorArbustos > 400) { this.atualizarCorArbustos(); this.ultimaCorArbustos = agora; }

    // seleção
    const sel = this.selecionada;
    if (sel && sel.saude !== -999) {
      const x = sel.px + (sel.x - sel.px) * alpha, z = sel.pz + (sel.z - sel.pz) * alpha;
      this.anel.visible = true;
      this.anel.position.set(x, m.terreno.altura(x, z) + 0.15, z);
      if (this.seguir) {
        const alvo = this.controles.target;
        const dx = x - alvo.x, dz = z - alvo.z;
        alvo.x += dx * 0.15; alvo.z += dz * 0.15; alvo.y = m.terreno.altura(x, z);
        this.camera.position.x += dx * 0.15; this.camera.position.z += dz * 0.15;
      }
    } else this.anel.visible = false;

    for (let i = this.efeitos.length - 1; i >= 0; i--) {
      const ef = this.efeitos[i];
      const t = (agora - ef.inicio) / ef.dur;
      if (t >= 1) { this.scene.remove(ef.obj); this.efeitos.splice(i, 1); continue; }
      ef.atualizar(t);
    }

    this.controles.update();
    this.renderer.render(this.scene, this.camera);
  }

  private cicloDia(): void {
    const h = this.mundo.hora;
    // luz do sol: forte ao meio-dia, fraca de noite
    const sol = Math.max(0, Math.sin(((h - 6) / 12) * Math.PI));
    const noite = 1 - Math.min(1, sol * 5);
    this.sol.intensity = 0.25 + sol * 2.1;
    this.ceu.intensity = 0.45 + sol * 0.85;
    const ang = ((h - 6) / 12) * Math.PI;
    const tam = this.mundo.terreno.tamanho;
    this.sol.position.set(Math.cos(ang) * tam, Math.max(80, Math.sin(ang) * tam), tam * 0.3);
    const dia = new THREE.Color(0x9fd0f0), noiteC = new THREE.Color(0x0e1630), tarde = new THREE.Color(0xf2a56b);
    const fimTarde = h > 16 && h < 20 ? 1 - Math.abs(h - 18.5) / 2.5 : h > 5 && h < 8 ? 1 - Math.abs(h - 6.5) / 1.5 : 0;
    const c = dia.clone().lerp(noiteC, noite).lerp(tarde, Math.max(0, fimTarde) * 0.45);
    this.scene.background = c;
    (this.scene.fog as THREE.Fog).color.copy(c);
  }

  private atualizarPessoas(alpha: number): void {
    const m = this.mundo;
    // a população cresceu além do espaço reservado? aumenta (antes, as pessoas extras ficavam invisíveis)
    if (m.pessoas.length > this.corpos!.instanceMatrix.count) this.criarMalhasPessoas(Math.ceil(m.pessoas.length * 1.5));
    const corpos = this.corpos!, cabecas = this.cabecas!;
    const n = Math.min(m.pessoas.length, corpos.instanceMatrix.count);
    const t = m.terreno;
    for (let i = 0; i < n; i++) {
      const p = m.pessoas[i];
      const x = p.px + (p.x - p.px) * alpha, z = p.pz + (p.z - p.pz) * alpha;
      const idade = m.idadeAnos(p);
      const esc = 0.45 + 0.55 * Math.min(1, idade / 16);
      const y = t.altura(x, z);
      if (p.estado === 'dormindo') {
        this.e.set(0, -p.direcao, Math.PI / 2);
        this.v.set(x, y + 0.35 * esc, z);
      } else {
        this.e.set(0, -p.direcao + Math.PI / 2, 0);
        this.v.set(x, y, z);
      }
      this.m4.compose(this.v, this.q.setFromEuler(this.e), this.s.set(esc, esc, esc));
      corpos.setMatrixAt(i, this.m4);
      cabecas.setMatrixAt(i, this.m4);
      corpos.setColorAt(i, this.corPessoa(p, idade));
    }
    corpos.count = n;
    cabecas.count = n;
    corpos.instanceMatrix.needsUpdate = true;
    cabecas.instanceMatrix.needsUpdate = true;
    if (corpos.instanceColor) corpos.instanceColor.needsUpdate = true;
  }

  private corPessoa(p: Pessoa, idade: number): THREE.Color {
    const c = this.cor;
    switch (this.modoCor) {
      case 'sexo': return c.set(p.sexo === 'M' ? 0x3d7bd9 : 0xd94f70);
      case 'idade': return c.setHSL(0.6 - Math.min(1, idade / 80) * 0.6, 0.75, 0.5);
      case 'fome': return c.setHSL(0.33 * (1 - p.fome / 100), 0.85, 0.5);
      case 'estado': return c.set(COR_ESTADO[p.estado] ?? 0xffffff);
      default: {
        const v = p.p[this.modoCor] / 100;
        return c.setHSL(0.66 * (1 - v), 0.8, 0.5); // azul = baixo, vermelho = alto
      }
    }
  }

  private atualizarAnimais(alpha: number): void {
    const m = this.mundo, t = m.terreno;
    const cm = this.coelhosMesh!, lm = this.lobosMesh!;
    let n = 0;
    for (const c of m.coelhos) {
      if (!c.vivo || n >= cm.instanceMatrix.count) continue;
      const x = c.px + (c.x - c.px) * alpha, z = c.pz + (c.z - c.pz) * alpha;
      this.m4.compose(this.v.set(x, t.altura(x, z), z), this.q.setFromEuler(this.e.set(0, -c.direcao + Math.PI / 2, 0)), this.s.set(1, 1, 1));
      cm.setMatrixAt(n++, this.m4);
    }
    cm.count = n;
    cm.instanceMatrix.needsUpdate = true;
    n = 0;
    for (const l of m.lobos) {
      if (!l.vivo || n >= lm.instanceMatrix.count) continue;
      const x = l.px + (l.x - l.px) * alpha, z = l.pz + (l.z - l.pz) * alpha;
      this.m4.compose(this.v.set(x, t.altura(x, z), z), this.q.setFromEuler(this.e.set(0, -l.direcao + Math.PI / 2, 0)), this.s.set(1, 1, 1));
      lm.setMatrixAt(n++, this.m4);
    }
    lm.count = n;
    lm.instanceMatrix.needsUpdate = true;
  }

  private atualizarCorArbustos(): void {
    const m = this.mundo, a = this.arbustosMesh;
    if (!a) return;
    const max = m.cfg.frutosMaxPorArbusto;
    const verde = new THREE.Color(0x3f8f3a), frutado = new THREE.Color(0xd8473a), seco = new THREE.Color(0x6b5a35);
    for (let i = 0; i < m.arbustoFrutos.length; i++) {
      if (m.arbustoQueimadoAte[i] > m.minuto) this.cor.copy(seco);
      else this.cor.copy(verde).lerp(frutado, Math.min(1, m.arbustoFrutos[i] / max) * 0.75);
      a.setColorAt(i, this.cor);
    }
    if (a.instanceColor) a.instanceColor.needsUpdate = true;
  }

  // =========================================================
  // CLIQUES
  // =========================================================
  /** Ponto do terreno embaixo do mouse. */
  pontoNoChao(clienteX: number, clienteY: number): THREE.Vector3 | null {
    if (!this.terrenoMesh) return null;
    const ndc = new THREE.Vector2((clienteX / window.innerWidth) * 2 - 1, -(clienteY / window.innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.intersectObject(this.terrenoMesh)[0];
    return hit ? hit.point : null;
  }

  /** Pessoa mais perto do ponto clicado. */
  pessoaPerto(ponto: THREE.Vector3, raio = 4): Pessoa | null {
    let melhor: Pessoa | null = null, dMin = raio * raio;
    for (const p of this.mundo.pessoas) {
      const d = (p.x - ponto.x) ** 2 + (p.z - ponto.z) ** 2;
      if (d < dMin) { dMin = d; melhor = p; }
    }
    return melhor;
  }

  focar(x: number, z: number): void {
    const alvo = this.controles.target;
    const dx = x - alvo.x, dz = z - alvo.z;
    alvo.set(x, this.mundo.terreno.altura(x, z), z);
    this.camera.position.x += dx;
    this.camera.position.z += dz;
  }

  // =========================================================
  // EFEITOS DOS PODERES
  // =========================================================
  efeitoMeteoro(x: number, z: number, raio: number, aoCair: () => void): void {
    const y = this.mundo.terreno.altura(x, z);
    const pedra = new THREE.Mesh(new THREE.IcosahedronGeometry(4, 0), new THREE.MeshBasicMaterial({ color: 0xff7a1a }));
    this.scene.add(pedra);
    const inicio = performance.now();
    let caiu = false;
    this.efeitos.push({
      obj: pedra, inicio, dur: 900,
      atualizar: (t) => {
        pedra.position.set(x + (1 - t) * 160, y + (1 - t) * 260, z - (1 - t) * 60);
        pedra.rotation.x += 0.2;
      },
    });
    setTimeout(() => {
      if (caiu) return;
      caiu = true;
      aoCair();
      const explosao = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true }));
      explosao.position.set(x, y, z);
      this.scene.add(explosao);
      this.efeitos.push({
        obj: explosao, inicio: performance.now(), dur: 1200,
        atualizar: (t) => {
          const r = raio * (0.3 + t * 1.6);
          explosao.scale.set(r, r * 0.6, r);
          (explosao.material as THREE.MeshBasicMaterial).opacity = 1 - t;
        },
      });
      this.queimarTerreno(x, z, raio);
    }, 900);
  }

  /** Escurece o chão onde o meteoro caiu (antes era um disco que flutuava nas encostas). */
  private queimarTerreno(x: number, z: number, raio: number): void {
    const geo = this.terrenoMesh?.geometry;
    if (!geo) return;
    const pos = geo.attributes.position, cor = geo.attributes.color;
    const queimado = new THREE.Color(0x2b2018), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const d = Math.hypot(pos.getX(i) - x, pos.getZ(i) - z);
      if (d > raio * 1.2) continue;
      const forca = d < raio ? 0.85 : 0.85 * (1 - (d - raio) / (raio * 0.2));
      c.setRGB(cor.getX(i), cor.getY(i), cor.getZ(i)).lerp(queimado, forca);
      cor.setXYZ(i, c.r, c.g, c.b);
    }
    cor.needsUpdate = true;
  }

  efeitoChuvaDeComida(x: number, z: number): void {
    const y = this.mundo.terreno.altura(x, z);
    const n = 160;
    const geo = new THREE.SphereGeometry(0.5, 6, 4);
    const frutas = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xe23b3b }), n);
    const rng = new Aleatorio(Math.floor(performance.now()));
    const pontos = Array.from({ length: n }, () => [x + rng.normal(0, 18), z + rng.normal(0, 18), rng.entre(0, 0.4)]);
    this.scene.add(frutas);
    this.efeitos.push({
      obj: frutas, inicio: performance.now(), dur: 1800,
      atualizar: (t) => {
        for (let i = 0; i < n; i++) {
          const [px, pz, atraso] = pontos[i];
          const tt = Math.max(0, Math.min(1, (t - atraso) / 0.6));
          this.m4.makeTranslation(px, y + 80 * (1 - tt) + 0.5, pz);
          frutas.setMatrixAt(i, this.m4);
        }
        frutas.instanceMatrix.needsUpdate = true;
      },
    });
  }
}

function corTerreno(h: number, ruido: number): THREE.Color {
  const c = new THREE.Color();
  if (h < 0.4) c.set(0xc9b27a); // fundo do mar raso / areia molhada
  else if (h < 1.8) c.set(0xe6d49a); // areia
  else if (h < 9) c.setHSL(0.27, 0.5, 0.42 + ruido * 0.06); // grama
  else if (h < 15) c.setHSL(0.28, 0.45, 0.32 + ruido * 0.05); // floresta escura
  else if (h < 21) c.setHSL(0.08, 0.12, 0.45 + ruido * 0.06); // pedra
  else c.set(0xf4f6f8); // neve
  return c;
}

function pintar(geo: THREE.BufferGeometry, cor: number): THREE.BufferGeometry {
  const c = new THREE.Color(cor);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
