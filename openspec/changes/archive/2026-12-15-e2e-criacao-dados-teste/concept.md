## Visão

**Problema:** Com a remoção dos mocks estáticos (`indexeddb-seed.ts`), o app inicia vazio e a suite Playwright atual falha esperando dados pré-populados.
**Solução:** Criar suite E2E Playwright (`apps/web/e2e/`) que executa o fluxo real pela UI (`/gerenciar`) para criar apresentações, cadastrar músicas, enviar arquivos de teste (com stub HTTP determinístico para `/api/storage/*` no E2E local) e validar `/`, `/repertorio` e `/gerenciar` em desktop e mobile com screenshots.
**Usuários-alvo:** Desenvolvedor / QA em teste local.

## Mapa Funcional

```mermaid
mindmap
  root((Spec 2: E2E Criação de Dados))
    Fluxo E2E Real
      Interceptar /api/storage/* com provedor Dropbox ativo em teste local
      Criar apresentações (atual e passada com link Drive) em /gerenciar
      Cadastrar músicas e anexar PDF/áudios pela UI
      Validar exibição em / e /repertorio (busca sem acento, i18n)
    Evidência Visual
      Screenshots desktop e mobile
```

## Jornadas de Usuário

```mermaid
flowchart TD
    T1(["Playwright abre /gerenciar"]) --> T2["Cria apresentação atual e passada"]
    T2 --> T3["Cadastra músicas e envia PDF/áudio"]
    T3 --> T4["Valida / (Início) e /repertorio (busca, i18n, Drive)"]
    T4 --> T5(["Captura screenshots e finaliza verde"])
```

## Arquitetura Macro

```mermaid
graph LR
    PW["Playwright Test"] --> APP["Next.js App (localhost:3001)"]
    PW --> ROUTE["page.route(/api/storage/*) - Stub local determinístico"]
    APP --> IDB[("IndexedDB (populado via UI no E2E)")]
```

## Funcionalidades por Área

| Funcionalidade | Ator | Prioridade | Complexidade |
| --- | --- | --- | --- |
| Stub determinístico `/api/storage/*` no Playwright | QA | Alta | P |
| Criação de apresentações e músicas via `/gerenciar` | QA | Alta | M |
| Validação de `/`, `/repertorio`, busca sem acento e i18n + screenshots | QA | Alta | M |

## Viabilidade

- [x] Não depende de credenciais Dropbox reais no CI/teste local
- [x] Testa o fluxo completo de cadastro real sem mocks estáticos

## Riscos Iniciais

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| Flakiness por estado residual no `IndexedDB` entre testes | Média | Médio | Usar contexto isolado por teste no Playwright |

## Fora de Escopo

- Testes contra Dropbox real em nuvem (coberto por variáveis `.env.local` em dev manual).
