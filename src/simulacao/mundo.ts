// ============================================================
// O MUNDO: o "cérebro" da simulação.
// Não sabe que existe gráfico 3D. Só números e regras.
// Cada chamada de passo() avança 1 tick = 10 minutos do jogo.
// ============================================================

import { Aleatorio, limitar } from './aleatorio';
import {
  Config,
  MINUTOS_POR_DIA,
  MINUTOS_POR_TICK,
  TICKS_POR_DIA,
  type Personalidade,
} from './config';
import type { Coelho, Lobo, Pessoa } from './entidades';
import { TRACOS } from './entidades';
import { Grade } from './grade';
import { gerarNome } from './nomes';
import { Terreno } from './terreno';

export interface RegistroDia {
  dia: number;
  populacao: number;
  coelhos: number;
  lobos: number;
  nascimentos: number;
  mortes: number;
  fomeMedia: number;
  felicidadeMedia: number;
  idadeMedia: number;
  casais: number;
  frutos: number;
  personalidade: Personalidade;
}

export interface Evento {
  minuto: number;
  texto: string;
  tipo: 'marco' | 'poder' | 'natureza' | 'pessoa';
}

export type CausaMorte = 'velhice' | 'fome' | 'lobo' | 'meteoro' | 'doenca' | 'cansaco';

const VEL_PESSOA = 0.3; // unidades por minuto
const VEL_COELHO = 0.22;
const VEL_LOBO = 0.42;
const RAIO_COMER = 1.6;

export class Mundo {
  readonly cfg: Config;
  readonly rng: Aleatorio;
  readonly terreno: Terreno;

  minuto = 6 * 60; // começa no dia 1 às 06:00
  tick = 0;

  pessoas: Pessoa[] = [];
  coelhos: Coelho[] = [];
  lobos: Lobo[] = [];
  private porId = new Map<number, Pessoa>();
  private proximoId = 1;

  // arbustos (fixos): posição + frutos
  readonly arbustoX: Float32Array;
  readonly arbustoZ: Float32Array;
  readonly arbustoFrutos: Float32Array;
  readonly arbustoQueimadoAte: Float32Array;

  private gradePessoas: Grade;
  private gradeCoelhos: Grade;
  private gradeLobos: Grade;
  private gradeArbustos: Grade;

  historico: RegistroDia[] = [];
  eventos: Evento[] = [];
  /** Avisa o visual quando algo acontece (ex.: meteoro). */
  ouvintes: ((e: Evento) => void)[] = [];

  // contadores do dia
  private nascHoje = 0;
  private mortesHoje = 0;
  totalNascimentos = 0;
  totalMortes = 0;
  mortesPorCausa: Record<CausaMorte, number> = { velhice: 0, fome: 0, lobo: 0, meteoro: 0, doenca: 0, cansaco: 0 };
  private marcos = new Set<string>();
  maiorGeracao = 1;
  private mudouPessoas = true;
  private mudouAnimais = true;
  private houveMortes = false;
  coelhosCacados = 0;

  constructor(cfg: Config) {
    this.cfg = cfg;
    this.rng = new Aleatorio(cfg.seed);
    this.terreno = new Terreno(cfg.tamanhoMapa, cfg.seed);
    const celula = 12;
    this.gradePessoas = new Grade(cfg.tamanhoMapa, celula);
    this.gradeCoelhos = new Grade(cfg.tamanhoMapa, celula);
    this.gradeLobos = new Grade(cfg.tamanhoMapa, celula);
    this.gradeArbustos = new Grade(cfg.tamanhoMapa, celula);

    // ---- arbustos ----
    const n = cfg.arbustos;
    this.arbustoX = new Float32Array(n);
    this.arbustoZ = new Float32Array(n);
    this.arbustoFrutos = new Float32Array(n);
    this.arbustoQueimadoAte = new Float32Array(n);
    // arbustos aparecem em manchas (bosques), como na natureza
    const manchas: [number, number][] = [];
    for (let i = 0; i < Math.max(8, Math.round(n / 120)); i++) manchas.push(this.terreno.pontoEmTerra(this.rng));
    for (let i = 0; i < n; i++) {
      const [mx, mz] = this.rng.chance(0.75) ? this.rng.escolher(manchas) : this.terreno.pontoEmTerra(this.rng);
      const [x, z] = this.rng.chance(0.75) ? this.terreno.pontoPerto(this.rng, mx, mz, 22) : [mx, mz];
      this.arbustoX[i] = x;
      this.arbustoZ[i] = z;
      this.arbustoFrutos[i] = this.rng.entre(2, cfg.frutosMaxPorArbusto);
    }
    this.gradeArbustos.reconstruir(n, (i) => this.arbustoX[i], (i) => this.arbustoZ[i]);

    this.criarPopulacaoInicial();
    for (let i = 0; i < cfg.coelhosIniciais; i++) {
      const [x, z] = this.terreno.pontoEmTerra(this.rng);
      this.coelhos.push(this.novoCoelho(x, z, this.minuto - this.rng.entre(0, 2 * 365) * MINUTOS_POR_DIA));
    }
    for (let i = 0; i < cfg.lobosIniciais; i++) {
      const [x, z] = this.terreno.pontoEmTerra(this.rng);
      this.lobos.push(this.novoLobo(x, z, this.minuto - this.rng.entre(0, 6 * 365) * MINUTOS_POR_DIA));
    }
    this.reconstruirGrades();
    this.registrarDia();
    this.evento(`O mundo começou com ${this.pessoas.length} pessoas em ${cfg.gruposIniciais} grupos.`, 'marco');
  }

  // =========================================================
  // TEMPO
  // =========================================================
  get dia(): number {
    return Math.floor(this.minuto / MINUTOS_POR_DIA);
  }
  get ano(): number {
    return Math.floor(this.dia / this.cfg.diasPorAno) + 1;
  }
  get diaDoAno(): number {
    return (this.dia % this.cfg.diasPorAno) + 1;
  }
  get hora(): number {
    return (this.minuto % MINUTOS_POR_DIA) / 60;
  }
  get ehNoite(): boolean {
    const h = this.hora;
    return h >= 21 || h < 6;
  }
  idadeAnos(p: { nascimento: number }): number {
    return (this.minuto - p.nascimento) / MINUTOS_POR_DIA / this.cfg.diasPorAno;
  }
  pessoa(id: number): Pessoa | undefined {
    return this.porId.get(id);
  }

  // =========================================================
  // CRIAÇÃO
  // =========================================================
  private criarPopulacaoInicial(): void {
    const c = this.cfg;
    const centros: [number, number][] = [];
    for (let g = 0; g < c.gruposIniciais; g++) centros.push(this.terreno.pontoEmTerra(this.rng));
    const solteiros: Pessoa[] = [];
    for (let i = 0; i < c.populacaoInicial; i++) {
      const [cx, cz] = centros[i % centros.length];
      const [x, z] = this.terreno.pontoPerto(this.rng, cx, cz, 15);
      // idades: mais jovens que velhos
      const idade = Math.min(70, Math.abs(this.rng.normal(0, 24)));
      const sexo = this.rng.chance(0.5) ? 'M' : 'F';
      const p: Personalidade = {} as Personalidade;
      for (const t of TRACOS) p[t] = limitar(this.rng.normal(c.personalidadeMedia[t], c.personalidadeVariacao), 0, 100);
      const pessoa = this.novaPessoa(x, z, sexo, p, this.rng.normal(1, 0.08), this.minuto - idade * c.diasPorAno * MINUTOS_POR_DIA, 1);
      pessoa.fome = this.rng.entre(10, 40);
      if (idade >= c.idadeAdulta) solteiros.push(pessoa);
    }
    // metade dos adultos já começa em casal, dentro do mesmo grupo
    for (let i = 0; i + 1 < solteiros.length; i += 2) {
      const a = solteiros[i];
      const b = solteiros[i + 1];
      if (a.sexo !== b.sexo && this.rng.chance(0.7)) this.unir(a, b, false);
    }
  }

  private novaPessoa(x: number, z: number, sexo: 'M' | 'F', p: Personalidade, genVel: number, nascimento: number, geracao: number): Pessoa {
    const pessoa: Pessoa = {
      id: this.proximoId++,
      nome: gerarNome(this.rng, sexo),
      sexo,
      nascimento,
      geracao,
      x, z, px: x, pz: z,
      direcao: this.rng.entre(0, Math.PI * 2),
      alvoX: x, alvoZ: z,
      estado: 'vagando',
      timer: this.rng.inteiro(0, 6),
      alvoArbusto: -1,
      alvoCoelho: null,
      lugarComidaX: -1e9, lugarComidaZ: -1e9,
      fome: 20, energia: this.rng.entre(60, 100), saude: 100, social: 70,
      p,
      genVelocidade: limitar(genVel, 0.6, 1.5),
      comida: 0,
      paiId: 0, maeId: 0, parceiroId: 0,
      gravidaDesde: -1, paiDoBebe: 0, ultimoParto: -1e12, filhos: 0,
      memorias: [],
    };
    this.pessoas.push(pessoa);
    this.porId.set(pessoa.id, pessoa);
    return pessoa;
  }

  private novoCoelho(x: number, z: number, nascimento: number): Coelho {
    return { id: this.proximoId++, x, z, px: x, pz: z, direcao: this.rng.entre(0, 6.28), nascimento, vivo: true };
  }
  private novoLobo(x: number, z: number, nascimento: number): Lobo {
    return { id: this.proximoId++, x, z, px: x, pz: z, direcao: this.rng.entre(0, 6.28), nascimento, fome: this.rng.entre(10, 50), saude: 100, vivo: true };
  }

  lembrar(p: Pessoa, texto: string): void {
    p.memorias.push({ minuto: this.minuto, texto });
    if (p.memorias.length > 8) p.memorias.shift();
  }

  evento(texto: string, tipo: Evento['tipo']): void {
    const e = { minuto: this.minuto, texto, tipo };
    this.eventos.push(e);
    if (this.eventos.length > 400) this.eventos.shift();
    for (const f of this.ouvintes) f(e);
  }

  private marco(chave: string, texto: string): void {
    if (this.marcos.has(chave)) return;
    this.marcos.add(chave);
    this.evento(texto, 'marco');
  }

  // =========================================================
  // PASSO: avança 10 minutos
  // =========================================================
  passo(): void {
    this.tick++;
    this.minuto += MINUTOS_POR_TICK;

    for (const p of this.pessoas) { p.px = p.x; p.pz = p.z; }
    for (const l of this.lobos) { l.px = l.x; l.pz = l.z; }

    if (this.tick % 6 === 0) this.crescerFrutos(6);
    this.reconstruirGrades();
    for (const p of this.pessoas) this.atualizarPessoa(p);
    this.atualizarLobos();
    this.atualizarCoelhos();

    if (this.minuto % MINUTOS_POR_DIA === 0) this.novoDia();
    this.limparMortos();
  }

  private reconstruirGrades(): void {
    const ps = this.pessoas, cs = this.coelhos, ls = this.lobos;
    if (this.tick % 2 === 0 || this.mudouPessoas) this.gradePessoas.reconstruir(ps.length, (i) => ps[i].x, (i) => ps[i].z);
    if (this.tick % 3 === 0 || this.mudouAnimais) this.gradeCoelhos.reconstruir(cs.length, (i) => cs[i].x, (i) => cs[i].z);
    this.gradeLobos.reconstruir(ls.length, (i) => ls[i].x, (i) => ls[i].z);
    this.mudouPessoas = false;
    this.mudouAnimais = false;
  }

  private crescerFrutos(ticks: number): void {
    const ganho = (this.cfg.frutosPorDia / TICKS_POR_DIA) * ticks;
    const max = this.cfg.frutosMaxPorArbusto;
    const f = this.arbustoFrutos;
    for (let i = 0; i < f.length; i++) {
      if (f[i] < max && this.arbustoQueimadoAte[i] < this.minuto) f[i] = Math.min(max, f[i] + ganho);
    }
  }

  // =========================================================
  // PESSOAS: como cada uma decide e age
  // =========================================================
  private atualizarPessoa(p: Pessoa): void {
    const c = this.cfg;
    const horas = MINUTOS_POR_TICK / 60;
    const idade = this.idadeAnos(p);
    const crianca = idade < 12;

    // ---- 1. corpo ----
    p.fome = Math.min(100, p.fome + (c.fomePorDia / TICKS_POR_DIA) * (crianca ? 0.6 : 1));
    if (p.estado === 'dormindo') p.energia = Math.min(100, p.energia + c.energiaRecuperadaPorHora * horas);
    else p.energia = Math.max(0, p.energia - c.energiaGastaPorHora * horas * (p.estado === 'cacando' ? 1.6 : 1));

    if (p.fome >= 100) p.saude -= 0.3;
    else if (p.energia <= 0) p.saude -= 0.08;
    else if (p.fome < 60) p.saude = Math.min(100, p.saude + 0.08);
    if (p.saude <= 0) {
      this.morrer(p, p.fome >= 100 ? 'fome' : 'cansaco');
      return;
    }

    // comer o que carrega, se estiver com fome
    if (p.comida > 0 && p.fome > 45) {
      p.comida--;
      p.fome = Math.max(0, p.fome - c.saciedadeFruta);
    }

    // ---- 2. perigo: lobo por perto? (todos checam sempre) ----
    if (this.lobos.length > 0 && p.estado !== 'dormindo') {
      const raioMedo = 7 + p.p.instabilidade / 12;
      let lx = 0, lz = 0, achou = false;
      this.gradeLobos.vizinhos(p.x, p.z, raioMedo, (k) => {
        const l = this.lobos[k];
        if ((l.x - p.x) ** 2 + (l.z - p.z) ** 2 < raioMedo * raioMedo) { lx = l.x; lz = l.z; achou = true; return true; }
      });
      if (achou) {
        const dx = p.x - lx, dz = p.z - lz;
        const d = Math.hypot(dx, dz) || 1;
        p.estado = 'fugindo';
        p.alvoX = p.x + (dx / d) * 25;
        p.alvoZ = p.z + (dz / d) * 25;
        p.timer = 3;
      }
    }

    // ---- 3. decidir (Utility AI: a ação com a maior "nota" vence) ----
    p.timer--;
    if (p.timer <= 0) this.decidir(p, idade);

    // ---- 4. agir ----
    switch (p.estado) {
      case 'dormindo':
        if (p.energia >= 100 || (!this.ehNoite && p.energia > 75)) { p.estado = 'vagando'; p.timer = 0; }
        break;
      case 'indo-comer':
      case 'comendo':
        this.agirComer(p);
        break;
      case 'cacando':
        this.agirCacar(p);
        break;
      case 'seguindo-mae': {
        const mae = this.porId.get(p.maeId);
        if (mae) { p.alvoX = mae.x + 2; p.alvoZ = mae.z + 1; }
        this.mover(p, VEL_PESSOA * p.genVelocidade);
        break;
      }
      default:
        this.mover(p, VEL_PESSOA * p.genVelocidade * (p.estado === 'fugindo' ? 1.6 : 0.7));
    }

    // ---- 5. vida social ----
    if ((this.tick + p.id) % 12 === 0) this.vidaSocial(p, idade);
  }

  private decidir(p: Pessoa, idade: number): void {
    const t = p.p;
    p.timer = 4 + this.rng.inteiro(0, 4);
    if (p.estado === 'fugindo') p.estado = 'vagando';
    if (p.estado === 'dormindo') return;

    const noite = this.ehNoite;
    const notaDormir = (100 - p.energia) * (noite ? 1.6 : 0.5) + (p.energia < 12 ? 200 : 0);
    const notaComer = p.fome * 1.3 - (p.comida > 0 ? 25 : 0);
    const notaSocial = (100 - p.social) * (0.3 + t.extroversao / 100);
    const notaVagar = 18 + t.abertura / 6;

    const melhor = Math.max(notaDormir, notaComer, notaSocial, notaVagar);

    if (melhor === notaDormir && notaDormir > 40) {
      p.estado = 'dormindo';
      return;
    }
    if (melhor === notaComer && p.fome > 25) {
      if (p.estado === 'indo-comer' || p.estado === 'comendo' || p.estado === 'cacando') return; // já está indo
      if (this.procurarArbusto(p)) { p.estado = 'indo-comer'; return; }
      if (p.fome > 55 && this.procurarCoelho(p)) { p.estado = 'cacando'; return; }
      // com muita fome, procura bem mais longe
      if (p.fome > 70 && this.procurarArbusto(p, 160)) { p.estado = 'indo-comer'; return; }
      // lembra de onde comeu da última vez? vai para lá
      if (p.lugarComidaX > -1e8 && (p.lugarComidaX - p.x) ** 2 + (p.lugarComidaZ - p.z) ** 2 > 100) {
        p.alvoX = p.lugarComidaX; p.alvoZ = p.lugarComidaZ;
        p.estado = 'vagando';
        p.timer = 12;
        return;
      }
      // não achou nada: explora mais longe (curiosos vão mais longe)
      this.vagar(p, 50 + t.abertura);
      return;
    }
    if (p.estado === 'indo-comer' || p.estado === 'comendo' || p.estado === 'cacando') return;
    // crianças pequenas seguem a mãe
    if (idade < 6 && this.porId.has(p.maeId)) { p.estado = 'seguindo-mae'; return; }
    if (melhor === notaSocial) {
      // vai até alguém por perto (ou até o parceiro)
      const par = this.porId.get(p.parceiroId);
      if (par && this.rng.chance(0.6)) { p.alvoX = par.x + 1.5; p.alvoZ = par.z; }
      else this.vagar(p, 10);
      p.estado = 'socializando';
      return;
    }
    p.estado = 'vagando';
    const par = this.porId.get(p.parceiroId);
    if (par && this.rng.chance(0.4)) { p.alvoX = par.x + this.rng.entre(-4, 4); p.alvoZ = par.z + this.rng.entre(-4, 4); }
    else this.vagar(p, 12 + t.abertura / 3);
  }

  private vagar(p: Pessoa, raio: number): void {
    for (let i = 0; i < 6; i++) {
      const a = this.rng.entre(0, Math.PI * 2);
      const r = this.rng.entre(raio * 0.3, raio);
      const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      if (this.terreno.ehTerra(x, z)) { p.alvoX = x; p.alvoZ = z; return; }
    }
    p.alvoX = p.x; p.alvoZ = p.z;
  }

  private procurarArbusto(p: Pessoa, raioExtra = 0): boolean {
    const raio = raioExtra || 35 + p.p.abertura * 0.4;
    let melhor = -1, melhorD = raio * raio;
    this.gradeArbustos.vizinhos(p.x, p.z, raio, (k) => {
      if (this.arbustoFrutos[k] < 1) return;
      const d = (this.arbustoX[k] - p.x) ** 2 + (this.arbustoZ[k] - p.z) ** 2;
      if (d < melhorD) { melhorD = d; melhor = k; }
    });
    p.alvoArbusto = melhor;
    if (melhor >= 0) { p.alvoX = this.arbustoX[melhor]; p.alvoZ = this.arbustoZ[melhor]; }
    return melhor >= 0;
  }

  private procurarCoelho(p: Pessoa): boolean {
    const raio = 30;
    let melhor = -1, melhorD = raio * raio;
    this.gradeCoelhos.vizinhos(p.x, p.z, raio, (k) => {
      const c = this.coelhos[k];
      if (!c.vivo) return;
      const d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2;
      if (d < melhorD) { melhorD = d; melhor = k; }
    });
    p.alvoCoelho = melhor >= 0 ? this.coelhos[melhor] : null;
    return melhor >= 0;
  }

  private agirComer(p: Pessoa): void {
    const k = p.alvoArbusto;
    if (k < 0 || this.arbustoFrutos[k] < 1) {
      // alguém comeu antes: procura outro
      if (!this.procurarArbusto(p)) { p.estado = 'vagando'; p.timer = 0; }
      return;
    }
    const chegou = this.mover(p, VEL_PESSOA * p.genVelocidade);
    if (!chegou && (p.x - p.alvoX) ** 2 + (p.z - p.alvoZ) ** 2 > RAIO_COMER * RAIO_COMER) return;
    p.estado = 'comendo';
    p.lugarComidaX = this.arbustoX[k];
    p.lugarComidaZ = this.arbustoZ[k];
    // come até 2 frutas por tick
    for (let i = 0; i < 2 && this.arbustoFrutos[k] >= 1 && p.fome > 12; i++) {
      this.arbustoFrutos[k] -= 1;
      p.fome = Math.max(0, p.fome - this.cfg.saciedadeFruta);
    }
    if (p.fome <= 12 || this.arbustoFrutos[k] < 1) {
      // pessoas responsáveis guardam comida para depois
      const guardar = Math.floor(p.p.responsabilidade / 25);
      while (p.comida < guardar && this.arbustoFrutos[k] >= 1) { this.arbustoFrutos[k] -= 1; p.comida++; }
      p.estado = 'vagando';
      p.timer = 0;
      p.alvoArbusto = -1;
    }
  }

  private agirCacar(p: Pessoa): void {
    const alvo = p.alvoCoelho;
    if (!alvo || !alvo.vivo) { p.estado = 'vagando'; p.timer = 0; return; }
    p.alvoX = alvo.x; p.alvoZ = alvo.z;
    this.mover(p, VEL_PESSOA * p.genVelocidade * 1.25);
    if ((p.x - alvo.x) ** 2 + (p.z - alvo.z) ** 2 < 2.5 && this.rng.chance(0.2)) {
      alvo.vivo = false;
      this.coelhosCacados++;
      p.fome = Math.max(0, p.fome - this.cfg.saciedadeCarne);
      p.estado = 'vagando';
      p.timer = 0;
      this.marco('primeira-caca', `${p.nome} caçou um coelho pela primeira vez na história.`);
    }
  }

  private vidaSocial(p: Pessoa, idade: number): void {
    const raio = 6;
    let perto = 0;
    let faminto: Pessoa | undefined;
    let candidato: Pessoa | undefined;
    const adulto = idade >= this.cfg.idadeAdulta;
    const solteiro = adulto && !this.porId.has(p.parceiroId);
    this.gradePessoas.vizinhos(p.x, p.z, raio, (k) => {
      const o = this.pessoas[k];
      if (o === p) return;
      if ((o.x - p.x) ** 2 + (o.z - p.z) ** 2 > raio * raio) return;
      if (++perto > 14) return true; // já basta: evita lentidão em multidões
      if (o.fome > 70 && (!faminto || o.fome > faminto.fome)) faminto = o;
      if (solteiro && !candidato && o.sexo !== p.sexo && !this.porId.has(o.parceiroId)) {
        const io = this.idadeAnos(o);
        if (io >= this.cfg.idadeAdulta && Math.abs(io - idade) < 15) candidato = o;
      }
    });

    // necessidade social: extrovertidos precisam de mais gente por perto
    const precisa = 1 + p.p.extroversao / 25;
    p.social = limitar(p.social + (perto >= precisa ? 12 : -6 * (0.5 + p.p.extroversao / 100)), 0, 100);

    // generosidade: pessoas amáveis dividem comida com quem está com fome
    if (faminto && p.comida > 0 && p.fome < 60 && this.rng.chance(p.p.amabilidade / 100)) {
      p.comida--;
      faminto.fome = Math.max(0, faminto.fome - this.cfg.saciedadeFruta);
      this.lembrar(faminto, `Recebeu comida de ${p.nome}`);
      this.marco('primeira-partilha', `${p.nome} dividiu comida com ${faminto.nome}: o primeiro gesto de generosidade registrado.`);
    }

    // formar casal: depende de extroversão e de personalidades compatíveis
    if (candidato && (this.tick / 12) % 2 < 1) {
      const o = candidato;
      const compat = 1 - Math.abs(p.p.amabilidade - o.p.amabilidade) / 150 - Math.abs(p.p.abertura - o.p.abertura) / 300;
      const chance = 0.06 * ((p.p.extroversao + o.p.extroversao) / 100) * Math.max(0.1, compat);
      if (this.rng.chance(chance)) this.unir(p, o, true);
    }
  }

  private unir(a: Pessoa, b: Pessoa, registrar: boolean): void {
    a.parceiroId = b.id;
    b.parceiroId = a.id;
    if (registrar) {
      this.lembrar(a, `Formou casal com ${b.nome}`);
      this.lembrar(b, `Formou casal com ${a.nome}`);
    }
  }

  /** Move em direção ao alvo. Devolve true se chegou. Desvia da água. */
  private mover(e: { x: number; z: number; alvoX: number; alvoZ: number; direcao: number }, velocidade: number): boolean {
    const dx = e.alvoX - e.x, dz = e.alvoZ - e.z;
    const d = Math.hypot(dx, dz);
    const passo = velocidade * MINUTOS_POR_TICK;
    if (d <= passo) {
      if (this.terreno.ehTerra(e.alvoX, e.alvoZ)) { e.x = e.alvoX; e.z = e.alvoZ; }
      return true;
    }
    const ang = Math.atan2(dz, dx);
    for (const desvio of [0, 0.6, -0.6, 1.3, -1.3]) {
      const a = ang + desvio;
      const nx = e.x + Math.cos(a) * passo, nz = e.z + Math.sin(a) * passo;
      if (this.terreno.ehTerra(nx, nz)) {
        e.x = nx; e.z = nz; e.direcao = a;
        return false;
      }
    }
    e.alvoX = e.x; e.alvoZ = e.z; // preso: desiste do alvo
    return true;
  }

  private morrer(p: Pessoa, causa: CausaMorte): void {
    if (p.saude === -999) return;
    p.saude = -999; // marca como morta (removida no fim do tick)
    this.houveMortes = true;
    this.mortesHoje++;
    this.totalMortes++;
    this.mortesPorCausa[causa]++;
    const par = this.porId.get(p.parceiroId);
    if (par && par.parceiroId === p.id) {
      par.parceiroId = 0;
      this.lembrar(par, `Perdeu ${p.nome} (${textoCausa(causa)})`);
    }
    this.porId.delete(p.id);
    if (causa === 'fome') this.marco('primeira-fome', `${p.nome} foi a primeira pessoa a morrer de fome.`);
    if (causa === 'lobo') this.marco('primeiro-lobo', `${p.nome} foi a primeira vítima de um lobo.`);
  }

  // =========================================================
  // ANIMAIS
  // =========================================================
  private atualizarCoelhos(): void {
    for (const c of this.coelhos) {
      if (!c.vivo || (this.tick + c.id) % 3 !== 0) continue; // coelhos pensam a cada 30 min
      c.px = c.x; c.pz = c.z;
      if (this.rng.chance(0.4)) {
        const a = this.rng.entre(0, Math.PI * 2);
        const nx = c.x + Math.cos(a) * VEL_COELHO * MINUTOS_POR_TICK;
        const nz = c.z + Math.sin(a) * VEL_COELHO * MINUTOS_POR_TICK;
        if (this.terreno.ehTerra(nx, nz)) { c.x = nx; c.z = nz; c.direcao = a; }
      }
    }
  }

  private atualizarLobos(): void {
    const c = this.cfg;
    for (const l of this.lobos) {
      if (!l.vivo) continue;
      l.fome = Math.min(100, l.fome + 22 / TICKS_POR_DIA);
      if (l.fome >= 100) { l.saude -= 0.4; if (l.saude <= 0) { l.vivo = false; continue; } }
      else l.saude = Math.min(100, l.saude + 0.1);
      if (this.ehNoite && l.fome < 50) continue; // dorme

      if (l.fome > 50) {
        // caça o coelho mais perto
        let alvo: Coelho | undefined, dMin = 60 * 60;
        this.gradeCoelhos.vizinhos(l.x, l.z, 60, (k) => {
          const co = this.coelhos[k];
          if (!co.vivo) return;
          const d = (co.x - l.x) ** 2 + (co.z - l.z) ** 2;
          if (d < dMin) { dMin = d; alvo = co; }
        });
        if (alvo) {
          const t = { x: l.x, z: l.z, alvoX: alvo.x, alvoZ: alvo.z, direcao: l.direcao };
          this.mover(t, VEL_LOBO);
          l.x = t.x; l.z = t.z; l.direcao = t.direcao;
          if ((l.x - alvo.x) ** 2 + (l.z - alvo.z) ** 2 < 3 && this.rng.chance(0.25)) { alvo.vivo = false; l.fome = Math.max(0, l.fome - 80); }
          continue;
        }
        // sem coelhos e com muita fome: pode atacar pessoas
        if (c.lobosAtacamPessoas && l.fome > 92) {
          // lobos evitam grupos: só atacam quem está sozinho
          let vitima: Pessoa | undefined, dv = 25 * 25, grupo = 0;
          this.gradePessoas.vizinhos(l.x, l.z, 25, (k) => {
            const p = this.pessoas[k];
            const d = (p.x - l.x) ** 2 + (p.z - l.z) ** 2;
            if (d < 64) grupo++;
            if (d < dv) { dv = d; vitima = p; }
          });
          if (grupo >= 3) vitima = undefined;
          if (vitima) {
            const v: Pessoa = vitima;
            const t = { x: l.x, z: l.z, alvoX: v.x, alvoZ: v.z, direcao: l.direcao };
            this.mover(t, VEL_LOBO);
            l.x = t.x; l.z = t.z; l.direcao = t.direcao;
            if ((l.x - v.x) ** 2 + (l.z - v.z) ** 2 < 3 && this.rng.chance(0.2)) {
              // a pessoa se defende: às vezes o lobo morre
              if (this.rng.chance(0.3)) {
                l.vivo = false;
                this.lembrar(v, 'Matou um lobo que o(a) atacou');
                this.marco('lobo-morto', `${v.nome} matou um lobo que o(a) atacou.`);
                continue;
              }
              v.saude -= 35;
              l.fome = Math.max(0, l.fome - 40);
              this.lembrar(v, 'Foi atacado(a) por um lobo');
              if (v.saude <= 0) this.morrer(v, 'lobo');
            }
            continue;
          }
        }
      }
      if (this.rng.chance(0.3)) {
        const a = l.direcao + this.rng.entre(-0.8, 0.8);
        const nx = l.x + Math.cos(a) * VEL_LOBO * 0.6 * MINUTOS_POR_TICK;
        const nz = l.z + Math.sin(a) * VEL_LOBO * 0.6 * MINUTOS_POR_TICK;
        if (this.terreno.ehTerra(nx, nz)) { l.x = nx; l.z = nz; l.direcao = a; } else l.direcao += Math.PI / 2;
      }
    }
  }

  // =========================================================
  // UMA VEZ POR DIA: nascimentos, envelhecimento, registros
  // =========================================================
  private novoDia(): void {
    const c = this.cfg;
    const dpa = c.diasPorAno;
    const novos: Pessoa[] = [];

    for (const p of this.pessoas) {
      if (p.saude === -999) continue;
      const idade = this.idadeAnos(p);

      // morte natural: a chance sobe muito depois da expectativa de vida
      const qAno = idade < 5 ? 0.012 : 0.0015 + 0.01 * Math.exp((idade - (c.expectativaVida - 22)) / 8);
      if (this.rng.chance(qAno / dpa)) { this.morrer(p, idade < 5 ? 'doenca' : 'velhice'); continue; }

      // parto
      if (p.gravidaDesde >= 0 && this.minuto - p.gravidaDesde >= c.gestacaoDias * MINUTOS_POR_DIA) {
        p.gravidaDesde = -1;
        p.ultimoParto = this.minuto;
        const pai = this.porId.get(p.paiDoBebe);
        const filho = this.nascer(p, pai);
        novos.push(filho);
        continue;
      }

      // gravidez: casal adulto, bem alimentado, junto
      if (p.sexo === 'F' && p.gravidaDesde < 0 && idade >= c.idadeAdulta && idade <= c.idadeMaxFertil) {
        const par = this.porId.get(p.parceiroId);
        if (!par || this.pessoas.length + novos.length >= c.populacaoMaxima) continue;
        if (this.minuto - p.ultimoParto < c.intervaloMinFilhosAnos * dpa * MINUTOS_POR_DIA) continue;
        if (p.fome > 60 || par.fome > 70) continue;
        if ((par.x - p.x) ** 2 + (par.z - p.z) ** 2 > 40 * 40) continue;
        const chance = c.chanceFilhoPorDia * (0.6 + (p.p.extroversao + par.p.extroversao) / 250);
        if (this.rng.chance(chance)) {
          p.gravidaDesde = this.minuto;
          p.paiDoBebe = par.id;
        }
      }
    }

    this.registrarDia();
    this.verificarMarcos();
    this.nascHoje = 0;
    this.mortesHoje = 0;

    // animais: nascimentos e mortes diárias
    this.diaDosAnimais();
  }

  private nascer(mae: Pessoa, pai: Pessoa | undefined): Pessoa {
    const c = this.cfg;
    const desvio = 2 + c.mutacao * 0.45;
    const p: Personalidade = {} as Personalidade;
    for (const t of TRACOS) {
      const base = pai ? (mae.p[t] + pai.p[t]) / 2 : mae.p[t];
      p[t] = limitar(base + this.rng.normal(0, desvio), 0, 100);
    }
    const vel = ((pai ? pai.genVelocidade : mae.genVelocidade) + mae.genVelocidade) / 2 + this.rng.normal(0, 0.01 + c.mutacao / 900);
    const sexo = this.rng.chance(0.5) ? 'M' : 'F';
    const ger = Math.max(mae.geracao, pai?.geracao ?? 0) + 1;
    const filho = this.novaPessoa(mae.x + 0.8, mae.z + 0.5, sexo, p, vel, this.minuto, ger);
    filho.maeId = mae.id;
    filho.lugarComidaX = mae.lugarComidaX;
    filho.lugarComidaZ = mae.lugarComidaZ;
    filho.paiId = pai?.id ?? 0;
    filho.fome = 10;
    mae.filhos++;
    if (pai) pai.filhos++;
    this.lembrar(mae, `Deu à luz ${filho.nome}`);
    if (pai) this.lembrar(pai, `Nasceu seu filho(a) ${filho.nome}`);
    this.nascHoje++;
    this.totalNascimentos++;
    if (ger > this.maiorGeracao) {
      this.maiorGeracao = ger;
      this.evento(`Nasceu ${filho.nome}, a primeira pessoa da geração ${ger}.`, 'marco');
    }
    return filho;
  }

  private diaDosAnimais(): void {
    const c = this.cfg;
    const dpa = c.diasPorAno;
    // coelhos: reproduzem se o lugar não estiver lotado
    const filhotes: Coelho[] = [];
    for (const co of this.coelhos) {
      if (!co.vivo) continue;
      const idade = (this.minuto - co.nascimento) / MINUTOS_POR_DIA;
      // morte natural contínua (vida média ~1 ano), para as gerações se renovarem
      if (idade > 4 * dpa || this.rng.chance(0.0028)) { co.vivo = false; continue; }
      // quanto mais perto do limite do ambiente, menos filhotes (sem corte brusco)
      const lotacao = 1 - (this.coelhos.length + filhotes.length) / c.coelhosMax;
      if (idade > 75 && lotacao > 0 && this.gradeCoelhos.quantosNaCelula(co.x, co.z) < 12 && this.rng.chance(0.04 * lotacao)) {
        const ninhada = this.rng.inteiro(2, 6);
        // os filhotes se espalham (senão os coelhos ficam amontoados e param de procriar)
        for (let i = 0; i < ninhada; i++) {
          const [fx, fz] = this.terreno.pontoPerto(this.rng, co.x, co.z, 15);
          filhotes.push(this.novoCoelho(fx, fz, this.minuto));
        }
      }
    }
    this.coelhos.push(...filhotes);
    this.mudouAnimais = true;
    this.mudouPessoas = true;
    // lobos: reproduzem quando bem alimentados
    const lobinhos: Lobo[] = [];
    for (const l of this.lobos) {
      if (!l.vivo) continue;
      const idade = (this.minuto - l.nascimento) / MINUTOS_POR_DIA / dpa;
      if (idade > 11 || this.rng.chance(0.0004)) { l.vivo = false; continue; }
      // lobos só se multiplicam se houver coelhos suficientes para todos
      if (idade > 2 && l.fome < 40 && this.lobos.length + lobinhos.length < this.coelhos.length / 20 && this.lobos.length + lobinhos.length < c.lobosMax && this.rng.chance(0.0035)) {
        const n = this.rng.inteiro(1, 3);
        for (let i = 0; i < n; i++) lobinhos.push(this.novoLobo(l.x + 0.5, l.z, this.minuto));
      }
    }
    this.lobos.push(...lobinhos);
  }

  private limparMortos(): void {
    if (this.houveMortes) {
      this.pessoas = this.pessoas.filter((p) => p.saude !== -999);
      this.mudouPessoas = true;
    }
    if (this.minuto % MINUTOS_POR_DIA === 0 || this.tick % 3 === 0) {
      const nc = this.coelhos.length, nl = this.lobos.length;
      this.coelhos = this.coelhos.filter((c) => c.vivo);
      this.lobos = this.lobos.filter((l) => l.vivo);
      if (nc !== this.coelhos.length || nl !== this.lobos.length) this.mudouAnimais = true;
    }
    this.houveMortes = false;
  }

  // =========================================================
  // ESTATÍSTICAS
  // =========================================================
  private registrarDia(): void {
    const ps = this.pessoas.filter((p) => p.saude !== -999);
    const n = ps.length || 1;
    let fome = 0, feliz = 0, idade = 0, casais = 0;
    const pers: Personalidade = { abertura: 0, responsabilidade: 0, extroversao: 0, amabilidade: 0, instabilidade: 0 };
    for (const p of ps) {
      fome += p.fome;
      feliz += felicidade(p);
      idade += this.idadeAnos(p);
      if (this.porId.has(p.parceiroId)) casais++;
      for (const t of TRACOS) pers[t] += p.p[t];
    }
    for (const t of TRACOS) pers[t] = +(pers[t] / n).toFixed(1);
    let frutos = 0;
    for (let i = 0; i < this.arbustoFrutos.length; i++) frutos += this.arbustoFrutos[i];
    this.historico.push({
      dia: this.dia,
      populacao: ps.length,
      coelhos: this.coelhos.length,
      lobos: this.lobos.length,
      nascimentos: this.nascHoje,
      mortes: this.mortesHoje,
      fomeMedia: +(fome / n).toFixed(1),
      felicidadeMedia: +(feliz / n).toFixed(1),
      idadeMedia: +(idade / n).toFixed(1),
      casais: Math.round(casais / 2),
      frutos: Math.round(frutos),
      personalidade: pers,
    });
  }

  private verificarMarcos(): void {
    const pop = this.pessoas.length;
    for (const m of [500, 1000, 2500, 5000, 10000, 25000, 50000, 100000]) {
      if (pop >= m && this.historico.length > 2) this.marco(`pop-${m}`, `A população chegou a ${m.toLocaleString('pt-BR')} pessoas.`);
    }
    if (pop === 0) this.marco('extincao', 'A humanidade foi extinta.');
    if (this.lobos.length === 0 && this.cfg.lobosIniciais > 0) this.marco('lobos-extintos', 'Os lobos foram extintos na ilha.');
    if (this.coelhos.length === 0 && this.cfg.coelhosIniciais > 0) this.marco('coelhos-extintos', 'Os coelhos foram extintos na ilha.');
    const ultimo = this.historico[this.historico.length - 1];
    if (ultimo && ultimo.fomeMedia > 70) this.marco(`fome-${this.ano}`, `Grande fome no ano ${this.ano}: a fome média passou de 70.`);
  }

  // =========================================================
  // PODERES DE DEUS
  // =========================================================
  meteoro(x: number, z: number): { mortos: number } {
    const r = this.cfg.raioMeteoro;
    let mortos = 0;
    for (const p of this.pessoas) {
      if (p.saude === -999) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < r) { this.morrer(p, 'meteoro'); mortos++; }
      else if (d < r * 3) { p.saude -= 30 * (1 - d / (r * 3)); this.lembrar(p, 'Viu um meteoro cair do céu'); p.p.instabilidade = Math.min(100, p.p.instabilidade + 2); if (p.saude <= 0) { this.morrer(p, 'meteoro'); mortos++; } }
    }
    for (const c of this.coelhos) if (Math.hypot(c.x - x, c.z - z) < r) c.vivo = false;
    for (const l of this.lobos) if (Math.hypot(l.x - x, l.z - z) < r) l.vivo = false;
    for (let i = 0; i < this.arbustoFrutos.length; i++) {
      if (Math.hypot(this.arbustoX[i] - x, this.arbustoZ[i] - z) < r * 1.3) {
        this.arbustoFrutos[i] = 0;
        this.arbustoQueimadoAte[i] = this.minuto + 60 * MINUTOS_POR_DIA;
      }
    }
    this.evento(`☄️ Um meteoro caiu do céu. ${mortos} pessoa(s) morreram.`, 'poder');
    this.limparMortos();
    return { mortos };
  }

  chuvaDeComida(x: number, z: number): void {
    let restante = this.cfg.frutosChuvaDeComida;
    const raio = 45;
    const max = this.cfg.frutosMaxPorArbusto * 2;
    this.gradeArbustos.vizinhos(x, z, raio, (k) => {
      if (restante <= 0) return true;
      const add = Math.min(max - this.arbustoFrutos[k], 6, restante);
      if (add > 0) { this.arbustoFrutos[k] += add; restante -= add; }
    });
    // o que sobrou cai como comida nas mãos de quem está perto
    this.gradePessoas.vizinhos(x, z, raio, (k) => {
      if (restante <= 0) return true;
      const p = this.pessoas[k];
      p.comida += 2; restante -= 2;
      this.lembrar(p, 'Recebeu comida que caiu do céu');
    });
    this.evento('🍎 Uma chuva de comida caiu do céu.', 'poder');
  }
}

export function felicidade(p: Pessoa): number {
  return (100 - p.fome) * 0.4 + p.energia * 0.15 + Math.max(0, p.saude) * 0.25 + p.social * 0.2;
}

export function textoCausa(c: CausaMorte): string {
  return { velhice: 'velhice', fome: 'fome', lobo: 'ataque de lobo', meteoro: 'meteoro', doenca: 'doença', cansaco: 'exaustão' }[c];
}
