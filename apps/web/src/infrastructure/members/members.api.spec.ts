import { afterEach, describe, expect, it, vi } from "vitest";
import { OPEN_PIN_MODAL_EVENT } from "@/domain/constants/session.constants";
import { UnauthorizedSessionError } from "../http/unauthorized";
import {
  MemberApiError,
  addMember,
  listMembers,
  removeMember,
  updateMemberRole,
} from "./members.api";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("members.api", () => {
  it("lists members with cache: no-store", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ members: [{ id: "m1", email: "a@gmail.com", role: "chorister" }] }), {
        status: 200,
      })
    );

    const members = await listMembers(fetchFn as unknown as typeof fetch);

    expect(fetchFn).toHaveBeenCalledWith("/api/members", {
      method: "GET",
      cache: "no-store",
    });
    expect(members).toHaveLength(1);
  });

  it("throws UnauthorizedSessionError and opens PinModal on 401", async () => {
    const listener = vi.fn();
    window.addEventListener(OPEN_PIN_MODAL_EVENT, listener);
    const fetchFn = vi.fn().mockResolvedValue(new Response("{}", { status: 401 }));

    await expect(listMembers(fetchFn as unknown as typeof fetch)).rejects.toBeInstanceOf(
      UnauthorizedSessionError
    );
    expect(listener).toHaveBeenCalledOnce();
    window.removeEventListener(OPEN_PIN_MODAL_EVENT, listener);
  });

  it("creates, updates role, and removes a member", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "m2", email: "b@gmail.com", role: "chorister" }), {
          status: 201,
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "m2", email: "b@gmail.com", role: "conductor" }), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const created = await addMember(
      { email: "b@gmail.com", role: "chorister" },
      fetchFn as unknown as typeof fetch
    );
    expect(created.id).toBe("m2");

    const updated = await updateMemberRole("m2", "conductor", fetchFn as unknown as typeof fetch);
    expect(updated.role).toBe("conductor");

    await expect(removeMember("m2", fetchFn as unknown as typeof fetch)).resolves.toBeUndefined();
  });

  it("surfaces MemberApiError code on 409 conflicts", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ code: "LAST_CONDUCTOR", error: "Cannot demote" }), {
        status: 409,
      })
    );

    await expect(
      updateMemberRole("m1", "chorister", fetchFn as unknown as typeof fetch)
    ).rejects.toMatchObject({
      name: MemberApiError.name,
      status: 409,
      code: "LAST_CONDUCTOR",
    });
  });
});
