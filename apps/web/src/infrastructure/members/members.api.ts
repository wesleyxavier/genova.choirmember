import { apiFetch } from "../http/api-fetch";
import { raiseUnauthorized } from "../http/unauthorized";

export type MemberRole = "conductor" | "chorister";

export interface MemberView {
  id: string;
  email: string;
  role: MemberRole;
  displayName: string | null;
  isBootstrap: boolean;
  createdAt: string;
  updatedAt: string;
}

export class MemberApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "MemberApiError";
    this.status = status;
    this.code = code;
  }
}

async function toMemberApiError(response: Response): Promise<MemberApiError> {
  const payload = (await response.json().catch(() => ({}))) as {
    code?: string;
    error?: string;
  };
  return new MemberApiError(
    response.status,
    payload.error ?? `HTTP ${response.status}`,
    payload.code
  );
}

/** Lists allowed choir members directly from the API with no browser or IndexedDB cache. */
export async function listMembers(fetchFn: typeof fetch = apiFetch): Promise<MemberView[]> {
  const response = await fetchFn("/api/members", {
    method: "GET",
    cache: "no-store",
  });
  if (response.status === 401) {
    throw raiseUnauthorized();
  }
  if (!response.ok) {
    throw await toMemberApiError(response);
  }
  const data = (await response.json()) as { members?: MemberView[] };
  return Array.isArray(data.members) ? data.members : [];
}

/** Adds an email to the choir allowlist. */
export async function addMember(
  input: { email: string; role: MemberRole },
  fetchFn: typeof fetch = apiFetch
): Promise<MemberView> {
  const response = await fetchFn("/api/members", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (response.status === 401) {
    throw raiseUnauthorized();
  }
  if (!response.ok) {
    throw await toMemberApiError(response);
  }
  return (await response.json()) as MemberView;
}

/** Updates a member role in the allowlist. */
export async function updateMemberRole(
  id: string,
  role: MemberRole,
  fetchFn: typeof fetch = apiFetch
): Promise<MemberView> {
  const response = await fetchFn(`/api/members/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role }),
  });
  if (response.status === 401) {
    throw raiseUnauthorized();
  }
  if (!response.ok) {
    throw await toMemberApiError(response);
  }
  return (await response.json()) as MemberView;
}

/** Removes a member from the allowlist. */
export async function removeMember(
  id: string,
  fetchFn: typeof fetch = apiFetch
): Promise<void> {
  const response = await fetchFn(`/api/members/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (response.status === 401) {
    throw raiseUnauthorized();
  }
  if (!response.ok) {
    throw await toMemberApiError(response);
  }
}
