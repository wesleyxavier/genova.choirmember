# Design — Restauração Fiel "Alvorada Arcade" (Atômico + i18n + Inglês)

- **Fonte de verdade visual:** `git show 4aeb326:apps/web/src/presentation/components/...` + `docs/design/*.png|jpg`.
- **Layout:** `app/layout.tsx` NÃO deve envolver `<main>` com `max-w-5xl` nem renderizar `TopNav` fora do `<header>` verde de cada tela; cada tela (`HomeScreen`, `RepertoireScreen`, `ManageScreen`) renderiza seu próprio `<header className="bg-[#1F5236] text-white ...">` com `TopNav`, `LanguageSelector` (`PT | EN | ES`), botão `Modo coralista`/`Modo regente` e avatar, além de `BottomNav` fixo no mobile (`pb-20 md:pb-10`).
- **Componentes Atômicos:** extrair moléculas/organismos limpos (`HomeConductorSection`, `HomeChoristerSection`, `HomeHeader`, `RepertoireGrid`, `ManageAccordion`, `ManageSongForm`, `PresentationModal`) preservando 100% das classes Tailwind, cores e `font-serif-hero` de `4aeb326`.
