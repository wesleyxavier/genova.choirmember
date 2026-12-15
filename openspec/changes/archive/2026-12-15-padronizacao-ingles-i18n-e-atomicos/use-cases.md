## UC-01: Troca de Idioma (i18n `pt-BR` / `en-US` / `es-ES`)
**Ator:** Regente / Coralista | **Tipo:** `Frontend only`
- Usuário troca idioma no cabeçalho -> textos, botões, badges e toasts atualizam imediatamente e persistem no `localStorage`.

### Cenários de Teste — Frontend Unit
- **Given** dicionários `pt-BR`, `en-US`, `es-ES`
  **When** chaves são comparadas
  **Then** todos os 3 idiomas possuem 100% das chaves traduzidas.

### Cenários de Teste — Frontend E2E
- **Given** usuário na tela `/`
  **When** alterna idioma para `en-US` e `es-ES`
  **Then** cabeçalho e cards refletem o idioma escolhido.
