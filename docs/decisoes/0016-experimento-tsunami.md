# 0016 · Experimento: tsunami anunciado

- **Data:** 2026-12-06
- **Status:** ✅ aceita

## Contexto
O Lucas pediu: "rodar uma cidade com 500 pessoas; o experimento é avisar que em 50 anos um tsunami vai atingir a cidade. Eles têm que ser livres para escolher prefeitos e decidir se vão fazer algo ou não."

## Decisão
1. Novo módulo `src/simulacao/tsunami.ts`, ligado ao Modo Cidade por `cidade.tsunami` (opcional, como `m.cidade` no Gênese).
2. Preset `cidade_tsunami`: 500 pessoas, ano de 60 dias, cidade "Porto Esperança" na costa (terreno com praia a leste e morro a oeste).
3. **Nenhuma decisão é do jogador.** Cada pessoa tem um "alerta" (0–100) que muda com:
   - confiança na ciência;
   - desconto do futuro;
   - esquecimento;
   - notícias e céticos;
   - conversas (modelo de confiança limitada de Deffuant);
   - escola e família;
   - a proteção que ela vê.
4. Decisões livres:
   - **das famílias:** mudar de bairro, ir embora;
   - **do povo:** votar, protestar, fugir no alarme;
   - **do prefeito:** a % da verba e a ordem das obras.
5. Nova plataforma política **"Proteger do Tsunami"**, e o candidato ativista entra quando nenhum candidato defende a proteção.
6. Quatro obras com custo e efeito: sirenes, treinos, muro e realocação.
7. A onda é física simples: altura efetiva = real − muro; o alcance é proporcional; as chances de sobreviver dependem do lugar onde a pessoa está.

## Correções feitas junto (achadas ao rodar 50 anos)
- **Eleição com um candidato só:** `presoAte` começa em −1, e o filtro `!presoAte` excluía todo mundo. Agora compara com o minuto atual. Isso afetava todas as cidades desde a v0.5.
- **Nenhum bebê com ano curto:** a gestação era de 270 dias fixos. Agora é no máximo 75% do ano, e a chance diária de gravidez escala com a duração do ano.
- **Desemprego crescendo sem parar em décadas:** fábricas e escritórios agora abrem vagas quando há gente procurando emprego. O que produzem é vendido para fora da cidade.
- **Fome em massa depois de um desastre:** ajuda humanitária por 4 meses, dinheiro de fora e reconstrução de mercados, padarias e hospital primeiro.

## Por quê
- O pedido é sobre **liberdade de escolha**, então tudo sai de regras individuais, sem roteiro.
- O resultado precisa variar com a seed: em algumas cidades o muro sai, em outras o povo esquece.
- Os modelos usados são da ciência social (desconto do futuro, confiança limitada, voto por proximidade de opinião), e as limitações estão documentadas.

## Consequências
- O modo Cidade ganha um caminho para outros experimentos "anunciados" (enchente, terremoto, crise climática).
- O ano de 60 dias deixa o tempo da vida (idade, gerações) mais rápido que o tempo do dia a dia. Isso está documentado em [20-experimento-tsunami](../20-experimento-tsunami.md).
