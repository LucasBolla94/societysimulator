// Painel esquerdo: números, gráfico e história.

import { Mundo, type Evento, type RegistroDia } from '../simulacao/mundo';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const fmt = (n: number) => Math.round(n).toLocaleString('pt-BR');

export function textoData(m: Mundo, minuto = m.minuto): string {
  const dia = Math.floor(minuto / 1440);
  const ano = Math.floor(dia / m.cfg.diasPorAno) + 1;
  const d = (dia % m.cfg.diasPorAno) + 1;
  return `Ano ${ano}, dia ${d}`;
}

export function atualizarRelogio(m: Mundo): void {
  const h = Math.floor(m.hora), min = Math.floor((m.hora - h) * 60);
  $('relogio').textContent = `${m.ehNoite ? '🌙' : '☀️'} Ano ${m.ano} · Dia ${m.diaDoAno} · ${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export function atualizarNumeros(m: Mundo): void {
  const r = m.historico[m.historico.length - 1];
  const casais = r?.casais ?? 0;
  const itens: [string, string, string?][] = [
    ['👥 População', fmt(m.pessoas.length)],
    ['💞 Casais', fmt(casais)],
    ['👶 Nascimentos', fmt(m.totalNascimentos)],
    ['⚰️ Mortes', fmt(m.totalMortes), causas(m)],
    ['🍖 Fome média', r ? r.fomeMedia.toFixed(0) : '-'],
    ['😊 Felicidade', r ? r.felicidadeMedia.toFixed(0) : '-'],
    ['🐇 Coelhos', fmt(m.coelhos.length)],
    ['🐺 Lobos', fmt(m.lobos.length)],
    ['🧬 Geração', String(m.maiorGeracao)],
    ['🎂 Idade média', r ? r.idadeMedia.toFixed(0) + ' anos' : '-'],
  ];
  $('numeros').innerHTML = itens
    .map(([k, v, extra]) => `<div><div class="r">${k}</div><div class="n">${v}</div>${extra ? `<div class="r">${extra}</div>` : ''}</div>`)
    .join('');
}

function causas(m: Mundo): string {
  const c = m.mortesPorCausa;
  const lista = [['velhice', c.velhice], ['fome', c.fome], ['lobo', c.lobo], ['meteoro', c.meteoro], ['doença', c.doenca]] as const;
  return lista.filter(([, v]) => v > 0).map(([k, v]) => `${k} ${v}`).join(' · ');
}

// ---------------- gráfico ----------------
type Serie = { nome: string; cor: string; valor: (r: RegistroDia) => number };
const SERIES: Record<string, Serie[]> = {
  populacao: [{ nome: 'Pessoas', cor: '#ffb347', valor: (r) => r.populacao }],
  animais: [
    { nome: 'Coelhos', cor: '#efe6da', valor: (r) => r.coelhos },
    { nome: 'Lobos ×10', cor: '#9aa0aa', valor: (r) => r.lobos * 10 },
  ],
  bemestar: [
    { nome: 'Fome', cor: '#ef6b6b', valor: (r) => r.fomeMedia },
    { nome: 'Felicidade', cor: '#6fcf7f', valor: (r) => r.felicidadeMedia },
  ],
  personalidade: [
    { nome: 'Abertura', cor: '#7fb7ff', valor: (r) => r.personalidade.abertura },
    { nome: 'Respons.', cor: '#6fcf7f', valor: (r) => r.personalidade.responsabilidade },
    { nome: 'Extrov.', cor: '#f2d43a', valor: (r) => r.personalidade.extroversao },
    { nome: 'Amabil.', cor: '#ff8fb1', valor: (r) => r.personalidade.amabilidade },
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
  // ajusta à tela de alta resolução (antes o gráfico ficava borrado)
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth || 320, H = canvas.clientHeight || 150;
  if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const hist = m.historico;
  if (hist.length < 2) return;

  // reduz a no máximo ~300 pontos (média por bloco)
  const passo = Math.max(1, Math.ceil(hist.length / 300));
  const pontos: number[][] = series.map(() => []);
  for (let i = 0; i < hist.length; i += passo) {
    series.forEach((s, k) => {
      let soma = 0, n = 0;
      for (let j = i; j < Math.min(i + passo, hist.length); j++) { soma += s.valor(hist[j]); n++; }
      pontos[k].push(soma / n);
    });
  }
  const fixo100 = tipo === 'bemestar' || tipo === 'personalidade';
  let max = fixo100 ? 100 : 1;
  if (!fixo100) for (const ps of pontos) for (const v of ps) max = Math.max(max, v);
  const min = 0;
  const L = 34, B = 16, T = 14;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.fillStyle = '#9aa4b5';
  ctx.font = '10px Segoe UI, sans-serif';
  for (let g = 0; g <= 4; g++) {
    const y = T + ((H - T - B) * g) / 4;
    ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(W, y); ctx.stroke();
    ctx.fillText(abreviar(max - ((max - min) * g) / 4), 2, y + 3);
  }
  const anos = hist[hist.length - 1].dia / m.cfg.diasPorAno;
  ctx.fillText(anos < 2 ? `${hist[hist.length - 1].dia} dias` : `${anos.toFixed(1)} anos`, W - 60, H - 3);
  series.forEach((s, k) => {
    const ps = pontos[k];
    ctx.strokeStyle = s.cor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ps.forEach((v, i) => {
      const x = L + ((W - L) * i) / Math.max(1, ps.length - 1);
      const y = T + (H - T - B) * (1 - (v - min) / (max - min || 1));
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.fillStyle = s.cor;
    ctx.fillText(s.nome, L + 4 + k * 58, 10);
  });
}

function abreviar(v: number): string {
  if (v >= 1000) return (v / 1000).toFixed(v >= 10000 ? 0 : 1) + 'k';
  return v >= 10 ? Math.round(v).toString() : v.toFixed(1);
}

// ---------------- história ----------------
let ultimoEventos = -1;
export function atualizarHistoria(m: Mundo, forcar = false): void {
  if (!forcar && m.eventos.length === ultimoEventos) return;
  ultimoEventos = m.eventos.length;
  const ul = $('historia');
  const ultimos = m.eventos.slice(-60).reverse();
  ul.innerHTML = ultimos
    .map((e: Evento) => `<li class="${e.tipo}"><span class="quando">${textoData(m, e.minuto)}</span>${e.texto}</li>`)
    .join('');
}
