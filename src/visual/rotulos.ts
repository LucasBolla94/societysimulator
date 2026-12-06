// ============================================================
// RÓTULOS NA CENA: balões de fala, ícones de emoção, nomes e ⭐.
// São "sprites" dentro do 3D, então aparecem também nas gravações.
// ============================================================

import * as THREE from 'three';
import { posicaoVisual } from './posicao';
import type { Pessoa } from '../simulacao/entidades';
import type { Mundo } from '../simulacao/mundo';
import { EMOJI, emocaoDominante, emocoesBase } from '../simulacao/emocoes';

interface Item { sprite: THREE.Sprite; chave: string }

function texturaDeCanvas(desenhar: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  desenhar(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function caixaArredondada(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Rotulos {
  readonly grupo = new THREE.Group();
  mostrarFalas = true;
  mostrarEmocoes = true;
  mostrarNomes = true;
  maxFalas = 14;
  maxEmocoes = 50;

  private poolFalas: Item[] = [];
  private poolEmocoes: Item[] = [];
  private poolNomes: Item[] = [];
  private cacheEmoji = new Map<string, THREE.CanvasTexture>();
  private cacheTexto = new Map<string, THREE.CanvasTexture>();

  private pegar(pool: Item[], i: number, renderOrder: number): Item {
    if (!pool[i]) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false }));
      sprite.renderOrder = renderOrder;
      this.grupo.add(sprite);
      pool[i] = { sprite, chave: '' };
    }
    pool[i].sprite.visible = true;
    return pool[i];
  }

  private emoji(simbolo: string): THREE.CanvasTexture {
    let t = this.cacheEmoji.get(simbolo);
    if (!t) {
      t = texturaDeCanvas((ctx, w, h) => {
        ctx.font = `${Math.floor(h * 0.8)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(simbolo, w / 2, h / 2 + 4);
      }, 96, 96);
      this.cacheEmoji.set(simbolo, t);
    }
    return t;
  }

  private texturaFala(texto: string, traducao: string, falhou: boolean): THREE.CanvasTexture {
    const chave = `f|${texto}|${traducao}`;
    let t = this.cacheTexto.get(chave);
    if (t) return t;
    if (this.cacheTexto.size > 300) { for (const v of this.cacheTexto.values()) v.dispose(); this.cacheTexto.clear(); }
    t = texturaDeCanvas((ctx, w, h) => {
      ctx.font = 'bold 40px "Segoe UI",sans-serif';
      const l1 = ctx.measureText(texto).width;
      ctx.font = 'italic 30px "Segoe UI",sans-serif';
      const l2 = ctx.measureText(traducao).width;
      const bw = Math.min(w - 8, Math.max(l1, l2) + 48), bh = h - 34;
      const x = (w - bw) / 2;
      ctx.fillStyle = falhou ? 'rgba(255,240,220,0.96)' : 'rgba(255,255,255,0.96)';
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 3;
      caixaArredondada(ctx, x, 4, bw, bh, 26);
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w / 2 - 16, bh + 2); ctx.lineTo(w / 2, h - 4); ctx.lineTo(w / 2 + 16, bh + 2); ctx.closePath(); ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1d1d1d'; ctx.font = 'bold 40px "Segoe UI",sans-serif';
      ctx.fillText(texto, w / 2, 52, bw - 30);
      ctx.fillStyle = falhou ? '#b5651d' : '#4a6fa5'; ctx.font = 'italic 30px "Segoe UI",sans-serif';
      ctx.fillText(traducao, w / 2, 96, bw - 30);
    }, 640, 150);
    this.cacheTexto.set(chave, t);
    return t;
  }

  private texturaNome(nome: string, estrela: boolean): THREE.CanvasTexture {
    const chave = `n|${nome}|${estrela}`;
    let t = this.cacheTexto.get(chave);
    if (t) return t;
    t = texturaDeCanvas((ctx, w, h) => {
      const txt = (estrela ? '⭐ ' : '') + nome;
      ctx.font = 'bold 34px "Segoe UI","Segoe UI Emoji",sans-serif';
      const lw = ctx.measureText(txt).width + 30;
      ctx.fillStyle = 'rgba(20,24,34,0.78)';
      caixaArredondada(ctx, (w - lw) / 2, 6, lw, h - 12, 18);
      ctx.fill();
      ctx.fillStyle = estrela ? '#ffd76a' : '#ffffff';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, w / 2, h / 2 + 1);
    }, 400, 60);
    this.cacheTexto.set(chave, t);
    return t;
  }

  atualizar(m: Mundo, camera: THREE.Camera, alpha: number, selecionada: Pessoa | null): void {
    const cam = camera.position;
    const t = m.terreno;
    // quem está perto da câmera (os outros não precisam de rótulo)
    const perto: { p: Pessoa; d: number; ordem: number; x: number; y: number; z: number }[] = [];
    for (const p of m.pessoas) {
      if (p.emCasa && p !== selecionada) continue; // dentro de casa/prédio: sem balão
      const [x, z] = posicaoVisual(p, alpha);
      const dx = x - cam.x, dz = z - cam.z;
      const dHoriz = dx * dx + dz * dz;
      const importante = p === selecionada || m.acompanhados.has(p.id);
      if (dHoriz > 220 * 220 && !importante) continue;
      const y = t.altura(x, z);
      const d = Math.sqrt(dHoriz + (y - cam.y) ** 2);
      perto.push({ p, d, ordem: importante ? d * 0.2 : d, x, y, z });
    }
    perto.sort((a, b) => a.ordem - b.ordem); // acompanhados e selecionado primeiro

    let nf = 0, ne = 0, nn = 0;
    for (const { p, d, x, y, z } of perto) {
      const idade = m.idadeAnos(p);
      const alt = (0.42 + 0.58 * Math.min(1, idade / 16)) * 1.9;
      const dist = Math.max(8, d);
      const k = Math.min(3.2, dist / 28); // aumenta com a distância para continuar legível
      const importante = p === selecionada || m.acompanhados.has(p.id);

      // nome (+ ⭐) de quem está selecionado ou acompanhado
      if (this.mostrarNomes && importante && nn < 40) {
        const it = this.pegar(this.poolNomes, nn++, 12);
        const nomeCompleto = p.sobrenome ? `${p.nome} ${p.sobrenome}` : p.nome;
        const chave = nomeCompleto + m.acompanhados.has(p.id);
        if (it.chave !== chave) { it.chave = chave; (it.sprite.material as THREE.SpriteMaterial).map = this.texturaNome(nomeCompleto, m.acompanhados.has(p.id)); it.sprite.material.needsUpdate = true; }
        it.sprite.position.set(x, y + alt + 0.4 * k, z);
        it.sprite.scale.set(3.2 * k, 0.48 * k, 1);
      }
      // balão de fala
      if (this.mostrarFalas && p.fala && nf < this.maxFalas && d < 140) {
        const it = this.pegar(this.poolFalas, nf++, 11);
        const chave = p.fala.texto + p.fala.traducao;
        if (it.chave !== chave) { it.chave = chave; (it.sprite.material as THREE.SpriteMaterial).map = this.texturaFala(p.fala.texto, p.fala.traducao, p.fala.falhou); it.sprite.material.needsUpdate = true; }
        it.sprite.position.set(x, y + alt + (importante ? 1.55 : 1.2) * k, z);
        it.sprite.scale.set(4.8 * k, 1.12 * k, 1);
        continue; // quem está falando não mostra o ícone de emoção ao mesmo tempo
      }
      // ícone da emoção forte do momento
      if (this.mostrarEmocoes && ne < this.maxEmocoes && d < 160) {
        const dom = emocaoDominante(p.emocoes, p.p);
        const base = emocoesBase(p.p)[dom.nome];
        if (dom.forca > 55 && dom.forca - base > 25 || (importante && dom.forca > 35)) {
          const it = this.pegar(this.poolEmocoes, ne++, 10);
          const chave = EMOJI[dom.nome];
          if (it.chave !== chave) { it.chave = chave; (it.sprite.material as THREE.SpriteMaterial).map = this.emoji(chave); it.sprite.material.needsUpdate = true; }
          it.sprite.position.set(x, y + alt + (importante ? 0.95 : 0.45) * k, z);
          const s = 0.8 * k;
          it.sprite.scale.set(s, s, 1);
        }
      }
    }
    for (let i = nf; i < this.poolFalas.length; i++) this.poolFalas[i].sprite.visible = false;
    for (let i = ne; i < this.poolEmocoes.length; i++) this.poolEmocoes[i].sprite.visible = false;
    for (let i = nn; i < this.poolNomes.length; i++) this.poolNomes[i].sprite.visible = false;
  }

  dispose(): void {
    for (const t of this.cacheEmoji.values()) t.dispose();
    for (const t of this.cacheTexto.values()) t.dispose();
    for (const it of [...this.poolFalas, ...this.poolEmocoes, ...this.poolNomes]) (it.sprite.material as THREE.SpriteMaterial).dispose();
    this.grupo.clear();
    this.poolFalas = []; this.poolEmocoes = []; this.poolNomes = [];
    this.cacheEmoji.clear(); this.cacheTexto.clear();
  }
}
