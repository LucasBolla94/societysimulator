// Lista de personagens acompanhados ⭐ + avisos com pausa automática.

import { exportarHistorias } from '../simulacao/cronica';
import { EMOJI, emocaoDominante } from '../simulacao/emocoes';
import { NOME_ESTADO, type Ocorrencia } from '../simulacao/entidades';
import type { Mundo } from '../simulacao/mundo';
import { baixar } from '../visual/gravador';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export interface AcoesAcomp {
  selecionar: (id: number) => void;
  remover: (id: number) => void;
}

export function desenharAcompanhados(m: Mundo, acoes: AcoesAcomp): void {
  const el = $('acompanhados');
  const ids = [...m.acompanhados];
  const linhas = ids.map((id) => {
    const p = m.porId.get(id);
    const r = m.registro.get(id);
    if (!r) return '';
    if (!p) return `<div class="item morto" data-id="${id}"><span>✝️</span><div>${r.nome}<div class="sub">faleceu em ${m.textoData(r.morte)}</div></div><button class="remover" data-rem="${id}">✕</button></div>`;
    const dom = emocaoDominante(p.emocoes, p.p);
    return `<div class="item" data-id="${id}"><span title="${dom.nome}">${EMOJI[dom.nome]}</span><div>${p.nome} <span class="sub">${Math.floor(m.idadeAnos(p))} anos</span><div class="sub">${NOME_ESTADO[p.estado]}</div></div><button class="remover" data-rem="${id}">✕</button></div>`;
  }).join('');
  el.innerHTML = `
    <div class="dica contagem">${ids.length} pessoa(s)</div>
    ${ids.length ? linhas : '<div class="vazio">Clique numa pessoa e use <b>⭐ Acompanhar</b> para seguir a história dela (e da família). Tudo fica registrado para exportar.</div>'}
    <div class="acoes">
      <button id="btnExportar" ${ids.length ? '' : 'disabled'} title="Baixa um texto pronto para colar numa IA e criar o roteiro">📤 Exportar histórias</button>
    </div>`;
  el.querySelectorAll<HTMLElement>('.item').forEach((it) => it.addEventListener('click', (e) => {
    const rem = (e.target as HTMLElement).dataset.rem;
    if (rem) { acoes.remover(Number(rem)); e.stopPropagation(); return; }
    acoes.selecionar(Number(it.dataset.id));
  }));
  $('btnExportar')?.addEventListener('click', () => exportarAcompanhados(m));
}

/** Baixa as histórias dos acompanhados (texto para IA + dados em JSON). */
export function exportarAcompanhados(m: Mundo): boolean {
  const ids = [...m.acompanhados];
  if (!ids.length) return false;
  const { texto, json } = exportarHistorias(m, ids);
  const base = `historias-seed${m.cfg.seed}-ano${m.ano}`;
  baixar(texto, `${base}.md`, 'text/markdown;charset=utf-8');
  setTimeout(() => baixar(json, `${base}.json`, 'application/json'), 400);
  return true;
}

// ------------------------------------------------------------
// AVISOS: algo importante aconteceu com um acompanhado
// ------------------------------------------------------------
export class Avisos {
  private fila: { o: Ocorrencia; el: HTMLElement }[] = [];
  private pausaAte = 0;
  /** O jogo está pausado por causa de um aviso? */
  get pausando(): boolean { return this.pausaAte > performance.now(); }

  constructor(private aoClicar: (id: number) => void, private aoContinuar: () => void) {}

  mostrar(m: Mundo, o: Ocorrencia, pausar: boolean, segundos: number): void {
    const el = document.createElement('div');
    el.className = 'aviso' + (o.importancia === 3 ? ' importante' : '');
    el.innerHTML = `<div class="quando">⭐ ${m.textoData(o.minuto)}</div><div>${o.texto}</div>${o.motivo ? `<div class="motivo">Por quê: ${o.motivo}</div>` : ''}<div class="acoes"></div>`;
    el.addEventListener('click', () => { if (o.envolvidos[0]) this.aoClicar(o.envolvidos[0]); });
    $('avisos').prepend(el);
    this.fila.push({ o, el });
    while (this.fila.length > 4) this.fila.shift()!.el.remove();
    if (pausar) this.pausaAte = performance.now() + segundos * 1000;
    setTimeout(() => el.remove(), Math.max(9000, pausar ? segundos * 1000 + 3000 : 9000));
  }

  /** Atualiza a contagem regressiva; devolve true enquanto deve continuar pausado. */
  tick(): boolean {
    const falta = Math.ceil((this.pausaAte - performance.now()) / 1000);
    const primeiro = this.fila[this.fila.length - 1];
    if (primeiro && primeiro.el.isConnected) {
      const acoes = primeiro.el.querySelector('.acoes') as HTMLElement;
      if (falta > 0) {
        if (!acoes.querySelector('button')) {
          acoes.innerHTML = `<span class="cont"></span><button>▶ Continuar agora</button>`;
          acoes.querySelector('button')!.addEventListener('click', (e) => { e.stopPropagation(); this.continuar(); });
        }
        (acoes.querySelector('.cont') as HTMLElement).textContent = `⏸ Pausado: volta em ${falta} s`;
      } else acoes.innerHTML = '';
    }
    return falta > 0;
  }

  continuar(): void {
    this.pausaAte = 0;
    for (const f of this.fila) { const a = f.el.querySelector('.acoes'); if (a) a.innerHTML = ''; }
    this.aoContinuar();
  }
}
