// Grade espacial: divide o mapa em quadrados para achar "quem está perto" rápido.
// Sem isso, cada pessoa teria que olhar todas as outras (lento demais com 2.000+).

export class Grade {
  readonly celula: number;
  readonly lado: number;
  private readonly meio: number;
  private inicio: Int32Array;
  private itens: Int32Array;
  private contagem: Int32Array;
  private celulas = new Int32Array(1024);
  private pos: Int32Array;

  constructor(tamanhoMapa: number, celula: number) {
    this.celula = celula;
    this.meio = tamanhoMapa / 2;
    this.lado = Math.ceil(tamanhoMapa / celula) + 1;
    this.inicio = new Int32Array(this.lado * this.lado + 1);
    this.contagem = new Int32Array(this.lado * this.lado);
    this.itens = new Int32Array(1024);
    this.pos = new Int32Array(this.lado * this.lado);
  }

  indiceCelula(x: number, z: number): number {
    let i = Math.floor((x + this.meio) / this.celula);
    let j = Math.floor((z + this.meio) / this.celula);
    if (i < 0) i = 0;
    if (j < 0) j = 0;
    if (i >= this.lado) i = this.lado - 1;
    if (j >= this.lado) j = this.lado - 1;
    return j * this.lado + i;
  }

  /** Reconstrói a grade com n itens; x(i)/z(i) dão a posição do item i. */
  reconstruir(n: number, x: (i: number) => number, z: (i: number) => number): void {
    if (this.itens.length < n) this.itens = new Int32Array(n * 2);
    if (this.celulas.length < n) this.celulas = new Int32Array(n * 2);
    const celulas = this.celulas;
    this.contagem.fill(0);
    for (let k = 0; k < n; k++) {
      const c = this.indiceCelula(x(k), z(k));
      celulas[k] = c;
      this.contagem[c]++;
    }
    let soma = 0;
    for (let c = 0; c < this.contagem.length; c++) {
      this.inicio[c] = soma;
      soma += this.contagem[c];
    }
    this.inicio[this.contagem.length] = soma;
    const pos = this.pos;
    pos.set(this.inicio.subarray(0, this.contagem.length));
    for (let k = 0; k < n; k++) {
      const c = celulas[k];
      if (c >= 0) this.itens[pos[c]++] = k;
    }
  }

  /** Chama fn(indice) para cada item nas células ao redor de (x, z) dentro do raio. */
  vizinhos(x: number, z: number, raio: number, fn: (k: number) => boolean | void): void {
    const r = Math.ceil(raio / this.celula);
    const ci = Math.floor((x + this.meio) / this.celula);
    const cj = Math.floor((z + this.meio) / this.celula);
    for (let dj = -r; dj <= r; dj++) {
      const j = cj + dj;
      if (j < 0 || j >= this.lado) continue;
      for (let di = -r; di <= r; di++) {
        const i = ci + di;
        if (i < 0 || i >= this.lado) continue;
        const c = j * this.lado + i;
        for (let p = this.inicio[c]; p < this.inicio[c + 1]; p++) {
          if (fn(this.itens[p]) === true) return;
        }
      }
    }
  }

  quantosNaCelula(x: number, z: number): number {
    return this.contagem[this.indiceCelula(x, z)];
  }
}
