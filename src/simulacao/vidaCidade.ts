// ============================================================
// VIDA NA CIDADE (modo Era Moderna)
//
// A cada 10 minutos do jogo, cada pessoa:
//   1. sente o corpo (fome, cansaço, doença) e as emoções;
//   2. se está a caminho, anda pela rota (pelas ruas, a pé ou de carro);
//   3. se chegou a hora, decide o que fazer: dormir, trabalhar, estudar,
//      comer, comprar, ir ao bar, ao parque, à igreja, visitar alguém…
//
// E a cidade, como um todo: conversas em cada lugar, salários, aluguel,
// negócios que abrem e quebram, crimes e polícia, incêndios e bombeiros,
// doenças e hospital, eleições, corrupção e protestos.
//
// Tudo é decidido pela personalidade e pelas emoções de cada um.
// Ver docs/19-cidades.md
// ============================================================

import { MINUTOS_POR_DIA, MINUTOS_POR_TICK, TICKS_POR_DIA } from './config';
import { decairEmocoes, sentir } from './emocoes';
import type { EstadoPessoa, Pessoa, Profissao } from './entidades';
import type { Mundo } from './mundo';
import {
  LUGARES, NOME_PLATAFORMA, PROFISSOES, VEL_A_PE, VEL_CARRO, VEL_EMERGENCIA, assumirPrefeitura, chaveCasa, distanciasRota, nomeNegocio,
  plataformaDe, pontoDaRota, pontoNaRede, predioDe, rotaPelaRede, type Plataforma, type Predio, type TipoPredio,
} from './cidade';
import { ajustarRelacao, conversar, mover, relacao, textoMotivo } from './comportamento';
import { montarFrase } from './idiomas';
import { ativista, conversaTsunami, diaTsunami, fuga, mesTsunami, passoTsunami, votoTsunami } from './tsunami';

// ------------------------------------------------------------
// TEMPO
// ------------------------------------------------------------
export const NOME_DIA = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
export const diaSemana = (m: Mundo) => m.dia % 7; // 0 = segunda … 6 = domingo
const DIA = MINUTOS_POR_DIA;
const minutoDaHora = (m: Mundo, h: number) => Math.floor(m.minuto / DIA) * DIA + h * 60;

/** Está aberto agora? */
export function estaAberto(m: Mundo, pr: Predio): boolean {
  if (!pr.aberto || pr.destruidoAte >= 0 || pr.fogo > 0) return false;
  const info = LUGARES[pr.tipo];
  if (diaSemana(m) === 6 && !info.domingo) return false;
  const h = m.hora;
  return info.fecha > 24 ? h >= info.abre || h < info.fecha - 24 : h >= info.abre && h < info.fecha;
}

/** A pessoa deveria estar trabalhando agora? Devolve o minuto em que o turno acaba (ou -1). */
export function turnoAgora(m: Mundo, p: Pessoa): number {
  const d = p.cid!;
  if (!d.trabalho) return -1;
  const pr = predioDe(m, d.trabalho);
  if (!pr || pr.destruidoAte >= 0 || pr.fogo > 0) return -1;
  const dow = diaSemana(m), h = m.hora;
  const fim = (hh: number) => minutoDaHora(m, hh);
  switch (PROFISSOES[d.profissao].turno) {
    case 'comercial': return dow < 5 && h >= 8 && h < 17 ? fim(17) : -1;
    case 'loja': return dow < 6 && h >= 9 && h < 18 ? fim(18) : -1;
    case 'noite': return dow !== 0 && (h >= 17 || h < 1) ? (h >= 17 ? fim(25) : fim(1)) : -1;
    case 'restaurante': {
      const a = p.id % 2 === 0;
      return dow !== 0 && (a ? h >= 10 && h < 18 : h >= 14 && h < 22) ? fim(a ? 18 : 22) : -1;
    }
    case 'fabrica': {
      const a = p.id % 2 === 0;
      return dow < 6 && (a ? h >= 6 && h < 14 : h >= 14 && h < 22) ? fim(a ? 14 : 22) : -1;
    }
    case 'escola': return dow < 5 && h >= 7 && h < 16 ? fim(16) : -1;
    case 'igreja': return (dow === 6 && h >= 7 && h < 13) || (dow === 2 && h >= 18 && h < 21) || (dow < 5 && h >= 9 && h < 12) ? fim(dow === 6 ? 13 : dow === 2 && h >= 18 ? 21 : 12) : -1;
    case 'plantao': {
      // 12 horas de dia, 12 de noite, um dia de folga (escala de plantão)
      const k = (m.dia + p.id) % 3;
      if (k === 0 && h >= 7 && h < 19) return fim(19);
      if (k === 1 && h >= 19) return fim(31);
      if (k === 2 && h < 7) return fim(7); // fim do plantão da noite anterior
      return -1;
    }
  }
}

// ------------------------------------------------------------
// AJUDANTES
// ------------------------------------------------------------
const chaveDe = (p: Pessoa) => chaveCasa(p.cid!.casa, p.cid!.apto);
export const casaDe = (m: Mundo, p: Pessoa) => predioDe(m, p.cid!.casa);
const ehAberto = (t: TipoPredio) => t === 'parque' || t === 'praca';
const LIVRES: EstadoPessoa[] = ['em-casa', 'passeando', 'no-bar', 'visitando', 'comprando', 'na-igreja', 'procurando-emprego'];

/** Lugares de um tipo, abertos, mais perto de (x, z). Sorteia entre os 3 mais perto. */
function pertoAberto(m: Mundo, tipos: TipoPredio[], x: number, z: number, filtro?: (p: Predio) => boolean): Predio | undefined {
  const c = m.cidade!;
  const lista: [number, Predio][] = [];
  for (const pr of c.predios) {
    if (!tipos.includes(pr.tipo) || !estaAberto(m, pr) || (filtro && !filtro(pr))) continue;
    lista.push([(pr.x - x) ** 2 + (pr.z - z) ** 2, pr]);
  }
  if (!lista.length) return undefined;
  lista.sort((a, b) => a[0] - b[0]);
  return lista[m.rng.inteiro(0, Math.min(2, lista.length - 1))][1];
}

function pagar(m: Mundo, p: Pessoa, valor: number, pr?: Predio): boolean {
  if (p.dinheiro < valor) return false;
  p.dinheiro -= valor;
  const c = m.cidade!;
  if (pr) {
    const imp = valor * c.politica.imposto * 0.5;
    pr.caixa += valor - imp; pr.receitaMes += valor; pr.receitaHoje += valor;
    c.caixa += imp;
  }
  return true;
}

/** Membros da mesma casa. */
function daCasa(m: Mundo, p: Pessoa): Pessoa[] {
  const k = chaveDe(p);
  return m.pessoas.filter((o) => o.cid && o.saude !== -999 && chaveCasa(o.cid.casa, o.cid.apto) === k);
}

// cache de quem trabalha onde (refeito todo dia; atualizado em contratações e demissões)
let ocupMundo: Mundo | null = null, ocupDia = -1;
const ocupacao = new Map<number, Partial<Record<Profissao, number>>>();
function ocup(m: Mundo): Map<number, Partial<Record<Profissao, number>>> {
  if (ocupMundo !== m || ocupDia !== m.dia) {
    ocupMundo = m; ocupDia = m.dia; ocupacao.clear();
    for (const p of m.pessoas) {
      const d = p.cid;
      if (!d || !d.trabalho || p.saude === -999) continue;
      const o = ocupacao.get(d.trabalho) ?? {};
      o[d.profissao] = (o[d.profissao] ?? 0) + 1;
      ocupacao.set(d.trabalho, o);
    }
  }
  return ocupacao;
}
/** Vagas abertas neste lugar para alguém com essa escolaridade. */
function vagaPara(m: Mundo, pr: Predio, escolaridade: number): Profissao | null {
  if (!pr.aberto || pr.destruidoAte >= 0) return null;
  const o = ocup(m).get(pr.id) ?? {};
  let melhor: Profissao | null = null;
  for (const [prof, n] of Object.entries(pr.vagas) as [Profissao, number][]) {
    if ((o[prof] ?? 0) >= n || PROFISSOES[prof].escolaridade > escolaridade || prof === 'prefeito') continue;
    if (!melhor || PROFISSOES[prof].salario > PROFISSOES[melhor].salario) melhor = prof;
  }
  return melhor;
}

function contratar(m: Mundo, p: Pessoa, pr: Predio, prof: Profissao, registrar = true): void {
  const d = p.cid!;
  d.trabalho = pr.id; d.profissao = prof; d.admissao = m.minuto; d.desempregadoDesde = -1; d.faltas = 0;
  d.salario = Math.round(m.cfg.salarioMinimo * PROFISSOES[prof].salario * (1 + d.escolaridade * 0.15) * m.rng.entre(0.9, 1.15));
  const o = ocup(m).get(pr.id) ?? {};
  o[prof] = (o[prof] ?? 0) + 1;
  ocup(m).set(pr.id, o);
  sentir(p.emocoes, p.p, 'felicidade', 35);
  p.emocoes.medo *= 0.6;
  if (registrar) m.registrar('emprego', `${p.nome} conseguiu emprego: ${PROFISSOES[prof].nome.toLowerCase()} em ${pr.nome}.`, [p.id], m.acompanhados.has(p.id) ? 2 : 1);
}

export function demitir(m: Mundo, p: Pessoa, motivo: string, registrar = true): void {
  const d = p.cid!;
  if (!d.trabalho) return;
  const o = ocup(m).get(d.trabalho);
  if (o && o[d.profissao]) o[d.profissao]!--;
  const pr = predioDe(m, d.trabalho);
  d.trabalho = 0; d.profissao = 'desempregado'; d.salario = 0; d.desempregadoDesde = m.minuto;
  sentir(p.emocoes, p.p, 'tristeza', 40); sentir(p.emocoes, p.p, 'raiva', 20); sentir(p.emocoes, p.p, 'medo', 25);
  if (registrar) m.registrar('demissao', `${p.nome} perdeu o emprego${pr ? ` em ${pr.nome}` : ''} (${motivo}).`, [p.id], 2, textoMotivo(p, ['tristeza', 'raiva']));
}

// ------------------------------------------------------------
// ANDAR PELA CIDADE
// ------------------------------------------------------------
/** Sai de onde está e vai para o prédio `destino` fazer `atividade` até `ate`. */
export function partir(m: Mundo, p: Pessoa, destino: number, atividade: EstadoPessoa, ate: number, emergencia = false, alvo?: [number, number]): void {
  const c = m.cidade!, d = p.cid!;
  const pr = predioDe(m, destino);
  if (!pr && !alvo) return;
  // ponto de partida
  const daqui = d.lugar ? predioDe(m, d.lugar) : undefined;
  let sx = p.x, sz = p.z;
  if (daqui && !ehAberto(daqui.tipo)) { sx = daqui.portaX; sz = daqui.portaZ; }
  const a = daqui && !ehAberto(daqui.tipo) ? { x: daqui.ruaX, z: daqui.ruaZ, t: daqui.ruaTipo } : pontoNaRede(c, sx, sz);
  const fimX = alvo ? alvo[0] : pr!.portaX, fimZ = alvo ? alvo[1] : pr!.portaZ;
  const b = alvo ? pontoNaRede(c, fimX, fimZ) : { x: pr!.ruaX, z: pr!.ruaZ, t: pr!.ruaTipo };
  const dist = Math.abs(sx - fimX) + Math.abs(sz - fimZ);
  const deCarro = emergencia || (d.carro && dist > 120 && m.idadeAnos(p) >= 18 && d.presoAte < m.minuto);
  const lado = deCarro ? (p.id % 2 ? 1.4 : -1.4) : p.id % 2 ? 2.9 : -2.9;
  const rota = [sx, sz, ...rotaPelaRede(c, a, b, lado), fimX, fimZ];
  if (pr && ehAberto(pr.tipo) && !alvo) {
    // dentro do parque/praça: um ponto qualquer lá dentro
    rota.push(pr.x + m.rng.entre(-pr.w / 2.6, pr.w / 2.6), pr.z + m.rng.entre(-pr.d / 2.6, pr.d / 2.6));
  }
  d.rota = rota; d.rotaD = distanciasRota(rota); d.s0 = 0; d.s1 = 0;
  d.deCarro = deCarro;
  d.destino = destino; d.atividade = atividade; d.ate = ate;
  d.lugar = 0;
  p.x = sx; p.z = sz; p.px = sx; p.pz = sz;
  p.emCasa = false;
  p.estado = emergencia && atividade !== 'fugindo' ? atividade : 'a-caminho';
  if (atividade === 'fugindo') p.estado = 'fugindo';
}

function andar(m: Mundo, p: Pessoa): void {
  const d = p.cid!;
  if (!d.rota || !d.rotaD) return;
  const vel = d.chamado ? VEL_EMERGENCIA : d.deCarro ? VEL_CARRO : VEL_A_PE * (m.idadeAnos(p) > 70 ? 0.6 : m.idadeAnos(p) < 8 ? 0.8 : 1) * (p.estado === 'fugindo' ? 1.5 : 1);
  d.s0 = d.s1;
  d.s1 += vel * p.genVelocidade;
  const total = d.rotaD[d.rotaD.length - 1];
  const [x, z, ang] = pontoDaRota(d.rota, d.rotaD, Math.min(d.s1, total));
  p.x = x; p.z = z; p.direcao = ang;
  if (d.s1 >= total) chegar(m, p);
}

function chegar(m: Mundo, p: Pessoa): void {
  const d = p.cid!;
  d.rota = null; d.rotaD = null; d.deCarro = false;
  d.lugar = d.destino;
  p.estado = d.atividade;
  const pr = predioDe(m, d.lugar);
  const visivel = !pr || ehAberto(pr.tipo) || p.estado === 'apagando-fogo' || (p.estado === 'fugindo' && !p.cid?.fugiu) || p.estado === 'protestando' || p.estado === 'fazendo-campanha' || p.estado === 'patrulhando';
  p.emCasa = !visivel;
  if (pr && !visivel) { p.x = pr.portaX; p.z = pr.portaZ; }
  if (pr && p.estado === 'apagando-fogo') { p.x = pr.portaX + m.rng.entre(-3.5, 3.5); p.z = pr.portaZ + m.rng.entre(-1.2, 1.2); }
  if (d.profissao === 'policial' && d.chamado) resolverChamado(m, p);
  if (pr) ao_chegar(m, p, pr);
}

/** O que acontece ao chegar num lugar (comprar, pagar, ser atendido…). */
function ao_chegar(m: Mundo, p: Pessoa, pr: Predio): void {
  const cfg = m.cfg, c = m.cidade!, d = p.cid!;
  switch (p.estado) {
    case 'comprando': {
      if ((pr.tipo === 'mercado' || pr.tipo === 'padaria') && d.casa) {
        const casa = daCasa(m, p).length || 1;
        const preco = cfg.precoComida * 0.6;
        const quer = Math.max(3, casa * (pr.tipo === 'padaria' ? 2 : 7));
        const pode = Math.min(quer, Math.floor(p.dinheiro / preco));
        if (pode >= 1 && pagar(m, p, pode * preco, pr)) c.despensa[chaveDe(p)] = (c.despensa[chaveDe(p)] ?? 0) + pode;
        else if (p.p.amabilidade < 40 && p.p.responsabilidade < 50 && m.rng.chance(0.25 * m.cfg.tendenciaRoubo) && m.cfg.permitirRoubos) furtar(m, p, pr);
      } else if (pr.tipo === 'farmacia') {
        if (pagar(m, p, 45, pr)) { d.doente = Math.max(0, d.doente - 18); d.contagioso = d.contagioso && m.rng.chance(0.5); }
      } else if (pr.tipo === 'loja') {
        const gasto = Math.min(p.dinheiro * 0.08, m.rng.entre(40, 220));
        if (gasto >= 20 && pagar(m, p, Math.round(gasto), pr)) sentir(p.emocoes, p.p, 'felicidade', 10);
      }
      break;
    }
    case 'almocando':
      if (pagar(m, p, Math.round(cfg.precoComida * 2.2), pr)) { p.fome = Math.max(0, p.fome - 50); sentir(p.emocoes, p.p, 'felicidade', 4); }
      break;
    case 'no-bar':
      if (pagar(m, p, Math.round(m.rng.entre(15, 45)), pr)) { sentir(p.emocoes, p.p, 'felicidade', 8); p.emocoes.tristeza *= 0.85; }
      break;
    case 'procurando-emprego': {
      const prof = vagaPara(m, pr, d.escolaridade);
      if (!prof) break;
      const dono = m.porId.get(pr.donoId);
      const chance = 0.28 + p.p.responsabilidade / 260 + p.p.extroversao / 450 - d.ficha * 0.18 + (dono && relacao(dono, p.id) > 30 ? 0.35 : 0);
      // quem não fala bem o idioma da cidade tem mais dificuldade
      const local = [...m.idiomas.values()].find((i) => i.real === c.idioma) ?? [...m.idiomas.values()][0];
      const fala = local ? (p.fluencia[local.id] ?? 0) : 100;
      if (m.rng.chance(chance * (fala < 40 ? 0.45 : 1))) contratar(m, p, pr, prof);
      break;
    }
    case 'na-igreja':
      sentir(p.emocoes, p.p, 'felicidade', 6); p.emocoes.tristeza *= 0.8; p.emocoes.medo *= 0.85;
      if (d.fe > 40 && p.dinheiro > 200) pagar(m, p, Math.min(30, Math.round(p.dinheiro * 0.01)), pr); // dízimo/oferta
      break;
  }
}

// ------------------------------------------------------------
// AGENDA: o que a pessoa deveria estar fazendo agora
// ------------------------------------------------------------
interface Plano { lugar: number; atividade: EstadoPessoa; ate: number; emergencia?: boolean }

function decidirAgenda(m: Mundo, p: Pessoa): Plano | null {
  const c = m.cidade!, d = p.cid!, cfg = m.cfg;
  const h = m.hora, dow = diaSemana(m), idade = m.idadeAnos(p);
  const casaReg = casaDe(m, p);
  const casa = casaReg && casaReg.fogo <= 0 && casaReg.destruidoAte < 0 ? casaReg : undefined; // casa pegando fogo não serve
  const minuto = m.minuto;
  const daqui = predioDe(m, d.lugar) ?? casa;
  const px = daqui?.x ?? p.x, pz = daqui?.z ?? p.z;
  const semTeto = !casa;
  const dormirEm = casa ?? pertoAberto(m, ['praca', 'parque'], px, pz);
  const acorda = idade < 18 ? 6.5 : 6 + (p.id % 3) * 0.5;
  const dorme = idade < 12 ? 21 : idade < 18 ? 22.5 : 22 + (p.p.extroversao > 65 ? 1.5 : 0) + (p.id % 2) * 0.5;

  // 1) doente grave: hospital
  if (d.doente > 45) {
    const hosp = pertoAberto(m, ['hospital'], px, pz);
    if (hosp) return { lugar: hosp.id, atividade: 'no-hospital', ate: minuto + 6 * 60, emergencia: d.doente > 80 };
  }
  // 2) protesto ou campanha em andamento
  if (c.protestoAte > minuto && idade >= 16 && querProtestar(m, p)) {
    const praca = c.predios.find((x) => x.tipo === 'praca');
    if (praca) return { lugar: praca.id, atividade: 'protestando', ate: c.protestoAte };
  }
  if (c.campanhaDesde >= 0 && c.candidatos.some((k) => k.id === p.id) && (dow >= 5 || h >= 17) && h >= 10 && h < 19) {
    const praca = c.predios.find((x) => x.tipo === 'praca');
    if (praca) return { lugar: praca.id, atividade: 'fazendo-campanha', ate: minutoDaHora(m, 19) };
  }
  // 3) trabalho (quem falta: tristeza muito alta, exaustão ou doença leve)
  const fimTurno = turnoAgora(m, p);
  if (fimTurno > 0) {
    const pr = predioDe(m, d.trabalho)!;
    const falta = (p.emocoes.tristeza > 75 || p.energia < 12 || d.doente > 25) && m.rng.chance(0.04 * (1.4 - p.p.responsabilidade / 100));
    if (falta && d.atividade !== 'trabalhando') {
      d.faltas++;
      return { lugar: casa?.id ?? pr.id, atividade: 'em-casa', ate: fimTurno };
    }
    // almoço: 12h–13h (quem tem dinheiro e é mais sociável vai a um restaurante)
    if (h >= 12 && h < 13 && PROFISSOES[d.profissao].turno === 'comercial' && p.dinheiro > cfg.precoComida * 3 && m.rng.chance(0.35 + p.p.extroversao / 300)) {
      const rest = pertoAberto(m, ['restaurante', 'padaria'], pr.x, pr.z);
      if (rest && d.atividade !== 'almocando') return { lugar: rest.id, atividade: 'almocando', ate: minutoDaHora(m, 13) };
      if (d.atividade === 'almocando' && minuto < d.ate) return null;
    }
    if (d.profissao === 'policial' && !d.chamado) {
      // policial de serviço: patrulha (fica na rua) ou fica na delegacia
      if (p.id % 3 !== 0) return { lugar: 0, atividade: 'patrulhando', ate: fimTurno };
    }
    return { lugar: pr.id, atividade: 'trabalhando', ate: fimTurno };
  }
  // 4) escola / universidade
  if (d.escola && dow < 5) {
    const esc = predioDe(m, d.escola);
    const fimAula = d.profissao === 'universitario' ? 17 : idade < 6 ? 17 : 12.5;
    if (esc && h >= 7 && h < fimAula && estaAberto(m, esc)) return { lugar: esc.id, atividade: 'estudando', ate: minutoDaHora(m, fimAula) };
  }
  // 5) dormir
  if (h >= dorme || h < acorda) {
    const fim = h >= dorme ? minutoDaHora(m, 24 + acorda) : minutoDaHora(m, acorda);
    if (dormirEm) return { lugar: dormirEm.id, atividade: 'dormindo', ate: fim };
  }
  // 6) criança pequena: fica com a mãe (ou em casa)
  if (idade < 6) {
    const mae = m.porId.get(p.maeId) ?? m.porId.get(p.paiId);
    const md = mae?.cid;
    const junto: EstadoPessoa[] = ['em-casa', 'passeando', 'visitando', 'na-igreja', 'comprando', 'dormindo'];
    if (md && md.lugar && !md.rota && junto.includes(md.atividade)) return { lugar: md.lugar, atividade: md.atividade === 'comprando' ? 'passeando' : md.atividade, ate: minuto + 60 };
    return { lugar: casa?.id ?? 0, atividade: 'em-casa', ate: minuto + 60 };
  }
  // continua no que estava fazendo (tempo livre) até o fim
  if (LIVRES.includes(d.atividade) && minuto < d.ate && d.lugar) return null;

  // 7) tempo livre: cada opção ganha uma nota (personalidade + emoções + necessidades)
  const e = p.emocoes, t = p.p;
  const opcoes: [number, () => Plano | null][] = [];
  const despensa = d.casa ? c.despensa[chaveDe(p)] ?? 0 : 0;
  const membros = idade >= 16 ? daCasa(m, p).length : 1;
  const duracao = () => minuto + m.rng.inteiro(6, 18) * 10;
  // em casa
  opcoes.push([18 + (100 - t.extroversao) / 4 + (p.energia < 40 ? 25 : 0) + (semTeto ? -50 : 0), () => casa ? { lugar: casa.id, atividade: 'em-casa', ate: duracao() } : null]);
  // comprar comida (obrigação quando a despensa acaba)
  if (idade >= 16 && d.casa && despensa < Math.max(3, membros * 2) && p.dinheiro > cfg.precoComida * 2)
    opcoes.push([55 + p.fome / 3, () => { const mer = pertoAberto(m, ['mercado', 'padaria'], px, pz); return mer ? { lugar: mer.id, atividade: 'comprando', ate: minuto + 40 } : null; }]);
  // fome sem comida em casa: restaurante
  if (p.fome > 55 && despensa < 1 && p.dinheiro > cfg.precoComida * 2.2)
    opcoes.push([45 + p.fome / 3, () => { const r = pertoAberto(m, ['restaurante', 'padaria'], px, pz); return r ? { lugar: r.id, atividade: 'almocando', ate: minuto + 50 } : null; }]);
  // bar (adultos)
  if (idade >= 18 && p.dinheiro > 40)
    opcoes.push([t.extroversao / 3 + e.raiva / 4 + e.tristeza / 5 + (dow >= 4 ? 12 : 0) - d.fe / 5 + (h >= 18 ? 8 : -10), () => { const b = pertoAberto(m, ['bar'], px, pz); return b ? { lugar: b.id, atividade: 'no-bar', ate: duracao() } : null; }]);
  // parque / praça
  if (h >= 7 && h < 20)
    opcoes.push([12 + t.abertura / 5 + e.felicidade / 5 + (dow >= 5 ? 15 : 0) + (idade < 14 ? 15 : 0) - (d.vitimaAte > minuto ? 15 : 0), () => { const pq = pertoAberto(m, ['parque', 'praca'], px, pz); return pq ? { lugar: pq.id, atividade: 'passeando', ate: duracao() } : null; }]);
  // igreja/templo: domingo de manhã, quarta à noite (e quem está triste procura conforto)
  const diaDeCulto = (dow === 6 && h >= 8 && h < 12) || (dow === 2 && h >= 18 && h < 21);
  if (d.religiao !== 'nenhuma' && (diaDeCulto || e.tristeza > 60))
    opcoes.push([d.fe / (diaDeCulto ? 1.4 : 3) + e.tristeza / 4, () => { const ig = pertoAberto(m, d.religiao === 'budista' ? ['templo'] : ['igreja'], px, pz, (x) => x.religiao === d.religiao); return ig ? { lugar: ig.id, atividade: 'na-igreja', ate: diaDeCulto ? minutoDaHora(m, dow === 6 ? 12 : 21) : duracao() } : null; }]);
  // visitar alguém querido (namorado(a) que mora em outra casa, amigo, parente)
  if (h >= 9 && h < 21 && idade >= 10) {
    const amigo = alguemQuerido(m, p);
    if (amigo) opcoes.push([t.extroversao / 4 + (100 - p.social) / 4 + (amigo.id === p.parceiroId ? 25 + e.amor / 3 : 0), () => { const cs = casaDe(m, amigo); return cs && cs.id !== casa?.id ? { lugar: cs.id, atividade: 'visitando', ate: duracao() } : null; }]);
  }
  // compras (loja)
  if (idade >= 14 && p.dinheiro > 300)
    opcoes.push([e.felicidade / 6 + t.abertura / 10 + (p.dinheiro > 3000 ? 10 : 0) + (dow === 5 ? 10 : 0), () => { const l = pertoAberto(m, ['loja'], px, pz); return l ? { lugar: l.id, atividade: 'comprando', ate: minuto + 60 } : null; }]);
  // doença leve: farmácia
  if (d.doente > 10 && d.doente <= 45 && p.dinheiro > 50)
    opcoes.push([30 + d.doente / 2, () => { const f = pertoAberto(m, ['farmacia'], px, pz); return f ? { lugar: f.id, atividade: 'comprando', ate: minuto + 30 } : null; }]);
  // procurar emprego (desempregado, dia útil, horário comercial)
  if (d.profissao === 'desempregado' && dow < 6 && h >= 8 && h < 17)
    opcoes.push([40 + t.responsabilidade / 3 + (p.dinheiro < 500 ? 20 : 0), () => { const vaga = lugarComVaga(m, p, px, pz); return vaga ? { lugar: vaga.id, atividade: 'procurando-emprego', ate: minuto + 50 } : null; }]);

  // escolhe a melhor (com um pouco de acaso)
  opcoes.sort((a, b) => b[0] + m.rng.num() * 12 - (a[0] + m.rng.num() * 12));
  for (const [, f] of opcoes) { const plano = f(); if (plano) return plano; }
  return casa ? { lugar: casa.id, atividade: 'em-casa', ate: duracao() } : null;
}

function alguemQuerido(m: Mundo, p: Pessoa): Pessoa | undefined {
  let melhor: Pessoa | undefined, nota = 25;
  const par = m.porId.get(p.parceiroId);
  if (par && par.cid && par.cid.casa !== p.cid!.casa) return par;
  let vistos = 0;
  for (const [id, v] of p.relacoes) {
    if (++vistos > 40) break;
    if (v <= nota) continue;
    const o = m.porId.get(id);
    if (!o || !o.cid || o.cid.casa === p.cid!.casa || !o.cid.casa) continue;
    if (o.cid.lugar !== o.cid.casa) continue; // só visita quem está em casa
    melhor = o; nota = v;
  }
  return melhor;
}

function lugarComVaga(m: Mundo, p: Pessoa, x: number, z: number): Predio | undefined {
  const c = m.cidade!;
  let melhor: Predio | undefined, dMin = 1e12;
  for (const pr of c.predios) {
    if (pr.publico && pr.tipo !== 'escola' && pr.tipo !== 'hospital') continue; // emprego público é por concurso (contratação da prefeitura)
    if (!estaAberto(m, pr) || !vagaPara(m, pr, p.cid!.escolaridade)) continue;
    const dd = (pr.x - x) ** 2 + (pr.z - z) ** 2 + m.rng.num() * 20000;
    if (dd < dMin) { dMin = dd; melhor = pr; }
  }
  return melhor;
}

function querProtestar(m: Mundo, p: Pessoa): boolean {
  const d = p.cid!;
  const insatisfeito = d.profissao === 'desempregado' || p.dinheiro < 300 || p.emocoes.raiva > 45 || (m.cidade!.caixa < 0 && PROFISSOES[d.profissao].turno === 'plantao') || (d.alerta ?? 0) > 70;
  if (!insatisfeito || p.id === m.cidade!.prefeitoId) return false;
  // decide uma vez por protesto (mesmo resultado a cada consulta)
  const sorte = ((p.id * 2654435761 + m.cidade!.protestoAte) % 1000) / 1000;
  return sorte < (p.p.extroversao + p.emocoes.raiva) / 200;
}

// ------------------------------------------------------------
// ATUALIZAR UMA PESSOA (a cada tick)
// ------------------------------------------------------------
export function atualizarPessoaCidade(m: Mundo, p: Pessoa): void {
  const cfg = m.cfg, c = m.cidade!, d = p.cid!;
  const idade = m.idadeAnos(p);
  const horas = MINUTOS_POR_TICK / 60;

  // ---- preso(a) ----
  if (d.presoAte > 0) {
    if (m.minuto < d.presoAte) { p.estado = 'preso'; p.emCasa = true; p.fome = Math.max(10, p.fome - 0.2); return; }
    d.presoAte = -1;
    m.registrar('solto', `${p.nome} saiu da prisão.`, [p.id], 2);
    sentir(p.emocoes, p.p, 'felicidade', 20);
    const casa = casaDe(m, p);
    if (casa) partir(m, p, casa.id, 'em-casa', m.minuto + 120);
  }

  // ---- corpo ----
  p.fome = Math.min(100, p.fome + (cfg.fomePorDia / TICKS_POR_DIA) * (idade < 12 ? 0.6 : 1));
  if (p.estado === 'dormindo') p.energia = Math.min(100, p.energia + cfg.energiaRecuperadaPorHora * horas * (p.emCasa ? 1.3 : 0.7));
  else p.energia = Math.max(0, p.energia - cfg.energiaGastaPorHora * horas * (p.estado === 'trabalhando' ? 1.2 : 0.8));
  if (d.doente > 0) {
    // doença: sem tratamento piora a saúde; o corpo vai se curando devagar (mais rápido nos jovens)
    const tratado = p.estado === 'no-hospital' && atendido(m, p);
    d.doente = Math.max(0, d.doente - (tratado ? 2.4 : idade > 65 ? 0.04 : 0.1));
    if (!tratado) p.saude -= d.doente / 900;
    if (d.doente === 0) { d.contagioso = false; if (p.estado === 'no-hospital') d.ate = m.minuto; }
  }
  if (p.fome >= 100) p.saude -= 0.25;
  else if (p.fome < 60 && d.doente === 0) p.saude = Math.min(100, p.saude + 0.06);
  if (p.saude <= 0) { m.morrer(p, p.fome >= 100 ? 'fome' : 'doenca'); return; }

  // comer em casa (ou merenda na escola; quem mora na rua recebe sopão da igreja ou de voluntários)
  if (p.fome > 45 && !d.rota) {
    const k = chaveDe(p);
    if (d.lugar === d.casa && d.casa && (c.despensa[k] ?? 0) >= 1) { c.despensa[k]--; p.fome = Math.max(0, p.fome - 45); }
    else if (p.estado === 'estudando' && idade < 18) { p.fome = Math.max(0, p.fome - 40); c.caixa -= cfg.precoComida * 0.5; }
    else if (!d.casa && p.fome > 55 && m.rng.chance(0.08)) {
      p.fome = Math.max(0, p.fome - 45);
      sentir(p.emocoes, p.p, 'felicidade', 4);
      m.marco('primeiro-sopao', `🍲 Voluntários começaram a distribuir sopão para quem mora na rua em ${c.nome}.`, [p.id]);
    }
  }

  // ---- emoções (1 vez por hora) ----
  if ((m.tick + p.id) % 6 === 0) {
    decairEmocoes(p.emocoes, p.p, 1, cfg.meiaVidaEmocoes);
    if (p.fome > 75) { sentir(p.emocoes, p.p, 'raiva', 2); sentir(p.emocoes, p.p, 'tristeza', 1.2); }
    if (p.social < 12) sentir(p.emocoes, p.p, 'tristeza', 1);
    if (d.profissao === 'desempregado') { sentir(p.emocoes, p.p, 'tristeza', 0.8); sentir(p.emocoes, p.p, 'raiva', 0.4); if (p.dinheiro < 300) sentir(p.emocoes, p.p, 'medo', 0.8); }
    if (!d.casa && idade >= 16) { sentir(p.emocoes, p.p, 'tristeza', 1.5); sentir(p.emocoes, p.p, 'raiva', 0.8); }
    if (d.doente > 30) { sentir(p.emocoes, p.p, 'medo', 1); sentir(p.emocoes, p.p, 'tristeza', 0.6); }
    if (d.vitimaAte > m.minuto && d.rota && m.ehNoite) sentir(p.emocoes, p.p, 'medo', 2);
    if (p.fome < 30 && p.saude > 80 && p.social > 55 && d.profissao !== 'desempregado') sentir(p.emocoes, p.p, 'felicidade', 1);
    p.social = Math.max(0, p.social - 2.5 * (0.5 + p.p.extroversao / 100));
  }

  // ---- tsunami: quem decidiu fugir larga tudo e corre para o refúgio ----
  if (c.tsunami && d.fugiu) {
    const f = fuga(m, p);
    if (f === 'partir') { const r = d.refugio!; partir(m, p, r[0], 'fugindo', r[3], false, r[0] ? undefined : [r[1], r[2]]); p.estado = 'fugindo'; }
    if (f) { if (d.rota) andar(m, p); else p.estado = 'fugindo'; return; }
  }
  // ---- andar / ficar ----
  if (d.rota) {
    andar(m, p);
    if (p.fala && p.fala.ate < m.minuto) p.fala = null;
    return;
  }
  if (p.estado === 'patrulhando') {
    // patrulha: vai de esquina em esquina, sempre na rua
    if (m.minuto >= d.ate) { d.atividade = 'em-casa'; d.ate = m.minuto; }
    else {
      const x = c.ruasX[m.rng.inteiro(0, c.quadras)], z = c.ruasZ[m.rng.inteiro(0, c.quadras)];
      partir(m, p, 0, 'patrulhando', d.ate, false, [x, z]);
      d.deCarro = m.rng.chance(0.5);
      return;
    }
  }
  if (p.estado === 'passeando' || p.estado === 'protestando' || p.estado === 'fazendo-campanha' || (p.estado === 'dormindo' && !p.emCasa)) {
    // no parque/praça: anda devagar de um lado para o outro
    const pr = predioDe(m, d.lugar);
    if (pr && p.estado !== 'dormindo' && (m.tick + p.id) % 4 === 0) { p.alvoX = pr.x + m.rng.entre(-pr.w / 2.5, pr.w / 2.5); p.alvoZ = pr.z + m.rng.entre(-pr.d / 2.5, pr.d / 2.5); }
    if (p.estado !== 'dormindo') mover(m, p, p.estado === 'protestando' ? 0.12 : 0.25);
    if (p.estado === 'fazendo-campanha' && (m.tick + p.id) % 9 === 0) falarCidade(m, p, 'campanha');
    if (p.estado === 'protestando' && (m.tick + p.id) % 7 === 0) falarCidade(m, p, 'protesto');
  }
  if (p.estado === 'apagando-fogo' || p.estado === 'fugindo') {
    const pr = predioDe(m, d.lugar);
    if (pr && pr.fogo <= 0) { d.chamado = 0; d.ate = m.minuto; } // fogo apagado: volta à rotina
  }

  // ---- decidir ----
  if (p.estado === 'apagando-fogo' && d.chamado) return;
  if (m.minuto >= d.ate || (m.tick + p.id) % 3 === 0) {
    const plano = decidirAgenda(m, p);
    if (plano && (plano.lugar !== d.lugar || plano.atividade !== d.atividade || !d.lugar)) {
      if (plano.lugar === d.lugar && plano.lugar) { d.atividade = plano.atividade; d.ate = plano.ate; p.estado = plano.atividade; p.emCasa = !ehAberto(predioDe(m, d.lugar)?.tipo ?? 'casa') && plano.atividade !== 'patrulhando'; }
      else if (plano.atividade === 'patrulhando') { d.atividade = 'patrulhando'; d.ate = plano.ate; p.estado = 'patrulhando'; }
      else partir(m, p, plano.lugar, plano.atividade, plano.ate, plano.emergencia);
    } else if (plano) d.ate = Math.max(d.ate, plano.ate);
    if (p.estado === 'vagando' && d.lugar) p.estado = d.atividade;
  }
  if (p.fala && p.fala.ate < m.minuto) p.fala = null;
}

/** Tem médico de plantão e leito livre no hospital onde a pessoa está? */
function atendido(m: Mundo, p: Pessoa): boolean {
  const pr = predioDe(m, p.cid!.lugar);
  if (!pr || pr.tipo !== 'hospital') return false;
  const est = estadoHospitais(m).get(pr.id);
  return !!est && est.medicos > 0 && est.pacientes <= (pr.leitos ?? 40);
}
let hospMundo: Mundo | null = null, hospTick = -1;
const hosp = new Map<number, { medicos: number; pacientes: number }>();
function estadoHospitais(m: Mundo): Map<number, { medicos: number; pacientes: number }> {
  if (hospMundo !== m || hospTick !== m.tick) {
    hospMundo = m; hospTick = m.tick; hosp.clear();
    for (const p of m.pessoas) {
      const d = p.cid;
      if (!d || !d.lugar || d.rota) continue;
      const e = hosp.get(d.lugar) ?? { medicos: 0, pacientes: 0 };
      if (p.estado === 'trabalhando' && (d.profissao === 'medico' || d.profissao === 'enfermeiro')) e.medicos += d.profissao === 'medico' ? 1 : 0.4;
      if (p.estado === 'no-hospital') e.pacientes++;
      hosp.set(d.lugar, e);
    }
  }
  return hosp;
}

function falarCidade(m: Mundo, p: Pessoa, assunto: 'campanha' | 'protesto'): void {
  const idi = m.idiomas.get(p.idiomaNativo);
  if (!idi) return;
  const c = m.cidade!;
  const prefeito = m.porId.get(c.prefeitoId);
  const f = montar(m, idi, assunto, prefeito?.nome ?? '');
  p.fala = { texto: f.texto, traducao: f.traducao, ate: m.minuto + 120, falhou: false };
}
const montar = (m: Mundo, idi: Parameters<typeof montarFrase>[1], a: Parameters<typeof montarFrase>[2], alvo: string) => montarFrase(m.rng, idi, a, alvo);

// ------------------------------------------------------------
// A CIDADE, A CADA TICK
// ------------------------------------------------------------
export function passoCidade(m: Mundo): void {
  const c = m.cidade!;
  if (c.tsunami) passoTsunami(m);
  if (m.tick % 6 === 0) vidaSocialCidade(m);
  if (m.cfg.permitirRoubos && m.tick % 2 === 0) crimes(m);
  if (m.tick % 6 === 3 && m.cfg.permitirBrigas) brigasNoBar(m);
  incendios(m);
  // sexta-feira, 18h: dia de pagamento
  if (diaSemana(m) === 4 && m.minuto % DIA === 18 * 60) pagamentos(m);
  // eleição
  if (c.campanhaDesde < 0 && m.minuto >= c.proximaEleicao - 45 * DIA) iniciarCampanha(m);
  if (c.campanhaDesde >= 0 && m.minuto >= c.proximaEleicao) eleicao(m);
  // protesto: sábado às 14h, se a cidade está insatisfeita
  if (m.cfg.permitirProtestos && diaSemana(m) === 5 && m.minuto % DIA === 14 * 60 && c.protestoAte < m.minuto - 25 * DIA) {
    const desemprego = taxaDesemprego(m);
    if (c.aprovacao < 30 || desemprego > 0.18 || c.caixa < 0) {
      c.protestoAte = m.minuto + 4 * 60;
      const prefeito = m.porId.get(c.prefeitoId);
      const motivo = c.caixa < 0 ? 'salários atrasados' : desemprego > 0.18 ? `desemprego de ${Math.round(desemprego * 100)}%` : `prefeito(a) com só ${Math.round(c.aprovacao)}% de aprovação`;
      m.registrar('protesto', `📢 Protesto na Praça Central contra ${prefeito ? prefeito.nome : 'a prefeitura'}: ${motivo}.`, prefeito ? [prefeito.id] : [], 3);
      m.marco('primeiro-protesto', `📢 O primeiro protesto de ${c.nome}: ${motivo}.`, prefeito ? [prefeito.id] : []);
    }
  }
}

// ---------- conversas ----------
function vidaSocialCidade(m: Mundo): void {
  const grupos = new Map<number, Pessoa[]>();
  for (const p of m.pessoas) {
    const d = p.cid;
    if (!d || d.rota || p.estado === 'dormindo' || p.estado === 'preso' || p.saude === -999 || !d.lugar) continue;
    if (!grupos.has(d.lugar)) grupos.set(d.lugar, []);
    grupos.get(d.lugar)!.push(p);
  }
  const c = m.cidade!;
  for (const [, g] of grupos) {
    for (const p of g) p.social = Math.min(100, p.social + (g.length > 1 ? 10 : -2));
    if (g.length < 2) continue;
    const n = Math.min(8, Math.ceil(g.length * 0.3));
    for (let k = 0; k < n; k++) {
      const a = m.rng.escolher(g);
      let b = m.rng.escolher(g);
      // prefere quem já conhece
      for (let t = 0; t < 3 && (b === a || relacao(a, b.id) < 5); t++) b = m.rng.escolher(g);
      if (a === b) continue;
      if (!m.rng.chance(0.4 + a.p.extroversao / 250)) continue;
      conversar(m, a, b, m.idadeAnos(a));
      if (c.tsunami) conversaTsunami(m, a, b);
      // doença contagiosa passa pela conversa
      const transm = 0.06 * m.cfg.chanceDoenca * (c.epidemiaAte > m.minuto ? 3 : 1);
      if (a.cid!.contagioso && !b.cid!.doente && m.rng.chance(transm)) adoecer(m, b, m.rng.entre(15, 45), true);
      else if (b.cid!.contagioso && !a.cid!.doente && m.rng.chance(transm)) adoecer(m, a, m.rng.entre(15, 45), true);
    }
  }
}

/** Assunto da conversa na cidade (trabalho, dinheiro, rua perigosa, política…). */
export function assuntoCidade(m: Mundo, a: Pessoa): { assunto: 'trabalho' | 'dinheiro' | 'cidade' | 'politica'; alvo: string } | null {
  const d = a.cid;
  if (!d || !m.rng.chance(0.45)) return null;
  const c = m.cidade!;
  if (c.campanhaDesde >= 0 && m.idadeAnos(a) >= 16 && m.rng.chance(0.5)) {
    const voto = m.porId.get(d.voto) ?? m.porId.get(intencaoDeVoto(m, a));
    if (voto) return { assunto: 'politica', alvo: voto.nome };
  }
  if (d.profissao === 'desempregado' || a.dinheiro < 200) return { assunto: 'dinheiro', alvo: '' };
  if (d.vitimaAte > m.minuto || c.incendiosTotal > 0 && m.rng.chance(0.2)) return { assunto: 'cidade', alvo: '' };
  if (d.trabalho) return { assunto: 'trabalho', alvo: '' };
  return null;
}

// ---------- crimes ----------
function crimes(m: Mundo): void {
  const noite = m.ehNoite || m.hora >= 20;
  for (const p of m.pessoas) {
    const d = p.cid;
    if (!d || !d.rota || d.deCarro || p.saude === -999 || d.chamado) continue;
    const idade = m.idadeAnos(p);
    if (idade < 16 || idade > 55 || p.p.amabilidade > 42 || p.p.responsabilidade > 52) continue;
    const motivo = (d.profissao === 'desempregado' ? 1.5 : 0.4) + (p.dinheiro < 100 ? 1 : 0) + (p.emocoes.raiva > 60 ? 0.6 : 0) + (p.fome > 70 ? 0.5 : 0);
    const chance = 0.0012 * m.cfg.tendenciaRoubo * motivo * (noite ? 1 : 0.12) * (1 - p.p.amabilidade / 60);
    if (!m.rng.chance(chance)) continue;
    // alguém sozinho por perto, que não seja da família
    let vitima: Pessoa | undefined, policiaPerto = false;
    m.gradePessoas.vizinhos(p.x, p.z, 45, (k) => {
      const o = m.pessoas[k];
      if (o === p || !o.cid || o.saude === -999) return;
      if (o.estado === 'patrulhando' || (o.cid.profissao === 'policial' && o.cid.chamado)) { policiaPerto = true; return true; }
      if (o.cid.rota && !o.cid.deCarro && o.dinheiro > 30 && o.cid.casa !== d.casa && !vitima) vitima = o;
    });
    if (policiaPerto || !vitima) continue;
    assaltar(m, p, vitima);
  }
}

function assaltar(m: Mundo, ladrao: Pessoa, v: Pessoa): void {
  const c = m.cidade!;
  const valor = Math.min(800, Math.round(v.dinheiro * m.rng.entre(0.2, 0.5)));
  if (valor < 10) return;
  v.dinheiro -= valor; ladrao.dinheiro += valor;
  c.crimesHoje++; c.crimesMes++; m.totalRoubos++; m.roubosHoje++;
  sentir(v.emocoes, v.p, 'medo', 55); sentir(v.emocoes, v.p, 'raiva', 25); sentir(v.emocoes, v.p, 'tristeza', 15);
  v.cid!.vitimaAte = m.minuto + 40 * DIA;
  ajustarRelacao(v, ladrao.id, -60); v.queixaId = ladrao.id;
  sentir(ladrao.emocoes, ladrao.p, 'medo', 20);
  const rua = c.nomesRuasZ[Math.max(0, Math.min(c.quadras, Math.round((v.z + c.L) / c.Q)))];
  m.registrar('assalto', `🦹 ${ladrao.nome} assaltou ${v.nome} perto da ${rua} e levou R$ ${valor}.`, [ladrao.id, v.id], 2, textoMotivo(ladrao, ['amabilidade', 'raiva']));
  m.marco('primeiro-assalto', `🦹 O primeiro assalto de ${c.nome}: ${ladrao.nome} roubou ${v.nome}.`, [ladrao.id, v.id], v.x, v.z);
  // o ladrão foge para casa; a polícia é chamada
  const casa = casaDe(m, ladrao);
  if (casa) partir(m, ladrao, casa.id, 'fugindo', m.minuto + 60);
  chamarPolicia(m, ladrao, v.x, v.z);
}

function furtar(m: Mundo, p: Pessoa, pr: Predio): void {
  const c = m.cidade!;
  c.crimesHoje++; c.crimesMes++; m.totalRoubos++; m.roubosHoje++;
  if (m.rng.chance(0.4)) {
    m.registrar('furto', `🛒 ${p.nome} tentou furtar comida em ${pr.nome} e foi pego(a).`, [p.id], 2, textoMotivo(p, ['amabilidade', 'medo']));
    prender(m, p, m.rng.inteiro(3, 10));
  } else {
    c.despensa[chaveDe(p)] = (c.despensa[chaveDe(p)] ?? 0) + 4;
    pr.caixa -= m.cfg.precoComida * 3;
    m.registrar('furto', `🛒 ${p.nome} furtou comida em ${pr.nome}.`, [p.id], 1, textoMotivo(p, ['amabilidade', 'fome']));
  }
}

function chamarPolicia(m: Mundo, suspeito: Pessoa, x: number, z: number): void {
  let melhor: Pessoa | undefined, dMin = 1e12;
  for (const o of m.pessoas) {
    const d = o.cid;
    if (!d || d.profissao !== 'policial' || d.chamado || o.saude === -999 || turnoAgora(m, o) < 0) continue;
    const dd = (o.x - x) ** 2 + (o.z - z) ** 2;
    if (dd < dMin) { dMin = dd; melhor = o; }
  }
  if (!melhor) return;
  melhor.cid!.chamado = suspeito.id;
  partir(m, melhor, 0, 'patrulhando', m.minuto + 120, true, [x, z]);
}

/** Policial chegou ao local: tenta prender o suspeito. */
function resolverChamado(m: Mundo, pol: Pessoa): void {
  const d = pol.cid!;
  const s = m.porId.get(d.chamado);
  d.chamado = 0;
  if (!s || !s.cid || s.cid.presoAte > 0) return;
  const dist = Math.hypot(s.x - pol.x, s.z - pol.z);
  const chance = dist < 60 ? 0.75 : dist < 160 ? 0.45 : 0.15;
  if (m.rng.chance(chance)) {
    m.registrar('prisao', `👮 ${pol.nome} prendeu ${s.nome}.`, [pol.id, s.id], 2);
    prender(m, s, m.rng.inteiro(15, 50));
  } else m.registrar('fuga', `${s.nome} conseguiu fugir da polícia.`, [s.id, pol.id], 1);
}

function prender(m: Mundo, p: Pessoa, dias: number): void {
  const c = m.cidade!, d = p.cid!;
  const del = c.predios.find((x) => x.tipo === 'delegacia');
  d.presoAte = m.minuto + dias * DIA;
  d.ficha++;
  d.rota = null; d.rotaD = null; d.chamado = 0;
  d.lugar = del?.id ?? 0;
  if (del) { p.x = del.portaX; p.z = del.portaZ; }
  p.estado = 'preso'; p.emCasa = true;
  c.presosTotal++;
  sentir(p.emocoes, p.p, 'tristeza', 40); sentir(p.emocoes, p.p, 'raiva', 30); sentir(p.emocoes, p.p, 'medo', 30);
  m.registrar('preso', `🚔 ${p.nome} foi preso(a) por ${dias} dias.`, [p.id], 2);
  m.marco('primeira-prisao', `🚔 A primeira prisão de ${c.nome}: ${p.nome}.`, [p.id]);
  for (const o of daCasa(m, p)) if (o !== p) { sentir(o.emocoes, o.p, 'tristeza', 25); sentir(o.emocoes, o.p, 'medo', 10); }
}

function brigasNoBar(m: Mundo): void {
  const porBar = new Map<number, Pessoa[]>();
  for (const p of m.pessoas) if (p.estado === 'no-bar' && p.cid && !p.cid.rota) { const l = p.cid.lugar; if (!porBar.has(l)) porBar.set(l, []); porBar.get(l)!.push(p); }
  for (const [, g] of porBar) {
    if (g.length < 2) continue;
    const a = m.rng.escolher(g), b = m.rng.escolher(g);
    if (a === b) continue;
    const tensao = (a.emocoes.raiva + b.emocoes.raiva) / 2 - relacao(a, b.id) / 2 + (70 - a.p.amabilidade) / 2;
    if (tensao < 48 || !m.rng.chance(0.18)) continue;
    a.saude -= m.rng.entre(5, 25); b.saude -= m.rng.entre(5, 25);
    ajustarRelacao(a, b.id, -30); ajustarRelacao(b, a.id, -30);
    sentir(a.emocoes, a.p, 'raiva', 30); sentir(b.emocoes, b.p, 'raiva', 30);
    m.totalBrigas++; m.brigasHoje++;
    const bar = predioDe(m, a.cid!.lugar);
    m.registrar('briga', `🥊 ${a.nome} e ${b.nome} brigaram ${bar ? `no ${bar.nome}` : 'num bar'}.`, [a.id, b.id], 2, textoMotivo(a, ['raiva', 'amabilidade']));
    if (bar) chamarPolicia(m, a, bar.portaX, bar.portaZ);
    for (const x of [a, b]) if (x.saude <= 0) m.morrer(x, 'violencia', x === a ? b.id : a.id);
  }
}

// ---------- incêndios ----------
export function iniciarIncendio(m: Mundo, pr: Predio, causa: string): void {
  const c = m.cidade!;
  if (pr.fogo > 0 || pr.destruidoAte >= 0 || pr.tipo === 'parque' || pr.tipo === 'praca') return;
  pr.fogo = 0.4;
  c.incendiosTotal++;
  const dentro = m.pessoas.filter((p) => p.cid && p.cid.lugar === pr.id && !p.cid.rota && p.saude !== -999);
  let presos = 0;
  for (const p of dentro) {
    const preso = m.rng.chance(p.estado === 'dormindo' ? 0.25 : m.idadeAnos(p) > 75 || m.idadeAnos(p) < 5 ? 0.15 : 0.04);
    sentir(p.emocoes, p.p, 'medo', 70);
    if (preso) { presos++; p.tarefa = 'preso-no-fogo'; continue; }
    // sai correndo e fica olhando do outro lado da rua
    p.cid!.lugar = pr.id; p.estado = 'fugindo'; p.cid!.atividade = 'fugindo'; p.cid!.ate = m.minuto + 180;
    p.emCasa = false;
    p.x = pr.portaX + m.rng.entre(-4, 4); p.z = pr.portaZ + (pr.frente === 'N' ? -2.5 : pr.frente === 'S' ? 2.5 : 0) + m.rng.entre(-1, 1);
    p.px = p.x; p.pz = p.z;
  }
  m.registrar('incendio', `🔥 Incêndio em ${pr.nome} (${pr.rua}, ${pr.numero}): ${causa}.${presos ? ` ${presos} pessoa(s) presa(s) lá dentro!` : ''}`, dentro.map((p) => p.id).slice(0, 8), 3);
  m.marco('primeiro-incendio', `🔥 O primeiro incêndio de ${c.nome}: ${pr.nome}.`, [], pr.x, pr.z);
  // chama os bombeiros de plantão (se não houver, os de folga também vêm)
  let bombeiros = m.pessoas.filter((p) => p.cid?.profissao === 'bombeiro' && !p.cid.chamado && p.saude !== -999 && turnoAgora(m, p) > 0);
  if (bombeiros.length < 2) bombeiros = m.pessoas.filter((p) => p.cid?.profissao === 'bombeiro' && !p.cid.chamado && p.saude !== -999 && p.cid.presoAte < m.minuto);
  for (const b of bombeiros.slice(0, 8)) {
    b.cid!.chamado = pr.id;
    partir(m, b, pr.id, 'apagando-fogo', m.minuto + 12 * 60, true);
  }
}

function incendios(m: Mundo): void {
  const c = m.cidade!;
  const noLocal = new Map<number, Pessoa[]>();
  for (const p of m.pessoas) if (p.estado === 'apagando-fogo' && p.cid && !p.cid.rota && p.cid.chamado) { const l = p.cid.chamado; if (!noLocal.has(l)) noLocal.set(l, []); noLocal.get(l)!.push(p); }
  for (const pr of c.predios) {
    if (pr.fogo <= 0) continue;
    const bombeiros = noLocal.get(pr.id) ?? [];
    pr.fogo += (pr.tipo === 'fabrica' ? 0.07 : 0.05) - 0.14 * bombeiros.length;
    // presos lá dentro: os bombeiros tiram (um por tick)
    if (bombeiros.length) {
      const preso = m.pessoas.find((p) => p.cid && p.cid.lugar === pr.id && p.tarefa === 'preso-no-fogo' && p.saude !== -999);
      if (preso && m.rng.chance(0.6)) {
        const heroi = m.rng.escolher(bombeiros);
        preso.tarefa = ''; preso.estado = 'fugindo'; preso.emCasa = false; preso.x = pr.portaX + 2; preso.z = pr.portaZ;
        sentir(preso.emocoes, preso.p, 'felicidade', 30); ajustarRelacao(preso, heroi.id, 50);
        m.registrar('resgate', `🧑‍🚒 ${heroi.nome} salvou ${preso.nome} do incêndio em ${pr.nome}.`, [heroi.id, preso.id], 3);
      }
    }
    // fogo forte espalha para o vizinho
    if (pr.fogo > 1.6 && m.rng.chance(0.02)) {
      const viz = c.predios.find((o) => o !== pr && o.fogo <= 0 && o.destruidoAte < 0 && Math.abs(o.x - pr.x) < (o.w + pr.w) / 2 + 2.5 && Math.abs(o.z - pr.z) < (o.d + pr.d) / 2 + 2.5);
      if (viz) iniciarIncendio(m, viz, `o fogo veio de ${pr.nome}`);
    }
    if (pr.fogo <= 0) {
      pr.fogo = 0;
      m.registrar('incendio-fim', `🚒 Os bombeiros apagaram o incêndio em ${pr.nome}.`, bombeiros.map((b) => b.id).slice(0, 6), 2);
      for (const b of bombeiros) { b.cid!.chamado = 0; b.cid!.ate = m.minuto; }
      for (const p of m.pessoas) if (p.cid && p.cid.lugar === pr.id && p.tarefa === 'preso-no-fogo') p.tarefa = '';
    } else if (pr.fogo >= 2.5) {
      pr.fogo = 0;
      pr.destruidoAte = m.minuto + 90 * DIA;
      let mortos = 0;
      for (const p of [...m.pessoas]) {
        if (p.cid?.lugar === pr.id && p.tarefa === 'preso-no-fogo') { p.tarefa = ''; m.morrer(p, 'incendio'); mortos++; }
      }
      m.registrar('destruido', `💥 ${pr.nome} foi destruído pelo fogo.${mortos ? ` ${mortos} pessoa(s) morreram.` : ''}`, [], 3);
      for (const b of bombeiros) { b.cid!.chamado = 0; b.cid!.ate = m.minuto; }
      // quem morava lá fica sem casa
      for (const p of m.pessoas) {
        if (p.cid?.casa !== pr.id) continue;
        sentir(p.emocoes, p.p, 'tristeza', 60);
        p.cid.casa = 0; p.cid.apto = 0;
      }
      m.mudouConstrucoes = true;
    }
  }
}

// ---------- saúde ----------
export function adoecer(m: Mundo, p: Pessoa, gravidade: number, contagioso: boolean): void {
  const d = p.cid!;
  if (d.doente > 0) return;
  d.doente = gravidade; d.contagioso = contagioso;
  if (gravidade > 60 || m.acompanhados.has(p.id)) m.registrar('doenca', `🤒 ${p.nome} ficou ${gravidade > 70 ? 'gravemente ' : ''}doente.`, [p.id], gravidade > 70 ? 2 : 1);
}

/** Rede de proteção: cesta básica para quem não tem comida nem dinheiro (mais generosa com "Cuidar das Pessoas"). */
function cestaBasica(m: Mundo): void {
  const c = m.cidade!, cfg = m.cfg;
  const casas = new Map<string, Pessoa[]>();
  for (const p of m.pessoas) if (p.cid?.casa && p.saude !== -999) { const k = chaveDe(p); if (!casas.has(k)) casas.set(k, []); casas.get(k)!.push(p); }
  for (const [k, membros] of casas) {
    const dinheiro = membros.reduce((s, o) => s + Math.max(0, o.dinheiro), 0);
    if ((c.despensa[k] ?? 0) >= 1 || dinheiro > cfg.precoComida * 6) continue;
    const qtd = Math.ceil(membros.length * 4 * Math.min(1.5, 0.5 + c.politica.auxilio * 5));
    c.despensa[k] = (c.despensa[k] ?? 0) + qtd;
    c.caixa -= qtd * cfg.precoComida * 0.6;
    if (membros.some((o) => m.acompanhados.has(o.id))) m.registrar('cesta', `🧺 A família ${membros[0].sobrenome} recebeu uma cesta básica da prefeitura.`, membros.map((o) => o.id).slice(0, 4), 1);
  }
}

// ---------- pagamentos (toda sexta) ----------
function pagamentos(m: Mundo): void {
  const c = m.cidade!, cfg = m.cfg;
  const imp = c.politica.imposto;
  // universitário recebe mesada dos pais
  for (const p of m.pessoas) {
    if (p.cid?.profissao !== 'universitario') continue;
    const pai = [m.porId.get(p.maeId), m.porId.get(p.paiId)].find((x) => x && x.dinheiro > 1500);
    if (pai) { const v = Math.min(250, pai.dinheiro * 0.03); pai.dinheiro -= v; p.dinheiro += v; }
  }
  for (const p of m.pessoas) {
    const d = p.cid;
    if (!d || p.saude === -999) continue;
    if (d.profissao === 'aposentado') { const v = cfg.salarioMinimo / 4.33; c.caixa -= v; p.dinheiro += v; continue; }
    if (d.profissao === 'desempregado' && c.politica.auxilio > 0 && d.desempregadoDesde > m.minuto - 270 * DIA) {
      const v = (cfg.salarioMinimo * 0.5 * (c.politica.auxilio / 0.1)) / 4.33;
      c.caixa -= v; p.dinheiro += v; continue;
    }
    if (!d.trabalho || d.salario <= 0) continue;
    const pr = predioDe(m, d.trabalho);
    if (!pr) continue;
    const bruto = d.salario / 4.33;
    const publico = pr.publico || d.profissao === 'prefeito' || d.profissao === 'servidor' && pr.tipo === 'prefeitura';
    if (publico) {
      if (c.caixa < -cfg.populacaoInicial * 400) { sentir(p.emocoes, p.p, 'raiva', 15); continue; } // prefeitura sem dinheiro: salário atrasa
      c.caixa -= bruto;
    } else {
      if (d.profissao === 'empresario' && pr.caixa < bruto) continue; // dono só tira se o negócio pode
      pr.caixa -= bruto; pr.despesaMes += bruto;
    }
    p.dinheiro += bruto * (1 - imp);
    c.caixa += bruto * imp;
    if (m.rng.chance(0.3)) sentir(p.emocoes, p.p, 'felicidade', 4);
  }
}

// ------------------------------------------------------------
// TODO DIA
// ------------------------------------------------------------
export function diaDaCidade(m: Mundo): void {
  const c = m.cidade!, cfg = m.cfg;
  const pop = m.pessoas.length;
  // negócios: fornecedores e receita de quem vende para fora (escritórios e fábricas)
  const trabalhouHoje = new Map<number, number>();
  for (const p of m.pessoas) if (p.cid?.trabalho && p.cid.faltas >= 0 && turnoAtivoNoDia(m, p)) trabalhouHoje.set(p.cid.trabalho, (trabalhouHoje.get(p.cid.trabalho) ?? 0) + p.cid.salario);
  for (const pr of c.predios) {
    if (pr.publico || !pr.donoId && !['mercado', 'padaria', 'farmacia', 'restaurante', 'bar', 'loja', 'escritorio', 'fabrica'].includes(pr.tipo)) continue;
    if (!pr.aberto) continue;
    pr.caixa -= pr.receitaHoje * 0.42; // fornecedores (mercadoria)
    pr.caixa -= (pr.andares * pr.w * pr.d) * 0.08; // aluguel/contas do ponto
    if (pr.tipo === 'escritorio' || pr.tipo === 'fabrica') {
      const folha = trabalhouHoje.get(pr.id) ?? 0;
      const receita = (folha / 21) * 1.55 * c.demanda;
      pr.caixa += receita * (1 - c.politica.imposto * 0.5); c.caixa += receita * c.politica.imposto * 0.5; pr.receitaMes += receita;
    }
    pr.receitaHoje = 0;
  }
  // a economia de fora oscila (e as crises passam)
  if (c.crisesAte > m.minuto) c.demanda = Math.max(0.45, c.demanda * 0.995);
  else c.demanda += (1 - c.demanda) * 0.02 + m.rng.normal(0, 0.004);

  // pessoas: envelhecer, doenças, aposentadoria, escola
  for (const p of m.pessoas) {
    const d = p.cid;
    if (!d || p.saude === -999) continue;
    const idade = m.idadeAnos(p);
    const ontem = idade - 1 / cfg.diasPorAno;
    // doenças (gripe, virose, infarto nos mais velhos)
    if (!d.doente && m.rng.chance(0.0012 * cfg.chanceDoenca * (idade > 65 ? 3 : idade < 5 ? 2 : 1))) adoecer(m, p, m.rng.entre(12, 55), m.rng.chance(0.35));
    if (!d.doente && idade > 58 && m.rng.chance(0.00025 * cfg.chanceDoenca)) adoecer(m, p, m.rng.entre(80, 95), false);
    // marcos da idade
    if (ontem < 6 && idade >= 6 && d.profissao === 'crianca') { d.profissao = 'estudante'; d.escola = escolaPerto(m, p)?.id ?? 0; }
    if (ontem < 18 && idade >= 18 && (d.profissao === 'estudante' || d.profissao === 'crianca')) formar(m, p);
    if (d.profissao === 'universitario' && idade >= 23 && ontem < 23) { d.escolaridade = 3; d.escola = 0; d.profissao = 'desempregado'; d.desempregadoDesde = m.minuto; m.registrar('formatura', `🎓 ${p.nome} se formou na universidade.`, [p.id], 2); sentir(p.emocoes, p.p, 'felicidade', 40); }
    if (ontem < 65 && idade >= 65 && d.trabalho && d.profissao !== 'prefeito') { demitir(m, p, 'aposentadoria', false); d.profissao = 'aposentado'; d.salario = cfg.salarioMinimo; m.registrar('aposentadoria', `${p.nome} se aposentou.`, [p.id], 1); }
    // preso há muito tempo: perde o emprego
    if (d.presoAte > m.minuto + 10 * DIA && d.trabalho && d.profissao !== 'prefeito') demitir(m, p, 'ficou preso(a)');
    // quem cuida da casa mas não tem ninguém que traga dinheiro precisa trabalhar
    if (d.profissao === 'do-lar' && !m.porId.get(p.parceiroId)?.cid?.salario) { d.profissao = 'desempregado'; d.desempregadoDesde = m.minuto; }
    // sem dinheiro e sem comida: a família ajuda (quem é mais amável e mais próximo ajuda mais)
    if (idade >= 16 && p.dinheiro < cfg.precoComida * 3 && (c.despensa[chaveDe(p)] ?? 0) < 2) {
      const parentes = [p.parceiroId, p.maeId, p.paiId, ...m.pessoas.filter((o) => (o.maeId === p.id || o.paiId === p.id) || (p.maeId && o.maeId === p.maeId && o !== p)).map((o) => o.id)];
      const quem = parentes.map((id) => m.porId.get(id)).filter((o): o is Pessoa => !!o && o.dinheiro > 1500 && relacao(o, p.id) > 0)
        .sort((a, b) => b.p.amabilidade + relacao(b, p.id) - (a.p.amabilidade + relacao(a, p.id)))[0];
      if (quem && m.rng.chance(0.3 + quem.p.amabilidade / 150)) {
        const v = Math.round(Math.min(400, quem.dinheiro * 0.06));
        quem.dinheiro -= v; p.dinheiro += v;
        ajustarRelacao(p, quem.id, 6);
        sentir(p.emocoes, p.p, 'felicidade', 8);
        m.registrar('ajuda', `${quem.nome} ajudou ${p.nome} com R$ ${v}.`, [quem.id, p.id], 1, textoMotivo(quem, ['amabilidade']));
      }
    }
    // morador(a) de rua procura casa quando tem dinheiro
    if (!d.casa && idade >= 18 && p.dinheiro > cfg.aluguelMedio * 2) mudarParaVaga(m, p, daCasa(m, p));
  }

  cuidarDosSozinhos(m);
  cestaBasica(m);
  // todo mês (a cada 30 dias)
  if (c.tsunami) diaTsunami(m);
  if (m.dia % 30 === 0) mesDaCidade(m);
  // eleições, aprovação, prefeito morto
  if (!m.porId.has(c.prefeitoId)) {
    const vice = c.resultado.map((k) => m.porId.get(k.id)).find((p) => p && p.id !== c.prefeitoId);
    const novo = vice ?? m.pessoas.filter((p) => p.cid?.profissao === 'servidor')[0];
    if (novo) { assumirPrefeitura(m, novo, plataformaDe(novo), true); m.registrar('posse', `🏛️ ${novo.nome} assumiu a prefeitura no lugar do(a) prefeito(a) que faleceu.`, [novo.id], 3); }
  }
  // prédios destruídos: reconstrução
  for (const pr of c.predios) {
    if (pr.destruidoAte >= 0 && m.minuto >= pr.destruidoAte) {
      const custo = 15000 * Math.max(1, pr.andares);
      if (c.caixa > custo) { c.caixa -= custo; pr.destruidoAte = -1; m.mudouConstrucoes = true; m.registrar('reconstrucao', `🏗️ ${pr.nome} foi reconstruído.`, [], 1); }
      else pr.destruidoAte = m.minuto + 30 * DIA;
    }
  }
  // incêndios por acaso
  for (const pr of c.predios) {
    const base = 0.000012 * cfg.chanceIncendio * (pr.tipo === 'fabrica' ? 4 : pr.tipo === 'restaurante' ? 3 : pr.tipo === 'casa' ? 0.8 : 1);
    if (m.rng.chance(base)) iniciarIncendio(m, pr, m.rng.escolher(['curto-circuito', 'vazamento de gás', 'panela esquecida no fogão', 'faísca de máquina']));
  }
  void pop;
}

function turnoAtivoNoDia(m: Mundo, p: Pessoa): boolean {
  const t = PROFISSOES[p.cid!.profissao].turno;
  const dow = (m.dia - 1 + 7) % 7; // o dia que acabou
  return t === 'plantao' || t === 'noite' || (t === 'loja' ? dow < 6 : t === 'restaurante' ? dow !== 0 : t === 'fabrica' ? dow < 6 : dow < 5);
}

function escolaPerto(m: Mundo, p: Pessoa): Predio | undefined {
  const c = m.cidade!;
  const esc = c.predios.filter((x) => x.tipo === 'escola');
  if (!esc.length) return undefined;
  return esc.reduce((a, b) => ((b.x - p.x) ** 2 + (b.z - p.z) ** 2 < (a.x - p.x) ** 2 + (a.z - p.z) ** 2 ? b : a));
}

/** 18 anos: termina a escola. Escolaridade depende de responsabilidade e abertura. */
function formar(m: Mundo, p: Pessoa): void {
  const d = p.cid!;
  const nota = (p.p.responsabilidade + p.p.abertura) / 200 + m.rng.normal(0, 0.15);
  d.escolaridade = nota > 0.5 ? 1 : 0;
  d.escola = 0;
  const uni = m.cidade!.predios.find((x) => x.tipo === 'universidade');
  if (uni && nota > 0.52 && m.rng.chance(0.6)) { d.profissao = 'universitario'; d.escola = uni.id; m.registrar('universidade', `🎓 ${p.nome} entrou na universidade.`, [p.id], 2); }
  else { d.profissao = 'desempregado'; d.desempregadoDesde = m.minuto; m.registrar('escola', `${p.nome} terminou a escola e começou a procurar emprego.`, [p.id], 1); }
}

/** Muda para uma moradia vazia (aluga). */
function mudarParaVaga(m: Mundo, p: Pessoa, junto: Pessoa[]): boolean {
  const c = m.cidade!;
  const ocupadas = new Set<string>();
  for (const o of m.pessoas) if (o.cid?.casa) ocupadas.add(chaveCasa(o.cid.casa, o.cid.apto));
  const vagas: [string, Predio, number][] = [];
  for (const pr of c.predios) {
    if (pr.destruidoAte >= 0) continue;
    if (pr.tipo === 'casa' && !ocupadas.has(chaveCasa(pr.id, 0))) vagas.push([chaveCasa(pr.id, 0), pr, 0]);
    if (pr.tipo === 'predio') for (let a = 1; a <= pr.unidades; a++) { const apto = Math.ceil(a / 4) * 100 + ((a - 1) % 4) + 1; if (!ocupadas.has(chaveCasa(pr.id, apto))) vagas.push([chaveCasa(pr.id, apto), pr, apto]); }
    if (vagas.length > 200) break;
  }
  if (!vagas.length) return false;
  const [k, pr, apto] = vagas[m.rng.inteiro(0, vagas.length - 1)];
  const quem = junto.length ? junto : [p];
  for (const o of quem) { o.cid!.casa = pr.id; o.cid!.apto = apto; }
  c.despensa[k] = c.despensa[k] ?? 4; c.dividas[k] = 0; c.proprietarios[k] = false;
  m.registrar('mudanca', `🏠 ${p.nome} se mudou para ${pr.tipo === 'casa' ? 'uma casa' : 'um apartamento'} na ${pr.rua}.`, quem.map((o) => o.id).slice(0, 4), 1);
  return true;
}

/** Casal novo: vão morar juntos (se nenhum mora só, alugam um lugar). */
export function casalNaCidade(m: Mundo, a: Pessoa, b: Pessoa): void {
  if (!a.cid || !b.cid || a.cid.casa === b.cid.casa && a.cid.apto === b.cid.apto) return;
  const comPais = (x: Pessoa) => daCasa(m, x).some((o) => o.id === x.maeId || o.id === x.paiId);
  // quem se muda leva junto os filhos pequenos
  const levar = (quem: Pessoa) => [quem, ...daCasa(m, quem).filter((o) => (o.maeId === quem.id || o.paiId === quem.id) && m.idadeAnos(o) < 18)];
  const mudar = (grupo: Pessoa[], para: Pessoa) => { for (const o of grupo) { o.cid!.casa = para.cid!.casa; o.cid!.apto = para.cid!.apto; } };
  if (!comPais(a) && a.cid.casa) mudar(levar(b), a);
  else if (!comPais(b) && b.cid.casa) mudar(levar(a), b);
  else if (a.dinheiro + b.dinheiro > m.cfg.aluguelMedio * 2) mudarParaVaga(m, a, [...levar(a), ...levar(b)]);
}

/** Criança ou adolescente que ficou sem nenhum adulto em casa vai morar com um parente. */
function cuidarDosSozinhos(m: Mundo): void {
  const adultosPorCasa = new Map<string, number>();
  for (const p of m.pessoas) if (p.cid?.casa && m.idadeAnos(p) >= 18 && p.cid.presoAte < m.minuto) { const k = chaveDe(p); adultosPorCasa.set(k, (adultosPorCasa.get(k) ?? 0) + 1); }
  for (const p of m.pessoas) {
    const d = p.cid;
    if (!d || m.idadeAnos(p) >= 16 || (d.casa && adultosPorCasa.get(chaveDe(p)))) continue;
    // pai/mãe vivo(a), avós, irmão adulto ou quem mais gosta dela
    const candidatos = [p.maeId, p.paiId].map((id) => m.porId.get(id))
      .concat([p.maeId, p.paiId].flatMap((id) => { const x = m.porId.get(id) ?? undefined; return x ? [m.porId.get(x.maeId), m.porId.get(x.paiId)] : []; }))
      .concat(m.pessoas.filter((o) => o.maeId && o.maeId === p.maeId && m.idadeAnos(o) >= 18));
    let tutor = candidatos.find((o) => o && o.cid?.casa && m.idadeAnos(o) >= 18 && o.cid.presoAte < m.minuto);
    if (!tutor) {
      let melhor = 30;
      for (const [id, v] of p.relacoes) { const o = m.porId.get(id); if (o && v > melhor && o.cid?.casa && m.idadeAnos(o) >= 21) { melhor = v; tutor = o; } }
    }
    if (!tutor) continue;
    d.casa = tutor.cid!.casa; d.apto = tutor.cid!.apto;
    ajustarRelacao(tutor, p.id, 30);
    m.registrar('tutela', `${tutor.nome} passou a cuidar de ${p.nome}, que estava sem nenhum adulto em casa.`, [tutor.id, p.id], 2);
  }
}

/** Separação: quem tem menos laço com a casa sai. */
export function separacaoNaCidade(m: Mundo, a: Pessoa, b: Pessoa): void {
  if (!a.cid || !b.cid || chaveCasa(a.cid.casa, a.cid.apto) !== chaveCasa(b.cid.casa, b.cid.apto)) return;
  const sai = a.p.extroversao > b.p.extroversao ? a : b;
  if (!mudarParaVaga(m, sai, [sai])) {
    const mae = m.porId.get(sai.maeId) ?? m.porId.get(sai.paiId);
    if (mae?.cid?.casa) { sai.cid!.casa = mae.cid.casa; sai.cid!.apto = mae.cid.apto; }
  }
}

// ------------------------------------------------------------
// TODO MÊS
// ------------------------------------------------------------
function mesDaCidade(m: Mundo): void {
  const c = m.cidade!, cfg = m.cfg;
  // ---- aluguel e IPTU ----
  const casas = new Map<string, Pessoa[]>();
  for (const p of m.pessoas) if (p.cid?.casa && p.saude !== -999) { const k = chaveDe(p); if (!casas.has(k)) casas.set(k, []); casas.get(k)!.push(p); }
  for (const [k, membros] of casas) {
    const pr = predioDe(m, membros[0].cid!.casa);
    if (!pr) continue;
    const adultos = membros.filter((o) => m.idadeAnos(o) >= 18);
    if (!adultos.length) continue;
    const dono = c.proprietarios[k];
    const valor = dono ? cfg.aluguelMedio * 0.08 : cfg.aluguelMedio * (pr.tipo === 'casa' ? 1.15 : 0.75 + Math.min(0.6, pr.andares / 30));
    const total = adultos.reduce((s, o) => s + Math.max(0, o.dinheiro), 0);
    if (total >= valor) {
      for (const o of adultos) o.dinheiro -= valor * (Math.max(0, o.dinheiro) / total);
      if (dono) c.caixa += valor;
      c.dividas[k] = 0;
    } else if (!dono) {
      c.dividas[k] = (c.dividas[k] ?? 0) + 1;
      for (const o of adultos) { sentir(o.emocoes, o.p, 'medo', 20); sentir(o.emocoes, o.p, 'tristeza', 10); }
      if (c.dividas[k] >= 3) {
        // despejo
        m.registrar('despejo', `📦 A família ${adultos[0].sobrenome} foi despejada por falta de pagamento do aluguel.`, membros.map((o) => o.id).slice(0, 5), 3);
        m.marco('primeiro-despejo', `📦 O primeiro despejo de ${c.nome}: família ${adultos[0].sobrenome}.`, membros.map((o) => o.id).slice(0, 3));
        // vão para a casa de um parente… ou para a rua
        const parente = adultos.map((o) => m.porId.get(o.maeId) ?? m.porId.get(o.paiId)).find((x) => x?.cid?.casa);
        for (const o of membros) { o.cid!.casa = parente ? parente.cid!.casa : 0; o.cid!.apto = parente ? parente.cid!.apto : 0; sentir(o.emocoes, o.p, 'tristeza', 50); }
        if (!parente) m.marco('primeiro-morador-de-rua', `🛏️ A família ${adultos[0].sobrenome} passou a morar na rua.`, membros.map((o) => o.id).slice(0, 3));
        delete c.dividas[k];
      }
    }
  }
  c.semTeto = m.pessoas.filter((p) => p.cid && !p.cid.casa && p.saude !== -999).length;

  // ---- gastos do dia a dia que não aparecem na tela (contas, roupas, transporte, lanches…) ----
  // cada adulto gasta parte do que ganha e um pouco do que guardou; o dinheiro vai para o comércio da cidade
  const comercio = c.predios.filter((pr) => pr.aberto && !pr.publico && ['mercado', 'padaria', 'farmacia', 'restaurante', 'bar', 'loja'].includes(pr.tipo));
  if (comercio.length) {
    for (const p of m.pessoas) {
      const d = p.cid;
      if (!d || m.idadeAnos(p) < 18 || p.dinheiro <= 0) continue;
      const renda = d.salario || (d.profissao === 'aposentado' ? cfg.salarioMinimo : 0);
      const gasto = Math.min(p.dinheiro, renda * 0.3 + Math.max(0, p.dinheiro - renda * 3) * 0.04);
      if (gasto < 5) continue;
      // perto de casa, mas espalhado
      const pr = comercio[(p.id * 7 + m.dia) % comercio.length];
      pagar(m, p, Math.round(gasto * 0.6), pr);
      pagar(m, p, Math.round(gasto * 0.4), comercio[(p.id * 13 + m.dia * 3) % comercio.length]);
    }
  }

  // ---- negócios: lucro, falência, demissões, contratação ----
  const funcionarios = new Map<number, Pessoa[]>();
  for (const p of m.pessoas) if (p.cid?.trabalho) { const l = p.cid.trabalho; if (!funcionarios.has(l)) funcionarios.set(l, []); funcionarios.get(l)!.push(p); }
  for (const pr of c.predios) {
    const equipe = funcionarios.get(pr.id) ?? [];
    // faltas demais: demissão (vale para todos)
    for (const p of equipe) {
      if (p.cid!.faltas > 5 && p.cid!.profissao !== 'empresario' && p.cid!.profissao !== 'prefeito') demitir(m, p, 'faltou demais');
      else p.cid!.faltas = 0;
      // aumento para quem é responsável e está há anos no emprego
      if (p.cid!.trabalho && p.p.responsabilidade > 62 && m.minuto - p.cid!.admissao > 2 * cfg.diasPorAno * DIA && m.rng.chance(0.04)) {
        p.cid!.salario = Math.round(p.cid!.salario * 1.12);
        sentir(p.emocoes, p.p, 'felicidade', 25);
        m.registrar('aumento', `📈 ${p.nome} ganhou um aumento.`, [p.id], 1);
      }
    }
    if (pr.publico || !pr.donoId) continue;
    const folhaMes = equipe.reduce((s, p) => s + p.cid!.salario, 0);
    const dono = m.porId.get(pr.donoId);
    if (pr.caixa > folhaMes * 3 && dono) {
      // lucro: metade do excesso vai para o dono
      const lucro = (pr.caixa - folhaMes * 3) * 0.5;
      pr.caixa -= lucro; dono.dinheiro += lucro;
    }
    if (pr.caixa < -folhaMes * 1.5 - 5000) {
      // falência
      c.falenciasTotal++;
      m.registrar('falencia', `📉 ${pr.nome} faliu e fechou as portas. ${equipe.length} pessoa(s) perderam o emprego.`, [pr.donoId, ...equipe.map((p) => p.id)].slice(0, 8), 3);
      m.marco('primeira-falencia', `📉 A primeira falência de ${c.nome}: ${pr.nome}.`, [pr.donoId]);
      for (const p of equipe) demitir(m, p, `${pr.nome} faliu`, false);
      if (dono?.cid) { dono.cid.profissao = 'desempregado'; dono.cid.trabalho = 0; dono.cid.desempregadoDesde = m.minuto; sentir(dono.emocoes, dono.p, 'tristeza', 60); }
      pr.aberto = false; pr.donoId = 0; pr.caixa = 0; pr.nome = `${LUGARES[pr.tipo].nome} (fechado — aluga-se)`;
    } else if (pr.caixa < -folhaMes * 0.5 && equipe.length > 1) {
      // corte de custos: demite quem é menos responsável
      const pior = equipe.filter((p) => p.cid!.profissao !== 'empresario').sort((a, b) => a.p.responsabilidade - b.p.responsabilidade)[0];
      if (pior) demitir(m, pior, 'corte de custos');
    }
    pr.receitaMes = 0; pr.despesaMes = 0;
  }
  // ---- a cidade cresce: com gente procurando emprego, fábricas e escritórios abrem vagas ----
  // (o que elas produzem é vendido para fora da cidade, então mais gente trabalhando = mais receita)
  const desemp = taxaDesemprego(m);
  if (desemp > 0.05 && c.demanda > 0.8) {
    const novas = Math.ceil(m.pessoas.length * (desemp - 0.04) * 0.45);
    const empresas = c.predios.filter((pr) => pr.aberto && pr.destruidoAte < 0 && !pr.publico && (pr.tipo === 'fabrica' || pr.tipo === 'escritorio') && pr.caixa > 0);
    for (let k = 0; k < novas && empresas.length; k++) {
      const e = empresas[k % empresas.length];
      const prof: Profissao = e.tipo === 'fabrica' ? 'operario' : m.rng.chance(0.5) ? 'analista' : 'vendedor';
      if ((e.vagas[prof] ?? 0) < 10 + e.andares * 8) e.vagas[prof] = (e.vagas[prof] ?? 0) + 1;
    }
    if (novas > 3 && empresas.length) m.registrar('vagas', `💼 As empresas de ${c.nome} abriram ${novas} vagas novas.`, [], 1);
  }

  // ---- novos negócios: quem tem dinheiro e coragem abre um ponto fechado ----
  const fechados = c.predios.filter((pr) => !pr.aberto && pr.destruidoAte < 0);
  for (const pr of fechados.slice(0, 3)) {
    const emp = m.pessoas.find((p) => p.cid && m.idadeAnos(p) >= 22 && m.idadeAnos(p) < 62 && p.dinheiro > 15000 && p.cid.profissao !== 'empresario' && p.cid.profissao !== 'prefeito' && p.p.abertura > 55 && p.p.responsabilidade > 45);
    if (!emp || !emp.cid) continue;
    const tipo = tipoQueFalta(m, pr.tipo);
    if (emp.cid.trabalho) demitir(m, emp, 'pediu demissão para abrir o próprio negócio', false);
    emp.dinheiro -= 12000;
    pr.tipo = tipo; pr.aberto = true; pr.donoId = emp.id; pr.caixa = 12000;
    pr.nome = nomeNegocio(m.rng, tipo, emp);
    pr.vagas = vagasNegocio(tipo, pr.andares);
    emp.cid.profissao = 'empresario'; emp.cid.trabalho = pr.id; emp.cid.salario = Math.round(cfg.salarioMinimo * 3); emp.cid.desempregadoDesde = -1;
    c.aberturasTotal++;
    sentir(emp.emocoes, emp.p, 'felicidade', 40);
    m.registrar('inauguracao', `🎉 ${emp.nome} inaugurou ${pr.nome} (${pr.rua}, ${pr.numero}).`, [emp.id], 2, textoMotivo(emp, ['abertura', 'responsabilidade']));
    m.mudouConstrucoes = true;
  }

  // ---- experimento tsunami: a verba de proteção sai antes das outras obras ----
  if (c.tsunami) mesTsunami(m);

  // ---- obras e serviços: a prefeitura investe o que sobra (contratos com empresas da cidade) ----
  const reserva = m.pessoas.length * 1500;
  if (c.caixa > reserva) {
    const empresas = c.predios.filter((pr) => pr.aberto && !pr.publico && (pr.tipo === 'escritorio' || pr.tipo === 'fabrica'));
    const gasto = (c.caixa - reserva) * 0.35;
    if (empresas.length) {
      c.caixa -= gasto;
      for (const e of empresas) { e.caixa += gasto / empresas.length; e.receitaMes += gasto / empresas.length; }
    }
  }

  // ---- serviço público: contrata/demite conforme o orçamento ----
  const pop = m.pessoas.length;
  const metas: [TipoPredio, Profissao, number][] = [
    ['delegacia', 'policial', (pop / 110) * (c.politica.policia / 0.3)],
    ['hospital', 'medico', (pop / 300) * (c.politica.saude / 0.3)],
    ['hospital', 'enfermeiro', (pop / 150) * (c.politica.saude / 0.3)],
    ['escola', 'professor', (pop * 0.17 / 25) * (c.politica.educacao / 0.3)],
    ['bombeiros', 'bombeiro', pop / 200],
  ];
  for (const [tipo, prof, meta] of metas) {
    const lugares = c.predios.filter((x) => x.tipo === tipo && x.destruidoAte < 0);
    if (!lugares.length) continue;
    const por = Math.max(1, Math.round(meta / lugares.length));
    for (const l of lugares) l.vagas[prof] = por;
    if (c.caixa < 0) continue; // sem dinheiro: não contrata
    let atuais = m.pessoas.filter((p) => p.cid?.profissao === prof).length;
    for (const p of m.pessoas) {
      if (atuais >= meta) break;
      if (p.cid?.profissao !== 'desempregado' || p.cid.escolaridade < PROFISSOES[prof].escolaridade) continue;
      const l = lugares.find((x) => vagaPara(m, x, p.cid!.escolaridade) === prof) ?? lugares[0];
      contratar(m, p, l, prof);
      atuais++;
    }
  }
  if (c.caixa < -cfg.populacaoInicial * 600) {
    // crise na prefeitura: demite servidores
    const corte = m.pessoas.filter((p) => p.cid?.profissao === 'servidor').slice(0, 3);
    for (const p of corte) demitir(m, p, 'corte na prefeitura');
    if (corte.length) m.registrar('crise-prefeitura', `💸 A prefeitura está sem dinheiro e demitiu ${corte.length} servidor(es).`, [c.prefeitoId], 3);
  }

  // ---- corrupção ----
  const prefeito = m.porId.get(c.prefeitoId);
  if (cfg.permitirCorrupcao && prefeito && prefeito.p.amabilidade < 40 && prefeito.p.responsabilidade < 50 && c.caixa > 0 && m.rng.chance(0.3)) {
    const desvio = Math.round(c.caixa * m.rng.entre(0.02, 0.06));
    c.caixa -= desvio; c.desviado += desvio; prefeito.dinheiro += desvio;
    if (m.rng.chance(Math.min(0.6, c.desviado / Math.max(50000, cfg.populacaoInicial * 300)))) {
      c.escandalos++;
      c.aprovacao = Math.max(0, c.aprovacao - 25);
      m.registrar('escandalo', `📰 Escândalo: ${prefeito.nome} desviou R$ ${Math.round(c.desviado).toLocaleString('pt-BR')} da prefeitura!`, [prefeito.id], 3, textoMotivo(prefeito, ['amabilidade', 'responsabilidade']));
      m.marco('primeiro-escandalo', `📰 O primeiro escândalo de corrupção de ${c.nome}: ${prefeito.nome}.`, [prefeito.id]);
      for (const p of m.pessoas) if (m.rng.chance(0.5)) { ajustarRelacao(p, prefeito.id, -20); sentir(p.emocoes, p.p, 'raiva', 10); }
      if (c.aprovacao < 20 && c.resultado.length > 1) {
        const vice = c.resultado.map((k) => m.porId.get(k.id)).find((x) => x && x !== prefeito);
        if (vice) {
          m.registrar('impeachment', `⚖️ ${prefeito.nome} sofreu impeachment. ${vice.nome} assume a prefeitura.`, [prefeito.id, vice.id], 3);
          prender(m, prefeito, 60);
          assumirPrefeitura(m, vice, plataformaDe(vice), true);
        }
      }
    }
  }

  // ---- aprovação do prefeito ----
  let felic = 0;
  for (const p of m.pessoas) felic += p.emocoes.felicidade;
  felic /= Math.max(1, m.pessoas.length);
  const prot = c.tsunami && c.tsunami.fase === 'espera' ? ((m.pessoas.reduce((s, p) => s + (p.cid?.alerta ?? 0), 0) / Math.max(1, pop)) - 45) * ((c.politica.prevencao ?? 0) - 0.3) * 0.5 : 0;
  const alvo = prot + 50 + (felic - 35) * 0.8 - (taxaDesemprego(m) - 0.08) * 160 - (c.crimesMes / Math.max(1, pop)) * 700 - (c.caixa < 0 ? 15 : 0) - c.escandalos * 8;
  c.aprovacao = Math.max(0, Math.min(100, c.aprovacao * 0.6 + alvo * 0.4));
  c.aprovacaoHist.push(Math.round(c.aprovacao));
  if (c.aprovacaoHist.length > 120) c.aprovacaoHist.shift();
  c.crimesMes = 0;
}

function tipoQueFalta(m: Mundo, atual: TipoPredio): TipoPredio {
  const c = m.cidade!, pop = m.pessoas.length;
  const conta = (t: TipoPredio) => c.predios.filter((p) => p.tipo === t && p.aberto).length;
  const opcoes: [TipoPredio, number][] = [
    ['mercado', pop / 420], ['padaria', pop / 550], ['farmacia', pop / 700], ['restaurante', pop / 320], ['bar', pop / 300], ['loja', pop / 260],
  ];
  let melhor = atual, falta = -1e9;
  for (const [t, ideal] of opcoes) { const f = ideal - conta(t) + m.rng.num() * 0.5; if (f > falta) { falta = f; melhor = t; } }
  return melhor === 'casa' || melhor === 'predio' ? 'loja' : melhor;
}

function vagasNegocio(tipo: TipoPredio, andares: number): Partial<Record<Profissao, number>> {
  switch (tipo) {
    case 'mercado': return { caixa: 2, vendedor: 2, gerente: 1 };
    case 'padaria': return { padeiro: 2, vendedor: 1 };
    case 'farmacia': return { farmaceutico: 1, vendedor: 1 };
    case 'restaurante': return { cozinheiro: 2, garcom: 2 };
    case 'bar': return { bartender: 1, garcom: 1 };
    case 'escritorio': return { analista: Math.max(3, andares), gerente: 1 };
    default: return { vendedor: 2 };
  }
}

export function taxaDesemprego(m: Mundo): number {
  let des = 0, ativos = 0;
  for (const p of m.pessoas) {
    const pr = p.cid?.profissao;
    if (!pr || pr === 'crianca' || pr === 'estudante' || pr === 'universitario' || pr === 'aposentado' || pr === 'do-lar') continue;
    ativos++;
    if (pr === 'desempregado') des++;
  }
  return ativos ? des / ativos : 0;
}

// ------------------------------------------------------------
// ELEIÇÕES
// ------------------------------------------------------------
function iniciarCampanha(m: Mundo): void {
  const c = m.cidade!;
  c.campanhaDesde = m.minuto;
  const candidatos: { id: number; plataforma: Plataforma; votos: number; alerta?: number }[] = [];
  const prefeito = m.porId.get(c.prefeitoId);
  if (prefeito && c.aprovacao > 30 && m.idadeAnos(prefeito) < 75) candidatos.push({ id: prefeito.id, plataforma: c.plataforma, votos: 0 });
  const possiveis = m.pessoas.filter((p) => { const i = m.idadeAnos(p); return i >= 28 && i < 72 && p.cid && p.cid.presoAte < m.minuto && p.id !== c.prefeitoId && p.cid.ficha === 0; })
    .map((p) => [p.p.extroversao + p.p.responsabilidade * 0.4 + (100 - p.p.amabilidade) * 0.15 + m.rng.num() * 30, p] as [number, Pessoa])
    .sort((a, b) => b[0] - a[0]);
  for (const [, p] of possiveis) {
    if (candidatos.length >= 3) break;
    const pl = plataformaDe(p);
    if (candidatos.some((k) => k.plataforma === pl) && candidatos.length < 2 && m.rng.chance(0.6)) continue;
    candidatos.push({ id: p.id, plataforma: pl, votos: 0, alerta: p.cid?.alerta });
  }
  // experimento tsunami: se ninguém defende a proteção, um ativista pode entrar na disputa
  if (c.tsunami && !candidatos.some((k) => k.plataforma === 'prevencao')) {
    const a = ativista(m, candidatos.map((k) => k.id));
    if (a) candidatos.push({ id: a.id, plataforma: 'prevencao', votos: 0, alerta: a.cid?.alerta });
  }
  c.candidatos = candidatos;
  const nomes = candidatos.map((k) => `${m.nomeDe(k.id)} (${NOME_PLATAFORMA[k.plataforma]})`).join(', ');
  m.registrar('campanha', `🗳️ Começou a campanha para prefeito(a) de ${c.nome}. Candidatos: ${nomes}.`, candidatos.map((k) => k.id), 3);
}

/** Em quem a pessoa votaria agora. */
export function intencaoDeVoto(m: Mundo, p: Pessoa): number {
  const c = m.cidade!, d = p.cid!;
  let melhor = 0, nota = -1e9;
  for (const k of c.candidatos) {
    const cand = m.porId.get(k.id);
    if (!cand) continue;
    let n = relacao(p, k.id) * 0.4 + m.rng.normal(0, 8);
    const pobre = d.profissao === 'desempregado' || p.dinheiro < 600;
    if (k.plataforma === 'social') n += (pobre ? 22 : 0) + p.p.amabilidade / 5 + p.p.abertura / 6;
    if (k.plataforma === 'seguranca') n += (d.vitimaAte > m.minuto ? 30 : 0) + p.emocoes.medo / 3 + p.p.responsabilidade / 6 - d.ficha * 15;
    if (k.plataforma === 'economia') n += (d.profissao === 'empresario' ? 30 : 0) + (p.dinheiro > 20000 ? 15 : 0) + (100 - p.p.amabilidade) / 8;
    if (k.plataforma === 'prevencao') n += p.p.responsabilidade / 8 + p.p.abertura / 10;
    if (k.id === c.prefeitoId) n += (c.aprovacao - 45) / 2;
    if (c.tsunami && c.tsunami.fase === 'espera') n += votoTsunami(m, p, k.plataforma, k.alerta ?? cand.cid?.alerta ?? 0);
    if (cand.idiomaNativo === p.idiomaNativo) n += 4;
    if (n > nota) { nota = n; melhor = k.id; }
  }
  return melhor;
}

function eleicao(m: Mundo): void {
  const c = m.cidade!;
  const vivos = c.candidatos.filter((k) => m.porId.has(k.id));
  if (!vivos.length) { c.campanhaDesde = -1; c.proximaEleicao += m.cfg.diasPorAno * DIA; return; }
  c.candidatos = vivos;
  for (const k of vivos) k.votos = 0;
  for (const p of m.pessoas) {
    if (m.idadeAnos(p) < 16 || !p.cid || p.cid.presoAte > 0) continue;
    // nem todo mundo vota: quem tem pouca responsabilidade às vezes não vai
    if (!m.rng.chance(0.55 + p.p.responsabilidade / 250)) continue;
    const v = intencaoDeVoto(m, p);
    p.cid.voto = v;
    const k = vivos.find((x) => x.id === v);
    if (k) k.votos++;
  }
  vivos.sort((a, b) => b.votos - a.votos);
  const total = vivos.reduce((s, k) => s + k.votos, 0) || 1;
  const vencedor = m.porId.get(vivos[0].id)!;
  const reeleito = vencedor.id === c.prefeitoId;
  const placar = vivos.map((k) => `${m.nomeDe(k.id)} ${Math.round((k.votos / total) * 100)}%`).join(' · ');
  c.eleicoes++;
  c.resultado = vivos.map((k) => ({ ...k }));
  m.registrar('eleicao', `🗳️ ${vencedor.nome} ${vencedor.sobrenome} ${reeleito ? 'foi reeleito(a)' : 'venceu a eleição'} para prefeito(a) de ${c.nome}! (${placar})`, vivos.map((k) => k.id), 3);
  m.marco('primeira-eleicao', `🗳️ A primeira eleição de ${c.nome}: ${vencedor.nome} venceu.`, [vencedor.id]);
  for (const k of vivos) {
    const cand = m.porId.get(k.id)!;
    if (cand === vencedor) { sentir(cand.emocoes, cand.p, 'felicidade', 60); continue; }
    sentir(cand.emocoes, cand.p, 'tristeza', 35); sentir(cand.emocoes, cand.p, 'raiva', 15);
  }
  assumirPrefeitura(m, vencedor, vivos[0].plataforma, true);
  c.aprovacao = 55 + Math.round(((vivos[0].votos / total) - 0.4) * 50);
  c.escandalos = 0;
  c.campanhaDesde = -1;
  c.proximaEleicao += m.cfg.anosEntreEleicoes * m.cfg.diasPorAno * DIA;
}

// ------------------------------------------------------------
// PODERES (ferramentas do jogador no modo Cidade)
// ------------------------------------------------------------
export function poderIncendio(m: Mundo, x: number, z: number): boolean {
  const c = m.cidade!;
  const pr = c.predios.filter((p) => p.tipo !== 'parque' && p.tipo !== 'praca').reduce<Predio | undefined>((a, b) => (!a || (b.x - x) ** 2 + (b.z - z) ** 2 < (a.x - x) ** 2 + (a.z - z) ** 2 ? b : a), undefined);
  if (!pr || Math.hypot(pr.x - x, pr.z - z) > 25) return false;
  iniciarIncendio(m, pr, 'causa desconhecida');
  return true;
}

export function poderEpidemia(m: Mundo, x: number, z: number): number {
  const c = m.cidade!;
  c.epidemiaAte = m.minuto + 60 * DIA;
  const perto = m.pessoas.filter((p) => p.cid && Math.hypot(p.x - x, p.z - z) < 60).slice(0, 20);
  for (const p of perto) adoecer(m, p, m.rng.entre(30, 65), true);
  m.evento(`🦠 Um vírus novo apareceu em ${c.nome}. ${perto.length} pessoa(s) infectadas. Ele passa de pessoa para pessoa nas conversas.`, 'poder', perto.map((p) => p.id).slice(0, 5), x, z);
  return perto.length;
}

export function poderCrise(m: Mundo): void {
  const c = m.cidade!;
  c.crisesAte = m.minuto + 180 * DIA;
  c.demanda = Math.min(c.demanda, 0.7);
  m.evento(`📉 Crise econômica em ${c.nome}: as empresas vendem muito menos pelos próximos 6 meses.`, 'poder');
}

export function poderDinheiro(m: Mundo, x: number, z: number): number {
  let n = 0;
  m.gradePessoas.vizinhos(x, z, 40, (k) => {
    const p = m.pessoas[k];
    if (!p.cid) return;
    p.dinheiro += 500; n++;
    sentir(p.emocoes, p.p, 'felicidade', 30); sentir(p.emocoes, p.p, 'curiosidade', 30);
  });
  m.evento(`💵 Choveu dinheiro: ${n} pessoa(s) ganharam R$ 500.`, 'poder', [], x, z);
  return n;
}

export function poderEleicaoJa(m: Mundo): void {
  const c = m.cidade!;
  if (c.campanhaDesde < 0) iniciarCampanha(m);
  c.proximaEleicao = m.minuto + 7 * DIA;
  m.evento('🗳️ Eleição antecipada! Será daqui a 7 dias.', 'poder');
}

