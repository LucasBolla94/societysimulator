// ============================================================
// VISUAL 3D: a "câmera de TV" que filma a simulação.
// Só LÊ o estado do mundo. Nunca muda as regras.
//   cena.ts         → terreno, água, árvores, arbustos, luz, céu, efeitos, formato do vídeo
//   personagens.ts  → pessoas animadas
//   animaisVisual.ts→ vacas, ovelhas e cercados
//   rotulos.ts      → balões de fala, emoções, nomes
// ============================================================

import * as THREE from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Aleatorio } from '../simulacao/aleatorio';
import type { Pessoa } from '../simulacao/entidades';
import type { Mundo } from '../simulacao/mundo';
import { AnimaisVisual } from './animaisVisual';
import { Personagens, type ModoCor } from './personagens';
import { Rotulos } from './rotulos';
import { ConstrucoesVisual } from './construcoesVisual';
import { CidadeVisual } from './cidadeVisual';
import { posicaoVisual } from './posicao';
import { MADEIRA_MAX } from '../simulacao/recursos';

export type { ModoCor };
export type Formato = 'livre' | '16:9' | '9:16' | '1:1';

export class Cena {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controles: MapControls;
  private mundo!: Mundo;
  private terrenoMesh?: THREE.Mesh;
  private grupoMundo = new THREE.Group();
  private arbustosMesh?: THREE.InstancedMesh;
  private sol: THREE.DirectionalLight;
  private ceu: THREE.HemisphereLight;
  private efeitos: { obj: THREE.Object3D; inicio: number; dur: number; atualizar: (t: number) => void }[] = [];

  personagens?: Personagens;
  animais?: AnimaisVisual;
  construcoes?: ConstrucoesVisual;
  cidade?: CidadeVisual;
  mostrarPlacas = true;
  private arvoresMesh?: THREE.InstancedMesh;
  private tocosMesh?: THREE.InstancedMesh;
  private pedreirasMesh?: THREE.InstancedMesh;
  private ultimaArvore = 0;
  readonly rotulos = new Rotulos();
  private modoCorAtual: ModoCor = 'natural';
  get modoCor(): ModoCor { return this.modoCorAtual; }
  set modoCor(v: ModoCor) { this.modoCorAtual = v; if (this.personagens) this.personagens.modoCor = v; }

  selecionada: Pessoa | null = null;
  seguir = false;
  formato: Formato = 'livre';

  private anel: THREE.Mesh;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private cor = new THREE.Color();
  private raycaster = new THREE.Raycaster();
  private ultimaCorArbustos = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.localClippingEnabled = true; // obras "subindo" (corte por um plano)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 6000);
    this.controles = new MapControls(this.camera, canvas);
    this.controles.enableDamping = true;
    this.controles.maxPolarAngle = Math.PI * 0.47;
    this.controles.minDistance = 5;
    this.controles.screenSpacePanning = false;

    this.ceu = new THREE.HemisphereLight(0xcfe8ff, 0x5b7a3a, 1.2);
    this.sol = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.scene.add(this.ceu, this.sol, this.grupoMundo, this.rotulos.grupo);

    this.anel = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.09, 6, 28), new THREE.MeshBasicMaterial({ color: 0xffd23f }));
    this.anel.rotation.x = -Math.PI / 2;
    this.anel.visible = false;
    this.scene.add(this.anel);

    window.addEventListener('resize', () => this.definirFormato(this.formato));
    this.definirFormato('livre');
  }

  /** Ajusta a tela ao formato do vídeo (16:9 YouTube, 9:16 Shorts/TikTok, 1:1). */
  definirFormato(f: Formato): void {
    this.formato = f;
    const W = window.innerWidth, H = window.innerHeight;
    let w = W, h = H;
    if (f !== 'livre') {
      const [a, b] = f.split(':').map(Number);
      const ratio = a / b;
      if (W / H > ratio) { h = H; w = Math.round(H * ratio); } else { w = W; h = Math.round(W / ratio); }
    }
    this.renderer.setSize(w, h);
    const el = this.renderer.domElement;
    el.style.left = `${Math.round((W - w) / 2)}px`;
    el.style.top = `${Math.round((H - h) / 2)}px`;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Monta a cena para um mundo novo. */
  montar(mundo: Mundo): void {
    this.mundo = mundo;
    this.grupoMundo.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
    });
    this.grupoMundo.clear();
    this.personagens?.dispose();
    this.animais?.dispose();
    this.construcoes?.dispose();
    this.cidade?.dispose();
    this.cidade = undefined;
    this.rotulos.dispose();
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

    // ---------- árvores (fazem parte da simulação: são cortadas e voltam a crescer) ----------
    const tronco = new THREE.CylinderGeometry(0.35, 0.5, 2.5, 5).translate(0, 1.25, 0);
    const copa1 = new THREE.ConeGeometry(2.2, 3.6, 7).translate(0, 4.0, 0);
    const copa2 = new THREE.ConeGeometry(1.6, 2.8, 7).translate(0, 5.6, 0);
    pintar(tronco, 0x7a5232); pintar(copa1, 0x2f7d3a); pintar(copa2, 0x3a8c44);
    const arvoreGeo = mergeGeometries([tronco, copa1, copa2])!;
    const rec = mundo.recursos;
    const nArv = rec.arvoreX.length;
    this.arvoresMesh = new THREE.InstancedMesh(arvoreGeo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), Math.max(1, nArv));
    this.tocosMesh = new THREE.InstancedMesh(pintar(new THREE.CylinderGeometry(0.45, 0.55, 0.5, 6).translate(0, 0.25, 0), 0x7a5232), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), Math.max(1, nArv));
    for (let i = 0; i < nArv; i++) {
      this.cor.setHSL(0.3 + rng.entre(-0.05, 0.05), 0.5, rng.entre(0.75, 1.05));
      this.arvoresMesh.setColorAt(i, this.cor);
    }
    this.atualizarArvores();
    this.grupoMundo.add(this.arvoresMesh, this.tocosMesh);

    // ---------- pedreiras (de onde vem a pedra) ----------
    const nPed = rec.pedraX.length;
    const pedraGeo = mergeGeometries([
      pintar(new THREE.DodecahedronGeometry(1.4, 0).scale(1, 0.7, 1).translate(0, 0.5, 0), 0x99938b),
      pintar(new THREE.DodecahedronGeometry(0.9, 0).translate(1.3, 0.4, 0.6), 0x8a847c),
      pintar(new THREE.DodecahedronGeometry(0.7, 0).translate(-1.1, 0.3, 0.8), 0xa29c94),
    ])!;
    this.pedreirasMesh = new THREE.InstancedMesh(pedraGeo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), Math.max(1, nPed));
    this.grupoMundo.add(this.pedreirasMesh);
    // barreiros: manchas de barro na beira da água
    const barroMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(2.2, 9).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x7a5a3c }), Math.max(1, rec.barroX.length));
    for (let i = 0; i < rec.barroX.length; i++) {
      const x = rec.barroX[i], z = rec.barroZ[i];
      this.m4.compose(this.v.set(x, t.altura(x, z) + 0.08, z), this.q.identity(), this.s.set(1, 1, 1));
      barroMesh.setMatrixAt(i, this.m4);
    }
    this.grupoMundo.add(barroMesh);

    // ---------- pedrinhas (decoração) ----------
    const pedras = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.5, 0), new THREE.MeshLambertMaterial({ color: 0x9a948c, flatShading: true }), Math.round(nArv / 4));
    for (let i = 0; i < pedras.count; i++) {
      const [x, z] = t.pontoEmTerra(rng);
      const esc = rng.entre(0.4, 1.6);
      this.m4.compose(this.v.set(x, t.altura(x, z), z), this.q.setFromEuler(this.e.set(rng.num(), rng.num() * 6, 0)), this.s.set(esc, esc * 0.7, esc));
      pedras.setMatrixAt(i, this.m4);
    }
    this.grupoMundo.add(pedras);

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

    // ---------- pessoas e animais ----------
    this.personagens = new Personagens(Math.max(mundo.cfg.populacaoInicial * 2, 3000));
    this.personagens.modoCor = this.modoCorAtual;
    this.animais = new AnimaisVisual(Math.max(1000, mundo.cfg.animaisMax + 500));
    this.construcoes = new ConstrucoesVisual();
    mundo.mudouConstrucoes = true;
    this.grupoMundo.add(this.personagens.grupo, this.animais.grupo, this.construcoes.grupo);

    if (mundo.cidade) {
      // modo Cidade: ruas, prédios, carros…
      this.cidade = new CidadeVisual(mundo);
      this.grupoMundo.add(this.cidade.grupo);
      const L = mundo.cidade.L;
      this.controles.target.set(0, t.altura(0, 0), 0);
      this.camera.position.set(L * 0.35, t.altura(0, 0) + L * 0.55, L * 0.75);
    } else {
      // câmera perto do primeiro povo
      const p0 = mundo.pessoas[0];
      const cx = p0 ? p0.x : 0, cz = p0 ? p0.z : 0;
      this.controles.target.set(cx, t.altura(cx, cz), cz);
      this.camera.position.set(cx + 30, t.altura(cx, cz) + 35, cz + 45);
    }
    this.controles.maxDistance = tam * 1.4;
    this.scene.fog = new THREE.Fog(0x9fd0f0, tam * 0.9, tam * 2.6);
  }

  // =========================================================
  // DESENHAR UM QUADRO
  // =========================================================
  /** minPorSeg: minutos do jogo por segundo real na velocidade atual (0 = pausado). */
  desenhar(alpha: number, agora: number, minPorSeg = 12): void {
    const m = this.mundo;
    if (!m) return;
    this.cicloDia();
    this.personagens!.atualizar(m, alpha, agora, minPorSeg);
    this.animais!.atualizar(m, alpha, agora);
    this.construcoes!.atualizar(m, agora);
    this.cidade?.atualizar(m, alpha, agora, this.camera, this.mostrarPlacas);
    if (agora - this.ultimaArvore > 1500) { this.ultimaArvore = agora; this.atualizarArvores(); }
    this.rotulos.atualizar(m, this.camera, alpha, this.selecionada);
    if (agora - this.ultimaCorArbustos > 400) { this.atualizarCorArbustos(); this.ultimaCorArbustos = agora; }

    const sel = this.selecionada;
    if (sel && sel.saude !== -999) {
      const [x, z] = posicaoVisual(sel, alpha);
      this.anel.visible = true;
      this.anel.position.set(x, m.terreno.altura(x, z) + 0.12, z);
      if (this.seguir) {
        const alvo = this.controles.target;
        const dx = x - alvo.x, dz = z - alvo.z;
        alvo.x += dx * 0.15; alvo.z += dz * 0.15; alvo.y = m.terreno.altura(x, z) + 1;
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
    const sol = Math.max(0, Math.sin(((h - 6) / 12) * Math.PI));
    const noite = 1 - Math.min(1, sol * 5);
    this.sol.intensity = 0.35 + sol * 2.0;
    this.ceu.intensity = 0.8 + sol * 0.55; // noite com luz de lua (para dar para filmar)
    const ang = ((h - 6) / 12) * Math.PI;
    const tam = this.mundo.terreno.tamanho;
    this.sol.position.set(Math.cos(ang) * tam, Math.max(80, Math.sin(ang) * tam), tam * 0.3);
    const dia = new THREE.Color(0x9fd0f0), noiteC = new THREE.Color(0x1a2647), tarde = new THREE.Color(0xf2a56b);
    const fimTarde = h > 16 && h < 20 ? 1 - Math.abs(h - 18.5) / 2.5 : h > 5 && h < 8 ? 1 - Math.abs(h - 6.5) / 1.5 : 0;
    const c = dia.clone().lerp(noiteC, noite).lerp(tarde, Math.max(0, fimTarde) * 0.45);
    this.scene.background = c;
    (this.scene.fog as THREE.Fog).color.copy(c);
  }

  /** Árvores crescem com a madeira que têm; cortadas viram toco. Pedreiras diminuem. */
  private atualizarArvores(): void {
    const m = this.mundo, rec = m.recursos, t = m.terreno;
    const A = this.arvoresMesh, T = this.tocosMesh, P = this.pedreirasMesh;
    if (!A || !T || !P) return;
    let nt = 0;
    for (let i = 0; i < rec.arvoreX.length; i++) {
      const x = rec.arvoreX[i], z = rec.arvoreZ[i];
      const mad = rec.arvoreMadeira[i];
      const esc = mad < 2 ? 0 : 0.35 + (mad / MADEIRA_MAX) * 0.85;
      const rot = (i * 2.399) % 6.28;
      this.m4.compose(this.v.set(x, t.altura(x, z) - 0.2, z), this.q.setFromEuler(this.e.set(0, rot, 0)), this.s.set(esc, esc * (0.9 + (i % 5) * 0.08), esc));
      A.setMatrixAt(i, this.m4);
      if (mad < MADEIRA_MAX * 0.6) {
        this.m4.compose(this.v.set(x, t.altura(x, z) - 0.1, z), this.q.identity(), this.s.set(1, 1, 1));
        T.setMatrixAt(nt++, this.m4);
      }
    }
    A.instanceMatrix.needsUpdate = true;
    T.count = nt;
    T.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < rec.pedraX.length; i++) {
      const x = rec.pedraX[i], z = rec.pedraZ[i];
      const esc = 0.3 + (rec.pedraQtd[i] / m.cfg.pedraPorPedreira) * 0.9;
      this.m4.compose(this.v.set(x, t.altura(x, z) - 0.2, z), this.q.setFromEuler(this.e.set(0, i, 0)), this.s.set(esc, esc, esc));
      P.setMatrixAt(i, this.m4);
    }
    P.instanceMatrix.needsUpdate = true;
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
  pontoNoChao(clienteX: number, clienteY: number): THREE.Vector3 | null {
    if (!this.terrenoMesh) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clienteX - r.left) / r.width) * 2 - 1, -((clienteY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.intersectObject(this.terrenoMesh)[0];
    return hit ? hit.point : null;
  }

  pessoaPerto(ponto: THREE.Vector3, raio = 3): Pessoa | null {
    let melhor: Pessoa | null = null, dMin = raio * raio;
    for (const p of this.mundo.pessoas) {
      if (p.emCasa && this.mundo.cidade) continue; // dentro de um prédio: clica no prédio para ver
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

  /** Aproxima a câmera de alguém (para filmar). */
  aproximar(x: number, z: number, distancia = 18): void {
    const y = this.mundo.terreno.altura(x, z);
    this.controles.target.set(x, y + 1, z);
    const dir = this.camera.position.clone().sub(this.controles.target).setY(0).normalize();
    if (!isFinite(dir.x)) dir.set(0, 0, 1);
    this.camera.position.set(x + dir.x * distancia, y + distancia * 0.7, z + dir.z * distancia);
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
