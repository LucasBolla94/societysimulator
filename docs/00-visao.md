# 00: Visão do projeto

## Em uma frase

Um aquário de sociedade em 3D: você configura o mundo, dá play e observa pessoas com personalidade própria formarem vilas, criarem regras e instituições (polícia, juízes, bombeiros…) e crescerem até virar cidades, sem ninguém mandar.

## O foco

**A sociedade é o centro.** Animais (vacas e ovelhas, que eles precisam aprender a domesticar), natureza e gráfico existem para dar contexto e beleza, mas a pergunta principal do jogo é:

> *"O que acontece com uma sociedade se eu mudar X?"*

Exemplos de perguntas que o jogador deve conseguir testar:
- Uma população com pessoas mais agressivas cria polícia mais cedo?
- Se a comida for escassa, surgem roubos? E depois, leis contra roubo?
- Uma cidade moderna sem bombeiros aguenta quanto tempo?
- O que acontece se eu jogar uma seca numa sociedade que já tem governo?

## Para que serve

**Gravar vídeos** de histórias e experimentos (decisão 0009). Por isso o simulador precisa ser ótimo para **montar situações** e **filmar** ([12-cenarios-e-gravacao.md](12-cenarios-e-gravacao.md)).

## Pilares

1. **Emergência, não roteiro.** Nada é programado como "no ano 50 surge a polícia". A polícia surge *porque* houve crimes e as pessoas precisaram de alguém para impedi-los.
2. **Pessoas com personalidade.** Cada pessoa é única: personalidade, memórias, amizades, inimizades, profissão, família.
3. **Configurar e deixar rodar.** O jogador é um observador/deus, não um prefeito microgerenciando.
4. **Simulações como experimento.** Poder rodar o mesmo mundo várias vezes (mesma *seed*) mudando um botão e comparar os resultados.
5. **Dois pontos de partida.** Começar do zero (pré-história) **ou** começar numa cidade moderna já pronta. Ver [05-modos-de-simulacao.md](05-modos-de-simulacao.md).
6. **Feito para gravar.** Cenários, câmeras de cinema, modo limpo e replay pela seed.
7. **Pessoas que conversam.** Nomes, emoções e idiomas próprios que nascem, mudam e se misturam ([11-idiomas-e-conversas.md](11-idiomas-e-conversas.md)).

## Papel do jogador (deus)

- **Antes de dar play:** configura população, comida/recursos, mutação e evolução, personalidades iniciais e modo de início.
- **Durante:** controla a velocidade do tempo (pausa, câmera lenta 0.1x até 500x; 1 dia = 2 min em 1x), usa poderes de deus (meteoro, chuva de comida, seca, doença, incêndio, bênção…) e inspeciona qualquer pessoa (clicar e ver personalidade, memórias e relações).
- **Depois:** gráficos e linha do tempo com os eventos marcantes ("Ano 12: primeira lei criada").

## Estilo visual

Low-poly fofo, colorido e leve. Começamos com formas simples geradas no código e depois trocamos por modelos do Blender ou da internet (ver [06-modelos-3d.md](06-modelos-3d.md)).

## Plataforma

Desktop (Windows primeiro). Ver [decisoes/0001-tecnologia.md](decisoes/0001-tecnologia.md).

## O que o projeto NÃO é (por enquanto)

- Não é multiplayer.
- Não é um jogo onde você controla uma pessoa.
- Não é um city builder clássico (tipo SimCity) onde você constrói tudo; aqui **eles** constroem.
- Não precisa de realismo gráfico. O realismo que importa é o **comportamental**.
