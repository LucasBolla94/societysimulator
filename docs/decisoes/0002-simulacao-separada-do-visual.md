# Decisão 0002: Simulação separada do visual

- **Data:** 2026-12-05
- **Status:** ✅ aceita

## Contexto
O foco é a sociedade e queremos "fazer simulações": rodar muitas vezes, comparar cenários. O visual vai mudar bastante (formas simples → modelos do Blender).

## Decisão
O código da simulação (`src/simulacao/`) **nunca** importa nada do visual (`src/visual/`) ou da interface. O visual só **lê** o estado da simulação.

## Por quê
- Rodar sem gráfico = simulações muito mais rápidas (Modo Laboratório).
- Trocar o visual não quebra o comportamento.
- Mesma *seed* + mesma configuração = mesmo resultado (experimentos justos).

## Consequências
- Um pouco mais de organização no início, muito menos dor depois.
