## MODIFIED Requirements

### Requirement: População de Dados via Fluxo Real E2E
A suite Playwright SHALL iniciar sem mocks estáticos, usar o MongoDB do `docker-compose` com um banco de teste próprio (incluindo GridFS), criar apresentações e músicas pela UI e validar `/` e `/repertorio`. A suite MUST NOT usar stub de `/api/storage/*`.

#### Scenario: E2E cria apresentação e música e valida no Repertório
- **WHEN** o teste Playwright cria uma apresentação publicada e uma música com arquivo
- **THEN** a música aparece em `/repertorio` e no painel `/`, passando busca sem acento e captura de screenshots.
