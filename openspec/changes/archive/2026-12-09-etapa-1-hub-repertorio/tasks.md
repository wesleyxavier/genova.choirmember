## 0. Branch
- [x] Create worktree at `worktrees/feature/etapa-1-hub-repertorio` (`openspec-worktree`)
- [x] Base: `develop`

## 1. Limpeza Legacy & Camada `domain/` + Interfaces DIP
- [ ] Remover pasta `supabase/`, `apps/web/src/lib/supabase.ts` e código antigo de código de acesso do coral, seletor de `Meu naipe`, tela de Estudo `/m/[id]` e Lixeira (`removida_em`)
- [ ] Atualizar `apps/web/.env.example` com `NEXT_PUBLIC_USER_ROLE=regente` e `REGENTE_EMAILS=wesleyxavier@gmail.com` (reservado Próxima Fase)
- [ ] Criar `apps/web/src/domain/` (`constants/`, `dtos/`, `entities/`, `errors/`, `interfaces/` com `ICoralRepository`, `IApresentacaoRepository`, `IMusicaRepository`, `IArquivoStorage`, e `services/` puros)

### 1.1 Commit Group 1
- [ ] `git commit -m "refactor(domain): remove supabase legacy and add clean domain interfaces"`
- [ ] `git push`

## 2. Camadas `application/`, `infrastructure/` (`IndexedDB`) e `di/`
- [ ] Implementar `apps/web/src/application/use-cases/` (`home`, `repertorio`, `gerenciar`) consumindo exclusivamente interfaces de `domain/interfaces/` (DIP)
- [ ] Implementar `apps/web/src/infrastructure/db/` (`IndexedDB` client, seed inicial realista para `Ensaio Atual`/`Natal`/`Arquivo`, e repositórios `IndexedDb*Repository`)
- [ ] Implementar `apps/web/src/infrastructure/storage/` (`IndexedDbArquivoStorage` e `MemoryArquivoStorage`) e `infrastructure/config/env.ts`
- [ ] Implementar `apps/web/src/di/container.ts` compondo repositórios, storage e use-cases

### 2.1 Commit Group 2
- [ ] `git commit -m "feat(core): add use-cases, indexeddb repositories/storage and DI container"`
- [ ] `git push`

## 3. Telas `presentation/` + `app/` Fiéis aos Prints ("Alvorada Arcade")
- [ ] Implementar `TopNav` (desktop) e `BottomNav` (mobile) fiéis aos prints com rotas futuras (`Treinar`, `Desafios`, `Estatísticas`, `Conquistas`, `Convidar membros`, `Perfil`) visíveis e desabilitadas
- [ ] Implementar tela `Início` (`/`) com layout `regente` (`Seu coral` sem código de acesso + `Precisa de atenção` + `Continue de onde parou`) e layout `coralista` (`Olá, Coralista!`, `Continue de onde parou`, `Recado do regente`, `Novidades`) alternados por `NEXT_PUBLIC_USER_ROLE`
- [ ] Implementar tela `Repertório` (`/repertorio`) fiel aos prints (desktop 2 cols, mobile 1 col + lupa no header, busca sem acento, abas de Apresentações `atual` vs `passado` + link Drive, faixas `Completa`, `Sem vocais` e naipes)
- [ ] Implementar tela `Gerenciar Repertório` (`/gerenciar`) fiel aos prints (acordeão à esquerda, formulário `Editar música` / `+ Nova música` / `+ Nova apresentação`, PDF `Visualizar`/`Substituir`/`⬇`, áudios com `▶`/`Substituir`/`⬇` no `IndexedDB`, e `Excluir` permanente sem Lixeira)

### 3.1 Commit Group 3
- [ ] `git commit -m "feat(ui): implement inicio, repertorio and gerenciar screens matching reference design"`
- [ ] `git push`

## 4. Testes Unitários (Vitest) e E2E com Screenshots (Playwright)
- [ ] Implementar testes unitários Vitest em `domain/services/*.spec.ts`, `application/use-cases/**/*.spec.ts` (injetando fakes/memória via DIP) e `presentation/components/**/*.spec.ts`
- [ ] Implementar testes E2E Playwright (`apps/web/e2e/`) cobrindo `UC-01`, `UC-02` e `UC-03` nos modos `regente` e `coralista` (desktop `1280x800` e mobile `390x844`), gerando screenshots de todas as telas para comparação fiel com os prints de referência
- [ ] Executar `npm test`, `npm run test:e2e` e `npm run build` em `apps/web`, e inspecionar visualmente os screenshots gerados comparando com os prints de referência

### 4.1 Commit Group 4
- [ ] `git commit -m "test: add unit tests and playwright e2e with visual design screenshots"`
- [ ] `git push`

## 5. Pre-PR Checklist & Archive (antes da PR, conforme `openspec/config.yaml`)
- [ ] Atualizar `README.md`, `docs/PRD.md` e `AGENTS.md` documentando Fase Atual (100% Browser/IndexedDB, `NEXT_PUBLIC_USER_ROLE`, sem login/código/Lixeira) e Próxima Fase (Postgres/Kysely + Testcontainers + Supabase Auth Google `REGENTE_EMAILS` + Telegram/Backblaze B2 + Estudo)
- [ ] Executar `graphify update .`
- [ ] Arquivar change OpenSpec (`/openspec-archive-change` / `openspec archive etapa-1-hub-repertorio`) antes de gerar a PR

## 6. Create PR
- [ ] Commit final + push
- [ ] Create PR via MCP (`GitHub`)
- [ ] source: `feature/etapa-1-hub-repertorio`
- [ ] target: `develop`
