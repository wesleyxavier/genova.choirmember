import { expect, test, type Page, type Route, type TestInfo } from "@playwright/test";

/**
 * social-login-appwrite (direct Google OAuth 2.0 + PKCE): UC-01 to UC-05,
 * with `/api/**` answered by `page.route` (no backend, no database, no external network).
 * Run: `npx playwright test e2e/social-login-and-members.spec.ts`
 * All data uses the `e2e-` prefix.
 */

type Json = Record<string, unknown>;

const NOW = "2026-12-21T12:00:00Z";

interface MemberRecord {
  id: string;
  email: string;
  role: "conductor" | "chorister";
  displayName: string | null;
  isBootstrap: boolean;
  createdAt: string;
  updatedAt: string;
}

interface MockState {
  socialEnabled: boolean;
  authenticated: boolean;
  role: "conductor" | "chorister";
  mode: "conductor" | "chorister";
  socialPostStatus: number;
  socialPostBody: Json;
  loginPostStatus: number;
  loginPostBody: Json;
  members: MemberRecord[];
  apiRequests: string[];
  oauthStartUrls: string[];
}

function createState(overrides: Partial<MockState> = {}): MockState {
  return {
    socialEnabled: true,
    authenticated: false,
    role: "chorister",
    mode: "chorister",
    socialPostStatus: 200,
    socialPostBody: {
      authenticated: true,
      role: "chorister",
      mode: "chorister",
      expiresAt: "2026-12-22T12:00:00Z",
    },
    loginPostStatus: 200,
    loginPostBody: {
      authenticated: true,
      role: "conductor",
      mode: "conductor",
    },
    members: [
      {
        id: "e2e-bootstrap",
        email: "e2e-regente@coral.local",
        role: "conductor",
        displayName: "e2e Regente",
        isBootstrap: true,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ],
    apiRequests: [],
    oauthStartUrls: [],
    ...overrides,
  };
}

const json = (route: Route, body: unknown, status = 200, extraHeaders: Record<string, string> = {}) =>
  route.fulfill({
    status,
    contentType: "application/json",
    headers: extraHeaders,
    body: JSON.stringify(body),
  });

function countEffectiveConductors(members: MemberRecord[]): number {
  return members.filter((m) => m.role === "conductor").length;
}

async function setupRoutes(page: Page, state: MockState) {
  await page.route("**/config.json", (route) =>
    json(route, {
      apiBaseUrl: "",
      defaultCoralSlug: "ipb-jardim-alvorada",
      socialAuth: state.socialEnabled
        ? {
            enabled: true,
            provider: "google",
          }
        : {
            enabled: false,
          },
    })
  );

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    state.apiRequests.push(`${request.method()} ${path}`);

    if (path === "/api/auth/session") {
      return json(
        route,
        state.authenticated
          ? { authenticated: true, role: state.role, mode: state.mode }
          : { authenticated: false }
      );
    }

    if (request.method() === "POST" && path === "/api/auth/login") {
      if (state.loginPostStatus === 200 && state.loginPostBody.authenticated === true) {
        state.authenticated = true;
        state.role = (state.loginPostBody.role as "conductor" | "chorister") ?? "conductor";
        state.mode = (state.loginPostBody.mode as "conductor" | "chorister") ?? "conductor";
      }
      return json(route, state.loginPostBody, state.loginPostStatus);
    }

    if (path === "/api/auth/logout") {
      state.authenticated = false;
      return json(route, { ok: true });
    }

    if (path === "/api/storage/usage") {
      return json(route, { bytes: 0 });
    }

    if (path === "/api/members") {
      if (!state.authenticated) return json(route, { error: "Unauthorized" }, 401);
      if (state.mode !== "conductor") return json(route, { error: "Forbidden" }, 403);

      if (request.method() === "GET") {
        return json(
          route,
          { members: state.members },
          200,
          { "cache-control": "no-store" }
        );
      }

      if (request.method() === "POST") {
        const body = request.postDataJSON() as { email?: string; role?: "conductor" | "chorister" };
        const email = (body.email ?? "").trim().toLowerCase();
        if (!email.includes("@")) {
          return json(route, { code: "INVALID_EMAIL", error: "Invalid email" }, 400);
        }
        if (state.members.some((m) => m.email === email)) {
          return json(route, { code: "EMAIL_EXISTS", error: "Email already exists" }, 409);
        }
        const created: MemberRecord = {
          id: `e2e-m-${state.members.length + 1}`,
          email,
          role: body.role === "conductor" ? "conductor" : "chorister",
          displayName: null,
          isBootstrap: false,
          createdAt: NOW,
          updatedAt: NOW,
        };
        state.members = [...state.members, created];
        return json(route, created, 201);
      }
    }

    if (path.startsWith("/api/members/")) {
      if (!state.authenticated) return json(route, { error: "Unauthorized" }, 401);
      if (state.mode !== "conductor") return json(route, { error: "Forbidden" }, 403);

      const id = decodeURIComponent(path.slice("/api/members/".length));
      const target = state.members.find((m) => m.id === id);
      if (!target) {
        return json(route, { error: "Not found" }, 404);
      }

      if (request.method() === "PATCH") {
        const body = request.postDataJSON() as { role?: "conductor" | "chorister" };
        const nextRole = body.role === "conductor" ? "conductor" : "chorister";
        const wouldRemoveLast =
          target.role === "conductor" &&
          nextRole !== "conductor" &&
          (target.isBootstrap || countEffectiveConductors(state.members) <= 1);
        if (wouldRemoveLast) {
          return json(route, { code: "LAST_CONDUCTOR", error: "Cannot demote last conductor" }, 409);
        }
        const updated: MemberRecord = { ...target, role: nextRole, updatedAt: NOW };
        state.members = state.members.map((m) => (m.id === id ? updated : m));
        return json(route, updated, 200);
      }

      if (request.method() === "DELETE") {
        const wouldRemoveLast =
          target.role === "conductor" &&
          (target.isBootstrap || countEffectiveConductors(state.members) <= 1);
        if (wouldRemoveLast) {
          return json(route, { code: "LAST_CONDUCTOR", error: "Cannot remove last conductor" }, 409);
        }
        state.members = state.members.filter((m) => m.id !== id);
        return route.fulfill({ status: 204 });
      }
    }

    if (request.method() === "GET") {
      if (path === "/api/songs") return json(route, { songs: [] });
      if (path === "/api/presentations") return json(route, { presentations: [] });
      if (path === "/api/notices") return json(route, { notices: [] });
      if (path === "/api/choir") {
        return json(route, {
          choir: { id: "default", slug: "default", name: "e2e Coral", church: "e2e IPB", voices: [] },
        });
      }
    }

    return json(route, {}, 404);
  });

  // Registered after `**/api/**` because Playwright evaluates matching routes LIFO.
  await page.route("**/api/auth/google/start**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    state.oauthStartUrls.push(request.url());
    state.apiRequests.push(`GET ${url.pathname}`);
    if (state.socialPostStatus === 200 && state.socialPostBody.authenticated === true) {
      state.authenticated = true;
      state.role = (state.socialPostBody.role as "conductor" | "chorister") ?? "chorister";
      state.mode = (state.socialPostBody.mode as "conductor" | "chorister") ?? "chorister";
    }
    const next = url.searchParams.get("next") || "/";
    return route.fulfill({
      status: 302,
      headers: { location: next },
      body: "",
    });
  });
}

async function attachScreenshot(page: Page, testInfo: TestInfo, name: string) {
  const path = testInfo.outputPath(`${name}.png`);
  await page.screenshot({ path, fullPage: true });
  await testInfo.attach(name, { path, contentType: "image/png" });
}

test.describe("social login (Google OAuth direct) & members allowlist", () => {
  test("UC-01: shows Google button on /entrar, redirects to /api/auth/google/start with query params and lands on /", async ({
    page,
  }, testInfo) => {
    const state = createState();
    await setupRoutes(page, state);

    await page.goto("/entrar");
    await expect(page.getByTestId("login-screen")).toBeVisible();
    await expect(page.getByTestId("google-login-button")).toBeVisible();
    await expect(page.getByTestId("google-login-button")).toContainText("Entrar com Google");
    await expect(page.getByText("ou", { exact: true })).toBeVisible();
    await attachScreenshot(page, testInfo, `uc01-login-google-${testInfo.project.name}`);

    await page.getByTestId("google-login-button").click();

    await expect(page).toHaveURL(/\/$/);
    expect(state.oauthStartUrls).toHaveLength(1);
    const startUrl = new URL(state.oauthStartUrls[0]);
    expect(startUrl.pathname).toBe("/api/auth/google/start");
    expect(startUrl.searchParams.get("client_mode")).toBe("web");
    expect(startUrl.searchParams.get("device_id")).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
    expect(startUrl.searchParams.get("next")).toBe("/");
    expect(state.apiRequests).toContain("GET /api/auth/google/start");
  });

  test("UC-02: /entrar displays uninvited notice when socialError=MEMBER_NOT_ALLOWED", async ({
    page,
  }) => {
    const state = createState();
    await setupRoutes(page, state);

    await page.goto("/entrar?socialError=MEMBER_NOT_ALLOWED&email=visitante@gmail.com");

    const notice = page.getByTestId("social-access-notice");
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("visitante@gmail.com");
    await expect(notice).toContainText("Acesso não liberado");
  });

  test("UC-03: /entrar displays friendly unavailable message when socialError=providerUnavailable", async ({
    page,
  }) => {
    const state = createState();
    await setupRoutes(page, state);

    await page.goto("/entrar?socialError=providerUnavailable");

    const notice = page.getByTestId("social-access-notice");
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("indisponível");
  });

  test("UC-04: hides Google button when socialAuth.enabled is false and keeps email + PIN working", async ({
    page,
  }) => {
    const state = createState({ socialEnabled: false });
    await setupRoutes(page, state);

    await page.goto("/entrar");
    await expect(page.getByTestId("login-screen")).toBeVisible();
    await expect(page.getByTestId("google-login-button")).toHaveCount(0);

    await page.getByTestId("login-email").fill("e2e-regente@coral.local");
    await page.getByTestId("pin-input").fill("123456");
    await page.getByTestId("pin-submit").click();

    await expect(page).toHaveURL(/\/$/);
    expect(state.apiRequests).toContain("POST /api/auth/login");
  });

  test("UC-05: /gerenciar/membros protects last conductor, adds, promotes, and removes via ConfirmDialogHost", async ({
    page,
  }, testInfo) => {
    const state = createState({
      authenticated: true,
      role: "conductor",
      mode: "conductor",
    });
    let nativeDialogOpened = false;
    page.on("dialog", async (dialog) => {
      nativeDialogOpened = true;
      await dialog.dismiss();
    });

    await setupRoutes(page, state);
    await page.goto("/gerenciar/membros");

    await expect(page.getByTestId("members-page")).toBeVisible();
    await expect(page.getByTestId("member-row-e2e-bootstrap")).toBeVisible();
    await expect(page.getByTestId("member-bootstrap-e2e-bootstrap")).toBeVisible();
    await expect(page.getByTestId("member-role-e2e-bootstrap")).toBeDisabled();
    await expect(page.getByTestId("member-remove-e2e-bootstrap")).toBeDisabled();

    // Add ana@gmail.com as chorister.
    await page.getByTestId("member-email-input").fill("ana@gmail.com");
    await page.getByTestId("member-role-select").selectOption("chorister");
    await page.getByTestId("member-add-submit").click();

    const anaRow = page.getByTestId("member-row-e2e-m-2");
    await expect(anaRow).toBeVisible();
    await expect(anaRow).toContainText("ana@gmail.com");
    await expect(page.getByTestId("member-role-e2e-m-2")).toHaveValue("chorister");

    // Promote ana@gmail.com to conductor.
    await page.getByTestId("member-role-e2e-m-2").selectOption("conductor");
    await expect(page.getByTestId("member-role-e2e-m-2")).toHaveValue("conductor");
    await attachScreenshot(page, testInfo, `uc05-members-${testInfo.project.name}`);

    // Remove ana@gmail.com using ConfirmDialogHost modal (never window.confirm).
    await page.getByTestId("member-remove-e2e-m-2").click();
    await expect(page.getByTestId("confirm-dialog")).toBeVisible();
    await page.getByTestId("confirm-dialog-confirm").click();

    await expect(anaRow).toHaveCount(0);
    expect(nativeDialogOpened).toBe(false);

    // Bootstrap conductor remains protected.
    await expect(page.getByTestId("member-role-e2e-bootstrap")).toBeDisabled();
    await expect(page.getByTestId("member-remove-e2e-bootstrap")).toBeDisabled();

    // Verify GET /api/members was fetched fresh (no stale client cache after mutations).
    const membersGets = state.apiRequests.filter((r) => r === "GET /api/members");
    expect(membersGets.length).toBeGreaterThanOrEqual(4);
  });
});
