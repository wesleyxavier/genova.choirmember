import { Shield, Trash2 } from "lucide-react";
import type { MemberRole, MemberView } from "@/infrastructure/members/members.api";
import { useI18n } from "@/i18n/use-i18n";

export interface MemberRowProps {
  member: MemberView;
  isProtected: boolean;
  busy?: boolean;
  onChangeRole: (member: MemberView, nextRole: MemberRole) => void;
  onRemove: (member: MemberView) => void;
}

/** Single allowlist row showing email, optional display name, role control and remove action. */
export function MemberRow({
  member,
  isProtected,
  busy = false,
  onChangeRole,
  onRemove,
}: MemberRowProps) {
  const { t } = useI18n();
  const controlsDisabled = busy || isProtected;

  return (
    <li
      data-testid={`member-row-${member.id}`}
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4"
    >
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate text-sm font-semibold text-[#111827]">
            {member.email}
          </span>
          {member.isBootstrap && (
            <span
              data-testid={`member-bootstrap-${member.id}`}
              className="inline-flex items-center gap-1 rounded-full bg-[#EAF4EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F6B4A]"
            >
              <Shield className="h-3 w-3" aria-hidden="true" />
              {t.members.bootstrapBadge}
            </span>
          )}
          {!member.isBootstrap && isProtected && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF0EF] px-2.5 py-0.5 text-[11px] font-semibold text-[#4B5563]">
              <Shield className="h-3 w-3" aria-hidden="true" />
              {t.members.protectedHint}
            </span>
          )}
        </div>
        {member.displayName && (
          <p className="truncate text-xs text-[#5F6672]">{member.displayName}</p>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <select
          aria-label={`${t.members.roleLabel}: ${member.email}`}
          value={member.role}
          disabled={controlsDisabled}
          onChange={(event) => onChangeRole(member, event.target.value as MemberRole)}
          data-testid={`member-role-${member.id}`}
          title={isProtected ? t.members.lastConductorError : undefined}
          className="min-h-[40px] rounded-[10px] border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2F7D5B] disabled:bg-[#F6F7F6] disabled:text-[#6B7280] disabled:cursor-not-allowed"
        >
          <option value="chorister">{t.common.chorister}</option>
          <option value="conductor">{t.common.conductor}</option>
        </select>

        <button
          type="button"
          disabled={controlsDisabled}
          onClick={() => onRemove(member)}
          data-testid={`member-remove-${member.id}`}
          title={isProtected ? t.members.lastConductorError : t.members.removeAction}
          aria-label={`${t.members.removeAction} ${member.email}`}
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-[10px] border border-[#E5E7E6] bg-white px-3 py-1.5 text-xs font-semibold text-[#9B2C2C] hover:bg-[#FDECEA] transition-colors disabled:opacity-50 disabled:text-[#6B7280] disabled:hover:bg-white disabled:cursor-not-allowed"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.members.removeAction}</span>
        </button>
      </div>
    </li>
  );
}
