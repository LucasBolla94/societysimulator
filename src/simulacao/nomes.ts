// Gerador de nomes inventados (sílabas), para cada pessoa ter um nome único.

import { Aleatorio } from './aleatorio';

const INICIO = ['A', 'Be', 'Ca', 'Da', 'E', 'Fa', 'Ga', 'He', 'I', 'Ja', 'Ka', 'La', 'Ma', 'Na', 'O', 'Pa', 'Ra', 'Sa', 'Ta', 'U', 'Va', 'Ze', 'Lu', 'Mi', 'No', 'Ri', 'Ta', 'Bo', 'Ki', 'Yu'];
const MEIO = ['', '', 'ri', 'li', 'na', 'ma', 'to', 'ra', 'ne', 'lo', 'ti', 'ro', 'vi', 'sa', 'de'];
const FIM_M = ['n', 'r', 'o', 'us', 'el', 'an', 'or', 'im', 'ar', 'ko'];
const FIM_F = ['a', 'ia', 'ra', 'na', 'el', 'is', 'ys', 'ine', 'la', 'ma'];

export function gerarNome(rng: Aleatorio, sexo: 'M' | 'F'): string {
  return rng.escolher(INICIO) + rng.escolher(MEIO) + rng.escolher(sexo === 'M' ? FIM_M : FIM_F);
}
