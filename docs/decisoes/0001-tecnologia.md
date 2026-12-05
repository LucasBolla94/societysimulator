# Decisão 0001: Tecnologia: Three.js + TypeScript, app de desktop

- **Data:** 2026-12-05
- **Status:** ✅ aceita

## Contexto
Queremos um simulador 3D rodando no desktop (Windows). As opções eram: Godot, Unity ou Three.js (3D com JavaScript/TypeScript).

## Decisão
Usar **Three.js + TypeScript + Vite**, empacotado como app de desktop (Electron ou Tauri, a decidir na Fase 1).

## Por quê
- O Claude (que programa) consegue **testar e ver** o resultado enquanto constrói; com Godot/Unity programaria "no escuro".
- Muda rápido: alterou o código, vê na hora.
- Lê modelos `.glb` do Blender sem complicação.
- Vira programa de Windows no final.

## Consequências
- Para muitos milhares de pessoas, talvez precisemos otimizar (simulação em *Web Worker*, desenho com *instancing*). Já está previsto na arquitetura.
- Se um dia o projeto precisar de muito mais desempenho, a simulação (separada do visual) pode ser reaproveitada.
