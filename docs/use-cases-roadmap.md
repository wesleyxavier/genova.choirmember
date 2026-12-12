# Catálogo de Casos de Uso — Novas Telas e Funcionalidades

Este documento consolida todos os casos de uso levantados por visão para as novas telas e complementos do **Kit de Ensaio do Coral**.

---

## Agrupamento A — Visão Coralista & Acesso (Etapas 1 e 3)

### UC-04: Tela 0 — Primeiro Acesso (`/acesso`)
- **Visão:** Compartilhada (Coralista / Regente)
- **Objetivo:** Liberar o acesso do coralista via código do coral e escolha do naipe padrão em até dois passos, sem criar conta (com opção de entrada Google na Etapa 3).
- **Fluxo Principal:**
  1. Usuário sem sessão acessa `/acesso`.
  2. Digita o código do coral (case-insensitive, ignora espaços).
  3. Seleciona o naipe padrão (`Soprano`, `Contralto`, `Tenor`, `Baixo`).
  4. Clica em `Bora estudar` -> salva acesso e naipe no storage e redireciona para `/repertorio` (ou para a música do link direto).
- **Fluxos Alternativos:**
  - Código inválido: exibe erro sem limpar o campo; após 5 tentativas erradas seguidas, bloqueia por 60 segundos.
  - Entrada como Regente / Google: botão secundário redireciona para autenticação de regente.

### UC-05: Tela 2 — Estudo da Música (`/estudo/[id]`)
- **Visão:** Coralista (também acessível ao Regente)
- **Objetivo:** Ouvir o áudio do naipe enquanto lê a partitura em PDF, com controles completos de estudo.
- **Fluxo Principal:**
  1. Usuário abre uma música em `/repertorio` (ou via link direto `/estudo/[id]`).
  2. Topo exibe `Voltar`, título da música, `Compartilhar` (copia link permanente) e faixa expansível com `Observação do regente`.
  3. Centro exibe visualizador de PDF com rolagem vertical e botões de zoom (`+`, `−`, `100%`).
  4. Rodapé fixo exibe seletor rápido de naipes disponíveis (`Completa`, `Sem vocais`, `Soprano`, `Contralto`, `Tenor`, `Baixo`), barra de progresso, `-10s` / `+10s`, `Tocar / Pausar`, velocidade (`0,75x` / `1x` / `1,25x`), marcador de trecho `A–B`, download e botão `Treinar` (quando houver pacote de treino).
- **Fluxos Alternativos:**
  - Troca de naipe durante reprodução mantém tempo atual, velocidade e trecho `A–B`.
  - Música sem PDF: exibe `"Partitura ainda não publicada"` mantendo o player funcional.
  - Música removida/inexistente: exibe `"Esta música não está mais disponível"` com botão para `/repertorio`.

### UC-06: Perfil / Meu Naipe (`/perfil`)
- **Visão:** Coralista
- **Objetivo:** Gerenciar preferências pessoais do coralista no aparelho/conta.
- **Fluxo Principal:**
  1. Coralista acessa `/perfil` pelo menu (`TopNav`/`BottomNav`).
  2. Altera o naipe padrão (`Soprano`, `Contralto`, `Tenor`, `Baixo`) com salvamento imediato.
  3. Liga/desliga o `Modo desafio` (Etapa 4).
  4. Troca de coral (quando houver mais de um coral vinculado) ou encerra acesso local.

---

## Agrupamento B — Visão Regente (Etapas 1 e 3)

### UC-07: Completar `/gerenciar` — Lixeira (30 dias), Código do Coral e Cota de Espaço
- **Visão:** Regente
- **Objetivo:** Completar o painel administrativo com segurança de dados, controle de acesso e limite de armazenamento.
- **Fluxo Principal:**
  1. Topo de `/gerenciar` exibe barra de uso de espaço (`X MB / 300 MB`) e código atual do coral com botão `Trocar código` (com confirmação).
  2. Ao excluir uma música, o sistema move o registro para a **Lixeira** (`excluidaEm`) em vez de apagar permanentemente, mantendo retenção de 30 dias.
  3. Regente abre a aba/modal `Lixeira`, visualiza músicas excluídas com dias restantes e pode `Restaurar` ou `Excluir definitivamente`.
- **Fluxos Alternativos:**
  - Upload que ultrapassa `300 MB` é recusado com mensagem informando o espaço restante.

### UC-08: Tela 4 — Membros do Coral (`/membros`)
- **Visão:** Regente
- **Objetivo:** Convidar membros por e-mail Google, gerenciar papéis e remover acesso.
- **Fluxo Principal:**
  1. Regente acessa `/membros`.
  2. Informa um ou mais e-mails (separados por vírgula ou quebra de linha), seleciona papel (`Coralista` ou `Regente`) e clica em `Convidar`.
  3. Sistema valida formato/duplicidade, adiciona os convites e gera mensagem pronta para copiar e enviar no WhatsApp.
  4. Lista exibe nome, e-mail, papel, naipe e status (`Convidado` / `Ativo`), com filtros (`Todos`, `Convidados`, por naipe) e ações (`Tornar regente/coralista`, `Remover`).
- **Fluxos Alternativos:**
  - Impede remover ou rebaixar o último regente do coral.

---

## Agrupamento C — Visão Preparador & Treino / Desafios (Etapas 2 e 4)

### UC-09: App Montador de Treino (`/montador`)
- **Visão:** Preparador de Treino / Regente
- **Objetivo:** Criar, sincronizar, ajustar e publicar pacotes de treino (notas em piano roll + sílabas + offset) para cada naipe de uma música.
- **Fluxo Principal:**
  1. Preparador seleciona a música e o naipe alvo.
  2. Importa notas de partitura (MusicXML/MIDI/JSON) ou executa mapeamento/extração automática do áudio MP3 em voz e ritmo (marcando como `precisa de revisão` para comparação com a partitura oficial).
  3. Visualiza e edita os retângulos no **Piano Roll** sobre a forma de onda: ajusta início, duração (comprimento), altura do tom (nota MIDI), sílaba da letra e deslocamento global (`offset ms`).
  4. Executa validação automática (sem notas sobrepostas no mesmo naipe, sem sílabas vazias, notas dentro da duração).
  5. Publica o pacote de treino vinculado à música.

### UC-10: Tela 5 — Treino de Afinação (`/treinar/[id]`)
- **Visão:** Coralista
- **Objetivo:** Cantar junto com o áudio do naipe vendo em tempo real se a voz está na altura exata do retângulo da nota.
- **Fluxo Principal:**
  1. Coralista abre `/treinar/[id]` para uma música com pacote publicado.
  2. Realiza calibração de latência (tipo de fone + clique/teste salvo em ms).
  3. Ajusta dificuldade (`Suave ±50c` / `Pro ±25c`) e oitava (`-1`, `0`, `+1`) na gaveta de ajustes.
  4. Inicia execução: áudio toca sincronizado, retângulos das notas rolam com sílabas até o cursor `Agora`, e a linha da voz é desenhada em tempo real (verde no tom / exatamente na linha do retângulo, dourado acima, pêssego abaixo), exibindo nota atual e desvio em cents.
  5. Ao finalizar o trecho/música, exibe `% dentro da tolerância`, feedback e XP ganho (se Modo Desafio ativo).

### UC-11: Tela 6 — Repertório em Trilha e Conquistas (`/desafios`)
- **Visão:** Coralista (com Modo Desafio ativo)
- **Objetivo:** Gamificar o ensaio em uma trilha de fases por pasta, com XP, ofensiva e medalhas.
- **Fluxo Principal:**
  1. Coralista acessa `/desafios`.
  2. Topo exibe nome do coral, ofensiva em dias e XP total; seletor permite trocar de pasta.
  3. Trilha exibe nós sequenciais das músicas (`Concluída` verde, `Próxima` dourada, `Futura` clara).
  4. Tocar em um nó abre o balão com resumo, XP possível e botões `Treinar afinação` (`/treinar/[id]`) e `Ouvir áudio e ler PDF` (`/estudo/[id]`).
  5. Aba `Conquistas` lista medalhas desbloqueadas e pendentes.
