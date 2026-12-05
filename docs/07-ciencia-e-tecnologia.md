# 07: Ciência e tecnologia (com o mundo real)

Decidido em 2026-12-05 ([decisão 0006](decisoes/0006-ciencia-real-e-descobertas.md)).

## A ideia

As pessoas **descobrem e inventam** coisas sozinhas, e **as regras do mundo são as do mundo real**: elementos da tabela periódica, materiais reais, temperaturas reais, física real (simplificada).

## O limite honesto: não simulamos átomos

Simular cada átomo é impossível em qualquer computador. O que fazemos é o que os bons jogos de ciência fazem:

> **O mundo é feito de materiais reais com propriedades reais, e cada descoberta exige pré-requisitos reais.**

**Exemplo: o bronze**
- O mapa tem **cobre** e **estanho** em lugares reais de geologia (minérios em montanhas, não no meio do lago).
- O cobre derrete a **1.085 °C**. Fogueira simples não chega lá (~600–900 °C).
- Então primeiro alguém precisa inventar o **forno** (fogo + argila + ventilação).
- Com o forno, misturar cobre + estanho → **bronze**, que é mais duro que o cobre puro → ferramentas e armas melhores.
- Se o mapa **não tiver estanho**, essa sociedade **não descobre o bronze**, a não ser que faça comércio com outra que tenha. Exatamente como na história real.

## Camadas do mundo real

| Camada | O que guarda | Exemplo |
|---|---|---|
| **Elementos** | os 118 da tabela periódica, com dados reais (símbolo, massa, ponto de fusão, densidade, abundância na crosta) | Fe: ferro, funde a 1.538 °C |
| **Materiais/minerais** | onde os elementos aparecem na natureza | hematita (minério de ferro), cassiterita (minério de estanho), argila, areia |
| **Processos** | transformações reais com condições | fundir (temperatura), ligar metais, cozinhar argila, fermentar, destilar |
| **Física simplificada** | gravidade, calor, alavancas, roda, fluxo de água, eletricidade básica | um moinho precisa de rio com correnteza |
| **Biologia** | plantas reais, domesticação, doenças e higiene | trigo selvagem → agricultura; água suja → doença |

Os dados reais ficam em arquivos (ex.: `dados/elementos.json`), separados do código, para conferir e corrigir.

## Como uma descoberta acontece

1. **Curiosidade:** pessoas com **Abertura** alta experimentam mais.
2. **Oportunidade:** precisa ter o material por perto e a necessidade ("está frio" → fogo, roupas).
3. **Tentativa:** experimentos com chance de sucesso; falhas também ensinam.
4. **Descoberta:** vira conhecimento **da pessoa**.
5. **Espalhar:** ensinando, imitando, depois com escrita e escolas. **Se quem sabe morre sem ensinar, o conhecimento se perde.**

## Árvore de descobertas (exemplo, vai crescer muito)

```
pedra lascada → fogo → cozinhar → cerâmica → forno → cobre → bronze → ferro → aço
                  └→ agricultura → celeiro → escrita → matemática → ...
roda → carroça → estradas
ímã + cobre → eletricidade → motor → ...
```

Cada item terá: pré-requisitos (conhecimentos + materiais + condições físicas), o que libera e o efeito na sociedade.

## Até onde vai a tecnologia

Decidido (decisão 0009): **sem teto**. Eles podem inventar qualquer coisa que **a física permita**, inclusive tecnologias do futuro. Nada de magia nem coisas impossíveis (máquina do tempo, mais rápido que a luz).

## Domesticação de animais

Só existem **vacas e ovelhas** (decisão 0009), e no começo elas são **selvagens**: fogem e dão coices.

```
caçar → observar o rebanho → cercar/encurralar → amansar filhotes → criar em cercado
      → leite, lã, couro, carne sem precisar caçar → reprodução controlada → raças melhores
```
- Quem tem **Abertura** e **Curiosidade** altas tenta primeiro.
- Precisa de pré-requisitos reais: cerca (madeira + ferramenta), comida para os animais (pasto).
- Dono de rebanho = **riqueza**. Isso cria desigualdade, roubo de gado e as primeiras leis de propriedade.

## Crenças erradas

Decidido em 2026-12-05 ([decisão 0008](decisoes/0008-velocidades-populacao-crencas.md)): as pessoas **podem acreditar em explicações erradas** (ex.: "a doença vem do ar ruim"), e a ciência vai corrigindo com o tempo. A opção `descobertasSempreCorretas` desliga isso para testes.

## Configurável

- Velocidade das descobertas (realista, rápida, muito rápida)
- Quais materiais existem no mapa (para testes: "mundo sem ferro")
- Começar já com algumas descobertas
