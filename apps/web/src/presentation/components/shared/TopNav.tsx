"use client";

import Link from "next/link";
import type { UserRole } from "@/domain/constants/choir.constants";

interface Props {
  active: "inicio" | "repertorio" | "gerenciar";
  role: UserRole;
}

export function TopNav({ active, role }: Props) {
  const pill = (isActive: boolean) =>
    `px-4 py-2 rounded-full text-sm font-bold transition-colors ${
      isActive ? "bg-[#173F29] text-white" : "text-white/90 hover:bg-white/10"
    }`;

  const disabledPill =
    "px-4 py-2 rounded-full text-sm font-bold text-white/45 cursor-not-allowed";

  return (
    <nav aria-label="Navegação principal" className="hidden md:flex items-center gap-1.5">
      <Link href="/" className={pill(active === "inicio")}>
        Início
      </Link>
      <Link href="/repertorio" className={pill(active === "repertorio")}>
        Repertório
      </Link>
      <button type="button" disabled aria-disabled="true" title="Em breve" className={disabledPill}>
        Treinar
      </button>
      <button type="button" disabled aria-disabled="true" title="Em breve" className={disabledPill}>
        Desafios
      </button>
      {role === "regente" ? (
        <Link href="/gerenciar" className={pill(active === "gerenciar")}>
          Gerenciar
        </Link>
      ) : (
        <button type="button" disabled aria-disabled="true" title="Em breve" className={disabledPill}>
          Perfil
        </button>
      )}
    </nav>
  );
}
