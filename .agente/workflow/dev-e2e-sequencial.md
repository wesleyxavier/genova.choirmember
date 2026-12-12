# Workflow: Desenvolvimento Sequencial TDD + E2E por Caso de Uso

Este workflow define o fluxo sequencial para implementar novas funcionalidades por Caso de Uso (UC), isolando a branch principal de desenvolvimento (`develop`) e consolidando entregas via `development_provisorio`.

## Papéis e Delegação
- **Agente Qwen (`llama-local-executor` / `delegate_local_executor`)**:
  - Análise de caso de uso e mapeamento de componentes/arquivos.
  - Elaboração de plano submacro de desenvolvimento via TDD.
  - Implementação de código (domínio, aplicação, infraestrutura, apresentação) e testes unitários até **100% de aprovação**.
  - Execução de comandos de teste E2E (quando solicitado).
- **Agente Principal (Coordenador)**:
  - Orquestração da sequência, criação de Specs (OpenSpec) e worktrees.
  - **Criação do plano macro E2E, escrita dos testes E2E e correções específicas no contexto de E2E** (nunca delegar criação/correção de E2E para o Qwen).
  - Gerenciamento de branches, PRs para `development_provisorio`, validação e release final.

---

## Sequência Obrigatória por Tarefa / Caso de Uso

1. **Verificar agrupamento anterior**: Checar se existe tarefa pendente no mesmo agrupamento/feature e continuar a partir dela.
2. **Atualizar base com a origem**: Atualizar a branch base (`develop` / `development_provisorio`) com `origin` (`git fetch origin`).
3. **Analisar caso de uso (Qwen)**: Mapear componentes, telas, contratos, entidades e dependências necessárias para o UC.
4. **Montar planos**:
   - **Plano macro E2E** (Agente Principal): cenários de ponta a ponta cobrindo o UC.
   - **Plano submacro TDD** (Qwen): ciclos Red-Green-Refactor para domínio, casos de uso e UI.
5. **Criar Spec em worktree**: Transformar o plano em uma mudança OpenSpec (`openspec/changes/{nome}/` com `proposal.md`, `specs/`, `design.md`, `use-cases.md`, `tasks.md` incluindo `## 0. Branch`) em um git worktree dedicado a partir de `development_provisorio`.
6. **Executar implementação (Qwen)**: Desenvolver o código seguindo estritamente o plano TDD da Spec.
7. **Garantir 100% nos testes unitários (Qwen)**: Rodar `pnpm --filter web test` e corrigir até atingir 100% de aprovação.
8. **Detalhar e validar plano E2E (Agente Principal)**: Revisar o plano E2E contra o código implementado; se identificar lacuna ou necessidade de ajuste, corrigir imediatamente antes de rodar.
9. **Executar E2E e corrigir (Agente Principal; execução pode usar Qwen)**: Rodar `pnpm --filter web test:e2e`. Se houver erro, o Agente Principal ajusta o teste/código e atualiza `docs/` e `openspec/` quando necessário.
10. **Abrir PR**: Commitar, enviar a branch da feature (`push`) e abrir PR para `development_provisorio` (mantendo `develop` isolada).
11. **Aceitar PR**: Validar checks e realizar merge da PR em `development_provisorio`, limpando o worktree em seguida.
12. **Próxima tarefa ou Release**:
    - Se houver próximo UC/tarefa: voltar ao **passo 1**.
    - Se não houver mais itens: finalizar, gerar **release via Spec** consolidando `development_provisorio`, aceitar e deixar a branch `develop` local limpa e atualizada.
