# 03: Pessoas e personalidade

Cada pessoa é um indivíduo único. Ela tem 5 camadas:

```
┌─────────────────────────────┐
│ 1. Necessidades  (o corpo)  │  fome, energia, saúde…
│ 2. Personalidade (o jeito)  │  quem ela é
│ 3. Habilidades   (o talento)│  no que ela é boa
│ 4. Memória       (a história)│ o que viveu
│ 5. Relações      (as pessoas)│ quem ama, quem odeia
└─────────────────────────────┘
```

## 1. Necessidades (0 a 100)

| Necessidade | Se ficar ruim… |
|---|---|
| 🍖 Fome | procura comida; se não achar, pode roubar (depende da personalidade) |
| ⚡ Energia | dorme |
| ❤️ Saúde | procura cura; pode morrer |
| 🏠 Abrigo | procura ou constrói casa |
| 👥 Social | procura amigos, conversa |
| 🛡️ Segurança | foge, se junta a grupos, apoia a criação de guardas |

## 2. Personalidade (o modelo "Big Five")

Usamos o modelo mais aceito da psicologia, chamado **Big Five**, com 5 traços. Cada um vai de 0 a 100:

| Traço | Baixo (0) | Alto (100) | Efeito no jogo |
|---|---|---|---|
| **Abertura** | tradicional | curioso, criativo | inventa coisas, aceita regras novas, explora |
| **Responsabilidade** | desleixado | organizado, disciplinado | trabalha mais, respeita leis, bom em profissões de ordem |
| **Extroversão** | reservado | sociável | faz mais amigos, vira líder com mais facilidade |
| **Amabilidade** | competitivo, frio | gentil, cooperativo | ajuda os outros; baixo = mais chance de brigar e roubar |
| **Instabilidade emocional** | calmo | ansioso, explosivo | reage forte ao estresse; brigas, pânico em desastres |

**Exemplo:** a *Ana* tem Responsabilidade 90 e Amabilidade 80. Quando a vila começa a sofrer com roubos, ela tende a apoiar uma regra e pode se oferecer para ser guarda. O *Beto* tem Amabilidade 15 e Instabilidade 85: com fome, tem muito mais chance de roubar e brigar.

### Herança e mutação
O filho recebe uma mistura da personalidade dos pais + um pouco de aleatoriedade (mutação). O jogador configura **quanto** de mutação existe.

### Personalidade muda com a vida (Fase 3+)
Traumas, sucesso e convivência alteram os traços aos poucos. Quem sofreu muitos roubos fica menos confiante (Amabilidade cai).

## 3. Habilidades
Ex.: coleta, caça, construção, liderança, luta, cura, ensino. Melhoram com a prática. Ajudam a definir profissões.

## 4. Memória
Pessoas lembram **eventos importantes** (não tudo):
- "Carlos me deu comida quando eu tinha fome" → gosta mais do Carlos
- "Beto roubou minha comida" → desconfia do Beto, quer punição
- "Um meteoro destruiu minha casa" → medo, busca segurança

A memória vai sumindo com o tempo, menos os eventos marcantes.

## 5. Relações
Cada par de pessoas que se conhece tem um valor de **-100 (inimigo) a +100 (melhor amigo)**. Tipos: família, casal, amigo, rival, colega de trabalho.

## Como uma pessoa decide (resumo)

Cada tick ela dá uma "nota" para cada ação possível e escolhe a maior:

```
nota(comer)  = fome × 1.0
nota(roubar) = fome × (100 - amabilidade) × (1 - medo_de_punição)
nota(dormir) = (100 - energia)
nota(trabalhar) = responsabilidade × necessidade da vila
...
```

É assim que a mesma situação gera comportamentos diferentes: tudo depende da personalidade. Isso se chama **Utility AI**: decidir pela ação mais útil no momento.

## Ficha da pessoa (o que o jogador vê ao clicar)
Nome, idade, família, profissão, as barras de necessidade, os 5 traços, últimas memórias, melhores amigos e inimigos.
