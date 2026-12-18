# Auditoria: código atual × PRD v4 × design novo (Etapa 1)

Data: 16/12/2026. Branch: `develop` (`1475afc`).

## Método

- Leitura do código em `apps/web/src`.
- Renderização das 28 telas do HTML novo e comparação com screenshots do app rodando, nas mesmas larguras (1280 e 390).
- Testes em execução contra o app, com banco MongoDB temporário e storage local. O Google Drive real não foi tocado.
- Nenhum specs, task marcada ou relato anterior conta como evidência.

Legenda de evidência: **[rodei]** = reproduzido no app; **[tela]** = visto no screenshot; **[código]** = lido no código, não reproduzido.

## Estado dos testes

| Verificação | Resultado |
|---|---|
| `tsc --noEmit` | passa |
| Unitários (vitest) | 76 de 76 passam |
| E2E (Playwright, 46 testes) | **26 passam, 20 falham** |

Os 20 que falham (10 casos × 2 projetos) estão em `etapa1`, `google-drive`, `import-folder-and-themes`, `manage-upload-ux`, `repertoire-actions` e `settings-and-tabs`. O Playwright só tem projetos Chromium; o plano de testes pede também WebKit.

## 1. Crítico

| # | Problema | Evidência | Onde | PRD / caso |
|---|---|---|---|---|
| C1 | A importação não importa. A tela de progresso só grava metadados e marca `done`. Não baixa, não copia, não converte. | [rodei] Arquivo de origem inexistente terminou em "Importação concluída, 1 de 1". Zero arquivos no storage. | `apps/web/src/app/importar/[jobId]/progresso/page.tsx:38-84` | §10, IMP-09, IMP-10 |
| C2 | **Perda de dados.** Importar para uma música existente substitui todos os arquivos dela. | [rodei] "Hino Novo" tinha Partitura, Soprano e Contralto. Importei só Tenor. Ficou só `Tenor.mp3`. | mesmo arquivo, `:65-71` + `apps/web/src/app/api/songs/route.ts` (`files: body.files ?? existing.files`) | IMP-07 |
| C3 | **Bloqueio do PIN é contornável.** O IP vem do header `X-Forwarded-For`, que o cliente escolhe. | [rodei] Mesmo header: bloqueia na 5ª. Trocando o header: 40 erros seguidos, zero bloqueios. | `apps/web/src/lib/auth/regente.ts:135` | ACC-04 |
| C4 | **Apresentação "em preparação" aparece ao coralista.** A API cria com `published: true` por padrão, e o filtro do coralista ignora `status`. | [rodei] `POST` com `status: preparacao` sem `published`; `GET` anônimo devolveu a apresentação. A UI atual manda `published: false`, a API não protege. | `apps/web/src/app/api/presentations/route.ts:87`, `mongodb-presentation.repository.ts` | COR-11 |
| C5 | **Excluir da Lixeira deixa os arquivos no Drive.** `GoogleDriveApiGateway` não tem método `delete`. A purga pula a exclusão e apaga o documento, com os IDs. | [código] | `google-drive-api.gateway.ts`, `apps/web/src/app/api/trash/purge/route.ts` | TRA-04, TRA-10 |
| C6 | **Callback OAuth sem proteção.** Não exige sessão de regente e o `state` é o `choirId`, não um valor aleatório. Outra pessoa pode concluir o fluxo com a conta Google dela e substituir a conexão. | [código] | `apps/web/src/app/api/drive/callback/route.ts` | §3 |
| C7 | **E-mail Google do regente é público.** | [rodei] `GET /api/drive/connection` sem cookie devolveu `accountEmail`. | `apps/web/src/app/api/drive/connection/route.ts` | §15 |

## 2. Alto (funcional)

| # | Problema | Evidência | PRD / caso |
|---|---|---|---|
| A1 | Música sem arquivo nasce `ativa` e aparece ao coralista. | [rodei] | §7 Rascunho |
| A2 | Observação sem limite no servidor. | [rodei] `POST` com 5000 caracteres → 201. | §7, API-04 |
| A3 | "Material completo" está errado: o app diz 2 de 3; o correto é 1 de 3. "Falta material" omite Grandioso És Tu (sem Tenor e Baixo). | [tela] Início do regente | REG-04, REG-05 |
| A4 | O Início do regente lista as músicas fora da ordem da apresentação. | [tela] Salvo: Hino, Castelo, Grandioso. Exibido: Grandioso, Castelo, Hino. | R1 |
| A5 | Biblioteca mostra "—" em Apresentações para músicas que estão no Culto de Domingo. | [tela] | R5, LIB-15 |
| A6 | Início do coralista marca Castelo Forte como "Sem áudio"; a música tem 4 áudios. | [tela] | COR-13 |
| A7 | Apresentação não tem data, horário nem observação no modelo. "Próxima apresentação" não pode ser calculada por data. | [código] `domain/entities/choir.ts` | §8, APR-02, APR-19 |
| A8 | Não existe PDF geral (upload). Só um campo "link do PDF". | [tela] | R4, APR-15 |
| A9 | Apresentação não vai para a Lixeira. A Lixeira só conhece músicas. | [código] | APR-17, TRA-03 |
| A10 | Modelo diverge do §8: sem `driveFileId`, sem `md5`; `version` não é preenchida. Sem isso, o download da etapa de Estudo não funciona. | [código] | §8, §12, LIB-10 |
| A11 | Upload não compartilha o arquivo como "qualquer pessoa com o link". | [código] | §2 |
| A12 | O gateway do Drive usa `GOOGLE_DRIVE_REFRESH_TOKEN` do env, não a conta conectada pela UI. Sem env configurado, cai em disco local em `os.tmpdir()`, sem aviso. | [código] `storage.container.ts` | CFG-12, CFG-13 |
| A13 | Histórico de importações fica no `localStorage`, não em `importJobs`. A rota `POST /api/import/google-drive` existe e a UI não a usa. | [código] | R12, IMP-13 |
| A14 | Reconhecimento de naipe não usa os aliases cadastrados. Na rota de importação, arquivo desconhecido vira "Full". | [código] | IMP-05, CFG-04 |
| A15 | Sessão expirada na edição só mostra um aviso. Não pede o PIN nem refaz a gravação. | [código] | §3, J-07 |
| A16 | Vários recados podem ficar ativos ao mesmo tempo. | [código] | R13, design 14 |
| A17 | Índice `{choirId, titleNorm}` não é `unique`. A checagem é só na aplicação (segurou 12 requests paralelos no meu teste). | [código] + [rodei] | §8 |
| A18 | Respostas 500 devolvem `error.message` interno; o gateway inclui o corpo de erro do Google. | [código] `api-error.ts` | §9, EST-03 |

## 3. Design system

| Item | Design | App atual |
|---|---|---|
| Logo | Lockup: coral sob o telhado + "CORAL / JARDIM ALVORADA" em SVG | Ícone de folha + texto "Coral Jardim Alvorada" em Inter |
| Fonte da interface | Inter 400/500/600/700 | Inter. **OK** |
| Arquivos de fonte | `Inter-VariableFont_opsz,wght.ttf`, `FredokaOne-Regular.ttf` | Ambos já no repo, byte a byte iguais. Faltam: Inter Italic, Inters estáticas, Fredoka `.otf`, Peace Sans, licenças da Fredoka e da Peace Sans |
| Fredoka One | Só no logo, já convertida em paths | Carregada no `layout.tsx` e não usada por nenhum componente |
| Cor de erro | `#9B2C2C` | `#B71C1C` em 10 arquivos. `#9B2C2C` não aparece nenhuma vez |
| Âmbar / laranja | Proibidos | Badge "Em preparação", aviso de pendência, bloqueio do PIN, banner offline, `SongViewerModal`, `Badge`, tokens `--warning` |
| `background_color` do manifest | `#FFFFFF` ou `#F6F7F6` | `#D48E6A` (terracota) |
| Margem lateral em 1280 | 40 px (conteúdo de 1200) | 64 px no Início; `main` varia entre 896, 1024, 1152 e 1200 px conforme a tela |
| Título de página | 32 px / 600 | 32/600 em 3 telas; 24/700 na maioria; 20/700 no detalhe da música |
| Botão principal | 46 px de altura, raio 10, padding 0 18, `#2F7D5B` | 44 px de altura. Resto igual |
| Título do card | 24 px / 600 | 24 px / 600. **OK** |
| Cabeçalho | 64 px + linha de 1 px | 65 px. **OK** |
| Texto secundário | `#5F6672` (e `#4B5563` em parte) | `#4B5563` como padrão em várias telas; `#5F6672` em outras |

## 4. Telas, uma a uma

| # | Tela | Fidelidade | O que falta ou difere |
|---|---|---|---|
| 00 | Início regente | Alta | Logo; data e horário da apresentação; duração por música; selos "Todos"/"Playback" (app mostra "Completa"/"Sem vocais"); "3 música(s)"; "Quarta-feira" (design: "Quarta"); iniciais "RG" (design: iniciais do nome); uso real do Drive "X de 15 GB" (app soma metadados); largura da coluna direita (design 340 px, app 450 px); A3, A4 |
| 01 | Biblioteca | Média | Colunas Origem e Duração (app tem Status); filtros Convertendo e Arquivadas (app tem Prontas e Rascunhos); selo "Convertendo para Opus"; título "Biblioteca" e subtítulo; rótulos dos botões; A5 |
| 02 | Detalhe da música | **Baixa** | Faltam as 4 abas, o layout em 2 colunas, linhas Letra/Todos/Playback no padrão, chips de estado (Opus pronto, Convertendo 60%, Original), botão Ouvir, "Está em N apresentações", card de origem. App tem select de apresentação única e checkbox "Publicada" que o design não tem |
| 04 | Adicionar música | **Baixa** | Não há envio de arquivos nesta tela: falta dropzone, lista com tipo reconhecido e correção por arquivo, "Salvar como rascunho", card "Como fica" |
| 05 | Importar: origem | **Baixa** | Faltam stepper de 4 passos, estado "Ainda não conectado" + "Conectar com o Google", "Como funciona". App mostra Dropbox, que saiu do escopo |
| 06 | Importar: pasta | **Baixa** | Faltam breadcrumb, contagem por subpasta, card "Pasta escolhida" (músicas, arquivos, PDF geral, tamanho), dica, "Conectado como" |
| 07 | Importar: revisão | **Baixa** | Faltam painel Estrutura, escolha "apresentação ou só biblioteca", colunas Tamanho e "Depois de importar", não reconhecidos, barra fixa com contagens e Cancelar |
| 08 | Importar: progresso | **Baixa** | Ver C1. Faltam percentual, estado por etapa, "Mantenha esta aba aberta", painel de resultado, Cancelar importação |
| 09 | Histórico | Baixa | Falta a tabela Quando/Origem/Pasta/Resultado/Situação e "Nova importação"; A13 |
| 10 | Apresentações | Média | Design é lista em linhas com data, barra de material e botão Publicar; app é grade de cards sem data nem barra. Filtros sem contagem. Badge âmbar |
| 11 | Nova apresentação | **Baixa** | Faltam Data, Horário, Observação e "Criar e adicionar músicas". App tem "Link do PDF" e select de Status |
| 12 | Montar apresentação | **Baixa** | Faltam checklist "Antes de publicar" por música, card PDF geral, alça de arrastar, selos de material, durações e total, menu "⋯" com Lixeira |
| 13 | Adicionar músicas (gaveta) | Baixa | Faltam checkboxes com seleção múltipla, selos, duração, "Já está" (app esconde as já adicionadas e fica em branco), rodapé "Adicionar N músicas" |
| 14 | Recados regente | Baixa | Faltam 2 colunas, "Tirar do ar", "Como o coralista vê", "Recados anteriores" com Reativar. Data em formato americano (`12/16/2026`) |
| 15 | Lixeira | Média | Faltam "Removida há N dias", contagem de arquivos e tamanho por item, apresentações; container estreito (896 px) |
| 16 | Configurações | Baixa | Falta layout em 2 colunas, edição de aliases, contagem de uso, toggle, arrastar, card Google Drive, card Acesso do regente, Qualidade do áudio. App tem "Provedor de armazenamento" |
| 17 | Menu do avatar | Baixa | Faltam nome + coral, seção Modo com rádio Coralista/Regente, idioma em lista com "em breve" (app deixa EN e ES selecionáveis). App tem item "Importar" a mais |
| 18 | PIN: erro e bloqueio | Baixa | Falta borda vermelha no campo, "Campo bloqueado", aviso neutro (app usa âmbar) |
| 19 | PIN: tela cheia | Média | Falta cabeçalho com logo e "Sou coralista", rodapé "7 dias", "Mostrar" dentro do campo, texto do design. App tem faixa verde no card |
| 20 | PIN: celular | Baixa | Falta cabeçalho "Modo regente" com seta de voltar |
| 21 | Primeiro acesso | Média | App mostra abas e avatar antes do cadastro; título "Bem-vindo ao Kit de Ensaio"; botão "Continuar para o início" (design: "Entrar"); "Pular por agora" a mais |
| 22 | Início coralista | Alta | Logo; saudação (design: "Olá, Ana" + "Boa tarde"); data e horário no card; links "Abrir" e "Ver repertório" a mais; A6 |
| 23 | Repertório | **Baixa** | Faltam seção Apresentações em cards com "Próxima", "Todas as músicas · N" com bolinha de material e legenda. App usa chips de filtro. Cabeçalho troca o logo por "Repertório" |
| 24 | Detalhe da apresentação | **Baixa** | Faltam data/horário/observação, Material geral, estado do meu naipe por música, duração. App mostra "Copiar link público" ao coralista |
| 25 | Recados coralista | Média | Faltam rótulo "Recado do regente" com hora e seção "Anteriores". Data em formato americano |
| 26 | Primeiro acesso com selo | Não implementada | Variante com o selo redondo. Ver decisão 2 |
| 27 | Estados | Não comparada por inteiro | Componentes existem em `ListStateView.tsx`; o banner offline é âmbar (design: branco). Não forcei cada estado no app |

## 5. Restos a remover (PRD §18.3)

- Dropbox: gateway, rota de upload, controllers, cards na UI, variáveis no `.env.example`, default `provider=dropbox` nas rotas de storage.
- `@supabase/supabase-js` em `apps/web/package.json`; matcher de URLs do Supabase em `apps/web/src/app/sw.ts`.
- Tela legada `/gerenciar` e componentes `Manage*`, `BottomNav`.
- `AGENTS.md` do repositório ainda manda usar Supabase, AAC e "Alvorada Arcade". Qualquer agente que o leia vai contra o PRD v4.
- `docs/design/*.html` é uma versão anterior do HTML novo (arquivos diferentes).

## 6. Contradições entre design e PRD

| # | Tema | Design | PRD / casos de teste |
|---|---|---|---|
| D1 | Limite do recado | 300 caracteres (tela 14) | 200 (§7, REC-05) |
| D2 | Primeiro acesso | Duas versões: lockup (21) e selo redondo (26) | Logo na boas-vindas em aberto (§20) |
| D3 | Recados anteriores + Reativar | Existem (14 e 25) | C5 fala só do recado ativo |
| D4 | Título duplicado | "Somar à existente" ou "Criar outra" (04); "Criar outra" na revisão (07) | Bloqueado, 409 (§7, LIB-05). "Criar outra" com o mesmo título é impossível |
| D5 | Lixeira | "Músicas removidas", só músicas (15) | Músicas e apresentações (R15, TRA-01) |
| D6 | Selo "Convertendo para Opus" | Azul (01) | Só verde, cinza e vermelho de erro (§5) |
| D7 | Legenda da Biblioteca | "Âmbar = faltando" (01) | Cinza (§5) |
| D8 | Duração | `3:45` | `MM:SS` (§5), ou seja `03:45` |
| D9 | Cabeçalho da revisão | Cabeçalho próprio, sem menu (07) | Menu igual em todas as telas (§4) |

## 7. Ordem proposta (cada item = uma change OpenSpec, um PR)

> **Atualização de 2026-12-17.** O item 1 virou a change `fix-seguranca-e-upload-com-fallback`: GridFS, importação real de pasta local, Drive e Dropbox desativados (isso absorve parte do item 4). C6 e C7 deixam de ser corrigidos e passam a ser desativados junto com as rotas do Drive. A1, A2 e A18 não entraram nessa change. O Fly.io está atrás e não tem MongoDB.

1. `fix-seguranca-e-perda-de-dados`: C2, C3, C4, C6, C7, A1, A2, A18. Pequena, sem mudança visual. C1: desabilitar o botão Importar até a etapa 4.
2. `fundacao-visual-etapa-1`: fontes, logo SVG extraído do design, tokens, container único, header, remoção do âmbar, PIN, menu do avatar.
3. `cadastros-regente`: modelo (data, horário, observação, PDF geral), Biblioteca, detalhe, adicionar música, apresentações, recados, configurações, Lixeira. A3 a A9, A15, A16, A17.
4. `importacao-drive-e-opus`: importação real, `driveFileId`/`md5`/`version`, compartilhamento por link, `delete` no Drive, conversão. C1, C5, A10 a A14.
5. `modo-coralista`: telas 21 a 25, A6.
6. `limpeza-e-e2e`: seção 5 deste relatório, suíte conforme o documento de casos de uso, projeto WebKit.

## 8. O que esta auditoria não cobre

- Google Drive real (OAuth, upload, download, CORS, `Range`).
- Aparelhos reais e Safari (OFF-01 a OFF-10).
- Qualidade do áudio convertido em Opus.
- O ambiente no Fly.io: não verifiquei se há deploy no ar nem com quais variáveis.
- Acessibilidade medida (contraste, leitor de tela) e larguras 360, 768 e 1920.
