## Visão

**Problema:** O código atual mistura português e inglês em identificadores, possui textos hardcoded em português (sem i18n) e concentra telas inteiras em componentes monolíticos grandes (`TelaInicio`, `TelaRepertorio`, `TelaGerenciar`).
**Solução:** Padronizar 100% dos arquivos, classes, interfaces, métodos, propriedades e erros em **inglês**; introduzir **i18n em 3 idiomas (`pt-BR`, `en-US`, `es-ES`)** para todos os textos e feedbacks; refatorar a UI React em **componentes atômicos** (`atoms/`, `molecules/`, `organisms/`); e tornar essas 3 regras obrigatórias no `README.md` e `AGENTS.md`.
**Usuários-alvo:** Desenvolvedores e Coralistas/Regentes (`pt-BR`, `en-US`, `es-ES`).

## Mapa Funcional

```mermaid
mindmap
  root((Spec 0: Inglês + i18n + Atômicos))
    Código 100% em Inglês
      Renomear domain, application, infrastructure, di
      Renomear rotas e componentes em inglês
    i18n (3 Línguas)
      Dicionários pt-BR, en-US, es-ES
      Hook useI18n e seletor de idioma no header
      Todos os feedbacks e labels traduzidos
    Componentização Atômica React
      atoms (Button, Badge, Input, Toast, Card)
      molecules (MetricCard, AttentionItem, SongCard, AudioTrackRow)
      organisms (HeaderNav, BottomNav, HomeSection, RepertoireGrid, ManageForm)
    Documentação Obrigatória
      README.md atualizado com regras obrigatórias
      AGENTS.md atualizado com regras obrigatórias
```

## Jornadas de Usuário

```mermaid
flowchart TD
    U(["Usuário abre o app"]) --> L["Seleciona ou usa idioma padrão (pt-BR / en-US / es-ES)"]
    L --> UI["Todas as telas, botões, placeholders e toasts exibem o idioma ativo"]
```

## Arquitetura Macro

```mermaid
graph LR
    APP["app/ (Entrypoints)"] --> ORG["presentation/components/organisms/"]
    ORG --> MOL["presentation/components/molecules/"]
    MOL --> ATM["presentation/components/atoms/"]
    ORG --> I18N["i18n/ (pt-BR, en-US, es-ES)"]
    ORG --> UC["application/use-cases/ (Inglês + DIP)"]
    UC --> DOM["domain/ (Inglês puro)"]
```

## Funcionalidades por Área

| Funcionalidade | Ator | Prioridade | Complexidade |
|---|---|---|---|
| Refatoração de identificadores 100% inglês | Dev | Alta | M |
| Sistema i18n (`pt-BR`, `en-US`, `es-ES`) + seletor | Usuário | Alta | M |
| Quebra em componentes atômicos (`atoms`/`molecules`/`organisms`) | Dev | Alta | G |
| Regras obrigatórias em `README.md` e `AGENTS.md` | Dev | Alta | P |

## Viabilidade

- [x] Não altera regras de negócio nem design visual aprovado
- [x] Prepara base limpa para Spec 1 (Dropbox + BFF) e Spec 2 (E2E)

## Riscos Iniciais

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| Quebrar seletores dos testes E2E atuais ao trocar textos/componentes | Média | Médio | Atualizar testes Vitest e Playwright na mesma change |

## Fora de Escopo

- Remoção dos mocks estáticos e integração Dropbox (Spec 1).
- Criação de dados de teste via E2E (Spec 2).
