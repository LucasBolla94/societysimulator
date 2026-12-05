// Gerador de nomes inventados (sílabas), para cada pessoa ter um nome único.

import { Aleatorio } from './aleatorio';

const INICIO = ['A', 'Be', 'Ca', 'Da', 'E', 'Fa', 'Ga', 'He', 'I', 'Ja', 'Ka', 'La', 'Ma', 'Na', 'O', 'Pa', 'Ra', 'Sa', 'Ta', 'U', 'Va', 'Ze', 'Lu', 'Mi', 'No', 'Ri', 'Ta', 'Bo', 'Ki', 'Yu'];
const MEIO = ['', '', 'ri', 'li', 'na', 'ma', 'to', 'ra', 'ne', 'lo', 'ti', 'ro', 'vi', 'sa', 'de'];
const FIM_M = ['n', 'r', 'o', 'us', 'el', 'an', 'or', 'im', 'ar', 'ko'];
const FIM_F = ['a', 'ia', 'ra', 'na', 'el', 'is', 'ys', 'ine', 'la', 'ma'];

export function gerarNome(rng: Aleatorio, sexo: 'M' | 'F'): string {
  return rng.escolher(INICIO) + rng.escolher(MEIO) + rng.escolher(sexo === 'M' ? FIM_M : FIM_F);
}

const SOB_INICIO = ['Ar', 'Bel', 'Cor', 'Dun', 'Esk', 'Fal', 'Gor', 'Hal', 'Ith', 'Jor', 'Kel', 'Lor', 'Mor', 'Nar', 'Os', 'Pel', 'Quor', 'Ros', 'Sel', 'Tor', 'Ul', 'Var', 'Wen', 'Yr', 'Zal'];
const SOB_MEIO = ['', '', 'a', 'e', 'i', 'o', 'an', 'en'];
const SOB_FIM = ['dor', 'vik', 'mar', 'tis', 'ran', 'wen', 'gar', 'lis', 'mok', 'ruk', 'sen', 'thal', 'zon', 'bek', 'dal'];

/** Nome de família (sobrenome), para dar para identificar quem é de qual família. */
export function gerarSobrenome(rng: Aleatorio): string {
  return rng.escolher(SOB_INICIO) + rng.escolher(SOB_MEIO) + rng.escolher(SOB_FIM);
}
