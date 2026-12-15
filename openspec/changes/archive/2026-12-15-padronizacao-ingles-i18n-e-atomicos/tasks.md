## 0. Branch
- [ ] Create worktree `worktrees/feature/padronizacao-ingles-i18n-e-atomicos` from `develop`

## 1. Documentação Obrigatória (`README.md` e `AGENTS.md`)
- [ ] Adicionar regras obrigatórias no `README.md` e `AGENTS.md`: código 100% em inglês, i18n (`pt-BR`, `en-US`, `es-ES`) e componentização atômica React

## 2. Refatoração 100% Inglês (`domain/`, `application/`, `infrastructure/`, `di/`)
- [ ] Renomear entidades, interfaces, use-cases, repositórios e serviços para inglês mantendo DIP

## 3. Sistema i18n (`pt-BR`, `en-US`, `es-ES`) + Componentes Atômicos
- [ ] Criar `apps/web/src/i18n/` com os 3 idiomas e hook `useI18n`
- [ ] Quebrar telas em `atoms/`, `molecules/` e `organisms/` substituindo componentes monolíticos

## 4. Testes & Archive
- [ ] Testes unitários Vitest (domínio, use-cases, integridade das chaves i18n)
- [ ] Testes E2E Playwright (incluindo troca de idioma e screenshots) + `npm run build`
- [ ] `openspec archive padronizacao-ingles-i18n-e-atomicos` + `graphify update .` + PR para `develop`
