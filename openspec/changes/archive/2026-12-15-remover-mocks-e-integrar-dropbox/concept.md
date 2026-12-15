## Visão

**Problema:** O app atual usa mocks estáticos (`indexeddb-seed.ts`) e armazena arquivos apenas localmente, sem integração com nuvem para compartilhar músicas.
**Solução:** Remover os mocks estáticos e implementar Configurador de Storage (Dropbox API ativo agora + Google Drive preparado na interface) via Route Handlers Next.js (`/api/storage/dropbox/...`), com regra `0 ativos = bloqueia criar pasta`, `1 ativo = automático`, `2+ = seletor`. Ao entrar, um Web Worker baixa em background da apresentação atual, padroniza formatos pesados (WAV/FLAC) via Rust WASM (`worker/`) para AAC/M4A 160–192 kbps e salva no `IndexedDB`/`Cache API` do aparelho.
**Usuários-alvo:** Regente e Coralistas da IPB do Jardim Alvorada.

## Mapa Funcional

```mermaid
mindmap
  root((Spec 1: Sem Mocks + Dropbox))
    Remoção de Mocks
      Remover indexeddb-seed.ts
      App inicia limpo (0 dados fake)
    Configurador de Storage
      Provedor Dropbox API (ativo)
      Provedor Google Drive (preparado na interface)
      Regra de criação de pasta (0 bloqueia, 1 automático, 2+ escolhe)
    Integração Dropbox
      Route Handlers (/api/storage/providers e /api/storage/dropbox/*)
      Upload de PDF e áudios pelo Gerenciar
      Listagem e leitura de arquivos da pasta no Dropbox
    Sync e Otimização em Background
      Web Worker baixa apresentação atual ao entrar
      Rust WASM (worker/) padroniza WAV/FLAC para AAC/M4A
      Gravação no Cache API / IndexedDB do celular
```

## Jornadas de Usuário

```mermaid
flowchart TD
    R1(["Regente abre Gerenciar"]) --> R2{"Provedor ativo?"}
    R2 -->|0| R3["Bloqueia criar apresentação e orienta configurar Dropbox"]
    R2 -->|1 - Dropbox| R4["Cria apresentação usando Dropbox automaticamente"]
    R2 -->|2+| R5["Escolhe Dropbox ou Google Drive"]
    R4 --> R6["Envia PDF/áudio pelo app ou direto na pasta Dropbox"]
    R5 --> R6
    R6 --> R7(["Arquivos salvos no Dropbox"])
```

```mermaid
flowchart TD
    C1(["Coralista abre o app"]) --> C2["Web Worker consulta apresentação atual no Dropbox"]
    C2 --> C3{"Formato?"}
    C3 -->|MP3 / M4A| C4["Baixa direto em background"]
    C3 -->|WAV / FLAC| C5["Baixa e padroniza via Rust WASM (worker/) para AAC/M4A"]
    C4 --> C6["Salva no IndexedDB / Cache API do celular"]
    C5 --> C6
    C6 --> C7(["Músicas prontas offline"])
```

## Arquitetura Macro

```mermaid
graph LR
    U(["Regente / Coralista"]) --> PWA["PWA Next.js (apps/web)"]
    PWA --> WW["Web Worker (Sync Background)"]
    WW --> WASM["Rust WASM (worker/)"]
    WW --> CACHE[("IndexedDB / Cache API no Celular")]
    PWA --> API["Route Handlers (/api/storage/*)"]
    API --> ENV[".env.local (DROPBOX_*)"]
    API --> DBX["Dropbox API v2"]
```

## Funcionalidades por Área

| Funcionalidade | Ator | Prioridade | Complexidade |
|---|---|---|---|
| Remover `indexeddb-seed.ts` (app inicia limpo) | Sistema | Alta | P |
| Configurador de Storage (`0` bloqueia, `1` auto, `2+` escolhe) | Regente | Alta | M |
| Route Handlers `/api/storage/providers` e `/api/storage/dropbox/*` | Sistema | Alta | M |
| Web Worker de download em background | Coralista | Alta | M |
| Crate Rust WASM em `worker/` para padronização de áudio | Sistema | Alta | G |

## Viabilidade

- [x] `IndexedDB` e `Cache API` persistem offline no armazenamento interno do celular
- [x] Segredos Dropbox ficam apenas no `.env.local` (Route Handlers Next.js)
- [x] Web Worker + Rust WASM (`worker/`) isolam CPU sem travar UI

## Riscos Iniciais

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| Token Dropbox expirar em dev | Média | Médio | Suportar `DROPBOX_REFRESH_TOKEN` com renovação automática |
| Build Rust WASM exigir `wasm-pack` | Média | Médio | Documentar setup + fallback JS se `worker/` não compilado em ambiente sem Rust |

## Fora de Escopo

- Implementação real da API do Google Drive (fica preparada na interface).
- Criação dos testes E2E populando dados (fica no Spec 2: `e2e-criacao-dados-teste`).
