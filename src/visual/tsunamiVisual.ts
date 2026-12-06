// ============================================================
// EXPERIMENTO TSUNAMI EM 3D
// - Muro de contenção na praia (cresce conforme a obra avança)
// - Sirenes na costa (piscam vermelho no alarme)
// - Faixa vermelha no chão: até onde os cientistas acham que a água chega
// - A onda: uma parede de água com espuma entrando na cidade, depois a cidade alagada
// ============================================================

import * as THREE from 'three';
import type { Mundo } from '../simulacao/mundo';
import { linhaRisco } from '../simulacao/tsunami';

export class TsunamiVisual {
  readonly grupo = new THREE.Group();
  private muro: THREE.Mesh;
  private sirenes: THREE.InstancedMesh;
  private luzes: THREE.InstancedMesh;
  private matLuz = new THREE.MeshBasicMaterial({ color: 0x551111 });
  private faixa: THREE.Mesh;
  private agua: THREE.Mesh;
  private espuma: THREE.Mesh;
  private L: number;

  constructor(m: Mundo, private chao: number) {
    const c = m.cidade!;
    this.L = c.L;
    const comprimento = c.L * 2 + 40;
    // muro: caixa de 1 m de altura, esticada no eixo Y conforme os metros construídos
    this.muro = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1, comprimento).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: 0x9a9890, flatShading: true }));
    this.muro.position.set(c.L + 5, chao - 0.3, 0);
    this.muro.visible = false;
    // sirenes: poste + caixa de luz, uma a cada quarteirão na avenida da praia
    const n = c.quadras + 1;
    this.sirenes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.2, 7, 6).translate(0, 3.5, 0), new THREE.MeshLambertMaterial({ color: 0xd8d8d8 }), n);
    this.luzes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.9, 0.9).translate(0, 7.3, 0), this.matLuz, n);
    const m4 = new THREE.Matrix4();
    c.ruasZ.forEach((z, i) => { m4.makeTranslation(c.L + 2.5, chao, z); this.sirenes.setMatrixAt(i, m4); this.luzes.setMatrixAt(i, m4); });
    this.sirenes.visible = this.luzes.visible = false;
    // faixa de risco: linha vermelha transparente no chão
    this.faixa = new THREE.Mesh(new THREE.PlaneGeometry(1.6, comprimento - 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.45, depthWrite: false }));
    this.faixa.position.y = chao + 0.09;
    // água da onda: caixa de 1x1x1 que esticamos; espuma na frente
    this.agua = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0), new THREE.MeshLambertMaterial({ color: 0x2a6f9c, transparent: true, opacity: 0.82 }));
    this.espuma = new THREE.Mesh(new THREE.BoxGeometry(3, 1, 1).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: 0xeef6fb, transparent: true, opacity: 0.9 }));
    this.agua.visible = this.espuma.visible = false;
    this.grupo.add(this.muro, this.sirenes, this.luzes, this.faixa, this.agua, this.espuma);
  }

  atualizar(m: Mundo, agora: number): void {
    const t = m.cidade?.tsunami;
    if (!t) return;
    const L = this.L, larg = L * 2 + 40;
    // muro
    this.muro.visible = t.muro > 0.05;
    this.muro.scale.y = Math.max(0.01, t.muro + 0.3);
    // sirenes (piscam no alarme)
    this.sirenes.visible = this.luzes.visible = t.sirenes;
    const pisca = t.fase === 'alarme' || t.fase === 'onda';
    this.matLuz.color.set(pisca ? (Math.floor(agora / 250) % 2 ? 0xff2020 : 0x550000) : 0x772222);
    // faixa de risco (só antes da onda)
    this.faixa.visible = t.fase === 'espera' || t.fase === 'alarme';
    this.faixa.position.x = Math.max(-L, linhaRisco(m));
    // água
    const costa = L + 14;
    if (t.fase === 'onda' || t.fase === 'inundado') {
      // na fase "inundado" a água vai baixando ao longo de 1 dia
      const baixa = t.fase === 'inundado' ? Math.max(0, 1 - (m.minuto - t.chegada) / 1440) : 1;
      const frente = t.fase === 'onda' ? t.frente : t.limite;
      const alto = Math.max(0.2, t.nivel * (t.fase === 'onda' ? 1 : 0.35) * baixa);
      this.agua.visible = alto > 0.21;
      this.agua.position.set(frente, this.chao - 0.2, 0);
      this.agua.scale.set(Math.max(1, costa + 30 - frente), alto, larg);
      this.espuma.visible = t.fase === 'onda';
      this.espuma.position.set(frente, this.chao - 0.2, 0);
      this.espuma.scale.set(1, alto * 1.15, larg);
    } else {
      this.agua.visible = this.espuma.visible = false;
    }
  }
}
