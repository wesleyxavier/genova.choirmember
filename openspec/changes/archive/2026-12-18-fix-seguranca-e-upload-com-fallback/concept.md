## Visão

**Problema:** o app diz que salvou ou importou arquivos que não foram gravados, e a importação substitui os arquivos que a música já tinha. O PIN pode ser forçado e uma apresentação pode nascer visível ao coralista.
**Solução:** gravar todos os arquivos no MongoDB (GridFS), atrás de uma interface de storage em arquitetura limpa. Desativar Google Drive e Dropbox por enquanto. Corrigir o bloqueio do PIN e a visibilidade da apresentação.
**Usuários-alvo:** regente.

## Mapa Funcional

```mermaid
mindmap
  root((Kit de Ensaio))
    Storage
      Interface IFileStore
      GridFsFileStore
      Drive e Dropbox desativados
    Upload
      PDF
      Áudio por naipe em Opus
      Erro visível
    Importar
      Pasta local
      Soma à música existente
      Tentar de novo
    Lixeira
      Apaga no GridFS
      Mantém o registro se falhar
    Segurança
      Bloqueio do PIN
      Apresentação em preparação
```

## Jornadas de Usuário

```mermaid
flowchart TD
    A([Regente]) --> B{Ação}
    B -->|Enviar| C[Escolhe PDF ou áudio] --> D{GridFS gravou?}
    D -->|Sim| E[Vincula à música]
    D -->|Não| F[Mostra erro e não altera a música]
    B -->|Importar| G[Escolhe pasta local] --> H[Revisa] --> I[Confirma] --> J[Envia arquivo por arquivo]
    J --> K{Naipe já existe?}
    K -->|Sim| L[Substitui só esse naipe]
    K -->|Não| M[Soma à música]
    B -->|Ouvir ou abrir| N[BFF lê do GridFS]
    B -->|Excluir de vez| O{GridFS apagou?}
    O -->|Sim| P[Remove a música]
    O -->|Não| Q[Música continua na Lixeira]
```

## Arquitetura Macro

```mermaid
graph LR
    UI([PWA]) --> R[Route Handler<br/>presentation]
    R --> UC[Use cases<br/>application]
    UC --> I[IFileStore<br/>domain]
    G[GridFsFileStore<br/>infrastructure] -.implementa.-> I
    X[futuro: S3, R2, SQLite BLOB,<br/>PostgreSQL bytea, Drive] -.implementa.-> I
    G --> DB[(MongoDB<br/>docker-compose)]
```

## Funcionalidades por Área

| Funcionalidade | Ator | Prioridade | Complexidade |
|---|---|---|---|
| Upload real em GridFS | Regente | Alta | M |
| Importação real de pasta local | Regente | Alta | G |
| Exclusão definitiva apaga o arquivo | Regente | Alta | P |
| Drive e Dropbox desativados | Regente | Alta | M |
| Bloqueio do PIN sem depender de header | Regente | Alta | P |
| Apresentação nasce em preparação | Coralista | Alta | P |

## Viabilidade

- [x] A solução resolve o problema declarado
- [x] Não duplica funcionalidade já existente no sistema
- [x] Stack tecnológica disponível (MongoDB 7 no `docker-compose.yml`, driver `mongodb` já usado)
- [x] Escopo é delimitável
- [ ] Estimativa de esforço é aceitável para o valor entregue

## Riscos Iniciais

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| O banco cresce com os binários | Média | Médio | Interface permite trocar para um bucket sem mudar use cases |
| Arquivo órfão no GridFS se o vínculo à música falhar | Média | Baixo | O use case apaga o arquivo recém-gravado quando o vínculo falha |
| Bloqueio global do PIN trava o regente durante um ataque | Baixa | Médio | Bloqueio curto (1 minuto), como hoje |

## Fora de Escopo

- Deploy no Fly.io e MongoDB em produção (o Fly está atrás e não tem MongoDB)
- Qualquer interação com Google Drive ou Dropbox
- Áudio e PDF no modo coralista
- Mudanças do novo design visual
- Arquitetura limpa no restante do BFF
