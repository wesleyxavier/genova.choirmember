import type { MemberRole, MemberView } from "@/infrastructure/members/members.api";
import { useI18n } from "@/i18n/use-i18n";
import { EmptyState } from "../molecules/EmptyState";
import { MemberRow } from "../molecules/MemberRow";

export interface MemberListProps {
  members: MemberView[];
  busyMemberId?: string | null;
  onChangeRole: (member: MemberView, nextRole: MemberRole) => void;
  onRemove: (member: MemberView) => void;
}

/** Organism displaying the choir allowlist with last-conductor protection. */
export function MemberList({
  members,
  busyMemberId = null,
  onChangeRole,
  onRemove,
}: MemberListProps) {
  const { t } = useI18n();

  if (members.length === 0) {
    return (
      <EmptyState
        title={t.members.emptyTitle}
        description={t.members.emptyDescription}
      />
    );
  }

  const conductorCount = members.filter((item) => item.role === "conductor").length;

  return (
    <section
      aria-label={t.members.title}
      data-testid="member-list"
      className="rounded-[16px] border border-[#E5E7E6] bg-white overflow-hidden"
    >
      <ul className="divide-y divide-[#E5E7E6]">
        {members.map((member) => {
          const isProtected =
            member.isBootstrap || (member.role === "conductor" && conductorCount <= 1);
          return (
            <MemberRow
              key={member.id}
              member={member}
              isProtected={isProtected}
              busy={busyMemberId === member.id}
              onChangeRole={onChangeRole}
              onRemove={onRemove}
            />
          );
        })}
      </ul>
    </section>
  );
}
