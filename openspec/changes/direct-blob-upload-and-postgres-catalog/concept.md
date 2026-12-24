## Visão

**Problema:** Na Vercel Hobby, PDF e áudio quebram no limite de 4,5 MB por request/response (`413 FUNCTION_PAYLOAD_TOO_LARGE`), porque os bytes passam pela API Rust. A duração máxima da função (300 s com Fluid Compute) não é o gargalo. O catálogo e os arquivos também estão presos ao MongoDB/GridFS, sem migrations versionadas.

**Solução:**
- A API Rust só autoriza e emite uma credencial temporária de um arquivo. O navegador envia e baixa direto do Vercel Blob, com `Range` 206.
- O limite passa a ser 4,5 MB para PDF e áudio.
- O áudio muda de Opus para AAC em `.m4a` (iPhones antigos). Acima de 4,5 MB, o encoder baixa o bitrate; sempre estéreo, teto de 96 kbps.
- O catálogo (músicas, apresentações e registros de arquivo, só com a `storageKey`) vai para o Supabase PostgreSQL com SQLx e migrations. Rascunho, notificações, sessões, rate limit e idempotência ficam no MongoDB.
- Local e testes usam PostgreSQL no `docker/compose.app.yml`. Produção usa o Supabase pelo **session pooler**.
- `pg_cron` + `pg_net` chamam 2 rotas da API, protegidas por `CRON_SECRET`. A rota A grava a última execução no Postgres. A rota B desativa as sessões expiradas e a lixeira vencida de 30 dias, apagando o objeto no Blob.
- Em dev local, um emulador do Blob em Node.js + Express expõe as mesmas rotas num host local. Sem migração de dados do Mongo; o local começa zerado.

**Usuários-alvo:** o regente, que sobe e gerencia partituras e áudios; os coralistas, que estudam ouvindo e lendo; o dono do projeto, que opera o deploy.

## Mapa Funcional

```mermaid
mindmap
  root((Upload direto e catálogo Postgres))
    Arquivos
      Upload direto
        Autorizar upload (sessão, papel, tipo, 4,5 MB)
        Credencial temporária de 1 arquivo
        Envio do navegador ao Vercel Blob
        Confirmar upload (stat do objeto, attach_file)
      Download direto
        URL temporária por sessão e papel
        Range 206 para PDF e áudio
      Exclusão
        Apagar objeto no Blob
      Limites
        4,5 MB para PDF e áudio
    Áudio
      Encoder AAC .m4a no navegador
      Redução de bitrate acima de 4,5 MB
      Estéreo, teto de 96 kbps
      Piso de bitrate a definir
    Persistência
      PostgreSQL Supabase
        Catálogo: músicas, apresentações, registros de arquivo
        Migrations SQLx
        Session pooler em produção
        Tabela cron_runs
      MongoDB
        Rascunho, notificações
        Sessões, rate limit, idempotência
      Portas e adaptadores
        Postgres, Mongo e memória
        Seleção por env
    Cron
      pg_cron e pg_net chamam a API
      Rota A: grava última execução
      Rota B: desativa o vencido
        Sessões expiradas
        Lixeira vencida de 30 dias
      CRON_SECRET (Bearer)
    Dev local
      Emulador do Blob em Node.js + Express
      PostgreSQL local no docker/compose.app.yml
      Começa zerado
    Documentação e processo
      README, AGENTS.md, PRD, casos E2E
      Arquivar a change antes do PR
```

## Jornadas de Usuário

### Regente

```mermaid
flowchart TD
    A([Regente]) --> B[Escolhe PDF ou áudio da música]
    B --> C{É áudio?}
    C -->|Sim| D[Navegador converte para AAC .m4a estéreo, até 96 kbps]
    D --> E{Passa de 4,5 MB?}
    E -->|Sim| F[Reduz o bitrate até caber no limite]
    E -->|Não| G
    F --> G[Pede autorização de upload à API]
    C -->|Não, PDF| H{PDF até 4,5 MB?}
    H -->|Não| X([Recusa com mensagem clara])
    H -->|Sim| G
    G --> I[API valida sessão, papel, tipo e tamanho]
    I --> J[API devolve credencial temporária de 1 arquivo]
    J --> K[Navegador envia direto ao Vercel Blob]
    K --> L[Navegador confirma o upload na API]
    L --> M[API confere o objeto no Blob e grava o registro no Postgres]
    M --> N([Arquivo aparece na música])
```

### Coralista

```mermaid
flowchart TD
    A([Coralista]) --> B[Entra com o código do coral]
    B --> C[Abre a música na Biblioteca ou na apresentação]
    C --> D[App pede a URL do PDF ou do áudio à API]
    D --> E{Música liberada para coralistas?}
    E -->|Não| X([401: arquivo indisponível])
    E -->|Sim| F[API devolve URL temporária do Vercel Blob]
    F --> G[PDF.js e player baixam direto do Blob com Range 206]
    G --> H[Estuda lendo a partitura e ouvindo o naipe]
    H --> I([Fim])
```

### Cron (`pg_cron`)

```mermaid
flowchart TD
    A([pg_cron agenda]) --> B[pg_net chama a rota A com Bearer CRON_SECRET]
    B --> C{Segredo válido?}
    C -->|Não| X([401, nada é gravado])
    C -->|Sim| D[API grava a última execução em cron_runs no Postgres]
    D --> E[pg_net chama a rota B com Bearer CRON_SECRET]
    E --> F{Segredo válido?}
    F -->|Não| X
    F -->|Sim| G[API apaga as sessões expiradas no MongoDB]
    G --> H[API apaga do catálogo as músicas na lixeira há mais de 30 dias]
    H --> I[API apaga os objetos correspondentes no Vercel Blob]
    I --> J([API responde com as contagens])
```

### Dono/operador (deploy)

```mermaid
flowchart TD
    A([Dono/operador]) --> B[Cria o Blob store no projeto Vercel]
    B --> C[Cria o projeto Supabase e pega a URL do session pooler]
    C --> D[Define as envs na Vercel: BLOB_READ_WRITE_TOKEN, DATABASE_URL, CRON_SECRET, MONGODB_URI e as demais]
    D --> E[Roda as migrations do SQLx no Postgres de produção]
    E --> F[Faz o deploy da API na Vercel]
    F --> G[Agenda o pg_cron no Supabase com as 2 rotas e o Bearer CRON_SECRET]
    G --> H[Confere a última execução em cron_runs]
    H --> I([Produção no ar])
```

## Arquitetura Macro

```mermaid
graph LR
    subgraph Navegador
        PWA[PWA React + PDF.js + player]
        ENC[Encoder AAC .m4a - WASM]
    end

    subgraph Vercel
        API[API Rust Axum]
    end

    subgraph Dados
        PG[(Supabase PostgreSQL via session pooler: catálogo, cron_runs)]
        MG[(MongoDB: rascunho, notificações, sessões, rate limit, idempotência)]
        BLOB[(Vercel Blob: PDF e áudio)]
    end

    SUP[Supabase pg_cron + pg_net]

    subgraph Dev local
        EMU[Emulador Blob - Node.js + Express]
        PGL[(PostgreSQL local - docker/compose.app.yml)]
        MGL[(MongoDB local - docker/compose.app.yml)]
    end

    PWA -->|"1. autorizar / confirmar / pedir URL (cookie coral_session)"| API
    ENC --> PWA
    PWA -->|"2. upload e download direto, Range 206"| BLOB
    API -->|"emite credencial e URL temporárias, stat, delete"| BLOB
    API -->|"SQLx + migrations"| PG
    API --> MG
    SUP -->|"rota A e rota B, Bearer CRON_SECRET"| API
    SUP -.->|"executa dentro do banco"| PG

    API -.->|"FILE_STORE=local"| EMU
    API -.-> PGL
    API -.-> MGL
    PWA -.->|"upload e download no host local"| EMU
```

## Funcionalidades por Área

| Funcionalidade | Ator | Prioridade | Complexidade |
|---|---|---|---|
| Autorizar upload e emitir credencial temporária | Regente | Alta | M |
| Upload direto do navegador ao Blob | Regente | Alta | M |
| Confirmar upload (stat + attach_file + idempotência) | Regente | Alta | M |
| Limite único de 4,5 MB (PDF e áudio) | Regente | Alta | P |
| Encoder AAC `.m4a` com redução de bitrate | Regente | Alta | G |
| URL temporária de download com `Range` 206 | Coralista, Regente | Alta | M |
| Exclusão do objeto no Blob | Regente, Cron | Alta | P |
| Catálogo em PostgreSQL (portas + adaptador SQLx) | Sistema | Alta | G |
| Migrations SQLx e `docker/compose.app.yml` com Postgres | Dono/operador | Alta | M |
| Conexão por session pooler em produção | Dono/operador | Alta | P |
| Rota A do cron (última execução em `cron_runs`) | Cron | Média | P |
| Rota B do cron (sessões expiradas e lixeira de 30 dias) | Cron | Alta | M |
| Autenticação das rotas do cron (`CRON_SECRET`) | Cron | Alta | P |
| Emulador do Blob em Node.js + Express | Dev | Alta | M |
| Atualização de documentação e arquivamento da change | Dono/operador | Alta | M |

## Viabilidade

- [x] A solução resolve o problema declarado
- [x] Não duplica funcionalidade já existente no sistema
- [x] Stack tecnológica disponível ou definida (Vercel Blob, Supabase, SQLx, Node.js + Express)
- [x] Escopo é delimitável (rascunho e notificações ficam no MongoDB, sem migração)
- [ ] Vercel Blob oferece acesso privado de leitura, `Range` 206 e fluxo de token de cliente compatível (não verificado; spike)
- [ ] Session pooler do Supabase aceita os prepared statements do SQLx e permite `pg_cron`/`pg_net` (não verificado; spike)
- [ ] Encoder AAC `.m4a` roda no navegador, inclusive no Safari de iPhones antigos (não verificado; spike)
- [ ] Piso de bitrate do áudio definido pelo dono
- [ ] Estimativa de esforço é aceitável para o valor entregue (escopo grande: sugerir revisar o corte em grupos de tasks)

## Riscos Iniciais

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| Vercel Blob não atender leitura privada com `Range` 206 | Média | Alto | Spike antes de implementar; se falhar, voltar ao usuário (R2/S3 como alternativa) |
| Codificar AAC no navegador não funcionar em Safari antigo | Média | Alto | Spike com WebCodecs, ffmpeg.wasm e encoder em Rust/WASM; escolher pelo resultado |
| Session pooler incompatível com prepared statements do SQLx | Média | Médio | Spike; ajustar a configuração do SQLx (statement cache) se necessário |
| Objeto enviado ao Blob e nunca confirmado (órfão) | Média | Médio | Chave com prefixo e limpeza do cron; confirmação idempotente |
| Escopo grande numa só change (Blob, Postgres, cron, AAC) | Alta | Médio | Grupos de tasks com commit por grupo, testes por grupo e PR final único |
| Persistência dividida entre Mongo e Postgres | Média | Médio | Portas e adaptadores por coleção, seleção por env, testes de integração nos dois |
| Vazamento do `CRON_SECRET` ou do `BLOB_READ_WRITE_TOKEN` | Baixa | Alto | Segredos só em envs da Vercel/Supabase; comparação em tempo constante; nunca no front |

## Fora de Escopo

- Migração de dados do MongoDB (catálogo) para o Postgres e de arquivos do GridFS para o Blob.
- Mover rascunho, notificações, sessões, rate limit e idempotência para o Postgres.
- Telas novas de rascunho e de notificações (o botão de rascunho segue como está).
- Banco acessado direto pelo navegador ou por WASM.
- Outro provedor de bucket (R2, S3, Supabase Storage) além do Vercel Blob.
- Retomada de uploads interrompidos (multipart resumível) e arquivos acima de 4,5 MB.
- Definição do piso de bitrate (fica "a definir" até o dono decidir).
