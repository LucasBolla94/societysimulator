// Detalhes da interface que servem para tudo:
// - dicas flutuantes (qualquer elemento com data-dica="texto")
// - caixas que abrem/fecham clicando no título
// - painéis laterais que recolhem
// - cursor do mouse diferente para cada ferramenta

export function ativarDicas(): void {
  const dica = document.getElementById('dicaFlutuante')!;
  let alvo: HTMLElement | null = null;
  document.addEventListener('mouseover', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-dica]');
    if (el === alvo) return;
    alvo = el;
    if (!el) { dica.classList.add('escondido'); return; }
    dica.textContent = el.dataset.dica!;
    dica.classList.remove('escondido');
    const r = el.getBoundingClientRect();
    const d = dica.getBoundingClientRect();
    let x = r.left + r.width / 2 - d.width / 2;
    x = Math.max(6, Math.min(window.innerWidth - d.width - 6, x));
    // em cima do elemento; se não couber, embaixo
    let y = r.top - d.height - 8;
    if (y < 6) y = r.bottom + 8;
    dica.style.left = `${x}px`;
    dica.style.top = `${y}px`;
  });
  document.addEventListener('pointerdown', () => { dica.classList.add('escondido'); alvo = null; });
}

const CHAVE = 'society-sim-interface';
function lerEstado(): Record<string, boolean> {
  try { return JSON.parse(localStorage.getItem(CHAVE) || '{}'); } catch { return {}; }
}
function gravarEstado(s: Record<string, boolean>): void {
  try { localStorage.setItem(CHAVE, JSON.stringify(s)); } catch { /* sem armazenamento: tudo bem */ }
}

/** Caixas com título clicável e painéis laterais recolhíveis. Lembra o que ficou fechado. */
export function ativarRecolhiveis(): void {
  const estado = lerEstado();
  document.querySelectorAll<HTMLElement>('.caixa[data-caixa]').forEach((c) => {
    const k = 'caixa-' + c.dataset.caixa;
    if (estado[k]) c.classList.add('fechada');
    c.querySelector('.titulo-caixa')?.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('select, button, input')) return;
      c.classList.toggle('fechada');
      estado[k] = c.classList.contains('fechada');
      gravarEstado(estado);
    });
  });
  document.querySelectorAll<HTMLButtonElement>('.puxador').forEach((b) => {
    const lado = document.getElementById(b.dataset.lado!)!;
    const k = 'lado-' + b.dataset.lado;
    const esquerda = lado.classList.contains('esquerda');
    const marcar = () => { b.textContent = lado.classList.contains('recolhido') === esquerda ? '▶' : '◀'; };
    if (estado[k]) lado.classList.add('recolhido');
    marcar();
    b.addEventListener('click', () => {
      lado.classList.toggle('recolhido');
      estado[k] = lado.classList.contains('recolhido');
      gravarEstado(estado);
      marcar();
    });
  });
}

/** Cursor com o emoji da ferramenta (o ponto quente fica no meio). */
export function cursorEmoji(emoji: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="3" fill="white" stroke="black" stroke-width="1"/><text x="18" y="14" font-size="16">${emoji}</text></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") 16 16, crosshair`;
}
