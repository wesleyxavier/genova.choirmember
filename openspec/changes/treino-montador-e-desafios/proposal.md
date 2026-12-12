# Proposal: Montador de Treino, Tela de Treino de Afinação e Modo Desafio

## Contexto
Entregar as Etapas 2 e 4 previstas no PRD:
- **UC-09 (`/montador`)**: Studio de montagem e sincronização do pacote de treino (partitura + mapeamento MP3 em voz/ritmo + comparação com partitura oficial + edição de retângulos no Piano Roll com altura MIDI e duração exatas + validação e publicação).
- **UC-10 (`/treinar/[id]`)**: Tela de Treino de Afinação com calibração de latência, ajustes de oitava/tolerância, piano roll sincronizado e linha da voz em tempo real (microfone Web Audio + simulador determinístico para ensaio/testes).
- **UC-11 (`/desafios`)**: Repertório em trilha de fases, XP, ofensiva e conquistas.

## Escopo
- Domínio puro de treino (`treino.service.ts`: conversão MIDI/Hz/cents, avaliação de afinação, validação de pacote de treino, extração/comparação de notas, cálculo de XP/ofensiva/conquistas).
- Persistência de pacotes de treino e progresso de desafios no `IndexedDB` / `localStorage` com seed inicial em uma música (`Aleluia, Louvemos ao Senhor`) para uso imediato.
- Rotas `/montador`, `/treinar` (redireciona/seleciona música), `/treinar/[id]` e `/desafios`, habilitando os botões em `TopNav`, `BottomNav`, `TelaInicio` e `TelaGerenciar`.
- Testes unitários (Vitest) 100% e E2E (Playwright) cobrindo UC-09, UC-10 e UC-11.
