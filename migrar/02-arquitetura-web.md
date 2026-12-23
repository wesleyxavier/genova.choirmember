# 02 — Arquitetura do Web (`apps/web`)

Este documento descreve a arquitetura do frontend SPA/PWA servido pela CDN estática da Vercel no projeto `genova-choirmember-web`.

## 1. Stack e Organização

- **Build e runtime:** Vite 7 + React 19 + TypeScript + Tailwind CSS 4 + React Router 7.
- **PWA offline:** `vite-plugin-pwa` com estratégia `injectManifest` apontando para `src/infrastructure/pwa/sw.ts` (Serwist).
  - `manifest: false`: usa o arquivo estático `public/manifest.webmanifest`.
  - `globPatterns`: `**/*.{html,js,css,svg,ttf,otf,woff2,webmanifest}`.
  - `globIgnores`: `wasm/**` (o encoder Opus é exclusivo do regente e fica fora do precache).
  - `maximumFileSizeToCacheInBytes`: `5 MiB`.
- **Clean Architecture + Atomic Design:**
  - Componentes em `apps/web/src/client/presentation/components/` separados em `atoms/`, `molecules/` e `organisms/`.
  - Camadas de aplicação, DI e infraestrutura isoladas dos componentes visuais.
- **Internacionalização (i18n):**
  - Suporte obrigatório a `pt-BR`, `en-US` e `es-ES` via `apps/web/src/client/i18n/`.
  - Zero strings hardcoded na interface.
  - Seletor compacto (`PT | EN | ES`) no menu do avatar.

## 2. Áudio Opus em Rust/WASM

- Fonte Rust: `crates/opus-wasm/`.
- Artefato compilado: `apps/web/public/wasm/opus_encoder.wasm`.
- Conversão executada no navegador antes do upload:
  - Formato: **Opus estéreo**.
  - Bitrate máximo: **`96 kbps`** (áudios abaixo de `96 kbps` mantêm o bitrate original).
  - Nunca converter para mono.
- O arquivo `.wasm` fica fora do precache do service worker para reduzir o tamanho inicial offline dos coralistas.

## 3. Leitura de `/config.json` (Same-Origin)

- No carregamento, a SPA lê `/config.json`.
- Em produção na Vercel (Opção B), `apiBaseUrl` deve ficar **vazio (`""`)**.
- Com `apiBaseUrl` vazio, o navegador chama `/api/*` na mesma origem do frontend.
- O `apps/web/vercel.json` encaminha `/api/*` e `/config.json` para a URL pública da API via rewrites.

Essa abordagem preserva o cookie de sessão `coral_session` sem depender de CORS cross-site.

## 4. Fontes Locais (`Inter`)

As fontes ficam empacotadas localmente para funcionar offline e evitar requisições externas:

- `google/inter-latin.woff2`
- `google/inter-latin-ext.woff2`
- Peso mínimo utilizado: **`600`**.

O build inclui `woff2` no precache do PWA.

## 5. Build e Testes

Comandos em `apps/web`:

- Typecheck + build de produção: `npm run build` (executa `tsc -p tsconfig.json --noEmit && vite build` com saída em `dist/`).
- Testes unitários: `npm test` (`vitest run`).
- Preview local: `npm run preview`.

> [!NOTE]
> Execute os testes apenas ao final de toda a implementação, conforme [07-validacao-e-revisao.md](./07-validacao-e-revisao.md).

## Referências Relacionadas

- Arquitetura da API: [01-arquitetura-api.md](./01-arquitetura-api.md)
- Regras Vercel e segurança: [03-regras-vercel-e-seguranca.md](./03-regras-vercel-e-seguranca.md)
- Deploy em produção: [06-deploy-producao-vercel.md](./06-deploy-producao-vercel.md)
