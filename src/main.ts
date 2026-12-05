// ============================================================
// PONTO DE ENTRADA: liga simulação + visual + interface.
// ============================================================

import { Config, MINUTOS_POR_DIA, MINUTOS_POR_TICK } from './simulacao/config';
import { COR_EMOCAO, EMOCOES, EMOJI, NOME_EMOCAO, type NomeEmocao } from './simulacao/emocoes';
import type { Pessoa } from './simulacao/entidades';
import { Mundo } from './simulacao/mundo';
import { carregarMundo, salvarMundo } from './simulacao/salvar';
import { Cena, type Formato, type ModoCor } from './visual/cena';
import { Gravador, baixar } from './visual/gravador';
import { iniciarTelaConfig } from './interface/configuracao';
import { atualizarHistoria, atualizarNumeros, atualizarRelogio, desenharGrafico } from './interface/painel';
import { desenharFicha, type AcoesFicha } from './interface/ficha';
import { Avisos, desenharAcompanhados } from './interface/acompanhados';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const cena = new Cena($<HTMLCanvasElement>('tela3d'));
const gravador = new Gravador();
let mundo: Mundo | null = null;
let velocidade = 1;
let pausado = false;
let acumulado = 0;
let ferramenta: 'inspecionar' | 'meteoro' | 'comida' | 'emocao' = 'inspecionar';
let avancando: { alvoMinuto: number; inicioMinuto: number; cancelar: boolean; avisos: number } | null = null;
let ultimoPainel = 0;
let ultimoAcomp = 0;
let ultimoQuadro = performance.now();
let velMedida = 0;
let modoLimpo = false;

const avisos = new Avisos((id) => selecionarId(id), () => { acumulado = 0; });

const telaConfig = iniciarTelaConfig(
  (cfg: Config) => comecar(new Mundo(cfg)),
  (texto: string) => comecar(carregarMundo(texto)),
);

function comecar(m: Mundo): void {
  mundo = m;
  cena.montar(m);
  acumulado = 0;
  velocidade = 1;
  pausado = false;
  m.ouvintesAviso.push((o) => {
    if (avancando) { avancando.avisos++; return; }
    avisos.mostrar(m, o, m.cfg.pausarNosAvisos, m.cfg.segundosPausaAviso);
  });
  for (const id of ['barraTopo', 'painel', 'ferramentas', 'legenda', 'ladoDireito', 'dicaTeclas']) $(id).classList.remove('escondido');
  montarVelocidades(m.cfg.velocidades);
  atualizarLegenda();
  atualizarHistoria(m, true);
  selecionar(null);
  desenharAcompanhados(m, acoesAcomp);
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
    b.addEventListener('click', () => { velocidade = v; pausado = false; if (avisos.pausando) avisos.continuar(); marcarVelocidade(); });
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
$<HTMLSelectElement>('selCores').addEventListener('change', (e) => { cena.modoCor = (e.target as HTMLSelectElement).value as ModoCor; atualizarLegenda(); });
$<HTMLSelectElement>('selGrafico').addEventListener('change', () => mundo && desenharGrafico(mundo));
$<HTMLSelectElement>('selFormato').addEventListener('change', (e) => cena.definirFormato((e.target as HTMLSelectElement).value as Formato));
$('btnNovo').addEventListener('click', () => { pausado = true; marcarVelocidade(); telaConfig.mostrar(); });
$('btnSalvar').addEventListener('click', () => {
  if (!mundo) return;
  baixar(salvarMundo(mundo), `mundo-seed${mundo.cfg.seed}-ano${mundo.ano}-dia${mundo.diaDoAno}.json`, 'application/json');
});
$('btnMostrar').addEventListener('click', () => $('menuMostrar').classList.toggle('escondido'));
const ligar = (id: string, fn: (v: boolean) => void) => $<HTMLInputElement>(id).addEventListener('change', (e) => fn((e.target as HTMLInputElement).checked));
ligar('mostrarFalas', (v) => (cena.rotulos.mostrarFalas = v));
ligar('mostrarEmocoes', (v) => (cena.rotulos.mostrarEmocoes = v));
ligar('mostrarNomes', (v) => (cena.rotulos.mostrarNomes = v));
ligar('mostrarLegenda', (v) => $('legenda').classList.toggle('escondido', !v));

// ---------------- gravar ----------------
$('btnGravar').addEventListener('click', async () => {
  const b = $('btnGravar');
  if (!gravador.gravando) {
    try {
      gravador.iniciar(cena.renderer.domElement);
      b.textContent = '⏹ Parar';
      b.classList.add('gravando');
      $('indicadorGravando').classList.remove('escondido');
    } catch (e) { alert((e as Error).message); }
  } else {
    const m = mundo!;
    await gravador.parar(`society-simulator-seed${m.cfg.seed}-ano${m.ano}-dia${m.diaDoAno}`);
    b.textContent = '⏺ Gravar';
    b.classList.remove('gravando');
    $('indicadorGravando').classList.add('escondido');
  }
});

// ---------------- cliques no mapa ----------------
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
  if (ferramenta === 'inspecionar') selecionar(cena.pessoaPerto(ponto, 3));
  else if (ferramenta === 'meteoro') cena.efeitoMeteoro(ponto.x, ponto.z, m.cfg.raioMeteoro, () => { m.meteoro(ponto.x, ponto.z); atualizarHistoria(m); });
  else if (ferramenta === 'comida') { cena.efeitoChuvaDeComida(ponto.x, ponto.z); m.chuvaDeComida(ponto.x, ponto.z); atualizarHistoria(m); }
  else if (ferramenta === 'emocao') { m.ondaDeEmocao(ponto.x, ponto.z, $<HTMLSelectElement>('selEmocaoPoder').value as NomeEmocao, 60); atualizarHistoria(m); }
});

// botão clicado perde o foco (senão a barra de espaço "clica" nele de novo)
document.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) b.blur(); });

window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement).tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !mundo) return;
  if (e.code === 'Space') {
    if (avisos.pausando) avisos.continuar(); else pausado = !pausado;
    marcarVelocidade();
    e.preventDefault();
  } else if (e.code === 'KeyH') {
    modoLimpo = !modoLimpo;
    for (const id of ['barraTopo', 'painel', 'ferramentas', 'ladoDireito', 'dicaTeclas', 'avisos']) $(id).classList.toggle('escondido', modoLimpo);
    $('legenda').classList.toggle('escondido', modoLimpo || !$<HTMLInputElement>('mostrarLegenda').checked);
  } else if (e.code === 'KeyF' && cena.selecionada) {
    cena.seguir = !cena.seguir;
  }
});

// ---------------- seleção / ficha / acompanhados ----------------
function selecionar(p: Pessoa | null): void {
  cena.selecionada = p;
  if (!p) cena.seguir = false;
  if (p) cena.focar(p.x, p.z);
  if (mundo) desenharFicha(mundo, p, acoesFicha);
}
function selecionarId(id: number): void {
  if (!mundo) return;
  const p = mundo.pessoa(id);
  if (p) selecionar(p);
}
const acoesFicha: AcoesFicha = {
  selecionar: selecionarId,
  fechar: () => selecionar(null),
  alternarSeguir: () => { cena.seguir = !cena.seguir; if (mundo) desenharFicha(mundo, cena.selecionada, acoesFicha); },
  seguindo: () => cena.seguir,
  acompanhar: (id, familia) => { mundo?.acompanhar(id, familia); if (mundo) { desenharAcompanhados(mundo, acoesAcomp); desenharFicha(mundo, cena.selecionada, acoesFicha); } },
  deixarDeAcompanhar: (id) => { mundo?.acompanhados.delete(id); if (mundo) { desenharAcompanhados(mundo, acoesAcomp); desenharFicha(mundo, cena.selecionada, acoesFicha); } },
  aproximar: () => { const p = cena.selecionada; if (p) cena.aproximar(p.x, p.z); },
};
const acoesAcomp = {
  selecionar: (id: number) => { selecionarId(id); const p = mundo?.pessoa(id); if (p) cena.aproximar(p.x, p.z); },
  remover: (id: number) => { mundo?.acompanhados.delete(id); if (mundo) desenharAcompanhados(mundo, acoesAcomp); },
};

// ---------------- legenda das cores ----------------
function atualizarLegenda(): void {
  const l = $('legenda');
  const m = cena.modoCor;
  const c = (cor: string, t: string) => `<span class="c" style="background:${cor}"></span>${t}`;
  if (m === 'natural' || m === 'povo' || m === 'idioma') l.innerHTML = m === 'natural' ? 'Cores naturais de roupa (herdadas da família)' : `Cada cor = um ${m}`;
  else if (m === 'sexo') l.innerHTML = c('#3d7bd9', 'Homem') + c('#d94f70', 'Mulher');
  else if (m === 'idade') l.innerHTML = c('hsl(216,75%,50%)', 'Criança') + c('hsl(108,75%,50%)', 'Adulto') + c('hsl(0,75%,50%)', 'Idoso');
  else if (m === 'fome') l.innerHTML = c('hsl(119,85%,50%)', 'Satisfeito') + c('hsl(0,85%,50%)', 'Faminto');
  else if (m === 'emocao') l.innerHTML = EMOCOES.map((k: NomeEmocao) => c(COR_EMOCAO[k], `${EMOJI[k]} ${NOME_EMOCAO[k]}`)).join('');
  else if (m === 'estado') l.innerHTML = c('#9fb4c8', 'Passeando') + c('#3fae3f', 'Comendo') + c('#e08a2e', 'Caçando') + c('#8d6e63', 'Domesticando') + c('#4b5fa8', 'Dormindo') + c('#f2d43a', 'Conversando') + c('#111111', 'Roubando') + c('#ff2020', 'Brigando') + c('#9b7fe0', 'Com medo');
  else l.innerHTML = c('hsl(238,80%,50%)', 'Baixo') + c('hsl(119,80%,50%)', 'Médio') + c('hsl(0,80%,50%)', 'Alto');
}

// ---------------- avançar tempo (modo laboratório dentro do jogo) ----------------
$('btnAvancar').addEventListener('click', () => {
  if (!mundo) return;
  const qtd = Math.max(1, Number($<HTMLInputElement>('avancarQtd').value) || 1);
  const dias = $<HTMLSelectElement>('avancarUnidade').value === 'ano' ? qtd * mundo.cfg.diasPorAno : qtd;
  avancando = { inicioMinuto: mundo.minuto, alvoMinuto: mundo.minuto + dias * MINUTOS_POR_DIA, cancelar: false, avisos: 0 };
  $('telaAvancar').classList.remove('escondido');
});
$('btnCancelarAvanco').addEventListener('click', () => { if (avancando) avancando.cancelar = true; });

function passoAvancar(m: Mundo): void {
  const a = avancando!;
  const fim = performance.now() + 45;
  while (performance.now() < fim && m.minuto < a.alvoMinuto && m.pessoas.length > 0) m.passo();
  const prog = (m.minuto - a.inicioMinuto) / (a.alvoMinuto - a.inicioMinuto);
  $('avancarBarra').style.width = `${(prog * 100).toFixed(1)}%`;
  $('avancarTexto').textContent = `${m.textoData()} · ${m.pessoas.length.toLocaleString('pt-BR')} pessoas${a.avisos ? ` · ${a.avisos} acontecimento(s) com acompanhados` : ''}`;
  if (m.minuto >= a.alvoMinuto || a.cancelar || m.pessoas.length === 0) {
    avancando = null;
    $('telaAvancar').classList.add('escondido');
    acumulado = 0;
    atualizarHistoria(m);
    desenharAcompanhados(m, acoesAcomp);
  }
}

// ---------------- laço principal ----------------
function quadro(agora: number): void {
  requestAnimationFrame(quadro);
  const dt = Math.min(0.25, (agora - ultimoQuadro) / 1000);
  ultimoQuadro = agora;
  const m = mundo;
  if (!m) return;

  const pausaAviso = avisos.tick();
  if (avancando) {
    passoAvancar(m);
  } else if (!pausado && !pausaAviso) {
    acumulado += dt * (MINUTOS_POR_DIA / m.cfg.segundosPorDia) * velocidade;
    const limite = performance.now() + 14;
    let ticks = 0;
    while (acumulado >= MINUTOS_POR_TICK && performance.now() < limite) {
      m.passo();
      acumulado -= MINUTOS_POR_TICK;
      ticks++;
      if (avisos.pausando) { acumulado = 0; break; } // aconteceu algo com um acompanhado: para aqui
    }
    const atrasado = acumulado >= MINUTOS_POR_TICK;
    if (atrasado) acumulado = Math.min(acumulado, MINUTOS_POR_TICK);
    const realX = (ticks * MINUTOS_POR_TICK) / Math.max(1e-6, dt) / (MINUTOS_POR_DIA / m.cfg.segundosPorDia);
    velMedida = velMedida * 0.92 + realX * 0.08;
    $('velReal').textContent = atrasado ? `⚠️ real: ${velMedida.toFixed(0)}x` : '';
  }

  const alpha = avancando || pausado || pausaAviso ? 1 : Math.min(1, acumulado / MINUTOS_POR_TICK);
  cena.desenhar(alpha, agora);

  if (gravador.gravando) {
    const s = Math.floor(gravador.segundos);
    $('tempoGravacao').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  if (agora - ultimoPainel > 300 && !modoLimpo) {
    ultimoPainel = agora;
    atualizarRelogio(m);
    atualizarNumeros(m);
    desenharGrafico(m);
    atualizarHistoria(m);
    if (cena.selecionada) {
      if (cena.selecionada.saude === -999) cena.seguir = false;
      const fichaEl = $('ficha');
      // não redesenha enquanto o mouse está em cima (para dar para clicar nos botões)
      if (!fichaEl.matches(':hover')) desenharFicha(m, cena.selecionada, acoesFicha);
    }
  }
  if (agora - ultimoAcomp > 1000 && !modoLimpo) {
    ultimoAcomp = agora;
    if (!$('acompanhados').matches(':hover')) desenharAcompanhados(m, acoesAcomp);
  }
}
requestAnimationFrame(quadro);

// para depuração no console do navegador
(window as unknown as Record<string, unknown>).sim = { get mundo() { return mundo; }, cena };
