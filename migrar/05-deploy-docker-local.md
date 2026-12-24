# 05 — Deploy 1: Docker Local

Este documento explica como subir, inspecionar e resetar a stack local em container único.

## 1. Diferença entre Docker Local e Produção na Vercel

| Aspecto | Docker Local | Produção na Vercel (Opção B) |
| --- | --- | --- |
| Empacotamento | Container único (API Axum + SPA) | 2 projetos separados, **sem Docker** |
| Banco | `mongo:7` local (volume `mongo-data`, rede privada) | MongoDB Atlas (TLS + `0.0.0.0/0`) |
| URL | `http://localhost:3001` | URL pública do projeto `genova-choirmember-web` |
| Proxy `/api/*` | Mesmo processo Axum | Rewrites no `apps/web/vercel.json` |
| Limite de upload | `10 MB` (`UPLOAD_BODY_LIMIT`) | `4.5 MB` (limite Vercel Hobby) |

## 2. Subir a Stack Local

O script `scripts/docker-up.ps1` executa `docker compose -f docker/compose.app.yml`.

### Com arquivo de variáveis (`-EnvFile`)

```powershell
.\scripts\docker-up.ps1 -EnvFile "C:\caminho\para\arquivo.env"
```

O próprio `docker compose` lê o arquivo. O script nunca imprime o conteúdo do arquivo.

### Sem arquivo de variáveis (defaults locais)

```powershell
.\scripts\docker-up.ps1
```

Sem `-EnvFile`, o script gera um `SESSION_SECRET` aleatório apenas para a execução atual e usa os defaults definidos em `docker/compose.app.yml`.

### Sem rebuild da imagem

```powershell
.\scripts\docker-up.ps1 -NoBuild
```

## 3. Endereço e Logs

- Aplicação: `http://localhost:3001`
- Logs da aplicação:

```powershell
docker compose -f docker/compose.app.yml logs -f app
```

- Health check rápido:

```powershell
curl http://localhost:3001/api/health
```

## 4. Parar e Resetar

- Parar mantendo os dados do MongoDB (`mongo-data`):

```powershell
.\scripts\docker-up.ps1 -Down
```

- Parar e **apagar** o volume do MongoDB (reset completo):

```powershell
.\scripts\docker-up.ps1 -Down -Purge
```

## 5. Subir com Porta do MongoDB para E2E

Quando precisar executar os testes E2E locais com `docker/compose.e2e.yml`:

```powershell
.\scripts\docker-up.ps1 -E2E
```

## Próximo Passo

Após validar o ambiente local, siga para [06-deploy-producao-vercel.md](./06-deploy-producao-vercel.md).
