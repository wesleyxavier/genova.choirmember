import { expect, test, type Page, type Route, type TestInfo } from "@playwright/test";

/**
 * social-login-appwrite: UC-01 to UC-05, with Appwrite and `/api/**` answered by `page.route`
 * (no backend, no database, no external network).
 * Run: `npx playwright test e2e/social-login-and-members.spec.ts`
 * All data uses the `e2e-` prefix.
 */

type Json = Record<string, unknown>;

const APPWRITE_ENDPOINT = "https://appwrite.e2e.test/v1";
const APPWRITE_PROJECT_ID = "e2e-project";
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
  appwriteRequests: string[];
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
    appwriteRequests: [],
    ...overrides,
  };
}

function corsHeaders(route: Route): Record<string, string> {
  const origin = route.request().headers()["origin"] ?? "*";
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-credentials": "true",
    "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "access-control-allow-headers": "*",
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
            endpoint: APPWRITE_ENDPOINT,
            projectId: APPWRITE_PROJECT_ID,
          }
        : {
            enabled: false,
            endpoint: null,
            projectId: null,
          },
    })
  );

  await page.route(`${APPWRITE_ENDPOINT}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = corsHeaders(route);

    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers });
    }

    const path = url.pathname.replace(/^\/v1/, "");
    state.appwriteRequests.push(`${request.method()} ${path}`);

    if (request.method() === "POST" && path === "/account/sessions/token") {
      return json(
        route,
        {
          $id: "e2e-appwrite-session",
          userId: "e2e-user-1",
          provider: "google",
        },
        201,
        headers
      );
    }

    if (request.method() === "POST" && path === "/account/jwts") {
      return json(route, { jwt: "e2e-mock-appwrite-jwt" }, 201, headers);
    }

    if (request.method() === "DELETE" && path === "/account/sessions/current") {
      return route.fulfill({ status: 204, headers });
    }

    return json(route, { message: "Not mocked" }, 404, headers);
  });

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

    if (request.method() === "POST" && path === "/api/auth/social") {
      if (state.socialPostStatus === 200 && state.socialPostBody.authenticated === true) {
        state.authenticated = true;
        state.role = (state.socialPostBody.role as "conductor" | "chorister") ?? "chorister";
        state.mode = (state.socialPostBody.mode as "conductor" | "chorister") ?? "chorister";
      }
      return json(route, state.socialPostBody, state.socialPostStatus);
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
}

async function attachScreenshot(page: Page, testInfo: TestInfo, name: string) {
  const path = testInfo.outputPath(`${name}.png`);
  await page.screenshot({ path, fullPage: true });
  await testInfo.attach(name, { path, contentType: "image/png" });
}

test.describe("social login (Appwrite) & members allowlist", () => {
  test("UC-01: shows Google button on /entrar, exchanges token on callback, strips query params and navigates to /", async ({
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

    await page.goto("/entrar/callback?tokenId=t1&secret=s1");

    await expect(page).toHaveURL(/\/$/);
    expect(page.url()).not.toContain("tokenId=");
    expect(page.url()).not.toContain("secret=");
    expect(state.appwriteRequests).toContain("POST /account/sessions/token");
    expect(state.appwriteRequests).toContain("POST /account/jwts");
    expect(state.appwriteRequests).toContain("DELETE /account/sessions/current");
    expect(state.apiRequests).toContain("POST /api/auth/social");
  });

  test("UC-02: /entrar/callback shows uninvited notice when API returns 403 MEMBER_NOT_ALLOWED", async ({
    page,
  }) => {
    const state = createState({
      socialPostStatus: 403,
      socialPostBody: {
        code: "MEMBER_NOT_ALLOWED",
        email: "visitante@gmail.com",
        error: "Member not allowed",
      },
    });
    await setupRoutes(page, state);

    await page.goto("/entrar/callback?tokenId=t1&secret=s1");

    const notice = page.getByTestId("social-access-notice");
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("visitante@gmail.com");
    await expect(notice).toContainText("Acesso não liberado");
    expect(page.url()).not.toContain("tokenId=");
    expect(page.url()).not.toContain("secret=");

    await page.getByTestId("social-back-to-login").click();
    await expect(page).toHaveURL(/\/entrar$/);
  });

  test("UC-03: /entrar/callback shows friendly unavailable message on 502", async ({ page }) => {
    const state = createState({
      socialPostStatus: 502,
      socialPostBody: {
        error: "Social authentication provider unavailable",
      },
    });
    await setupRoutes(page, state);

    await page.goto("/entrar/callback?tokenId=t1&secret=s1");

    const notice = page.getByTestId("social-access-notice");
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("indisponível");
    await expect(page.getByTestId("social-back-to-login")).toBeVisible();
    expect(page.url()).not.toContain("tokenId=");
    expect(page.url()).not.toContain("secret=");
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
