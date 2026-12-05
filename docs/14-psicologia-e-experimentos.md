# 14: Psicologia e experimentos

Decidido em 2026-12-05 ([decisão 0011](decisoes/0011-psicologia-cidades-epocas.md)): o simulador deve servir para **testar teorias de psicologia e de sociedade**, de um jeito parecido com a vida real, e virar vídeos.

## ⚠️ Regra de honestidade (vale para todos os vídeos)

O simulador é um **modelo simplificado**. Ele mostra **o que acontece SE as pessoas seguirem as regras que nós programamos**. Isso serve para:
- ✅ ilustrar uma teoria de um jeito visual
- ✅ levantar perguntas ("e se…?")
- ❌ **não prova** que a teoria é verdadeira no mundo real

Nos vídeos, falar algo como: *"numa simulação com estas regras, aconteceu isto"*. Algumas teorias abaixo são **contestadas** por cientistas, e o vídeo deve dizer isso quando for o caso.

## Teorias que dá para simular

| Teoria (autor, ano) | O que diz, simples | Como simular aqui | O que o simulador precisa |
|---|---|---|---|
| **Caverna dos Ladrões** (Sherif, 1954) | Dois grupos que competem viram inimigos; um objetivo em comum os une de novo | Duas tribos competindo pelo mesmo pasto; depois uma seca que só se vence juntos | Identidade de grupo, competição por recurso, eventos |
| **Grupo mínimo / Identidade social** (Tajfel, anos 1970) | Basta dividir pessoas em grupos, até por um motivo bobo, para elas favorecerem "os seus" | Pintar metade da vila de azul, sem nenhuma outra diferença, e medir a ajuda entre grupos | Marcar grupos; medir ajuda/confiança dentro e fora |
| **Hipótese do contato** (Allport, 1954) | Conviver com o outro grupo (em igualdade) reduz o preconceito | Misturar dois povos por casamentos/comércio e medir a desconfiança com o tempo | Opinião sobre outros grupos; convivência |
| **Tragédia dos comuns** (Hardin, 1968) | Um recurso de todos é esgotado se cada um pensa só em si | Pasto comunitário para as vacas: cada pastor põe mais vacas, o pasto acaba | Pasto que se esgota; vacas; egoísmo × cooperação |
| **Dilema do prisioneiro / olho por olho** (Axelrod, anos 1980) | Cooperar e retribuir ("faço o que você fez") vence a longo prazo | Trocas entre pessoas que podem trair; quem trai ganha reputação ruim | Trocas, reputação, memória de quem traiu |
| **Conformidade** (Asch, 1951) | Muita gente concorda com o grupo mesmo achando que ele está errado | Uma crença errada que a maioria tem: os novos adotam? Quem resiste? | Crenças, pressão do grupo, traços que resistem |
| **Efeito espectador** (Darley e Latané, 1968) | Quanto mais gente vendo alguém em perigo, menor a chance de alguém ajudar | Alguém é atacado na praça: mais testemunhas = menos ajuda? | Pedido de ajuda, contar testemunhas |
| **Frustração-agressão** (Dollard e outros, 1939) | Quando a pessoa é impedida de conseguir o que precisa, a raiva e a agressão sobem | Fome + ver o vizinho com comida sobrando → raiva → roubo ou briga | Já combina com as emoções e reações em cadeia |
| **Hierarquia de necessidades** (Maslow, 1943) | Primeiro o básico (comida, segurança), depois amizade, respeito, realização | Pessoas só se preocupam com arte ou religião com a barriga cheia | Necessidades em camadas (a teoria rígida é contestada; usar como guia) |
| **Número de Dunbar** (Dunbar, anos 1990) | Uma pessoa mantém cerca de 150 relações estáveis | Limite de relações; vilas que passam de ~150 se dividem ou criam leis | Limite de relações por pessoa |
| **Difusão de inovações** (Rogers, 1962) | Ideias novas se espalham em curva: inovadores → maioria → atrasados | Domesticar vacas: quem adota primeiro? Quanto demora até todos? | Descobertas que se espalham por conversa |
| **Contágio emocional** (Hatfield e outros, anos 1990) | Emoções passam de pessoa para pessoa | Pânico ou alegria se espalhando por uma cidade | Emoções que contagiam nas conversas |
| **Janelas quebradas** (Wilson e Kelling, 1982) *(contestada)* | Sinais de desordem incentivam mais crimes | Cidade com lixo e casas abandonadas vs. cidade cuidada | Ambiente que mostra "cuidado" |
| **Obediência à autoridade** (Milgram, anos 1960) | Muitos obedecem a uma autoridade mesmo contra a consciência | Um líder ordena algo cruel: quem obedece? Quem recusa? | Líderes, ordens, conflito ordem × amabilidade |

## Ferramentas de experimento (para o simulador)

- **Grupo controle × grupo teste:** o mesmo mundo (mesma seed), mudando só uma coisa.
- **Repetições:** rodar 10, 50 ou 100 vezes e ver a média (uma vez só pode ser sorte).
- **Marcar grupos:** pintar e acompanhar um grupo específico.
- **Medidores sociais:** confiança, preconceito entre grupos, cooperação, crimes, ajuda.
- **"Injetar" uma pessoa:** colocar alguém com uma personalidade escolhida (ex.: um líder carismático e cruel) e ver o efeito.
- **Relatório do experimento:** pergunta, regras usadas, resultado, gráficos. Pronto para mostrar no vídeo.
