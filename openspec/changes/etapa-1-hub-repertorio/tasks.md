## 0. Branch
- [ ] Create worktree at `worktrees/feature/etapa-1-hub-repertorio` (`openspec-worktree`)
- [ ] Base: `develop`

## 1. Backend Offline (Supabase + Docker)
- [ ] Configurar `supabase/config.toml` e `supabase/seed.sql` (dev 100% offline via Docker)
- [ ] Criar migration inicial com tabelas `corais`, `membros`, `acessos`, `pastas`, `musicas`, `arquivos` e RLS + políticas na mesma migration
- [ ] Configurar buckets privados `partituras` e `audios` com políticas RLS de Storage
- [ ] Implementar Edge Function `validar-codigo` (normalização, hash, rate limit 5 erros/1 min, sessão anônima em `acessos`)
- [ ] Configurar job `pg_cron` para exclusão definitiva da Lixeira após 30 dias

### 1.1 Commit Group 1
- [ ] `git commit -m "feat(supabase): schema, RLS, storage, validar-codigo and pg_cron"`
- [ ] `git push`

## 2. Scaffold PWA + Design System ("Alvorada Arcade")
- [ ] Inicializar workspace `pnpm` e app Next.js em `apps/web` com Tailwind CSS, Serwist e `@supabase/supabase-js`
- [ ] Configurar tokens de cor, tipografia (`Ranchers`, `Capriola`, `Reddit Mono`) e componentes base de [docs/design-system.md](../../../docs/design-system.md)
- [ ] Criar `.env.example` em `apps/web/.env.example`

### 2.1 Commit Group 2
- [ ] `git commit -m "feat(web): nextjs pwa scaffold and alvorada arcade design system"`
- [ ] `git push`

## 3. Telas do Coralista (Tela 0, Tela 1, Tela 2)
- [ ] Implementar Tela 0 (Primeiro acesso): código do coral, escolha de naipe padrão, bloqueio 5 erros e suporte a link direto `/m/[id]`
- [ ] Implementar Tela 1 (Repertório): cabeçalho verde, busca sem acentos, seletor `Meu naipe`, abas de pasta + `Arquivo`, selos `Novo`/`Atualizado`, modo offline e estados vazios/loading
- [ ] Implementar Tela 2 (Estudo): PDF.js (rolagem + zoom +/−), player fixo (`preservesPitch`), troca de naipe mantendo posição/velocidade/A-B, ±10 s, loop A-B, observação expansível, compartilhamento, download offline e Media Session API

### 3.1 Commit Group 3
- [ ] `git commit -m "feat(web): acesso, repertorio and estudo pdf+audio screens"`
- [ ] `git push`

## 4. Painel do Regente (Tela 3)
- [ ] Implementar login Google do regente e guarda de acesso por `membros`
- [ ] Implementar gestão de pastas (criar, renomear, ordenar, arquivar/desarquivar)
- [ ] Implementar formulário de música: PDF (até 10 MB), conversão de áudio para AAC mono 64 kbps, substituição sem alterar link permanente, controle de cota (300 MB/coral) e barra de progresso
- [ ] Implementar Lixeira (remover/restaurar) e troca de código do coral (invalidando sessões anônimas)

### 4.1 Commit Group 4
- [ ] `git commit -m "feat(regente): pasta/musica crud, aac conversion, quota, lixeira and code reset"`
- [ ] `git push`

## 5. Testes Unitários e E2E (>= 80% dos casos de uso)
- [ ] Configurar Vitest e Playwright (`pnpm --filter web test` e `pnpm --filter web test:e2e`)
- [ ] Implementar testes unitários (normalização de busca/código, estado A-B, regras de cota e fallback de naipe)
- [ ] Implementar suite E2E Playwright cobrindo >= 80% dos casos de uso da Etapa 1 (acesso, bloqueio 5 erros, link direto, busca, troca de naipe, estudo PDF+áudio, troca de naipe mantendo posição, painel do regente, lixeira, troca de código)
- [ ] Executar `pnpm --filter web test`, `pnpm --filter web test:e2e` e `pnpm --filter web build` e verificar 100% de aprovação

### 5.1 Commit Group 5
- [ ] `git commit -m "test(e2e): unit and playwright e2e suite covering >=80% etapa 1 use cases"`
- [ ] `git push`

## 6. Pre-PR Checklist
- [ ] Atualizar `README.md` com instruções finais e cobertura de testes
- [ ] Executar `graphify update .`

## 7. Create PR
- [ ] Commit final + push
- [ ] Create PR via MCP (`GitHub`)
- [ ] source: `feature/etapa-1-hub-repertorio`
- [ ] target: `develop`
