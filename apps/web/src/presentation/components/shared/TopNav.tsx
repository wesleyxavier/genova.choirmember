"use client";

import Link from "next/link";
import type { UserRole } from "@/domain/constants/choir.constants";

interface Props {
  active:
    | "inicio"
    | "repertorio"
    | "treinar"
    | "desafios"
    | "gerenciar"
    | "perfil"
    | "estudo";
  role: UserRole;
}

export function TopNav({ active, role }: Props) {
  const pill = (isActive: boolean) =>
    `px-4 py-2 rounded-full text-sm font-bold transition-colors ${
      isActive ? "bg-[#173F29] text-white" : "text-white/90 hover:bg-white/10"
    }`;

  return (
    <nav aria-label="Navegação principal" className="hidden md:flex items-center gap-1.5">
      <Link href="/" className={pill(active === "inicio")}>
        Início
      </Link>
      <Link href="/repertorio" className={pill(active === "repertorio")}>
        Repertório
      </Link>
      <Link href="/treinar" className={pill(active === "treinar")}>
        Treinar
      </Link>
      <Link href="/desafios" className={pill(active === "desafios")}>
        Desafios
      </Link>
      {role === "regente" ? (
        <Link href="/gerenciar" className={pill(active === "gerenciar")}>
          Gerenciar
        </Link>
      ) : (
        <Link href="/perfil" className={pill(active === "perfil")}>
          Perfil
        </Link>
      )}
    </nav>
  );
}
