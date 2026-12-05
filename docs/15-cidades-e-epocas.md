# 15: Cidades e épocas

Decidido em 2026-12-05 ([decisão 0011](decisoes/0011-psicologia-cidades-epocas.md)): **cidades aleatórias geradas por seed**, com **construções da época escolhida**. O objetivo é gravar vídeos de **situações e épocas diferentes**.

## Como funciona (exemplo)

Você escolhe **"Época: Medieval"** e **seed 777**. O jogo gera uma vila nova: muralha, casas de madeira e pedra, mercado, igreja, poço, moinho e plantações em volta. Seed 778 gera **outra** vila medieval, diferente. A mesma seed gera sempre **a mesma** cidade.

## Épocas e o que existe em cada uma

| Época | Construções | Pessoas e vida |
|---|---|---|
| **Pré-história** | tendas de couro, cabanas de palha, fogueira, cercado de animais | caça, coleta, primeiros pastores |
| **Antiguidade** | casas de barro e pedra, templo, praça, celeiro, muralha simples | agricultura, escrita, primeiros reis e leis |
| **Medieval** | casas de madeira e pedra, castelo, igreja, mercado, poço, moinho, ferraria | servos, artesãos, guardas, padres, nobres |
| **Industrial** | fábricas com chaminé, cortiços, estação de trem, ruas de pedra | operários, patrões, greves, polícia |
| **Moderna (hoje)** | prédios, casas, lojas, supermercado, escola, hospital, delegacia, bombeiros, prefeitura, praça, ruas | empregos, dinheiro, polícia, juiz, eleições |
| **Futuro** *(se eles inventarem)* | o que a física permitir | — |

## Dois jeitos de ter uma cidade

1. **Ela nasce** (modo Gênese): as pessoas constroem sozinhas, de tenda em tenda, e a cidade cresce e muda de época conforme elas descobrem coisas.
2. **Ela já existe** (cenário de época): o jogo gera a cidade pronta, com pessoas, famílias, profissões, leis e instituições daquela época.

## Como a cidade é gerada (por dentro)

1. **Terreno** (pela seed): rio, morros, costa.
2. **Centro**: praça, templo ou prefeitura.
3. **Ruas** crescendo a partir do centro.
4. **Lotes** ao longo das ruas, preenchidos por **tipos de construção** da época, com proporções realistas (ex.: muitas casas, poucos hospitais).
5. **Pessoas** distribuídas nas casas em **famílias**, com empregos ligados às construções (padeiro na padaria, policial na delegacia).

## Visual
- Começamos com **formas simples low-poly** por tipo de construção.
- Depois trocamos por **modelos do Blender ou da internet** (ver [06-modelos-3d.md](06-modelos-3d.md)), um pacote de modelos por época.
