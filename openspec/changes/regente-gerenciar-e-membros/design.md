# Design: Regente — Gerenciar Completo e Membros

## Arquitetura (Clean Architecture + DIP)
- **Domain**:
  - `src/domain/entities/membro.ts`: `MembroCoral` (`id`, `coralId`, `nome`, `email`, `papel`: `"regente" | "coralista"`, `naipe`, `status`: `"convidado" | "ativo"`, `convidadoEm`).
  - `src/domain/entities/coral.ts`: `excluidaEm?: string | null` em `Musica` para suporte à Lixeira (30 dias).
  - `src/domain/services/regente.service.ts`:
    - `calcularUsoEspacoBytes`, `LIMITE_ESPACO_CORAL_BYTES` (300 MB), `verificarCotaDisponivel`.
    - `calcularDiasRestantesLixeira(excluidaEm, agora)` (30 dias).
    - `parsearEmailsConvite(texto)`, `podeAlterarOuRemoverMembro(membros, alvoId)`.
- **Infrastructure**:
  - `indexeddb-membro.repository.ts` (ou `IMembroRepository` com seed inicial no `IndexedDB`).
- **Presentation**:
  - `TelaGerenciar.tsx`: barra de uso de espaço, controle de código do coral (`Trocar código`), envio para Lixeira ao excluir e modal/gaveta `Lixeira` (`Restaurar` / `Excluir definitivamente`). Note: manter `etapa1.spec.ts` compatível ou atualizar o teste se a exclusão passar a mover para Lixeira!
  - `TelaMembros.tsx` -> rota `/membros`.
  - `TopNav.tsx` / `TelaInicio.tsx`: link para `/membros` no painel do regente.
