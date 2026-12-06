/**
 * EXPERIMENTO: TSUNAMI ANUNCIADO
 * ------------------------------------------------------------
 * A cidade fica na costa (mar a leste, morro a oeste). No primeiro dia,
 * cientistas avisam: daqui a N anos um tsunami vai chegar.
 *
 * Ninguém obriga ninguém a nada. A simulação só dá a cada pessoa:
 *  - um "alerta" (0–100): quanto ela acredita no aviso e se preocupa;
 *  - liberdade para agir: mudar para longe da costa, ir embora da cidade,
 *    votar em quem promete proteção (ou em quem promete menos imposto).
 *
 * E dá ao prefeito eleito a decisão do orçamento: gastar (ou não) com
 * sirenes, treinos de evacuação, muro de contenção e realocação de famílias.
 *
 * O alerta muda com o tempo como na vida real:
 *  - o perigo distante parece pequeno (desconto do futuro) e vai sendo esquecido;
 *  - novos relatórios científicos, tremores e notícias de outros países reacendem o medo;
 *  - céticos espalham que "é mentira";
 *  - a opinião passa de pessoa para pessoa nas conversas;
 *  - os filhos herdam o medo (ou o descaso) dos pais e aprendem na escola.
 *
 * No dia marcado a onda chega. O resultado depende do que a cidade decidiu.
 */
import type { Mundo } from './mundo';
import type { Pessoa } from './entidades';
import { chaveCasa, predioDe, NOME_PLATAFORMA, type Plataforma, type Predio } from './cidade';
import { sentir } from './emocoes';
import { MINUTOS_POR_DIA as DIA, MINUTOS_POR_TICK } from './config';

export type FaseTsunami = 'espera' | 'alarme' | 'onda' | 'inundado' | 'depois';
export type Obra = 'sirenes' | 'preparo' | 'muro' | 'realocacao';
export const NOME_OBRA: Record<Obra, string> = { sirenes: 'sirenes de alerta', preparo: 'treinos de evacuação', muro: 'muro de contenção', realocacao: 'mudar famílias da costa' };

export interface PrefeitoTsunami { id: number; nome: string; ano: number; plataforma: Plataforma; prevencao: number; alerta: number; plano: Obra[] }

export interface EstadoTsunami {
  chegada: number; // minuto em que a onda chega
  alturaReal: number; // ninguém na cidade sabe
  estimativa: [number, number]; // o que os cientistas dizem (metros)
  fase: FaseTsunami;
  alarmeEm: number;
  frente: number; // x da frente da onda
  nivel: number; // altura da água (visual)
  alturaEfetiva: number; // altura que passou do muro
  limite: number; // até onde a água chegou (x)
  muro: number; muroMeta: number; // metros construídos / planejados
  sirenes: boolean;
  preparo: number; // 0–1: quanto o povo sabe o que fazer na hora
  plano: Obra[]; // ordem das obras do prefeito atual
  realocados: number; emigrados: number; mudaramSozinhos: number;
  gasto: number; gastos: Record<Obra, number>;
  prefeitos: PrefeitoTsunami[];
  alertaHist: number[]; // média por ano
  relatorio: string[];
  mortos: number; fugiram: number; destruidos: number; moradoresRiscoNaHora: number; populacaoNaHora: number;
  proximoRelatorio: number; // ano do próximo relatório científico
}

const anoEmMin = (m: Mundo) => m.cfg.diasPorAno * DIA;
/** Até onde a água entra na cidade para uma onda de h metros (x a partir da costa). */
export function alcanceDe(m: Mundo, h: number): number { const L = m.cidade!.L; return Math.max(0, h) * (2 * L) / 20; }
/** Linha (x) até onde os cientistas acham que a água pode chegar: a oeste dela é seguro. */
export function linhaRisco(m: Mundo): number { const t = m.cidade!.tsunami!; return m.cidade!.L - alcanceDe(m, t.estimativa[1] - t.muro); }
export function emRisco(m: Mundo, pr: Predio | undefined): boolean { return !!pr && pr.x + pr.w / 2 > linhaRisco(m); }
export function anosRestantes(m: Mundo): number { const t = m.cidade!.tsunami!; return Math.max(0, (t.chegada - m.minuto) / anoEmMin(m)); }
export function alertaMedio(m: Mundo, soAdultos = true): number {
  let s = 0, n = 0;
  for (const p of m.pessoas) if (p.cid && (!soAdultos || m.idadeAnos(p) >= 16)) { s += p.cid.alerta ?? 0; n++; }
  return n ? s / n : 0;
}

/** Quanto a pessoa confia na ciência (0–1). */
function confianca(m: Mundo, p: Pessoa): number {
  const d = p.cid!;
  // cada pessoa tem um jeito próprio de encarar avisos (história de vida, família, o que lê…)
  const jeito = (((p.id * 2654435761) >>> 0) % 1000) / 1000 - 0.5;
  return Math.max(0.05, Math.min(1, 0.1 + d.escolaridade * 0.11 + (p.p.abertura - 50) / 90 + (p.p.responsabilidade - 50) / 220 + m.cfg.tsunamiCerteza * 0.35 + jeito * 0.35));
}
/** Para onde o alerta de cada pessoa tende a ir sozinho (sem notícias novas). */
function alvoAlerta(m: Mundo, p: Pessoa): number {
  const conf = confianca(m, p);
  // horizonte: quem confia na ciência e é responsável pensa mais no futuro distante
  const horizonte = 4 + 20 * conf * (p.p.responsabilidade / 100);
  const urg = 1 / (1 + anosRestantes(m) / horizonte); // longe = parece pequeno
  return 100 * conf ** 0.7 * (0.45 + 0.55 * urg) * (1 - protecaoSentida(m) * 0.6) + (p.p.instabilidade - 50) * 0.3;
}
/** Quanto o povo se sente protegido pelo que já foi feito (0–1): ver o muro pronto acalma. */
export function protecaoSentida(m: Mundo): number {
  const t = m.cidade!.tsunami!;
  return Math.min(1, Math.min(1, t.muro / Math.max(1, t.estimativa[1])) ** 1.5 * 0.75 + (t.sirenes ? 0.1 : 0) + t.preparo * 0.15);
}
function mexer(p: Pessoa, v: number): void { if (p.cid) p.cid.alerta = Math.max(0, Math.min(100, (p.cid.alerta ?? 0) + v)); }

// ------------------------------------------------------------
// COMEÇO: o aviso dos cientistas
// ------------------------------------------------------------
export function criarTsunami(m: Mundo): void {
  const c = m.cidade!, cfg = m.cfg;
  const rng = m.rng;
  const real = cfg.tsunamiAltura * rng.entre(0.78, 1.25);
  const hora = rng.inteiro(5, 21) * 60 + rng.inteiro(0, 5) * 10;
  const chegada = m.minuto + Math.round(cfg.tsunamiAnos * cfg.diasPorAno) * DIA - (m.minuto % DIA) + hora;
  const incerteza = 0.35 * (1.2 - cfg.tsunamiCerteza);
  c.tsunami = {
    chegada, alturaReal: +real.toFixed(1),
    estimativa: [+(cfg.tsunamiAltura * (1 - incerteza)).toFixed(1), +(cfg.tsunamiAltura * (1 + incerteza)).toFixed(1)],
    fase: 'espera', alarmeEm: -1, frente: 0, nivel: 0, alturaEfetiva: 0, limite: c.L,
    muro: 0, muroMeta: 0, sirenes: false, preparo: 0, plano: [],
    realocados: 0, emigrados: 0, mudaramSozinhos: 0, gasto: 0, gastos: { sirenes: 0, preparo: 0, muro: 0, realocacao: 0 },
    prefeitos: [], alertaHist: [], relatorio: [],
    mortos: 0, fugiram: 0, destruidos: 0, moradoresRiscoNaHora: 0, populacaoNaHora: 0,
    proximoRelatorio: 10,
  };
  for (const p of m.pessoas) if (p.cid) p.cid.alerta = Math.max(0, Math.min(100, alvoAlerta(m, p) + 45 * cfg.tsunamiCerteza * confianca(m, p) + rng.normal(0, 16)));
  const t = c.tsunami;
  m.evento(`🔬 AVISO DOS CIENTISTAS: uma falha no fundo do mar vai gerar um tsunami que atinge ${c.nome} daqui a ${cfg.tsunamiAnos} anos. Altura prevista: ${t.estimativa[0]} a ${t.estimativa[1]} metros. O que a cidade vai fazer?`, 'marco');
  m.registrar('tsunami-aviso', `🌊 A notícia do tsunami se espalhou. ${Math.round(fracaoQueAcredita(m) * 100)}% dos adultos levaram a sério.`, [], 3);
  revisarPrefeito(m, true);
}

export function fracaoQueAcredita(m: Mundo): number {
  let s = 0, n = 0;
  for (const p of m.pessoas) if (p.cid && m.idadeAnos(p) >= 16) { n++; if ((p.cid.alerta ?? 0) >= 50) s++; }
  return n ? s / n : 0;
}

// ------------------------------------------------------------
// POLÍTICA: o que o prefeito decide
// ------------------------------------------------------------
/** Plano de obras conforme o jeito do prefeito. */
function planoDe(p: Pessoa): Obra[] {
  const plano: Obra[] = ['sirenes', 'preparo'];
  if (p.p.amabilidade > 58 && p.p.responsabilidade <= 62) plano.push('realocacao', 'muro');
  else plano.push('muro', 'realocacao');
  return plano;
}
/** Quanto do dinheiro livre o prefeito põe na prevenção (0–1). */
function prevencaoDe(m: Mundo, p: Pessoa, pl: Plataforma): number {
  const proprio = Math.max(0, Math.min(1, ((p.cid?.alerta ?? 0) - 30) / 60));
  const povo = Math.max(0, Math.min(1, (alertaMedio(m) - 30) / 55));
  const ouve = 0.2 + p.p.amabilidade / 200; // quem é mais amável escuta mais o povo
  let v = proprio * (1 - ouve) + povo * ouve;
  if (pl === 'prevencao') v = Math.max(0.55, v);
  if (pl === 'economia') v *= 0.6; // prometeu imposto baixo: corta gastos
  return +Math.min(0.95, v).toFixed(2);
}

/** Chamado todo dia: se o prefeito mudou, ele faz o plano dele. Uma vez por ano revisa. */
function revisarPrefeito(m: Mundo, forcar = false): void {
  const c = m.cidade!, t = c.tsunami!;
  const p = m.porId.get(c.prefeitoId);
  if (!p) return;
  const ultimo = t.prefeitos[t.prefeitos.length - 1];
  const novo = !ultimo || ultimo.id !== p.id;
  if (!novo && !forcar && m.diaDoAno !== 1) return;
  const prev = prevencaoDe(m, p, c.plataforma);
  const antes = c.politica.prevencao ?? 0;
  c.politica.prevencao = prev;
  t.plano = planoDe(p);
  t.muroMeta = Math.max(t.muro, prev < 0.15 ? 0 : p.p.responsabilidade > 55 ? t.estimativa[1] + 1 : (t.estimativa[0] + t.estimativa[1]) / 2);
  // imposto extra para a proteção (quem prometeu menos imposto não sobe)
  const base = c.plataforma === 'economia' ? 0.1 : c.plataforma === 'social' ? 0.2 : c.plataforma === 'prevencao' ? 0.18 : 0.15;
  c.politica.imposto = +(base + (c.plataforma === 'economia' ? 0 : prev * 0.06)).toFixed(3);
  if (novo) {
    t.prefeitos.push({ id: p.id, nome: `${p.nome} ${p.sobrenome}`, ano: m.ano, plataforma: c.plataforma, prevencao: prev, alerta: Math.round(p.cid?.alerta ?? 0), plano: [...t.plano] });
    const txt = prev >= 0.5 ? `vai priorizar a proteção contra o tsunami (${Math.round(prev * 100)}% da verba livre): ${t.plano.map((o) => NOME_OBRA[o]).join(' → ')}`
      : prev >= 0.2 ? `vai gastar um pouco com o tsunami (${Math.round(prev * 100)}% da verba livre)`
      : prev > 0 ? 'acha que o tsunami pode esperar e quase não vai gastar com isso' : 'acha que o tsunami não é prioridade e não vai gastar nada com ele';
    m.registrar('tsunami-politica', `🏛️ ${p.nome} ${p.sobrenome} ${txt}.`, [p.id], 3, `alerta do prefeito ${Math.round(p.cid?.alerta ?? 0)} · média do povo ${Math.round(alertaMedio(m))}`);
  } else if (Math.abs(prev - antes) > 0.15) {
    m.registrar('tsunami-politica', `🏛️ ${p.nome} ${prev > antes ? 'aumentou' : 'cortou'} a verba contra o tsunami (${Math.round(antes * 100)}% → ${Math.round(prev * 100)}%).`, [p.id], 2);
  }
}

/** Plataforma de quem está muito preocupado com o tsunami. */
export function querPrevencao(p: Pessoa): boolean {
  return (p.cid?.alerta ?? 0) > 66 && p.p.responsabilidade > 42;
}

/**
 * Ativista: na campanha, a pessoa mais preocupada (e que gosta de falar) pode se candidatar
 * pela proteção — assim o eleitor sempre tem uma escolha real.
 */
export function ativista(m: Mundo, jaCandidatos: number[]): Pessoa | undefined {
  const t = m.cidade?.tsunami;
  if (!t || t.fase !== 'espera') return undefined;
  let melhor: Pessoa | undefined, nota = 0;
  for (const p of m.pessoas) {
    const a = p.cid?.alerta ?? 0, i = m.idadeAnos(p);
    if (a < 60 || i < 25 || i > 72 || !p.cid || p.cid.presoAte > m.minuto || jaCandidatos.includes(p.id)) continue;
    const n = a + p.p.extroversao * 0.6 + p.p.responsabilidade * 0.3;
    if (n > nota) { nota = n; melhor = p; }
  }
  // quanto mais gente preocupada, mais fácil aparecer alguém disposto
  return melhor && m.rng.chance(0.35 + fracaoQueAcredita(m)) ? melhor : undefined;
}

/** Peso extra do tsunami no voto de uma pessoa. */
export function votoTsunami(_m: Mundo, p: Pessoa, pl: Plataforma, alertaCand: number): number {
  const a = p.cid?.alerta ?? 0;
  let n = 0;
  if (pl === 'prevencao') n += (a - 45) * 0.75 - (p.dinheiro < 600 ? 6 : 0);
  // quem está com medo desconfia de quem não liga para o perigo (e vice-versa)
  n -= Math.abs(a - alertaCand) * 0.12;
  return n;
}

// ------------------------------------------------------------
// TODO DIA
// ------------------------------------------------------------
export function diaTsunami(m: Mundo): void {
  const c = m.cidade!, t = c.tsunami!, cfg = m.cfg;
  if (t.fase === 'inundado' && m.minuto > t.chegada + DIA) { t.fase = 'depois'; t.nivel = 0; m.mudouConstrucoes = true; }
  if (t.fase === 'depois' || t.fase === 'inundado') { ajudaHumanitaria(m); return; }
  if (t.fase !== 'espera') return;
  revisarPrefeito(m);
  const dpa = cfg.diasPorAno;
  const restam = anosRestantes(m);
  const educ = (c.politica.educacao / 0.3) * (t.preparo > 0 ? 1.5 : 1);
  for (const p of m.pessoas) {
    const d = p.cid;
    if (!d) continue;
    const idade = m.idadeAnos(p);
    if (d.alerta === undefined) {
      // nasceu agora: herda o jeito de pensar da casa
      const mae = m.porId.get(p.maeId) ?? m.porId.get(p.paiId);
      d.alerta = mae?.cid?.alerta ?? 30;
    }
    // esquecer / desconto do futuro: volta devagar para o "normal" da pessoa
    const alvo = alvoAlerta(m, p);
    d.alerta += (alvo - d.alerta) * (60 / dpa) * 0.012;
    // escola: crianças aprendem sobre o tsunami (mais se a prefeitura investe em preparo)
    if (idade >= 6 && idade < 18 && d.escola) d.alerta += (65 - d.alerta) * 0.002 * educ * (60 / dpa);
    d.alerta = Math.max(0, Math.min(100, d.alerta));
  }
  // ---- decisões pessoais (cada família pensa nisso de vez em quando) ----
  const casas = new Map<string, Pessoa[]>();
  for (const p of m.pessoas) if (p.cid?.casa) { const k = chaveCasa(p.cid.casa, p.cid.apto); if (!casas.has(k)) casas.set(k, []); casas.get(k)!.push(p); }
  const cadaQuantos = Math.max(5, Math.round(dpa / 4));
  for (const [k, membros] of casas) {
    if ((m.dia + hash(k)) % cadaQuantos !== 0) continue;
    const adultos = membros.filter((o) => m.idadeAnos(o) >= 18);
    if (!adultos.length) continue;
    const chefe = adultos.reduce((a, b) => ((a.cid!.alerta ?? 0) > (b.cid!.alerta ?? 0) ? a : b));
    const a = chefe.cid!.alerta ?? 0;
    const dinheiro = adultos.reduce((s, o) => s + Math.max(0, o.dinheiro), 0);
    const pr = predioDe(m, chefe.cid!.casa);
    const urg = 1 + 3 / (1 + restam);
    // ir embora da cidade (o prefeito não abandona o cargo; quem se sente protegido fica)
    if (a > 82 && dinheiro > 25000 && !membros.some((o) => o.id === c.prefeitoId) && m.rng.chance(0.045 * urg * (1 - protecaoSentida(m)))) {
      m.registrar('tsunami-emigrou', `🧳 A família ${chefe.sobrenome} vendeu tudo e foi embora de ${c.nome} por medo do tsunami.`, membros.map((o) => o.id).slice(0, 4), 2, `alerta ${Math.round(a)}`);
      for (const o of membros) { m.emigrar(o); t.emigrados++; }
      continue;
    }
    // mudar para longe da costa
    if (emRisco(m, pr) && a > 62 && dinheiro > cfg.aluguelMedio * 2 && m.rng.chance(0.25 * urg)) {
      if (m.rng.chance(1 - protecaoSentida(m) * 0.8) && mudarParaZonaSegura(m, membros, false)) {
        t.mudaramSozinhos++;
        for (const o of adultos) o.dinheiro -= (cfg.aluguelMedio * 1.5) * (Math.max(0, o.dinheiro) / Math.max(1, dinheiro));
      }
    }
  }
  // ---- notícias que mexem com o medo (uma chance por ano em cada tipo) ----
  const porDia = 1 / dpa;
  if (m.ano >= t.proximoRelatorio || restam < 5 && m.diaDoAno === 1 && m.ano >= t.proximoRelatorio - 3) relatorioCientifico(m);
  if (m.rng.chance(0.22 * porDia)) noticia(m, `🌍 Um pequeno tremor de terra foi sentido em ${c.nome}. Muita gente lembrou do aviso do tsunami.`, 7);
  if (m.rng.chance(0.07 * porDia)) noticia(m, '📺 Um tsunami atingiu uma cidade de outro país e deixou milhares de mortos. As imagens chocaram todo mundo.', 20);
  if (m.rng.chance(0.18 * porDia)) {
    const n = cetico(m);
    if (n) m.registrar('tsunami-cetico', `📱 ${n.nome} viralizou dizendo que "esse tsunami é invenção dos cientistas para cobrar mais imposto". Muita gente acreditou.`, [n.id], 2);
    for (const p of m.pessoas) if (p.cid && p.p.abertura < 50) mexer(p, -9 * (1 - confianca(m, p)));
  }
  // ---- protesto: o povo cobra o prefeito ----
  const prefeito = m.porId.get(c.prefeitoId);
  if (cfg.permitirProtestos && prefeito && alertaMedio(m) > 58 && (c.politica.prevencao ?? 0) < 0.25 && c.protestoAte < m.minuto - 40 * DIA && m.rng.chance(4 * porDia)) {
    c.protestoAte = m.minuto + 5 * 60;
    m.registrar('protesto', `📢 Protesto na Praça Central: o povo quer que ${prefeito.nome} proteja a cidade do tsunami!`, [prefeito.id], 3);
    c.aprovacao = Math.max(0, c.aprovacao - 6);
  }
  // ---- história (um ponto por ano) ----
  if (m.diaDoAno === 1) t.alertaHist.push(Math.round(alertaMedio(m)));
  // ---- aviso final dos cientistas ----
  const diasFalta = Math.floor((t.chegada - m.minuto) / DIA);
  if (diasFalta === 30 || diasFalta === 7 || diasFalta === 1) {
    noticia(m, `⏳ Faltam ${diasFalta} dia(s) para o tsunami, dizem os cientistas.`, diasFalta === 1 ? 25 : 12);
  }
}

/** Depois da onda: comida e abrigo de fora (governo e doações) por alguns meses. */
function ajudaHumanitaria(m: Mundo): void {
  const t = m.cidade!.tsunami!;
  const dias = (m.minuto - t.chegada) / DIA;
  if (t.mortos + t.destruidos === 0 || dias > 120) return;
  for (const p of m.pessoas) if (p.fome > 35) p.fome = Math.max(0, p.fome - 60);
}

function hash(k: string): number { let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0; return Math.abs(h); }

function noticia(m: Mundo, texto: string, forca: number): void {
  m.registrar('tsunami-noticia', texto, [], 2);
  for (const p of m.pessoas) if (p.cid) mexer(p, forca * (0.4 + confianca(m, p) * 0.8));
}

function cetico(m: Mundo): Pessoa | undefined {
  let melhor: Pessoa | undefined, nota = -1;
  for (let i = 0; i < 25; i++) {
    const p = m.rng.escolher(m.pessoas);
    if (!p.cid || m.idadeAnos(p) < 18) continue;
    const n = p.p.extroversao + (100 - p.p.abertura) - (p.cid.alerta ?? 0);
    if (n > nota) { nota = n; melhor = p; }
  }
  return melhor;
}

function relatorioCientifico(m: Mundo): void {
  const c = m.cidade!, t = c.tsunami!;
  const restam = anosRestantes(m);
  // quanto mais perto, mais precisa a previsão
  const f = Math.max(0.06, 0.32 * (restam / m.cfg.tsunamiAnos) + 0.04);
  t.estimativa = [+(t.alturaReal * (1 - f)).toFixed(1), +(t.alturaReal * (1 + f)).toFixed(1)];
  t.proximoRelatorio = restam > 12 ? m.ano + 10 : m.ano + 2;
  noticia(m, `🔬 Novo relatório científico: o tsunami continua previsto para daqui a ${Math.round(restam)} ano(s). Onda de ${t.estimativa[0]} a ${t.estimativa[1]} metros. A água pode entrar até ${Math.round((alcanceDe(m, t.estimativa[1]) / (2 * c.L)) * 100)}% da cidade se nada for feito.`, 10 + (1 - restam / m.cfg.tsunamiAnos) * 15);
}

// ------------------------------------------------------------
// TODO MÊS: a prefeitura gasta (ou não) com a proteção
// ------------------------------------------------------------
export function mesTsunami(m: Mundo): void {
  const c = m.cidade!, t = c.tsunami!, cfg = m.cfg;
  if (t.fase !== 'espera') return;
  const pop = Math.max(1, m.pessoas.length);
  const prev = c.politica.prevencao ?? 0;
  // treino sem verba vai sendo esquecido; muro sem manutenção se desgasta
  t.preparo = Math.max(0, t.preparo - 0.012);
  const manutencao = t.muro * pop * 2;
  if (t.muro > 0) {
    if (c.caixa > manutencao) { c.caixa -= manutencao; pagarEmpresas(m, manutencao); t.gastos.muro += manutencao; t.gasto += manutencao; }
    else t.muro = Math.max(0, t.muro - 0.05);
  }
  if (prev <= 0) return;
  const reserva = pop * 600 * (1 - prev * 0.8);
  let verba = Math.max(0, c.caixa - reserva) * Math.min(0.9, prev * 1.1);
  const gastar = (o: Obra, v: number) => { c.caixa -= v; verba -= v; t.gasto += v; t.gastos[o] += v; pagarEmpresas(m, v); };
  for (const o of t.plano) {
    if (verba <= 0) break;
    if (o === 'sirenes' && !t.sirenes) {
      const custo = pop * 60;
      if (verba >= custo) { gastar(o, custo); t.sirenes = true; m.registrar('tsunami-obra', `🚨 ${c.nome} instalou sirenes de alerta de tsunami na costa.`, [c.prefeitoId], 3); m.mudouConstrucoes = true; }
      else break;
    } else if (o === 'preparo' && t.preparo < 0.95) {
      const custo = pop * 8;
      if (verba >= custo) {
        gastar(o, custo);
        t.preparo = Math.min(1, t.preparo + 0.05);
        if (t.preparo >= 0.3 && t.preparo < 0.35) m.registrar('tsunami-obra', `🏃 ${c.nome} fez um grande treino de evacuação: todo mundo aprendeu a fugir para o morro.`, [c.prefeitoId], 2);
        for (const p of m.pessoas) if (p.cid && m.rng.chance(0.3)) mexer(p, 1.5);
      }
    } else if (o === 'muro' && t.muro < t.muroMeta) {
      // obra grande: no máximo ~1,5 m por ano
      const porMes = 1.5 / (cfg.diasPorAno / 30);
      const custoMetro = pop * 1500;
      const metros = Math.min(porMes, t.muroMeta - t.muro, verba / custoMetro);
      if (metros < 0.02) continue;
      gastar(o, metros * custoMetro);
      const antes = Math.floor(t.muro);
      t.muro = +(t.muro + metros).toFixed(2);
      if (antes === 0 && t.muro > 0) m.registrar('tsunami-obra', `🧱 Começou a construção do muro de contenção de ${c.nome} (meta: ${t.muroMeta.toFixed(1)} m).`, [c.prefeitoId], 3);
      if (Math.floor(t.muro) > antes && Math.floor(t.muro) % 3 === 0) m.registrar('tsunami-obra', `🧱 O muro de contenção chegou a ${Math.floor(t.muro)} metros.`, [], 2);
      m.mudouConstrucoes = true;
    } else if (o === 'realocacao') {
      // ajuda as famílias da costa a se mudarem (paga a mudança e o aluguel novo)
      const custo = 22000;
      let feitas = 0;
      while (verba >= custo && feitas < 3) {
        const fam = familiaEmRisco(m);
        if (!fam || !mudarParaZonaSegura(m, fam, true)) break;
        gastar(o, custo); t.realocados++; feitas++;
      }
    }
  }
}

function pagarEmpresas(m: Mundo, v: number): void {
  const empresas = m.cidade!.predios.filter((pr) => pr.aberto && !pr.publico && (pr.tipo === 'escritorio' || pr.tipo === 'fabrica'));
  for (const e of empresas) { e.caixa += v / empresas.length; e.receitaMes += v / empresas.length; }
}

function familiaEmRisco(m: Mundo): Pessoa[] | null {
  const c = m.cidade!;
  // a mais perto do mar primeiro
  let melhor: Pessoa | undefined, x = -1e9;
  for (const p of m.pessoas) {
    if (!p.cid?.casa || m.idadeAnos(p) < 18) continue;
    const pr = predioDe(m, p.cid.casa);
    if (pr && emRisco(m, pr) && pr.x > x) { x = pr.x; melhor = p; }
  }
  if (!melhor) return null;
  const k = chaveCasa(melhor.cid!.casa, melhor.cid!.apto);
  return m.pessoas.filter((o) => o.cid && chaveCasa(o.cid.casa, o.cid.apto) === k && c);
}

/** Muda a família para uma casa vazia longe do mar. Se não houver, a prefeitura (pagando) aumenta um prédio. */
function mudarParaZonaSegura(m: Mundo, membros: Pessoa[], prefeituraPaga: boolean): boolean {
  const c = m.cidade!, t = c.tsunami!;
  const ocupadas = new Set<string>();
  for (const o of m.pessoas) if (o.cid?.casa) ocupadas.add(chaveCasa(o.cid.casa, o.cid.apto));
  const linha = linhaRisco(m);
  let alvo: [Predio, number] | undefined;
  const seguros = c.predios.filter((pr) => pr.destruidoAte < 0 && pr.x + pr.w / 2 <= linha && (pr.tipo === 'casa' || pr.tipo === 'predio'));
  for (const pr of seguros) {
    if (pr.tipo === 'casa' && !ocupadas.has(chaveCasa(pr.id, 0))) { alvo = [pr, 0]; break; }
    if (pr.tipo === 'predio') for (let a = 1; a <= pr.unidades && !alvo; a++) { const apto = Math.ceil(a / 4) * 100 + ((a - 1) % 4) + 1; if (!ocupadas.has(chaveCasa(pr.id, apto))) alvo = [pr, apto]; }
    if (alvo) break;
  }
  if (!alvo && prefeituraPaga) {
    // "verticalizar": mais um andar (4 apartamentos) num prédio do lado seguro
    const pr = seguros.filter((x) => x.tipo === 'predio' && x.andares < 16).sort((a, b) => a.andares - b.andares)[0];
    if (pr && c.caixa > 40000) {
      c.caixa -= 40000; t.gasto += 40000; t.gastos.realocacao += 40000; pagarEmpresas(m, 40000);
      pr.andares++; pr.unidades += 4; m.mudouConstrucoes = true;
      alvo = [pr, Math.ceil(pr.unidades / 4) * 100 + 1];
      m.registrar('tsunami-obra', `🏗️ A prefeitura aumentou o prédio da ${pr.rua}, ${pr.numero} (agora ${pr.andares} andares) para receber famílias da costa.`, [], 1);
    }
  }
  if (!alvo) return false;
  const [pr, apto] = alvo;
  const velha = chaveCasa(membros[0].cid!.casa, membros[0].cid!.apto);
  const nova = chaveCasa(pr.id, apto);
  c.despensa[nova] = (c.despensa[nova] ?? 0) + (c.despensa[velha] ?? 0);
  c.despensa[velha] = 0;
  c.dividas[nova] = 0; c.proprietarios[nova] = !!c.proprietarios[velha];
  for (const o of membros) { o.cid!.casa = pr.id; o.cid!.apto = apto; }
  m.registrar('tsunami-mudanca', `🏠 A família ${membros[0].sobrenome} ${prefeituraPaga ? 'foi realocada pela prefeitura' : 'se mudou por conta própria'} para longe do mar (${pr.rua}).`, membros.map((o) => o.id).slice(0, 4), 1);
  return true;
}

// ------------------------------------------------------------
// CONVERSAS: a opinião passa de um para o outro
// ------------------------------------------------------------
export function conversaTsunami(m: Mundo, a: Pessoa, b: Pessoa): void {
  const t = m.cidade?.tsunami;
  if (!t || t.fase !== 'espera' || !a.cid || !b.cid) return;
  const aa = a.cid.alerta ?? 0, ab = b.cid.alerta ?? 0;
  // "confiança limitada" (modelo de Deffuant): só escuta quem não pensa tão diferente.
  // Por isso a cidade forma grupos de opinião em vez de todo mundo concordar.
  const dif = Math.abs(aa - ab);
  if (dif < 4 || dif > 30 || !m.rng.chance(0.12)) return;
  // quem fala com mais emoção convence mais
  const fa = 0.015 + a.p.extroversao / 5000, fb = 0.015 + b.p.extroversao / 5000;
  b.cid.alerta = ab + (aa - ab) * fa;
  a.cid.alerta = aa + (ab - aa) * fb;
}

// ------------------------------------------------------------
// A HORA H: alarme e onda
// ------------------------------------------------------------
/** Chamado a cada tick no modo cidade. */
export function passoTsunami(m: Mundo): void {
  const c = m.cidade!, t = c.tsunami!;
  if (t.fase === 'espera') {
    t.alarmeEm = t.chegada - (t.sirenes ? 60 : 20);
    if (m.minuto >= t.alarmeEm) tocarAlarme(m);
    return;
  }
  if (t.fase === 'alarme' && m.minuto >= t.chegada) {
    t.fase = 'onda';
    t.alturaEfetiva = Math.max(0, +(t.alturaReal - t.muro).toFixed(1));
    t.frente = c.L + 14;
    t.limite = c.L - alcanceDe(m, t.alturaEfetiva);
    t.populacaoNaHora = m.pessoas.length;
    t.moradoresRiscoNaHora = m.pessoas.filter((p) => { const pr = predioDe(m, p.cid?.casa ?? 0); return pr && pr.x + pr.w / 2 > t.limite; }).length;
    if (t.alturaEfetiva <= 0.2) {
      t.fase = 'inundado'; t.nivel = 0;
      m.evento(`🌊🧱 O TSUNAMI CHEGOU — e o muro de ${t.muro.toFixed(1)} m SEGUROU a onda de ${t.alturaReal} m! ${c.nome} está a salvo.`, 'natureza');
      fecharRelatorio(m);
      return;
    }
    m.evento(`🌊 O TSUNAMI CHEGOU! Uma onda de ${t.alturaReal} m${t.muro > 0 ? ` passou por cima do muro de ${t.muro.toFixed(1)} m` : ''} e está entrando na cidade.`, 'natureza');
  }
  if (t.fase === 'onda') {
    // a onda avança 3 vezes (30 minutos): a cada passo atinge uma faixa da cidade
    const passo = (c.L + 14 - t.limite) / 3 + 0.01;
    const de = t.frente, ate = Math.max(t.limite, t.frente - passo);
    t.frente = ate;
    t.nivel = t.alturaEfetiva;
    atingir(m, ate, de);
    if (ate <= t.limite + 0.01) { t.fase = 'inundado'; fecharRelatorio(m); }
  }
}

function tocarAlarme(m: Mundo): void {
  const c = m.cidade!, t = c.tsunami!;
  t.fase = 'alarme';
  const minutos = t.chegada - m.minuto;
  m.evento(t.sirenes
    ? `🚨 AS SIRENES TOCARAM! O tsunami chega em ${minutos} minutos. Fujam para o morro!`
    : `😨 O mar recuou de repente na praia de ${c.nome}... Quem sabe o que isso significa começou a correr. Não há sirenes.`, 'natureza');
  for (const p of m.pessoas) {
    const d = p.cid;
    if (!d || d.presoAte > m.minuto) continue;
    const a = d.alerta ?? 0;
    const perto = p.x > c.L - 50 && !p.emCasa;
    let chance = t.sirenes ? 0.3 + t.preparo * 0.55 + a / 250 : (perto ? 0.15 + a / 220 + t.preparo * 0.3 : 0.03 + t.preparo * 0.15 + a / 900);
    if (p.estado === 'dormindo') chance *= t.sirenes ? 0.8 : 0.3;
    if (!m.rng.chance(Math.min(0.97, chance))) continue;
    fugir(m, p, minutos);
  }
  // pais levam os filhos pequenos junto
  for (const p of m.pessoas) {
    if (!p.cid || p.cid.fugiu || m.idadeAnos(p) >= 12) continue;
    const mae = m.porId.get(p.maeId) ?? m.porId.get(p.paiId);
    if (mae?.cid?.fugiu) fugir(m, p, minutos);
  }
  t.fugiram = m.pessoas.filter((p) => p.cid?.fugiu).length;
  m.registrar('tsunami-alarme', `🏃 ${t.fugiram} pessoa(s) começaram a fugir (${Math.round((t.fugiram / Math.max(1, m.pessoas.length)) * 100)}%).`, [], 3);
}

function fugir(m: Mundo, p: Pessoa, minutos: number): void {
  const c = m.cidade!, d = p.cid!;
  d.fugiu = true;
  // dá tempo de chegar ao morro? (a pé, correndo)
  const vel = 22 * 1.5 / MINUTOS_POR_TICK; // unidades por minuto
  const dist = Math.abs(p.x + c.L + 20) + 10;
  const ficar = m.cidade!.tsunami!.chegada + 8 * 60;
  if (dist / vel > minutos && (m.cidade!.tsunami!.preparo > 0.25 || p.p.responsabilidade > 60)) {
    // não dá: sobe num prédio alto perto (evacuação vertical)
    const alto = c.predios.filter((pr) => pr.andares >= 5 && pr.destruidoAte < 0).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (alto && Math.hypot(alto.x - p.x, alto.z - p.z) / vel < minutos) { partirFuga(m, p, alto.id, ficar); return; }
  }
  partirFuga(m, p, 0, ficar, [-c.L - 14 - m.rng.entre(0, 14), Math.max(-c.L, Math.min(c.L, p.z + m.rng.entre(-10, 10)))]);
}

function partirFuga(_m: Mundo, p: Pessoa, destino: number, ate: number, alvo?: [number, number]): void {
  // só marca o refúgio; a rotina da cidade (vidaCidade) faz a pessoa sair correndo no mesmo tick
  p.cid!.refugio = alvo ? [destino, alvo[0], alvo[1], ate] : [destino, 0, 0, ate];
}

/**
 * Fuga em andamento? Devolve o que fazer: 'partir' (sair agora para o refúgio),
 * 'esperar' (já está lá ou a caminho) ou null (vida normal).
 */
export function fuga(m: Mundo, p: Pessoa): 'partir' | 'esperar' | null {
  const t = m.cidade?.tsunami, d = p.cid;
  if (!t || !d?.fugiu || !d.refugio) return null;
  if (m.minuto > d.refugio[3] || t.fase === 'depois') { d.fugiu = false; d.refugio = undefined; return null; }
  if (d.atividade !== 'fugindo') return 'partir';
  return 'esperar';
}

/** A água passa pela faixa x ∈ [ate, de]. */
function atingir(m: Mundo, ate: number, de: number): void {
  const c = m.cidade!, t = c.tsunami!;
  const h = t.alturaEfetiva;
  const prof = (x: number) => h * Math.max(0, Math.min(1, (x - t.limite) / Math.max(1, c.L - t.limite)) * 0.85 + 0.15);
  for (const p of [...m.pessoas]) {
    if (!p.cid || p.x < ate || p.x > de + 30) continue;
    const d = p.cid;
    const pr = !d.rota && d.lugar ? predioDe(m, d.lugar) : undefined;
    const fundo = prof(p.x);
    const idade = m.idadeAnos(p);
    let vive: number;
    if (pr && p.emCasa && pr.andares >= 5) vive = 0.95;
    else if (pr && p.emCasa && pr.andares >= 3) vive = fundo < 7 ? 0.8 : 0.45;
    else if (pr && p.emCasa) vive = fundo < 3 ? 0.65 : 0.2;
    else vive = fundo < 1.5 ? 0.7 : fundo < 4 ? 0.3 : 0.1;
    if (d.deCarro) vive *= 0.5;
    if (idade < 10 || idade > 70) vive *= 0.65;
    if (m.rng.chance(vive)) { sentir(p.emocoes, p.p, 'medo', 90); sentir(p.emocoes, p.p, 'tristeza', 40); continue; }
    t.mortos++;
    m.morrer(p, 'tsunami');
  }
  for (const pr of c.predios) {
    if (pr.destruidoAte >= 0 || pr.x + pr.w / 2 < ate || pr.x - pr.w / 2 > de) continue;
    if (pr.tipo === 'parque' || pr.tipo === 'praca') continue;
    const fundo = prof(pr.x);
    const cai = pr.andares <= 2 ? fundo > 2 : pr.andares <= 4 ? fundo > 5 : fundo > 10;
    if (!cai) continue;
    pr.destruidoAte = m.minuto + m.rng.inteiro(120, 400) * DIA;
    pr.fogo = 0; t.destruidos++;
    for (const p of m.pessoas) if (p.cid?.casa === pr.id) { p.cid.casa = 0; p.cid.apto = 0; sentir(p.emocoes, p.p, 'tristeza', 50); }
  }
  m.mudouConstrucoes = true;
}

function fecharRelatorio(m: Mundo): void {
  const c = m.cidade!, t = c.tsunami!;
  const fmtR = (v: number) => `R$ ${Math.round(v).toLocaleString('pt-BR')}`;
  const r: string[] = [];
  r.push(`🌊 Onda real: ${t.alturaReal} m (previsão final: ${t.estimativa[0]}–${t.estimativa[1]} m) · chegou no ano ${m.ano}`);
  r.push(t.muro > 0 ? `🧱 Muro: ${t.muro.toFixed(1)} m (${t.muro >= t.alturaReal ? 'segurou' : `a água passou ${(t.alturaReal - t.muro).toFixed(1)} m por cima`})` : '🧱 Muro: nunca foi construído');
  r.push(`🚨 Sirenes: ${t.sirenes ? 'sim' : 'não'} · 🏃 treino de evacuação: ${Math.round(t.preparo * 100)}%`);
  r.push(`🏃 Fugiram a tempo: ${t.fugiram} · 🏠 famílias realocadas pela prefeitura: ${t.realocados} · mudaram sozinhas: ${t.mudaramSozinhos} · 🧳 foram embora: ${t.emigrados} pessoas`);
  r.push(`⚰️ Mortos: ${t.mortos} de ${t.populacaoNaHora} (${((t.mortos / Math.max(1, t.populacaoNaHora)) * 100).toFixed(1)}%) · 💥 prédios destruídos: ${t.destruidos}`);
  r.push(`💰 Gasto com proteção em ${Math.round(m.cfg.tsunamiAnos)} anos: ${fmtR(t.gasto)} (muro ${fmtR(t.gastos.muro)}, sirenes ${fmtR(t.gastos.sirenes)}, treinos ${fmtR(t.gastos.preparo)}, realocação ${fmtR(t.gastos.realocacao)})`);
  r.push(`🗳️ Prefeitos: ${t.prefeitos.map((p) => `${p.nome} (ano ${p.ano}, ${NOME_PLATAFORMA[p.plataforma]}, ${Math.round(p.prevencao * 100)}%)`).join(' → ')}`);
  r.push(`📈 Alerta médio do povo por ano: ${t.alertaHist.join(', ')}`);
  t.relatorio = r;
  // ajuda de fora: governo e doações pagam parte da reconstrução (mercados e padarias primeiro)
  if (t.destruidos > 0) {
    const ajuda = t.populacaoNaHora * 1500 + t.destruidos * 25000;
    c.caixa += ajuda;
    m.registrar('tsunami-ajuda', `🤝 O governo e doações enviaram R$ ${Math.round(ajuda).toLocaleString('pt-BR')} e comida para ${c.nome}. A reconstrução começou.`, [], 3);
    for (const pr of c.predios) if (pr.destruidoAte >= 0 && (pr.tipo === 'mercado' || pr.tipo === 'padaria' || pr.tipo === 'hospital')) pr.destruidoAte = m.minuto + m.rng.inteiro(20, 45) * DIA;
  }
  m.evento(`📋 RESULTADO DO EXPERIMENTO: ${t.mortos} morte(s) (${((t.mortos / Math.max(1, t.populacaoNaHora)) * 100).toFixed(1)}% da cidade), ${t.destruidos} prédio(s) destruído(s). Veja o relatório no painel 🌊.`, 'marco');
  for (const p of m.pessoas) if (p.cid) p.cid.alerta = Math.max(p.cid.alerta ?? 0, 90);
}
