# Design — E2E Criação de Dados de Teste

- `apps/web/e2e/etapa1.spec.ts`: usa `page.route("**/api/storage/providers", ...)` retornando `{ activeProviders: ["dropbox"] }` e `page.route("**/api/storage/dropbox/upload", ...)` retornando sucesso, permitindo criar apresentações e músicas reais no `IndexedDB` pela UI e validar todas as telas com screenshots.
