# PRD v7 — Coral Jardim Alvorada (Kit de Ensaio do Coral) · Produto completo

17 de dezembro de 2026 · Wesley Xavier de Oliveira Monteiro
Revisão 7 — corrige as inconsistências do v6 (download fora da Etapa 1, decisão do armazenamento, nome do coralista, gravação no modo coralista, menu, ícone) e acrescenta regras que faltavam (IP atrás do proxy, data da "próxima apresentação", consumo de dados ao tocar enquanto baixa). Mantém a regra do v6: **login obrigatório, ninguém entra sem login**; na fase de teste só o regente usa o app, com **e-mail e PIN do `.env`**.

Este documento **substitui** o PRD v6, o v5, o v4, o v3, o "PRD — Kit de Ensaio do Coral" (8 de dezembro) e o "PRD 2.0 — Coral Jardim Alvorada". Onde os documentos antigos citarem Supabase, RLS, `pg_cron`, código de acesso do coral, AAC, R2 ou Dropbox, vale o que está aqui. O apêndice A diz o que aconteceu com cada item do PRD antigo.

**Como ler.** Seções 1 a 4: produto, etapas, arquitetura, acesso e menu. Seções 5 a 12: tudo da **Etapa 1** (identidade visual, telas, regras, dados, API, importação, Lixeira, arquivos no aparelho). Seção 13: **Etapa 2, Estudo**. Seção 14: **Etapas 3 a 6** (Treino de afinação, autenticação definitiva e produção, Modo desafio, idiomas). Seções 15 a 20: requisitos não funcionais, aceitação, testes, pacote para a IDE, riscos e decisões.

---

## 0. O que mudou desde o v6

| # | Mudança | Onde |
| --- | --- | --- |
| 1 | **Download para o aparelho sai dos critérios da Etapa 1** (antigos itens 22 a 24) e vai para os critérios de saída da Etapa 2, onde ele é construído | seções 13.4 e 16 |
| 2 | **Arquivos no Drive deixam de constar como decisão fechada**: "Onde ficam os arquivos" (Drive ou GridFS) é só decisão em aberto | seções 2 e 20 |
| 3 | **Nome do coralista vem da conta** (corrige o resto do v5 que dizia "opcional, só no aparelho") | seção 20 |
| 4 | **Modo coralista não grava**: rota 🔒 exige papel de regente **e** modo regente; no modo coralista responde `403` | seções 3 e 9 |
| 5 | **Coralista não tem o item Apresentações no menu**: vê o que está ativo pelo Início e pelo Repertório | seção 4.3 |
| 6 | **Ícone do app é a marca do coral** (sai a folha) | seção 5 |
| 7 | **IP do bloqueio de tentativas** vem do cabeçalho do proxy da hospedagem (`Fly-Client-IP`), nunca de `X-Forwarded-For` cru | seção 3 |
| 8 | **"Próxima apresentação"** = a apresentação com a próxima data de hoje em diante; datas são dias, sem hora | seções 4.5 e 6.4 |
| 9 | **Tocar enquanto baixa** pode gastar quase o dobro de dados na primeira vez; medir na Etapa 0 (`OFF-11`) | seções 12 e 19 |
| 10 | Abas do celular incluem Recados; apêndice cita C0 a C6; licença OFL da Fredoka One junto da fonte | seções 4.6, 18.2 e apêndice A |

## 0.1. O que mudou do v5 para o v6

| # | Mudança | Onde |
| --- | --- | --- |
| 1 | **Login obrigatório em todo o app.** Ninguém vê nenhuma tela, nem de leitura, sem sessão. Sai a ideia de "coralista sem login, só abre o link" | seções 1, 2, 3 e 20 |
| 2 | **Fase de teste: só o regente usa o app.** Entra com **e-mail + PIN** (`REGENTE_EMAIL` e `REGENTE_PIN` no `.env`). Nenhum coralista usa o app nesta fase | seção 3 |
| 3 | **Modo coralista = visão do regente.** O regente troca para o modo coralista para ver o app como o coral verá, e volta pelo menu do avatar. Sai o item "Sou o regente" e o botão "Sou coralista" | seções 4.2 e 6 |
| 4 | **Toda rota da API exige sessão**, inclusive as de leitura (`401` sem sessão). Link copiado de apresentação leva ao login para quem não está logado | seções 9 e 7 |
| 5 | **Primeiro acesso (C1) vira só a escolha de naipe**, na primeira troca para o modo coralista; o nome vem da conta | seção 6 |
| 6 | **Autenticação definitiva (Etapa 4) passa a valer para todos**: regente e coralistas entram com conta. Membros deixa de ser opcional | seção 14.2 |
| 7 | Idioma: English e Español aparecem na lista **sem "em breve"**, no menu do regente, no menu do modo coralista e em Configurações | seção 6.4 |

## 0.2. O que mudou do v4 para o v5

| # | Mudança | Onde |
| --- | --- | --- |
| 1 | **Produto completo**: todas as etapas descritas (Etapa 1, Estudo, Treino de afinação, autenticação e produção, Modo desafio, idiomas), cada uma com requisitos, casos de borda e critérios de saída | seções 1, 13 e 14 |
| 2 | **Logo e nome do app** (coral em duas fileiras sob o telhado da igreja, verde; "CORAL" com "JARDIM ALVORADA" pequeno embaixo) e **fontes** (Inter no app, Fredoka One no logo) | seções 4.1 e 5 |
| 3 | **Perfil**: o regente controla o próprio modo; o coralista não tem modos, só o avatar | seção 4.2 |
| 4 | **Apresentações** passa a ser a tela de "o que o coral enxerga": apresentações com **uma ou mais datas** e **músicas soltas liberadas**, as duas com **período ativo opcional** | seções 4.3, 4.4 e 8 |
| 5 | **Regra de "ativo agora"**, calculada na leitura (sem cron) e com a hora do servidor | seção 4.4 |
| 6 | **Download**: o que está ativo baixa sozinho; o resto baixa ao tocar, **tocando enquanto baixa**; **sem restrição por naipe**; sem tela de escolha | seção 12 |
| 7 | **PIN do regente é temporário** (só na fase de teste); coralista e regente são **modos**, não tipos de usuário | seção 3 |
| 8 | **Supabase não existe mais**: remover inclusive o cache do Service Worker | seções 18.3 e 16 |
| 9 | **Casos de borda e falhas** de menu, perfil, datas e período | seção 4.5 |
| 10 | Conflito em aberto: arquivos no **GridFS do MongoDB** (projeto atual) ou no **Google Drive** (este PRD) | seção 20 |

---

## 1. Visão, usuários e etapas

**Produto.** Um PWA para o Coral Jardim Alvorada (IPB Jardim Alvorada) ensaiar fora do ensaio: o regente organiza o repertório e decide o que o coral vê; o coralista entra com a sua conta, escolhe seu naipe, estuda com a partitura e o áudio do seu naipe, mesmo sem internet. Mais adiante: treino de afinação e um modo desafio opcional.

**Usuários.** Cerca de **40 coralistas** e **1 regente humano**.

| Papel (modo) | Quem é | O que faz |
| --- | --- | --- |
| Coralista | Membro do coral; **entra com login** (a partir da autenticação definitiva, Etapa 4). **Não usa o app na fase de teste** | Vê o que está ativo, estuda, baixa, lê recados; escolhe o naipe (salvo no aparelho) |
| Regente | Responsável pelo coral | Entra com login (no teste: e-mail + PIN do `.env`); cadastra, importa, edita, libera, publica, apaga; troca para o modo coralista para ver o app como o coral |

**Login obrigatório.** Ninguém entra no app sem login: nenhuma tela, nem de leitura, aparece sem sessão.

**Princípios do produto**
1. **Celular primeiro** para o coralista; **desktop e celular** para o regente.
2. **Funciona com internet ruim**: Opus leve, download em segundo plano, uso offline.
3. **O regente decide o que o coral vê**: nada aparece para o coralista sem estar ativo ou disponível.
4. **Simples de usar**: sem tela de escolha de download, sem tutorial; entrar é só e-mail e senha/PIN.
5. **Nenhum dado pessoal sai do aparelho** além do necessário para a conta (o áudio do microfone nunca sai; naipe e preferências ficam no aparelho).

### Roadmap completo

| Etapa | Entrega | Depende de | Situação |
| --- | --- | --- | --- |
| **0 — Prova técnica** | CORS e `Range` no armazenamento, Opus no Safari do iPhone, encoder em WASM, cota de download | — | Antes de codar o Estudo; seção 12 |
| **1 — Cadastro e painéis** | Login (e-mail + PIN do `.env`), menu, dashboards, Biblioteca, cadastro e importação, Apresentações (datas, período, músicas soltas), Recados, Configurações, Lixeira, troca de modo | — | **Telas desenhadas** (ajustes em R3, R3b e C6) |
| **2 — Estudo** | Tela de música (PDF + player), download automático e ao tocar, uso offline | Etapa 0 e 1 | Seção 13 (sem telas desenhadas) |
| **3 — Treino de afinação** | Tela Treinar e app montador de treino | Etapa 2 e teste de latência | Seção 14.1 |
| **4 — Autenticação definitiva e produção** | Troca do e-mail + PIN do `.env` por autenticação de verdade para regente **e coralistas**; Membros; hospedagem no domínio da igreja; agendador da Lixeira; backups | Etapa 1 e decisão de produção | Seção 14.2 |
| **5 — Modo desafio** | Trilha, XP, ofensiva, conquistas, opcional e sem ranking | Etapa 2 | Seção 14.3 |
| **Transversal — Idiomas** | EN e ES traduzidos | Etapa 1 | Seção 14.4 |

### Dentro da Etapa 1
- Menu, painéis iniciais do **regente** e do **coralista**.
- **Biblioteca** de músicas (listar, buscar, filtrar) e **cadastro** (individual e por importação do computador e do Google Drive, com revisão).
- **Apresentações**: criar com datas, montar repertório, publicar, arquivar; **liberar músicas soltas**; período ativo opcional.
- **Recados** do regente.
- **Lixeira**.
- **Login obrigatório** com e-mail + PIN do `.env` (temporário, só o regente); troca para o modo coralista; **Configurações**: naipes, nome do regente e do coral, Drive conectado, acesso, qualidade do áudio e idioma.
- **Conversão de áudio para Opus** (depois de a importação funcionar).
- Idioma PT-BR (EN e ES preparados, não traduzidos).

### Fora da Etapa 1
- Estudo (player + PDF) e **download para uso offline**; Treino; Modo desafio; Membros, contas de coralista e login definitivo; importação do Dropbox (não prevista).

---

## 2. Decisões de arquitetura

| Tema | Decisão | Substitui |
| --- | --- | --- |
| App | PWA em Next.js, menu superior | — |
| Banco | MongoDB Atlas (produção); MongoDB em Docker (desenvolvimento) | Supabase Postgres, RLS, `pg_cron` |
| Acesso a dados | Só pelo servidor (Route Handlers do Next.js) | Acesso direto do navegador ao Supabase |
| Arquivos | **Google Drive**, numa pasta do app ("Kit de Ensaio"), leitura pública por link. **Decisão em aberto** contra o GridFS do MongoDB (seção 20) | Supabase Storage, R2, Dropbox |
| Download | O navegador do coralista baixa **direto do Drive**; nenhum byte passa pelo servidor | URLs assinadas |
| Origem das músicas | Computador e Google Drive | Dropbox |
| Áudio | Opus estéreo (até 96 kbps máx.; se vier abaixo de 96 kbps, mantém o kbps original), convertido no navegador do regente (Rust → WebAssembly) | AAC mono 64 kbps |
| Acesso | **Login obrigatório** para todos. Teste: só o regente, com **e-mail + PIN** em `REGENTE_EMAIL`/`REGENTE_PIN`; sessão `iron-session`. Depois: autenticação definitiva para regente e coralistas (Etapa 4) | Código do coral, sessão anônima, login Google do regente, coralista aberto |
| Modo coralista | Visão do app como o coral vê; no teste, usada pelo regente pela troca de modo | — |
| Offline | IndexedDB (arquivos) + Serwist (casca do app) | — |
| Hospedagem | Fly.io durante o teste; produção adiada de propósito | — |
| Agendador (cron) | **Nenhum durante o teste** | `pg_cron` |

**Pasta de repertório = Apresentação.** A Biblioteca guarda todas as músicas, sem pastas, e a **Apresentação** é o agrupamento: uma seleção ordenada de músicas. Uma música pode estar em várias apresentações sem ser copiada.

**Segurança dos arquivos.** O login protege o app e todas as listagens. **Os bytes no Drive, porém, não passam pelo login**: no desenho com download direto do Drive, os arquivos ficam como "qualquer pessoa com o link" e o navegador baixa pela API do Drive com uma chave restrita por domínio (referrer) e só à API do Drive; quem tiver o ID do arquivo consegue baixar. Isso conflita com "ninguém entra sem login". Se não for aceitável, os arquivos vão para o **GridFS** com `GET /api/files/[id]` exigindo sessão (decisão em aberto, seção 20). Rascunhos e itens da Lixeira nunca são devolvidos a ninguém no modo coralista.

**Fase de teste só com o regente.** Nenhum coralista usa o app enquanto o login for e-mail + PIN do `.env`. Contas de coralista chegam com a autenticação definitiva (Etapa 4).

---

## 3. Acesso e papéis

**Login obrigatório: ninguém entra no app sem login.** Toda página, inclusive as de leitura do modo coralista, mostra a tela de login quando não há sessão.

| Fase | Quem entra | Como |
| --- | --- | --- |
| **Teste (agora)** | **Só o regente.** Nenhum coralista usa o app | E-mail + PIN do `.env` (`REGENTE_EMAIL`, `REGENTE_PIN`) |
| **Definitiva (Etapa 4)** | Regente e coralistas, cada um com a sua conta | Método em aberto (seção 14.2) |

| Modo | Quem usa | Pode |
| --- | --- | --- |
| Regente | O regente logado | Tudo: cadastrar, importar, editar, publicar, apagar |
| Coralista | No teste, o regente, para ver o app como o coral verá; depois, os coralistas | Ler: painel, repertório, recados |

> **O login por e-mail + PIN do `.env` é temporário e vale só para a fase de teste.** Depois entra uma autenticação de verdade, com contas para o regente e para os coralistas. O que **não** muda na troca: o login obrigatório, as telas, a ideia de **dois modos no mesmo app** (o regente troca entre Regente e Coralista) e a proteção das rotas no servidor. O que muda: só o módulo `regente.ts` (verificação das credenciais e criação da sessão) e a tela de login. Por isso **nenhuma rota nem tela deve ler `REGENTE_EMAIL` ou `REGENTE_PIN` diretamente**: tudo passa por `requireSession()`/`requireConductorSession()` e por `regente.ts`.

### Login de teste (e-mail + PIN do `.env`)
- E-mail em `REGENTE_EMAIL` e PIN em `REGENTE_PIN`, no `.env`, **em texto puro**, só no servidor. Sem cadastro, sem JWT, sem criptografia do PIN. PIN recomendado com 8 ou mais caracteres, com letras e números.
- `POST /api/auth/login` recebe e-mail e PIN. O e-mail é comparado sem diferença de maiúsculas e sem espaços nas pontas; o PIN com `crypto.timingSafeEqual`. Os dois precisam bater. Se acertar, cria sessão com `iron-session` (segredo em `SESSION_SECRET`) num cookie `httpOnly`, `Secure`, `SameSite=Lax`, validade de **7 dias**, já no modo regente.
- Erro de e-mail ou de PIN mostra **a mesma mensagem** ("E-mail ou PIN incorretos"), sem dizer qual dos dois errou.
- **Limite de tentativas por IP:** 5 erros, bloqueio de 1 minuto. O contador fica no **MongoDB** (coleção `rateLimits`, índice TTL), porque contador em memória não funciona em hospedagem serverless e se perderia ao reiniciar.
- **De onde vem o IP:** atrás do proxy da hospedagem, o IP é lido só do cabeçalho que o próprio proxy grava (`Fly-Client-IP` no Fly.io; em outra hospedagem, o equivalente dela). **Nunca** do `X-Forwarded-For` como chegou, porque o cliente pode escrever nele qualquer valor e escapar do bloqueio. A leitura fica numa função única (`getClientIp()`), trocada junto com a hospedagem.
- **`REGENTE_EMAIL` ou `REGENTE_PIN` ausente:** o login é recusado para qualquer combinação (nunca "vazio aceito") e o servidor registra um erro claro no log.
- **Toda rota valida a sessão no servidor**, inclusive as de leitura (`requireSession()`). As que gravam, apagam, publicam, importam ou mexem no Drive exigem também o papel de regente **e** o modo regente ativo (`requireConductorSession()`). Esconder o botão não protege nada. Sem sessão, a resposta é `401`; com sessão no modo coralista (ou sem papel de regente), `403`.
- **O modo fica na sessão** (cookie `iron-session`), não no aparelho: `POST /api/auth/mode` grava o modo e as rotas de leitura usam o modo da sessão para decidir o que devolver (tudo no modo regente; só o que está ativo agora no modo coralista).
- A verificação fica num único módulo (`apps/web/src/server/auth/regente.ts`), para trocar por outro método depois sem mexer nas rotas.
- `POST /api/auth/logout` apaga o cookie. `GET /api/auth/session` informa se há sessão, o papel e o modo atual.
- Cookie adulterado ou selado com outro `SESSION_SECRET` é tratado como **sem sessão** (`401`), nunca como erro 500.
- Trocar `REGENTE_EMAIL` ou `REGENTE_PIN` e reiniciar vale para novos logins; sessões já abertas continuam até expirar.

### Tela de login (tela cheia) — `/entrar`
**Qualquer página** aberta sem sessão leva à tela cheia de login; depois de entrar, o app volta à página que foi pedida (ou ao Início do regente). Não é um modal e não existe nenhuma tela antes dela.

| Estado | O que aparece |
| --- | --- |
| Inicial | Cartão de 440 px: ícone de cadeado em verde claro, título "Entrar", campo **E-mail** (foco automático), campo **PIN** com "Mostrar", botão verde "Entrar", rodapé "Este aparelho fica conectado por 7 dias ou até você sair pelo menu do perfil." Cabeçalho com o logo. **Sem botão "Sou coralista".** Enter envia; sem envio duplo |
| E-mail ou PIN errado | Campos com borda vermelha e "E-mail ou PIN incorretos. Restam N tentativas." Nenhum cookie é criado |
| Campo vazio | Erro no campo, no cliente, sem chamada ao servidor |
| Bloqueado | Campos desabilitados e "Muitas tentativas. Tente de novo em N segundos." com contagem regressiva |
| Celular | Mesma tela; o teclado abre no campo de e-mail (`type="email"`) |

### Sessão que expira durante uma edição
Se a sessão acabar enquanto o regente edita, a próxima gravação recebe `401`. O app mostra o login **sem perder o texto digitado** e refaz a gravação depois da entrada.

---

## 4. Navegação (etapa 0: menu)

Menu superior, 64 px de altura, fundo branco com linha fina embaixo, igual em todas as telas. Da esquerda para a direita: logo e nome do app, itens de navegação, perfil.

### 4.1 Logo e nome do app (0.1 e 0.2)
- **Logo:** a marca do coral (duas fileiras de cantores sob o telhado de uma igreja, em verde), ao lado do nome. Fica à esquerda em todas as telas e leva ao Início.
- **Nome do app:** **CORAL JARDIM ALVORADA**, escrito com a palavra "CORAL" em destaque e "JARDIM ALVORADA" bem pequeno embaixo dela (Fredoka One, desenhado como imagem vetorial; ver `fontes-coral.md`).
- Quando o nome do coral for editado em Configurações, ele aparece nos textos e saudações; o **logo e o nome do menu são fixos** (marca do app).

### 4.2 Perfil (0.3)
O perfil fica à direita e abre o **menu do avatar**.

| Quem é | O que o perfil mostra |
| --- | --- |
| **Regente no modo regente** | Nome e **modo atual**. **Controle do próprio modo**: troca entre **Regente** e **Coralista**. Também: idioma, Configurações, Lixeira, Sair |
| **Regente no modo coralista** | Nome, naipe atual com troca rápida, **controle de modo** (para voltar ao modo regente), idioma e Sair |
| **Coralista** (a partir da Etapa 4) | Nome, naipe atual com troca rápida, idioma e Sair. **Sem controle de modo** |

- Não existe item "Sou o regente" nem botão "Sou coralista": todo mundo já entra logado, e o papel vem da conta. O controle de modo só aparece para quem é regente.
- Treinar e Desafios **não aparecem** no menu até estarem prontos.

### 4.3 Itens navegáveis do menu (0.4)

| Item | Regente | Coralista |
| --- | --- | --- |
| **Início** (0.4.1) | Abre o **dashboard** do regente | Abre o dashboard do coralista |
| **Apresentações** (0.4.2) | Cadastra apresentações e **libera músicas soltas** para ficarem ativas, com **período ativo opcional** | — (não aparece no menu; o que está **ativo agora** aparece no Início e no Repertório, e o detalhe abre em `/apresentacoes/[id]`) |
| Biblioteca | Sim (cadastro das músicas) | — (o coralista usa Repertório) |
| Repertório | — | Sim |
| Recados | Sim (cria e edita) | Sim (só lê) |

**Apresentações (0.4.2).** É a tela em que o regente decide **o que o coral enxerga**. Ela tem duas partes:
1. **Apresentações:** cada uma tem **uma ou mais datas** (pelo menos uma), título, descrição, músicas na ordem e PDF geral.
2. **Músicas liberadas (soltas):** música da biblioteca que o regente deixa **ativa** sem estar numa apresentação.

Tanto a apresentação quanto a música solta podem ter um **período ativo opcional** (início e/ou fim).

### 4.4 Regra de "ativo agora"
- **Ativo** = apresentação *publicada* ou música solta *ativa*, **e** dentro do período, se houver um.
- **Disponível** = música que o coralista pode abrir mesmo sem estar ativa: aparece em **Repertório > Todas as músicas**, **sem destaque e sem download automático**; toca e baixa **ao clicar** (seção 12). Rascunho, arquivada e Lixeira nunca aparecem para o coralista.
- Sem período: fica ativo enquanto estiver publicado ou ativo. Só com **início**: começa a valer na data (antes disso o regente vê "agendada" e o coralista não vê). Só com **fim**: deixa de valer depois da data.
- O fim do período **não usa cron**: "ativo agora" é calculado no momento da leitura, comparando com a data atual.
- Uma apresentação cuja última data já passou **não** fica inativa sozinha; o regente a marca como realizada ou define o fim do período.
- O que está ativo agora é o que o coralista **vê** e o que o app **baixa sozinho** (seção 12). Fora do período, deixa de aparecer na lista do coralista e de entrar no download automático; o que já está no aparelho continua tocando.

### 4.5 Casos de borda e falhas (menu, perfil e Apresentações)

Cada item abaixo vale como requisito, e todos viram casos de teste (`MEN-*` e `PER-*` no arquivo de casos de uso).

**Menu e perfil**
- **Regente troca para o modo coralista com algo não salvo:** o app pergunta "Você tem alterações não salvas. Sair sem salvar?" antes de trocar; nunca perde texto em silêncio.
- **Regente no modo coralista abre uma rota só do regente** (por exemplo, `/biblioteca`): vai ao Início do coralista, sem erro e sem mostrar dado do regente.
- **Qualquer URL aberta sem sessão:** mostra a tela de login; depois de entrar, volta à URL pedida. Nunca mostra conteúdo.
- **Coralista abre uma rota do regente por URL** (Etapa 4 em diante): responde "sem permissão" e volta ao Início. Nunca mostra conteúdo.
- **Sessão expira com o app aberto:** a próxima ação (leitura ou gravação) recebe `401` e o app mostra o login, sem perder o texto digitado (seção 3).
- **Sem nome na conta:** o avatar mostra um ícone genérico e a saudação é genérica. **Nome longo:** corta com reticências e o nome completo aparece ao tocar.
- **Idioma sem tradução:** cai no texto em português, sem quebrar a tela.
- **Tela estreita (< 360 px):** o nome do app mostra só a marca e a palavra "CORAL"; o "JARDIM ALVORADA" pequeno some. Os itens do menu viram abas com rolagem horizontal, e o item atual continua destacado.
- **Sem internet:** com sessão válida, a casca do app e o menu abrem; as listas mostram "sem conexão" no lugar dos dados; nenhum item do menu leva a erro em branco. Sem sessão e sem internet: tela de login com aviso "sem conexão".
- **Logo:** é desenhado dentro da página (não é arquivo externo), então não pode ficar "quebrado"; tem texto alternativo "Coral Jardim Alvorada".

**Datas e período ativo (Apresentações)**
- **Datas:** a apresentação precisa de **pelo menos uma**. Remover a última bloqueia o salvamento com "Informe ao menos uma data". Data repetida é ignorada. As datas ficam em ordem. Data no passado é permitida (registro), com aviso. **As datas são dias, sem hora** (horário de Brasília); se a hora for necessária, ela vai na descrição.
- **"Próxima apresentação":** para cada apresentação vale a **próxima data de hoje em diante** (hoje conta até 23:59:59). Entre as apresentações publicadas, ou em preparação para o regente, aparece a de próxima data mais cedo; empate, a criada primeiro. Apresentação cujas datas já passaram todas não é "próxima".
- **Período inválido:** fim **antes** do início bloqueia o salvamento. Fim já passado ao salvar: aviso "Este período já terminou; o coral não verá esta apresentação" e permite salvar.
- **Fuso e relógio:** datas e períodos usam o horário de Brasília. O **fim vale até 23:59:59 do dia**. O **servidor** decide o que está "ativo agora"; o relógio do celular nunca decide (um aparelho com data errada não vê nem baixa o que não deve).
- **Apresentação em preparação com período:** o período não a ativa; "ativo" exige estar *publicada* (ou a música estar *ativa*).
- **Início no futuro:** o regente vê "Agendada para dd/mm"; o coralista não vê nem baixa.
- **Fim chega com o coralista usando o app:** a lista some na próxima carga; a música que ele está tocando termina de tocar; o que já está salvo no aparelho **não é apagado**.
- **Música solta que também está numa apresentação ativa:** aparece **uma vez só** para o coralista, e os arquivos baixam uma vez. Ela fica ativa se **qualquer** das duas regras valer.
- **Música solta ativa vai para a Lixeira:** some do coral e do download; ao restaurar, volta ativa **com o mesmo período**.
- **Todas as músicas de uma apresentação ativa estão na Lixeira:** o coralista vê "Nenhuma música disponível por enquanto"; sem erro.
- **Música ativa sem arquivos:** aparece com "sem material ainda"; não quebra o download automático.
- **Coralista abre por URL uma apresentação inativa, fora do período ou apagada:** "Esta apresentação não está disponível", sem revelar o título.
- **Mudar o período de algo já baixado:** o app não apaga do aparelho; só deixa de baixar e de listar.
- **Publicar apresentação sem músicas:** permitido, com aviso no checklist ("nenhuma música").
- **Duas abas editando a mesma apresentação:** vale a última gravação (decisão fechada), sem corromper as datas.

### 4.6 Celular
No celular o menu vira abas no topo (coralista: Início, Repertório, Recados; regente: Início, Apresentações, Biblioteca, Recados) e o avatar abre as opções.

---

## 5. Identidade visual (fechada) e tokens

**Estilo B.** Fundo branco e cinza claro, cabeçalho branco com linha fina, **uma só cor de marca (verde)**, fonte **Inter** em todo o texto das telas (sem Lora nem fontes decorativas); a Fredoka One existe só dentro do logo, desenhada como vetor (seção 4.1). O que antes era dourado, âmbar ou laranja virou verde ou cinza. **A marca do coral (seção 4.1) é o ícone do app** (PWA e favicon). O logo da IPB Alvorada (laranja) **não** é usado agora; pode entrar depois na tela de boas-vindas do coralista.

| Token | Valor | Uso |
| --- | --- | --- |
| `--verde` | `#2F7D5B` | Botões principais, selecionados, barras, foco |
| `--verde-texto` | `#1F6B4A` | Texto e links em verde |
| `--verde-claro` | `#EAF4EE` | Fundos de destaque, ícones, chips ativos |
| `--tinta` | `#111827` | Texto principal |
| `--cinza-texto` | `#5F6672` | Texto de apoio |
| `--borda` | `#E5E7E6` | Bordas de cartões |
| `--linha` | `#EEF0EF` | Divisórias finas |
| `--borda-input` | `#D1D5DB` | Bordas de campos |
| `--fundo` | `#F6F7F6` | Fundo da página |
| `--branco` | `#FFFFFF` | Cartões e cabeçalho |
| `--erro` | `#9B2C2C` | Erros e campo inválido (única cor fora do verde e do cinza) |

**Regras visuais**
- Texto sobre verde sólido é branco (`#FFFFFF`). Nunca verde sobre verde (ex.: letra do naipe selecionado).
- Chips de "falta material" são **cinza**, não âmbar. Chips de material completo são verde claro.
- Caixas de seleção são quadrados arredondados (raio de 6 px). Círculos são só para botões de opção e interruptores.
- Alvos de toque de 44 px ou mais; contraste de texto de 4,5:1 (verificar os cinzas e os chips).
- Texto leve e claro para quem tem pouca familiaridade com tecnologia; tempos em MM:SS; velocidades como 0,75x / 1x / 1,25x.

---

## 6. Telas da Etapa 1

O desenho está no canvas "Coral Jardim Alvorada — nova proposta visual", página "Etapa 1". **O desenho é a referência visual; este documento é a referência de comportamento.**

### 6.1 Regente (desktop, usável no celular)

| # | Tela | Rota | Desenho |
| --- | --- | --- | --- |
| R1 | Início do regente | `/` | ✓ |
| R2 | Apresentações (lista) | `/apresentacoes` | ✓ |
| R3 | Nova / editar apresentação (agora com **uma ou mais datas** e **período ativo opcional**) | modal em `/apresentacoes` | ✓, **a ajustar** |
| R3b | **Músicas liberadas (soltas)** com período ativo opcional | seção em `/apresentacoes` | **a desenhar** |
| R4 | Montar apresentação (músicas, ordem, PDF geral, publicar) | `/apresentacoes/[id]` | ✓ |
| R4b | Adicionar músicas à apresentação (gaveta com busca e seleção múltipla) | gaveta em `/apresentacoes/[id]` | ✓ |
| R5 | Biblioteca | `/biblioteca` | ✓ |
| R6 | Detalhe da música (abas: Informações, Arquivos, Apresentações, Histórico) | `/biblioteca/[id]` | ✓ |
| R7 | Adicionar música | `/biblioteca/nova` | ✓ |
| R8 | Importar: escolher origem e conectar o Drive | `/importar` | ✓ |
| R9 | Importar: navegar no Drive e escolher a pasta | `/importar/drive` | ✓ |
| R10 | Importar: revisão | `/importar/[jobId]` | ✓ |
| R11 | Importar: progresso e resultado | `/importar/[jobId]/progresso` | ✓ |
| R12 | Histórico de importações | `/importar/historico` | ✓ |
| R13 | Recados | `/recados` | ✓ |
| R14 | Configurações | `/configuracoes` | ✓ |
| R15 | Lixeira | `/lixeira` | ✓ |
| R16 | Login: tela cheia com e-mail + PIN, erro e bloqueio | `/entrar` | ✓, **a ajustar** (campo de e-mail, sem "Sou coralista") |
| R17 | Menu do avatar | menu | ✓ |

### 6.2 Coralista (celular primeiro)

| # | Tela | Rota | Desenho |
| --- | --- | --- | --- |
| C0 | Login (versão celular) | `/entrar` | ✓, **a ajustar** |
| C1 | Escolha de naipe (primeira troca para o modo coralista) | `/bem-vindo` | ✓, **a ajustar** (sem campo de nome) |
| C2 | Início do coralista | `/` | ✓ |
| C3 | Repertório (busca + apresentações) | `/repertorio` | ✓ |
| C4 | Detalhe da apresentação (lista de músicas) | `/apresentacoes/[id]` | ✓ |
| C5 | Recados | `/recados` | ✓ |
| C6 | Menu do avatar no modo coralista (naipe, modo, idioma, Sair) | menu | **a desenhar** |

### 6.3 Estados que toda tela de lista precisa ter
Carregando (cartões cinza, sem salto de layout), vazio, busca sem resultado, erro de servidor (mensagem amigável, "Tentar de novo", sem stack trace) e **sem internet** (faixa de aviso e a última lista salva). Desenhados na tela "Estados". Músicas incompletas mostram selos cinza com o que falta.

### 6.4 Detalhes das telas principais

**R1 · Início do regente**
- Saudação conforme a hora do dia com o nome das Configurações ("Bom dia, Carlos"). Sem nome: "Bom dia, regente".
- Próxima apresentação (regra da seção 4.5: a de próxima data mais cedo, de hoje em diante): título, essa data (e "+N datas" se houver mais), situação, barra "X de Y com material completo", lista de músicas com selos de material (PDF, S, C, T, B, Todos, Playback) e duração, botão Copiar link.
- "Falta material": músicas com pendência, cada uma leva ao detalhe.
- Recado atual com botão Editar.
- Uso do Drive em barra (usado / espaço da conta). Não há limite fixo por coral; o limite é o espaço do Drive do regente.
- Ações: Nova apresentação, Importar do Google Drive.
- Sem dados: estado vazio com "Criar a primeira apresentação" e chamada para importar.

**R5 · Biblioteca**
- Busca por título (ignora acentos e maiúsculas), filtros Todas, Falta material, Convertendo, Arquivadas (com contagem).
- Tabela: Música, Material (selos), Apresentações, Origem (Computador/Google Drive), Duração. No celular vira lista de cartões.
- Selo "Convertendo para Opus" enquanto a conversão não termina; "Original (Opus pendente)" se a conversão foi interrompida.

**R6 · Detalhe da música**
- Abas Informações (título e observação editáveis), Arquivos (um cartão por tipo, com Ouvir, Trocar, Adicionar), Apresentações ("Está em N apresentações", com data e links) e Histórico.
- Trocar um arquivo mantém a música e muda a versão (md5).
- "Mover para a Lixeira" pede confirmação e mostra as dependências.

**R7 · Adicionar música**
- Título (obrigatório), observação (até **200 caracteres**).
- Área para arrastar ou escolher arquivos; o tipo é reconhecido pelo nome do arquivo (naipes cadastrados, `todos`/`completa`, `playback`, `partitura`, `letra`) e pode ser corrigido por arquivo.
- Permite salvar incompleta: vira **rascunho** (invisível para o coralista) até ter pelo menos um arquivo.
- **Título já existente (igual depois de ignorar acentos e maiúsculas) é bloqueado**, com o erro "Já existe uma música com esse título". Na importação, música existente recebe os arquivos que faltam (ver R10).
- PDF até **10 MB**; áudio até **10 MB**; áudio MP3, M4A, WAV, FLAC ou OGG. Arquivo maior ou de tipo inválido é recusado antes do envio, com mensagem clara.
- Falha no envio mostra o erro e "Tentar de novo"; nada fica "meio criado".

**R4 · Montar apresentação**
- Lista ordenável (arrastar ou botões cima/baixo; as setas das pontas ficam desabilitadas), botão Adicionar músicas, remover da apresentação (não apaga a música).
- Checklist "Antes de publicar": lista o que falta por música (ex.: "sem PDF", "sem Tenor e Baixo"). **Publicar com pendências é permitido**; o coralista vê o que existe e o que falta.
- PDF geral (partituras e/ou letras) associado à apresentação.
- Ações: Publicar, Despublicar (volta a "Em preparação"), Marcar como realizada, Arquivar e restaurar, Mover para a Lixeira (as músicas **não** são afetadas).
- Música que está na Lixeira aparece marcada "na Lixeira" (ver seção 11).

**R10 · Revisão da importação**
- À esquerda, a estrutura encontrada (músicas, PDF geral, não reconhecidos). À direita, a música selecionada com título editável e a tabela de arquivos (tipo editável, tamanho, "depois de importar").
- Escolha: a pasta raiz vira uma **apresentação** ou só músicas na biblioteca.
- Música que já existe aparece como "Já está": por padrão somam-se só os arquivos que faltam; opção "Criar outra".
- Prefixos numéricos no nome da pasta (`001 - Hino Novo`) são ignorados no título e nunca usados como ID.
- Barra fixa: contagem de arquivos, quantos serão convertidos, Cancelar e Importar. Pasta sem nada reconhecível: aviso "nada para importar" e botão desabilitado.
- Os arquivos de origem nunca são alterados: o app grava **cópias** na pasta "Kit de Ensaio".

**R11 · Progresso e resultado**
- Progresso por música e por arquivo (baixar → converter → enviar). Um erro não derruba as demais músicas; o erro aparece no resultado com "Tentar de novo".
- Resumo final: importadas, com avisos, com erro. O link "Ver na Biblioteca" só habilita ao terminar.
- Se a conexão cair, a importação pausa com aviso e retoma sem duplicar.

**R13 · Recados**
- Criar, editar e remover. Texto de até **200 caracteres**, com contador. Quebras de linha e links são exibidos como texto seguro (sem HTML).

**R14 · Configurações**
- **Naipes do coral**: lista ordenável com nome, sigla (S, C, T, B), palavras que reconhecem o naipe no nome do arquivo (aliases), contagem de uso e interruptor ativo/inativo. Começa com Soprano, Contralto, Tenor e Baixo; o regente renomeia, cria (ex.: Soprano 2), reordena e desativa. Nome e sigla são únicos. Naipe com arquivos não é apagado, só desativado; sem arquivos pode ser apagado. **Todos**, **Playback**, **Partitura** e **Letra** são tipos fixos, não naipes.
- Os naipes ativos alimentam: selos da Biblioteca (pela sigla), escolha de naipe do modo coralista (C1), seletor de tipo no cadastro e na importação, e o reconhecimento automático da importação.
- **Perfil**: nome do regente (saudação) e nome do coral.
- **Google Drive**: conta conectada, link da pasta "Kit de Ensaio", uso, Reconectar e Desconectar (com confirmação). Sem conexão, importar e enviar mostram aviso para reconectar.
- **Acesso**: "O e-mail e o PIN de acesso ficam no servidor, não neste app. Para trocar, mude `REGENTE_EMAIL` ou `REGENTE_PIN` no servidor." e o botão "Sair neste aparelho".
- **Qualidade do áudio** (só leitura): Opus estéreo de até 96 kbps (se a música vier com menos de 96 kbps, mantém o kbps original; nunca usar mono).
- **Idioma**: Português (Brasil), English, Español.

**Escolha de idioma — onde fica**

| Onde | Quem | O que mostra |
| --- | --- | --- |
| **Menu do avatar** (canto direito do menu superior), seção "Idioma" | Modo regente (R17, desenhado) e modo coralista (C6, a desenhar) | Português (Brasil) · English · Español |
| **Configurações → Idioma** | Regente (R14) | Os mesmos três itens, como segundo lugar para achar a escolha |

- O menu do avatar no **modo regente** tem, de cima para baixo: nome e modo atual; "Modo" (Regente / Coralista); **Idioma**; Configurações; Lixeira; Sair.
- O menu do avatar no **modo coralista** (C6) tem: nome e naipe atual com troca; "Modo" (só para quem é regente, para voltar ao modo regente); **Idioma**; Sair. No celular, o avatar fica à direita do cabeçalho.
- A escolha de naipe (C1) **não** pergunta o idioma: começa em PT-BR e troca-se depois pelo menu do avatar.
- A escolha vale **só no aparelho** e persiste ao recarregar. **Em aberto:** EN e ES aparecem sem "em breve"; decidir se são traduzidos já na Etapa 1 ou se só aparecem quando estiverem traduzidos (hoje, escolhidos, mostrariam os textos em PT).

**R15 · Lixeira**
- Lista músicas e apresentações com tipo, nome e "dias restantes". Ações: Restaurar, Excluir definitivamente, Esvaziar agora (com confirmação). Vazia: estado vazio e "Esvaziar" desabilitado. Regras na seção 11.

**C1 · Escolha de naipe**
- Aparece **depois do login**, na primeira vez que se entra no modo coralista naquele aparelho (no teste, quando o regente troca para o modo coralista). Só pede o naipe, entre os naipes **ativos** do cadastro; o nome vem da conta. "Ainda não sei" entra sem naipe e mostra todos os naipes, com convite a escolher depois. O naipe fica salvo no aparelho.

**C2 · Início do coralista**
- Saudação com o nome da conta ("Olá, Ana"; sem nome: "Olá, coralista"), "Meu naipe" (troca rápida), próxima apresentação, recado do regente, novidades (selos Novo e Áudio atualizado).
- "Continuar de onde parou" só aparece depois que a tela de Estudo existir. Tocar ou baixar uma música mostra, por enquanto, que isso chega na próxima etapa.

**C3 · Repertório** — apresentações publicadas e "Todas as músicas", busca por título, indicador de material completo ou faltando.
**C4 · Detalhe da apresentação** — músicas na ordem, e para cada uma o estado do **meu naipe** ("Soprano pronto", "sem partitura"). Botões "Partituras" e "Letras" (PDF geral) só aparecem se existirem. Apresentação despublicada, por link direto, mostra "indisponível". Link aberto sem sessão leva ao login antes.
**C5 · Recados** — recado ativo do regente; sem recado, estado vazio.

---

## 7. Regras de negócio e limites (consolidado)

| Tema | Regra |
| --- | --- |
| Tamanho de arquivo | PDF até 10 MB; áudio de origem até 10 MB. O app recusa antes de enviar |
| Formatos | PDF para partitura, letra e PDF geral; áudio MP3, M4A, WAV, FLAC ou OGG |
| Observação da música | Até 200 caracteres |
| Recado | Até 200 caracteres; a 201ª letra é impedida |
| Título de música | Obrigatório; **único** (comparação sem acentos e sem diferença de maiúsculas); duplicado é **bloqueado** |
| Nome de apresentação | Obrigatório |
| Naipe | Nome e sigla únicos; com arquivos só desativa |
| Rascunho | Música sem nenhum arquivo é rascunho: invisível para o coralista |
| Publicação | Apresentação pode ser publicada com pendências; o coralista vê o que falta |
| Acesso | **Login obrigatório**: nenhuma tela nem rota responde sem sessão (`401`) |
| Visibilidade no modo coralista | Só o que está **ativo agora** (seção 4.4); nunca rascunhos, apresentações em preparação (nem por URL direta) ou itens da Lixeira |
| Edição simultânea | **A última gravação vence**; só existe um regente humano. Sem corromper nem duplicar registros |
| Duplo clique | Salvar, Criar e Publicar não duplicam registros |
| Texto do usuário | Sempre exibido como texto; títulos com `<script>` não executam; acentos, `&` e emoji persistem corretamente |
| Substituir arquivo | Mantém a música e o link; muda `version` (md5) |
| Excluir música em apresentação | Pede confirmação e lista as dependências; o padrão é **arquivar** ou mandar à Lixeira |
| Dados | Todo documento leva `choirId`; nenhuma leitura ou gravação cruza `choirId` |
| Corpo inválido | `400` com mensagem; nada é gravado |

---

## 8. Modelo de dados (MongoDB)

Todo documento leva `choirId`, mesmo com um coral só.

### `songs`
```
_id, choirId, title, titleNorm, note (≤200),
status: 'rascunho' | 'disponivel' | 'ativa' | 'arquivada',   // 'disponivel' = coralista abre e baixa ao clicar; 'ativa' = liberada: destaque e download automático
activeFrom?: Date, activeUntil?: Date,          // período ativo opcional (só vale para música solta)
assets: [{
  _id,
  kind: 'pdf' | 'audio',
  label: 'voz' | 'todos' | 'playback' | 'partitura' | 'letra' | 'outro',
  voiceId: <id do naipe em choirs.voices>,                 // só quando label = 'voz'
  original: { driveFileId, md5, bytes, format },          // cópia do arquivo de origem na pasta do app
  opus: { driveFileId, md5, bytes, bitrateKbps, durationMs } | null,
  version: <md5 do arquivo que o app deve tocar>,          // muda quando o regente troca o arquivo
  conversion: 'nao_aplicavel' | 'pendente' | 'convertendo' | 'pronto' | 'erro',
  source: { type: 'computador' | 'drive', driveFileId?, driveUrl? },
  importedAt
}],
durationMs, createdAt, updatedAt,
deleteAt?                    // Lixeira: 30 dias à frente
```
Índices: `{choirId, titleNorm}` **único** (bloqueio de título duplicado), `{choirId, status}`, `{deleteAt}` (só para a limpeza consultar; **sem TTL**, ver seção 11).

### `presentations`
```
_id, choirId, title, description,
dates: [Date],                // uma ou mais datas; **pelo menos uma**
activeFrom?: Date, activeUntil?: Date,   // período ativo opcional
status: 'preparacao' | 'publicada' | 'realizada' | 'arquivada',
songs: [{ songId, order, note }],
generalDocs: [{ kind: 'partituras' | 'letras', driveFileId, md5, bytes }],
publishedAt, archivedAt, createdAt, updatedAt,
deleteAt?                    // Lixeira
```

### `choirs`
```
_id, name, regenteName,
voices: [{ id, name, abbr, aliases: [..], order, active }],     // naipes
createdAt, updatedAt
```
- Começa com Soprano (S), Contralto (C), Tenor (T) e Baixo (B).
- `aliases` são as palavras que a importação procura no nome do arquivo (`sop`, `alto`, `bx`...).
- Naipe com arquivos não é apagado, só `active: false`. Naipe sem arquivos pode ser removido.
- Um registro por coral (hoje há um coral).

### `notices`
`_id, choirId, text (≤200), active, publishedAt`

### `importJobs`
```
_id, choirId, source: 'computador' | 'drive',
status: 'revisao' | 'enviando' | 'convertendo' | 'concluido' | 'erro',
rootName, rootAs: 'apresentacao' | 'biblioteca',
items: [{ path, kind, label, songTitle, state, error? }],
createdAt, finishedAt, summary
```

### `driveConnections`
`_id, choirId, accountEmail, refreshTokenEnc, scopes, connectedAt`. O refresh token do regente é guardado **criptografado** com `TOKEN_ENC_KEY` e usado pelo servidor na limpeza da Lixeira e na renovação do acesso. (O PIN, ao contrário, fica em texto puro no `.env`, por decisão.)

### `rateLimits`
`_id (ip), count, expiresAt`, com índice TTL em `expiresAt` (bloqueio do PIN).

### Regras de dados
- Editar uma música nunca a copia para dentro das apresentações; elas só guardam o `songId`.
- Substituir um arquivo mantém o link da música e muda `version`.
- Música na Lixeira **continua referenciada** pelas apresentações (seção 11).

---

## 9. Rotas de API

Todas no servidor. **Toda rota exige sessão** (`401` sem ela), exceto `POST /api/auth/login`. 🔒 = exige, além da sessão, o papel de regente. **Com os arquivos no Drive, nenhuma rota entrega bytes de áudio ou PDF** (o navegador baixa direto do Drive, fora do login). **Se os arquivos ficarem no GridFS do MongoDB, entra `GET /api/files/[id]`**, com suporte a `Range` (para tocar enquanto baixa), **exigindo sessão**, liberada no modo coralista para arquivos de música ativa ou disponível, e **sem filtro por naipe**. Ver "Onde ficam os arquivos" na seção 20.

| Método e rota | Função |
| --- | --- |
| `POST /api/auth/login` · `GET /api/auth/session` · `POST /api/auth/logout` | Entrar (e-mail + PIN), consultar a sessão e o modo, sair |
| `POST /api/auth/mode` | Trocar entre modo regente e modo coralista (só para quem é regente) |
| `GET /api/choir` · 🔒 `POST /api/choir` | Ler as configurações do coral (nome, nome do regente, naipes); criar e atualizar naipes e nomes |
| `GET /api/songs` | Listar músicas com ID, versão e tamanho dos arquivos, **de todos os naipes**, e a marca de **ativa** (sem rascunhos nem Lixeira para o coralista). Dá ao app a lista do que baixar sozinho |
| 🔒 `POST /api/songs` · `DELETE /api/songs/[id]` | Criar e atualizar; mover para a Lixeira ou excluir de vez |
| `GET /api/presentations` | No modo coralista, só o que está ativo agora |
| 🔒 `POST /api/presentations` | Criar e atualizar apresentação e a ordem das músicas |
| `GET /api/notices` · 🔒 `POST /api/notices` | Recado: listar; criar, atualizar ou remover |
| 🔒 `GET /api/drive/connect` · `GET /api/drive/callback` | Conectar o Drive do regente (OAuth) |
| 🔒 `GET /api/storage/list` · `GET /api/storage/folder` · `GET /api/storage/download` | Navegar no Drive e baixar para a prévia da importação |
| 🔒 `POST /api/import/google-drive` | Criar o job de importação e registrar os arquivos em `songs.assets` |
| 🔒 `POST /api/trash/purge` | Limpeza da Lixeira (oportunista ao abrir a Lixeira ou manual). Em produção, a mesma lógica ganha um endpoint para agendador, protegido por `CRON_SECRET` |

Respostas: `401` sem sessão em toda rota; `403` em rota 🔒 com sessão sem papel de regente **ou no modo coralista**; `400` para corpo inválido; `409` para título duplicado; `5xx` nunca expõe stack trace.

---

## 10. Importação e conversão para Opus

**Fluxo.** Escolher origem → (Drive: conectar e navegar) → o servidor lê a estrutura → reconhece músicas, naipes, PDFs gerais e não reconhecidos → revisão do regente → confirmar → **no navegador do regente**: baixar o arquivo de origem, converter, subir para a pasta "Kit de Ensaio" no Drive → registrar em `songs.assets`.

Estrutura de origem esperada: uma pasta por música, e o naipe reconhecido pelo nome do arquivo. Ex.: `Biblioteca/001 - Hino Novo/{Partitura.pdf, Soprano.mp3, Contralto.mp3, Tenor.mp3, Baixo.mp3, Playback.mp3}`. Uma subpasta "Apresentações" no Drive é ignorada: apresentações são montadas no app. **Dica para o regente (R9):** organizar o Drive assim facilita o reconhecimento automático.

**Reconhecimento.** Pela estrutura de pastas e pelo nome do arquivo, usando os nomes e `aliases` dos naipes cadastrados, mais os tipos fixos (Todos/Completa, Playback, Partitura, Letra). Arquivo sem correspondência fica como "não reconhecido" para o regente escolher. Nada é definitivo antes da revisão.

**Conversão (Rust → WebAssembly).**
- O encoder roda num Web Worker dedicado, carregado só quando há conversão, com progresso, cancelamento e validação do arquivo final. A leitura de MP3/M4A/WAV de entrada usa o `decodeAudioData` do navegador.
- Saída: Opus **estéreo até 96 kbps** (se o áudio vier com menos de 96 kbps, mantém o kbps original; nunca usar mono). Valores iniciais, a confirmar de ouvido com arquivos reais do coral.
- O arquivo de origem não é alterado. O app guarda uma **cópia original** na pasta do app e a versão Opus ao lado (`original` e `opus`).
- **Ordem de entrega:** primeiro a importação copia os originais e marca `conversion = 'pendente'`; o app toca o original enquanto não houver Opus. Depois a conversão preenche `opus` e muda para `pronto`.
- Roda só enquanto a página está aberta; não depende de Service Worker. Se a aba fechar no meio, fica "Original (Opus pendente)" e o original continua disponível.
- O decoder Opus em WASM (reserva) **só entra** se a Etapa 0 mostrar aparelho do coral sem suporte nativo a Opus.

**Escopos do Google.** `drive.file` para gravar na pasta do app; `drive.readonly` para navegar nas pastas do regente. Publicar o app no Google Cloud como "Em produção" (uso próprio, com aviso de app não verificado) para o acesso do regente não expirar em 7 dias, como acontece em modo de teste.

---

## 11. Lixeira

Música ou apresentação removida recebe `deleteAt` (30 dias à frente) e some do coral na hora.

**Sem TTL.** O índice TTL apagaria o documento e perderia os IDs dos arquivos no Drive, que ficariam órfãos. A limpeza apaga primeiro os arquivos no Drive (com o refresh token guardado) e só então o documento. Se apagar um arquivo no Drive falhar, o item **permanece** para nova tentativa, com erro visível.

**Sem cron durante o teste.** A limpeza roda de duas formas, ambas com sessão de regente (sem sessão, `401`):
- **Oportunista:** ao abrir a Lixeira, o servidor limpa o que passou de 30 dias.
- **Manual:** "Esvaziar agora", por item ou tudo, com confirmação.

Na prática a regra é "**no mínimo 30 dias, apagado na próxima vez que o regente abrir a Lixeira**". Se ninguém abrir por meses, os itens só ficam mais tempo e os arquivos continuam ocupando espaço no Drive; nada quebra.

**Em produção** (no domínio da igreja), decide-se onde hospedar e como agendar. A rota de limpeza é a mesma; passa a ser chamada também por um agendador (Vercel Cron, GitHub Actions, `crontab` do servidor da igreja ou máquina agendada da Fly) com `CRON_SECRET`. Nada no código muda.

**Música da Lixeira dentro de uma apresentação.**
- A apresentação **mantém a referência**, na mesma posição.
- O coralista **não vê** a música.
- O regente a vê marcada "na Lixeira".
- **Restaurar** a devolve à mesma posição, sem refazer nada.
- **Excluir definitivamente** remove a referência.

**Restaurar** música ou apresentação devolve os arquivos intactos e o status como estava.

---

## 12. Arquivos no aparelho (desenho para a Etapa 2, Estudo)

**Não há tela de escolha do que baixar.** O download segue duas regras, e as duas valem para **todos os naipes**:

1. **Ativo baixa sozinho.** Tudo o que está **ativo agora** (seção 4.4: apresentação publicada ou música solta ativa, dentro do período) é baixado automaticamente em segundo plano para o aparelho: todos os áudios (todos os naipes, Todos e Playback) e os PDFs.
2. **O resto baixa ao tocar.** O que não está ativo só baixa quando o coralista abre a música para ouvir. A música **começa a tocar enquanto ainda baixa** (sem esperar o arquivo inteiro) e, quando termina de baixar, fica salva para uso offline.

**Sem restrição por naipe.** O coralista toca e baixa **qualquer** música e qualquer arquivo, de qualquer naipe, em músicas ativas ou não. "Meu naipe" só define o que aparece primeiro e em destaque; nunca bloqueia nem esconde os outros arquivos. Nenhuma rota, tela ou regra pode filtrar download por naipe.

### Onde o .opus fica no celular
- No **IndexedDB** do navegador (Chrome no Android, Safari no iPhone), como **arquivo completo (Blob)**. É o armazenamento privado do app: **não aparece** em Arquivos, Downloads nem no app de Música, e o coralista não consegue copiá-lo para fora.
- Sem internet, o app lê o Blob do IndexedDB e toca com `URL.createObjectURL`. A casca do app abre offline por causa do Serwist.
- `navigator.storage.persist()` pede ao navegador para não apagar os dados. No iPhone o que mais protege é **instalar o PWA** na tela inicial.
- Se o usuário limpar os dados do site, o app volta a mostrar "não baixada" e não trava.

### Fluxo do download
- **Estados do arquivo no aparelho:** `not_downloaded`, `downloading`, `interrupted`, `downloaded`, `outdated`.
- **Tocar enquanto baixa (proposta):** o `<audio>` toca direto da URL do arquivo (o navegador pede os trechos com `Range`), e **ao mesmo tempo** o app baixa o arquivo inteiro em segundo plano e grava no IndexedDB. Quando o arquivo completo está salvo, as próximas reproduções usam o arquivo local. Não usar Media Source nem Service Worker para dividir o fluxo, a menos que a Etapa 0 prove que é viável no iPhone. **Custo:** o `<audio>` e o download em segundo plano pedem o mesmo arquivo cada um por si, então a primeira escuta pode gastar **quase o dobro de dados** (o cache HTTP do navegador às vezes evita, mas não é garantido). Medir no `OFF-11`; se o gasto dobrar, a alternativa é baixar primeiro (o áudio começa quando os primeiros segundos chegam, via Blob parcial) ou aceitar o gasto só em Wi-Fi. A URL do arquivo depende de onde os arquivos ficam (ver "Onde ficam os arquivos" na seção 20).
- **Download automático dos ativos:** fila em segundo plano, um arquivo por vez, com prioridade para a próxima apresentação; pausa e retoma se a conexão cair; não bloqueia o uso do app. Ao o regente ativar algo novo, ou trocar um arquivo, o app baixa na próxima abertura.
- Se a conexão cair, retoma com `Range: bytes=X-`. Só marca `downloaded` com o arquivo inteiro (tamanho conferido com o informado pelo Drive).
- Se o regente trocar o arquivo, `version` muda; o app marca `outdated`, baixa o novo e **só então** apaga o antigo. Sem internet, o antigo continua tocando.
- Sem o arquivo e sem internet: "este áudio precisa de internet na primeira vez".
- PDFs seguem o mesmo fluxo, sem conversão.
- Se o Drive recusar por cota (`downloadQuotaExceeded`): "tente de novo mais tarde".

### Tamanho e pico de download (cerca de 40 coralistas)
- Opus estéreo de até 96 kbps (teto de 96 kbps; se vier abaixo, mantém o kbps original): no máximo **3 MB** por música de 4 minutos (nunca usar mono).
- Como todos os naipes baixam para os ativos, uma música com 4 vozes, Todos, Playback e PDF fica em torno de **18 MB**. Uma apresentação ativa de 10 a 15 músicas fica entre **180 e 270 MB** por celular, e o que for tocado fora dos ativos soma por cima. **Risco:** uso de dados móveis e de espaço no aparelho; decidir se o download automático espera Wi-Fi (ver seção 20).
- Os downloads saem do Drive para cada celular, **sem passar pelo servidor**, então o pico do mês não pesa no Fly.io. O pico se concentra no começo do ciclo; depois os arquivos ficam no aparelho.
- **Risco:** o Drive pode limitar downloads de um mesmo arquivo público quando muitas pessoas baixam no mesmo dia. Medir na Etapa 0; se limitar, rever onde os arquivos ficam.
- **Não há tela de escolha do que baixar**: valem as duas regras do início desta seção (ativos baixam sozinhos; o resto ao tocar, sem restrição de naipe).

### "Salvar no celular" (opcional, a decidir)
Um botão em cada música baixada entregaria o arquivo como download comum (Android: pasta Downloads; iPhone: app Arquivos ou menu de compartilhar). Isso quebra a ideia de "só dentro do app" (o Drive já é público por link, então não é um vazamento novo). Se for adotado, entra como **interruptor em Configurações** ("Permitir que o coralista salve o arquivo no celular"). No iPhone, falta verificar se o Arquivos e o app Música tocam `.opus`.

### Etapa 0 — prova técnica (antes de codar o download)
Um áudio Opus no Drive, público por link, baixado do navegador com a chave de API, em Android, desktop e **um iPhone real** (incluindo tela bloqueada e app instalado). Verificações:

| ID | Verificação | Resultado esperado |
| --- | --- | --- |
| OFF-01 | Gravar um `.opus` do Drive no IndexedDB como Blob | Arquivo completo, tamanho igual ao do Drive, invisível em Arquivos/Música |
| OFF-02 | Tocar em modo avião a partir do IndexedDB | Toca sem rede, com avançar e voltar |
| OFF-03 | Abrir o app em modo avião | Abre e lista as músicas baixadas |
| OFF-04 | Reprodução nativa de Opus | Toca no Chrome/Android e no Safari/iOS; se algum falhar, medir o custo do decoder WASM |
| OFF-05 | `navigator.storage.persist()` | `true` ou comportamento documentado; PWA instalado mantém os arquivos após 7+ dias sem uso |
| OFF-06 | Cota de armazenamento | Baixar ≈15 músicas × 5 arquivos sem erro; `storage.estimate()` correto |
| OFF-07 | Retomar com `Range` | Download continua dos bytes já recebidos; só marca "baixada" inteiro |
| OFF-08 | Arquivo trocado pelo regente | O app detecta a versão nova (md5), baixa e apaga a antiga |
| OFF-09 | Limpeza pelo navegador | Volta a "não baixada" sem travar |
| OFF-10 | Drive direto (CORS + `Range`) | `files/{id}?alt=media` com a chave pública responde com CORS e `206 Partial Content` |
| OFF-11 | Dados gastos ao tocar enquanto baixa | Medir os bytes recebidos na primeira escuta de um arquivo (aba Rede ou contador do aparelho); documentar se fica perto de 1× ou de 2× o tamanho do arquivo |

Também na Etapa 0: a libopus compila para WASM e o encoder converte em tempo razoável num celular do coral. Se algo falhar, este desenho é revisto antes de seguir. **Ainda não verificado:** se o Safari do iPhone toca Opus, se o iPhone apaga os dados de um app pouco usado e qual é a cota de armazenamento. Só aparelhos reais respondem.

---

## 13. Etapa 2 — Estudo

**Objetivo.** O coralista abre uma música, vê a partitura (PDF) e ouve o áudio do seu naipe, sem se preocupar com internet. É a etapa em que o download da seção 12 passa a existir de verdade. **Sem telas desenhadas ainda**; desenhar antes de codar (S1 a S4 abaixo).

### 13.1 Telas a desenhar

| # | Tela | Rota | Observação |
| --- | --- | --- | --- |
| S1 | Música no celular: PDF em cima, player fixo embaixo, seletor de áudio | `/musicas/[id]` | Tela principal do coralista |
| S2 | Música no desktop e tablet: PDF grande e painel lateral com player e arquivos | `/musicas/[id]` | Mesma rota, layout responsivo |
| S3 | Estados da música: sem PDF, sem áudio, erro, removida, sem internet, baixando | estados de S1 | Ver 13.3 |
| S4 | Indicador de downloads (menu do perfil): espaço usado, "baixar de novo", "liberar espaço" | menu do avatar | A decidir se entra (item em aberto) |

### 13.2 Requisitos funcionais

| ID | Requisito |
| --- | --- |
| ES-01 | **Entrar na música** por Apresentação, Repertório, Início, "Continuar de onde parou" e por **link direto** (sem sessão, passa pelo login e volta à música) |
| ES-02 | **Partitura (PDF):** área principal, rolagem, zoom por pinça e botões + e −; mantém o zoom ao trocar de naipe; visualizador PDF.js; renderiza por página |
| ES-03 | **Player fixo** que continua tocando enquanto o PDF rola; continua com a tela bloqueada e mostra controles na tela de bloqueio (Media Session: título, "Coral Jardim Alvorada", logo) |
| ES-04 | **Troca de áudio** com um toque: Todos, **qualquer naipe cadastrado** e Playback; só aparecem os que existem; abre no naipe salvo ("Meu naipe"); trocar **mantém posição**, velocidade e trecho A-B e continua tocando se já estava tocando |
| ES-05 | **Controles:** tocar/pausar, voltar e avançar 10 s, barra de posição, velocidade 0,75x / 1x / 1,25x **sem mudar o tom** (`preservesPitch`), repetição de trecho A-B (1º toque marca A, 2º marca B e repete, 3º desliga) |
| ES-06 | **Sem restrição por naipe**: o coralista toca e baixa qualquer arquivo de qualquer naipe (seção 12) |
| ES-07 | **Tocar enquanto baixa** e salvar ao terminar; **ativos baixam sozinhos** (seção 12) |
| ES-08 | **Estados do arquivo** visíveis em cada música: não baixada, baixando (com progresso), interrompida, baixada, desatualizada |
| ES-09 | **Observação do regente** (até 200 caracteres) no topo da música |
| ES-10 | **Compartilhar:** link direto da música (menu de compartilhar do celular; no desktop, copia o link) |
| ES-11 | **Novo** e **Atualizado:** comparam `updatedAt` com a última visita guardada no aparelho; somem quando o coralista abre a música |
| ES-12 | **Continuar de onde parou:** guarda no aparelho a última música, o arquivo, a posição e o zoom; aparece no Início do coralista |
| ES-13 | **Só uma reprodução por vez:** tocar outra música ou outro naipe em outra aba para a anterior |
| ES-14 | **Acessibilidade:** alvos de toque de pelo menos 44 px, contraste suficiente, leitor de tela nos controles, `prefers-reduced-motion` respeitado |

### 13.3 Estados, erros e casos de borda (não só o caminho feliz)
- **Sem PDF:** "Partitura ainda não publicada"; o player funciona. **Sem áudio do naipe salvo:** abre em Todos e avisa.
- **Sem internet e arquivo não baixado:** "este áudio precisa de internet na primeira vez", com "Tentar de novo"; o que já está salvo toca normalmente.
- **Conexão cai no meio da reprodução em streaming:** o app mostra "carregando", tenta retomar com `Range` e, se não voltar, toca o que já foi baixado e avisa.
- **Armazenamento cheio (`QuotaExceededError`):** continua tocando por streaming, **não salva**, e avisa "sem espaço para guardar no aparelho"; nunca trava a música.
- **Arquivo corrompido ou tamanho diferente do informado:** descarta, baixa de novo uma vez e, se persistir, mostra "arquivo com problema, avise o regente".
- **Regente troca o arquivo durante a reprodução:** a faixa atual termina com o arquivo antigo; na próxima vez, usa o novo (`outdated` → baixa o novo e **só então** apaga o antigo).
- **Música removida, inativa ou fora do período, aberta por link:** "Esta música não está disponível", sem revelar o título (para o que não for público ao coralista).
- **Opus sem suporte no aparelho:** usa o decoder em WASM (reserva da Etapa 0) ou, se não houver, avisa claramente.
- **PDF de até 10 MB lento ou corrompido:** mostra progresso, renderiza página a página e oferece "Tentar de novo"; PDF inválido não derruba o player.
- **Tela bloqueada, ligação ou outro app tomando o áudio:** pausa e **não** retoma sozinho depois de uma ligação; retoma só por ação do coralista.
- **Girar a tela e voltar para o app:** mantém posição do áudio, zoom e página do PDF.
- **Dados do site apagados:** volta a "não baixada" sem travar (seção 12).
- **iPhone apagou os dados de um app pouco usado:** o app avisa e baixa de novo os ativos na próxima abertura.

### 13.4 Critérios de saída da Etapa 2
1. Em Android, desktop e **um iPhone real**, o coralista toca o áudio de qualquer naipe de uma música ativa que baixou sozinha, em modo avião.
2. Uma música não ativa começa a tocar em até 3 s numa rede boa, enquanto baixa, e depois toca offline.
3. Trocar de naipe mantém posição, velocidade e trecho A-B.
4. Tela bloqueada continua tocando e mostra os controles.
5. Todos os estados de 13.3 têm mensagem e saída (nenhuma tela em branco).
6. Resultado da Etapa 0 documentado (CORS, `Range`, Opus no Safari, cota, dados gastos no `OFF-11`).
7. **Download dos ativos:** com uma apresentação publicada, ao entrar no modo coralista todos os arquivos dela (todos os naipes e PDFs) são baixados sozinhos; depois, em modo avião, tudo toca. (Veio do critério 22 da Etapa 1 no v6.)
8. **Download ao tocar:** uma música que não está ativa começa a tocar enquanto baixa e, ao terminar, fica salva (toca offline depois).
9. **Sem restrição por naipe:** um coralista do naipe Soprano toca e baixa o arquivo do Baixo, em música ativa ou não; nenhuma rota recusa por naipe.

---

## 14. Etapas 3 a 6

### 14.1 Etapa 3 — Treino de afinação
**Objetivo.** O coralista treina a afinação cantando junto com o áudio e vendo, em tempo real, se está nas notas do seu naipe. **Só começa depois do teste de latência.**

- **Tela Treinar** (PWA, no celular): barras com as notas esperadas do naipe e, por cima, a **voz do coralista** desenhada (detecção de altura pelo microfone). Tolerância **±50 cents** (iniciante) e **±25 cents** (avançado).
- **Calibração de atraso** do aparelho, com opção de refazer (fone Bluetooth muda a latência).
- **App montador de treino** (desktop, do regente): gera o **pacote de treino** (JSON por música e naipe: notas, tempos, versão) a partir de MIDI ou MusicXML, e o publica para o app.
- O botão **Treinar** só aparece em músicas **com pacote de treino**; o menu não mostra Treinar até a etapa estar pronta.
- **Privacidade:** o áudio do microfone **nunca sai do aparelho**; o resultado do treino fica só no aparelho.
- **Portão de qualidade (antes de codar):** erro de alinhamento < 50 ms e jitter < 20 ms, medidos em **um iPhone e dois Androids** do coral.
- **Dados:** `trainingPackages` (`choirId, songId, voiceId, version, notes[], createdAt`); histórico local de treinos no IndexedDB.
- **Casos de borda:** microfone negado (explica como liberar); ruído alto (aviso "ambiente barulhento"); fone Bluetooth (pede recalibrar); iPhone sem permissão de microfone no PWA; música sem pacote (botão não aparece); pacote trocado pelo regente (baixa o novo e avisa); aparelho fraco (reduz a taxa de desenho); bateria baixa (aviso).
- **Critérios de saída:** o portão de latência passa nos três aparelhos; o coralista vê as barras e a própria voz alinhadas; a calibração persiste; nada do microfone trafega pela rede (verificável na aba Rede).

### 14.2 Etapa 4 — Autenticação definitiva e produção
**Objetivo.** Trocar o PIN temporário por uma autenticação de verdade e colocar o app no domínio da igreja.

**Autenticação.** **Regente e coralistas** se autenticam, cada um com a sua conta (login obrigatório para todos). O método (por exemplo, login Google, e-mail e senha próprios no MongoDB, link mágico por e-mail ou outro) é uma **decisão em aberto** (seção 20). Requisitos fixos, valem para qualquer método:
- A troca acontece só em `regente.ts` e na tela de login; as rotas continuam protegidas por `requireSession()` e `requireConductorSession()`. `REGENTE_EMAIL` e `REGENTE_PIN` saem do `.env`.
- O papel (regente ou coralista) vem da conta. O regente continua com a troca de modo; o coralista nunca vê nada sobre modos.
- Sessão longa o bastante para o uso semanal, com saída pelo menu e proteção contra tentativas repetidas.
- Recuperação de acesso (regente e coralistas) definida antes da produção.

**Membros (necessário a partir desta etapa):** o regente convida e gerencia os coralistas (lista, convite, desativar acesso). Vários corais por pessoa ficam para depois.

**Produção**
- **Hospedagem** no domínio da igreja (hoje Fly.io no teste); decisão em aberto.
- **Agendador da Lixeira** (Vercel Cron, GitHub Actions, `crontab` ou Fly) para limpar o que passou de 30 dias; até lá segue a limpeza oportunista.
- **Conta Google dona dos arquivos** (ou outra origem definitiva, conforme a decisão de armazenamento).
- **Backups** do MongoDB (e dos arquivos, se estiverem no GridFS), com teste de restauração.
- **Monitoramento:** disponibilidade, erros e uso de espaço/cota; alerta para o regente ou para quem cuida do app.
- **Segurança:** CSP sem referência a serviços que não existem mais; segredos fora do código; revisão do acesso público por link aos arquivos.
- **LGPD:** o servidor passa a guardar dados de conta dos coralistas (nome e e-mail) e o IP (para o bloqueio de tentativas, com TTL). Guardar só o necessário, permitir excluir a conta e ter texto simples de privacidade no app.
- **Migração:** começar do zero (os dados atuais são de teste); plano de volta atrás.
- **Casos de borda:** regente perde acesso; troca do método de autenticação com sessões abertas (todas expiram, sem perder texto); domínio novo muda a origem do app (PWA reinstalado; IndexedDB do domínio antigo não migra, então o coralista baixa de novo os ativos); indisponibilidade do banco (app abre a casca e mostra "sem conexão").
- **Critérios de saída:** regente e coralistas entram com o método novo; `REGENTE_EMAIL`/`REGENTE_PIN` removidos; backup restaurado com sucesso em teste; agendador da Lixeira rodando; monitoramento avisando numa falha simulada; app abre pelo domínio da igreja.

### 14.3 Etapa 5 — Modo desafio
**Objetivo.** Incentivo leve ao estudo, **opcional e sem ranking** (ninguém compara posição com os outros).
- Trilha de músicas, **XP**, **ofensiva** (dias seguidos estudando) e **conquistas**; o coralista pode desligar o modo.
- **Onde ficam os dados:** antes das contas de coralista, o progresso fica **no aparelho**; com as contas (Etapa 4) pode passar a ficar no servidor, ligado à conta.
- O menu **não mostra Desafios** até a etapa estar pronta.
- **Casos de borda:** dados do site apagados (zera, sem erro); relógio do aparelho mexido para forjar ofensiva (a ofensiva usa a hora do servidor quando houver conexão; sem conexão, vale o relógio e é corrigida depois); modo desligado (some tudo e para de contar); conquista repetida ao reinstalar (não duplica).
- **Critérios de saída:** XP e ofensiva contam só estudo real (música tocada por tempo mínimo); o modo desliga e religa sem perder dados; nenhum dado de ranking existe.

### 14.4 Transversal — Idiomas (EN e ES)
- **PT-BR** é o idioma de origem; **EN e ES** aparecem na lista sem "em breve" (ver decisão em aberto na seção 20).
- Textos fora do código (arquivos de tradução), sem frases montadas por concatenação; datas, números e plural respeitam o idioma.
- A escolha de idioma fica no menu do avatar (regente e coralista) e em Configurações, salva no aparelho; texto sem tradução cai em PT.
- **Critério:** trocar o idioma altera todas as telas sem recarregar e sem texto em branco; nenhum texto cortado nos idiomas mais longos.

### 14.5 Fora do escopo por enquanto
- **Importação do Dropbox**, **ranking entre coralistas** e **comentários ou chat** não estão previstos.
- Notificações push de novos recados ou músicas: **não previstas**; podem ser avaliadas depois da Etapa 4.

---

## 15. Requisitos não funcionais

- **Compatibilidade:** duas últimas versões do Chrome (Android) e do Safari (iOS), e navegadores de desktop.
- **Instalação:** PWA instalável na tela inicial; abre por link, sem loja.
- **Desempenho:** lista da Biblioteca em até 2 s em 4G.
- **Responsivo:** interface única para desktop, tablet e celular, sem rolagem horizontal (360, 390, 768, 1280 e 1920 px) e sem menus que mudem de lugar; modais cabem na tela.
- **Acessibilidade:** alvos de 44 px ou mais; contraste de texto de 4,5:1; botões, ícones e campos com rótulo para leitor de tela (`aria-label` no menu do perfil, voltar, copiar, alças e ✕); foco visível; modais prendem o foco e fecham com Esc.
- **Linguagem:** PT-BR claro e leve, para quem tem pouca familiaridade com tecnologia; tempos em MM:SS.
- **Segurança:** nenhum **segredo** chega ao navegador; a única chave pública é a chave de API do Drive, restrita por domínio e à API do Drive. Nenhum PIN em JS ou na rede além do `POST /api/auth/login`.
- **Atualização do app:** o PWA avisa e atualiza sem ficar preso numa versão antiga.
- **Desenvolvimento 100% local:** MongoDB em Docker e o Drive atrás de uma interface `StorageProvider`, com implementação fake em disco para desenvolvimento e testes E2E.

---

## 16. Critérios de aceitação da Etapa 1

1. **Ninguém entra sem login:** qualquer página aberta sem sessão mostra o login; sem sessão, **toda** rota (leitura e escrita) responde `401` (testar por requisição direta, sem a tela). Cookie adulterado conta como sem sessão.
2. O regente entra com o e-mail e o PIN do `.env` e sai pelo menu; e-mail certo com PIN errado (ou o contrário) é recusado com a mesma mensagem.
3. Depois de 5 tentativas erradas, o IP fica bloqueado por 1 minuto, inclusive após reiniciar o servidor; passado o minuto, as credenciais certas entram.
4. Sem `REGENTE_EMAIL` ou `REGENTE_PIN` configurado, nenhum login é aceito. Depois de entrar, o app volta à página pedida.
5. Sessão expirada durante uma edição: o app mostra o login sem perder o texto digitado.
6. Cadastra uma música individual, com ou sem todos os arquivos; incompleta fica como rascunho.
7. **Título duplicado é bloqueado**; áudio ou PDF acima de **10 MB** e tipos inválidos são recusados antes do envio; observação e recado respeitam **200 caracteres**.
8. Importa uma pasta do computador e uma do Google Drive passando pela revisão; corrige o naipe de um arquivo antes de confirmar.
9. Música já existente é detectada ("Já está") e os arquivos que faltam são somados a ela.
10. Os arquivos aparecem no Drive, na pasta "Kit de Ensaio", e os de origem continuam intactos.
11. Os áudios passam de "Convertendo" para "Pronto" em Opus; a cópia original continua guardada; conversão interrompida fica "Original (Opus pendente)".
12. Cria uma apresentação, adiciona músicas da biblioteca, reordena e publica (com ou sem pendências); despublicar a tira do coralista.
13. No modo coralista, o app mostra só o que está **ativo agora** (apresentação publicada ou música solta ativa, dentro do período) e nunca rascunhos, apresentações em preparação (nem por URL direta) ou itens da Lixeira.
14. Recado criado pelo regente aparece no painel do coralista; recado removido some.
15. Música na Lixeira some do coral, **permanece referenciada** na apresentação (posição mantida, marcada "na Lixeira" para o regente) e volta à mesma posição ao restaurar; excluir de vez remove a referência.
16. Ao abrir a Lixeira, o que passou de 30 dias tem os arquivos apagados no Drive e depois o documento; "Esvaziar agora" faz o mesmo na hora; falha parcial no Drive mantém o item para nova tentativa. Nada depende de cron.
17. O regente renomeia, cria, reordena e desativa naipes; os selos da Biblioteca e as opções do coralista mudam junto. Naipe com arquivos não pode ser apagado.
18. A saudação do regente usa o nome das Configurações ("Bom dia, Carlos") e cai em "Bom dia, regente"; a do modo coralista usa o nome da conta ou "Olá, coralista".
19. Títulos com HTML não executam; acentos e emoji persistem; duplo clique não cria registro duplicado; duas abas editando a mesma música terminam com a última gravação, sem corromper dados.
20. Os painéis funcionam em desktop, tablet e celular; aparência única (verde, Inter, sem laranja ou dourado).
21. **Nenhuma referência a Supabase** no código, no `package.json`, nas variáveis de ambiente, nos cabeçalhos de segurança (CSP) nem no cache do Service Worker (`grep -ri supabase` não encontra nada fora do histórico do Git).
22. **No modo coralista nada é gravado:** toda rota 🔒 chamada com sessão no modo coralista responde `403` e não altera dados.
23. **"Próxima apresentação"** segue a regra da seção 4.5 com várias datas (a próxima data de hoje em diante).

O download para o aparelho (ativos, ao tocar, sem restrição por naipe) **não** é critério da Etapa 1: está nos critérios de saída da Etapa 2 (seção 13.4).

---

## 17. Plano de testes

O arquivo **`casos-de-uso-e2e-etapa-1.md`** traz os casos de teste E2E desta etapa (Playwright, Chromium e WebKit/mobile), com IDs que este PRD cita:

| Seção do teste | Cobre |
| --- | --- |
| 0 | Ambiente: MongoDB em Docker, `REGENTE_EMAIL=regente@teste.local`, `REGENTE_PIN=123456`, `SESSION_SECRET` fixo, Drive simulado (mock), massa de dados |
| 1 e 1.1 | Login por e-mail + PIN (`ACC-*`) e proteção de rotas (`API-*`) |
| 2 a 8 | Início do regente, Biblioteca, importação, apresentações, recados, configurações, Lixeira |
| 9 | Modo coralista (depois do login) |
| 10 e 11 | Estados transversais, PWA e visual |
| 12 | Jornadas de ponta a ponta (`J-01` a `J-07`) |
| 13 | Matriz: **fumaça** a cada commit, **regressão** (P0 e P1) a cada merge, **completa** antes de cada publicação de teste |
| 15 | Verificações do arquivo no aparelho (`OFF-01` a `OFF-10`), em aparelhos reais |

---

## 18. Pacote para a IDE

### 18.1 Ordem de implementação
Uma etapa por vez, cada uma com o app rodando no fim:

0. **Prova técnica** (seção 12): CORS, `Range` e Opus no Drive, o encoder em WASM, cota de download.
1. **Login (e-mail + PIN do `.env`)**: `iron-session`, `regente.ts`, rate limit no MongoDB, tela cheia de login com estados, troca de modo, proteção de **todas** as rotas.
2. **MongoDB**: cliente global, índices (inclusive `titleNorm` único), repositórios (songs, presentations, notices, importJobs), rotas, cache offline dos metadados em IndexedDB.
3. **Telas de cadastro**: Configurações (naipes e nomes), Biblioteca, Adicionar música, Detalhe, Apresentações, painéis, Recados.
4. **Importação pelo Google Drive**: OAuth, navegação, revisão, cópia dos **originais** para a pasta do app, `importJobs`.
5. **Conversão para Opus** (Rust/WASM no navegador do regente), preenchendo `opus` e `conversion`.
6. **Lixeira** com limpeza oportunista e manual e a regra de referência nas apresentações. Sem cron.
7. **Limpeza do projeto**: aplicar a lista de remoção (18.3), atualizar `.env.example`, testes e README.
8. **Etapa 2, Estudo** (seções 12 e 13): download para o aparelho, tela de música, offline.
9. **Etapa 3, Treino de afinação** (seção 14.1), só depois do portão de latência.
10. **Etapa 4, autenticação definitiva e produção** (seção 14.2), quando o coral decidir ir para produção.
11. **Etapa 5, Modo desafio** (seção 14.3) e **idiomas** (seção 14.4), em qualquer ordem depois da Etapa 2.

### 18.2 Tokens de design
Copiar a tabela da seção 5 para o tema do projeto (CSS variables ou Tailwind). Fonte das telas: Inter. Nenhuma outra cor de marca. Ao embutir fontes, levar a licença junto: `inter/OFL.txt` (Inter) e `OFL-FredokaOne.txt` (Fredoka One), ambas SIL OFL.

### 18.3 Lista de remoção (do projeto atual)

| Remover | Motivo |
| --- | --- |
| Supabase (cliente, Auth, Storage, Edge Functions), **RLS** e migrações Postgres | Banco agora é MongoDB |
| **Cache do Service Worker (Serwist/Workbox) que aponta para o domínio do Supabase**, e qualquer regra de `runtimeCaching`, `fetch` ou `connect-src` com `supabase` | Não existe mais Supabase; o cache do Service Worker passa a cobrir só a casca do app (HTML, JS, CSS, fontes) e as rotas do próprio app |
| `pg_cron` e qualquer agendador | Sem cron no teste |
| **Código de acesso do coral** (campo, hash, `acessos`, sessão anônima, Edge Function) | Login obrigatório para todos |
| Login Google do regente; coralista aberto sem login; itens "Sou o regente" e "Sou coralista" | Login obrigatório com e-mail + PIN do `.env` (temporário, só no teste) |
| **AAC** (conversão para AAC mono 64 kbps) | Opus |
| **Dropbox** (upload e importação) | Origem é computador e Google Drive |
| **R2** (bucket, URLs assinadas) | Arquivos no Google Drive |
| Fontes Ranchers, Capriola, Reddit Mono; terracota, dourado, âmbar, laranja; estilo "Alvorada Arcade" | Identidade visual B |
| Pastas de repertório como entidade | Substituídas por apresentações |
| Limite fixo de 300 MB por coral | Só aviso de uso do Drive |

### 18.4 Reaproveitar do projeto atual
O que já existir em `apps/web/src/` e servir (menu superior, PWA/Serwist, componentes de lista e formulário) deve ser **adaptado** ao estilo B e ao novo modelo, não reescrito. Antes de criar um componente, procurar se já existe.

### 18.5 Variáveis de ambiente
Nenhuma com prefixo `NEXT_PUBLIC_`, exceto a chave pública do Drive. `.env.local` fora do Git; o repositório leva só `.env.example` com os nomes.

```
MONGODB_URI=
REGENTE_EMAIL=                        # e-mail de login do teste, só no servidor
REGENTE_PIN=                          # texto puro, só no servidor
SESSION_SECRET=                       # ≥ 32 caracteres
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=
NEXT_PUBLIC_GOOGLE_DRIVE_API_KEY=     # pública por natureza: restringir por referrer e à API do Drive
TOKEN_ENC_KEY=                        # só para o refresh token do Drive
# CRON_SECRET=   (só quando houver agendador, em produção)
```

---

## 19. Riscos

| Risco | Impacto | Mitigação |
| --- | --- | --- |
| Drive limita downloads do mesmo arquivo no pico dos ~40 coralistas | Coralista não consegue baixar no dia | Medir na Etapa 0; mensagem "tente de novo mais tarde"; se limitar, rever o armazenamento dos arquivos |
| Safari do iPhone não toca Opus nativamente | Áudio mudo no iPhone | Etapa 0; decoder Opus em WASM como reserva |
| iPhone apaga dados de um app pouco usado | Arquivo baixado some | Instalar o PWA na tela inicial; `storage.persist()`; avisar "não baixada" e permitir baixar de novo |
| Arquivos públicos por link: quem tem o ID baixa | Vazamento do repertório | Aceito para o coral; chave de API restrita por domínio; revisar se for para produção |
| E-mail e PIN em texto puro no `.env` | Vazamento expõe o app inteiro | Decisão consciente do teste (só o regente usa); limite de tentativas; trocar `REGENTE_PIN` no servidor se vazar |
| Arquivos no Drive públicos por link enquanto o app exige login | Quem tem o ID baixa sem login | Decidir GridFS com rota que exige sessão, ou aceitar conscientemente (seção 20) |
| IP lido de `X-Forwarded-For` atrás do proxy | Bloqueio de tentativas contornado forjando o IP | Ler só o cabeçalho do proxy (`Fly-Client-IP`) numa função única; teste `ACC-25` |
| Tocar enquanto baixa pede o arquivo duas vezes | Quase o dobro de dados móveis na primeira escuta | Medir no `OFF-11`; baixar primeiro ou só em Wi-Fi, se dobrar |
| Refresh token do Drive em modo teste do Google expira em 7 dias | Importação para de funcionar | Publicar o app do Google Cloud "Em produção" (uso próprio) |
| Lixeira só limpa ao ser aberta | Arquivos vencidos ocupam espaço no Drive | Aceito no teste; agendador na produção |
| Conversão Opus pesada em celular simples | Importação lenta | Converter no computador do regente; 3 s de áudio nos testes; bitrates a validar de ouvido |
| Uma conta Google do regente é dona dos arquivos | Se a conta mudar, os arquivos ficam presos | Definir a conta antes da produção |

---

## 20. Decisões fechadas e em aberto

### Fechadas
- MongoDB (Atlas em produção, Docker em desenvolvimento), Google Drive no lugar de R2 e Dropbox, Opus.
- **Login obrigatório: ninguém entra sem login**, nem para ler.
- **Fase de teste: só o regente usa o app**, com **e-mail + PIN** em `REGENTE_EMAIL`/`REGENTE_PIN` (texto puro, `.env`) e sessão **`iron-session`** de 7 dias; bloqueio de 5 erros por 1 minuto, no MongoDB. Nenhum coralista usa o app nesta fase.
- **O login do `.env` é temporário**; depois entra autenticação de verdade para regente e coralistas, trocando só `regente.ts` e a tela de login (seção 3). Regente e coralista são **modos** do mesmo app; o regente troca de modo para ver como o coral vê.
- Começar do zero: os dados atuais são de teste.
- **Identidade visual: estilo B**, verde `#2F7D5B`, Inter, sem laranja.
- **Limites:** áudio e PDF 10 MB; recado e observação 200 caracteres. Limite fixo de 300 MB por coral removido.
- **Título duplicado: bloquear.** **Edição simultânea: a última gravação vence.**
- Lixeira sem TTL e **sem cron** no teste (limpeza oportunista e manual). Música na Lixeira **mantém a referência** na apresentação.
- Naipes cadastráveis em Configurações (padrão S, C, T, B); nome do regente para a saudação; **nome do coralista vem da conta** (no teste, a conta do regente).
- Pasta de repertório = Apresentação; biblioteca sem pastas.
- O .opus fica no **IndexedDB** do navegador; funciona offline.
- **Download:** o que o regente deixou ativo baixa sozinho; o resto baixa ao tocar e **toca enquanto baixa**. **Sem tela de escolha** e **sem restrição por naipe** (qualquer coralista baixa qualquer arquivo de qualquer naipe).
- **Supabase não existe mais**; o que sobrar dele (inclusive no cache do Service Worker) deve ser removido.
- **Menu e perfil:** o regente controla o próprio modo (Regente/Coralista) no menu do avatar, nos dois modos; o coralista (Etapa 4) **não tem modos**. Não existem "Sou o regente" nem "Sou coralista". O coralista não tem o item Apresentações no menu.
- **Modo coralista não grava:** rota 🔒 exige papel de regente e modo regente; senão `403`. O modo fica na sessão.
- **IP do bloqueio:** só do cabeçalho do proxy da hospedagem (`Fly-Client-IP`).
- **Datas de apresentação são dias, sem hora**; "próxima apresentação" = próxima data de hoje em diante.
- **Ícone do app:** a marca do coral.
- **Apresentações** é a tela de "o que o coral enxerga": apresentações com **uma ou mais datas** (pelo menos uma) e **músicas soltas liberadas**, as duas com **período ativo opcional**.
- **"Ativo agora"** = publicada/ativa e dentro do período, calculado **na leitura, com a hora do servidor**, sem cron; o fim do período vale até 23:59:59 (horário de Brasília).
- **Logo e nome do app** fixos; fontes: Inter no app e Fredoka One no logo (desenhado como imagem vetorial).

### Em aberto
- [ ] Resultado da Etapa 0: CORS e `Range` no Drive, Opus no Safari, libopus em WASM, cota de download.
- [ ] Bitrates finais de Opus, depois de ouvir arquivos reais do coral.
- [ ] Botão "Salvar no celular" (e o interruptor em Configurações): adotar ou não.
- [ ] **Idioma:** EN e ES aparecem sem "em breve". Traduzir já na Etapa 1 ou só mostrar quando estiverem traduzidos.
- [ ] **Onde ficam os arquivos** (única decisão sobre armazenamento; o Drive descrito neste PRD não está fechado): com o login obrigatório, o download direto do Drive (público por link) fica fora do login; o GridFS permite exigir sessão. Hoje estão no **GridFS do MongoDB** (informação do projeto atual); este PRD descreve o **Google Drive**. Definir qual vale. Muda: rota `GET /api/files/[id]` com `Range` (GridFS) ou download direto (Drive), cota e pico de ~40 coralistas, Lixeira (apagar no Drive ou no GridFS), limite de espaço do MongoDB e a Etapa 0.
- [ ] Download automático dos ativos: aguardar Wi-Fi ou baixar em qualquer rede (dados móveis).
- [ ] **Quais músicas o coralista abre fora das ativas?** Proposta: as de status `disponivel` (todas as não rascunho, não arquivadas e fora da Lixeira), em Repertório > Todas as músicas, com download ao clicar. Confirmar.
- [ ] **Método da autenticação definitiva** de regente e coralistas (Etapa 4): login Google, e-mail e senha próprios no MongoDB, link mágico ou outro. Hoje não há decisão.
- [ ] **S4, indicador de downloads** no menu do perfil (espaço usado, baixar de novo, liberar espaço): entra ou não.
- [ ] **Quando uma apresentação sai de ativa:** hoje só por decisão do regente (marcar como realizada ou definir fim); decidir se sai sozinha depois da última data.
- [ ] **Hospedagem e domínio de produção** (Etapa 4): Fly.io hoje no teste; decidir onde fica no domínio da igreja.
- [ ] Logo da IPB Alvorada na tela de boas-vindas do coralista (opcional).
- [ ] Comportamento offline antes do Estudo (`PWA-02`): só a casca do app abre; os dados dependem da rede.
- [ ] **Só se o coral for para produção real (Etapa 4):** agendador da Lixeira (Vercel Cron, GitHub Actions, `crontab` ou Fly) e conta dona dos arquivos. Adiado de propósito.

---

## Apêndice A — o que aconteceu com o PRD antigo (8 de dezembro)

| Item do PRD antigo | Destino |
| --- | --- |
| RF01, RF02, RF04 (código do coral, naipe, trocar código) | Código removido; login obrigatório (seção 3); naipe segue (C1), salvo no aparelho |
| RF03 (login Google do regente) | Substituído pelo login de teste com e-mail + PIN do `.env` (seção 3) |
| RF05, RF07, RF16 (pastas de repertório, arquivar pastas) | Apresentações; arquivar apresentações (R2, R4) |
| RF06 (busca por título) | Biblioteca e Repertório (R5, C3) |
| RF08 a RF15 (estudo, player, download) | Seção 13 (Etapa 2) |
| RF17 a RF19 (cadastrar, substituir, copiar link) | R7, R6, R4 |
| RF37 (Lixeira de 30 dias com `pg_cron`) | Seção 11, sem cron |
| RF38 (Novo e Atualizado) | Seção 13 (ES-11) e C2 |
| RF20 a RF36 (treino de afinação e app montador) | Seção 14.1 (Etapa 3) |
| RF40 a RF44 (login por convite) | Seção 14.2 (Membros, necessário na Etapa 4) |
| RF50 a RF56 (Modo desafio) | Seção 14.3 (Etapa 5) |
| RNF01 a RNF05, RNF14 (compatibilidade, PWA, desempenho, acessibilidade, linguagem) | Seção 15 |
| RNF06 (Alvorada Arcade) | Substituído pela seção 5 |
| RNF07 (RLS, links assinados) | Substituído pela seção 2 (segurança dos arquivos) e seção 3 |
| RNF13 (300 MB por coral) | Removido; só aviso de uso do Drive |
| RNF09 a RNF12 (latência, microfone, fluidez, privacidade do treino) | Seção 14.1 (Etapa 3) |
| Arquitetura Supabase, tabelas `corais`, `membros`, `acessos`, `progresso`, `conquistas` | Substituída pelo modelo MongoDB (seção 8) |
| Plano gratuito do Supabase, pausa por inatividade | Não se aplica |
| Telas 0 a 6 do PRD antigo | Substituídas pelas telas R1 a R17 e C0 a C6 (seção 6) |
| Perguntas em aberto sobre naipes e limite de 300 MB | Resolvidas: naipes cadastráveis; limite removido |
