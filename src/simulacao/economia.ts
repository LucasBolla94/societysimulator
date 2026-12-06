// ============================================================
// ECONOMIA: guardar, conservar, trocar e (um dia) usar dinheiro.
//
// A ordem é a da história real:
//   1. GUARDAR — quem é previdente junta lenha, palha, barro… em casa
//      (e a comida guardada estraga, até alguém descobrir como CONSERVAR)
//   2. TROCA (escambo) — quem precisa de algo que o vizinho tem sobrando
//      oferece outra coisa em troca. Alguém precisa ter a ideia primeiro.
//   3. MOEDA — com muitas trocas, alguém percebe que é mais fácil usar
//      conchas raras da praia como "valor". Aí surgem preços em conchas,
//      gente que junta riqueza… e desigualdade.
// ============================================================

import { sentir } from './emocoes';
import { MATERIAIS, NOME_MATERIAL, type Bem, type Construcao, type Material, type Pessoa } from './entidades';
import type { Mundo } from './mundo';
import { ajustarRelacao, mover, relacao, textoMotivo } from './comportamento';
import { CONHECIMENTOS, TIPOS, capacidade, nMoradores } from './construcoes';

/** Valor de cada bem, medido em "porções de comida". */
export const VALOR_BASE: Record<Bem, number> = { comida: 1, madeira: 0.6, palha: 0.4, barro: 0.5, pedra: 0.9, couro: 2 };
export const BENS: Bem[] = ['comida', ...MATERIAIS];
export const NOME_BEM: Record<Bem, string> = { comida: 'comida', ...NOME_MATERIAL };
export const EMOJI_BEM: Record<Bem, string> = { comida: '🍖', madeira: '🪵', pedra: '🪨', palha: '🌾', barro: '🟤', couro: '🟫' };

const CARGA = 8;

export interface EstadoEconomia {
  precos: Record<Bem, number>; // preço atual em comida
  procura: Record<Bem, number>; // quantas vezes alguém quis comprar (decai todo dia)
  valorConcha: number; // quantas conchas vale 1 porção de comida
  conchasPraia: number; // conchas que ainda dá para catar
  totalTrocas: number;
  trocasHoje: number;
}

export function novaEconomia(): EstadoEconomia {
  return {
    precos: { ...VALOR_BASE }, procura: { comida: 0, madeira: 0, palha: 0, barro: 0, pedra: 0, couro: 0 },
    valorConcha: 1, conchasPraia: 400, totalTrocas: 0, trocasHoje: 0,
  };
}

const larDe = (m: Mundo, p: Pessoa): Construcao | undefined => {
  const l = p.larId ? m.construcoes.get(p.larId) : undefined;
  return l && l.pronta ? l : undefined;
};

/** Quanto o vendedor tem sobrando deste bem (ele guarda um pouco para si). */
function sobra(m: Mundo, v: Pessoa, bem: Bem): number {
  const lar = larDe(m, v);
  if (!lar) return 0;
  if (bem === 'comida') return Math.floor(lar.estoque - 3 - nMoradores(m, lar.id));
  return Math.floor((lar.guardado?.[bem] ?? 0) - 2);
}

// ------------------------------------------------------------
// COMPRAR (ou trocar): procurar quem tem e combinar o pagamento
// ------------------------------------------------------------
type Pagamento = { tipo: Bem | 'conchas'; qtd: number };

function comoPagar(m: Mundo, p: Pessoa, vendedor: Pessoa, valor: number, bemQuer: Bem): Pagamento | null {
  const e = m.economia;
  if (p.conhece.has('moeda') && (vendedor.conhece.has('moeda') || vendedor.conhece.has('troca'))) {
    const q = Math.max(1, Math.ceil(valor * e.valorConcha));
    if (p.dinheiro >= q) return { tipo: 'conchas', qtd: q };
  }
  const lar = larDe(m, p);
  if (bemQuer !== 'comida') {
    const q = Math.ceil(valor / e.precos.comida);
    const temComida = p.comida + (lar ? lar.estoque : 0) - 3;
    if (temComida >= q) return { tipo: 'comida', qtd: q };
  }
  if (lar && lar.guardado) {
    let melhor: Material | null = null;
    for (const k of MATERIAIS) if (k !== bemQuer && lar.guardado[k] * e.precos[k] >= valor && (!melhor || lar.guardado[k] * e.precos[k] > lar.guardado[melhor] * e.precos[melhor])) melhor = k;
    if (melhor) return { tipo: melhor, qtd: Math.ceil(valor / e.precos[melhor]) };
  }
  return null;
}

/** Quanto o vendedor pede: gente gananciosa (pouca amabilidade) pede mais; amigos pagam menos. */
function precoPedido(m: Mundo, v: Pessoa, comprador: Pessoa, bem: Bem, qtd: number): number {
  const margem = 1 + (50 - v.p.amabilidade) / 160 - relacao(v, comprador.id) / 400;
  return m.economia.precos[bem] * qtd * Math.max(0.7, margem);
}

function procurarVendedor(m: Mundo, p: Pessoa, bem: Bem, qtd: number): Pessoa | undefined {
  let melhor: Pessoa | undefined, dMin = 110 * 110, vistos = 0;
  m.gradePessoas.vizinhos(p.x, p.z, 110, (k) => {
    const v = m.pessoas[k];
    if (v === p || v.saude === -999 || !v.larId || v.larId === p.larId) return;
    if (++vistos > 60) return true;
    if (sobra(m, v, bem) < Math.min(qtd, 2)) return;
    if (relacao(v, p.id) < -20) return; // não negocia com quem não gosta
    const d = (v.x - p.x) ** 2 + (v.z - p.z) ** 2;
    if (d < dMin) { dMin = d; melhor = v; }
  });
  return melhor;
}

/**
 * Tenta comprar/trocar um bem. Se achar alguém, a pessoa vai até a casa dele negociar.
 * Devolve true se saiu para negociar.
 */
export function tentarComprar(m: Mundo, p: Pessoa, bem: Bem, qtd: number): boolean {
  if (qtd < 1 || !p.larId) return false;
  const sabe = p.conhece.has('troca');
  // só quem já sabe trocar procura; quem não sabe pode ter a ideia (raramente)
  if (!sabe && !m.rng.chance(0.06)) return false;
  m.economia.procura[bem] += 1;
  const v = procurarVendedor(m, p, bem, qtd);
  if (!v) return false;
  const q = Math.min(qtd, sobra(m, v, bem));
  const valor = precoPedido(m, v, p, bem, q);
  if (!comoPagar(m, p, v, valor, bem)) return false;
  if (!sabe) {
    // a ideia da troca: precisa ser aberto(a) e um pouco amável (confiar no outro)
    const chance = 0.25 * m.cfg.facilidadeDescobertas * ((p.p.abertura + p.p.amabilidade) / 200) * (0.5 + p.emocoes.curiosidade / 100);
    if (!m.rng.chance(chance)) return false;
  }
  const lar = larDe(m, v)!;
  p.troca = { comId: v.id, bem, qtd: q };
  p.estado = 'trocando';
  p.tarefa = `indo negociar ${NOME_BEM[bem]} com ${v.nome}`;
  p.alvoX = lar.x + 1.5; p.alvoZ = lar.z + 1.5;
  p.timer = 30;
  return true;
}

/** A cada tick, para quem está indo negociar. */
export function agirTroca(m: Mundo, p: Pessoa, vel: number): void {
  const t = p.troca;
  const v = t ? m.porId.get(t.comId) : undefined;
  const lar = v ? larDe(m, v) : undefined;
  if (!t || !v || !lar) return terminarTroca(p);
  p.alvoX = lar.x + 1.5; p.alvoZ = lar.z + 1.5;
  if (!mover(m, p, vel) && (p.x - p.alvoX) ** 2 + (p.z - p.alvoZ) ** 2 > 6) return;
  fecharNegocio(m, p, v, lar, t.bem, t.qtd);
  terminarTroca(p);
}

function terminarTroca(p: Pessoa): void {
  p.troca = null;
  p.tarefa = '';
  p.estado = p.obraId ? 'construindo' : 'vagando';
  p.timer = p.obraId ? 24 : 0;
}

function fecharNegocio(m: Mundo, p: Pessoa, v: Pessoa, larV: Construcao, bem: Bem, qtdQuer: number): void {
  const e = m.economia;
  const q = Math.min(qtdQuer, sobra(m, v, bem));
  if (q < 1) return;
  const valor = precoPedido(m, v, p, bem, q);
  const pag = comoPagar(m, p, v, valor, bem);
  if (!pag) return;
  const larP = larDe(m, p);

  // quem compra paga…
  if (pag.tipo === 'conchas') { p.dinheiro -= pag.qtd; v.dinheiro += pag.qtd; }
  else if (pag.tipo === 'comida') {
    let falta = pag.qtd;
    const daMao = Math.min(p.comida, falta); p.comida -= daMao; falta -= daMao;
    if (falta > 0 && larP) larP.estoque -= falta;
    larV.estoque += pag.qtd;
  } else {
    larP!.guardado[pag.tipo] -= pag.qtd;
    larV.guardado[pag.tipo] += pag.qtd;
  }
  // …e leva o que comprou
  if (bem === 'comida') { larV.estoque -= q; p.comida += q; }
  else { larV.guardado[bem] -= q; p.carga[bem] += q; }

  // os dois aprendem (troca; e quem recebe conchas passa a aceitar a moeda)
  const primeira = !m.marcos.has('primeira-troca');
  for (const x of [p, v]) x.conhece.add('troca');
  if (pag.tipo === 'conchas') v.conhece.add('moeda');
  ajustarRelacao(p, v.id, 5); ajustarRelacao(v, p.id, 4);
  sentir(p.emocoes, p.p, 'felicidade', 6); sentir(v.emocoes, v.p, 'felicidade', 8);
  e.totalTrocas++; e.trocasHoje++;
  // preço sobe um pouco quando tem procura (e cai devagar no fim do dia)
  e.precos[bem] *= 1.01;

  const pagou = pag.tipo === 'conchas' ? `${pag.qtd} concha(s) 🐚` : `${pag.qtd} de ${NOME_BEM[pag.tipo]}`;
  const texto = `${p.nome} trocou ${pagou} por ${q} de ${NOME_BEM[bem]} com ${v.nome}.`;
  m.registrar('troca', texto, [p.id, v.id], primeira ? 3 : 1, primeira ? textoMotivo(p, ['abertura', 'amabilidade']) : undefined);
  if (primeira) m.marco('primeira-troca', `🤝 ${p.nome} e ${v.nome} fizeram a primeira troca da história: ${pagou} por ${q} de ${NOME_BEM[bem]}.`, [p.id, v.id], larV.x, larV.z);
  if (p.grupoId !== v.grupoId) m.marco('comercio-povos', `🤝 Primeiro comércio entre povos diferentes: ${p.nome} (povo ${p.grupoId}) e ${v.nome} (povo ${v.grupoId}).`, [p.id, v.id], larV.x, larV.z);
  if (pag.tipo === 'conchas') m.marco('primeira-compra', `🐚 ${p.nome} pagou ${v.nome} com conchas: a primeira compra com dinheiro da história.`, [p.id, v.id], larV.x, larV.z);
}

// ------------------------------------------------------------
// JUNTAR PARA GUARDAR (materiais ou conchas)
// ------------------------------------------------------------
/** Ideia de trabalho econômico para quem está livre. */
export function avaliarEconomia(m: Mundo, p: Pessoa, idade: number): { nota: number; acao: () => void } | null {
  if (idade < 15 || p.fome > 45 || p.energia < 45 || m.ehNoite || p.obraId) return null;
  const lar = larDe(m, p);
  if (!lar || !TIPOS[lar.tipo].lar || !lar.guardado) return null;
  const t = p.p, e = m.economia;
  let melhor: { nota: number; acao: () => void } | null = null;
  // juntar material: previdentes (responsáveis) guardam para o futuro e para trocar
  const podem: Material[] = ['madeira', 'palha'];
  if (p.conhece.has('adobe')) podem.push('barro');
  if (p.conhece.has('alvenaria')) podem.push('pedra');
  let mat: Material | null = null;
  for (const k of podem) if (lar.guardado[k] < 14 && (!mat || lar.guardado[k] < lar.guardado[mat])) mat = k;
  if (mat) {
    const lotada = nMoradores(m, lar.id) > capacidade(lar);
    const nota = 4 + t.responsabilidade / 5 + (lotada ? 8 : 0) + (p.conhece.has('troca') ? e.precos[mat] * 6 : 0);
    const k = mat;
    melhor = { nota, acao: () => { p.estado = 'juntando'; p.tarefa = `juntando ${k} para guardar`; p.alvoRecurso = -1; p.timer = 40; } };
  }
  // catar conchas: quem sabe que conchas valem algo (e quem é mais ganancioso)
  if (p.conhece.has('moeda') && e.conchasPraia >= 1) {
    const nota = 4 + (100 - t.amabilidade) / 12 + t.abertura / 14 + (p.dinheiro < 5 ? 6 : 0);
    if (!melhor || nota > melhor.nota) melhor = { nota, acao: () => { p.estado = 'juntando'; p.tarefa = 'catando conchas na praia'; p.alvoRecurso = -1; p.timer = 30; } };
  }
  return melhor;
}

export function agirJuntar(m: Mundo, p: Pessoa, vel: number): void {
  const lar = larDe(m, p);
  if (!lar || !lar.guardado) { p.estado = 'vagando'; p.tarefa = ''; return; }
  if (p.tarefa === 'catando conchas na praia') {
    if (p.alvoRecurso < 0) {
      const achou = m.recursos.procurar(m, p, 'barro'); // conchas ficam na beira da água, como o barro
      if (!achou) { p.estado = 'vagando'; p.tarefa = ''; return; }
      p.alvoRecurso = achou[0]; p.alvoX = achou[1] + m.rng.entre(-2, 2); p.alvoZ = achou[2] + m.rng.entre(-2, 2);
    }
    if (!mover(m, p, vel) && (p.x - p.alvoX) ** 2 + (p.z - p.alvoZ) ** 2 > 4) return;
    // achar uma concha bonita é questão de sorte
    if (m.economia.conchasPraia >= 1 && m.rng.chance(0.18)) { m.economia.conchasPraia -= 1; p.dinheiro += 1; }
    if (m.rng.chance(0.07) || m.economia.conchasPraia < 1) { p.estado = 'vagando'; p.tarefa = ''; p.alvoRecurso = -1; }
    return;
  }
  const mat = MATERIAIS.find((k) => p.tarefa.indexOf(k) >= 0) as Material | undefined;
  if (!mat) { p.estado = 'vagando'; p.tarefa = ''; return; }
  // cheio (ou acabou o tempo): leva para casa
  if (p.carga[mat] >= CARGA) {
    p.alvoX = lar.x + 1; p.alvoZ = lar.z + 1;
    if (mover(m, p, vel) || (p.x - lar.x) ** 2 + (p.z - lar.z) ** 2 < 9) {
      lar.guardado[mat] += p.carga[mat]; p.carga[mat] = 0;
      p.estado = 'vagando'; p.tarefa = ''; p.alvoRecurso = -1; p.timer = 0;
    }
    return;
  }
  if (p.alvoRecurso < 0) {
    const achou = m.recursos.procurar(m, p, mat, 90);
    if (!achou) { p.estado = 'vagando'; p.tarefa = ''; return; }
    p.alvoRecurso = achou[0]; p.alvoX = achou[1]; p.alvoZ = achou[2];
  }
  if (!mover(m, p, vel) && (p.x - p.alvoX) ** 2 + (p.z - p.alvoZ) ** 2 > 4) return;
  const q = m.recursos.coletar(m, mat, p.alvoRecurso);
  if (q <= 0) { p.alvoRecurso = -1; return; }
  p.carga[mat] = Math.min(CARGA, p.carga[mat] + q);
  p.energia = Math.max(0, p.energia - 0.35);
}

// ------------------------------------------------------------
// TODO DIA
// ------------------------------------------------------------
export function diaDaEconomia(m: Mundo): void {
  const e = m.economia;
  const facil = m.cfg.facilidadeDescobertas;
  // 1) comida estraga (bem menos para quem sabe conservar)
  for (const p of m.pessoas) if (p.comida > 0) p.comida *= p.conhece.has('conservacao') ? 0.99 : 0.95;
  for (const o of m.construcoes.values()) {
    if (!o.pronta || o.estoque <= 0) continue;
    const dono = m.porId.get(o.donoId);
    const sabe = o.comunitaria ? true : !!dono?.conhece.has('conservacao');
    o.estoque *= o.tipo === 'celeiro' ? (sabe ? 0.997 : 0.99) : sabe ? 0.995 : 0.97;
  }
  // 2) a praia vai ganhando conchas novas (bem devagar)
  e.conchasPraia = Math.min(2000, e.conchasPraia + m.cfg.conchasPorDia);
  // 3) preços voltam devagar ao normal; procura faz subir
  let conchas = 0, sabemMoeda = 0;
  for (const p of m.pessoas) { conchas += p.dinheiro; if (p.conhece.has('moeda')) sabemMoeda++; }
  for (const b of BENS) {
    const alvo = VALOR_BASE[b] * Math.min(3, 1 + e.procura[b] / Math.max(20, m.pessoas.length / 4));
    e.precos[b] = e.precos[b] * 0.95 + alvo * 0.05;
    e.procura[b] *= 0.85;
  }
  // 4) valor da concha: muita concha circulando = cada uma vale menos (inflação)
  if (sabemMoeda > 0) {
    const alvo = Math.max(0.3, Math.min(30, conchas / Math.max(8, sabemMoeda * 3)));
    e.valorConcha = e.valorConcha * 0.95 + alvo * 0.05;
  }
  // 5) descobertas
  for (const p of m.pessoas) {
    if (p.saude === -999 || m.idadeAnos(p) < 16 || p.p.abertura < 35) continue;
    const vontade = facil * (0.3 + p.emocoes.curiosidade / 140 + (p.p.abertura - 35) / 100);
    const lar = larDe(m, p);
    if (!p.conhece.has('conservacao') && lar && lar.estoque >= 4 && m.rng.chance(0.0008 * vontade)) {
      descobrirEco(m, p, 'conservacao', 'viu a comida guardada estragar e percebeu que carne e frutas secas ao sol, ou defumadas na fogueira, duram muito mais');
    }
    if (!p.conhece.has('moeda') && p.conhece.has('troca') && e.totalTrocas >= m.cfg.trocasParaMoeda && m.rng.chance(0.002 * vontade)) {
      descobrirEco(m, p, 'moeda', 'teve a ideia de usar conchas raras da praia como "valor": todo mundo aceita, e fica fácil trocar qualquer coisa');
      p.dinheiro += 10;
    }
  }
}

function descobrirEco(m: Mundo, p: Pessoa, chave: string, como: string): void {
  p.conhece.add(chave);
  sentir(p.emocoes, p.p, 'felicidade', 25);
  const primeiro = !m.marcos.has(`descoberta-${chave}`);
  m.registrar('descoberta', `${p.nome} ${como}: descobriu como ${CONHECIMENTOS[chave]}.`, [p.id], primeiro ? 3 : 2, textoMotivo(p, ['curiosidade', 'abertura']));
  m.marco(`descoberta-${chave}`, `💡 ${p.nome} foi a primeira pessoa a descobrir como ${CONHECIMENTOS[chave]}.`, [p.id]);
}
