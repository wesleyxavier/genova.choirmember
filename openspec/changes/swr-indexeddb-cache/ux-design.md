## Fluxo de Navegação

Esta change não cria telas novas. Ela muda o comportamento de carregamento das telas de lista que já existem e adiciona um indicador global no `AppHeader`. O fluxo abaixo mostra os estados de uma tela de lista (vale para todas as telas migradas).

```mermaid
graph TD
    A([Usuário abre a tela]) --> B["Lê o snapshot no IndexedDB"]
    B --> C{"Há snapshot?"}
    C -->|Não| D["Skeleton (sem barra)"]
    C -->|Sim| E["Lista do cache na hora"]
    D --> F["Busca na rede (no-store)"]
    E --> G{"Snapshot com mais de 30 s?"}
    G -->|Não| H([Tela pronta, sem barra])
    G -->|Sim| I["Barra fina no AppHeader e busca na rede (no-store)"]
    F -->|200| J["Grava snapshot e mostra a lista"]
    F -->|Falha| K["Estado de erro com Tentar de novo"]
    F -->|401| L["Modal de PIN e estado de erro"]
    K -->|Tentar de novo| D
    I -->|200| M["Grava snapshot, atualiza a lista, barra some"]
    I -->|Falha| N["Mantém o cache, barra some"]
    I -->|401| O["Modal de PIN sobre o cache, barra some"]
    J --> H
    M --> H
    N --> H
    O --> H
```

## Telas

As 12 telas abaixo usam o mesmo padrão. Descrevo um wireframe por estado, não um por tela, porque o layout de cada tela não muda. Só muda o que aparece enquanto carrega.

| Tela | Rota | Atores | Consulta lida |
|---|---|---|---|
| Início (`HomeScreen`) | `/` | Coralista, Regente | coral, apresentações, músicas, avisos |
| Repertório (`RepertoireScreen`) | `/repertorio` | Coralista, Regente | apresentações, músicas |
| Biblioteca (`LibraryPage`) | `/biblioteca` | Regente (e coralista, conforme a rota) | músicas, apresentações |
| Nova música (`NewSongPage`) | `/biblioteca/nova` | Regente | músicas, coral |
| Apresentações (`PresentationsPage`) | `/apresentacoes` | Regente | apresentações, músicas |
| Detalhe de apresentação (`PresentationDetailPage`) | `/apresentacoes/:id` | Coralista, Regente | apresentações, músicas |
| Detalhe de música (`SongDetailPage`) | `/biblioteca/:id` | Coralista, Regente | músicas, apresentações, coral |
| Lixeira (`TrashPage`) | `/lixeira` | Regente | músicas (`trashOnly`) |
| Avisos (`NoticesPage`) | `/recados` | Coralista, Regente | avisos |
| Gerenciar (`ManageScreen`) | `/gerenciar` | Regente | coral, apresentações, músicas |
| Configurações (`SettingsScreen`) | `/configuracoes` | Regente | coral, músicas (`includeTrash`) |
| Menu do perfil (`ProfileMenu`) | dentro do `AppHeader` | Coralista, Regente | coral |

As rotas foram verificadas em `AppRoutes.tsx`. Papéis por rota (quem acessa) não foram verificados.

### Tela de lista: estados de carregamento (todas as telas)

**Use Cases atendidos:** UC-01, UC-02, UC-03, UC-04

#### Wireframe 1 — com cache e revalidando (UC-01)

```
+--------------------------------------------------+
| [Logo]   Início  Repertório  Biblioteca   (Avatar)|  AppHeader (sticky, z-40)
|==================================================|  <- barra fina verde #2F7D5B (3 px),
|                                                  |     indeterminada, sobre a borda do header
|  Biblioteca                                      |
|  [Buscar...______________]  [Todas][Prontas]...  |  interativo durante a barra
|                                                  |
|  +--------------------+  +--------------------+  |
|  | Música A     Pronta|  | Música B   Pendente|  |  lista do cache
|  +--------------------+  +--------------------+  |
+--------------------------------------------------+
```

#### Wireframe 2 — sem cache, primeiro acesso (UC-02)

```
+--------------------------------------------------+
| [Logo]   Início  Repertório  Biblioteca   (Avatar)|
|--------------------------------------------------|  sem barra
|  Biblioteca                                      |
|  [Buscar...______________]                       |
|                                                  |
|  +--------------------+  +--------------------+  |
|  | ░░░░░░░░░░░░░░░░░░ |  | ░░░░░░░░░░░░░░░░░░ |  |  skeleton (animate-pulse)
|  +--------------------+  +--------------------+  |
+--------------------------------------------------+
```

#### Wireframe 3 — erro sem cache (UC-02 6b, UC-04 2b e 2c)

```
+--------------------------------------------------+
| [Logo]   Início  Repertório  Biblioteca   (Avatar)|
|--------------------------------------------------|
|                                                  |
|                  (!)                             |
|        Não foi possível carregar                 |
|        <descrição do erro>                       |
|              [ Tentar de novo ]                  |
+--------------------------------------------------+
```

#### Wireframe 4 — revalidação com 401 e cache (UC-04 2a)

```
+--------------------------------------------------+
| [Logo]   ...                              (Avatar)|
|--------------------------------------------------|  barra já sumiu
|  +------------------ Modal de PIN -----------+    |
|  |  Sessão expirada. Digite o PIN novamente  |    |
|  |  [______]                    [Entrar]     |    |
|  +--------------------------------------------+   |
|   (lista do cache continua atrás do modal)        |
+--------------------------------------------------+
```

#### Estados da Tela
- **Vazio:** `CollectionEmptyState` (snapshot vazio conta como cache; sem skeleton na segunda abertura).
- **Loading sem cache:** `ListSkeleton` (`data-testid="list-skeleton"`).
- **Loading com cache:** lista do cache e barra fina no `AppHeader`. Nunca skeleton.
- **Erro de validação:** não se aplica (sem formulário novo).
- **Erro de servidor:** `ListErrorState` só quando não há cache. Com cache, a lista permanece e a barra some.
- **Sucesso:** lista atualizada, barra ausente e alerta "Tela atualizada" por 3 s (só quando a tela mostrava o cache).
- **Offline:** o `OfflineBanner` existente continua aparecendo abaixo do `AppHeader`. A barra e o banner podem aparecer juntos.

#### Componentes
- `RefreshBar` (átomo novo) — barra de 3 px, `role="progressbar"`, nome acessível via `t.states.refreshing`, cor `#2F7D5B`. Fica dentro do `AppHeader`, posicionada de forma absoluta na borda inferior do header, para não empurrar o conteúdo (sem salto de layout). Com `prefers-reduced-motion`, a animação deslizante vira um pulso de opacidade.
- `useRefreshStatus` (hook novo) — lê o contador global de revalidações em andamento. A barra aparece quando o contador é maior que 0.
- `UpdatedAlert` (novo) — alerta não modal de 3 s, `role="status"`, texto `states.screenUpdated`. Aparece quando a resposta da rede atualiza uma tela que mostrava o cache. Posição e visual (decididos pelo usuário em 2026-12-21): toast no canto inferior direito (borda inferior no mobile), no visual verde do projeto.
- `ListSkeleton`, `ListErrorState`, `CollectionEmptyState`, `SearchEmptyState` — existentes, sem mudança visual.
- `AppHeader` — recebe o `RefreshBar`. O `OfflineBanner` e o `PinModal` continuam onde estão.

#### Ações e Navegação
- **[Tentar de novo]** → repete a busca na rede (UC-02, fluxo 6b) → mostra skeleton até a resposta.
- **[Buscar, filtrar, abrir música] com a barra visível** → funciona normalmente, sem esperar a rede (UC-01).
- **[PIN válido no modal]** → fecha o modal. A revalidação na hora ou na próxima abertura fica em aberto no `design.md`.
- **[Sair da tela durante a revalidação]** → o snapshot é gravado e a tela nova não é afetada (UC-01, 8a).

### Texto novo de i18n

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `states.refreshing` | Atualizando… | Updating… | Actualizando… |
| `states.screenUpdated` | Tela atualizada | Screen updated | Pantalla actualizada |

O texto é só o nome acessível da barra (leitor de tela). A barra não mostra texto na tela.

### Pontos a confirmar (viram Open Questions no `design.md`)
- Revalidação do `ProfileMenu` (coral) contar no indicador global.
