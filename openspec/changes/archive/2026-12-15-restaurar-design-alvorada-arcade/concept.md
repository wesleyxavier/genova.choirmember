## Visão

**Problema:** Durante a refatoração do Spec 0 (`padronizacao-ingles-i18n-e-atomicos`), os componentes `HomeScreen`, `RepertoireScreen`, `ManageScreen`, `TopNav` e `BottomNav` perderam o design completo "Alvorada Arcade" aprovado nos prints de `docs/design/` e no commit `4aeb326`, sendo substituídos por cards genéricos `slate/amber`.
**Solução:** Restaurar **100% do design, layout, cores, tipografia, espaçamentos e estrutura visual** do commit `4aeb326` e `docs/design/`, mantendo: código 100% em inglês, i18n em 3 idiomas (`pt-BR`, `en-US`, `es-ES`), componentização atômica (`atoms/`, `molecules/`, `organisms/`), `Dropbox` + `IndexedDB` sem mocks estáticos, e testes Vitest + Playwright com screenshots.
**Usuários-alvo:** Regentes e Coralistas.
