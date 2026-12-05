// ============================================================
// CONSTRUÇÕES: lares das famílias e obras do grupo.
//
// Como uma obra acontece:
//   1. alguém decide construir → nasce um CANTEIRO DE OBRAS no lugar escolhido
//   2. a família (ou o grupo) junta os MATERIAIS: corta madeira, pega pedra,
//      colhe palha, cava barro, consegue couro… e leva até o canteiro
//   3. com tudo entregue, TRABALHAM até terminar
//   4. o canteiro VIRA a construção (tenda, cabana, casa…)
// ============================================================

import { MINUTOS_POR_DIA, MINUTOS_POR_TICK } from './config';
import { sentir } from './emocoes';
import { MATERIAIS, materiaisVazios, type Construcao, type Material, type Materiais, type Pessoa, type TipoConstrucao } from './entidades';
import type { Mundo } from './mundo';
import { mover, textoMotivo } from './comportamento';
import { procurarAnimalSelvagem } from './animais';
import { tentarComprar } from './economia';

export interface TipoInfo {
  nome: string;
  emoji: string;
  materiais: Partial<Materiais>;
  trabalho: number; // pessoa-horas de trabalho depois de ter os materiais
  conhecimento: string | null; // o que precisa saber para construir
  lar: boolean; // é uma casa de família?
  nivel: number; // conforto (para casas) — quanto maior, melhor
  moradores: number; // quantas pessoas cabem (sem ampliações)
  maxQuartos: number; // quantas vezes dá para ampliar (cada ampliação: +2 pessoas)
  estoque: number; // quanta comida dá para guardar
  raio: number; // tamanho no chão
  comunitaria: boolean;
  feminino: boolean; // para escrever "a primeira cabana" / "o primeiro celeiro"
}

export const TIPOS: Record<TipoConstrucao, TipoInfo> = {
  tenda: { nome: 'Tenda de couro', emoji: '⛺', materiais: { madeira: 4, couro: 4 }, trabalho: 16, conhecimento: null, lar: true, nivel: 1, moradores: 2, maxQuartos: 0, estoque: 6, raio: 1.8, comunitaria: false, feminino: true },
  cabana: { nome: 'Cabana de palha', emoji: '🛖', materiais: { madeira: 10, palha: 14 }, trabalho: 60, conhecimento: null, lar: true, nivel: 2, moradores: 3, maxQuartos: 1, estoque: 12, raio: 2.2, comunitaria: false, feminino: true },
  casa_barro: { nome: 'Casa de barro', emoji: '🏠', materiais: { madeira: 12, palha: 10, barro: 24 }, trabalho: 200, conhecimento: 'adobe', lar: true, nivel: 3, moradores: 4, maxQuartos: 2, estoque: 20, raio: 2.6, comunitaria: false, feminino: true },
  casa_pedra: { nome: 'Casa de pedra', emoji: '🏡', materiais: { madeira: 14, pedra: 36, palha: 6, barro: 8 }, trabalho: 400, conhecimento: 'alvenaria', lar: true, nivel: 4, moradores: 5, maxQuartos: 3, estoque: 30, raio: 3, comunitaria: false, feminino: true },
  fogueira: { nome: 'Fogueira do grupo', emoji: '🔥', materiais: { madeira: 4, pedra: 6 }, trabalho: 6, conhecimento: null, lar: false, nivel: 0, moradores: 0, maxQuartos: 0, estoque: 0, raio: 1.6, comunitaria: true, feminino: true },
  deposito: { nome: 'Depósito de comida', emoji: '📦', materiais: { madeira: 10, palha: 6 }, trabalho: 30, conhecimento: null, lar: false, nivel: 0, moradores: 0, maxQuartos: 0, estoque: 40, raio: 1.6, comunitaria: false, feminino: false },
  ampliacao: { nome: 'Ampliação (quarto novo)', emoji: '🧱', materiais: {}, trabalho: 1, conhecimento: null, lar: false, nivel: 0, moradores: 0, maxQuartos: 0, estoque: 0, raio: 1.3, comunitaria: false, feminino: true },
  celeiro: { nome: 'Celeiro do grupo', emoji: '🏚️', materiais: { madeira: 28, palha: 16, pedra: 10, barro: 10 }, trabalho: 300, conhecimento: 'adobe', lar: false, nivel: 0, moradores: 0, maxQuartos: 0, estoque: 250, raio: 3.4, comunitaria: true, feminino: false },
};

export const CONHECIMENTOS: Record<string, string> = {
  domesticacao: 'domesticar animais',
  adobe: 'construir com barro (adobe)',
  alvenaria: 'construir com pedra (alvenaria)',
  conservacao: 'conservar comida (secar ao sol e defumar)',
  troca: 'trocar coisas com outras pessoas (escambo)',
  moeda: 'usar conchas como dinheiro',
};

/** Quantas pessoas cabem nesta casa (com as ampliações). */
export function capacidade(o: Construcao): number {
  return TIPOS[o.tipo].moradores + (o.quartos ?? 0) * 2;
}
/** Materiais que a obra pede (a ampliação depende do tamanho da casa). */
export function materiaisPedidos(o: Construcao): Partial<Materiais> {
  return o.req ?? TIPOS[o.tipo].materiais;
}
export function trabalhoPedido(o: Construcao): number {
  return o.reqTrabalho ?? TIPOS[o.tipo].trabalho;
}

// quantos moram em cada casa (conta uma vez por tick, para não pesar)
let cacheMundo: Mundo | null = null, cacheTick = -1;
const cacheMoradores = new Map<number, number>();
export function nMoradores(m: Mundo, larId: number): number {
  if (cacheMundo !== m || cacheTick !== m.tick) {
    cacheMundo = m; cacheTick = m.tick;
    cacheMoradores.clear();
    for (const p of m.pessoas) if (p.larId) cacheMoradores.set(p.larId, (cacheMoradores.get(p.larId) ?? 0) + 1);
  }
  return cacheMoradores.get(larId) ?? 0;
}
/** A obra de ampliação/melhoria em andamento desta casa (se houver). */
function obraDaCasa(m: Mundo, lar: Construcao): Construcao | undefined {
  for (const o of m.construcoes.values()) if (!o.pronta && o.substitui === lar.id) return o;
  return undefined;
}

const CAPACIDADE_CARGA = 8;

export function faltando(o: Construcao): Material | null {
  const req = materiaisPedidos(o);
  for (const k of MATERIAIS) if ((req[k] ?? 0) > o.entregue[k] + 0.01) return k;
  return null;
}

export function progresso(o: Construcao): number {
  const pede = materiaisPedidos(o);
  let req = 0, ent = 0;
  for (const k of MATERIAIS) { const r = pede[k] ?? 0; req += r; ent += Math.min(r, o.entregue[k]); }
  const matFrac = req ? ent / req : 1;
  return o.pronta ? 1 : matFrac * 0.5 + Math.min(1, o.trabalhoFeito / trabalhoPedido(o)) * 0.5;
}

export function moradoresDe(m: Mundo, larId: number): Pessoa[] {
  return m.pessoas.filter((p) => p.larId === larId);
}

// ------------------------------------------------------------
// ESCOLHER O QUE CONSTRUIR
// ------------------------------------------------------------

/** O melhor tipo de casa que esta pessoa sabe e consegue fazer. */
export function melhorCasa(p: Pessoa): TipoConstrucao {
  if (p.conhece.has('alvenaria')) return 'casa_pedra';
  if (p.conhece.has('adobe')) return 'casa_barro';
  if (p.carga.couro >= 3) return 'tenda';
  return 'cabana';
}

/** Ideias de obra para esta pessoa (devolve a nota e o que faria). */
export function avaliarObra(m: Mundo, p: Pessoa, idade: number): { nota: number; acao: () => void } | null {
  const t = p.p, e = p.emocoes;
  if (idade < 16 || p.fome > 55 || p.energia < 20) return null;

  // 1) já tem obra em andamento: continuar
  const obra = p.obraId ? m.construcoes.get(p.obraId) : undefined;
  if (obra && !obra.pronta) {
    return { nota: 35 + t.responsabilidade / 2.5 + (obra.comunitaria ? t.amabilidade / 6 : 15), acao: () => { p.estado = 'construindo'; p.timer = 24; } };
  }
  if (obra?.pronta || (p.obraId && !obra)) p.obraId = 0;

  const lar = p.larId ? m.construcoes.get(p.larId) : undefined;
  // 2) sem casa (adulto com par, ou com mais de 18): construir ou ocupar uma casa abandonada
  // (jovem de 16–17 sem pais com casa também precisa se virar)
  const paisComCasa = [p.maeId, p.paiId].some((id) => { const q = m.porId.get(id); return !!q && !!q.larId; });
  if (!lar && (p.parceiroId || idade >= 18 || !paisComCasa)) {
    const par = m.porId.get(p.parceiroId);
    if (par && par.larId && m.construcoes.get(par.larId)) { p.larId = par.larId; return null; }
    const obraPar = par?.obraId ? m.construcoes.get(par.obraId) : undefined;
    if (obraPar && !obraPar.pronta && !obraPar.comunitaria) {
      return { nota: 45 + t.responsabilidade / 3, acao: () => { p.obraId = obraPar.id; p.estado = 'construindo'; p.timer = 24; } };
    }
    const vazia = casaAbandonadaPerto(m, p);
    if (vazia) {
      return { nota: 60, acao: () => {
        vazia.abandonada = false; vazia.donoId = p.id;
        p.larId = vazia.id; if (par) par.larId = vazia.id;
        m.registrar('mudanca', `${p.nome} se mudou para uma ${TIPOS[vazia.tipo].nome.toLowerCase()} abandonada.`, [p.id], 1);
      } };
    }
    return {
      nota: 30 + t.responsabilidade / 3 + e.medo / 5 + (m.ehNoite ? 0 : 10) + (par ? 10 : 0),
      acao: () => iniciarObra(m, p, melhorCasa(p), false),
    };
  }
  // 3) tem casa: melhorar (ambição + felicidade), depósito
  if (lar && lar.pronta) {
    const melhor = melhorCasa(p);
    const n = nMoradores(m, lar.id), cap = capacidade(lar);
    const lotada = TIPOS[lar.tipo].lar && n > cap;
    const andamento = obraDaCasa(m, lar);
    // a família já está ampliando ou melhorando a casa: ajudar (adolescentes também)
    if (andamento && idade >= 14) {
      return { nota: 26 + t.responsabilidade / 4 + (lotada ? 10 : 0), acao: () => { p.obraId = andamento.id; p.estado = 'construindo'; p.timer = 24; } };
    }
    // casa cheia: ampliar (custa materiais) ou trocar por uma casa maior
    if (lotada && !andamento && (lar.donoId === p.id || lar.donoId === p.parceiroId || !m.porId.has(lar.donoId)) && idade >= 18) {
      if ((lar.quartos ?? 0) < TIPOS[lar.tipo].maxQuartos) {
        return { nota: 30 + t.responsabilidade / 3 + (n - cap) * 5 + e.raiva / 10, acao: () => iniciarAmpliacao(m, p, lar) };
      }
      if (TIPOS[melhor].nivel > TIPOS[lar.tipo].nivel) {
        return { nota: 28 + t.responsabilidade / 3 + (n - cap) * 4, acao: () => iniciarObra(m, p, melhor, false, lar) };
      }
    }
    if (TIPOS[lar.tipo].lar && !andamento && TIPOS[melhor].nivel > TIPOS[lar.tipo].nivel && e.felicidade > 35) {
      return { nota: 15 + t.responsabilidade / 4 + t.abertura / 8 + e.felicidade / 8, acao: () => iniciarObra(m, p, melhor, false, lar) };
    }
    // filho adulto morando com os pais: quando forma casal (ou a casa lota), constrói a própria casa
    const naCasaDosPais = lar.donoId === p.maeId || lar.donoId === p.paiId;
    if (naCasaDosPais && idade >= 18 && (p.parceiroId || lotada)) {
      return { nota: 25 + t.responsabilidade / 4 + t.abertura / 10, acao: () => { p.larId = 0; iniciarObra(m, p, melhorCasa(p), false); } };
    }
    if (t.responsabilidade > 55 && p.comida >= 5 && !temDeposito(m, lar)) {
      return { nota: 12 + t.responsabilidade / 4, acao: () => iniciarObra(m, p, 'deposito', false) };
    }
  }
  // 4) obras do grupo (fogueira, celeiro): quem é sociável ou responsável propõe; os outros ajudam
  const comum = obraComunitariaPerto(m, p);
  if (comum) return { nota: 12 + t.amabilidade / 5 + t.responsabilidade / 5 + e.felicidade / 10, acao: () => { p.obraId = comum.id; p.estado = 'construindo'; p.timer = 24; } };
  const proposta = propostaComunitaria(m, p);
  if (proposta) return { nota: 10 + t.extroversao / 5 + t.responsabilidade / 5, acao: proposta };
  return null;
}

function temDeposito(m: Mundo, lar: Construcao): boolean {
  for (const o of m.construcoes.values()) if (o.tipo === 'deposito' && (o.x - lar.x) ** 2 + (o.z - lar.z) ** 2 < 15 * 15) return true;
  return false;
}

function casaAbandonadaPerto(m: Mundo, p: Pessoa): Construcao | undefined {
  for (const o of m.construcoes.values()) {
    if (o.abandonada && o.pronta && TIPOS[o.tipo].lar && (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < 60 * 60) return o;
  }
  return undefined;
}

function obraComunitariaPerto(m: Mundo, p: Pessoa): Construcao | undefined {
  for (const o of m.construcoes.values()) {
    if (o.comunitaria && !o.pronta && o.grupoId === p.grupoId && (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < 90 * 90) return o;
  }
  return undefined;
}

/** Se a vila já tem casas suficientes, alguém propõe uma fogueira ou um celeiro. */
function propostaComunitaria(m: Mundo, p: Pessoa): (() => void) | null {
  if (!p.larId) return null;
  const lar = m.construcoes.get(p.larId);
  if (!lar || !lar.pronta) return null;
  let casas = 0, fogueira = false, celeiro = false;
  for (const o of m.construcoes.values()) {
    const d2 = (o.x - lar.x) ** 2 + (o.z - lar.z) ** 2;
    if (TIPOS[o.tipo].lar && o.pronta && d2 < 45 * 45) casas++;
    if (o.tipo === 'fogueira' && d2 < 40 * 40) fogueira = true;
    if (o.tipo === 'celeiro' && d2 < 70 * 70) celeiro = true;
  }
  if (!fogueira && casas >= 3) return () => iniciarObra(m, p, 'fogueira', true);
  if (!celeiro && casas >= 7 && p.conhece.has('adobe')) return () => iniciarObra(m, p, 'celeiro', true);
  return null;
}

// ------------------------------------------------------------
// INICIAR UMA OBRA: escolher o lugar
// ------------------------------------------------------------
export function iniciarObra(m: Mundo, p: Pessoa, tipo: TipoConstrucao, comunitaria: boolean, substitui?: Construcao): Construcao | null {
  const lugar = substitui ? [substitui.x, substitui.z] : escolherLugar(m, p, tipo);
  if (!lugar) return null;
  const o: Construcao = {
    id: m.proximoId++, tipo, x: lugar[0], z: lugar[1], rot: m.rng.entre(0, Math.PI * 2),
    donoId: comunitaria ? 0 : p.id, grupoId: p.grupoId, comunitaria, pronta: false,
    entregue: materiaisVazios(), trabalhoFeito: 0, iniciadaEm: m.minuto, concluidaEm: -1, ultimoTrabalho: m.minuto,
    estoque: 0, substitui: substitui?.id ?? 0, abandonada: false, quartos: 0, guardado: materiaisVazios(),
  };
  if (substitui) o.rot = substitui.rot;
  m.construcoes.set(o.id, o);
  m.mudouConstrucoes = true;
  p.obraId = o.id;
  p.estado = 'construindo';
  p.timer = 24;
  const par = m.porId.get(p.parceiroId);
  if (par && !comunitaria && !par.obraId) par.obraId = o.id;
  const info = TIPOS[tipo];
  if (comunitaria) {
    m.registrar('obra', `${p.nome} propôs ao grupo construir: ${info.nome.toLowerCase()}.`, [p.id], 2, textoMotivo(p, ['extroversao', 'responsabilidade']));
  } else {
    m.registrar('obra', `${p.nome} começou a construir ${substitui ? 'uma casa melhor' : 'um lar'}: ${info.nome.toLowerCase()}.`, [p.id], 1, textoMotivo(p, ['responsabilidade']));
  }
  return o;
}

/** Ampliação: um quarto novo encostado na casa. Custa ~45% dos materiais da casa. */
export function iniciarAmpliacao(m: Mundo, p: Pessoa, lar: Construcao): Construcao | null {
  const base = TIPOS[lar.tipo];
  const req: Partial<Materiais> = {};
  for (const k of MATERIAIS) if (base.materiais[k]) req[k] = Math.max(2, Math.round((base.materiais[k] ?? 0) * 0.45));
  const lado = (lar.quartos ?? 0) % 2 === 0 ? 1 : -1;
  const ang = lar.rot + (lado > 0 ? 0 : Math.PI) + Math.floor((lar.quartos ?? 0) / 2) * (Math.PI / 2);
  const d = base.raio + 1.2;
  const o: Construcao = {
    id: m.proximoId++, tipo: 'ampliacao', x: lar.x + Math.cos(ang) * d, z: lar.z + Math.sin(ang) * d, rot: lar.rot,
    donoId: p.id, grupoId: p.grupoId, comunitaria: false, pronta: false,
    entregue: materiaisVazios(), trabalhoFeito: 0, iniciadaEm: m.minuto, concluidaEm: -1, ultimoTrabalho: m.minuto,
    estoque: 0, substitui: lar.id, abandonada: false, quartos: 0, guardado: materiaisVazios(),
    req, reqTrabalho: Math.round(base.trabalho * 0.4),
  };
  m.construcoes.set(o.id, o);
  m.mudouConstrucoes = true;
  p.obraId = o.id; p.estado = 'construindo'; p.timer = 24;
  const par = m.porId.get(p.parceiroId);
  if (par && !par.obraId) par.obraId = o.id;
  m.registrar('obra', `${p.nome} começou a ampliar a casa: a família não cabe mais (${nMoradores(m, lar.id)} pessoas onde cabem ${capacidade(lar)}).`, [p.id], 2, textoMotivo(p, ['responsabilidade']));
  return o;
}

function escolherLugar(m: Mundo, p: Pessoa, tipo: TipoConstrucao): [number, number] | null {
  const info = TIPOS[tipo];
  // perto da vila do próprio povo (casas puxam casas), senão perto de onde está
  let cx = p.x, cz = p.z, dMin = 160 * 160;
  const lar = p.larId ? m.construcoes.get(p.larId) : undefined;
  if (lar) { cx = lar.x; cz = lar.z; }
  else {
    for (const o of m.construcoes.values()) {
      if (o.grupoId !== p.grupoId || !TIPOS[o.tipo].lar) continue;
      const d = (o.x - p.x) ** 2 + (o.z - p.z) ** 2;
      if (d < dMin) { dMin = d; cx = o.x; cz = o.z; }
    }
  }
  if (tipo === 'fogueira' || tipo === 'celeiro') {
    // no meio das casas
    let sx = 0, sz = 0, n = 0;
    for (const o of m.construcoes.values()) if (TIPOS[o.tipo].lar && o.pronta && (o.x - cx) ** 2 + (o.z - cz) ** 2 < 45 * 45) { sx += o.x; sz += o.z; n++; }
    if (n) { cx = sx / n; cz = sz / n; }
  }
  const perto = tipo === 'deposito' ? [3, 6] : tipo === 'fogueira' ? [0, 6] : [7, 16];
  for (let t = 0; t < 30; t++) {
    const ang = m.rng.entre(0, Math.PI * 2);
    const r = m.rng.entre(perto[0], perto[1] + t * 0.6);
    const x = cx + Math.cos(ang) * r, z = cz + Math.sin(ang) * r;
    if (!lugarBom(m, x, z, info.raio)) continue;
    return [x, z];
  }
  return null;
}

function lugarBom(m: Mundo, x: number, z: number, raio: number): boolean {
  const t = m.terreno;
  if (!t.ehTerra(x, z) || t.altura(x, z) > 15 || t.altura(x, z) < 1.2) return false;
  // terreno não muito inclinado
  const h = t.altura(x, z);
  for (const [dx, dz] of [[raio, 0], [-raio, 0], [0, raio], [0, -raio]]) {
    const h2 = t.altura(x + dx, z + dz);
    if (!t.ehTerra(x + dx, z + dz) || Math.abs(h2 - h) > raio * 0.8) return false;
  }
  for (const o of m.construcoes.values()) {
    const min = raio + TIPOS[o.tipo].raio + 1.5;
    if ((o.x - x) ** 2 + (o.z - z) ** 2 < min * min) return false;
  }
  for (const pp of m.pessoas) {
    if (pp.curralX > -1e8 && (pp.curralX - x) ** 2 + (pp.curralZ - z) ** 2 < (raio + 8) ** 2) return false;
  }
  return true;
}

// ------------------------------------------------------------
// TRABALHAR NA OBRA (a cada tick, para quem está "construindo")
// ------------------------------------------------------------
export function agirObra(m: Mundo, p: Pessoa, vel: number): void {
  const o = p.obraId ? m.construcoes.get(p.obraId) : undefined;
  if (!o || o.pronta) { p.obraId = 0; p.estado = 'vagando'; p.timer = 0; p.tarefa = ''; return; }
  if (o.tipo === 'ampliacao' && !m.construcoes.get(o.substitui)) { m.construcoes.delete(o.id); m.mudouConstrucoes = true; p.obraId = 0; p.estado = 'vagando'; return; }
  const pede = materiaisPedidos(o);
  const precisa = faltando(o);
  const totalCarga = MATERIAIS.reduce((s, k) => s + p.carga[k], 0);

  if (precisa) {
    const temAlgoUtil = MATERIAIS.some((k) => p.carga[k] > 0 && (pede[k] ?? 0) > o.entregue[k]);
    // está carregando o que a obra precisa (ou está cheio): levar até o canteiro
    if (p.carga[precisa] >= Math.min(CAPACIDADE_CARGA, (pede[precisa] ?? 0) - o.entregue[precisa]) || totalCarga >= CAPACIDADE_CARGA) {
      p.tarefa = `levando ${precisa} para a obra`;
      p.alvoX = o.x + 1.2; p.alvoZ = o.z + 1.2;
      if (mover(m, p, vel) || (p.x - o.x) ** 2 + (p.z - o.z) ** 2 < 9) entregar(m, p, o);
      return;
    }
    // couro: só caçando ou abatendo
    if (precisa === 'couro') {
      const a = procurarAnimalSelvagem(m, p, 60);
      if (a) { p.alvoAnimal = a; p.estado = 'cacando'; p.tarefa = 'caçando para conseguir couro'; return; }
      // sem animais: troca o projeto por uma cabana
      if (o.tipo === 'tenda' && o.trabalhoFeito === 0) { o.tipo = 'cabana'; m.mudouConstrucoes = true; }
      else { p.estado = 'vagando'; p.timer = 6; }
      return;
    }
    // ir coletar o material que falta
    if (p.alvoRecurso < 0 || p.tarefa.indexOf(precisa) < 0) {
      if (temAlgoUtil) { p.alvoX = o.x + 1.2; p.alvoZ = o.z + 1.2; if (mover(m, p, vel) || (p.x - o.x) ** 2 + (p.z - o.z) ** 2 < 9) entregar(m, p, o); return; }
      // 1º: tem guardado em casa? pega lá
      const lar = p.larId ? m.construcoes.get(p.larId) : undefined;
      if (lar && lar.pronta && lar.guardado && lar.guardado[precisa] >= 1) {
        p.tarefa = `pegando ${precisa} guardado em casa`;
        p.alvoRecurso = -1;
        p.alvoX = lar.x + 1; p.alvoZ = lar.z + 1;
        if (mover(m, p, vel) || (p.x - lar.x) ** 2 + (p.z - lar.z) ** 2 < 9) {
          const q = Math.min(lar.guardado[precisa], CAPACIDADE_CARGA - p.carga[precisa], (pede[precisa] ?? 0) - o.entregue[precisa]);
          lar.guardado[precisa] -= q; p.carga[precisa] += q;
        }
        return;
      }
      // 2º: quem sabe trocar pode negociar com um vizinho que tem sobrando
      if (tentarComprar(m, p, precisa, Math.min(CAPACIDADE_CARGA, (pede[precisa] ?? 0) - o.entregue[precisa]))) return;
      const achou = m.recursos.procurar(m, p, precisa);
      if (!achou) { p.tarefa = `sem ${precisa} por perto`; p.estado = 'vagando'; p.timer = 12; o.ultimoTrabalho = m.minuto; return; }
      p.alvoRecurso = achou[0]; p.alvoX = achou[1]; p.alvoZ = achou[2];
      p.tarefa = precisa === 'madeira' ? 'cortando madeira' : precisa === 'pedra' ? 'tirando pedra' : precisa === 'palha' ? 'colhendo palha' : 'cavando barro';
    }
    const chegou = mover(m, p, vel) || (p.x - p.alvoX) ** 2 + (p.z - p.alvoZ) ** 2 < 4;
    if (!chegou) return;
    const q = m.recursos.coletar(m, precisa, p.alvoRecurso);
    if (q <= 0) { p.alvoRecurso = -1; return; } // acabou: procura outro
    p.carga[precisa] = Math.min(CAPACIDADE_CARGA, p.carga[precisa] + q);
    p.energia = Math.max(0, p.energia - 0.4);
    if (p.carga[precisa] >= CAPACIDADE_CARGA || p.carga[precisa] >= (pede[precisa] ?? 0) - o.entregue[precisa]) p.alvoRecurso = -1;
    return;
  }

  // materiais completos: trabalhar no canteiro
  p.tarefa = `construindo: ${TIPOS[o.tipo].nome.toLowerCase()}`;
  p.alvoX = o.x + Math.cos(p.id) * (TIPOS[o.tipo].raio + 0.6);
  p.alvoZ = o.z + Math.sin(p.id) * (TIPOS[o.tipo].raio + 0.6);
  if (!mover(m, p, vel) && (p.x - o.x) ** 2 + (p.z - o.z) ** 2 > (TIPOS[o.tipo].raio + 2) ** 2) return;
  o.trabalhoFeito += (MINUTOS_POR_TICK / 60) * m.cfg.velocidadeConstrucao;
  o.ultimoTrabalho = m.minuto;
  p.energia = Math.max(0, p.energia - 0.3);
  if (o.trabalhoFeito >= trabalhoPedido(o)) concluir(m, o, p);
}

function entregar(m: Mundo, p: Pessoa, o: Construcao): void {
  const req = materiaisPedidos(o);
  for (const k of MATERIAIS) {
    const falta = (req[k] ?? 0) - o.entregue[k];
    if (falta <= 0 || p.carga[k] <= 0) continue;
    const q = Math.min(falta, p.carga[k]);
    o.entregue[k] += q;
    p.carga[k] -= q;
  }
  o.ultimoTrabalho = m.minuto;
  p.alvoRecurso = -1;
  m.mudouConstrucoes = true;
}

function concluir(m: Mundo, o: Construcao, quem: Pessoa): void {
  o.pronta = true;
  o.concluidaEm = m.minuto;
  m.mudouConstrucoes = true;
  const info = TIPOS[o.tipo];
  // quem trabalhou fica feliz e orgulhoso
  const envolvidos = m.pessoas.filter((pp) => pp.obraId === o.id);
  for (const pp of envolvidos) {
    pp.obraId = 0; pp.tarefa = ''; pp.estado = 'vagando'; pp.timer = 0;
    sentir(pp.emocoes, pp.p, 'felicidade', 25);
    // sobrou material nas costas? guarda em casa
    const casa = pp.larId ? m.construcoes.get(pp.larId) : undefined;
    if (casa && casa.guardado) for (const k of MATERIAIS) { casa.guardado[k] += pp.carga[k]; pp.carga[k] = 0; }
  }
  if (o.tipo === 'ampliacao') {
    const casa = m.construcoes.get(o.substitui);
    m.construcoes.delete(o.id);
    if (!casa) return;
    casa.quartos = (casa.quartos ?? 0) + 1;
    const dono = m.porId.get(casa.donoId) ?? quem;
    m.registrar('ampliacao', `${dono.nome} ${dono.sobrenome} ampliou a casa: agora cabem ${capacidade(casa)} pessoas.`, [dono.id, ...envolvidos.filter((x) => x !== dono).slice(0, 5).map((x) => x.id)], 2);
    m.marco('primeira-ampliacao', `🧱 A família ${dono.sobrenome} fez a primeira ampliação de casa da história.`, [dono.id], casa.x, casa.z);
    return;
  }
  if (info.lar) {
    const antiga = o.substitui ? m.construcoes.get(o.substitui) : undefined;
    if (antiga) {
      o.estoque = antiga.estoque;
      o.quartos = Math.min(antiga.quartos ?? 0, info.maxQuartos);
      if (antiga.guardado) for (const k of MATERIAIS) o.guardado[k] += antiga.guardado[k];
      // ampliação que ainda não terminou na casa velha: passa para a nova
      for (const x of m.construcoes.values()) if (x.tipo === 'ampliacao' && x.substitui === antiga.id) x.substitui = o.id;
      for (const pp of m.pessoas) if (pp.larId === antiga.id) pp.larId = o.id;
      m.construcoes.delete(antiga.id);
    }
    // o dono e a família passam a morar aqui
    const dono = m.porId.get(o.donoId) ?? quem;
    for (const pp of [dono, m.porId.get(dono.parceiroId)]) if (pp && (!pp.larId || !m.construcoes.get(pp.larId))) pp.larId = o.id;
    for (const pp of m.pessoas) if ((pp.maeId === dono.id || pp.paiId === dono.id) && m.idadeAnos(pp) < 16) pp.larId = o.id;
    m.registrar('casa', `${dono.nome} terminou ${antiga ? 'a nova casa' : 'o próprio lar'}: ${info.nome.toLowerCase()} ${info.emoji}.`, [dono.id, ...envolvidos.filter((x) => x !== dono).map((x) => x.id)], 2);
    m.marco(`primeira-${o.tipo}`, `${info.emoji} ${dono.nome} construiu ${info.feminino ? 'a primeira' : 'o primeiro'} ${info.nome.toLowerCase()} da história.`, [dono.id], o.x, o.z);
  } else {
    m.registrar('obra-pronta', `${info.emoji} Ficou pront${info.feminino ? 'a' : 'o'}: ${info.nome.toLowerCase()}${envolvidos.length > 1 ? `, feita por ${envolvidos.length} pessoas` : ''}.`, envolvidos.slice(0, 6).map((x) => x.id), info.comunitaria ? 2 : 1);
    if (!info.comunitaria) m.marco(`primeira-${o.tipo}`, `${info.emoji} ${quem.nome} fez ${info.feminino ? 'a primeira' : 'o primeiro'} ${info.nome.toLowerCase()} da história.`, [quem.id], o.x, o.z);
    else m.marco(`primeira-${o.tipo}`, `${info.emoji} ${quem.nome} e o grupo fizeram ${info.feminino ? 'a primeira' : 'o primeiro'} ${info.nome.toLowerCase()} da história.`, [quem.id], o.x, o.z);
  }
}

// ------------------------------------------------------------
// TODO DIA: obras abandonadas, casas vazias, descobertas
// ------------------------------------------------------------
export function diaDasConstrucoes(m: Mundo): void {
  const moradores = new Map<number, number>();
  for (const p of m.pessoas) if (p.larId) moradores.set(p.larId, (moradores.get(p.larId) ?? 0) + 1);
  for (const o of [...m.construcoes.values()]) {
    const parada = (m.minuto - o.ultimoTrabalho) / MINUTOS_POR_DIA;
    if (!o.pronta && parada > (o.comunitaria ? 90 : 45)) {
      // obra esquecida: desmancha (o material se perde)
      for (const p of m.pessoas) if (p.obraId === o.id) p.obraId = 0;
      m.construcoes.delete(o.id);
      m.mudouConstrucoes = true;
      continue;
    }
    if (o.pronta && TIPOS[o.tipo].lar) {
      const vazia = !moradores.get(o.id);
      if (vazia && !o.abandonada) { o.abandonada = true; o.ultimoTrabalho = m.minuto; m.mudouConstrucoes = true; }
      else if (!vazia && o.abandonada) o.abandonada = false;
      // casa vazia por mais de 2 anos desaba
      if (o.abandonada && (m.minuto - o.ultimoTrabalho) / MINUTOS_POR_DIA > 2 * m.cfg.diasPorAno) { m.construcoes.delete(o.id); m.mudouConstrucoes = true; }
    }
  }
}

/** Descobertas de técnicas de construção (como a domesticação): curiosidade + abertura + contato com o material. */
export function tentarDescobrir(m: Mundo, p: Pessoa): void {
  const e = p.emocoes, t = p.p;
  if (t.abertura < 35 || m.idadeAnos(p) < 16) return;
  // quanto mais curiosa e aberta a experiências, mais chance (sem exigir estar curiosa no exato momento)
  const facil = m.cfg.facilidadeDescobertas * (0.3 + (e.curiosidade / 100) * 0.7 + (t.abertura - 35) / 100);
  if (!p.conhece.has('adobe') && m.rng.chance(0.0004 * facil)) {
    // perto de barro (na beira da água) e tendo construído algo
    const lar = p.larId ? m.construcoes.get(p.larId) : undefined;
    let perto = false;
    m.recursos.gradeBarro.vizinhos(p.x, p.z, 25, () => { perto = true; return true; });
    if (perto && lar && lar.pronta) descobrir(m, p, 'adobe', 'misturou barro com palha e percebeu que, seco ao sol, vira um tijolo forte');
  } else if (p.conhece.has('adobe') && !p.conhece.has('alvenaria') && m.rng.chance(0.0008 * facil)) {
    const lar = p.larId ? m.construcoes.get(p.larId) : undefined;
    let pedra = false;
    m.recursos.gradePedras.vizinhos(p.x, p.z, 100, () => { pedra = true; return true; });
    if (pedra && lar && lar.pronta && TIPOS[lar.tipo].nivel >= 3) descobrir(m, p, 'alvenaria', 'aprendeu a encaixar pedras com barro para fazer paredes que duram muito');
  }
}

function descobrir(m: Mundo, p: Pessoa, chave: string, como: string): void {
  p.conhece.add(chave);
  sentir(p.emocoes, p.p, 'felicidade', 30);
  sentir(p.emocoes, p.p, 'curiosidade', 20);
  const primeiro = !m.marcos.has(`descoberta-${chave}`);
  m.registrar('descoberta', `${p.nome} ${como}: descobriu como ${CONHECIMENTOS[chave]}.`, [p.id], primeiro ? 3 : 2, textoMotivo(p, ['curiosidade', 'abertura']));
  m.marco(`descoberta-${chave}`, `💡 ${p.nome} foi a primeira pessoa a descobrir como ${CONHECIMENTOS[chave]}.`, [p.id]);
}

/** Guardar e pegar comida no lar (a família divide). */
export function usarEstoqueDoLar(m: Mundo, p: Pessoa): void {
  const lar = p.larId ? m.construcoes.get(p.larId) : undefined;
  if (!lar || !lar.pronta) return;
  if ((p.x - lar.x) ** 2 + (p.z - lar.z) ** 2 > 6 * 6) return;
  let cap = TIPOS[lar.tipo].estoque;
  for (const o of m.construcoes.values()) if (o.tipo === 'deposito' && o.pronta && (o.x - lar.x) ** 2 + (o.z - lar.z) ** 2 < 15 * 15) cap += TIPOS.deposito.estoque;
  if (p.comida > 1 && lar.estoque < cap) { const q = Math.min(p.comida - 1, cap - lar.estoque); lar.estoque += q; p.comida -= q; }
  if (p.fome > 45 && lar.estoque >= 1) { const q = Math.min(lar.estoque, 2); lar.estoque -= q; p.fome = Math.max(0, p.fome - q * m.cfg.saciedadeFruta); }
}

/** Celeiro: quem tem sobra doa (se for gentil); quem tem fome pega. */
export function usarCeleiro(m: Mundo, p: Pessoa): boolean {
  for (const o of m.construcoes.values()) {
    if (o.tipo !== 'celeiro' || !o.pronta || o.grupoId !== p.grupoId) continue;
    if ((p.x - o.x) ** 2 + (p.z - o.z) ** 2 > 8 * 8) continue;
    if (p.comida > 6 && p.p.amabilidade > 50 && o.estoque < TIPOS.celeiro.estoque) { const q = p.comida - 4; o.estoque += q; p.comida -= q; }
    if (p.fome > 55 && o.estoque >= 1) { const q = Math.min(o.estoque, 3); o.estoque -= q; p.fome = Math.max(0, p.fome - q * m.cfg.saciedadeFruta); return true; }
  }
  return false;
}

export function celeiroComComida(m: Mundo, p: Pessoa): Construcao | undefined {
  let melhor: Construcao | undefined, dMin = 70 * 70;
  for (const o of m.construcoes.values()) {
    if (o.tipo !== 'celeiro' || !o.pronta || o.grupoId !== p.grupoId || o.estoque < 1) continue;
    const d = (p.x - o.x) ** 2 + (p.z - o.z) ** 2;
    if (d < dMin) { dMin = d; melhor = o; }
  }
  return melhor;
}

export function fogueiraPerto(m: Mundo, p: Pessoa, raio: number): Construcao | undefined {
  for (const o of m.construcoes.values()) {
    if (o.tipo === 'fogueira' && o.pronta && (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < raio * raio) return o;
  }
  return undefined;
}
