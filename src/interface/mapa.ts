// Mini-mapa (visão de cima da ilha) e linha do tempo (acontecimentos marcados).

import type { Mundo, Evento } from '../simulacao/mundo';
import type { Pessoa } from '../simulacao/entidades';

// ------------------------------------------------------------
// MINI-MAPA
// ------------------------------------------------------------
export class Minimapa {
  private fundo: HTMLCanvasElement | null = null;
  private lado = 0; // pixels do quadrado do mapa
  private ox = 0; private oy = 0; // onde o quadrado começa dentro do canvas
  private arrastando = false;

  constructor(private canvas: HTMLCanvasElement, private aoClicar: (x: number, z: number) => void) {
    const ir = (e: PointerEvent) => {
      const m = this.mundo;
      if (!m) return;
      const r = canvas.getBoundingClientRect();
      const px = e.clientX - r.left - this.ox, py = e.clientY - r.top - this.oy;
      if (px < 0 || py < 0 || px > this.lado || py > this.lado) return;
      const T = m.cfg.tamanhoMapa;
      this.aoClicar((px / this.lado - 0.5) * T, (py / this.lado - 0.5) * T);
    };
    canvas.addEventListener('pointerdown', (e) => { this.arrastando = true; canvas.setPointerCapture(e.pointerId); ir(e); });
    canvas.addEventListener('pointermove', (e) => { if (this.arrastando) ir(e); });
    canvas.addEventListener('pointerup', () => { this.arrastando = false; });
  }

  private mundo: Mundo | null = null;

  /** Pinta o terreno uma vez só (ele não muda). */
  montar(m: Mundo): void {
    this.mundo = m;
    this.fundo = null;
  }

  private prepararFundo(W: number, H: number): void {
    const m = this.mundo!;
    this.lado = Math.floor(Math.min(W, H));
    this.ox = Math.floor((W - this.lado) / 2);
    this.oy = Math.floor((H - this.lado) / 2);
    const c = document.createElement('canvas');
    c.width = c.height = this.lado;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(this.lado, this.lado);
    const T = m.cfg.tamanhoMapa;
    for (let j = 0; j < this.lado; j++) {
      for (let i = 0; i < this.lado; i++) {
        const h = m.terreno.altura((i / this.lado - 0.5) * T, (j / this.lado - 0.5) * T);
        let r: number, g: number, b: number;
        if (h < 0) { const d = Math.min(1, -h / 12); r = 40 - d * 20; g = 110 - d * 40; b = 170 - d * 40; }
        else if (h < 0.8) { r = 214; g = 200; b = 150; }
        else { const t = Math.min(1, h / 30); r = 95 + t * 50; g = 150 - t * 30; b = 80 + t * 20; }
        const k = (j * this.lado + i) * 4;
        img.data[k] = r; img.data[k + 1] = g; img.data[k + 2] = b; img.data[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    this.fundo = c;
  }

  desenhar(alvo: { x: number; z: number }, distanciaCamera: number, selecionada: Pessoa | null): void {
    const m = this.mundo;
    if (!m) return;
    const dpr = window.devicePixelRatio || 1;
    const W = this.canvas.clientWidth || 280, H = this.canvas.clientHeight || 200;
    if (this.canvas.width !== Math.round(W * dpr)) { this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(H * dpr); this.fundo = null; }
    if (!this.fundo) this.prepararFundo(W, H);
    const ctx = this.canvas.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(this.fundo!, this.ox, this.oy);
    const T = m.cfg.tamanhoMapa;
    const px = (x: number) => this.ox + (x / T + 0.5) * this.lado;
    const py = (z: number) => this.oy + (z / T + 0.5) * this.lado;

    // cidade: ruas e prédios
    const c = m.cidade;
    if (c) {
      ctx.strokeStyle = 'rgba(60,62,68,0.9)';
      ctx.lineWidth = Math.max(1, (c.RUA / T) * this.lado * 0.7);
      ctx.beginPath();
      for (const x of c.ruasX) { ctx.moveTo(px(x), py(-c.L)); ctx.lineTo(px(x), py(c.L)); }
      for (const z of c.ruasZ) { ctx.moveTo(px(-c.L), py(z)); ctx.lineTo(px(c.L), py(z)); }
      ctx.stroke();
      const cores: Record<string, string> = { casa: '#e8d6b8', predio: '#c9b8a0', escritorio: '#8fb0d0', fabrica: '#a59a8c', parque: '#5aa04a', praca: '#d8d2c4', hospital: '#ffffff', delegacia: '#3f6fcf', bombeiros: '#e04030', escola: '#f0b450', universidade: '#e0c080', prefeitura: '#fff3c0', igreja: '#f2ead8', templo: '#c0392b' };
      for (const pr of c.predios) {
        ctx.fillStyle = pr.fogo > 0 ? '#ff5a1f' : pr.destruidoAte >= 0 ? '#222' : !pr.aberto ? '#777' : cores[pr.tipo] ?? '#d9483b';
        const w = Math.max(1, (pr.w / T) * this.lado), h = Math.max(1, (pr.d / T) * this.lado);
        ctx.fillRect(px(pr.x) - w / 2, py(pr.z) - h / 2, w, h);
      }
    }
    // construções
    for (const o of m.construcoes.values()) {
      ctx.fillStyle = !o.pronta ? '#ffd54a' : o.tipo === 'fogueira' ? '#ff5a2a' : o.abandonada ? '#777' : o.comunitaria ? '#ff9f43' : '#8a5a2b';
      const s = o.comunitaria ? 3 : 2;
      ctx.fillRect(px(o.x) - s / 2, py(o.z) - s / 2, s, s);
    }
    // pessoas (no máximo ~3000 pontos para não pesar)
    const passo = Math.max(1, Math.floor(m.pessoas.length / 3000));
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < m.pessoas.length; i += passo) {
      const p = m.pessoas[i];
      if (p.emCasa) continue;
      ctx.fillRect(px(p.x), py(p.z), 1, 1);
    }
    // acompanhados
    ctx.fillStyle = '#ffd200';
    for (const id of m.acompanhados) {
      const p = m.pessoa(id);
      if (p) { ctx.beginPath(); ctx.arc(px(p.x), py(p.z), 2.5, 0, Math.PI * 2); ctx.fill(); }
    }
    if (selecionada && selecionada.saude !== -999) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(px(selecionada.x), py(selecionada.z), 5, 0, Math.PI * 2); ctx.stroke();
    }
    // o que a câmera está vendo (aproximado)
    const r = Math.max(4, ((distanciaCamera * 1.1) / T) * this.lado);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.2;
    ctx.strokeRect(px(alvo.x) - r, py(alvo.z) - r * 0.7, r * 2, r * 1.4);
  }
}

// ------------------------------------------------------------
// LINHA DO TEMPO
// ------------------------------------------------------------
const COR_TIPO: Record<Evento['tipo'], string> = { marco: '#ffcf5a', poder: '#ff6b6b', pessoa: '#7fc8ff', natureza: '#7ed957' };

export class LinhaTempo {
  private pontos: { x: number; e: Evento }[] = [];
  private mundo: Mundo | null = null;

  constructor(private canvas: HTMLCanvasElement, dica: HTMLElement, private aoClicar: (e: Evento) => void) {
    canvas.addEventListener('pointermove', (ev) => {
      const e = this.maisPerto(ev);
      if (!e || !this.mundo) { dica.classList.add('escondido'); canvas.style.cursor = ''; return; }
      canvas.style.cursor = 'pointer';
      dica.innerHTML = `<span class="quando">${this.mundo.textoData(e.minuto)}</span>${e.texto}${e.ids?.length || e.x !== undefined ? '<div class="dica">clique para ir até lá</div>' : ''}`;
      dica.classList.remove('escondido');
      const r = canvas.getBoundingClientRect();
      const x = Math.min(Math.max(ev.clientX - r.left, 130), r.width - 130);
      dica.style.left = `${x}px`;
    });
    canvas.addEventListener('pointerleave', () => dica.classList.add('escondido'));
    canvas.addEventListener('click', (ev) => { const e = this.maisPerto(ev); if (e) this.aoClicar(e); });
  }

  montar(m: Mundo): void { this.mundo = m; }

  private maisPerto(ev: PointerEvent | MouseEvent): Evento | null {
    const r = this.canvas.getBoundingClientRect();
    const x = ev.clientX - r.left;
    let melhor: Evento | null = null, d = 7;
    for (const p of this.pontos) { const dd = Math.abs(p.x - x); if (dd < d) { d = dd; melhor = p.e; } }
    return melhor;
  }

  desenhar(): void {
    const m = this.mundo;
    if (!m) return;
    const dpr = window.devicePixelRatio || 1;
    const W = this.canvas.clientWidth || 600, H = this.canvas.clientHeight || 34;
    if (this.canvas.width !== Math.round(W * dpr)) { this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(H * dpr); }
    const ctx = this.canvas.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const fim = Math.max(1440, m.minuto);
    const X = (min: number) => 6 + (min / fim) * (W - 12);

    // população ao fundo
    const hist = m.historico;
    if (hist.length > 1) {
      let max = 1;
      for (const r of hist) max = Math.max(max, r.populacao);
      ctx.beginPath();
      ctx.moveTo(X(0), H - 4);
      const passo = Math.max(1, Math.floor(hist.length / 400));
      for (let i = 0; i < hist.length; i += passo) ctx.lineTo(X(hist[i].dia * 1440), H - 4 - (hist[i].populacao / max) * (H - 14));
      ctx.lineTo(X(m.minuto), H - 4);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,179,71,0.14)';
      ctx.fill();
    }
    // marcas de ano
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = '10px Segoe UI, sans-serif';
    const anos = fim / (1440 * m.cfg.diasPorAno);
    const salto = anos <= 10 ? 1 : anos <= 50 ? 5 : anos <= 200 ? 20 : 100;
    for (let a = salto; a < anos; a += salto) {
      const x = X(a * 1440 * m.cfg.diasPorAno);
      ctx.fillRect(x, H - 8, 1, 6);
      ctx.fillText(`ano ${a + 1}`, x + 2, H - 2);
    }
    // acontecimentos
    this.pontos = [];
    for (const e of m.eventos) {
      const x = X(e.minuto);
      this.pontos.push({ x, e });
      ctx.fillStyle = COR_TIPO[e.tipo];
      const y = e.tipo === 'marco' ? 9 : e.tipo === 'poder' ? 15 : 21;
      ctx.beginPath(); ctx.arc(x, y, e.tipo === 'marco' ? 3.5 : 2.5, 0, Math.PI * 2); ctx.fill();
    }
    // agora
    ctx.fillStyle = '#fff';
    ctx.fillRect(X(m.minuto) - 1, 2, 2, H - 4);
  }
}
