# 13: Personagens e histórias

Decidido em 2026-12-05 ([decisão 0010](decisoes/0010-gravacao-reacoes-personagens.md)): o Lucas quer **acompanhar a história de alguns personagens e das famílias deles** para contar histórias nos vídeos.

## Personagens acompanhados ⭐

- Na ficha de qualquer pessoa há um botão **⭐ Acompanhar**.
- Os acompanhados aparecem numa **lista lateral**: clicou, a câmera vai até a pessoa.
- Quando acontece algo importante com um acompanhado, aparece um **aviso**, e o jogo pode **pausar sozinho** (configurável). Exemplos: casou, brigou, teve filho, ficou doente, descobriu algo, morreu.
- **Acompanhar a família inteira:** ao marcar alguém, dá para incluir pais, parceiro(a), filhos e netos. Quem nascer nessa família entra na lista automaticamente.
- Se o personagem morre, a história continua pelos **herdeiros**.

## Biografia (diário automático)

Cada pessoa acompanhada ganha uma **biografia** escrita pelo jogo, em português simples:

> **Mirela (ano 3 – ano 61)**
> Nasceu no ano 3, filha de Tavo e Lina. Era curiosa desde criança (Curiosidade 85).
> No ano 15, foi a primeira pessoa a domesticar uma vaca.
> No ano 19, casou-se com Doran. Tiveram 4 filhos.
> No ano 32, ficou furiosa quando Beto roubou duas vacas dela e pediu ao conselho que criasse uma lei contra roubo de gado.
> Morreu no ano 61, de velhice, respeitada como a "mãe dos pastores".

A biografia guarda **o porquê** de cada coisa (a emoção e o traço de personalidade que levaram à ação). É isso que transforma dados numa história.

## Árvore genealógica

- Tela com a **árvore da família**: avós, pais, irmãos, filhos, netos.
- Cada pessoa aparece com nome, anos de vida, profissão e um ícone da emoção mais marcante.
- Clicar em alguém da árvore abre a ficha ou vai até a pessoa no mapa.

## Linha do tempo da família

Todos os eventos da família em ordem, para virar **roteiro de vídeo**: "a saga da família Tavo em 5 gerações".

## Exportar
- Biografia e linha do tempo podem ser **exportadas em texto** (para roteiro e narração).

## O que já existe (versão 0.2)
- Ficha → **⭐ Acompanhar** ou **⭐ + família** (pais, parceiro(a), filhos). Filhos que nascerem entram sozinhos (`acompanharFilhos`).
- Lista **⭐ Acompanhados** no lado direito (clicar leva a câmera até a pessoa).
- **Aviso + pausa** de 30 s (configurável) quando algo importante acontece; botão "▶ Continuar agora" ou barra de espaço.
- Tudo vai para o **diário** (mesmo durante o "Avançar"), com o **motivo** (emoção e traço que levaram à ação).
- **📤 Exportar histórias** baixa dois arquivos:
  - `.md`: texto em português com fichas, linha do tempo e uma instrução pronta para colar numa IA e pedir o roteiro;
  - `.json`: os mesmos dados estruturados.
- **Biografia** e **árvore** (avós, pais, irmãos, filhos, netos) na ficha.
