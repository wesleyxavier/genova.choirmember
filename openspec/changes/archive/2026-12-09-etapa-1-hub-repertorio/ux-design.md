## Fluxo de Navegação

```mermaid
graph TD
    START(["Acesso ao App (/)"]) --> ROLE{"NEXT_PUBLIC_USER_ROLE?"}

    ROLE -->|regente - padrão| IR["Início Regente (/)"]
    ROLE -->|coralista| IC["Início Coralista (/)"]

    IR -->|Menu / Atalho| REP["Repertório (/repertorio)"]
    IR -->|Menu / Atalho + Nova música / Item com pendência| GER["Gerenciar Repertório (/gerenciar)"]
    IR -.->|Desabilitado| FUT["Treinar / Desafios / Membros / Estatísticas / Estudar"]

    IC -->|Menu / Ver repertório / Atalho| REP
    IC -.->|Desabilitado| FUTC["Treinar / Desafios / Perfil / Continuar estudando"]

    REP -->|Menu Início| ROLE
    REP -->|Menu Gerenciar - só regente| GER
    REP -.->|Desabilitado| FUTR["Treinar / Desafios / Perfil"]

    GER -->|Menu Início| IR
    GER -->|Menu Repertório| REP
    GER -->|Modal/Subfluxo| EDIT["Editar / Nova Música e Nova Apresentação"]
    EDIT -->|Salvar / Excluir permanente / Cancelar| GER
```

## Arquitetura de Pastas da Apresentação e Camadas (Clean Architecture + DIP)

```text
apps/web/src/
├── domain/
│   ├── constants/        # faixas (Completa, Sem vocais, naipes), limites (PDF 10MB), papéis
│   ├── dtos/             # DTOs de entrada/saída (apresentação, música, arquivo)
│   ├── entities/         # Entidades puras (Apresentacao, Musica, ArquivoMusica, Coral)
│   ├── errors/           # Exceções tipadas
│   ├── interfaces/       # IApresentacaoRepository, IMusicaRepository, ICoralRepository, IArquivoStorage
│   └── services/         # Regras puras (busca sem acento, Precisa de atenção, situação, Novo/Atualizado) + .spec.ts
├── application/
│   ├── use-cases/        # home/, repertorio/, gerenciar/ (dependem apenas de domain/interfaces via DIP) + .spec.ts
│   └── hooks/            # Hooks consumindo use-cases via container DI
├── infrastructure/
│   ├── config/           # env.ts (NEXT_PUBLIC_USER_ROLE, REGENTE_EMAILS)
│   ├── db/               # IndexedDB client, seed e IndexedDb*Repository + .spec.ts
│   └── storage/          # IndexedDbArquivoStorage e MemoryArquivoStorage + .spec.ts
├── di/                   # container.ts (injeção de dependência de repositórios + storage)
├── presentation/
│   ├── components/
│   │   ├── shared/       # TopNav, BottomNav, Toast, BadgeSituacao (+ .spec.ts)
│   │   ├── inicio/       # TelaInicioRegente, TelaInicioCoralista (+ .spec.ts)
│   │   ├── repertorio/   # TelaRepertorio, AbasApresentacoes, CardMusicaRepertorio (+ .spec.ts)
│   │   └── gerenciar/    # TelaGerenciar, AcordeaoApresentacoes, FormEditarMusica, ModalApresentacao (+ .spec.ts)
│   └── styles/           # globals.css + tokens Alvorada Arcade
└── app/                  # Entrypoints finos Next.js App Router (/, /repertorio, /gerenciar)
```

## Telas

### 1. Início (`/`)

**Rota:** `/`
**Ator:** Regente (`NEXT_PUBLIC_USER_ROLE=regente`, padrão) | Coralista (`NEXT_PUBLIC_USER_ROLE=coralista`)
**Use Cases atendidos:** UC-01

#### Wireframe — Modo Regente (Desktop; empilhado + BottomNav no Mobile)

```text
+----------------------------------------------------------------------------------+
| [Painel do Regente]                                                              |
| Bem-vindo, Maestro!        [Início] [Repertório] [Treinar*] [Desafios*] [Gerenciar] (O) |
| Coral Jardim Alvorada                                                            |
+==================================================================================+
| Seu coral                              | Seu ensaio                              |
| +------------------------------------+ | +-------------------------------------+ |
| | Próxima apresentação: Ensaio Atual | | | CONTINUE DE ONDE PAROU              | |
| |                  [Copiar link]     | | | Firme nas Promessas                 | |
| +------------------------------------+ | | ========--------------------------- | |
| [12 publicadas] [2 aprest.] [3 pend.]  | | [▶ Estudar*]       [🎙 Treinar*]    | |
| +------------------------------------+ | +-------------------------------------+ |
| | ⚠ Precisa de atenção               | | +-------------------------------------+ |
| | ♪ Castelo Forte   [Sem áudio]   >  | | | ★ Seu treino de afinação (Em breve*)| |
| | ♪ Ó Vinde, Fiéis  [Sem PDF]     >  | | +-------------------------------------+ |
| +------------------------------------+ | [Estudar repert.] [Treinar*] [Desafios*]|
| [+ Nova música] [Repertório]           |                                         |
| [Convidar membros*] [Estatísticas*]    |  (* = visível e desabilitado)           |
+----------------------------------------------------------------------------------+
```

#### Wireframe — Modo Coralista (`NEXT_PUBLIC_USER_ROLE=coralista`)

```text
+----------------------------------------------------------------------------------+
| Coral Jardim Alvorada                                                            |
| Olá, Coralista!            [Início] [Repertório] [Treinar*] [Desafios*] [Perfil*]|
| Partiu ensaiar? Tem música nova esperando por você.                              |
+==================================================================================+
| +------------------------------------+ | +-------------------------------------+ |
| | CONTINUE DE ONDE PAROU             | | | Novidades          Ver repertório > | |
| | Aleluia, Louvemos ao Senhor        | | | ♪ Firme nas Promessas        [Novo] | |
| | [▶ Continuar estudando*]           | | | ♪ Noite de Paz         [Atualizado] | |
| +------------------------------------+ | +-------------------------------------+ |
| +------------------------------------+ | [Repertório]         [Treinar*]         |
| | 📢 Recado do regente               | | [Desafios*]                             |
| +------------------------------------+ |                                         |
+----------------------------------------------------------------------------------+
```

#### Estados da Tela
- **Vazio:** Sem músicas cadastradas -> `Precisa de atenção` / `Novidades` exibe estado vazio com atalho `+ Nova música` (Regente) ou orientação ao coralista.
- **Loading:** Skeleton leve durante inicialização do `IndexedDB`.
- **Erro de leitura:** Mensagem discreta com botão `Tentar novamente`.
- **Sucesso:** Métricas, pendências, recado do regente e novidades carregados; `Copiar link` exibe toast `"Link copiado"`.

#### Componentes & Ações
- `TopNav` (desktop) / `BottomNav` (mobile) -> navega entre `/`, `/repertorio`, `/gerenciar` (itens `*` com `disabled`).
- `TelaInicioRegente` -> `[Copiar link]` copia URL; `[Item Precisa de atenção]` -> `/gerenciar?musica=<id>`; `[+ Nova música]` -> `/gerenciar?novo=1`; `[Repertório]` / `[Estudar repertório]` -> `/repertorio`.
- `TelaInicioCoralista` -> `[Ver repertório >]` / `[Repertório]` -> `/repertorio`.

---

### 2. Repertório (`/repertorio`)

**Rota:** `/repertorio`
**Ator:** Coralista / Regente (`NEXT_PUBLIC_USER_ROLE`)
**Use Cases atendidos:** UC-02

#### Wireframe (Desktop 2 colunas; Mobile 1 coluna + lupa no header + BottomNav)

```text
+----------------------------------------------------------------------------------+
| ≡  Repertório                 [Início] [Repertório] [Treinar*] [Desafios*] [Ger./Perfil*] 🔍 |
+==================================================================================+
|  (  Buscar música...                                                          )  |
|                                                                                  |
|  [Ensaio Atual (Atual)]   [Natal (Passada)]   [Páscoa 2025 (Passada)]            |
|  (Se Passada com Drive: 🔗 Abrir gravações/arquivos no Google Drive ↗)           |
|                                                                                  |
|  +-----------------------------------+   +-----------------------------------+   |
|  |                            [Novo] |   |                                   |   |
|  | ♪ Aleluia, Louvemos ao Senhor  >  |   | ♪ Firme nas Promessas          >  |   |
|  |   Completa • Sem vocais • Soprano |   |   Completa • Sem vocais           |   |
|  +-----------------------------------+   +-----------------------------------+   |
+----------------------------------------------------------------------------------+
```

#### Estados da Tela
- **Vazio (apresentação):** `"Nenhuma música nesta apresentação ainda."`.
- **Vazio (busca):** `"Nenhuma música encontrada"` + `[Limpar busca]`.
- **Loading:** Skeleton dos cartões enquanto lê `IndexedDB`.
- **Offline:** Aviso discreto `"Modo offline — apresentação atual em cache"`.
- **Sucesso:** Filtra sem acento em tempo real; exibe link Google Drive quando apresentação `passado` possuir URL.

#### Componentes & Ações
- `TopNav` / `BottomNav` + `TelaRepertorio` + `AbasApresentacoes` + `CardMusicaRepertorio`.
- Campo de busca filtra sem acento; abas trocam apresentação (`atual` vs `passado`); clique em cartão marca como vista e informa `"Tela de estudo em breve"`.

---

### 3. Gerenciar Repertório (`/gerenciar`)

**Rota:** `/gerenciar`
**Ator:** Regente (`NEXT_PUBLIC_USER_ROLE=regente`)
**Use Cases atendidos:** UC-03

#### Wireframe (Desktop mestre-detalhe; Mobile acordeão + tela/painel de edição)

```text
+----------------------------------------------------------------------------------+
| 🎵 Coral Jardim Alvorada  [Início] [Repertório] [Membros*] [Estat.*] [Conq.*]    |
|    Painel do Regente      [Copiar link]                                    (O)   |
+==================================================================================+
| Repertório     [+ Nova música] | 🎵 Editar música      [Copiar link] [⋮]         |
| +----------------------------+ | Título * [Aleluia, Louvemos ao Senhor________]  |
| | 📁 Ensaio Atual (Atual)  v | | Apresentação * [Ensaio Atual             v]     |
| |  > Aleluia...     [Pronta] | | Observação [Com alegria e leveza.____________]  |
| |    Castelo Forte [Falta..] | | Letra / partitura (PDF)                         |
| +----------------------------+ | [PDF aleluia.pdf (1,8 MB)  [Vis.][Subst.][⬇]]  |
| | 📁 Natal (Passada)       v | | Faixas de áudio                                 |
| +----------------------------+ | [▶ Completa] [Subst.][⬇] | [▶ Sem vocais][Subst.][⬇] |
| [+ Nova apresentação]          | [▶ Soprano]  [Subst.][⬇] | [▶ Contralto] [Subst.][⬇] |
|                                | [▶ Tenor]    [Subst.][⬇] | [▶ Baixo]     [Subst.][⬇] |
|                                | [🗑 Excluir]           [Cancelar] [✓ Salvar]    |
+--------------------------------+-------------------------------------------------+
```

#### Estados da Tela
- **Vazio:** Sem apresentações/músicas -> botão `+ Nova apresentação` / `+ Nova música`.
- **Loading:** Estado de carregamento ao ler/gravar `IndexedDB`.
- **Erro de validação:** Título vazio, apresentação ausente ou PDF > 10 MB.
- **Confirmação de exclusão:** Modal/diálogo antes de executar exclusão permanente (sem Lixeira).
- **Sucesso:** Atualiza listas, `Precisa de atenção` no `Início` e `/repertorio` após salvar ou excluir.

#### Componentes & Ações
- `TelaGerenciar`, `AcordeaoApresentacoes`, `FormEditarMusica`, `ListaAudiosFaixas`, `ModalApresentacao`.
- `[+ Nova apresentação]` -> cria/edita apresentação (`atual` / `passado` + link Drive); `[Substituir]` -> grava PDF/áudio no `IndexedDB`; `[Excluir]` -> remove permanentemente; `[✓ Salvar alterações]` -> persiste via use-case.
