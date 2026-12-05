# 16: Emoções (como estão programadas e por quê)

Decidido em 2026-12-05 ([decisão 0012](decisoes/0012-versao-0-2.md)): 6 emoções, programadas **o mais perto possível do que a psicologia sabe**. Código: `src/simulacao/emocoes.ts` e `src/simulacao/comportamento.ts`.

## As 6 emoções

| Emoção | Sobe quando… | Muda o comportamento assim |
|---|---|---|
| 😊 Felicidade | come depois de fome, conversa com amigos, casa, tem filho, recebe ajuda, domestica um animal | explora mais, conversa mais, é mais generoso(a), tem mais filhos |
| 😠 Raiva | é roubado(a), agredido(a), passa fome, vê alguém de outro povo comer "a sua" comida | briga, rouba (se tiver fome e pouca amabilidade), fofoca, separa casais |
| 🤔 Curiosidade | vê animais grandes, estrangeiros, meteoro, chuva de comida, alguém ensinando algo | explora, tenta domesticar, aprende idiomas mais rápido |
| 😨 Medo | vê briga, é atacado(a), meteoro, animal dá coice | procura o grupo, foge de brigas, rouba e briga menos |
| 😢 Tristeza | perde alguém querido (luto), solidão, separação, culpa por roubar | se recolhe, dorme mais, explora menos; quem é gentil vem consolar |
| ❤️ Amor | namoro, casamento, nascimento de filho | fica perto do par, tem mais filhos, defende a família |

## O que a ciência diz e como usamos

**1. Cada emoção tem duração própria.** Um estudo com 233 estudantes (Verduyn e Lavrijsen, 2014) comparou 27 emoções: a **tristeza foi a que mais durou** (em média ~120 horas), a alegria ~35 horas, e **medo, surpresa e irritação estão entre as mais curtas**. O que faz uma emoção durar é a **ruminação** (ficar remoendo).

→ No jogo, cada emoção volta ao normal com uma **meia-vida** diferente (horas do jogo, configurável):

| Emoção | Meia-vida padrão |
|---|---|
| Medo | 2 h |
| Curiosidade | 4 h |
| Raiva | 8 h (o **rancor** fica guardado nas relações, não na emoção) |
| Felicidade | 12 h |
| Tristeza | 40 h |
| Amor (paixão do momento) | 48 h (o vínculo duradouro fica nas relações) |

E quem tem **Instabilidade** alta "rumina": as emoções negativas duram até 80% mais.

**2. Raiva e medo empurram para lados opostos.** Pela teoria das tendências de avaliação (Lerner e Keltner, 2000 e 2001), raiva e medo, mesmo sendo as duas "negativas", **têm efeitos opostos sobre o risco**: quem está com raiva se sente no controle e arrisca mais; quem está com medo vê perigo em tudo e evita riscos.

→ No jogo: raiva **aumenta** a nota de brigar e roubar; medo **diminui** as duas e faz a pessoa procurar o grupo.

**3. Emoções positivas ampliam (broaden-and-build).** Segundo Fredrickson (1998, 2001), alegria, interesse e amor **ampliam o repertório de pensamentos e ações** (brincar, explorar), e isso ajuda a descobrir coisas novas e a construir recursos.

→ No jogo: felicidade e curiosidade aumentam a exploração; quem está muito curioso é quem tenta domesticar animais primeiro (e descobre a domesticação).

**4. Frustração gera agressão** (Dollard e outros, 1939). → Fome prolongada aumenta a raiva aos poucos.

**5. Emoções contagiam** (Hatfield e outros). → Numa conversa, as emoções de quem ouve chegam um pouco mais perto das de quem fala (mais forte entre pessoas próximas). Configurável: `contagioEmocional`.

**6. Personalidade × emoção.**
- A personalidade define o **nível de repouso** (ex.: extrovertidos são mais felizes em média; instáveis têm mais medo e tristeza de base).
- E a **força** com que cada acontecimento bate (ex.: Instabilidade alta → raiva e medo mais fortes; Amabilidade alta → mais amor; Abertura alta → mais curiosidade).

## Reações em cadeia (exemplo real do jogo: o roubo)

1. Alguém com **fome + raiva**, pouca **amabilidade** e pouca **responsabilidade** rouba comida (ou um animal) de quem tem.
2. Se a vítima ou testemunhas virem: a vítima sente **raiva** forte e o afeto pelo ladrão cai; as testemunhas também passam a desgostar do ladrão.
3. A vítima **escolhe uma reação** pela emoção + personalidade:
   - **brigar** (raiva alta, amabilidade baixa, instabilidade alta, pouco medo)
   - **contar para todos** (extroversão, responsabilidade) → a fofoca espalha a má fama do ladrão
   - **perdoar** (amabilidade alta)
4. Numa briga: quem perde se machuca e sente medo; testemunhas sentem medo; **a família de quem perdeu passa a odiar quem venceu** → rixas entre famílias. Pode haver morte, e então vem o luto, a raiva da família e o desejo de vingança.
5. Casais em que o afeto despenca **se separam**.

## Limites (para ser honesto nos vídeos)
- É um **modelo simplificado**: os números foram escolhidos para dar o efeito certo, não medidos em pessoas reais.
- Os tempos de duração seguem a **ordem** encontrada nos estudos (tristeza mais longa, medo mais curto), não os valores exatos.

## Fontes
- Verduyn, P. & Lavrijsen, S. (2014). *Which emotions last longest and why: The role of event importance and rumination.* Motivation and Emotion.
- Lerner, J. S. & Keltner, D. (2000). *Beyond valence: Toward a model of emotion-specific influences on judgement and choice.* Cognition & Emotion.
- Lerner, J. S. & Keltner, D. (2001). *Fear, anger, and risk.* Journal of Personality and Social Psychology.
- Fredrickson, B. L. (1998, 2001). *The broaden-and-build theory of positive emotions.*
- Dollard, J. e outros (1939). *Frustration and Aggression.*
- Hatfield, E., Cacioppo, J. & Rapson, R. (1994). *Emotional Contagion.*
