# Design: Montador de Treino, Treino de Afinação e Desafios

## Arquitetura (Clean Architecture + DIP)
- **Domain**:
  - `src/domain/entities/treino.ts`: `NotaTreino` (`id`, `inicioSeg`, `duracaoSeg`, `midi`, `silaba`, `origem`: `"partitura" | "audio" | "manual"`), `PacoteTreino` (`id`, `musicaId`, `naipe`, `offsetMs`, `precisaRevisao`, `publicado`, `notas`, `atualizadoEm`), `ProgressoDesafio` (`xpTotal`, `ofensivaDias`, `musicasConcluidasIds`, `conquistasIds`).
  - `src/domain/services/treino.service.ts`:
    - `midiParaFrequenciaHz(midi)`, `frequenciaHzParaMidi(hz)`, `midiParaNomeNota(midi)` (ex.: `67 -> "Sol4"`).
    - `calcularDesvioCents(hzCantado, midiAlvo, oitavaOffset)`: retorna cents (`+4`, `-12`, `0`) e status (`"no_tom" | "acima" | "abaixo"`).
    - `validarPacoteTreino(notas, duracaoAudioSeg)`: verifica sobreposição de notas no mesmo naipe, sílabas vazias e notas fora da duração.
    - `compararComPartituraOficial(notasExtraidas, notasOficiais)`: calcula aderência % e destaca divergências.
    - `calcularXpTreino(percentualNoTom)`.
- **Infrastructure**:
  - `src/infrastructure/db/pacote-treino.repository.ts`: persistência em `localStorage` / `IndexedDB` com seed de pacote publicado para `Aleluia, Louvemos ao Senhor` (`Soprano`, `Contralto`, `Tenor`, `Baixo`).
- **Presentation**:
  - `TelaMontador.tsx` -> `/montador` (seletor de música/naipe, importação JSON/MusicXML simplificado + extrator MP3 simulado/WebAudio, comparação com partitura oficial, editor de retângulos no Piano Roll com ajuste de início/duração/MIDI/sílaba/offset, validação e publicação).
  - `TelaTreinar.tsx` -> `/treinar/[id]` (calibração de latência, gaveta de ajustes oitava/tolerância, canvas/SVG Piano Roll rolando com retângulos + sílabas + cursor "Agora" + linha da voz em tempo real via `AudioContext` ou modo simulador de voz).
  - `TelaDesafios.tsx` -> `/desafios` (trilha de nós por apresentação, balão da música, XP/ofensiva e aba Conquistas).
