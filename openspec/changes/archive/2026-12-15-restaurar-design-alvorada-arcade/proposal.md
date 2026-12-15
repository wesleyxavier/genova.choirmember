# Proposal — Restaurar Design Completo "Alvorada Arcade"

## Why
A refatoração para inglês/i18n/atômicos substituiu o layout aprovado "Alvorada Arcade" (commit `4aeb326` e `docs/design/`) por um layout genérico `slate/amber`.

## What Changes
1. Restaurar exatamente o layout, cabeçalho verde `#1F5236` (com borda `#E8913A`), tipografia (`font-serif-hero`, `Nunito`, `Reddit Mono`), classes `.coral-card` e `.coral-music-card`, cores (`#F8F1E6`, `#FCF8F2`, `#E07B2C`, `#F8E2C2`, `#F6E0BF`, `#E5EFE8`, `#EADDCB`, `#B83B35`), e estrutura responsiva (desktop + mobile `BottomNav`) do commit `4aeb326`.
2. Manter código 100% em inglês, i18n (`pt-BR`, `en-US`, `es-ES`) via `useI18n()`, seletor `PT | EN | ES`, botão `Modo coralista`/`Modo regente`, componentes atômicos (`atoms/`, `molecules/`, `organisms/`) e integração Dropbox/IndexedDB sem mocks.
3. Validar com Vitest (`npm test`), `npm run build` e Playwright E2E (`npm run test:e2e`) com screenshots desktop e mobile.
