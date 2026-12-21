import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/context";
import * as membersApi from "@/infrastructure/members/members.api";
import { ConfirmDialogHost } from "@/presentation/components/molecules/ConfirmDialog";
import {
  resetClientSessionForTests,
  setSessionAuthenticated,
} from "@/presentation/hooks/use-user-role";
import MembersPage from "./MembersPage";

function renderPage() {
  render(
    <I18nProvider>
      <MemoryRouter initialEntries={["/gerenciar/membros"]}>
        <MembersPage />
        <ConfirmDialogHost />
      </MemoryRouter>
    </I18nProvider>
  );
}

const conductorOnly: membersApi.MemberView = {
  id: "c1",
  email: "regente@ipb.org.br",
  role: "conductor",
  displayName: "Regente",
  isBootstrap: true,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
};

const choristerMember: membersApi.MemberView = {
  id: "m1",
  email: "ana@gmail.com",
  role: "chorister",
  displayName: "Ana Silva",
  isBootstrap: false,
  createdAt: "2026-12-02T00:00:00Z",
  updatedAt: "2026-12-02T00:00:00Z",
};

beforeEach(() => {
  resetClientSessionForTests();
  setSessionAuthenticated("conductor", "conductor");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ authenticated: true, role: "conductor", mode: "conductor" }), {
        status: 200,
      })
    )
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("MembersPage", () => {
  it("lists members and protects the bootstrap/last conductor", async () => {
    vi.spyOn(membersApi, "listMembers").mockResolvedValue([conductorOnly, choristerMember]);

    renderPage();

    expect(await screen.findByText("regente@ipb.org.br")).toBeTruthy();
    expect(screen.getByText("ana@gmail.com")).toBeTruthy();

    expect((screen.getByTestId("member-role-c1") as HTMLSelectElement).disabled).toBe(true);
    expect((screen.getByTestId("member-remove-c1") as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId("member-remove-m1") as HTMLButtonElement).disabled).toBe(false);
  });

  it("adds a new member and surfaces EMAIL_EXISTS error", async () => {
    const listSpy = vi
      .spyOn(membersApi, "listMembers")
      .mockResolvedValueOnce([conductorOnly])
      .mockResolvedValueOnce([conductorOnly, choristerMember]);
    const addSpy = vi
      .spyOn(membersApi, "addMember")
      .mockResolvedValueOnce(choristerMember)
      .mockRejectedValueOnce(new membersApi.MemberApiError(409, "exists", "EMAIL_EXISTS"));

    renderPage();
    await screen.findByText("regente@ipb.org.br");

    fireEvent.change(screen.getByTestId("member-email-input"), {
      target: { value: "ana@gmail.com" },
    });
    fireEvent.click(screen.getByTestId("member-add-submit"));

    await waitFor(() => expect(addSpy).toHaveBeenCalledWith({ email: "ana@gmail.com", role: "chorister" }));
    expect(await screen.findByText("ana@gmail.com")).toBeTruthy();
    expect(listSpy).toHaveBeenCalledTimes(2);

    fireEvent.change(screen.getByTestId("member-email-input"), {
      target: { value: "ana@gmail.com" },
    });
    fireEvent.click(screen.getByTestId("member-add-submit"));

    const error = await screen.findByTestId("member-invite-error");
    expect(error.textContent).toContain("já está cadastrado");
  });

  it("updates role and removes member via ConfirmDialogHost (no window.confirm)", async () => {
    const confirmSpy = vi.spyOn(window, "confirm");
    vi.spyOn(membersApi, "listMembers")
      .mockResolvedValueOnce([conductorOnly, choristerMember])
      .mockResolvedValueOnce([conductorOnly, { ...choristerMember, role: "conductor" }])
      .mockResolvedValueOnce([conductorOnly]);
    const updateSpy = vi
      .spyOn(membersApi, "updateMemberRole")
      .mockResolvedValue({ ...choristerMember, role: "conductor" });
    const removeSpy = vi.spyOn(membersApi, "removeMember").mockResolvedValue(undefined);

    renderPage();
    await screen.findByText("ana@gmail.com");

    fireEvent.change(screen.getByTestId("member-role-m1"), { target: { value: "conductor" } });
    await waitFor(() => expect(updateSpy).toHaveBeenCalledWith("m1", "conductor"));

    fireEvent.click(screen.getByTestId("member-remove-m1"));
    expect(await screen.findByTestId("confirm-dialog")).toBeTruthy();
    fireEvent.click(screen.getByTestId("confirm-dialog-confirm"));

    await waitFor(() => expect(removeSpy).toHaveBeenCalledWith("m1"));
    expect(confirmSpy).not.toHaveBeenCalled();
  });
});
