# e2e-test-data Specification

## Purpose

TBD - created by archiving change e2e-criacao-dados-teste. Update Purpose after archive.

## Requirements

### Requirement: População de Dados via Fluxo Real E2E
A suite Playwright SHALL iniciar sem mocks estáticos, configurar stub de `/api/storage/*` para simular Dropbox ativo, criar apresentações e músicas pela UI de `/gerenciar` e validar `/` e `/repertorio`.

#### Scenario: E2E cria apresentação e música e valida no Repertório
- **WHEN** o teste Playwright cria uma apresentação e uma música em `/gerenciar`
- **THEN** a música aparece em `/repertorio` e no painel `/`, passando busca sem acento e captura de screenshots.
