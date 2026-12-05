// ============================================================
// ANIMAIS: vacas e ovelhas. Começam SELVAGENS, em rebanhos.
// Os humanos precisam descobrir como domesticá-los (ver docs/07).
// ============================================================

import { MINUTOS_POR_DIA } from './config';
import { sentir } from './emocoes';
import type { Animal, Especie, Pessoa } from './entidades';
import type { Mundo } from './mundo';
import { mover, textoMotivo, ajustarRelacao } from './comportamento';

const VEL: Record<Especie, number> = { vaca: 0.16, ovelha: 0.19 };
const CONSUMO_PASTO: Record<Especie, number> = { vaca: 3, ovelha: 1.5 }; // por dia
const VIDA_MAX: Record<Especie, number> = { vaca: 20, ovelha: 12 }; // anos
const ADULTO: Record<Especie, number> = { vaca: 2, ovelha: 1 }; // anos
const CHANCE_CRIA: Record<Especie, number> = { vaca: 0.0028, ovelha: 0.0045 }; // por dia, fêmea adulta

export function novoAnimal(m: Mundo, o: { especie: Especie; x: number; z: number; nascimento: number; rebanhoId: number; cor?: number }): Animal {
  const a: Animal = {
    id: m.proximoId++, especie: o.especie, sexo: m.rng.chance(0.5) ? 'M' : 'F',
    x: o.x, z: o.z, px: o.x, pz: o.z, direcao: m.rng.entre(0, 6.28), nascimento: o.nascimento,
    fome: 20, saude: 100, rebanhoId: o.rebanhoId, donoId: 0, mansidao: 0, cor: o.cor ?? m.rng.num(), vivo: true,
  };
  m.animais.push(a);
  m.mudouAnimais = true;
  return a;
}

export function criarAnimaisIniciais(m: Mundo): void {
  const c = m.cfg;
  const total = c.vacasIniciais + c.ovelhasIniciais;
  if (total === 0 || c.rebanhosIniciais === 0) return;
  const nVacas = Math.max(c.vacasIniciais > 0 ? 1 : 0, Math.round(c.rebanhosIniciais * (c.vacasIniciais / total)));
  const nOvelhas = Math.max(c.ovelhasIniciais > 0 ? 1 : 0, c.rebanhosIniciais - nVacas);
  const dpa = c.diasPorAno;
  for (const [especie, nReb, nAnim] of [['vaca', nVacas, c.vacasIniciais], ['ovelha', nOvelhas, c.ovelhasIniciais]] as const) {
    for (let r = 0; r < nReb; r++) {
      let [x, z] = m.terreno.pontoEmTerra(m.rng);
      for (let t = 0; t < 20 && m.terreno.altura(x, z) > 14; t++) [x, z] = m.terreno.pontoEmTerra(m.rng);
      const reb = { id: m.proximoId++, especie, x, z, alvoX: x, alvoZ: z };
      m.rebanhos.push(reb);
      const corBase = m.rng.num();
      const n = Math.round(nAnim / nReb);
      for (let i = 0; i < n; i++) {
        const [ax, az] = m.terreno.pontoPerto(m.rng, x, z, 6);
        const idade = m.rng.entre(0, VIDA_MAX[especie] * 0.6);
        novoAnimal(m, { especie, x: ax, z: az, nascimento: m.minuto - idade * dpa * MINUTOS_POR_DIA, rebanhoId: reb.id, cor: (corBase + m.rng.normal(0, 0.15) + 1) % 1 });
      }
    }
  }
}

function celulaPasto(m: Mundo, x: number, z: number): number {
  return m.gradeArbustos.indiceCelula(x, z);
}

/** A cada 3 ticks: animais pastam, andam com o rebanho, fogem de pessoas (se forem selvagens). */
export function atualizarAnimais(m: Mundo): void {
  const ticks = 3;
  const porReb = new Map<number, { x: number; z: number; alvoX: number; alvoZ: number }>();
  for (const r of m.rebanhos) porReb.set(r.id, r);
  for (const a of m.animais) {
    if (!a.vivo || (m.tick + a.id) % ticks !== 0) continue;
    a.px = a.x; a.pz = a.z;

    // pastar
    const cel = celulaPasto(m, a.x, a.z);
    const come = (CONSUMO_PASTO[a.especie] / 144) * ticks;
    if (m.pasto[cel] >= come) { m.pasto[cel] -= come; a.fome = Math.max(0, a.fome - 1.2 * ticks / 6); }
    else a.fome = Math.min(100, a.fome + 0.9 * ticks / 6);
    if (a.fome >= 100) { a.saude -= 0.5; if (a.saude <= 0) { a.vivo = false; continue; } }

    const dono = a.donoId ? m.porId.get(a.donoId) : undefined;
    const alvo = { x: a.x, z: a.z, alvoX: a.x, alvoZ: a.z, direcao: a.direcao };
    let vel = VEL[a.especie];

    if (dono && dono.curralX > -1e8) {
      // domesticado: fica perto do curral do dono
      const d2 = (a.x - dono.curralX) ** 2 + (a.z - dono.curralZ) ** 2;
      if (d2 > 9 * 9) { alvo.alvoX = dono.curralX + m.rng.entre(-4, 4); alvo.alvoZ = dono.curralZ + m.rng.entre(-4, 4); }
      else if (m.rng.chance(0.3)) { alvo.alvoX = a.x + m.rng.entre(-3, 3); alvo.alvoZ = a.z + m.rng.entre(-3, 3); }
      else continue;
    } else {
      // selvagem (ou manso sem dono): foge de gente que chega perto
      const raioFuga = 4 + (100 - a.mansidao) / 14;
      let fx = 0, fz = 0, perigo = false;
      if (a.mansidao < 70) {
        m.gradePessoas.vizinhos(a.x, a.z, raioFuga, (k) => {
          const p = m.pessoas[k];
          // quem se aproxima com calma para domesticar não assusta tanto
          if (p.estado === 'domesticando' && p.alvoAnimal === a && p.p.instabilidade < 65) return;
          if ((p.x - a.x) ** 2 + (p.z - a.z) ** 2 < raioFuga * raioFuga) { fx = p.x; fz = p.z; perigo = true; return true; }
        });
      }
      if (perigo) {
        const dx = a.x - fx, dz = a.z - fz, d = Math.hypot(dx, dz) || 1;
        alvo.alvoX = a.x + (dx / d) * 12; alvo.alvoZ = a.z + (dz / d) * 12;
        vel *= 1.7;
      } else {
        const reb = porReb.get(a.rebanhoId);
        if (reb && ((a.x - reb.x) ** 2 + (a.z - reb.z) ** 2 > 10 * 10 || m.rng.chance(0.25))) {
          alvo.alvoX = reb.x + m.rng.entre(-7, 7); alvo.alvoZ = reb.z + m.rng.entre(-7, 7);
        } else if (m.rng.chance(0.2)) { alvo.alvoX = a.x + m.rng.entre(-3, 3); alvo.alvoZ = a.z + m.rng.entre(-3, 3); }
        else continue;
      }
    }
    mover(m, alvo, vel * ticks);
    a.x = alvo.x; a.z = alvo.z; a.direcao = alvo.direcao;
  }
  // centros dos rebanhos andam devagar em direção a pasto melhor
  if (m.tick % 6 === 0) {
    for (const r of m.rebanhos) {
      const dx = r.alvoX - r.x, dz = r.alvoZ - r.z, d = Math.hypot(dx, dz);
      if (d > 0.5) { r.x += (dx / d) * Math.min(d, 1.2); r.z += (dz / d) * Math.min(d, 1.2); }
    }
  }
}

/** Uma vez por dia: crias, mortes, leite, pasto, rebanhos escolhendo onde pastar. */
export function diaDosAnimais(m: Mundo): void {
  const c = m.cfg, dpa = c.diasPorAno;
  // capim cresce
  // capim cresce de volta (só em terra; a água fica sempre em 0)
  for (let i = 0; i < m.pasto.length; i++) if (m.terraPasto[i]) m.pasto[i] = Math.min(100, m.pasto[i] + c.pastoCrescimentoPorDia);

  // quem tem quantos animais
  m.rebanhoDe.clear();
  for (const a of m.animais) if (a.vivo && a.donoId) m.rebanhoDe.set(a.donoId, (m.rebanhoDe.get(a.donoId) ?? 0) + 1);

  const filhotes: Parameters<typeof novoAnimal>[1][] = [];
  const total = m.animais.length;
  for (const a of m.animais) {
    if (!a.vivo) continue;
    const idade = (m.minuto - a.nascimento) / MINUTOS_POR_DIA / dpa;
    if (idade > VIDA_MAX[a.especie] || m.rng.chance(0.0003)) { a.vivo = false; continue; }

    // animais sem dono que eram mansos vão ficando selvagens de novo
    if (!a.donoId && a.mansidao > 0) a.mansidao = Math.max(0, a.mansidao - 0.5);

    // leite para o dono (vaca adulta) — e ovelha dá um pouco também
    if (a.donoId && a.sexo === 'F' && idade > ADULTO[a.especie]) {
      const dono = m.porId.get(a.donoId);
      if (dono && (dono.x - a.x) ** 2 + (dono.z - a.z) ** 2 < 60 * 60) {
        dono.comida += a.especie === 'vaca' ? c.leitePorVacaPorDia : c.leitePorVacaPorDia * 0.3;
        if (dono.comida > 12) dono.comida = 12;
      }
    }

    // reprodução: animais protegidos (com dono) se reproduzem melhor
    if (a.sexo === 'F' && idade > ADULTO[a.especie] && a.fome < 50 && total + filhotes.length < c.animaisMax) {
      if (m.rng.chance(CHANCE_CRIA[a.especie] * (a.donoId ? 1.4 : 1))) {
        const n = a.especie === 'ovelha' && m.rng.chance(0.3) ? 2 : 1;
        for (let i = 0; i < n; i++) filhotes.push({ especie: a.especie, x: a.x + m.rng.entre(-1, 1), z: a.z + m.rng.entre(-1, 1), nascimento: m.minuto, rebanhoId: a.rebanhoId, cor: (a.cor + m.rng.normal(0, 0.08) + 1) % 1 });
      }
    }
  }
  for (const f of filhotes) {
    const filho = novoAnimal(m, f);
    // filhote de animal domesticado já nasce manso e é do mesmo dono
    const mae = m.animais.find((x) => x.vivo && x.donoId && Math.abs(x.x - f.x) < 1.1 && Math.abs(x.z - f.z) < 1.1);
    if (mae) { filho.donoId = mae.donoId; filho.mansidao = 100; }
  }

  // rebanhos selvagens procuram pasto melhor
  for (const r of m.rebanhos) {
    if (m.pasto[celulaPasto(m, r.x, r.z)] > 45 && m.rng.chance(0.85)) continue;
    let melhor = -1, mx = r.x, mz = r.z;
    for (let t = 0; t < 12; t++) {
      const x = r.x + m.rng.entre(-60, 60), z = r.z + m.rng.entre(-60, 60);
      if (!m.terreno.ehTerra(x, z) || m.terreno.altura(x, z) > 16) continue;
      const v = m.pasto[celulaPasto(m, x, z)];
      if (v > melhor) { melhor = v; mx = x; mz = z; }
    }
    r.alvoX = mx; r.alvoZ = mz;
  }
}

// ------------------------------------------------------------
// DOMESTICAÇÃO
// ------------------------------------------------------------

/** Procura um animal sem dono por perto. Quem já sabe domesticar prefere filhotes. */
export function procurarAnimalParaDomesticar(m: Mundo, p: Pessoa, sabe: boolean): Animal | null {
  let melhor: Animal | null = null, nota = -1;
  m.gradeAnimais.vizinhos(p.x, p.z, sabe ? 50 : 30, (k) => {
    const a = m.animais[k];
    if (!a || !a.vivo || a.donoId) return;
    const idade = (m.minuto - a.nascimento) / MINUTOS_POR_DIA / m.cfg.diasPorAno;
    const d = Math.hypot(a.x - p.x, a.z - p.z);
    const n = (idade < 1 ? 50 : 10) + a.mansidao - d;
    if (n > nota) { nota = n; melhor = a; }
  });
  return melhor;
}

export function procurarAnimalSelvagem(m: Mundo, p: Pessoa, raio: number): Animal | null {
  let melhor: Animal | null = null, dMin = raio * raio;
  m.gradeAnimais.vizinhos(p.x, p.z, raio, (k) => {
    const a = m.animais[k];
    if (!a || !a.vivo || a.donoId) return;
    const d = (a.x - p.x) ** 2 + (a.z - p.z) ** 2;
    if (d < dMin) { dMin = d; melhor = a; }
  });
  return melhor;
}

/** A pessoa está ao lado do animal tentando amansá-lo. */
export function tentarDomesticar(m: Mundo, p: Pessoa, a: Animal): void {
  const idade = (m.minuto - a.nascimento) / MINUTOS_POR_DIA / m.cfg.diasPorAno;
  const sabe = p.conhece.has('domesticacao');
  const habilidade = (p.p.abertura + p.emocoes.curiosidade + p.p.responsabilidade * 0.5) / 120;
  const perto = (p.x - a.x) ** 2 + (p.z - a.z) ** 2 < 6 ? 1 : 0.35; // de longe o animal vai se acostumando aos poucos
  // sem saber como, é muito difícil (principalmente com animais adultos); quem já sabe é bem mais rápido
  const fIdade = idade < 1 ? 2.2 : sabe ? 0.5 : 0.04;
  const ganho = perto * habilidade * fIdade * (sabe ? 3 : 0.07) * m.cfg.facilidadeDomesticacao * (a.especie === 'ovelha' ? 1.3 : 1);
  a.mansidao = Math.min(100, a.mansidao + ganho);
  if (a.mansidao < 100) {
    // animais assustados às vezes dão coice ou fogem
    if (a.mansidao < 30 && m.rng.chance(0.03)) {
      p.saude -= 8;
      sentir(p.emocoes, p.p, 'medo', 12);
      sentir(p.emocoes, p.p, 'raiva', 6);
    }
    return;
  }
  // conseguiu!
  a.donoId = p.id;
  a.rebanhoId = 0;
  if (p.curralX < -1e8) { p.curralX = a.x; p.curralZ = a.z; }
  m.rebanhoDe.set(p.id, (m.rebanhoDe.get(p.id) ?? 0) + 1);
  p.estado = 'vagando'; p.timer = 0; p.alvoAnimal = null;
  sentir(p.emocoes, p.p, 'felicidade', 25);
  const nome = a.especie === 'vaca' ? 'uma vaca' : 'uma ovelha';
  if (!sabe) {
    p.conhece.add('domesticacao');
    sentir(p.emocoes, p.p, 'felicidade', 30);
    sentir(p.emocoes, p.p, 'curiosidade', 25);
    const primeiro = !m.marcos.has('primeira-domesticacao');
    m.registrar('descoberta', `${p.nome} descobriu como domesticar animais: conseguiu amansar ${nome}!`, [p.id], primeiro ? 3 : 2,
      textoMotivo(p, ['curiosidade', 'abertura']));
    m.marco('primeira-domesticacao', `🐄 ${p.nome} domesticou ${nome} pela primeira vez na história!`, [p.id]);
  } else {
    m.registrar('rebanho', `${p.nome} domesticou mais ${nome}. Agora tem ${m.rebanhoDe.get(p.id)} animal(is).`, [p.id], 1);
  }
  // a família e os amigos próximos ficam curiosos (e aprendem nas conversas)
  m.gradePessoas.vizinhos(p.x, p.z, 15, (k) => { const o = m.pessoas[k]; if (o !== p) { sentir(o.emocoes, o.p, 'curiosidade', 15); ajustarRelacao(o, p.id, 2); } });
}

/** Com muita fome e sem outra comida: abate um animal do próprio rebanho. */
export function abaterAnimalProprio(m: Mundo, p: Pessoa): boolean {
  if ((m.rebanhoDe.get(p.id) ?? 0) < 2) return false; // guarda pelo menos 1
  const a = m.animais.find((x) => x.vivo && x.donoId === p.id && x.sexo === 'M') ?? m.animais.find((x) => x.vivo && x.donoId === p.id);
  if (!a || (a.x - p.x) ** 2 + (a.z - p.z) ** 2 > 60 * 60) return false;
  a.vivo = false;
  m.rebanhoDe.set(p.id, (m.rebanhoDe.get(p.id) ?? 1) - 1);
  p.fome = Math.max(0, p.fome - m.cfg.saciedadeCarne);
  p.comida += a.especie === 'vaca' ? 5 : 2;
  p.carga.couro = Math.min(12, p.carga.couro + (a.especie === 'vaca' ? 3 : 1.5));
  m.registrar('abate', `${p.nome} abateu ${a.especie === 'vaca' ? 'uma vaca' : 'uma ovelha'} do rebanho para comer.`, [p.id], 1);
  return true;
}
