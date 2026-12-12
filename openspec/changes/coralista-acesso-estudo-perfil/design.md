# Design: Acesso, Estudo da Música e Perfil

## Arquitetura (Clean Architecture + DIP)
- **Domain**:
  - `src/domain/services/acesso.service.ts`: normalização do código do coral (trim + uppercase), validação, controle de bloqueio após 5 tentativas (60s), controle de trecho A–B e formatação de tempo (`MM:SS`).
  - `src/domain/entities/coral.ts`: estender `Coral` com `codigoAcesso?: string` (padrão `"ALVORADA"` no seed local).
- **Application**:
  - `src/application/hooks/use-coralista-prefs.ts`: leitura/gravação de naipe padrão, sessão de acesso liberado e flag `modoDesafio` no `localStorage`.
  - `src/application/use-cases/estudo/carregar-musica-estudo.usecase.ts`: carrega música, apresentação, observação e blobs de PDF/áudios do `IndexedDB`.
- **Presentation**:
  - `src/presentation/components/acesso/TelaAcesso.tsx` -> rota `/acesso`.
  - `src/presentation/components/estudo/TelaEstudo.tsx` -> rota `/estudo/[id]`.
  - `src/presentation/components/perfil/TelaPerfil.tsx` -> rota `/perfil`.
  - `TopNav.tsx` e `BottomNav.tsx`: habilitar link `/perfil` para coralista; `TelaRepertorio.tsx`: navegar para `/estudo/[id]` ao clicar no card da música.
