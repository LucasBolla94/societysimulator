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
import { aoClicarNaHistoria, atualizarHistoria, atualizarNumeros, atualizarRelogio, desenharGrafico } from './interface/painel';
import { desenharFicha, desenharFichaPredio, type AcoesFicha } from './interface/ficha';
import { Avisos, desenharAcompanhados, exportarAcompanhados } from './interface/acompanhados';
import { LinhaTempo, Minimapa } from './interface/mapa';
import { ativarDicas, ativarRecolhiveis, cursorEmoji } from './interface/dicas';
import type { Evento } from './simulacao/mundo';
import { poderCrise, poderEleicaoJa, poderEpidemia, poderIncendio } from './simulacao/vidaCidade';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const cena = new Cena($<HTMLCanvasElement>('tela3d'));
const gravador = new Gravador();
let mundo: Mundo | null = null;
let velocidade = 1;
let pausado = false;
let acumulado = 0;
type Ferramenta = 'inspecionar' | 'meteoro' | 'comida' | 'emocao' | 'incendio' | 'doenca';
let ferramenta: Ferramenta = 'inspecionar' as Ferramenta;
let avancando: { alvoMinuto: number; inicioMinuto: number; cancelar: boolean; avisos: number } | null = null;
let ultimoPainel = 0;
let ultimoAcomp = 0;
let ultimoQuadro = performance.now();
let velMedida = 0;
let modoLimpo = false;
let ultimoMapa = 0;
let ultimaLinha = 0;

ativarDicas();
ativarRecolhiveis();
const minimapa = new Minimapa($<HTMLCanvasElement>('minimapa'), (x, z) => { cena.seguir = false; cena.focar(x, z); });
const linhaTempo = new LinhaTempo($<HTMLCanvasElement>('linhaTempoCanvas'), $('linhaTempoDica'), irParaEvento);
aoClicarNaHistoria(irParaEvento);

/** Clicou num acontecimento (linha do tempo ou história): vai até quem participou ou até o lugar. */
function irParaEvento(e: Evento): void {
  if (!mundo) return;
  const vivo = e.ids?.map((id) => mundo!.pessoa(id)).find((p) => p && p.saude !== -999);
  if (vivo) { selecionar(vivo); cena.aproximar(vivo.x, vivo.z); return; }
  if (e.ids?.length && mundo.registro.has(e.ids[0])) {
    // a pessoa já morreu: mostra onde aconteceu (se souber) e avisa
    mostrarToast(`${mundo.registro.get(e.ids[0])!.nome} não está mais vivo(a).`);
  }
  if (e.x !== undefined && e.z !== undefined) cena.aproximar(e.x, e.z, 40);
}

let toastTimer = 0;
function mostrarToast(texto: string): void {
  const d = $('dicaFlutuante');
  d.textContent = texto;
  d.style.left = `${window.innerWidth / 2 - 120}px`;
  d.style.top = '70px';
  d.classList.remove('escondido');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => d.classList.add('escondido'), 2500);
}

const avisos = new Avisos((id) => selecionarId(id), () => { acumulado = 0; });

const telaConfig = iniciarTelaConfig(
  (cfg: Config) => comecar(new Mundo(cfg)),
  (texto: string) => comecar(carregarMundo(texto)),
);

function comecar(m: Mundo): void {
  mundo = m;
  document.body.classList.toggle('modo-cidade', !!m.cidade);
  document.body.classList.toggle('modo-tsunami', !!m.cidade?.tsunami);
  cena.montar(m);
  acumulado = 0;
  velocidade = 1;
  pausado = false;
  m.ouvintesAviso.push((o) => {
    if (avancando) { avancando.avisos++; return; }
    avisos.mostrar(m, o, m.cfg.pausarNosAvisos, m.cfg.segundosPausaAviso);
  });
  for (const id of ['barraTopo', 'painel', 'ferramentas', 'ladoDireito']) $(id).classList.remove('escondido');
  $('legenda').classList.toggle('escondido', !$<HTMLInputElement>('mostrarLegenda').checked);
  $('linhaTempo').classList.toggle('escondido', !$<HTMLInputElement>('mostrarLinhaTempo').checked);
  minimapa.montar(m);
  linhaTempo.montar(m);
  montarVelocidades(m.cfg.velocidades);
  atualizarLegenda();
  atualizarHistoria(m, true);
  selecionar(null);
  desenharAcompanhados(m, acoesAcomp);
}

// ---------------- velocidades ----------------
// Botões rápidos + "mais devagar / mais rápido" que andam pela lista inteira (0.1x até 500x).
let listaVel: number[] = [1];
function montarVelocidades(lista: number[]): void {
  listaVel = [...lista].sort((a, b) => a - b);
  const caixa = $('velocidades');
  caixa.innerHTML = '';
  for (const v of [0.25, ...VEL_TECLAS].filter((v) => listaVel.includes(v))) {
    const b = document.createElement('button');
    b.textContent = `${v}x`;
    b.dataset.v = String(v);
    const tecla = VEL_TECLAS.indexOf(v) + 1;
    b.dataset.dica = (v < 1 ? 'Câmera lenta (tecla −)' : v === 1 ? 'Velocidade normal' : `${v} vezes mais rápido`) + (tecla ? ` · tecla ${tecla}` : '');
    b.addEventListener('click', () => definirVelocidade(v));
    caixa.appendChild(b);
  }
  marcarVelocidade();
}
function definirVelocidade(v: number): void {
  velocidade = v;
  pausado = false;
  if (avisos.pausando) avisos.continuar();
  marcarVelocidade();
}
function mudarVelocidade(dir: 1 | -1): void {
  let i = listaVel.findIndex((v) => v >= velocidade);
  if (i < 0) i = listaVel.length - 1;
  if (listaVel[i] !== velocidade && dir < 0) i++; // velocidade fora da lista
  definirVelocidade(listaVel[Math.max(0, Math.min(listaVel.length - 1, i + dir))]);
}
function alternarPausa(): void {
  if (avisos.pausando) { avisos.continuar(); pausado = false; } else pausado = !pausado;
  marcarVelocidade();
}
function duracaoDia(): string {
  if (!mundo) return '';
  const s = mundo.cfg.segundosPorDia / velocidade;
  return s >= 60 ? `1 dia = ${+(s / 60).toFixed(1)} min` : s >= 1 ? `1 dia = ${+s.toFixed(1)} s` : `${+(1 / s).toFixed(1)} dias por segundo`;
}
function marcarVelocidade(): void {
  $('velocidades').querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.classList.toggle('ativo', !pausado && Number(b.dataset.v) === velocidade));
  const bp = $('btnPausa');
  bp.textContent = pausado ? '▶' : '⏸';
  bp.classList.toggle('ativo', pausado);
  $('velTexto').textContent = pausado ? 'Pausado' : `${velocidade}x`;
  $('velExplica').textContent = pausado ? 'Espaço continua' : duracaoDia();
}
$('btnPausa').addEventListener('click', alternarPausa);
$('btnMaisDevagar').addEventListener('click', () => mudarVelocidade(-1));
$('btnMaisRapido').addEventListener('click', () => mudarVelocidade(1));

// ---------------- ferramentas ----------------
const CURSOR: Record<Ferramenta, string> = { inspecionar: '', meteoro: cursorEmoji('☄️'), comida: cursorEmoji('🍎'), emocao: cursorEmoji('✨'), incendio: cursorEmoji('🔥'), doenca: cursorEmoji('🦠') };
function escolherFerramenta(f: Ferramenta): void {
  ferramenta = f;
  document.querySelectorAll<HTMLElement>('#ferramentas button[data-ferramenta]').forEach((o) => o.classList.toggle('ativo', o.dataset.ferramenta === f));
  cena.renderer.domElement.style.cursor = CURSOR[f];
}
document.querySelectorAll<HTMLButtonElement>('#ferramentas button[data-ferramenta]').forEach((b) =>
  b.addEventListener('click', () => escolherFerramenta(b.dataset.ferramenta as Ferramenta)),
);
$<HTMLSelectElement>('selCores').addEventListener('change', (e) => { cena.modoCor = (e.target as HTMLSelectElement).value as ModoCor; atualizarLegenda(); });
$<HTMLSelectElement>('selGrafico').addEventListener('change', () => mundo && desenharGrafico(mundo));
$<HTMLSelectElement>('selFormato').addEventListener('change', (e) => cena.definirFormato((e.target as HTMLSelectElement).value as Formato));
// ---------------- menu ☰ ----------------
function fecharMenus(): void { $('menuPrincipal').classList.add('escondido'); $('menuMostrar').classList.add('escondido'); }
$('btnMenu').addEventListener('click', (e) => { e.stopPropagation(); $('menuMostrar').classList.add('escondido'); $('menuPrincipal').classList.toggle('escondido'); });
$('btnMostrar').addEventListener('click', (e) => { e.stopPropagation(); $('menuPrincipal').classList.add('escondido'); $('menuMostrar').classList.toggle('escondido'); });
$('menuMostrar').addEventListener('click', (e) => e.stopPropagation());
document.addEventListener('click', fecharMenus);
function alternarModoLimpo(): void {
  modoLimpo = !modoLimpo;
  for (const id of ['barraTopo', 'painel', 'ferramentas', 'ladoDireito', 'avisos']) $(id).classList.toggle('escondido', modoLimpo);
  $('legenda').classList.toggle('escondido', modoLimpo || !$<HTMLInputElement>('mostrarLegenda').checked);
  $('linhaTempo').classList.toggle('escondido', modoLimpo || !$<HTMLInputElement>('mostrarLinhaTempo').checked);
  if (modoLimpo) mostrarToast('Modo limpo: aperte H para ver os painéis de novo');
}
const abrirAjuda = (abrir: boolean) => $('telaAjuda').classList.toggle('escondido', !abrir);
$('btnFecharAjuda').addEventListener('click', () => abrirAjuda(false));
$('telaAjuda').addEventListener('click', (e) => { if (e.target === $('telaAjuda')) abrirAjuda(false); });
document.querySelectorAll<HTMLButtonElement>('#menuPrincipal button[data-menu]').forEach((b) => b.addEventListener('click', () => {
  const acao = b.dataset.menu;
  fecharMenus();
  if (acao === 'novo') { pausado = true; marcarVelocidade(); telaConfig.mostrar(); }
  else if (acao === 'salvar' && mundo) baixar(salvarMundo(mundo), `mundo-seed${mundo.cfg.seed}-ano${mundo.ano}-dia${mundo.diaDoAno}.json`, 'application/json');
  else if (acao === 'exportar' && mundo) { if (!exportarAcompanhados(mundo)) mostrarToast('Primeiro acompanhe alguém (⭐ na ficha da pessoa).'); }
  else if (acao === 'limpo') alternarModoLimpo();
  else if (acao === 'ajuda') abrirAjuda(true);
}));
$<HTMLInputElement>('arquivoMundo2').addEventListener('change', async (e) => {
  const arq = (e.target as HTMLInputElement).files?.[0];
  fecharMenus();
  if (!arq) return;
  try { comecar(carregarMundo(await arq.text())); } catch (err) { alert('Não consegui abrir esse arquivo: ' + (err as Error).message); }
  (e.target as HTMLInputElement).value = '';
});
const ligar = (id: string, fn: (v: boolean) => void) => $<HTMLInputElement>(id).addEventListener('change', (e) => fn((e.target as HTMLInputElement).checked));
ligar('mostrarFalas', (v) => (cena.rotulos.mostrarFalas = v));
ligar('mostrarEmocoes', (v) => (cena.rotulos.mostrarEmocoes = v));
ligar('mostrarNomes', (v) => (cena.rotulos.mostrarNomes = v));
ligar('mostrarLegenda', (v) => $('legenda').classList.toggle('escondido', !v));
ligar('mostrarLinhaTempo', (v) => $('linhaTempo').classList.toggle('escondido', !v));
ligar('mostrarPlacas', (v) => (cena.mostrarPlacas = v));
$('btnCrise').addEventListener('click', () => { if (mundo?.cidade) { poderCrise(mundo); atualizarHistoria(mundo); } });
$('btnEleicao').addEventListener('click', () => { if (mundo?.cidade) { poderEleicaoJa(mundo); atualizarHistoria(mundo); } });

// ---------------- ficha de um prédio (modo Cidade) ----------------
let predioSelecionado = 0;
function mostrarPredio(): void {
  if (!mundo?.cidade || !predioSelecionado) return;
  desenharFichaPredio(mundo, predioSelecionado, (id) => { const p = mundo!.pessoa(id); if (p) { predioSelecionado = 0; selecionar(p); cena.aproximar(p.x, p.z); } }, () => { predioSelecionado = 0; $('ficha').classList.add('escondido'); });
}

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
  if (ferramenta === 'inspecionar') {
    const p = cena.pessoaPerto(ponto, 3);
    // na cidade: clicou num prédio (e não numa pessoa)? mostra o que acontece lá dentro
    const pr = !p && m.cidade ? m.cidade.predios.find((x) => Math.abs(x.x - ponto.x) < x.w / 2 + 0.5 && Math.abs(x.z - ponto.z) < x.d / 2 + 0.5) : undefined;
    if (pr) { cena.selecionada = null; predioSelecionado = pr.id; mostrarPredio(); }
    else { predioSelecionado = 0; selecionar(p); }
  }
  else if (ferramenta === 'incendio') { if (!poderIncendio(m, ponto.x, ponto.z)) mostrarToast('Clique em cima de um prédio.'); atualizarHistoria(m); }
  else if (ferramenta === 'doenca') { poderEpidemia(m, ponto.x, ponto.z); atualizarHistoria(m); }
  else if (ferramenta === 'meteoro') cena.efeitoMeteoro(ponto.x, ponto.z, m.cfg.raioMeteoro, () => { m.meteoro(ponto.x, ponto.z); atualizarHistoria(m); });
  else if (ferramenta === 'comida') { cena.efeitoChuvaDeComida(ponto.x, ponto.z); m.chuvaDeComida(ponto.x, ponto.z); atualizarHistoria(m); }
  else if (ferramenta === 'emocao') { m.ondaDeEmocao(ponto.x, ponto.z, $<HTMLSelectElement>('selEmocaoPoder').value as NomeEmocao, 60); atualizarHistoria(m); }
});

// botão clicado perde o foco (senão a barra de espaço "clica" nele de novo)
document.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) b.blur(); });

// ---------------- câmera pelo teclado (W A S D / setas) ----------------
const TECLAS_CAMERA = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const teclasApertadas = new Set<string>();
window.addEventListener('keyup', (e) => teclasApertadas.delete(e.code));
window.addEventListener('blur', () => teclasApertadas.clear());
function moverCameraTeclado(dt: number): void {
  if (!teclasApertadas.size || !mundo) return;
  const k = (a: string, b: string) => (teclasApertadas.has(a) || teclasApertadas.has(b) ? 1 : 0);
  const frente = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
  const lado = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
  if (!frente && !lado) return;
  const cam = cena.camera.position, alvo = cena.controles.target;
  // direção para onde a câmera olha, deitada no chão
  let fx = alvo.x - cam.x, fz = alvo.z - cam.z;
  const n = Math.hypot(fx, fz) || 1;
  fx /= n; fz /= n;
  const rapidez = Math.max(12, cam.distanceTo(alvo) * 1.1) * dt; // mais longe = anda mais rápido
  const dx = (fx * frente - fz * lado) * rapidez, dz = (fz * frente + fx * lado) * rapidez;
  const T = mundo.cfg.tamanhoMapa * 0.6;
  const nx = Math.max(-T, Math.min(T, alvo.x + dx)), nz = Math.max(-T, Math.min(T, alvo.z + dz));
  cena.seguir = false;
  cena.focar(nx, nz);
}
const VEL_TECLAS = [1, 5, 25, 100, 500];

window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement).tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !mundo) return;
  if (!$('telaInicial').classList.contains('escondido')) return;
  if (e.code === 'Escape') { fecharMenus(); abrirAjuda(false); if (ferramenta !== 'inspecionar') escolherFerramenta('inspecionar'); return; }
  if (e.code === 'Space') { alternarPausa(); e.preventDefault(); }
  else if (e.code === 'KeyH') alternarModoLimpo();
  else if (e.code === 'KeyF' && cena.selecionada) cena.seguir = !cena.seguir;
  else if (e.code === 'KeyM') { $('menuPrincipal').classList.toggle('escondido'); }
  else if (e.key === '?' || e.code === 'F1') { abrirAjuda($('telaAjuda').classList.contains('escondido')); e.preventDefault(); }
  else if (e.key === '+' || e.code === 'Equal' || e.code === 'NumpadAdd') mudarVelocidade(1);
  else if (e.key === '-' || e.code === 'Minus' || e.code === 'NumpadSubtract') mudarVelocidade(-1);
  else if (/^(Digit|Numpad)[1-5]$/.test(e.code)) definirVelocidade(VEL_TECLAS[Number(e.code.slice(-1)) - 1]);
  else if (e.code === 'Digit6') escolherFerramenta('inspecionar');
  else if (e.code === 'Digit7') escolherFerramenta('meteoro');
  else if (e.code === 'Digit8') escolherFerramenta('comida');
  else if (e.code === 'Digit9') escolherFerramenta('emocao');
  else if (TECLAS_CAMERA.has(e.code)) teclasApertadas.add(e.code);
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
  else if (m === 'profissao') l.innerHTML = c('#1f3f8f', 'Polícia') + c('#c0392b', 'Bombeiro') + c('#ffffff', 'Saúde') + c('#7a5ad0', 'Professor') + c('#e07a1f', 'Operário') + c('#4f7fbf', 'Escritório') + c('#3c9a5b', 'Comércio') + c('#d4af37', 'Dono de negócio') + c('#6b4a2e', 'Desempregado') + c('#f0b450', 'Estudante') + c('#b0b0b0', 'Aposentado');
  else if (m === 'alerta') l.innerHTML = c('hsl(216,85%,50%)', 'Acha bobagem') + c('hsl(108,85%,50%)', 'Um pouco preocupado(a)') + c('hsl(0,85%,50%)', 'Com muito medo');
  else if (m === 'renda') l.innerHTML = c('hsl(0,80%,45%)', 'Pouco dinheiro') + c('hsl(60,80%,45%)', 'Médio') + c('hsl(119,80%,45%)', 'Muito');
  else if (m === 'estado' && mundo?.cidade) l.innerHTML = c('#2f7fd0', 'Trabalhando') + c('#f0b450', 'Estudando') + c('#9a8a7a', 'Em casa') + c('#4b5fa8', 'Dormindo') + c('#bfc8d4', 'A caminho') + c('#3c9a5b', 'Compras') + c('#8a4fc0', 'Bar') + c('#7ed957', 'Passeando') + c('#ffffff', 'Igreja') + c('#d92b2b', 'Hospital') + c('#1f3f8f', 'Patrulha') + c('#e07a1f', 'Preso') + c('#ffd200', 'Protesto');
  else if (m === 'estado') l.innerHTML = c('#9fb4c8', 'Passeando') + c('#3fae3f', 'Comendo') + c('#e08a2e', 'Caçando') + c('#8d6e63', 'Domesticando') + c('#4b5fa8', 'Dormindo') + c('#1fb5c9', 'Construindo') + c('#2e7d32', 'Juntando') + c('#ff66cc', 'Negociando') + c('#f2d43a', 'Conversando') + c('#111111', 'Roubando') + c('#ff2020', 'Brigando') + c('#9b7fe0', 'Com medo');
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
  moverCameraTeclado(dt);
  cena.desenhar(alpha, agora, pausado || pausaAviso || avancando ? 0 : (MINUTOS_POR_DIA / m.cfg.segundosPorDia) * velocidade);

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
    const fichaEl = $('ficha');
    if (cena.selecionada) {
      if (cena.selecionada.saude === -999) cena.seguir = false;
      // não redesenha enquanto o mouse está em cima (para dar para clicar nos botões)
      if (!fichaEl.matches(':hover')) desenharFicha(m, cena.selecionada, acoesFicha);
    } else if (predioSelecionado && !fichaEl.matches(':hover')) mostrarPredio();
  }
  if (agora - ultimoMapa > 250 && !modoLimpo && !$('ladoDireito').classList.contains('recolhido')) {
    ultimoMapa = agora;
    const t = cena.controles.target;
    minimapa.desenhar(t, cena.camera.position.distanceTo(t), cena.selecionada);
  }
  if (agora - ultimaLinha > 1000 && !modoLimpo) {
    ultimaLinha = agora;
    linhaTempo.desenhar();
  }
  if (agora - ultimoAcomp > 1000 && !modoLimpo) {
    ultimoAcomp = agora;
    if (!$('acompanhados').matches(':hover')) desenharAcompanhados(m, acoesAcomp);
  }
}
requestAnimationFrame(quadro);

// para depuração no console do navegador
(window as unknown as Record<string, unknown>).sim = { get mundo() { return mundo; }, cena };
