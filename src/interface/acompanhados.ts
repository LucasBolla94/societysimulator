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

/** Cor de cada povo (a mesma do modo de cores "Povo"). */
export function corPovo(g: number): string {
  return `hsl(${Math.round(((g * 0.618) % 1) * 360)}, 70%, 55%)`;
}

const fechadas = new Set<string>();

/**
 * Lista agrupada: POVO → FAMÍLIA → pessoas.
 * Família = acompanhados ligados por pai, mãe, filho ou casal (mesmo se estiverem em casas diferentes).
 */
export function desenharAcompanhados(m: Mundo, acoes: AcoesAcomp): void {
  const el = $('acompanhados');
  const ids = [...m.acompanhados].filter((id) => m.registro.has(id));
  // ---- juntar em famílias (union-find) ----
  const pai = new Map<number, number>(ids.map((id) => [id, id]));
  const raiz = (x: number): number => { while (pai.get(x) !== x) { pai.set(x, pai.get(pai.get(x)!)!); x = pai.get(x)!; } return x; };
  const unir = (a: number, b: number) => { if (pai.has(a) && pai.has(b)) pai.set(raiz(a), raiz(b)); };
  for (const id of ids) {
    const r = m.registro.get(id)!;
    unir(id, r.paiId); unir(id, r.maeId);
    const p = m.porId.get(id);
    if (p) unir(id, p.parceiroId);
  }
  const familias = new Map<number, number[]>();
  for (const id of ids) { const k = raiz(id); if (!familias.has(k)) familias.set(k, []); familias.get(k)!.push(id); }

  // ---- montar grupos por povo ----
  type Fam = { chave: string; nome: string; povo: number; idioma: string; membros: number[]; chefe: number };
  const porPovo = new Map<number, Fam[]>();
  for (const membros of familias.values()) {
    membros.sort((a, b) => m.registro.get(a)!.nascimento - m.registro.get(b)!.nascimento);
    const chefe = membros[0];
    const rc = m.registro.get(chefe)!;
    const vivo = membros.map((id) => m.porId.get(id)).find((p) => p);
    const contagem = new Map<string, number>();
    for (const id of membros) { const sb = m.registro.get(id)!.sobrenome || ''; if (sb) contagem.set(sb, (contagem.get(sb) ?? 0) + 1); }
    const sobrenome = [...contagem.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? rc.nome;
    const fam: Fam = {
      chave: `f${chefe}`, nome: membros.length > 1 ? `Família ${sobrenome}` : `${rc.nome} ${rc.sobrenome ?? ''}`.trim(),
      povo: rc.grupoId, idioma: vivo ? m.idiomas.get(vivo.idiomaNativo)?.nome ?? '' : '', membros, chefe,
    };
    if (!porPovo.has(fam.povo)) porPovo.set(fam.povo, []);
    porPovo.get(fam.povo)!.push(fam);
  }

  // papel de cada um em relação ao mais velho da família
  const papel = (id: number, chefe: number): string => {
    if (id === chefe) return '';
    const r = m.registro.get(id)!, rc = m.registro.get(chefe)!;
    const f = r.sexo === 'F';
    if (m.porId.get(chefe)?.parceiroId === id) return f ? 'esposa' : 'marido';
    if (r.paiId === chefe || r.maeId === chefe) return f ? 'filha' : 'filho';
    if (rc.paiId === id || rc.maeId === id) return f ? 'mãe' : 'pai';
    if ((r.paiId && r.paiId === rc.paiId) || (r.maeId && r.maeId === rc.maeId)) return f ? 'irmã' : 'irmão';
    const avo = [r.paiId, r.maeId].map((x) => m.registro.get(x)).some((x) => x && (x.paiId === chefe || x.maeId === chefe));
    if (avo) return f ? 'neta' : 'neto';
    return 'parente';
  };

  const item = (id: number, chefe: number) => {
    const p = m.porId.get(id);
    const r = m.registro.get(id)!;
    const pp = papel(id, chefe);
    const tag = pp ? `<span class="papel">${pp}</span>` : '';
    if (!p) return `<div class="item morto" data-id="${id}"><span>✝️</span><div>${r.nome} ${tag}<div class="sub">faleceu em ${m.textoData(r.morte)}</div></div><button class="remover" data-rem="${id}">✕</button></div>`;
    const dom = emocaoDominante(p.emocoes, p.p);
    return `<div class="item" data-id="${id}"><span title="${dom.nome}">${EMOJI[dom.nome]}</span><div>${p.sexo === 'M' ? '👨' : '👩'} ${p.nome} ${tag} <span class="sub">${Math.floor(m.idadeAnos(p))} anos</span><div class="sub">${NOME_ESTADO[p.estado]}</div></div><button class="remover" data-rem="${id}">✕</button></div>`;
  };

  let html = '';
  for (const [povo, fams] of [...porPovo.entries()].sort((a, b) => a[0] - b[0])) {
    const cor = corPovo(povo);
    const total = fams.reduce((s, f) => s + f.membros.length, 0);
    const idioma = fams.find((f) => f.idioma)?.idioma;
    html += `<div class="grupo-povo" style="--cor:${cor}"><div class="cab-povo"><span class="bola"></span>Povo ${povo}${idioma ? ` · fala ${idioma}` : ''}<span class="qtd"> · ${total}</span></div>`;
    for (const f of fams) {
      const aberta = !fechadas.has(f.chave);
      if (f.membros.length === 1) { html += `<div class="familia solo">${item(f.membros[0], f.chefe)}</div>`; continue; }
      html += `<div class="familia${aberta ? '' : ' fechada'}"><div class="cab-familia" data-fam="${f.chave}">${aberta ? '▾' : '▸'} 🏠 ${f.nome} <span class="qtd">${f.membros.length} pessoas</span></div>`;
      if (aberta) html += f.membros.map((id) => item(id, f.chefe)).join('');
      html += '</div>';
    }
    html += '</div>';
  }
  el.innerHTML = `
    ${ids.length ? html : '<div class="vazio">Clique numa pessoa e use <b>⭐ Acompanhar</b> para seguir a história dela (e da família). Tudo fica registrado para exportar.</div>'}
    <div class="acoes">
      <button id="btnExportar" ${ids.length ? '' : 'disabled'} data-dica="Baixa um texto pronto para colar numa IA e criar o roteiro">📤 Exportar histórias</button>
    </div>`;
  el.querySelectorAll<HTMLElement>('.cab-familia').forEach((c) => c.addEventListener('click', () => {
    const k = c.dataset.fam!;
    if (fechadas.has(k)) fechadas.delete(k); else fechadas.add(k);
    desenharAcompanhados(m, acoes);
  }));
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
