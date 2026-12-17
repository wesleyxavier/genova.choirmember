# Casos de Uso — Kit de Ensaio v3 (Etapa 1 Completa)

## UC01 — Entrar e sair do modo Regente com PIN (`R16`, `R17`)
- **Ator:** Regente
- **Fluxo:** Seleciona modo Regente no menu do avatar → informa `REGENTE_PIN` no `PinModal` → `POST /api/auth/pin` valida com `crypto.timingSafeEqual` e cria cookie `iron-session` (7 dias). Após 5 erros do mesmo IP, `rateLimits` (TTL) bloqueia por 1 minuto (`429`). Sair chama `POST /api/auth/logout`.

## UC02 — Primeiro acesso e painel do Coralista (`C1–C5`)
- **Ator:** Coralista
- **Fluxo:** Em `/bem-vindo` (`C1`), informa nome opcional e escolhe naipe entre os naipes ativos de `GET /api/choir` (ou "Ainda não sei"). Em `/`, `/repertorio`, `/apresentacoes/[id]` e `/recados`, lê apenas apresentações publicadas, músicas ativas (sem rascunhos nem lixeira) e recados ativos, com cache offline em IndexedDB.

## UC03 — Configurar naipes, nomes e storage (`/configuracoes` · `R14`)
- **Ator:** Regente
- **Fluxo:** Cria, renomeia, reordena ou desativa naipes em `choirs.voices`, atualiza `regenteName` e `name`, conecta/desconecta Google Drive (ou seleciona Dropbox como opção) via `POST /api/choir`. Naipes com arquivos vinculados só podem ser desativados.

## UC04 — Cadastro individual e Biblioteca (`R5`, `R6`, `R7`)
- **Ator:** Regente
- **Fluxo:** Busca por título (sem acentos/maiúsculas), filtra (Todas, Falta material, Convertendo, Arquivadas), cadastra música individual (`R7`) com ou sem arquivos (incompleta vira `rascunho`), **bloqueia** cadastro com título duplicado (`titleNorm`), edita detalhe (`R6`: Informações, Arquivos, Apresentações, Histórico). PDF e áudio até **10 MB** cada (MP3, M4A, WAV, FLAC ou OGG); recados e observações até **200 caracteres**.

## UC05 — Importação do Computador e Google Drive com Revisão (`R8–R12`)
- **Ator:** Regente
- **Fluxo:** Escolhe origem (`R8`) → navega no Drive (`R9`, `drive.readonly`) → revisa estrutura reconhecida pelos `aliases` dos naipes (`R10`), corrige naipes, soma a música existente ou cria nova, escolhe virar apresentação ou biblioteca → confirma → copia originais intactos para `"Kit de Ensaio"` (`drive.file`), grava `importJobs` e `songs.assets` com `conversion: 'pendente'`.

## UC06 — Conversão Opus em Rust WebAssembly (Web Worker)
- **Ator:** Navegador do Regente
- **Fluxo:** Após cópia dos originais, Web Worker dedicado decodifica MP3/M4A/WAV via `AudioContext.decodeAudioData` e codifica em Opus via `libopus` WASM (64 kbps mono naipes; 96 kbps estéreo Playback/Completa), sobe para `"Kit de Ensaio"` e atualiza `songs.assets[].opus` e `conversion: 'pronto'`.

## UC07 — Montar e publicar Apresentações e Recados (`R2`, `R3`, `R4`, `R4b`, `R13`)
- **Ator:** Regente
- **Fluxo:** Cria/edita apresentação (`R3`), adiciona músicas pela gaveta (`R4b`), ordena lista, associa PDF geral, publica/despublica/marca como realizada/arquiva (`R4`) e publica recados (`R13`).

## UC08 — Lixeira oportunista e manual (`R15`)
- **Ator:** Regente
- **Fluxo:** Exclusão marca `deleteAt` (+30 dias) e oculta do coralista imediatamente. Ao abrir `/lixeira` (oportunista) ou clicar "Esvaziar agora" (manual), `POST /api/trash/purge` apaga primeiro os arquivos no Drive via `driveConnections.refreshTokenEnc` e depois remove o documento no MongoDB.
