// ============================================================
// PONTO DE ENTRADA: liga simulação + visual + interface.
// ============================================================

import { Config, MINUTOS_POR_DIA, MINUTOS_POR_TICK, TICKS_POR_DIA } from './simulacao/config';
import type { Pessoa } from './simulacao/entidades';
import { Mundo } from './simulacao/mundo';
import { Cena, type ModoCor } from './visual/cena';
import { iniciarTelaConfig } from './interface/configuracao';
import { atualizarHistoria, atualizarNumeros, atualizarRelogio, desenharGrafico } from './interface/painel';
import { desenharFicha } from './interface/ficha';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const cena = new Cena($<HTMLCanvasElement>('tela3d'));
let mundo: Mundo | null = null;
let velocidade = 1;
let pausado = false;
let acumulado = 0; // minutos do jogo esperando para virar ticks
let ferramenta: 'inspecionar' | 'meteoro' | 'comida' = 'inspecionar';
let avancando: { alvoMinuto: number; inicioMinuto: number; cancelar: boolean } | null = null;
let ultimoPainel = 0;
let ultimoQuadro = performance.now();
let velMedida = 0;

const telaConfig = iniciarTelaConfig(comecar);

function comecar(cfg: Config): void {
  mundo = new Mundo(cfg);
  cena.montar(mundo);
  acumulado = 0;
  velocidade = 1;
  pausado = false;
  for (const id of ['barraTopo', 'painel', 'ferramentas', 'legenda']) $(id).classList.remove('escondido');
  montarVelocidades(cfg.velocidades);
  atualizarLegenda();
  atualizarHistoria(mundo, true);
  selecionar(null);
}

// ---------------- velocidades ----------------
function montarVelocidades(lista: number[]): void {
  const caixa = $('velocidades');
  caixa.innerHTML = '';
  const pausa = document.createElement('button');
  pausa.textContent = '⏸ Pausa';
  pausa.title = 'Pausar (barra de espaço)';
  pausa.addEventListener('click', () => { pausado = !pausado; marcarVelocidade(); });
  caixa.appendChild(pausa);
  for (const v of lista) {
    const b = document.createElement('button');
    b.textContent = `${v}x`;
    b.dataset.v = String(v);
    b.addEventListener('click', () => { velocidade = v; pausado = false; marcarVelocidade(); });
    caixa.appendChild(b);
  }
  marcarVelocidade();
}
function marcarVelocidade(): void {
  $('velocidades').querySelectorAll('button').forEach((b) => {
    const el = b as HTMLButtonElement;
    el.classList.toggle('ativo', el.dataset.v ? !pausado && Number(el.dataset.v) === velocidade : pausado);
  });
}

// ---------------- ferramentas ----------------
document.querySelectorAll<HTMLButtonElement>('#ferramentas button[data-ferramenta]').forEach((b) =>
  b.addEventListener('click', () => {
    ferramenta = b.dataset.ferramenta as typeof ferramenta;
    document.querySelectorAll('#ferramentas button[data-ferramenta]').forEach((o) => o.classList.toggle('ativo', o === b));
    cena.renderer.domElement.style.cursor = ferramenta === 'inspecionar' ? '' : 'crosshair';
  }),
);

$<HTMLSelectElement>('selCores').addEventListener('change', (e) => {
  cena.modoCor = (e.target as HTMLSelectElement).value as ModoCor;
  atualizarLegenda();
});
$<HTMLSelectElement>('selGrafico').addEventListener('change', () => mundo && desenharGrafico(mundo));
$('btnNovo').addEventListener('click', () => {
  pausado = true;
  telaConfig.mostrar();
});

// clique no mapa: diferencia clique de arrastar (mover a câmera)
let baixo: { x: number; y: number } | null = null;
cena.renderer.domElement.addEventListener('pointerdown', (e) => (baixo = { x: e.clientX, y: e.clientY }));
cena.renderer.domElement.addEventListener('pointerup', (e) => {
  if (!baixo || !mundo) return;
  const moveu = Math.hypot(e.clientX - baixo.x, e.clientY - baixo.y) > 5;
  baixo = null;
  if (moveu || e.button !== 0) return;
  const ponto = cena.pontoNoChao(e.clientX, e.clientY);
  if (!ponto) return;
  const m = mundo;
  if (ferramenta === 'inspecionar') selecionar(cena.pessoaPerto(ponto, 5));
  else if (ferramenta === 'meteoro') cena.efeitoMeteoro(ponto.x, ponto.z, m.cfg.raioMeteoro, () => { m.meteoro(ponto.x, ponto.z); atualizarHistoria(m); });
  else if (ferramenta === 'comida') { cena.efeitoChuvaDeComida(ponto.x, ponto.z); m.chuvaDeComida(ponto.x, ponto.z); atualizarHistoria(m); }
});

// botão clicado perde o foco (senão a barra de espaço "clica" nele de novo e pausa duas vezes)
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (b) b.blur();
});

// tecla H: esconde/mostra a interface (modo limpo para gravar no OBS)
let modoLimpo = false;
window.addEventListener('keydown', (e) => {
  if (e.code !== 'KeyH' || !mundo) return;
  if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return;
  modoLimpo = !modoLimpo;
  for (const id of ['barraTopo', 'painel', 'ferramentas', 'legenda']) $(id).classList.toggle('escondido', modoLimpo);
  if (modoLimpo) $('ficha').classList.add('escondido'); else if (cena.selecionada) desenharFicha(mundo, cena.selecionada, acoesFicha);
});

window.addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return;
  if (e.code === 'Space') { pausado = !pausado; marcarVelocidade(); e.preventDefault(); }
});

// ---------------- ficha ----------------
function selecionar(p: Pessoa | null): void {
  cena.selecionada = p;
  if (!p) cena.seguir = false;
  if (p) cena.focar(p.x, p.z);
  if (mundo) desenharFicha(mundo, p, acoesFicha);
}
const acoesFicha = {
  selecionar: (p: Pessoa) => selecionar(p),
  fechar: () => selecionar(null),
  alternarSeguir: () => { cena.seguir = !cena.seguir; if (mundo) desenharFicha(mundo, cena.selecionada, acoesFicha); },
  seguindo: () => cena.seguir,
};

// ---------------- legenda das cores ----------------
function atualizarLegenda(): void {
  const l = $('legenda');
  const m = cena.modoCor;
  const c = (cor: string, t: string) => `<span class="c" style="background:${cor}"></span>${t}`;
  if (m === 'sexo') l.innerHTML = c('#3d7bd9', 'Homem') + c('#d94f70', 'Mulher');
  else if (m === 'idade') l.innerHTML = c('hsl(216,75%,50%)', 'Criança') + c('hsl(108,75%,50%)', 'Adulto') + c('hsl(0,75%,50%)', 'Idoso');
  else if (m === 'fome') l.innerHTML = c('hsl(119,85%,50%)', 'Satisfeito') + c('hsl(0,85%,50%)', 'Faminto');
  else if (m === 'estado') l.innerHTML = c('#9fb4c8', 'Passeando') + c('#3fae3f', 'Comendo') + c('#e08a2e', 'Caçando') + c('#4b5fa8', 'Dormindo') + c('#f2d43a', 'Conversando') + c('#ff3b3b', 'Fugindo');
  else l.innerHTML = c('hsl(238,80%,50%)', 'Baixo') + c('hsl(119,80%,50%)', 'Médio') + c('hsl(0,80%,50%)', 'Alto');
}

// ---------------- avançar tempo (modo laboratório dentro do jogo) ----------------
$('btnAvancar').addEventListener('click', () => {
  if (!mundo) return;
  const qtd = Math.max(1, Number($<HTMLInputElement>('avancarQtd').value) || 1);
  const dias = $<HTMLSelectElement>('avancarUnidade').value === 'ano' ? qtd * mundo.cfg.diasPorAno : qtd;
  avancando = { inicioMinuto: mundo.minuto, alvoMinuto: mundo.minuto + dias * MINUTOS_POR_DIA, cancelar: false };
  $('telaAvancar').classList.remove('escondido');
});
$('btnCancelarAvanco').addEventListener('click', () => { if (avancando) avancando.cancelar = true; });

function passoAvancar(m: Mundo): void {
  const a = avancando!;
  const fim = performance.now() + 45;
  while (performance.now() < fim && m.minuto < a.alvoMinuto && m.pessoas.length > 0) m.passo();
  const prog = (m.minuto - a.inicioMinuto) / (a.alvoMinuto - a.inicioMinuto);
  $('avancarBarra').style.width = `${(prog * 100).toFixed(1)}%`;
  $('avancarTexto').textContent = `Ano ${m.ano}, dia ${m.diaDoAno} · ${m.pessoas.length.toLocaleString('pt-BR')} pessoas`;
  if (m.minuto >= a.alvoMinuto || a.cancelar || m.pessoas.length === 0) {
    avancando = null;
    $('telaAvancar').classList.add('escondido');
    acumulado = 0;
    atualizarHistoria(m);
  }
}

// ---------------- laço principal ----------------
function quadro(agora: number): void {
  requestAnimationFrame(quadro);
  const dt = Math.min(0.25, (agora - ultimoQuadro) / 1000);
  ultimoQuadro = agora;
  const m = mundo;
  if (!m) { cena.renderer.render(cena.scene, cena.camera); return; }

  if (avancando) {
    passoAvancar(m);
  } else if (!pausado) {
    // 1x: 1 dia (1440 min) a cada cfg.segundosPorDia segundos reais
    acumulado += dt * (MINUTOS_POR_DIA / m.cfg.segundosPorDia) * velocidade;
    const limite = performance.now() + 14; // não travar a tela: no máximo ~14 ms simulando por quadro
    let ticks = 0;
    while (acumulado >= MINUTOS_POR_TICK && performance.now() < limite) {
      m.passo();
      acumulado -= MINUTOS_POR_TICK;
      ticks++;
    }
    const atrasado = acumulado >= MINUTOS_POR_TICK;
    if (atrasado) acumulado = Math.min(acumulado, MINUTOS_POR_TICK); // o PC não acompanha: descarta o excesso
    // velocidade real alcançada (média suave)
    const realX = (ticks * MINUTOS_POR_TICK) / Math.max(1e-6, dt) / (MINUTOS_POR_DIA / m.cfg.segundosPorDia);
    velMedida = velMedida * 0.92 + realX * 0.08;
    $('velReal').textContent = atrasado ? `⚠️ real: ${velMedida.toFixed(0)}x` : '';
  }

  const alpha = avancando || pausado ? 1 : Math.min(1, acumulado / MINUTOS_POR_TICK);
  cena.desenhar(alpha, agora);

  if (agora - ultimoPainel > 300) {
    ultimoPainel = agora;
    atualizarRelogio(m);
    atualizarNumeros(m);
    desenharGrafico(m);
    atualizarHistoria(m);
    if (cena.selecionada && !modoLimpo) {
      if (cena.selecionada.saude === -999) cena.seguir = false;
      desenharFicha(m, cena.selecionada, acoesFicha);
    }
  }
}
requestAnimationFrame(quadro);

// para depuração no console do navegador
(window as unknown as Record<string, unknown>).sim = { get mundo() { return mundo; }, TICKS_POR_DIA };
