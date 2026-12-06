// Painel esquerdo: números, gráfico e história.

import { EMOCOES, EMOJI, COR_EMOCAO, NOME_EMOCAO } from '../simulacao/emocoes';
import { Mundo, type Evento, type RegistroDia } from '../simulacao/mundo';
import { TIPOS } from '../simulacao/construcoes';
import { BENS, EMOJI_BEM, NOME_BEM } from '../simulacao/economia';
import type { TipoConstrucao } from '../simulacao/entidades';
import { NOME_PLATAFORMA, PROFISSOES, predioDe } from '../simulacao/cidade';
import { NOME_OBRA, alertaMedio, anosRestantes, emRisco, fracaoQueAcredita } from '../simulacao/tsunami';
import { NOME_DIA, diaSemana } from '../simulacao/vidaCidade';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const fmt = (n: number) => Math.round(n).toLocaleString('pt-BR');

export function atualizarRelogio(m: Mundo): void {
  const h = Math.floor(m.hora), min = Math.floor((m.hora - h) * 60);
  const hora = `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  if (m.cidade) { $('relogio').innerHTML = `${m.ehNoite ? '🌙' : '☀️'} <span class="diaSemana">${NOME_DIA[diaSemana(m)]}</span> Ano ${m.ano} · Dia ${m.diaDoAno} · ${hora}`; return; }
  $('relogio').textContent = `${m.ehNoite ? '🌙' : '☀️'} Ano ${m.ano} · Dia ${m.diaDoAno} · ${hora}`;
}

export function atualizarNumeros(m: Mundo): void {
  const r = m.historico[m.historico.length - 1];
  if (!r) return;
  const c = m.mortesPorCausa;
  const causas = ([['velhice', c.velhice], ['fome', c.fome], ['violência', c.violencia], ['doença', c.doenca], ['incêndio', c.incendio], ['tsunami', c.tsunami], ['meteoro', c.meteoro]] as const)
    .filter(([, v]) => v > 0).map(([k, v]) => `${k} ${v}`).join(' · ');
  const emo = EMOCOES.map((k) => `<span title="${NOME_EMOCAO[k]} média">${EMOJI[k]}${Math.round(r.emocoes[k])}</span>`).join(' ');
  const itens: [string, string, string?][] = [
    ['👥 População', fmt(m.pessoas.length)],
    ['💞 Casais', fmt(r.casais)],
    ['👶 Nascimentos', fmt(m.totalNascimentos)],
    ['⚰️ Mortes', fmt(m.totalMortes), causas],
    ['🦹 Roubos', fmt(m.totalRoubos)],
    ['🥊 Brigas', fmt(m.totalBrigas)],
    ['🐄 Vacas', fmt(r.vacas)],
    ['🐑 Ovelhas', fmt(r.ovelhas)],
    ['🪢 Domesticados', fmt(r.domesticados), r.sabemDomesticar ? `${fmt(r.sabemDomesticar)} pessoas sabem` : 'ninguém sabe ainda'],
    ['🗣️ Idiomas vivos', fmt(r.idiomasVivos)],
    ['🍖 Fome média', r.fomeMedia.toFixed(0)],
    ['🧬 Geração', String(m.maiorGeracao)],
  ];
  if (m.cidade) itens.splice(6, 3); // na cidade não há vacas nem ovelhas
  $('numeros').innerHTML =
    itens.map(([k, v, extra]) => `<div><div class="r">${k}</div><div class="n">${v}</div>${extra ? `<div class="r">${extra}</div>` : ''}</div>`).join('') +
    `<div style="grid-column: 1 / -1"><div class="r">Emoções (média)</div><div class="n pequeno">${emo}</div></div>`;

  if (m.cidade) numerosCidade(m, r);
  if (m.cidade?.tsunami) numerosTsunami(m);

  // economia
  const e = m.economia;
  const pct = (x?: number) => `${Math.round(((x ?? 0) / Math.max(1, m.pessoas.length)) * 100)}%`;
  const temMoeda = (r.sabemMoeda ?? 0) > 0;
  $('numerosEconomia').innerHTML = `<div class="grade2">
      <div><div class="r">🤝 Trocas (total)</div><div class="n">${fmt(e.totalTrocas)}</div></div>
      <div><div class="r">Sabem trocar</div><div class="n pequeno">${fmt(r.sabemTroca ?? 0)} <span class="r">(${pct(r.sabemTroca)})</span></div></div>
      <div><div class="r">🥩 Sabem conservar comida</div><div class="n pequeno">${fmt(r.sabemConservar ?? 0)} <span class="r">(${pct(r.sabemConservar)})</span></div></div>
      <div><div class="r">🐚 Usam dinheiro</div><div class="n pequeno">${temMoeda ? `${fmt(r.sabemMoeda ?? 0)} <span class="r">(${pct(r.sabemMoeda)})</span>` : '<span class="r">ainda não existe</span>'}</div></div>
      ${temMoeda ? `<div><div class="r">🐚 Conchas circulando</div><div class="n pequeno">${fmt(r.conchas ?? 0)}</div></div>
      <div><div class="r">1 porção de comida custa</div><div class="n pequeno">${e.valorConcha.toFixed(1)} 🐚</div></div>` : ''}
    </div>
    <div class="r" style="margin-top:6px">Preços (em porções de comida${temMoeda ? ' · em conchas' : ''})</div>
    <div class="tipos">${BENS.map((b) => `<span class="chip" title="${NOME_BEM[b]}">${EMOJI_BEM[b]} ${e.precos[b].toFixed(1)}${temMoeda ? ` · ${(e.precos[b] * e.valorConcha).toFixed(1)}🐚` : ''}</span>`).join('')}</div>`;

  // construções: quantas de cada tipo, quantas obras e quem sabe as técnicas
  const prontas: Partial<Record<TipoConstrucao, number>> = {};
  let vazias = 0;
  for (const o of m.construcoes.values()) {
    if (!o.pronta) continue;
    prontas[o.tipo] = (prontas[o.tipo] ?? 0) + 1;
    if (o.abandonada) vazias++;
  }
  const tipos = (Object.keys(TIPOS) as TipoConstrucao[]).filter((t) => prontas[t]);
  const n = Math.max(1, m.pessoas.length);
  $('numerosConstrucoes').innerHTML =
    `<div class="tipos">${tipos.length ? tipos.map((t) => `<span class="chip" title="${TIPOS[t].nome}">${TIPOS[t].emoji} ${fmt(prontas[t]!)}</span>`).join('') : '<span class="dica">Nada construído ainda.</span>'}</div>` +
    `<div class="grade2">
      <div><div class="r">🏗️ Obras em andamento</div><div class="n">${fmt(r.obras)}</div></div>
      <div><div class="r">🏚️ Adultos sem casa</div><div class="n">${fmt(r.semTeto)}</div></div>
      <div><div class="r">🟤 Sabem usar barro</div><div class="n pequeno">${fmt(r.sabemAdobe)} <span class="r">(${Math.round((r.sabemAdobe / n) * 100)}%)</span></div></div>
      <div><div class="r">🪨 Sabem usar pedra</div><div class="n pequeno">${fmt(r.sabemAlvenaria)} <span class="r">(${Math.round((r.sabemAlvenaria / n) * 100)}%)</span></div></div>
      ${vazias ? `<div style="grid-column:1/-1" class="r">${fmt(vazias)} casa(s) vazia(s) — se ninguém voltar, viram ruína em 2 anos</div>` : ''}
    </div>`;
}

// ---------------- gráfico ----------------
type Serie = { nome: string; cor: string; valor: (r: RegistroDia) => number };
function numerosCidade(m: Mundo, r: RegistroDia): void {
  const c = m.cidade!;
  const k = r.cidade;
  if (!k) return;
  const pref = m.porId.get(c.prefeitoId);
  const contagem: Record<string, number> = {};
  for (const p of m.pessoas) if (p.cid) contagem[p.cid.profissao] = (contagem[p.cid.profissao] ?? 0) + 1;
  const prof = (x: keyof typeof PROFISSOES) => `${PROFISSOES[x].emoji} ${fmt(contagem[x] ?? 0)}`;
  const diasEleicao = Math.max(0, Math.ceil((c.proximaEleicao - m.minuto) / 1440));
  const alertas: string[] = [];
  if (c.caixa < 0) alertas.push('💸 Prefeitura sem dinheiro: salários atrasando');
  if (c.protestoAte > m.minuto) alertas.push('📢 Protesto acontecendo na Praça Central');
  if (c.epidemiaAte > m.minuto) alertas.push('🦠 Epidemia em andamento');
  if (c.crisesAte > m.minuto) alertas.push('📉 Crise econômica');
  const fogo = c.predios.filter((p) => p.fogo > 0).length;
  if (fogo) alertas.push(`🔥 ${fogo} prédio(s) pegando fogo`);
  $('numerosCidade').innerHTML = `
    <div class="prefeito">🏛️ <div><b>${pref ? `${pref.nome} ${pref.sobrenome}` : '—'}</b> <span class="r">prefeito(a) · ${NOME_PLATAFORMA[c.plataforma]}</span>
      <div class="r">Aprovação ${Math.round(c.aprovacao)}% · imposto ${Math.round(c.politica.imposto * 100)}% · ${c.campanhaDesde >= 0 ? `🗳️ eleição em ${diasEleicao} dia(s)` : `próxima eleição em ${diasEleicao} dias`}</div>
      <div class="barraAprov"><div style="width:${Math.round(c.aprovacao)}%"></div></div></div></div>
    <div class="grade2">
      <div><div class="r">💼 Desemprego</div><div class="n">${k.desemprego}%</div></div>
      <div><div class="r">💵 Salário médio (adultos)</div><div class="n pequeno">R$ ${fmt(k.rendaMedia)}</div></div>
      <div><div class="r">🪙 Pobres (pouco dinheiro)</div><div class="n pequeno">${k.pobres}%</div></div>
      <div><div class="r">🏦 Caixa da prefeitura</div><div class="n pequeno">R$ ${fmt(c.caixa)}</div></div>
      <div><div class="r">🏪 Negócios abertos</div><div class="n pequeno">${fmt(k.negocios)} <span class="r">(${c.falenciasTotal} faliram, ${c.aberturasTotal} abriram)</span></div></div>
      <div><div class="r">🚔 Presos agora</div><div class="n pequeno">${fmt(k.presos)} <span class="r">(${c.presosTotal} prisões)</span></div></div>
      <div><div class="r">🤒 Doentes</div><div class="n pequeno">${fmt(k.doentes)}</div></div>
      <div><div class="r">🛏️ Sem casa</div><div class="n pequeno">${fmt(k.semTeto)}</div></div>
      <div><div class="r">🔥 Incêndios</div><div class="n pequeno">${fmt(c.incendiosTotal)}</div></div>
      <div><div class="r">🗳️ Eleições</div><div class="n pequeno">${fmt(c.eleicoes)}</div></div>
    </div>
    <div class="tipos" style="margin-top:6px">${(['policial', 'bombeiro', 'medico', 'professor', 'operario', 'analista', 'empresario', 'desempregado', 'aposentado', 'estudante'] as const).map((x) => `<span class="chip" title="${PROFISSOES[x].nome}">${prof(x)}</span>`).join('')}</div>
    ${alertas.map((a) => `<div class="alerta">${a}</div>`).join('')}`;
}

function numerosTsunami(m: Mundo): void {
  const c = m.cidade!, t = c.tsunami!;
  const el = $('numerosTsunami');
  const alerta = alertaMedio(m);
  const acreditam = Math.round(fracaoQueAcredita(m) * 100);
  const restam = anosRestantes(m);
  const pref = m.porId.get(c.prefeitoId);
  const prev = Math.round((c.politica.prevencao ?? 0) * 100);
  let risco = 0, casas = 0;
  for (const p of m.pessoas) { const pr = predioDe(m, p.cid?.casa ?? 0); if (!pr) continue; casas++; if (emRisco(m, pr)) risco++; }
  const sim = (b: boolean, txt: string) => `<span class="${b ? 'ok' : 'nao'}">${b ? '✔' : '✘'} ${txt}</span>`;
  const contagem = t.fase === 'espera'
    ? `⏳ ${restam >= 1 ? `${restam.toFixed(1)} anos` : `${Math.ceil((t.chegada - m.minuto) / 1440)} dias`}<span class="r">até o tsunami (previsão: onda de ${t.estimativa[0]}–${t.estimativa[1]} m)</span>`
    : t.fase === 'alarme' ? '🚨 ALARME! FUJAM!<span class="r">a onda chega em minutos</span>'
    : t.fase === 'onda' ? `🌊 A ONDA CHEGOU<span class="r">${t.alturaReal} m · ${t.mortos} morte(s) até agora</span>`
    : `📋 Experimento concluído<span class="r">onda de ${t.alturaReal} m no ano ${Math.floor(t.chegada / 1440 / m.cfg.diasPorAno) + 1}</span>`;
  el.innerHTML = `
    <div class="contagem">${contagem}</div>
    ${t.fase === 'espera' || t.fase === 'alarme' ? `
    <div class="r">Medo médio do povo: <b>${Math.round(alerta)}</b>/100 · <b>${acreditam}%</b> levam a sério</div>
    <div class="barraAlerta"><i style="left:${Math.round(alerta)}%"></i></div>
    <div class="r">🏛️ ${pref ? `${pref.nome} ${pref.sobrenome}` : '—'} põe <b>${prev}%</b> da verba livre na proteção${t.plano.length && prev > 0 ? ` (${t.plano.map((o) => NOME_OBRA[o]).join(' → ')})` : ''}</div>
    <div class="obras">
      ${sim(t.sirenes, 'Sirenes de alerta')}<span></span>
      ${sim(t.preparo >= 0.5, 'Treino de evacuação')}<span>${Math.round(t.preparo * 100)}%</span>
      ${sim(t.muro >= t.estimativa[1], 'Muro de contenção')}<span>${t.muro.toFixed(1)} m${t.muroMeta > t.muro ? ` / meta ${t.muroMeta.toFixed(1)}` : ''}</span>
      ${sim(risco === 0, 'Ninguém morando na área de risco')}<span>${risco} de ${casas}</span>
    </div>
    <div class="r">🏠 Realocadas pela prefeitura: ${t.realocados} famílias · mudaram sozinhas: ${t.mudaramSozinhos} · 🧳 foram embora: ${t.emigrados} pessoas</div>
    <div class="r">💰 Gasto com proteção: R$ ${fmt(Math.round(t.gasto))}</div>
    <div class="r" style="margin-top:4px">A faixa vermelha no chão mostra até onde a água pode chegar. Ninguém controla o povo: eles votam e decidem sozinhos.</div>`
    : `<div class="relatorio">${t.relatorio.map((l) => `<div>${l}</div>`).join('')}</div>`}`;
}

const SERIES: Record<string, Serie[]> = {
  populacao: [{ nome: 'Pessoas', cor: '#ffb347', valor: (r) => r.populacao }],
  cidade_emprego: [
    { nome: 'Desemprego %', cor: '#ef6b6b', valor: (r) => r.cidade?.desemprego ?? 0 },
    { nome: 'Pobres %', cor: '#ffb347', valor: (r) => r.cidade?.pobres ?? 0 },
  ],
  cidade_renda: [{ nome: 'Salário médio (R$)', cor: '#7ed957', valor: (r) => r.cidade?.rendaMedia ?? 0 }],
  cidade_crime: [
    { nome: 'Crimes no dia', cor: '#ef6b6b', valor: (r) => r.cidade?.crimes ?? 0 },
    { nome: 'Presos', cor: '#e07a1f', valor: (r) => r.cidade?.presos ?? 0 },
  ],
  cidade_saude: [
    { nome: 'Doentes', cor: '#ef6b6b', valor: (r) => r.cidade?.doentes ?? 0 },
    { nome: 'Sem casa', cor: '#9fb4c8', valor: (r) => r.cidade?.semTeto ?? 0 },
  ],
  cidade_politica: [{ nome: 'Aprovação %', cor: '#ffd54a', valor: (r) => r.cidade?.aprovacao ?? 0 }],
  cidade_caixa: [{ nome: 'Caixa (R$)', cor: '#7fc8ff', valor: (r) => r.cidade?.caixa ?? 0 }],
  tsunami: [
    { nome: 'Alerta médio (0–100)', cor: '#ef6b6b', valor: (r) => r.cidade?.alerta ?? 0 },
    { nome: 'Acreditam %', cor: '#ffb347', valor: (r) => r.cidade?.acreditam ?? 0 },
    { nome: 'Muro (m × 5)', cor: '#b0b0b0', valor: (r) => (r.cidade?.muro ?? 0) * 5 },
  ],
  economia: [
    { nome: 'Trocas/dia', cor: '#ffb347', valor: (r) => r.trocas ?? 0 },
    { nome: 'Sabem trocar %', cor: '#7ed957', valor: (r) => ((r.sabemTroca ?? 0) / Math.max(1, r.populacao)) * 100 },
    { nome: 'Usam dinheiro %', cor: '#4fc3f7', valor: (r) => ((r.sabemMoeda ?? 0) / Math.max(1, r.populacao)) * 100 },
  ],
  precos: (['comida', 'madeira', 'palha', 'barro', 'pedra'] as const).map((b, i) => ({
    nome: b, cor: ['#ef6b6b', '#c08a4a', '#e8c66a', '#9a6b45', '#b0aaa2'][i], valor: (r: RegistroDia) => r.precos?.[b] ?? 0,
  })),
  construcoes: [
    { nome: 'Casas', cor: '#c08a4a', valor: (r) => r.casas ?? 0 },
    { nome: 'Obras', cor: '#ffd54a', valor: (r) => r.obras ?? 0 },
    { nome: 'Sem casa', cor: '#ef6b6b', valor: (r) => r.semTeto ?? 0 },
  ],
  emocoes: EMOCOES.map((k) => ({ nome: EMOJI[k], cor: COR_EMOCAO[k], valor: (r: RegistroDia) => r.emocoes[k] })),
  animais: [
    { nome: 'Vacas', cor: '#c8a27a', valor: (r) => r.vacas },
    { nome: 'Ovelhas', cor: '#efe6da', valor: (r) => r.ovelhas },
    { nome: 'Domest.', cor: '#7ed957', valor: (r) => r.domesticados },
  ],
  conflitos: [
    { nome: 'Roubos/dia', cor: '#a7a7a7', valor: (r) => r.roubos },
    { nome: 'Brigas/dia', cor: '#ef4b4b', valor: (r) => r.brigas },
  ],
  sociedade: [
    { nome: 'Idiomas', cor: '#4fc3f7', valor: (r) => r.idiomasVivos },
    { nome: 'Sabem domest. %', cor: '#7ed957', valor: (r) => (r.sabemDomesticar / Math.max(1, r.populacao)) * 100 },
    { nome: 'Desigualdade %', cor: '#ff8a65', valor: (r) => r.desigualdade * 100 },
  ],
  bemestar: [
    { nome: 'Fome', cor: '#ef6b6b', valor: (r) => r.fomeMedia },
    { nome: 'Bem-estar', cor: '#6fcf7f', valor: (r) => r.bemEstar },
  ],
  personalidade: [
    { nome: 'Abert.', cor: '#7fb7ff', valor: (r) => r.personalidade.abertura },
    { nome: 'Resp.', cor: '#6fcf7f', valor: (r) => r.personalidade.responsabilidade },
    { nome: 'Extrov.', cor: '#f2d43a', valor: (r) => r.personalidade.extroversao },
    { nome: 'Amab.', cor: '#ff8fb1', valor: (r) => r.personalidade.amabilidade },
    { nome: 'Instab.', cor: '#ef6b6b', valor: (r) => r.personalidade.instabilidade },
  ],
  vida: [
    { nome: 'Nascimentos/dia', cor: '#6fcf7f', valor: (r) => r.nascimentos },
    { nome: 'Mortes/dia', cor: '#ef6b6b', valor: (r) => r.mortes },
  ],
};

export function desenharGrafico(m: Mundo): void {
  const canvas = $<HTMLCanvasElement>('grafico');
  const tipo = $<HTMLSelectElement>('selGrafico').value;
  const series = SERIES[tipo];
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth || 320, H = canvas.clientHeight || 150;
  if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const hist = m.historico;
  if (hist.length < 2) return;
  const passo = Math.max(1, Math.ceil(hist.length / 300));
  const pontos: number[][] = series.map(() => []);
  for (let i = 0; i < hist.length; i += passo) {
    series.forEach((s, k) => {
      let soma = 0, n = 0;
      for (let j = i; j < Math.min(i + passo, hist.length); j++) { soma += s.valor(hist[j]); n++; }
      pontos[k].push(soma / n);
    });
  }
  const fixo100 = tipo === 'bemestar' || tipo === 'personalidade' || tipo === 'emocoes' || tipo === 'cidade_politica' || tipo === 'tsunami';
  let max = fixo100 ? 100 : 1;
  if (!fixo100) for (const ps of pontos) for (const v of ps) max = Math.max(max, v);
  const L = 34, B = 16, T = 16;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.fillStyle = '#9aa4b5';
  ctx.font = '10px Segoe UI, sans-serif';
  for (let g = 0; g <= 4; g++) {
    const y = T + ((H - T - B) * g) / 4;
    ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(W, y); ctx.stroke();
    ctx.fillText(abreviar(max - (max * g) / 4), 2, y + 3);
  }
  const anos = hist[hist.length - 1].dia / m.cfg.diasPorAno;
  ctx.fillText(anos < 2 ? `${hist[hist.length - 1].dia} dias` : `${anos.toFixed(1)} anos`, W - 60, H - 3);
  let xLeg = L + 2;
  series.forEach((s, k) => {
    const ps = pontos[k];
    ctx.strokeStyle = s.cor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ps.forEach((v, i) => {
      const x = L + ((W - L) * i) / Math.max(1, ps.length - 1);
      const y = T + (H - T - B) * (1 - v / (max || 1));
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.fillStyle = s.cor;
    ctx.fillText(s.nome, xLeg, 11);
    xLeg += ctx.measureText(s.nome).width + 10;
  });
}

function abreviar(v: number): string {
  if (v >= 1000) return (v / 1000).toFixed(v >= 10000 ? 0 : 1) + 'k';
  return v >= 10 ? Math.round(v).toString() : v.toFixed(1);
}

let ultimoEventos = -1;
let ultimoTopo: Evento | undefined;
let aoClicarEvento: ((e: Evento) => void) | null = null;
export function aoClicarNaHistoria(f: (e: Evento) => void): void { aoClicarEvento = f; }

export function atualizarHistoria(m: Mundo, forcar = false): void {
  const topo = m.eventos[m.eventos.length - 1];
  if (!forcar && m.eventos.length === ultimoEventos && topo === ultimoTopo) return;
  ultimoEventos = m.eventos.length;
  ultimoTopo = topo;
  const lista = m.eventos.slice(-80).reverse();
  const el = $('historia');
  el.innerHTML = lista
    .map((e: Evento, i) => `<li class="${e.tipo}${e.ids?.length || e.x !== undefined ? ' clicavel' : ''}" data-i="${i}"><span class="quando">${m.textoData(e.minuto)}</span>${e.texto}</li>`).join('');
  el.querySelectorAll<HTMLElement>('li.clicavel').forEach((li) => li.addEventListener('click', () => aoClicarEvento?.(lista[Number(li.dataset.i)])));
}
