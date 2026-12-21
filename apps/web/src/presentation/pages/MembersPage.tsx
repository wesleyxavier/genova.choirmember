import { useCallback, useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { UnauthorizedSessionError } from "@/infrastructure/http/unauthorized";
import {
  MemberApiError,
  addMember,
  listMembers,
  removeMember,
  updateMemberRole,
  type MemberRole,
  type MemberView,
} from "@/infrastructure/members/members.api";
import { useI18n } from "@/i18n/use-i18n";
import AppLink from "@/presentation/components/atoms/AppLink";
import { openConfirmDialog } from "@/presentation/components/molecules/ConfirmDialog";
import { FeedbackBanner } from "@/presentation/components/molecules/FeedbackBanner";
import { MemberInviteForm } from "@/presentation/components/molecules/MemberInviteForm";
import { AppHeader } from "@/presentation/components/organisms/AppHeader";
import { ConductorGate } from "@/presentation/components/organisms/ConductorGate";
import { MemberList } from "@/presentation/components/organisms/MemberList";
import { useUserRole } from "@/presentation/hooks/use-user-role";

function MembersScreen() {
  const { t } = useI18n();
  const [role, toggleRole] = useUserRole();
  const [members, setMembers] = useState<MemberView[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const next = await listMembers();
      setMembers(next);
    } catch (error) {
      if (error instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else {
        setFeedback({ type: "error", message: t.members.loadError });
      }
    } finally {
      setLoading(false);
    }
  }, [t.authPin.sessionExpiredWarning, t.members.loadError]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleAddMember(input: { email: string; role: MemberRole }): Promise<boolean> {
    setAdding(true);
    setInviteError(null);
    setFeedback(null);
    try {
      await addMember(input);
      await load();
      setFeedback({ type: "success", message: t.members.memberAdded });
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedSessionError) {
        setInviteError(t.authPin.sessionExpiredWarning);
      } else if (error instanceof MemberApiError && error.code === "EMAIL_EXISTS") {
        setInviteError(t.members.emailExistsError);
      } else if (error instanceof MemberApiError && error.status === 400) {
        setInviteError(t.members.invalidEmailError);
      } else {
        setInviteError(t.members.saveError);
      }
      return false;
    } finally {
      setAdding(false);
    }
  }

  async function handleChangeRole(member: MemberView, nextRole: MemberRole) {
    if (nextRole === member.role || busyMemberId) return;
    setBusyMemberId(member.id);
    setFeedback(null);
    try {
      await updateMemberRole(member.id, nextRole);
      await load();
      setFeedback({ type: "success", message: t.members.roleUpdated });
    } catch (error) {
      if (error instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else if (error instanceof MemberApiError && error.code === "LAST_CONDUCTOR") {
        setFeedback({ type: "error", message: t.members.lastConductorError });
      } else {
        setFeedback({ type: "error", message: t.members.saveError });
      }
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleRemoveMember(member: MemberView) {
    if (busyMemberId) return;
    const confirmed = await openConfirmDialog({
      title: t.members.confirmRemoveTitle,
      message: t.members.confirmRemoveMessage.replace("{email}", member.email),
      confirmLabel: t.members.removeAction,
      cancelLabel: t.common.cancel,
      tone: "danger",
    });
    if (!confirmed) return;

    setBusyMemberId(member.id);
    setFeedback(null);
    try {
      await removeMember(member.id);
      await load();
      setFeedback({ type: "success", message: t.members.memberRemoved });
    } catch (error) {
      if (error instanceof UnauthorizedSessionError) {
        setFeedback({ type: "error", message: t.authPin.sessionExpiredWarning });
      } else if (error instanceof MemberApiError && error.code === "LAST_CONDUCTOR") {
        setFeedback({ type: "error", message: t.members.lastConductorError });
      } else {
        setFeedback({ type: "error", message: t.members.saveError });
      }
    } finally {
      setBusyMemberId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F7F6] pb-20 md:pb-10">
      <AppHeader active="manage" role={role} onToggleRole={toggleRole} />

      <main
        data-testid="members-page"
        className="max-w-4xl mx-auto px-4 md:px-8 py-6 space-y-5"
      >
        <AppLink
          href="/gerenciar"
          data-testid="members-back-link"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1F6B4A] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t.members.backToManage}</span>
        </AppLink>

        <div className="space-y-1">
          <h1 className="font-serif-hero text-2xl font-bold text-[#111827]">
            {t.members.title}
          </h1>
          <p className="text-sm text-[#5F6672]">{t.members.subtitle}</p>
        </div>

        {feedback && (
          <FeedbackBanner
            type={feedback.type}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        )}

        <MemberInviteForm
          submitting={adding}
          error={inviteError}
          onSubmit={handleAddMember}
          onClearError={() => setInviteError(null)}
        />

        {loading ? (
          <div
            data-testid="members-loading"
            className="rounded-[16px] border border-[#E5E7E6] bg-white h-40 animate-pulse"
          />
        ) : (
          <MemberList
            members={members}
            busyMemberId={busyMemberId}
            onChangeRole={handleChangeRole}
            onRemove={handleRemoveMember}
          />
        )}
      </main>
    </div>
  );
}

export default function MembersPage() {
  return (
    <ConductorGate>
      <MembersScreen />
    </ConductorGate>
  );
}
