// ============================================================
// GRAVADOR: grava o que aparece na tela 3D direto num arquivo de vídeo.
// Grava só o mundo (sem os painéis), no formato escolhido (16:9, 9:16, 1:1).
// Os balões e ícones fazem parte da cena, então aparecem no vídeo.
// ============================================================

export class Gravador {
  private rec: MediaRecorder | null = null;
  private partes: Blob[] = [];
  private inicio = 0;
  private tipo = '';

  get gravando(): boolean { return !!this.rec && this.rec.state === 'recording'; }
  get segundos(): number { return this.gravando ? (performance.now() - this.inicio) / 1000 : 0; }

  /** Formatos que o navegador consegue gravar (MP4 quando possível, senão WebM). */
  private escolherTipo(): string {
    const opcoes = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    return opcoes.find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) ?? '';
  }

  iniciar(canvas: HTMLCanvasElement, fps = 30): void {
    if (this.gravando) return;
    this.tipo = this.escolherTipo();
    if (!this.tipo) throw new Error('Este navegador não consegue gravar vídeo. Use o OBS.');
    const stream = canvas.captureStream(fps);
    this.rec = new MediaRecorder(stream, { mimeType: this.tipo, videoBitsPerSecond: 16_000_000 });
    this.partes = [];
    this.rec.ondataavailable = (e) => { if (e.data.size > 0) this.partes.push(e.data); };
    this.rec.start(1000);
    this.inicio = performance.now();
  }

  /** Para e baixa o arquivo. */
  parar(nomeBase: string): Promise<string> {
    return new Promise((resolve) => {
      const rec = this.rec;
      if (!rec) return resolve('');
      rec.onstop = () => {
        const ext = this.tipo.includes('mp4') ? 'mp4' : 'webm';
        const blob = new Blob(this.partes, { type: this.tipo.split(';')[0] });
        const nome = `${nomeBase}.${ext}`;
        baixar(blob, nome);
        this.rec = null;
        resolve(nome);
      };
      rec.stop();
    });
  }
}

export function baixar(conteudo: Blob | string, nome: string, tipo = 'text/plain;charset=utf-8'): void {
  const blob = typeof conteudo === 'string' ? new Blob([conteudo], { type: tipo }) : conteudo;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
