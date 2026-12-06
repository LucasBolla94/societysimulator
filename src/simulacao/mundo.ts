// ============================================================
// O MUNDO: o "cérebro" da simulação.
// Não sabe que existe gráfico 3D. Só números e regras.
// Cada chamada de passo() avança 1 tick = 10 minutos do jogo.
//
// Divisão dos arquivos:
//   mundo.ts         → estado, criação, tempo, nascimentos/mortes, registros, estatísticas, poderes
//   comportamento.ts → como cada pessoa decide e age (emoções, conversas, roubos, brigas…)
//   animais.ts       → vacas, ovelhas, rebanhos, pasto e domesticação
//   cronica.ts       → biografias e exportação das histórias
// ============================================================

import { alertaMedio, criarTsunami, fracaoQueAcredita } from './tsunami';
import { Aleatorio, limitar } from './aleatorio';
import { Config, MINUTOS_POR_DIA, MINUTOS_POR_TICK, TICKS_POR_DIA, type Personalidade } from './config';
import { EMOCOES, novasEmocoes, sentir, type Emocoes, type NomeEmocao } from './emocoes';
import { MATERIAIS, materiaisVazios, type Animal, type Construcao, type Ocorrencia, type Pessoa, type Rebanho, type RegistroPessoa } from './entidades';
import { TRACOS } from './entidades';
import { Grade } from './grade';
import { CONCEITOS, criarProtoIdioma, derivarIdioma, mudarPalavra, type Idioma } from './idiomas';
import { gerarNome, gerarSobrenome } from './nomes';
import { diaDaEconomia, novaEconomia, type EstadoEconomia } from './economia';
import { criarCidade, metadeCidade, novosDadosCidade, predioDe, type EstadoCidade, type Predio } from './cidade';
import { atualizarPessoaCidade, casalNaCidade, diaDaCidade, iniciarIncendio, passoCidade, poderDinheiro, separacaoNaCidade, taxaDesemprego } from './vidaCidade';
import { Terreno } from './terreno';
import { atualizarPessoa, relacao, ajustarRelacao } from './comportamento';
import { atualizarAnimais, criarAnimaisIniciais, diaDosAnimais } from './animais';
import { Recursos } from './recursos';
import { TIPOS, diaDasConstrucoes, tentarDescobrir } from './construcoes';

export interface RegistroDia {
  dia: number;
  populacao: number;
  vacas: number;
  ovelhas: number;
  domesticados: number;
  donos: number;
  nascimentos: number;
  mortes: number;
  roubos: number;
  brigas: number;
  fomeMedia: number;
  bemEstar: number;
  emocoes: Emocoes;
  idadeMedia: number;
  casais: number;
  frutos: number;
  idiomasVivos: number;
  sabemDomesticar: number;
  desigualdade: number; // 0 = todos iguais … 1 = um tem tudo
  casas: number;
  obras: number;
  semTeto: number; // adultos sem casa
  sabemAdobe: number;
  sabemAlvenaria: number;
  trocas?: number; // trocas no dia
  sabemTroca?: number;
  sabemMoeda?: number;
  sabemConservar?: number;
  conchas?: number; // em circulação
  valorConcha?: number;
  precos?: Record<string, number>;
  cidade?: { desemprego: number; rendaMedia: number; crimes: number; presos: number; semTeto: number; doentes: number; aprovacao: number; caixa: number; negocios: number; pobres: number; alerta?: number; acreditam?: number; muro?: number };
  personalidade: Personalidade;
}

export interface Evento {
  minuto: number;
  texto: string;
  tipo: 'marco' | 'poder' | 'natureza' | 'pessoa';
  ids?: number[]; // quem participou (para clicar na linha do tempo)
  x?: number; z?: number; // onde aconteceu
}

export type CausaMorte = 'velhice' | 'fome' | 'doenca' | 'cansaco' | 'violencia' | 'meteoro' | 'incendio' | 'acidente' | 'tsunami';

export class Mundo {
  readonly cfg: Config;
  readonly rng: Aleatorio;
  readonly terreno: Terreno;

  minuto = 6 * 60;
  tick = 0;

  pessoas: Pessoa[] = [];
  animais: Animal[] = [];
  rebanhos: Rebanho[] = [];
  porId = new Map<number, Pessoa>();
  registro = new Map<number, RegistroPessoa>();
  idiomas = new Map<number, Idioma>();
  proximoId = 1;

  readonly arbustoX: Float32Array;
  readonly arbustoZ: Float32Array;
  arbustoFrutos: Float32Array;
  arbustoQueimadoAte: Float32Array;
  /** Capim de cada pedaço do mapa (mesmas células da grade). */
  pasto: Float32Array;
  /** 1 = célula de terra onde cresce capim. */
  terraPasto: Uint8Array;
  /** Árvores, pedreiras e barreiros (materiais de construção). */
  recursos!: Recursos;
  /** Construções prontas e obras em andamento. */
  construcoes = new Map<number, Construcao>();
  mudouConstrucoes = true;

  gradePessoas: Grade;
  gradeAnimais: Grade;
  gradeArbustos: Grade;

  historico: RegistroDia[] = [];
  eventos: Evento[] = [];
  economia: EstadoEconomia = novaEconomia();
  /** Só existe no modo Cidade (Era Moderna). */
  cidade?: EstadoCidade;
  cacheCidade?: Map<number, Predio>;
  ouvintes: ((e: Evento) => void)[] = [];

  // ---- acompanhamento de personagens ----
  acompanhados = new Set<number>();
  diario: Ocorrencia[] = [];
  ouvintesAviso: ((o: Ocorrencia) => void)[] = [];

  // ---- contadores ----
  nascHoje = 0;
  mortesHoje = 0;
  roubosHoje = 0;
  brigasHoje = 0;
  totalNascimentos = 0;
  totalMortes = 0;
  totalRoubos = 0;
  totalBrigas = 0;
  mortesPorCausa: Record<CausaMorte, number> = { velhice: 0, fome: 0, doenca: 0, cansaco: 0, violencia: 0, meteoro: 0, incendio: 0, acidente: 0, tsunami: 0 };
  marcos = new Set<string>();
  maiorGeracao = 1;
  /** Quantos animais cada pessoa tem (recalculado todo dia). */
  rebanhoDe = new Map<number, number>();

  mudouPessoas = true;
  mudouAnimais = true;
  houveMortes = false;

  constructor(cfgOriginal: Config, criar = true) {
    // no modo Cidade não há arbustos, árvores para cortar nem animais selvagens
    const moderno = cfgOriginal.modo === 'era-moderna';
    const cfg: Config = moderno
      ? { ...cfgOriginal, arbustos: 0, arvores: 0, pedreiras: 0, barreiros: 0, vacasIniciais: 0, ovelhasIniciais: 0, rebanhosIniciais: 0,
          tamanhoMapa: Math.max(cfgOriginal.tamanhoMapa, Math.round(metadeCidade(cfgOriginal) * 2 * 1.7 + 160)) }
      : cfgOriginal;
    this.cfg = cfg;
    this.rng = new Aleatorio(cfg.seed);
    this.terreno = new Terreno(cfg.tamanhoMapa, cfg.seed, 160, moderno ? metadeCidade(cfg) + 6 : 0, moderno && cfg.tsunamiAtivo);
    const celula = 12;
    this.gradePessoas = new Grade(cfg.tamanhoMapa, celula);
    this.gradeAnimais = new Grade(cfg.tamanhoMapa, celula);
    this.gradeArbustos = new Grade(cfg.tamanhoMapa, celula);

    // ---- arbustos (posições fixas, geradas pela seed) ----
    const n = cfg.arbustos;
    this.arbustoX = new Float32Array(n);
    this.arbustoZ = new Float32Array(n);
    this.arbustoFrutos = new Float32Array(n);
    this.arbustoQueimadoAte = new Float32Array(n);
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

    // ---- pasto ----
    const lado = this.gradeArbustos.lado;
    this.pasto = new Float32Array(lado * lado);
    this.terraPasto = new Uint8Array(lado * lado);
    const meio = cfg.tamanhoMapa / 2;
    for (let j = 0; j < lado; j++)
      for (let i = 0; i < lado; i++) {
        const x = i * celula - meio + celula / 2, z = j * celula - meio + celula / 2;
        const ok = this.terreno.ehTerra(x, z) && this.terreno.altura(x, z) < 18;
        this.terraPasto[j * lado + i] = ok ? 1 : 0;
        this.pasto[j * lado + i] = ok ? 100 : 0;
      }

    this.recursos = new Recursos(this);
    if (!criar) return; // carregando um mundo salvo: o estado vem do arquivo
    if (moderno) {
      this.minuto = 6 * 60; // começa numa segunda-feira de manhã
      criarCidade(this);
      if (cfg.tsunamiAtivo) criarTsunami(this);
      this.reconstruirGrades();
      this.registrarDia();
      const c = this.cidade!;
      this.evento(`🏙️ ${c.nome}: ${this.pessoas.length} habitantes, ${c.predios.filter((p) => p.tipo === 'casa' || p.tipo === 'predio').length} casas e prédios, ${c.predios.filter((p) => !p.publico && p.donoId).length} negócios.`, 'marco');
      return;
    }
    this.criarIdiomasEPovos();
    criarAnimaisIniciais(this);
    this.reconstruirGrades();
    this.registrarDia();
    this.evento(`O mundo começou com ${this.pessoas.length} pessoas em ${cfg.gruposIniciais} povos, falando ${this.idiomas.size} idioma(s).`, 'marco');
  }

  // =========================================================
  // TEMPO
  // =========================================================
  get dia(): number { return Math.floor(this.minuto / MINUTOS_POR_DIA); }
  get ano(): number { return Math.floor(this.dia / this.cfg.diasPorAno) + 1; }
  get diaDoAno(): number { return (this.dia % this.cfg.diasPorAno) + 1; }
  get hora(): number { return (this.minuto % MINUTOS_POR_DIA) / 60; }
  get ehNoite(): boolean { const h = this.hora; return h >= 21 || h < 6; }
  idadeAnos(p: { nascimento: number }): number { return (this.minuto - p.nascimento) / MINUTOS_POR_DIA / this.cfg.diasPorAno; }
  pessoa(id: number): Pessoa | undefined { return this.porId.get(id); }
  nomeDe(id: number): string { return id ? this.porId.get(id)?.nome ?? this.registro.get(id)?.nome ?? '?' : 'desconhecido(a)'; }
  textoData(minuto = this.minuto): string {
    const dia = Math.floor(minuto / MINUTOS_POR_DIA);
    return `Ano ${Math.floor(dia / this.cfg.diasPorAno) + 1}, dia ${(dia % this.cfg.diasPorAno) + 1}`;
  }

  // =========================================================
  // CRIAÇÃO: povos, idiomas e pessoas
  // =========================================================
  private criarIdiomasEPovos(): void {
    const c = this.cfg;
    const proto = criarProtoIdioma(this.rng, this.proximoId++);
    this.idiomas.set(proto.id, proto);
    const idiomaDoGrupo: number[] = [];
    const usados = new Set<string>();
    for (let g = 0; g < c.gruposIniciais; g++) {
      if (!c.idiomasDiferentesPorGrupo) { idiomaDoGrupo.push(proto.id); continue; }
      const idi = derivarIdioma(this.rng, proto, this.proximoId++, c.diferencaEntreIdiomas, 0, usados);
      this.idiomas.set(idi.id, idi);
      idiomaDoGrupo.push(idi.id);
    }
    if (c.idiomasDiferentesPorGrupo) this.idiomas.delete(proto.id); // ninguém fala mais o idioma-mãe

    const centros: [number, number][] = [];
    for (let g = 0; g < c.gruposIniciais; g++) centros.push(this.terreno.pontoEmTerra(this.rng));
    // cada povo tem uma "cara": tom de pele, cabelo e cor de roupa parecidos entre si
    const estilo = centros.map(() => ({ pele: this.rng.num(), cabelo: this.rng.num(), roupa: this.rng.num() }));
    const porGrupo: Pessoa[][] = centros.map(() => []);

    for (let i = 0; i < c.populacaoInicial; i++) {
      const g = i % centros.length;
      const [cx, cz] = centros[g];
      const [x, z] = this.terreno.pontoPerto(this.rng, cx, cz, 15);
      const idade = Math.min(70, Math.abs(this.rng.normal(0, 24)));
      const sexo = this.rng.chance(0.5) ? 'M' : 'F';
      const p: Personalidade = {} as Personalidade;
      for (const t of TRACOS) p[t] = limitar(this.rng.normal(c.personalidadeMedia[t], c.personalidadeVariacao), 0, 100);
      const pessoa = this.novaPessoa({
        x, z, sexo, p, genVel: this.rng.normal(1, 0.08),
        nascimento: this.minuto - idade * c.diasPorAno * MINUTOS_POR_DIA, geracao: 1, grupoId: g + 1,
        idioma: idiomaDoGrupo[g],
        pele: limitar(estilo[g].pele + this.rng.normal(0, 0.08), 0, 1),
        cabelo: limitar(estilo[g].cabelo + this.rng.normal(0, 0.15), 0, 1),
        roupa: (estilo[g].roupa + this.rng.normal(0, 0.06) + 1) % 1,
      });
      pessoa.fome = this.rng.entre(10, 40);
      porGrupo[g].push(pessoa);
    }
    // conhecidos dentro do próprio povo + casais iniciais
    for (const grupo of porGrupo) {
      for (const pe of grupo) {
        for (let k = 0; k < 10; k++) {
          const o = this.rng.escolher(grupo);
          if (o !== pe) { ajustarRelacao(pe, o.id, this.rng.entre(5, 25)); ajustarRelacao(o, pe.id, this.rng.entre(5, 25)); }
        }
      }
      const adultos = grupo.filter((pe) => this.idadeAnos(pe) >= c.idadeAdulta);
      for (let i = 0; i + 1 < adultos.length; i += 2) {
        const a = adultos[i], b = adultos[i + 1];
        if (a.sexo !== b.sexo && this.rng.chance(0.7)) this.unir(a, b, false);
      }
    }
  }

  novaPessoa(o: {
    x: number; z: number; sexo: 'M' | 'F'; p: Personalidade; genVel: number; nascimento: number; geracao: number;
    grupoId: number; idioma: number; pele: number; cabelo: number; roupa: number; sobrenome?: string;
  }): Pessoa {
    const pessoa: Pessoa = {
      id: this.proximoId++,
      nome: gerarNome(this.rng, o.sexo),
      sobrenome: o.sobrenome ?? gerarSobrenome(this.rng),
      sexo: o.sexo,
      nascimento: o.nascimento,
      geracao: o.geracao,
      grupoId: o.grupoId,
      x: o.x, z: o.z, px: o.x, pz: o.z,
      direcao: this.rng.entre(0, Math.PI * 2),
      alvoX: o.x, alvoZ: o.z,
      estado: 'vagando',
      timer: this.rng.inteiro(0, 6),
      alvoArbusto: -1,
      alvoAnimal: null,
      alvoPessoaId: 0,
      lugarComidaX: -1e9, lugarComidaZ: -1e9,
      fome: 20, energia: this.rng.entre(60, 100), saude: 100, social: 70,
      p: o.p,
      emocoes: novasEmocoes(o.p),
      genVelocidade: limitar(o.genVel, 0.6, 1.5),
      relacoes: new Map(),
      idiomaNativo: o.idioma,
      fluencia: { [o.idioma]: 100 },
      fala: null,
      conhece: new Set(),
      comida: 0,
      carga: materiaisVazios(),
      dinheiro: 0,
      troca: null,
      larId: 0,
      obraId: 0,
      tarefa: '',
      emCasa: false,
      alvoRecurso: -1,
      curralX: -1e9, curralZ: -1e9,
      queixaId: 0,
      ultimaBriga: -1e12,
      paiId: 0, maeId: 0, parceiroId: 0,
      gravidaDesde: -1, paiDoBebe: 0, ultimoParto: -1e12, filhos: 0,
      pele: o.pele, cabelo: o.cabelo, roupa: o.roupa,
      memorias: [],
      marcos: [],
    };
    this.pessoas.push(pessoa);
    this.porId.set(pessoa.id, pessoa);
    this.registro.set(pessoa.id, {
      id: pessoa.id, nome: pessoa.nome, sobrenome: pessoa.sobrenome, sexo: pessoa.sexo, nascimento: pessoa.nascimento, morte: -1, causa: '',
      paiId: 0, maeId: 0, grupoId: pessoa.grupoId,
    });
    this.mudouPessoas = true;
    return pessoa;
  }

  unir(a: Pessoa, b: Pessoa, registrar: boolean): void {
    a.parceiroId = b.id;
    b.parceiroId = a.id;
    // o casal passa a morar junto, na melhor das duas casas
    // (casa dos pais não conta: o casal novo vai querer construir a própria)
    const dosPais = (l: Construcao, x: Pessoa) => l.donoId === x.maeId || l.donoId === x.paiId;
    const candidatas = [a.larId, b.larId].map((id) => (id ? this.construcoes.get(id) : undefined))
      .filter((l): l is Construcao => !!l && !dosPais(l, a) && !dosPais(l, b));
    if (candidatas.length) {
      const melhor = candidatas.reduce((x, y) => (TIPOS[y.tipo].nivel > TIPOS[x.tipo].nivel ? y : x));
      a.larId = melhor.id; b.larId = melhor.id;
    }
    ajustarRelacao(a, b.id, registrar ? 40 : 60);
    ajustarRelacao(b, a.id, registrar ? 40 : 60);
    if (this.cidade && registrar) casalNaCidade(this, a, b);
    if (!registrar) return;
    sentir(a.emocoes, a.p, 'amor', 45); sentir(b.emocoes, b.p, 'amor', 45);
    sentir(a.emocoes, a.p, 'felicidade', 30); sentir(b.emocoes, b.p, 'felicidade', 30);
    const misto = a.grupoId !== b.grupoId;
    const povos = misto ? ` Eles são de povos diferentes${a.idiomaNativo !== b.idiomaNativo ? ' e de idiomas diferentes' : ''}.` : '';
    const primeiroMisto = misto && !this.marcos.has('casal-misto');
    this.registrar('casal', `${a.nome} e ${b.nome} formaram um casal.${povos}`, [a.id, b.id], primeiroMisto ? 3 : 2, `afeto entre eles ${Math.round(relacao(a, b.id))}`);
    if (misto) this.marco('casal-misto', `${a.nome} e ${b.nome} formaram o primeiro casal entre povos diferentes.`, [a.id, b.id]);
  }

  // =========================================================
  // REGISTROS: memória, biografia, diário dos acompanhados e avisos
  // =========================================================
  lembrar(p: Pessoa, texto: string): void {
    p.memorias.push({ minuto: this.minuto, texto });
    if (p.memorias.length > 10) p.memorias.shift();
  }

  /** Registra um acontecimento: memória de quem participou, biografia e aviso se for alguém acompanhado. */
  registrar(tipo: string, texto: string, envolvidos: number[], importancia: 1 | 2 | 3, motivo?: string): void {
    const o: Ocorrencia = { minuto: this.minuto, tipo, texto, envolvidos, importancia, motivo };
    let acompanhado = false;
    for (const id of envolvidos) {
      const p = this.porId.get(id);
      if (p) {
        this.lembrar(p, texto);
        if (importancia >= 2) { p.marcos.push(o); if (p.marcos.length > 80) p.marcos.shift(); }
      }
      if (this.acompanhados.has(id)) acompanhado = true;
    }
    if (acompanhado) {
      this.diario.push(o);
      if (importancia >= 2) for (const f of this.ouvintesAviso) f(o);
    }
    if (importancia === 3) this.evento(texto, 'pessoa', envolvidos);
  }

  evento(texto: string, tipo: Evento['tipo'], ids?: number[], x?: number, z?: number): void {
    const e: Evento = { minuto: this.minuto, texto, tipo };
    if (ids && ids.length) e.ids = ids;
    if (x !== undefined && z !== undefined) { e.x = x; e.z = z; }
    this.eventos.push(e);
    if (this.eventos.length > 600) this.eventos.shift();
    for (const f of this.ouvintes) f(e);
  }

  marco(chave: string, texto: string, ids?: number[], x?: number, z?: number): void {
    if (this.marcos.has(chave)) return;
    this.marcos.add(chave);
    this.evento(texto, 'marco', ids, x, z);
  }

  /** Começa a acompanhar uma pessoa (e, se pedir, a família próxima). */
  acompanhar(id: number, familia: boolean): void {
    this.acompanhados.add(id);
    if (!familia) return;
    const p = this.porId.get(id);
    if (!p) return;
    for (const fid of [p.paiId, p.maeId, p.parceiroId]) if (this.porId.has(fid)) this.acompanhados.add(fid);
    for (const o of this.pessoas) if (o.maeId === id || o.paiId === id) this.acompanhados.add(o.id);
  }

  // =========================================================
  // PASSO: avança 10 minutos
  // =========================================================
  passo(): void {
    this.tick++;
    this.minuto += MINUTOS_POR_TICK;
    for (const p of this.pessoas) { p.px = p.x; p.pz = p.z; }

    this.reconstruirGrades();
    if (this.cidade) {
      for (const p of this.pessoas) atualizarPessoaCidade(this, p);
      passoCidade(this);
    } else {
      if (this.tick % 6 === 0) this.crescerFrutos(6);
      for (const p of this.pessoas) atualizarPessoa(this, p);
      atualizarAnimais(this);
    }

    if (this.minuto % MINUTOS_POR_DIA === 0) this.novoDia();
    this.limparMortos();
  }

  reconstruirGrades(): void {
    const ps = this.pessoas, as = this.animais;
    // reconstruídas todo tick: garante que um mundo carregado de um arquivo continue exatamente igual
    this.gradePessoas.reconstruir(ps.length, (i) => ps[i].x, (i) => ps[i].z);
    this.gradeAnimais.reconstruir(as.length, (i) => as[i].x, (i) => as[i].z);
    this.mudouPessoas = false;
    this.mudouAnimais = false;
  }

  private crescerFrutos(ticks: number): void {
    const ganho = (this.cfg.frutosPorDia / TICKS_POR_DIA) * ticks;
    const max = this.cfg.frutosMaxPorArbusto;
    const f = this.arbustoFrutos;
    for (let i = 0; i < f.length; i++) if (f[i] < max && this.arbustoQueimadoAte[i] < this.minuto) f[i] = Math.min(max, f[i] + ganho);
  }

  /** A pessoa vai embora da cidade (não é morte: só sai da simulação). */
  emigrar(p: Pessoa): void {
    if (p.saude === -999) return;
    p.saude = -999;
    this.houveMortes = true;
    const reg = this.registro.get(p.id);
    if (reg) { reg.morte = this.minuto; reg.causa = 'emigrou' as CausaMorte; }
    this.porId.delete(p.id);
    const par = this.porId.get(p.parceiroId);
    if (par && par.parceiroId === p.id) par.parceiroId = 0;
    this.acompanhados.delete(p.id);
  }

  morrer(p: Pessoa, causa: CausaMorte, porQuem = 0): void {
    if (p.saude === -999) return;
    p.saude = -999;
    this.houveMortes = true;
    this.mortesHoje++;
    this.totalMortes++;
    this.mortesPorCausa[causa]++;
    const reg = this.registro.get(p.id);
    if (reg) { reg.morte = this.minuto; reg.causa = causa; }
    const idade = Math.floor(this.idadeAnos(p));
    const txtCausa = textoCausa(causa) + (porQuem ? `, pelas mãos de ${this.nomeDe(porQuem)}` : '');
    this.registrar('morte', `${p.nome} morreu aos ${idade} anos (${txtCausa}).`, porQuem ? [p.id, porQuem] : [p.id], this.acompanhados.has(p.id) || causa === 'violencia' ? 3 : 2);
    this.porId.delete(p.id);

    // luto: quem gostava da pessoa fica triste (tristeza é a emoção que mais dura)
    for (const [id] of p.relacoes) {
      const o = this.porId.get(id);
      if (!o) continue;
      const afeto = relacao(o, p.id);
      if (afeto < 30) continue;
      sentir(o.emocoes, o.p, 'tristeza', Math.min(80, afeto * 0.9));
      if (causa === 'violencia' && porQuem) { sentir(o.emocoes, o.p, 'raiva', afeto * 0.6); ajustarRelacao(o, porQuem, -afeto * 0.8); o.queixaId = porQuem; }
      const laco = o.parceiroId === p.id ? 'o(a) parceiro(a)' : o.maeId === p.id ? 'a mãe' : o.paiId === p.id ? 'o pai' : p.maeId === o.id || p.paiId === o.id ? 'o(a) filho(a)' : '';
      if (laco) this.registrar('luto', `${o.nome} perdeu ${laco}, ${p.nome}, e ficou de luto.`, [o.id], 2, `tristeza ${Math.round(o.emocoes.tristeza)}`);
    }
    const par = this.porId.get(p.parceiroId);
    if (par && par.parceiroId === p.id) par.parceiroId = 0;
    // os animais ficam sem dono (continuam mansos); a família ou outros podem ficar com eles
    for (const a of this.animais) if (a.donoId === p.id) { a.donoId = 0; a.mansidao = Math.min(a.mansidao, 85); }
    if (causa === 'fome') this.marco('primeira-fome', `${p.nome} foi a primeira pessoa a morrer de fome.`, [p.id]);
    if (causa === 'violencia') this.marco('primeira-violencia', `${p.nome} foi a primeira pessoa morta numa briga.`, [p.id]);
  }

  // =========================================================
  // UMA VEZ POR DIA
  // =========================================================
  private novoDia(): void {
    const c = this.cfg;
    const dpa = c.diasPorAno;
    for (const p of [...this.pessoas]) {
      if (p.saude === -999) continue;
      const idade = this.idadeAnos(p);

      // o tempo cura (devagar): mágoas vão diminuindo se nada novo acontecer
      for (const [oid, v] of p.relacoes) if (v < 0) p.relacoes.set(oid, v * 0.993);

      // morte natural
      // na cidade de hoje há médicos, vacinas e saneamento: vive-se mais
      const expectativa = this.cidade ? Math.max(c.expectativaVida, 79) : c.expectativaVida;
      const qAno = idade < 5 ? (this.cidade ? 0.002 : 0.012) : (this.cidade ? 0.0004 : 0.0015) + 0.01 * Math.exp((idade - (expectativa - 22)) / 8);
      if (this.rng.chance(qAno / dpa)) { this.morrer(p, idade < 5 ? 'doenca' : 'velhice'); continue; }

      // crianças aprendem o idioma dos pais e o que os pais sabem
      if (idade < 14) {
        for (const pid of [p.maeId, p.paiId]) {
          const pai = this.porId.get(pid);
          if (!pai) continue;
          const lingua = pai.idiomaNativo;
          p.fluencia[lingua] = Math.min(100, (p.fluencia[lingua] ?? 0) + 0.15);
          if (idade > 8) for (const k of pai.conhece) p.conhece.add(k);
        }
      }
      // descobertas de técnicas de construção (só na Gênese)
      if (!this.cidade) tentarDescobrir(this, p);

      // parto
      if (p.gravidaDesde >= 0 && this.minuto - p.gravidaDesde >= Math.min(c.gestacaoDias, dpa * 0.75) * MINUTOS_POR_DIA) {
        p.gravidaDesde = -1;
        p.ultimoParto = this.minuto;
        this.nascer(p, this.porId.get(p.paiDoBebe));
        continue;
      }

      // gravidez
      if (p.sexo === 'F' && p.gravidaDesde < 0 && idade >= c.idadeAdulta && idade <= c.idadeMaxFertil) {
        const par = this.porId.get(p.parceiroId);
        if (par && this.pessoas.length < c.populacaoMaxima && this.minuto - p.ultimoParto >= c.intervaloMinFilhosAnos * dpa * MINUTOS_POR_DIA &&
          p.fome <= 60 && par.fome <= 70 && (par.x - p.x) ** 2 + (par.z - p.z) ** 2 <= 40 * 40) {
          let chance = c.chanceFilhoPorDia * (0.6 + (p.p.extroversao + par.p.extroversao) / 250) * (0.7 + (p.emocoes.amor + p.emocoes.felicidade) / 300);
          // na cidade de hoje as famílias têm menos filhos (e menos ainda quando falta dinheiro ou já têm 2)
          chance *= 365 / Math.max(30, Math.min(365, dpa)); // ano curto: mais bebês por dia
          if (this.cidade) chance *= 0.11 * (p.filhos >= 2 ? 0.3 : 1) * (p.dinheiro + par.dinheiro < c.aluguelMedio * 3 ? 0.5 : 1);
          if (this.rng.chance(chance)) { p.gravidaDesde = this.minuto; p.paiDoBebe = par.id; }
        }
      }

      // casais que se odeiam se separam
      const par = this.porId.get(p.parceiroId);
      if (par && p.id < par.id && relacao(p, par.id) < -15 && this.rng.chance(0.08)) {
        p.parceiroId = 0; par.parceiroId = 0;
        sentir(p.emocoes, p.p, 'tristeza', 35); sentir(par.emocoes, par.p, 'tristeza', 35);
        this.registrar('separacao', `${p.nome} e ${par.nome} se separaram.`, [p.id, par.id], 2, 'brigas e mágoas acumuladas');
        if (this.cidade) separacaoNaCidade(this, p, par);
        this.marco('primeira-separacao', `${p.nome} e ${par.nome} protagonizaram a primeira separação.`, [p.id, par.id]);
      }
    }

    if (this.cidade) diaDaCidade(this);
    else {
      diaDosAnimais(this);
      this.recursos.crescer(this);
      diaDasConstrucoes(this);
      diaDaEconomia(this);
    }
    if (this.diaDoAno === 1) this.mudarIdiomas();
    this.registrarDia();
    this.verificarMarcos();
    this.nascHoje = 0; this.mortesHoje = 0; this.roubosHoje = 0; this.brigasHoje = 0;
    this.economia.trocasHoje = 0;
  }

  private nascer(mae: Pessoa, pai: Pessoa | undefined): Pessoa {
    const c = this.cfg;
    const desvio = 2 + c.mutacao * 0.45;
    const p: Personalidade = {} as Personalidade;
    for (const t of TRACOS) p[t] = limitar((pai ? (mae.p[t] + pai.p[t]) / 2 : mae.p[t]) + this.rng.normal(0, desvio), 0, 100);
    const herda = (a: number, b: number | undefined, d: number) => limitar((b === undefined ? a : (a + b) / 2) + this.rng.normal(0, d), 0, 1);
    const filho = this.novaPessoa({
      x: mae.x + 0.8, z: mae.z + 0.5, sexo: this.rng.chance(0.5) ? 'M' : 'F', p,
      genVel: ((pai ? pai.genVelocidade : mae.genVelocidade) + mae.genVelocidade) / 2 + this.rng.normal(0, 0.01 + c.mutacao / 900),
      nascimento: this.minuto, geracao: Math.max(mae.geracao, pai?.geracao ?? 0) + 1, grupoId: mae.grupoId,
      idioma: mae.idiomaNativo,
      pele: herda(mae.pele, pai?.pele, 0.04), cabelo: herda(mae.cabelo, pai?.cabelo, 0.08), roupa: (mae.roupa + this.rng.normal(0, 0.04) + 1) % 1,
      sobrenome: pai ? pai.sobrenome : mae.sobrenome,
    });
    filho.fluencia = { [mae.idiomaNativo]: 5 };
    if (pai && pai.idiomaNativo !== mae.idiomaNativo) filho.fluencia[pai.idiomaNativo] = 3;
    filho.maeId = mae.id;
    filho.paiId = pai?.id ?? 0;
    filho.larId = mae.larId;
    if (mae.cid) {
      filho.cid = novosDadosCidade();
      filho.cid.casa = mae.cid.casa; filho.cid.apto = mae.cid.apto; filho.cid.lugar = mae.cid.casa;
      filho.cid.religiao = mae.cid.religiao; filho.cid.fe = mae.cid.fe * 0.8;
      filho.emCasa = true;
      const casa = predioDe(this, mae.cid.casa);
      if (casa) { filho.x = casa.portaX; filho.z = casa.portaZ; }
    }
    filho.fome = 10;
    filho.lugarComidaX = mae.lugarComidaX; filho.lugarComidaZ = mae.lugarComidaZ;
    const reg = this.registro.get(filho.id)!;
    reg.maeId = mae.id; reg.paiId = filho.paiId;
    mae.filhos++;
    if (pai) pai.filhos++;
    for (const genitor of [mae, pai]) {
      if (!genitor) continue;
      ajustarRelacao(genitor, filho.id, 80);
      ajustarRelacao(filho, genitor.id, 70);
      sentir(genitor.emocoes, genitor.p, 'amor', 50);
      sentir(genitor.emocoes, genitor.p, 'felicidade', 40);
    }
    if (c.acompanharFilhos && (this.acompanhados.has(mae.id) || (pai && this.acompanhados.has(pai.id)))) this.acompanhados.add(filho.id);
    this.registrar('nascimento', `${mae.nome}${pai ? ` e ${pai.nome}` : ''} tiveram ${filho.sexo === 'M' ? 'um filho' : 'uma filha'}: ${filho.nome}.`, [mae.id, ...(pai ? [pai.id] : []), filho.id], 2);
    this.nascHoje++;
    this.totalNascimentos++;
    if (filho.geracao > this.maiorGeracao) {
      this.maiorGeracao = filho.geracao;
      this.evento(`Nasceu ${filho.nome}, a primeira pessoa da geração ${filho.geracao}.`, 'marco', [filho.id]);
    }
    return filho;
  }

  /** Uma vez por ano, cada idioma muda um pouco (é assim que línguas se afastam). */
  private mudarIdiomas(): void {
    const falados = new Set(this.pessoas.map((p) => p.idiomaNativo));
    for (const idi of this.idiomas.values()) {
      if (!falados.has(idi.id) || idi.real) continue; // idiomas reais não mudam (em poucos anos)
      for (const k of CONCEITOS) if (this.rng.chance(this.cfg.mudancaIdiomaPorAno)) idi.palavras[k] = mudarPalavra(this.rng, idi.palavras[k], idi);
    }
  }

  limparMortos(): void {
    if (this.houveMortes) {
      this.pessoas = this.pessoas.filter((p) => p.saude !== -999);
      this.mudouPessoas = true;
    }
    if (this.minuto % MINUTOS_POR_DIA === 0 || this.tick % 3 === 0) {
      const n = this.animais.length;
      this.animais = this.animais.filter((a) => a.vivo);
      if (n !== this.animais.length) this.mudouAnimais = true;
    }
    this.houveMortes = false;
  }

  // =========================================================
  // ESTATÍSTICAS
  // =========================================================
  registrarDia(): void {
    const ps = this.pessoas.filter((p) => p.saude !== -999);
    const n = ps.length || 1;
    let fome = 0, bem = 0, idade = 0, casais = 0, sabem = 0, semTeto = 0, adobe = 0, alvenaria = 0, troca = 0, moeda = 0, conserv = 0, conchas = 0;
    const pers: Personalidade = { abertura: 0, responsabilidade: 0, extroversao: 0, amabilidade: 0, instabilidade: 0 };
    const em = Object.fromEntries(EMOCOES.map((k) => [k, 0])) as Emocoes;
    const falados = new Set<number>();
    const riqueza: number[] = [];
    for (const p of ps) {
      fome += p.fome;
      bem += bemEstar(p);
      idade += this.idadeAnos(p);
      if (this.porId.has(p.parceiroId)) casais++;
      if (p.conhece.has('domesticacao')) sabem++;
      if (p.conhece.has('adobe')) adobe++;
      if (p.conhece.has('alvenaria')) alvenaria++;
      if (p.conhece.has('troca')) troca++;
      if (p.conhece.has('moeda')) moeda++;
      if (p.conhece.has('conservacao')) conserv++;
      conchas += p.dinheiro;
      if (!p.larId && this.idadeAnos(p) >= 16) semTeto++;
      for (const t of TRACOS) pers[t] += p.p[t];
      for (const k of EMOCOES) em[k] += p.emocoes[k];
      falados.add(p.idiomaNativo);
      const lar = p.larId ? this.construcoes.get(p.larId) : undefined;
      const guardado = lar && lar.donoId === p.id && lar.guardado ? MATERIAIS.reduce((s, k) => s + lar.guardado[k] * this.economia.precos[k], 0) + lar.estoque : 0;
      riqueza.push((this.rebanhoDe.get(p.id) ?? 0) * 5 + p.comida + p.dinheiro / this.economia.valorConcha + guardado + (lar && lar.donoId === p.id ? TIPOS[lar.tipo].nivel * 10 : 0));
    }
    for (const t of TRACOS) pers[t] = +(pers[t] / n).toFixed(1);
    for (const k of EMOCOES) em[k] = +(em[k] / n).toFixed(1);
    let frutos = 0;
    for (let i = 0; i < this.arbustoFrutos.length; i++) frutos += this.arbustoFrutos[i];
    let vacas = 0, ovelhas = 0, dom = 0;
    for (const a of this.animais) {
      if (!a.vivo) continue;
      if (a.especie === 'vaca') vacas++; else ovelhas++;
      if (a.donoId) dom++;
    }
    this.historico.push({
      dia: this.dia, populacao: ps.length, vacas, ovelhas, domesticados: dom, donos: this.rebanhoDe.size,
      nascimentos: this.nascHoje, mortes: this.mortesHoje, roubos: this.roubosHoje, brigas: this.brigasHoje,
      fomeMedia: +(fome / n).toFixed(1), bemEstar: +(bem / n).toFixed(1), emocoes: em,
      idadeMedia: +(idade / n).toFixed(1), casais: Math.round(casais / 2), frutos: Math.round(frutos),
      idiomasVivos: falados.size, sabemDomesticar: sabem, desigualdade: +gini(riqueza).toFixed(3),
      casas: [...this.construcoes.values()].filter((o) => o.pronta && TIPOS[o.tipo].lar).length,
      obras: [...this.construcoes.values()].filter((o) => !o.pronta).length,
      semTeto, sabemAdobe: adobe, sabemAlvenaria: alvenaria, personalidade: pers,
      trocas: this.economia.trocasHoje, sabemTroca: troca, sabemMoeda: moeda, sabemConservar: conserv, conchas,
      valorConcha: +this.economia.valorConcha.toFixed(2),
      precos: Object.fromEntries(Object.entries(this.economia.precos).map(([k, v]) => [k, +v.toFixed(2)])),
      cidade: this.cidade ? this.estatisticasCidade(ps) : undefined,
    });
  }

  private estatisticasCidade(ps: Pessoa[]): NonNullable<RegistroDia['cidade']> {
    const c = this.cidade!;
    let renda = 0, adultos = 0, presos = 0, semTeto = 0, doentes = 0, pobres = 0;
    for (const p of ps) {
      const d = p.cid;
      if (!d) continue;
      if (this.idadeAnos(p) >= 18) { adultos++; renda += d.salario; if (p.dinheiro < this.cfg.aluguelMedio) pobres++; }
      if (d.presoAte > this.minuto) presos++;
      if (!d.casa) semTeto++;
      if (d.doente > 0) doentes++;
    }
    return {
      desemprego: +(taxaDesemprego(this) * 100).toFixed(1), rendaMedia: Math.round(renda / Math.max(1, adultos)), crimes: c.crimesHoje, presos, semTeto, doentes,
      aprovacao: Math.round(c.aprovacao), caixa: Math.round(c.caixa), negocios: c.predios.filter((p) => !p.publico && p.aberto && p.donoId).length,
      pobres: +((pobres / Math.max(1, adultos)) * 100).toFixed(1),
      ...(c.tsunami ? { alerta: Math.round(alertaMedio(this)), acreditam: Math.round(fracaoQueAcredita(this) * 100), muro: c.tsunami.muro } : {}),
      ...(() => { c.crimesHoje = 0; return {}; })(),
    };
  }

  private verificarMarcos(): void {
    const pop = this.pessoas.length;
    for (const m of [500, 1000, 2500, 5000, 10000, 25000, 50000, 100000]) {
      if (pop >= m && this.historico.length > 2 && this.historico[0].populacao < m) this.marco(`pop-${m}`, `A população chegou a ${m.toLocaleString('pt-BR')} pessoas.`);
    }
    if (pop === 0) this.marco('extincao', 'A humanidade foi extinta.');
    const u = this.historico[this.historico.length - 1];
    if (u && u.fomeMedia > 70) this.marco(`fome-${this.ano}`, `Grande fome no ano ${this.ano}: a fome média passou de 70.`);
    if (u && u.emocoes.raiva > 40) this.marco(`raiva-${this.ano}`, `Ano ${this.ano}: o povo está com muita raiva (média ${u.emocoes.raiva.toFixed(0)}).`);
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
      if (d < r) { this.morrer(p, 'meteoro'); mortos++; continue; }
      if (d < r * 3) {
        p.saude -= 30 * (1 - d / (r * 3));
        sentir(p.emocoes, p.p, 'medo', 70);
        this.lembrar(p, 'Viu um meteoro cair do céu');
        if (p.saude <= 0) { this.morrer(p, 'meteoro'); mortos++; }
      } else if (d < r * 10) {
        sentir(p.emocoes, p.p, 'curiosidade', 45);
        sentir(p.emocoes, p.p, 'medo', 20);
      }
    }
    for (const a of this.animais) if (Math.hypot(a.x - x, a.z - z) < r) a.vivo = false;
    for (const o of [...this.construcoes.values()]) if (Math.hypot(o.x - x, o.z - z) < r) {
      this.construcoes.delete(o.id);
      this.mudouConstrucoes = true;
      for (const p of this.pessoas) { if (p.larId === o.id) { p.larId = 0; sentir(p.emocoes, p.p, 'tristeza', 40); } if (p.obraId === o.id) p.obraId = 0; }
    }
    for (let i = 0; i < this.arbustoFrutos.length; i++) {
      if (Math.hypot(this.arbustoX[i] - x, this.arbustoZ[i] - z) < r * 1.3) {
        this.arbustoFrutos[i] = 0;
        this.arbustoQueimadoAte[i] = this.minuto + 60 * MINUTOS_POR_DIA;
      }
    }
    if (this.cidade) {
      for (const pr of this.cidade.predios) {
        const d = Math.hypot(pr.x - x, pr.z - z);
        if (d < r && pr.tipo !== 'parque' && pr.tipo !== 'praca') { pr.destruidoAte = this.minuto + 120 * MINUTOS_POR_DIA; pr.fogo = 0; this.mudouConstrucoes = true; for (const p of this.pessoas) if (p.cid?.casa === pr.id) { p.cid.casa = 0; p.cid.apto = 0; } }
        else if (d < r * 2) iniciarIncendio(this, pr, 'atingido pelo meteoro');
      }
    }
    this.evento(`☄️ Um meteoro caiu do céu. ${mortos} pessoa(s) morreram.`, 'poder', [], x, z);
    this.limparMortos();
    return { mortos };
  }

  chuvaDeComida(x: number, z: number): void {
    if (this.cidade) { poderDinheiro(this, x, z); return; }
    let restante = this.cfg.frutosChuvaDeComida;
    const raio = 45;
    const max = this.cfg.frutosMaxPorArbusto * 2;
    this.gradeArbustos.vizinhos(x, z, raio, (k) => {
      if (restante <= 0) return true;
      const add = Math.min(max - this.arbustoFrutos[k], 6, restante);
      if (add > 0) { this.arbustoFrutos[k] += add; restante -= add; }
    });
    this.gradePessoas.vizinhos(x, z, raio, (k) => {
      const p = this.pessoas[k];
      if (restante > 0) { p.comida += 2; restante -= 2; }
      sentir(p.emocoes, p.p, 'felicidade', 30);
      sentir(p.emocoes, p.p, 'curiosidade', 40);
      this.lembrar(p, 'Viu comida cair do céu');
    });
    this.evento('🍎 Uma chuva de comida caiu do céu.', 'poder', [], x, z);
  }

  /** Poder de experimento: muda uma emoção de todos num raio. */
  ondaDeEmocao(x: number, z: number, emocao: NomeEmocao, forca: number): void {
    this.gradePessoas.vizinhos(x, z, 40, (k) => { const p = this.pessoas[k]; sentir(p.emocoes, p.p, emocao, forca); });
    this.evento(`✨ Uma onda de ${emocao} tomou conta das pessoas.`, 'poder', [], x, z);
  }
}

export function bemEstar(p: Pessoa): number {
  return (100 - p.fome) * 0.35 + p.energia * 0.1 + Math.max(0, p.saude) * 0.2 + p.social * 0.1 + p.emocoes.felicidade * 0.25 - p.emocoes.tristeza * 0.1;
}

export function textoCausa(c: CausaMorte | string): string {
  return ({ velhice: 'velhice', fome: 'fome', doenca: 'doença', cansaco: 'exaustão', violencia: 'violência', meteoro: 'meteoro', incendio: 'incêndio', acidente: 'acidente', tsunami: 'tsunami', emigrou: 'foi embora da cidade' } as Record<string, string>)[c] ?? c;
}

/** Índice de Gini: 0 = todos têm igual; 1 = uma pessoa tem tudo. */
function gini(v: number[]): number {
  if (v.length < 2) return 0;
  const s = [...v].sort((a, b) => a - b);
  let soma = 0, acum = 0;
  for (let i = 0; i < s.length; i++) { soma += s[i]; acum += (i + 1) * s[i]; }
  if (soma === 0) return 0;
  return (2 * acum) / (s.length * soma) - (s.length + 1) / s.length;
}
