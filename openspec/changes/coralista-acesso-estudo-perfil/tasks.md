# Tasks: Coralista — Acesso, Estudo e Perfil

## 0. Branch
- Worktree: `worktrees/coralista-acesso-estudo-perfil`
- Branch: `feature/coralista-acesso-estudo-perfil` (base: `development_provisorio`)

## 1. Domínio & TDD Unitário
- [ ] 1.1 Criar `acesso.service.ts` e `acesso.service.spec.ts` (normalização de código, bloqueio 5 tentativas, formatação MM:SS, validação trecho A–B).
- [ ] 1.2 Atualizar `coral.ts` e `indexeddb-seed.ts` com `codigoAcesso` padrão (`ALVORADA`).
- [ ] 1.3 Criar `carregar-musica-estudo.usecase.ts` e teste unitário.

## 2. Telas & Navegação
- [ ] 2.1 Criar `TelaAcesso.tsx` e rota `src/app/acesso/page.tsx`.
- [ ] 2.2 Criar `TelaEstudo.tsx` e rota `src/app/estudo/[id]/page.tsx` (PDF + player fixo + troca de naipe + A–B + velocidade + observação + compartilhar + baixar).
- [ ] 2.3 Criar `TelaPerfil.tsx` e rota `src/app/perfil/page.tsx`.
- [ ] 2.4 Atualizar `TopNav.tsx`, `BottomNav.tsx` e `TelaRepertorio.tsx` (link para `/estudo/[id]`).

## 3. Verificação Unitária & E2E
- [ ] 3.1 Garantir 100% dos testes unitários (`npm --prefix apps/web test`).
- [ ] 3.2 Criar e executar testes E2E em `apps/web/e2e/coralista-acesso-estudo-perfil.spec.ts` cobrindo UC-04, UC-05 e UC-06.
- [ ] 3.3 Build de produção (`npm --prefix apps/web run build`) sem erros.
