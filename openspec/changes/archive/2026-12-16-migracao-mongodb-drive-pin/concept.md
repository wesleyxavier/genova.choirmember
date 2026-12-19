## Visão

**Problema:** O app atual armazena dados apenas no navegador (IndexedDB/localStorage), sem persistência compartilhada, sem proteção server-side por PIN, com referências legadas a Supabase/R2/AAC e com interface ainda baseada no modelo antigo ("Alvorada Arcade").
**Solução:** Implementar toda a **Etapa 1 do PRD v3 (Revisão 3)**: backend em **MongoDB Atlas** (Docker em dev) via Route Handlers, autenticação do regente por PIN (`iron-session` + `rateLimits` TTL), **`StorageProvider`** com **Google Drive** (pasta `"Kit de Ensaio"`, arquivos públicos por link + API key restrita por referrer) e **Dropbox** mantido como opção de configuração, **naipes cadastráveis** (`choirs.voices`), importação de computador/Drive com revisão, conversão de áudio para **Opus** no navegador via **Rust WebAssembly**, Lixeira oportunista/manual (`/api/trash/purge`) e todas as telas `R1–R17` e `C1–C5` com a nova identidade visual verde e creme.
**Usuários-alvo:** Coralistas (acesso aberto somente leitura, escolha local de nome/naipe) e Regentes (autenticação por PIN para gestão, importação, conversão e lixeira).

## Mapa Funcional

```mermaid
mindmap
  root((Kit de Ensaio — PRD v3 Etapa 1))
    Acesso e Navegação
      Coralista aberto C1-C5
      Regente por PIN R16 R17
      Menu superior 64px e avatar
    Dados MongoDB
      choirs com voices cadastráveis
      songs com assets original + opus
      presentations e notices
      importJobs driveConnections rateLimits
      Cache offline IndexedDB + Serwist
    Telas do Regente
      R1 Início e R13 Recados
      R2-R4 Apresentações e gaveta R4b
      R5-R7 Biblioteca, Detalhe e Cadastro
      R8-R12 Importação e Revisão
      R14 Configurações e R15 Lixeira
    Áudio e Storage
      StorageProvider Google Drive e Dropbox
      Fake em disco para dev/E2E
      Conversor Opus Rust WASM em Worker
      Limpeza oportunista/manual /api/trash/purge
```

## Jornadas de Usuário

```mermaid
flowchart TD
    A([Regente]) --> B[Menu do avatar -> Modo Regente -> PinModal R16]
    B --> C[POST /api/auth/pin -> iron-session 7 dias]
    C --> D[Configura naipes R14 e conecta Drive R8]
    D --> E[Importa pasta R9 -> Revisão R10 -> Copia originais]
    E --> F[Web Worker Rust WASM converte áudios para Opus]
    F --> G[Monta apresentação R4 e publica]
```

```mermaid
flowchart TD
    C1([Coralista]) --> C2[Primeiro acesso C1: nome opcional + naipe ativo]
    C2 --> C3[Início C2: saudação, Meu naipe, próxima apresentação, recado]
    C3 --> C4[Repertório C3 e Detalhe C4: só publicadas, sem rascunhos/lixeira]
```

## Arquitetura Macro

```mermaid
graph LR
    Browser([Navegador PWA + IndexedDB + Serwist + Opus WASM Worker]) -->|Route Handlers| NextAPI[Next.js App Router API]
    NextAPI -->|iron-session + rateLimits| Auth[lib/auth/regente.ts]
    NextAPI -->|MongoClient global| Atlas[(MongoDB Atlas / Docker)]
    NextAPI -->|IStorageGateway| Drive[Google Drive OAuth]
    NextAPI -->|IStorageGateway opcional| Dropbox[Dropbox API]
    Tests([Vitest / Playwright]) -->|Mocks / Fake Disk| NextAPI
```

## Funcionalidades por Área

| Funcionalidade | Ator | Prioridade | Complexidade |
|---|---|---|---:|
| Prova técnica Etapa 0 (CORS/Range Drive + `libopus` WASM + suporte Opus) | Sistema | Alta | M |
| Auth Regente (`iron-session`, `REGENTE_PIN`, `rateLimits` TTL, `R16`, `R17`) | Regente | Alta | M |
| MongoDB (`choirs`, `songs`, `presentations`, `notices`, `importJobs`, `driveConnections`) + cache IndexedDB | Sistema | Alta | G |
| Telas de cadastro e visualização (`R1–R7`, `R13`, `R14`, `C1–C5`) na nova identidade visual | Regente / Coralista | Alta | G |
| Importação Computador/Google Drive (`R8–R12`) copiando originais para `"Kit de Ensaio"` | Regente | Alta | G |
| Conversor Opus Rust WASM em Web Worker (64 kbps mono / 96 kbps estéreo) | Regente | Alta | G |
| Lixeira (`R15`) com limpeza oportunista e manual (`POST /api/trash/purge`) | Regente | Média | M |

## Viabilidade

- [x] A solução cobre toda a Etapa 1 do PRD v3 (Revisão 3)
- [x] Stack disponível (`iron-session`, `mongodb`, `Rust`/`wasm`, IndexedDB, Serwist)
- [x] Riscos técnicos isolados na Etapa 0 antes de codar download/WASM
- [x] Dev e E2E desacoplados via MongoDB Docker e `StorageProvider` fake em disco

## Riscos Iniciais

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| Compilação `libopus` → WASM ou suporte nativo Opus no iPhone falhar | Média | Alto | Validar na Etapa 0 antes das features de áudio; decoder WASM entra só se necessário. |
| Tokens do Dropbox expirarem quando selecionado em Configurações | Alta | Médio | Manter atrás de `IStorageGateway` como opção secundária; Google Drive é o fluxo principal. |
| Expiração de `refresh_token` do Google Drive em 7 dias | Média | Alto | Publicar app OAuth como "Em produção" no Google Cloud Console. |

## Fora de Escopo

- Tela de Estudo (player + PDF) e download completo offline no aparelho (Etapa de Estudo posterior).
- Treino de afinação, Desafios, Membros e login Google do regente.
- Importação pelo Dropbox (mantido apenas como opção de storage configurável) e Cloudflare R2.
- Agendador/cron no servidor durante a fase de teste.
