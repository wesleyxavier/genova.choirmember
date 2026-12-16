# Design — Menu Fixo, `/configuracoes` e Abas em `/gerenciar`

- **`ScreenHeader.tsx` + `TopNav.tsx` + `BottomNav.tsx`:** mantém título fixo do coral + subtítulo constante em todas as telas e adiciona rota `/configuracoes` (`Settings` icon no `conductor` mode).
- **`/configuracoes` (`SettingsScreen.tsx` + `useStorageProviders`):** exibe cards de seleção entre `Google Drive` e `Dropbox` (mostrando status `configured`), salvando o provedor global e atualizando `fileStorage`.
- **`ManageScreen.tsx`:** usa estado `activeTab: "songs" | "import" | "presentations"` com pills Alvorada Arcade (`#1F5236` / `#F1E6D6`), renderizando isoladamente cada fluxo sem misturar formulários.
