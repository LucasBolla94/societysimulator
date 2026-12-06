// ============================================================
// COMPORTAMENTO: como cada pessoa decide e age.
//
// A cada 10 minutos de jogo, cada pessoa:
//   1. sente o corpo (fome, energia, saúde)
//   2. tem as emoções voltando ao normal aos poucos
//   3. DECIDE: dá uma nota para cada ação possível (Utility AI).
//      As notas dependem de necessidades + PERSONALIDADE + EMOÇÕES.
//   4. AGE (anda, come, conversa, rouba, briga, consola…)
//   5. Os acontecimentos mexem nas emoções dela e de quem está perto
//      → reações em cadeia (ver docs/03 e docs/16)
// ============================================================

import { limitar } from './aleatorio';
import { MINUTOS_POR_TICK, TICKS_POR_DIA } from './config';
import { contagiar, decairEmocoes, sentir } from './emocoes';
import type { Animal, Pessoa } from './entidades';
import { montarFrase, type Assunto } from './idiomas';
import type { Mundo } from './mundo';
import { procurarAnimalParaDomesticar, procurarAnimalSelvagem, tentarDomesticar, abaterAnimalProprio } from './animais';
import { agirObra, avaliarObra, capacidade, celeiroComComida, fogueiraPerto, nMoradores, usarCeleiro, usarEstoqueDoLar, CONHECIMENTOS } from './construcoes';
import { agirJuntar, agirTroca, avaliarEconomia, tentarComprar } from './economia';
import { assuntoCidade } from './vidaCidade';

const VEL_PESSOA = 0.3; // unidades por minuto
const RAIO_COMER = 1.6;
const DURACAO_FALA = 200; // minutos do jogo que o balão fica visível

// ------------------------------------------------------------
// Relações (afeto de -100 a 100). Cada pessoa guarda no máximo ~150 (número de Dunbar).
// ------------------------------------------------------------
export function relacao(p: Pessoa, id: number): number {
  return p.relacoes.get(id) ?? 0;
}
export function ajustarRelacao(p: Pessoa, id: number, delta: number): void {
  if (id === p.id || !id) return;
  p.relacoes.set(id, limitar((p.relacoes.get(id) ?? 0) + delta, -100, 100));
  if (p.relacoes.size > 160) {
    // esquece a relação mais fraca
    let pior = 0, menor = 1e9;
    for (const [k, v] of p.relacoes) if (Math.abs(v) < menor && k !== p.parceiroId && k !== p.maeId && k !== p.paiId) { menor = Math.abs(v); pior = k; }
    p.relacoes.delete(pior);
  }
}

/** Explica em palavras por que alguém fez algo (vai para as biografias e roteiros). */
export function textoMotivo(p: Pessoa, partes: string[]): string {
  return partes.map((k) => {
    if (k in p.emocoes) return `${k} ${Math.round(p.emocoes[k as keyof typeof p.emocoes])}`;
    if (k in p.p) return `${k} ${Math.round(p.p[k as keyof typeof p.p])}`;
    if (k === 'fome') return `fome ${Math.round(p.fome)}`;
    return k;
  }).join(', ');
}

// ============================================================
// ATUALIZAÇÃO DE CADA PESSOA (a cada tick)
// ============================================================
export function atualizarPessoa(m: Mundo, p: Pessoa): void {
  const c = m.cfg;
  const horas = MINUTOS_POR_TICK / 60;
  const idade = m.idadeAnos(p);
  const crianca = idade < 12;

  // ---- 1. corpo ----
  p.fome = Math.min(100, p.fome + (c.fomePorDia / TICKS_POR_DIA) * (crianca ? 0.6 : 1));
  if (p.estado === 'dormindo') p.energia = Math.min(100, p.energia + c.energiaRecuperadaPorHora * horas);
  else p.energia = Math.max(0, p.energia - c.energiaGastaPorHora * horas * (p.estado === 'cacando' || p.estado === 'brigando' ? 1.6 : 1));
  if (p.fome >= 100) p.saude -= 0.3;
  else if (p.energia <= 0) p.saude -= 0.08;
  else if (p.fome < 60) p.saude = Math.min(100, p.saude + 0.08);
  if (p.saude <= 0) { m.morrer(p, p.fome >= 100 ? 'fome' : 'cansaco'); return; }

  // ---- 2. emoções (1 vez por hora de jogo) ----
  if ((m.tick + p.id) % 6 === 0) {
    decairEmocoes(p.emocoes, p.p, 1, c.meiaVidaEmocoes);
    // frustração → agressão: fome prolongada gera raiva e tristeza
    if (p.fome > 75) { sentir(p.emocoes, p.p, 'raiva', 2.5); sentir(p.emocoes, p.p, 'tristeza', 1.2); }
    // solidão → tristeza
    if (p.social < 12) sentir(p.emocoes, p.p, 'tristeza', 1.2);
    // barriga cheia, saúde boa e companhia → contentamento
    if (p.fome < 30 && p.saude > 80 && p.social > 60) sentir(p.emocoes, p.p, 'felicidade', 1.2);
    // inveja: quem não tem nada e vê alguém com muitos animais fica com raiva (mais forte em quem tem pouca amabilidade)
    if ((m.tick + p.id) % 36 === 0 && p.p.amabilidade < 55 && idade >= 14 && (m.rebanhoDe.get(p.id) ?? 0) === 0) {
      const rico = procurarPessoa(m, p, 25, (o) => (m.rebanhoDe.get(o.id) ?? 0) >= 3);
      if (rico) { sentir(p.emocoes, p.p, 'raiva', 5 * (1 - p.p.amabilidade / 100)); ajustarRelacao(p, rico.id, -2); }
    }
    // novidade: animais grandes por perto despertam curiosidade (e medo nos mais ansiosos)
    let animalPerto = false;
    if (p.fome < 50 && (m.tick + p.id) % 18 === 0) m.gradeAnimais.vizinhos(p.x, p.z, 22, (k) => { const a = m.animais[k]; if (a && a.vivo && !a.donoId) { animalPerto = true; return true; } });
    if (animalPerto) {
      sentir(p.emocoes, p.p, 'curiosidade', 10);
      if (p.p.instabilidade > 70) sentir(p.emocoes, p.p, 'medo', 1.5);
    }
  }

  // comer o que carrega, se estiver com fome
  if (p.comida > 0 && p.fome > 45) {
    p.comida--;
    p.fome = Math.max(0, p.fome - c.saciedadeFruta);
  }

  // ---- 3. decidir ----
  p.timer--;
  if (p.timer <= 0) decidir(m, p, idade);

  // ---- 4. agir ----
  switch (p.estado) {
    case 'dormindo':
      if (p.emCasa) {
        // dormir em casa descansa mais e acalma… a não ser que a casa esteja apertada demais
        const lar = m.construcoes.get(p.larId);
        const apertado = !!lar && nMoradores(m, lar.id) > capacidade(lar);
        p.energia = Math.min(100, p.energia + c.energiaRecuperadaPorHora * horas * (apertado ? 0.15 : 0.4));
        if ((m.tick + p.id) % 6 === 0) {
          p.emocoes.medo *= 0.9;
          if (apertado) { sentir(p.emocoes, p.p, 'raiva', 1.2); sentir(p.emocoes, p.p, 'tristeza', 0.6); }
          else sentir(p.emocoes, p.p, 'felicidade', 0.4);
        }
      }
      if (p.energia >= 100 || (!m.ehNoite && p.energia > 75)) { p.estado = 'vagando'; p.timer = 0; p.emCasa = false; }
      break;
    case 'indo-casa': {
      const chegou = mover(m, p, VEL_PESSOA * p.genVelocidade);
      if (!chegou && (p.x - p.alvoX) ** 2 + (p.z - p.alvoZ) ** 2 > 4) break;
      if (p.tarefa === 'celeiro') { usarCeleiro(m, p); p.estado = 'vagando'; p.timer = 0; p.tarefa = ''; break; }
      usarEstoqueDoLar(m, p);
      if (p.tarefa === 'dormir') { p.estado = 'dormindo'; p.emCasa = true; } else { p.estado = 'vagando'; p.timer = 0; }
      p.tarefa = '';
      break;
    }
    case 'construindo': agirObra(m, p, VEL_PESSOA * p.genVelocidade); break;
    case 'juntando': agirJuntar(m, p, VEL_PESSOA * p.genVelocidade); break;
    case 'trocando': agirTroca(m, p, VEL_PESSOA * p.genVelocidade); break;
    case 'indo-comer':
    case 'comendo': agirComer(m, p); break;
    case 'cacando': agirCacar(m, p); break;
    case 'domesticando': agirDomesticar(m, p); break;
    case 'roubando': agirRoubar(m, p); break;
    case 'brigando': agirBrigar(m, p); break;
    case 'consolando': agirConsolar(m, p); break;
    case 'seguindo-mae': {
      const mae = m.porId.get(p.maeId);
      if (mae) { p.alvoX = mae.x + 2; p.alvoZ = mae.z + 1; }
      mover(m, p, VEL_PESSOA * p.genVelocidade);
      break;
    }
    case 'com-medo': mover(m, p, VEL_PESSOA * p.genVelocidade * 1.4); break;
    case 'isolado': mover(m, p, VEL_PESSOA * p.genVelocidade * 0.4); break;
    case 'pastoreando':
      if (mover(m, p, VEL_PESSOA * p.genVelocidade * 0.8)) { p.estado = 'vagando'; p.timer = 6; sentir(p.emocoes, p.p, 'felicidade', 2); }
      break;
    default: mover(m, p, VEL_PESSOA * p.genVelocidade * 0.7);
  }

  // ---- 5. vida social (a cada 2 horas) ----
  if ((m.tick + p.id) % 12 === 0 && p.estado !== 'dormindo') vidaSocial(m, p, idade);
  if (p.fala && p.fala.ate < m.minuto) p.fala = null;
}

// ============================================================
// DECIDIR: a ação com a maior nota vence.
// ============================================================
function decidir(m: Mundo, p: Pessoa, idade: number): void {
  const t = p.p, e = p.emocoes, c = m.cfg;
  p.timer = 4 + m.rng.inteiro(0, 4);
  if (p.estado === 'dormindo') return;
  const ocupado = p.estado === 'indo-comer' || p.estado === 'comendo' || p.estado === 'cacando' || p.estado === 'domesticando' ||
    p.estado === 'roubando' || p.estado === 'brigando' || p.estado === 'consolando' || p.estado === 'construindo' || p.estado === 'indo-casa' ||
    p.estado === 'juntando' || p.estado === 'trocando';
  const adulto = idade >= 12;

  // --- notas básicas (necessidades × personalidade × emoções) ---
  const noite = m.ehNoite;
  const notaDormir = (100 - p.energia) * (noite ? 1.6 : 0.5) + e.tristeza * 0.25 + (p.energia < 12 ? 200 : 0);
  // fome alta passa na frente de tudo (necessidades básicas primeiro, como na hierarquia de Maslow)
  const notaComer = p.fome * (p.fome > 70 ? 1.8 : 1.3) - (p.comida > 0 ? 25 : 0);
  const notaSocial = (100 - p.social) * (0.3 + t.extroversao / 100) * (1 + e.felicidade / 200 + e.amor / 200) * Math.max(0.15, 1 - p.fome / 110);
  // curiosidade e alegria ampliam a exploração (broaden-and-build); medo e tristeza encolhem
  const notaExplorar = (18 + t.abertura / 6) * Math.max(0.2, 1 + e.curiosidade / 60 + e.felicidade / 250 - e.medo / 90 - e.tristeza / 120);
  // medo: busca a segurança do grupo
  const notaMedo = e.medo > 50 ? e.medo * 0.9 : 0;
  // tristeza forte: recolhe-se (introvertidos mais)
  const notaIsolar = e.tristeza > 60 ? e.tristeza * 0.7 * (1.2 - t.extroversao / 100) : 0;
  // cuidar do rebanho (gente responsável cuida mais)
  const temRebanho = (m.rebanhoDe.get(p.id) ?? 0) > 0 && p.curralX > -1e8;
  const longeDoCurral = temRebanho && (p.x - p.curralX) ** 2 + (p.z - p.curralZ) ** 2 > 30 * 30;
  const notaPastorear = longeDoCurral ? 30 + t.responsabilidade / 2.5 : 0;

  // --- ações sociais e conflitos (só calcula quando faz sentido, para não pesar) ---
  let notaRoubar = 0, alvoRoubo = 0;
  if (adulto && c.permitirRoubos && ((p.fome > 55 && p.comida === 0) || (e.raiva > 30 && t.amabilidade < 40 && t.responsabilidade < 50))) {
    // ladrão por necessidade (fome) ou por inveja/ganância (raiva, pouca amabilidade e pouca responsabilidade), sem muito medo
    const necessidade = p.comida === 0 ? p.fome * 0.9 * (1 + e.raiva / 60) : 0;
    const ganancia = e.raiva * 1.1 * (1 - t.responsabilidade / 100);
    const base = Math.max(necessidade, ganancia) * (1 - t.amabilidade / 110) * (1 - t.responsabilidade / 170) * (1 - e.medo / 150) * c.tendenciaRoubo;
    if (base > 25) {
      const alvo = procurarVitima(m, p);
      if (alvo) { notaRoubar = base * (1 - Math.max(0, relacao(p, alvo.id)) / 60); alvoRoubo = alvo.id; }
    }
  }
  let notaBrigar = 0, alvoBriga = 0;
  if (adulto && c.permitirBrigas && e.raiva > 50 && m.minuto - p.ultimaBriga > 5 * 1440) {
    const inimigo = procurarPessoa(m, p, 30, (o) => relacao(p, o.id) < -35);
    if (inimigo) {
      notaBrigar = e.raiva * (1 - t.amabilidade / 120) * (0.6 + t.instabilidade / 100) * (1 - e.medo / 120) * 1.1;
      alvoBriga = inimigo.id;
    }
  }
  let notaConsolar = 0, alvoConsolo = 0;
  if (adulto && t.amabilidade > 45 && !ocupado && (m.tick + p.id) % 4 === 0) {
    const triste = procurarPessoa(m, p, 25, (o) => o.emocoes.tristeza > 55 && relacao(p, o.id) > 15);
    if (triste) { notaConsolar = t.amabilidade / 2 + e.amor / 3 + relacao(p, triste.id) / 4; alvoConsolo = triste.id; }
  }
  let notaDomesticar = 0;
  let animalAlvo: Animal | null = null;
  if (adulto && p.fome < 55 && !ocupado && (m.tick + p.id) % 3 === 0) {
    const sabe = p.conhece.has('domesticacao');
    // sem saber, só os muito curiosos tentam; sabendo, os responsáveis aumentam o rebanho
    const base = sabe ? 20 + t.responsabilidade / 3 + e.curiosidade / 5 - (m.rebanhoDe.get(p.id) ?? 0) * 2
      : ((e.curiosidade - 45) * 1.5 + (t.abertura - 50) / 2) * c.facilidadeDomesticacao; // só quem está MUITO curioso tenta algo que ninguém sabe fazer
    if (base > 15) {
      animalAlvo = procurarAnimalParaDomesticar(m, p, sabe);
      if (animalAlvo) notaDomesticar = base * 2.5;
    }
  }

  // obras: construir o lar, melhorar a casa, ajudar o grupo (calcula de vez em quando, para não pesar)
  let obra: { nota: number; acao: () => void } | null = null;
  if (adulto && (p.obraId || (m.tick + p.id) % 3 === 0)) obra = avaliarObra(m, p, idade);
  // economia: juntar coisas para guardar, catar conchas (de vez em quando)
  const eco = adulto && !ocupado && (m.tick + p.id) % 4 === 1 ? avaliarEconomia(m, p, idade) : null;
  // à noite, quem tem fogueira perto vai conversar em volta dela
  const hora = m.hora;
  const fog = hora >= 18 && hora < 22.5 && notaSocial > 10 ? fogueiraPerto(m, p, 70) : undefined;

  let escolha = 'explorar', melhor = notaExplorar;
  const considerar = (k: string, v: number) => { if (v > melhor) { melhor = v; escolha = k; } };
  considerar('dormir', notaDormir > 40 ? notaDormir : 0);
  considerar('comer', p.fome > 25 ? notaComer : 0);
  considerar('social', notaSocial);
  considerar('medo', notaMedo);
  considerar('isolar', notaIsolar);
  considerar('pastorear', notaPastorear);
  considerar('roubar', notaRoubar);
  considerar('brigar', notaBrigar);
  considerar('consolar', notaConsolar);
  considerar('domesticar', notaDomesticar);
  considerar('obra', obra ? obra.nota : 0);
  considerar('economia', eco ? eco.nota : 0);
  if (fog) considerar('fogueira', notaSocial + 25);
  // crianças pequenas seguem a mãe (a não ser que precisem comer ou dormir)
  if (idade < 6 && m.porId.has(p.maeId) && escolha !== 'comer' && escolha !== 'dormir') {
    if (!ocupado) p.estado = 'seguindo-mae';
    return;
  }

  // já está no meio de algo? só troca se a nova ação for bem mais urgente (sono, briga, medo, fome forte)
  if (ocupado && escolha !== 'dormir' && escolha !== 'brigar' && escolha !== 'medo' && !(escolha === 'comer' && p.fome > 60 && (p.estado === 'construindo' || p.estado === 'juntando'))) return;
  if (p.estado === 'indo-casa' && escolha === 'dormir') return;

  switch (escolha) {
    case 'dormir': {
      // vai dormir em casa, se tiver uma não muito longe
      const lar = p.larId ? m.construcoes.get(p.larId) : undefined;
      if (lar && lar.pronta && (lar.x - p.x) ** 2 + (lar.z - p.z) ** 2 < 150 * 150 && p.energia > 8) {
        p.estado = 'indo-casa'; p.tarefa = 'dormir'; p.alvoX = lar.x; p.alvoZ = lar.z; p.timer = 30;
      } else p.estado = 'dormindo';
      return;
    }
    case 'obra': obra!.acao(); return;
    case 'economia': eco!.acao(); return;
    case 'fogueira': {
      const ang = m.rng.entre(0, Math.PI * 2), r = m.rng.entre(2.5, 4.5);
      p.alvoX = fog!.x + Math.cos(ang) * r; p.alvoZ = fog!.z + Math.sin(ang) * r;
      p.estado = 'socializando'; p.timer = 10;
      return;
    }
    case 'comer': {
      if (p.estado === 'indo-comer' || p.estado === 'comendo' || p.estado === 'cacando') return;
      // comida guardada em casa (a família divide) ou no celeiro do grupo
      const lar = p.larId ? m.construcoes.get(p.larId) : undefined;
      if (lar && lar.pronta && lar.estoque >= 1 && (lar.x - p.x) ** 2 + (lar.z - p.z) ** 2 < 60 * 60) {
        p.estado = 'indo-casa'; p.tarefa = 'comer'; p.alvoX = lar.x; p.alvoZ = lar.z; p.timer = 20; return;
      }
      const cel = p.fome > 55 ? celeiroComComida(m, p) : undefined;
      if (cel) { p.estado = 'indo-casa'; p.tarefa = 'celeiro'; p.alvoX = cel.x; p.alvoZ = cel.z; p.timer = 20; return; }
      // quem sabe negociar pode comprar comida de um vizinho que tem sobrando
      if (p.fome > 55 && p.comida < 1 && tentarComprar(m, p, 'comida', 3)) return;
      if (procurarArbusto(m, p)) { p.estado = 'indo-comer'; return; }
      if (p.fome > 70 && abaterAnimalProprio(m, p)) return;
      if (p.fome > 50) {
        const presa = procurarAnimalSelvagem(m, p, 40);
        if (presa) { p.alvoAnimal = presa; p.estado = 'cacando'; return; }
      }
      if (p.fome > 70 && procurarArbusto(m, p, 160)) { p.estado = 'indo-comer'; return; }
      if (p.lugarComidaX > -1e8 && (p.lugarComidaX - p.x) ** 2 + (p.lugarComidaZ - p.z) ** 2 > 100) {
        p.alvoX = p.lugarComidaX; p.alvoZ = p.lugarComidaZ; p.estado = 'vagando'; p.timer = 12; return;
      }
      vagar(m, p, 50 + t.abertura);
      return;
    }
    case 'roubar': p.estado = 'roubando'; p.alvoPessoaId = alvoRoubo; p.timer = 30; return;
    case 'brigar': p.estado = 'brigando'; p.alvoPessoaId = alvoBriga; p.timer = 30; return;
    case 'consolar': p.estado = 'consolando'; p.alvoPessoaId = alvoConsolo; p.timer = 20; return;
    case 'domesticar': p.estado = 'domesticando'; p.alvoAnimal = animalAlvo; p.timer = 40; return;
    case 'pastorear':
      p.estado = 'pastoreando';
      p.alvoX = p.curralX + m.rng.entre(-4, 4); p.alvoZ = p.curralZ + m.rng.entre(-4, 4);
      return;
    case 'medo': {
      // vai para perto do grupo (média de quem está por perto)
      let sx = 0, sz = 0, n = 0;
      m.gradePessoas.vizinhos(p.x, p.z, 40, (k) => { const o = m.pessoas[k]; if (o !== p) { sx += o.x; sz += o.z; n++; } if (n > 12) return true; });
      if (n > 0) { p.alvoX = sx / n; p.alvoZ = sz / n; } else vagar(m, p, 20);
      p.estado = 'com-medo';
      return;
    }
    case 'isolar': p.estado = 'isolado'; vagar(m, p, 6); return;
  }

  if (escolha === 'social') {
    const par = m.porId.get(p.parceiroId);
    const amigo = par && m.rng.chance(0.5) ? par : procurarPessoa(m, p, 40, (o) => relacao(p, o.id) > 20);
    if (amigo) { p.alvoX = amigo.x + 1.5; p.alvoZ = amigo.z; } else vagar(m, p, 10);
    p.estado = 'socializando';
    return;
  }
  // explorar / passear: quem tem rebanho fica perto dele; quem tem par, perto do par
  p.estado = 'vagando';
  const par = m.porId.get(p.parceiroId);
  if (temRebanho && m.rng.chance(0.35)) { p.alvoX = p.curralX + m.rng.entre(-10, 10); p.alvoZ = p.curralZ + m.rng.entre(-10, 10); }
  else if (par && m.rng.chance(0.4)) { p.alvoX = par.x + m.rng.entre(-4, 4); p.alvoZ = par.z + m.rng.entre(-4, 4); }
  else vagar(m, p, (12 + t.abertura / 3) * (1 + p.emocoes.curiosidade / 80));
}

// ============================================================
// AÇÕES
// ============================================================
function agirComer(m: Mundo, p: Pessoa): void {
  const k = p.alvoArbusto;
  if (k < 0 || m.arbustoFrutos[k] < 1) {
    // alguém comeu antes: com fome, dá raiva de quem está comendo ali (principalmente se for de outro povo)
    if (k >= 0 && p.fome > 55 && (p.x - m.arbustoX[k]) ** 2 + (p.z - m.arbustoZ[k]) ** 2 < 30) {
      const rival = procurarPessoa(m, p, 5, (o) => o.estado === 'comendo');
      if (rival) {
        const estranho = rival.grupoId !== p.grupoId ? 2 : 1;
        sentir(p.emocoes, p.p, 'raiva', 4 * estranho);
        ajustarRelacao(p, rival.id, -4 * estranho);
      }
    }
    if (!procurarArbusto(m, p)) { p.estado = 'vagando'; p.timer = 0; }
    return;
  }
  const chegou = mover(m, p, VEL_PESSOA * p.genVelocidade);
  if (!chegou && (p.x - p.alvoX) ** 2 + (p.z - p.alvoZ) ** 2 > RAIO_COMER * RAIO_COMER) return;
  p.estado = 'comendo';
  p.lugarComidaX = m.arbustoX[k];
  p.lugarComidaZ = m.arbustoZ[k];
  const fomeAntes = p.fome;
  for (let i = 0; i < 2 && m.arbustoFrutos[k] >= 1 && p.fome > 12; i++) {
    m.arbustoFrutos[k] -= 1;
    p.fome = Math.max(0, p.fome - m.cfg.saciedadeFruta);
  }
  if (fomeAntes > 60 && p.fome < fomeAntes) sentir(p.emocoes, p.p, 'felicidade', 3);
  if (p.fome <= 12 || m.arbustoFrutos[k] < 1) {
    const guardar = Math.floor(p.p.responsabilidade / 25);
    while (p.comida < guardar && m.arbustoFrutos[k] >= 1) { m.arbustoFrutos[k] -= 1; p.comida++; }
    p.estado = 'vagando';
    p.timer = 0;
    p.alvoArbusto = -1;
  }
}

function agirCacar(m: Mundo, p: Pessoa): void {
  const a = p.alvoAnimal;
  if (!a || !a.vivo || a.donoId) { p.estado = 'vagando'; p.timer = 0; p.alvoAnimal = null; return; }
  p.alvoX = a.x; p.alvoZ = a.z;
  mover(m, p, VEL_PESSOA * p.genVelocidade * 1.25);
  if ((p.x - a.x) ** 2 + (p.z - a.z) ** 2 < 4 && m.rng.chance(a.especie === 'ovelha' ? 0.18 : 0.1)) {
    a.vivo = false;
    p.fome = Math.max(0, p.fome - m.cfg.saciedadeCarne);
    p.comida += a.especie === 'vaca' ? 4 : 2; // sobra carne para levar
    p.carga.couro = Math.min(12, p.carga.couro + (a.especie === 'vaca' ? 3 : 1.5)); // e o couro
    sentir(p.emocoes, p.p, 'felicidade', 10);
    p.estado = p.obraId ? 'construindo' : 'vagando'; p.timer = p.obraId ? 20 : 0; p.alvoAnimal = null;
    m.marco('primeira-caca', `${p.nome} caçou ${a.especie === 'vaca' ? 'uma vaca' : 'uma ovelha'} selvagem pela primeira vez na história.`, [p.id]);
  }
}

function agirDomesticar(m: Mundo, p: Pessoa): void {
  const a = p.alvoAnimal;
  if (!a || !a.vivo || (a.donoId && a.donoId !== p.id)) { p.estado = 'vagando'; p.timer = 0; p.alvoAnimal = null; return; }
  p.alvoX = a.x; p.alvoZ = a.z;
  mover(m, p, VEL_PESSOA * p.genVelocidade * 0.8);
  if ((p.x - a.x) ** 2 + (p.z - a.z) ** 2 < 64) tentarDomesticar(m, p, a);
  else if ((p.x - a.x) ** 2 + (p.z - a.z) ** 2 > 45 * 45) {
    // o animal fugiu: frustração
    sentir(p.emocoes, p.p, 'raiva', 4);
    p.estado = 'vagando'; p.timer = 0; p.alvoAnimal = null;
  }
}

function agirRoubar(m: Mundo, p: Pessoa): void {
  const v = m.porId.get(p.alvoPessoaId);
  if (!v || p.timer <= 1) { p.estado = 'vagando'; p.timer = 0; return; }
  p.alvoX = v.x; p.alvoZ = v.z;
  mover(m, p, VEL_PESSOA * p.genVelocidade);
  if ((p.x - v.x) ** 2 + (p.z - v.z) ** 2 > 4) return;
  roubar(m, p, v);
  p.estado = 'vagando'; p.timer = 2;
}

function agirBrigar(m: Mundo, p: Pessoa): void {
  const v = m.porId.get(p.alvoPessoaId);
  if (!v || p.timer <= 1 || p.emocoes.raiva < 25) { p.estado = 'vagando'; p.timer = 0; return; }
  p.alvoX = v.x; p.alvoZ = v.z;
  mover(m, p, VEL_PESSOA * p.genVelocidade * 1.2);
  if ((p.x - v.x) ** 2 + (p.z - v.z) ** 2 > 4) return;
  brigar(m, p, v);
  p.estado = 'vagando'; p.timer = 3;
}

function agirConsolar(m: Mundo, p: Pessoa): void {
  const v = m.porId.get(p.alvoPessoaId);
  if (!v || p.timer <= 1) { p.estado = 'vagando'; p.timer = 0; return; }
  p.alvoX = v.x + 1.2; p.alvoZ = v.z;
  mover(m, p, VEL_PESSOA * p.genVelocidade);
  if ((p.x - v.x) ** 2 + (p.z - v.z) ** 2 > 6) return;
  // consolo: a tristeza do outro diminui, e ajudar faz bem para quem ajuda
  const afeto = relacao(v, p.id);
  v.emocoes.tristeza = Math.max(0, v.emocoes.tristeza - (15 + Math.max(0, afeto) / 5));
  sentir(v.emocoes, v.p, 'felicidade', 6);
  sentir(p.emocoes, p.p, 'felicidade', 4);
  ajustarRelacao(v, p.id, 10);
  ajustarRelacao(p, v.id, 6);
  falar(m, p, v, 'consolar');
  m.registrar('consolo', `${p.nome} consolou ${v.nome}, que estava triste.`, [p.id, v.id], 1, textoMotivo(p, ['amabilidade']));
  p.estado = 'vagando'; p.timer = 2;
}

// ============================================================
// ROUBO e BRIGA: as duas grandes fontes de reações em cadeia
// ============================================================
function roubar(m: Mundo, ladrao: Pessoa, vitima: Pessoa): void {
  let levou = '';
  if (vitima.comida >= 1) {
    const q = Math.min(Math.floor(vitima.comida), 2 + m.rng.inteiro(0, 2));
    vitima.comida -= q;
    ladrao.comida += q;
    levou = `${q} porç${q > 1 ? 'ões' : 'ão'} de comida`;
  } else {
    // rouba um animal do rebanho da vítima
    const animal = m.animais.find((a) => a.vivo && a.donoId === vitima.id && (a.x - ladrao.x) ** 2 + (a.z - ladrao.z) ** 2 < 40 * 40);
    if (!animal) return;
    if (ladrao.conhece.has('domesticacao')) {
      animal.donoId = ladrao.id;
      if (ladrao.curralX < -1e8) { ladrao.curralX = ladrao.x; ladrao.curralZ = ladrao.z; }
      levou = animal.especie === 'vaca' ? 'uma vaca' : 'uma ovelha';
    } else {
      animal.vivo = false;
      ladrao.comida += 4;
      ladrao.fome = Math.max(0, ladrao.fome - m.cfg.saciedadeCarne);
      levou = `${animal.especie === 'vaca' ? 'uma vaca' : 'uma ovelha'} (e comeu)`;
    }
  }
  m.roubosHoje++;
  m.totalRoubos++;
  sentir(ladrao.emocoes, ladrao.p, 'medo', 15);
  // quem tem amabilidade alta sente culpa (tristeza)
  sentir(ladrao.emocoes, ladrao.p, 'tristeza', ladrao.p.amabilidade / 10);

  // foi visto? a vítima perto e testemunhas aumentam a chance
  let testemunhas: Pessoa[] = [];
  m.gradePessoas.vizinhos(ladrao.x, ladrao.z, 12, (k) => { const o = m.pessoas[k]; if (o !== ladrao && o !== vitima && o.estado !== 'dormindo') testemunhas.push(o); if (testemunhas.length > 8) return true; });
  const vitimaViu = vitima.estado !== 'dormindo' && m.rng.chance(0.7);
  const motivo = textoMotivo(ladrao, ['fome', 'raiva', 'amabilidade']);
  if (!vitimaViu && testemunhas.length === 0) {
    m.registrar('roubo-secreto', `${ladrao.nome} roubou ${levou} de ${vitima.nome} sem ninguém ver.`, [ladrao.id], 2, motivo);
    m.marco('primeiro-roubo', `${ladrao.nome} cometeu o primeiro roubo da história: levou ${levou} de ${vitima.nome}.`, [ladrao.id, vitima.id]);
    return;
  }
  for (const w of testemunhas) { ajustarRelacao(w, ladrao.id, -15); sentir(w.emocoes, w.p, 'raiva', 8); sentir(w.emocoes, w.p, 'medo', 5); }
  if (testemunhas.length) testemunhas = testemunhas.slice(0, 3);
  // a vítima descobre (na hora ou pelos outros)
  sentir(vitima.emocoes, vitima.p, 'raiva', 60);
  sentir(vitima.emocoes, vitima.p, 'tristeza', 10);
  ajustarRelacao(vitima, ladrao.id, -45);
  m.registrar('roubo', `${ladrao.nome} roubou ${levou} de ${vitima.nome}.`, [ladrao.id, vitima.id, ...testemunhas.map((w) => w.id)], 2, motivo);
  m.marco('primeiro-roubo', `${ladrao.nome} cometeu o primeiro roubo da história: levou ${levou} de ${vitima.nome}.`, [ladrao.id, vitima.id]);

  // REAÇÃO DA VÍTIMA: depende das emoções + personalidade
  const e = vitima.emocoes, t = vitima.p;
  const nConfrontar = m.cfg.permitirBrigas ? e.raiva * (1 - t.amabilidade / 100) * (0.5 + t.instabilidade / 100) * (1 - e.medo / 150) : 0;
  const nContar = 25 + t.extroversao / 2.5 + t.responsabilidade / 4;
  const nPerdoar = t.amabilidade * 0.7 + Math.max(0, relacao(vitima, ladrao.id) + 45) / 3 - e.raiva / 4;
  if (nConfrontar >= nContar && nConfrontar >= nPerdoar) {
    vitima.estado = 'brigando'; vitima.alvoPessoaId = ladrao.id; vitima.timer = 30;
    falar(m, vitima, ladrao, 'briga');
    m.registrar('reacao', `${vitima.nome} partiu para cima de ${ladrao.nome} para tirar satisfação.`, [vitima.id, ladrao.id], 2, textoMotivo(vitima, ['raiva', 'amabilidade', 'instabilidade']));
  } else if (nContar >= nPerdoar) {
    vitima.queixaId = ladrao.id;
    m.registrar('reacao', `${vitima.nome} decidiu contar a todos o que ${ladrao.nome} fez.`, [vitima.id, ladrao.id], 1, textoMotivo(vitima, ['extroversao', 'responsabilidade']));
  } else {
    ajustarRelacao(vitima, ladrao.id, 25);
    e.raiva = Math.max(0, e.raiva - 25);
    m.registrar('perdao', `${vitima.nome} perdoou ${ladrao.nome} pelo roubo.`, [vitima.id, ladrao.id], 2, textoMotivo(vitima, ['amabilidade']));
  }
}

function forca(m: Mundo, p: Pessoa): number {
  const idade = m.idadeAnos(p);
  const fIdade = idade < 14 ? 0.35 : idade < 18 ? 0.8 : idade < 50 ? 1 : idade < 65 ? 0.75 : 0.5;
  return (Math.max(10, p.saude) / 100) * fIdade * p.genVelocidade * (p.sexo === 'M' ? 1.1 : 0.95) * (0.75 + m.rng.num() * 0.5) * (1 + p.emocoes.raiva / 250);
}

function brigar(m: Mundo, a: Pessoa, b: Pessoa): void {
  // quem é atacado e tem muito medo pode fugir
  if (b.emocoes.medo > 60 && m.rng.chance(0.5)) {
    b.estado = 'com-medo'; b.alvoX = b.x + (b.x - a.x) * 4; b.alvoZ = b.z + (b.z - a.z) * 4; b.timer = 6;
    ajustarRelacao(b, a.id, -20);
    m.registrar('fuga', `${b.nome} fugiu de ${a.nome}, que queria brigar.`, [a.id, b.id], 1, textoMotivo(b, ['medo']));
    return;
  }
  m.brigasHoje++;
  m.totalBrigas++;
  a.ultimaBriga = m.minuto; b.ultimaBriga = m.minuto;
  const fa = forca(m, a), fb = forca(m, b);
  const [venc, perd] = fa >= fb ? [a, b] : [b, a];
  const dano = 10 + m.rng.num() * 20;
  // matar numa briga é raro: só com raiva extrema e quase nenhuma amabilidade
  const letal = venc.emocoes.raiva > 85 && venc.p.amabilidade < 25 && m.rng.chance(0.15);
  perd.saude = letal ? perd.saude - dano * 3 : Math.max(5, perd.saude - dano);
  sentir(perd.emocoes, perd.p, 'medo', 35);
  sentir(perd.emocoes, perd.p, 'raiva', 20);
  sentir(perd.emocoes, perd.p, 'tristeza', 12);
  venc.emocoes.raiva = Math.max(0, venc.emocoes.raiva - 30); // descarga da raiva
  ajustarRelacao(a, b.id, -40);
  ajustarRelacao(b, a.id, -40);
  falar(m, a, b, 'briga');

  // testemunhas ficam com medo e contra quem começou
  m.gradePessoas.vizinhos(a.x, a.z, 14, (k) => {
    const w = m.pessoas[k];
    if (w === a || w === b) return;
    sentir(w.emocoes, w.p, 'medo', 18);
    ajustarRelacao(w, a.id, -10);
  });
  // a família de quem perdeu fica com raiva de quem venceu → rixas entre famílias
  for (const fid of [perd.parceiroId, perd.maeId, perd.paiId]) {
    const f = m.porId.get(fid);
    if (f && (f.x - perd.x) ** 2 + (f.z - perd.z) ** 2 < 80 * 80) { ajustarRelacao(f, venc.id, -25); sentir(f.emocoes, f.p, 'raiva', 20); }
  }
  for (const o of m.pessoas) if ((o.maeId === perd.id || o.paiId === perd.id) && m.idadeAnos(o) > 12) ajustarRelacao(o, venc.id, -25);

  const motivo = textoMotivo(a, ['raiva', 'amabilidade', 'instabilidade']);
  if (perd.saude <= 0) {
    m.registrar('assassinato', `${venc.nome} matou ${perd.nome} numa briga.`, [venc.id, perd.id], 3, motivo);
    m.morrer(perd, 'violencia', venc.id);
    sentir(venc.emocoes, venc.p, 'medo', 30);
    sentir(venc.emocoes, venc.p, 'tristeza', venc.p.amabilidade / 4);
  } else {
    m.registrar('briga', `${a.nome} brigou com ${b.nome}; ${venc.nome} levou a melhor.`, [a.id, b.id], 2, motivo);
    m.marco('primeira-briga', `${a.nome} e ${b.nome} tiveram a primeira briga da história.`, [a.id, b.id]);
  }
}

// ============================================================
// VIDA SOCIAL: conversas, idioma, fofoca, ensino, namoro, contágio emocional
// ============================================================
function vidaSocial(m: Mundo, p: Pessoa, idade: number): void {
  const raio = 10;
  let perto = 0;
  let melhor: Pessoa | undefined, melhorAfeto = -1e9;
  m.gradePessoas.vizinhos(p.x, p.z, raio, (k) => {
    const o = m.pessoas[k];
    if (o === p || o.estado === 'dormindo') return;
    if ((o.x - p.x) ** 2 + (o.z - p.z) ** 2 > raio * raio) return;
    perto++;
    const af = relacao(p, o.id) + m.rng.num() * 20;
    if (af > melhorAfeto) { melhorAfeto = af; melhor = o; }
    if (perto > 14) return true;
  });
  const precisa = 1 + p.p.extroversao / 25;
  p.social = limitar(p.social + (perto >= precisa ? 12 : -3 * (0.5 + p.p.extroversao / 100)), 0, 100);
  if (!melhor || idade < 3) return;
  // nem toda hora há conversa: extrovertidos e felizes falam mais
  if (!m.rng.chance(0.35 + p.p.extroversao / 250 + p.emocoes.felicidade / 400)) return;
  conversar(m, p, melhor, idade);
}

export function conversar(m: Mundo, a: Pessoa, b: Pessoa, idadeA: number): void {
  // escolhe o idioma que os dois mais entendem
  let lingua = 0, entende = 0;
  for (const k in a.fluencia) {
    const id = Number(k);
    const nivel = Math.min(a.fluencia[id], b.fluencia[id] ?? 0);
    if (nivel > entende) { entende = nivel; lingua = id; }
  }
  const idi = m.idiomas.get(lingua) ?? m.idiomas.get(a.idiomaNativo);
  const aprender = (o: Pessoa, de: number) => {
    const antes = o.fluencia[de] ?? 0;
    const idade = m.idadeAnos(o);
    // aprender um idioma leva meses de convivência (crianças aprendem bem mais rápido)
    const ganho = 0.25 * (0.4 + o.p.abertura / 80) * (0.6 + o.emocoes.curiosidade / 80) * (idade < 12 ? 4 : idade > 40 ? 0.6 : 1);
    o.fluencia[de] = Math.min(100, antes + ganho);
    // passou de 60%: já consegue conversar de verdade nesse idioma (registra uma vez só)
    if (antes < 60 && o.fluencia[de] >= 60 && de !== o.idiomaNativo && m.idadeAnos(o) > 6) {
      const idi = m.idiomas.get(de);
      if (idi) {
        m.registrar('idioma', `${o.nome} aprendeu a falar ${idi.nome}.`, [o.id], 2, textoMotivo(o, ['abertura', 'curiosidade']));
        if (!m.cidade) m.marco(`bilingue-${de}`, `${o.nome} foi a primeira pessoa de fora a aprender ${idi.nome}.`, [o.id]);
      }
    }
  };
  a.social = Math.min(100, a.social + 6); b.social = Math.min(100, b.social + 6);

  if (entende < 35 || !idi) {
    // não se entendem: curiosidade (e um pouco de medo nos mais ansiosos), mas aprendem um pouco
    aprender(b, a.idiomaNativo); aprender(a, b.idiomaNativo);
    sentir(a.emocoes, a.p, 'curiosidade', 6); sentir(b.emocoes, b.p, 'curiosidade', 6);
    if (b.p.instabilidade > 60) sentir(b.emocoes, b.p, 'medo', 4);
    ajustarRelacao(a, b.id, 1); ajustarRelacao(b, a.id, 1);
    const nativo = m.idiomas.get(a.idiomaNativo);
    a.fala = { texto: nativo ? montarFrase(m.rng, nativo, 'cumprimento').texto : '???', traducao: '(não se entendem)', ate: m.minuto + DURACAO_FALA, falhou: true };
    b.fala = { texto: '???', traducao: '(não entendeu)', ate: m.minuto + DURACAO_FALA, falhou: true };
    if (a.grupoId !== b.grupoId && !m.cidade) {
      const chave = `encontro-${Math.min(a.grupoId, b.grupoId)}-${Math.max(a.grupoId, b.grupoId)}`;
      if (!m.marcos.has(chave)) {
        m.marcos.add(chave); // cada par de povos só uma vez
        const na = m.idiomas.get(a.idiomaNativo)?.nome ?? '?', nb = m.idiomas.get(b.idiomaNativo)?.nome ?? '?';
        m.marco('primeiro-encontro', `Primeiro encontro entre povos diferentes: ${a.nome} (fala ${na}) e ${b.nome} (fala ${nb}) tentaram conversar, mas não se entenderam.`, [a.id, b.id]);
        m.registrar('encontro', `${a.nome} (fala ${na}) encontrou ${b.nome} (fala ${nb}). Não se entenderam.`, [a.id, b.id], 2, textoMotivo(a, ['curiosidade']));
      }
    }
    return;
  }
  // praticar melhora a fluência
  if ((a.fluencia[lingua] ?? 0) < 100) aprender(a, lingua);
  if ((b.fluencia[lingua] ?? 0) < 100) aprender(b, lingua);

  // escolhe o ASSUNTO a partir das emoções e da situação
  const e = a.emocoes;
  const afeto = relacao(b, a.id);
  let assunto: Assunto = m.rng.chance(0.5) ? 'cumprimento' : 'comida';
  let alvoNome = '';
  const queixa = a.queixaId ? m.porId.get(a.queixaId) : undefined;
  const romance = idadeA >= m.cfg.idadeAdulta && m.idadeAnos(b) >= m.cfg.idadeAdulta && a.sexo !== b.sexo &&
    !m.porId.has(a.parceiroId) && !m.porId.has(b.parceiroId) && relacao(a, b.id) > 15 && Math.abs(idadeA - m.idadeAnos(b)) < 15;

  const parA = m.porId.get(a.parceiroId);
  const infiel = parA && parA !== b && idadeA >= m.cfg.idadeAdulta && m.idadeAnos(b) >= m.cfg.idadeAdulta && a.sexo !== b.sexo &&
    !m.porId.has(b.parceiroId) && a.emocoes.amor < 25 && relacao(a, parA.id) < 35 && relacao(a, b.id) > 30 &&
    (a.p.amabilidade < 45 || a.p.extroversao > 70) && m.rng.chance(0.04);
  const atrito = a.p.amabilidade < 35 && b.p.amabilidade < 45 && m.rng.chance(0.25);

  if (infiel && parA) {
    // traição: um caso escondido… que pode ser descoberto
    assunto = 'namorar';
    sentir(a.emocoes, a.p, 'amor', 15); sentir(b.emocoes, b.p, 'amor', 12);
    ajustarRelacao(a, b.id, 10); ajustarRelacao(b, a.id, 10);
    sentir(a.emocoes, a.p, 'medo', 10);
    const descobriu = (parA.x - a.x) ** 2 + (parA.z - a.z) ** 2 < 15 * 15 || m.rng.chance(0.25);
    m.registrar('caso', `${a.nome} se envolveu com ${b.nome}, traindo ${parA.nome}.`, [a.id, b.id], 2, textoMotivo(a, ['amor', 'amabilidade', 'extroversao']));
    if (descobriu) {
      sentir(parA.emocoes, parA.p, 'raiva', 60); sentir(parA.emocoes, parA.p, 'tristeza', 40);
      ajustarRelacao(parA, a.id, -60); ajustarRelacao(parA, b.id, -50);
      parA.queixaId = a.id;
      m.registrar('traicao', `${parA.nome} descobriu que ${a.nome} se envolveu com ${b.nome}.`, [parA.id, a.id, b.id], 3, textoMotivo(parA, ['raiva', 'tristeza']));
      m.marco('primeira-traicao', `${parA.nome} descobriu a primeira traição da história: ${a.nome} e ${b.nome}.`, [parA.id, a.id, b.id]);
    }
  } else if (atrito) {
    // dois "difíceis" conversando: discussão
    assunto = 'briga';
    ajustarRelacao(a, b.id, -6); ajustarRelacao(b, a.id, -6);
    sentir(a.emocoes, a.p, 'raiva', 10); sentir(b.emocoes, b.p, 'raiva', 10);
  } else if (queixa && queixa !== b) {
    assunto = 'reclamar'; alvoNome = queixa.nome;
    // fofoca: quem confia em quem fala passa a desconfiar do acusado
    ajustarRelacao(b, queixa.id, -8 * (afeto > 0 ? 1 : 0.4));
    if (m.rng.chance(0.3)) a.queixaId = 0;
    sentir(b.emocoes, b.p, 'raiva', 4);
  } else if (e.tristeza > 55) {
    assunto = 'desabafar';
    if (b.p.amabilidade > 50) { a.emocoes.tristeza = Math.max(0, a.emocoes.tristeza - b.p.amabilidade / 10); ajustarRelacao(a, b.id, 5); }
  } else if (ensinavel(a, b) && m.rng.chance(0.5)) {
    const k = ensinavel(a, b)!;
    assunto = 'ensinar';
    sentir(b.emocoes, b.p, 'curiosidade', 15);
    if (b.emocoes.curiosidade > 25 && m.rng.chance((b.p.abertura + b.emocoes.curiosidade) / 12000)) {
      b.conhece.add(k);
      m.registrar('aprendeu', `${b.nome} aprendeu com ${a.nome} a ${CONHECIMENTOS[k] ?? k}.`, [b.id, a.id], 2, textoMotivo(b, ['abertura', 'curiosidade']));
    }
  } else if (e.medo > 50) {
    assunto = 'medo';
  } else if (a.fome > 60 && b.comida > 0) {
    assunto = 'pedir';
    // generosidade: amáveis dão, e quem recebe fica grato (felicidade + afeto)
    if (m.rng.chance(b.p.amabilidade / 100 + Math.max(0, afeto) / 200) && b.fome < 60) {
      b.comida--; a.fome = Math.max(0, a.fome - m.cfg.saciedadeFruta);
      sentir(a.emocoes, a.p, 'felicidade', 12); sentir(b.emocoes, b.p, 'felicidade', 5);
      ajustarRelacao(a, b.id, 12); ajustarRelacao(b, a.id, 3);
      m.registrar('ajuda', `${b.nome} dividiu comida com ${a.nome}.`, [b.id, a.id], 1, textoMotivo(b, ['amabilidade']));
      m.marco('primeira-partilha', `${b.nome} dividiu comida com ${a.nome}: o primeiro gesto de generosidade registrado.`, [b.id, a.id]);
    }
  } else if (romance) {
    assunto = 'namorar';
    sentir(a.emocoes, a.p, 'amor', 8); sentir(b.emocoes, b.p, 'amor', 6);
    const compat = 1 - Math.abs(a.p.amabilidade - b.p.amabilidade) / 150 - Math.abs(a.p.abertura - b.p.abertura) / 300;
    const chance = 0.12 * ((a.p.extroversao + b.p.extroversao) / 100) * Math.max(0.1, compat) * (1 + (a.emocoes.amor + b.emocoes.amor) / 150);
    if (relacao(a, b.id) > 25 && relacao(b, a.id) > 15 && m.rng.chance(chance)) m.unir(a, b, true);
  } else if (e.felicidade > 60) {
    assunto = 'alegria';
  } else if (e.curiosidade > 50) {
    assunto = 'curiosidade';
  } else if (e.raiva > 60 && relacao(a, b.id) < -20) {
    assunto = 'briga';
    ajustarRelacao(a, b.id, -5); ajustarRelacao(b, a.id, -5);
    sentir(b.emocoes, b.p, 'raiva', 10);
  } else if (m.porId.get(a.parceiroId) === b) {
    assunto = m.rng.chance(0.5) ? 'namorar' : 'filho';
    sentir(a.emocoes, a.p, 'amor', 3); sentir(b.emocoes, b.p, 'amor', 3);
  }

  // conversar aproxima as pessoas (e as emoções passam de um para o outro)
  if (assunto !== 'briga' && assunto !== 'reclamar') {
    ajustarRelacao(a, b.id, 1.5 + e.felicidade / 60);
    ajustarRelacao(b, a.id, 1.5 + b.emocoes.felicidade / 60);
  }
  contagiar(b.emocoes, a.emocoes, relacao(b, a.id), m.cfg.contagioEmocional);
  contagiar(a.emocoes, b.emocoes, relacao(a, b.id), m.cfg.contagioEmocional * 0.5);
  // na cidade: muitas conversas são sobre trabalho, dinheiro, a rua, política…
  if (m.cidade && (assunto === 'cumprimento' || assunto === 'comida')) {
    const ac = assuntoCidade(m, a);
    if (ac) { assunto = ac.assunto; alvoNome = ac.alvo; }
  }
  const f = montarFrase(m.rng, idi, assunto, alvoNome);
  a.fala = { texto: f.texto, traducao: f.traducao, ate: m.minuto + DURACAO_FALA, falhou: false };
}

/** Algo que A sabe e B ainda não (para ensinar numa conversa). */
function ensinavel(a: Pessoa, b: Pessoa): string | undefined {
  for (const k of a.conhece) if (!b.conhece.has(k)) return k;
  return undefined;
}

/** Fala rápida (numa briga, consolo…), no idioma nativo de quem fala. */
function falar(m: Mundo, a: Pessoa, _b: Pessoa, assunto: Assunto): void {
  const idi = m.idiomas.get(a.idiomaNativo);
  if (!idi) return;
  const f = montarFrase(m.rng, idi, assunto);
  a.fala = { texto: f.texto, traducao: f.traducao, ate: m.minuto + DURACAO_FALA, falhou: false };
}

// ============================================================
// AJUDANTES
// ============================================================
function procurarPessoa(m: Mundo, p: Pessoa, raio: number, filtro: (o: Pessoa) => boolean): Pessoa | undefined {
  let achou: Pessoa | undefined, dMin = raio * raio, vistos = 0;
  m.gradePessoas.vizinhos(p.x, p.z, raio, (k) => {
    const o = m.pessoas[k];
    if (o === p || o.saude === -999) return;
    if (++vistos > 60) return true;
    const d = (o.x - p.x) ** 2 + (o.z - p.z) ** 2;
    if (d < dMin && filtro(o)) { dMin = d; achou = o; }
  });
  return achou;
}

/** Vítima de roubo: alguém por perto com comida, ou com rebanho. Evita amigos e família. */
function procurarVitima(m: Mundo, p: Pessoa): Pessoa | undefined {
  return procurarPessoa(m, p, 30, (o) =>
    (o.comida >= 2 || (m.rebanhoDe.get(o.id) ?? 0) > 0) && relacao(p, o.id) < 30 &&
    o.id !== p.parceiroId && o.id !== p.maeId && o.id !== p.paiId && o.maeId !== p.id && o.paiId !== p.id);
}

function procurarArbusto(m: Mundo, p: Pessoa, raioExtra = 0): boolean {
  const raio = raioExtra || 35 + p.p.abertura * 0.4;
  let melhor = -1, melhorD = raio * raio;
  m.gradeArbustos.vizinhos(p.x, p.z, raio, (k) => {
    if (m.arbustoFrutos[k] < 1) return;
    const d = (m.arbustoX[k] - p.x) ** 2 + (m.arbustoZ[k] - p.z) ** 2;
    if (d < melhorD) { melhorD = d; melhor = k; }
  });
  p.alvoArbusto = melhor;
  if (melhor >= 0) { p.alvoX = m.arbustoX[melhor]; p.alvoZ = m.arbustoZ[melhor]; }
  return melhor >= 0;
}

export function vagar(m: Mundo, p: { x: number; z: number; alvoX: number; alvoZ: number }, raio: number): void {
  for (let i = 0; i < 6; i++) {
    const a = m.rng.entre(0, Math.PI * 2);
    const r = m.rng.entre(raio * 0.3, raio);
    const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
    if (m.terreno.ehTerra(x, z)) { p.alvoX = x; p.alvoZ = z; return; }
  }
  p.alvoX = p.x; p.alvoZ = p.z;
}

/** Move em direção ao alvo. Devolve true se chegou. Desvia da água. */
export function mover(m: Mundo, e: { x: number; z: number; alvoX: number; alvoZ: number; direcao: number }, velocidade: number): boolean {
  const dx = e.alvoX - e.x, dz = e.alvoZ - e.z;
  const d = Math.hypot(dx, dz);
  const passo = velocidade * MINUTOS_POR_TICK;
  if (d <= passo) {
    if (m.terreno.ehTerra(e.alvoX, e.alvoZ)) { e.x = e.alvoX; e.z = e.alvoZ; }
    return true;
  }
  const ang = Math.atan2(dz, dx);
  for (const desvio of [0, 0.6, -0.6, 1.3, -1.3]) {
    const a = ang + desvio;
    const nx = e.x + Math.cos(a) * passo, nz = e.z + Math.sin(a) * passo;
    if (m.terreno.ehTerra(nx, nz)) { e.x = nx; e.z = nz; e.direcao = a; return false; }
  }
  e.alvoX = e.x; e.alvoZ = e.z;
  return true;
}
