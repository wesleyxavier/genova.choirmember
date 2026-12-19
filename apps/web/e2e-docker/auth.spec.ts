import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";

const CONDUCTOR = { email: "regente@teste.local", pin: "123456" };
const CHORISTER = { email: "coralistaipb@gmail.com", pin: "123456" };
const COOKIE = "coral_session";
const ORIGIN = process.env.E2E_BASE_URL ?? "http://localhost:3001";

// Browsers always send Origin on POST; the API rejects POST without a valid one.
function post(
  ctx: APIRequestContext,
  url: string,
  opts: { data?: unknown; headers?: Record<string, string> } = {},
) {
  return ctx.post(url, { ...opts, headers: { Origin: ORIGIN, ...(opts.headers ?? {}) } });
}

function loginBody(
  creds: { email: string; pin: string },
  overrides: Record<string, unknown> = {},
) {
  return {
    email: creds.email,
    pin: creds.pin,
    client_mode: "web",
    device_id: randomUUID(),
    ...overrides,
  };
}

async function sessionStatus(request: APIRequestContext) {
  return (await request.get("/api/auth/session")).status();
}

test.describe("static delivery and config", () => {
  test("serves /config.json from runtime env", async ({ request }) => {
    const res = await request.get("/config.json");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty("defaultCoralSlug");
    expect(body).not.toHaveProperty("sessionSecret");
    expect(JSON.stringify(body)).not.toMatch(/secret|mongodb/i);
  });

  test("serves security headers", async ({ request }) => {
    const res = await request.get("/");
    expect(res.status()).toBe(200);
    expect(res.headers()["x-content-type-options"]).toBe("nosniff");
    expect(res.headers()["x-frame-options"]).toBe("DENY");
    expect(res.headers()["content-security-policy"]).toContain("'wasm-unsafe-eval'");
  });

  test("falls back to the SPA for unknown client routes", async ({ request }) => {
    const res = await request.get("/some/client/route");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/html");
  });

  test("unknown /api route does not return the SPA html", async ({ request }) => {
    const res = await request.get("/api/does-not-exist");
    expect(res.headers()["content-type"] ?? "").not.toContain("text/html");
  });
});

test.describe("login API", () => {
  test("conductor logs in, gets an HttpOnly coral_session cookie and a valid session", async ({
    request,
  }) => {
    const res = await post(request, "/api/auth/login", { data: loginBody(CONDUCTOR) });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.authenticated).toBe(true);
    expect(body.role).toBe("conductor");

    const setCookie = res.headers()["set-cookie"] ?? "";
    expect(setCookie).toContain(`${COOKIE}=`);
    expect(setCookie.toLowerCase()).toContain("httponly");
    expect(setCookie.toLowerCase()).toContain("samesite");

    expect(await sessionStatus(request)).toBe(200);
  });

  test("chorister logs in with the chorister role", async ({ request }) => {
    const res = await post(request, "/api/auth/login", { data: loginBody(CHORISTER) });
    expect(res.status()).toBe(200);
    expect((await res.json()).role).toBe("chorister");
  });

  test("wrong password returns 401 and no session cookie", async ({ request }) => {
    const email = `wrong-${randomUUID()}@example.test`;
    const res = await post(request, "/api/auth/login", {
      data: loginBody({ email, pin: "nope" }),
    });
    expect(res.status()).toBe(401);
    expect(res.headers()["set-cookie"] ?? "").not.toContain(`${COOKIE}=`);
    expect(await sessionStatus(request)).toBe(401);
  });

  test("session without cookie returns 401", async ({ request }) => {
    expect(await sessionStatus(request)).toBe(401);
  });

  test("logout is 204, repeatable, and ends the session", async ({ request }) => {
    await post(request, "/api/auth/login", { data: loginBody(CONDUCTOR) });
    expect(await sessionStatus(request)).toBe(200);
    expect((await post(request, "/api/auth/logout")).status()).toBe(204);
    expect(await sessionStatus(request)).toBe(401);
    expect((await post(request, "/api/auth/logout")).status()).toBe(204);
  });

  test("one session per device: a new login on the same device_id replaces the old one", async ({
    playwright,
    baseURL,
  }) => {
    const deviceId = randomUUID();
    const first = await playwright.request.newContext({ baseURL });
    const second = await playwright.request.newContext({ baseURL });
    try {
      await post(first, "/api/auth/login", {
        data: loginBody(CONDUCTOR, { device_id: deviceId }),
      });
      expect(await sessionStatus(first)).toBe(200);
      await post(second, "/api/auth/login", {
        data: loginBody(CONDUCTOR, { device_id: deviceId }),
      });
      expect(await sessionStatus(second)).toBe(200);
      expect(await sessionStatus(first)).toBe(401);
    } finally {
      await first.dispose();
      await second.dispose();
    }
  });

  test("different devices on the same account coexist", async ({ playwright, baseURL }) => {
    const a = await playwright.request.newContext({ baseURL });
    const b = await playwright.request.newContext({ baseURL });
    try {
      await post(a, "/api/auth/login", { data: loginBody(CONDUCTOR) });
      await post(b, "/api/auth/login", { data: loginBody(CONDUCTOR) });
      expect(await sessionStatus(a)).toBe(200);
      expect(await sessionStatus(b)).toBe(200);
    } finally {
      await a.dispose();
      await b.dispose();
    }
  });
});

test.describe("attacks", () => {
  test("rejects NoSQL operator injection in the password with 400", async ({ request }) => {
    const res = await post(request, "/api/auth/login", {
      data: { ...loginBody(CONDUCTOR), pin: { $ne: "" } },
    });
    expect(res.status()).toBe(400);
  });

  test("rejects unknown fields in the login body", async ({ request }) => {
    const res = await post(request, "/api/auth/login", {
      data: { ...loginBody(CONDUCTOR), role: "conductor" },
    });
    expect(res.status()).toBe(400);
  });

  test("rejects a state-changing request from a foreign Origin", async ({ request }) => {
    const res = await post(request, "/api/auth/login", {
      data: loginBody(CONDUCTOR),
      headers: { Origin: "https://evil.example" },
    });
    expect(res.status()).toBe(403);
  });

  test("does not answer CORS preflight for a foreign origin (empty allowlist)", async ({
    request,
  }) => {
    const res = await request.fetch("/api/auth/login", {
      method: "OPTIONS",
      headers: {
        Origin: "https://evil.example",
        "Access-Control-Request-Method": "POST",
      },
    });
    expect(res.headers()["access-control-allow-origin"]).toBeUndefined();
  });

  test("blocks the (IP, e-mail) pair after 5 failures with 429 and Retry-After", async ({
    request,
  }) => {
    const email = `brute-${randomUUID()}@example.test`;
    let last = 0;
    let retryAfter: string | undefined;
    for (let i = 0; i < 6; i++) {
      const res = await post(request, "/api/auth/login", {
        data: loginBody({ email, pin: `bad-${i}` }),
      });
      last = res.status();
      retryAfter = res.headers()["retry-after"];
    }
    expect(last).toBe(429);
    expect(retryAfter).toBeDefined();
  });
});

test.describe("login screen", () => {
  test("conductor logs in through the form and leaves /entrar", async ({ page }) => {
    await page.goto("/entrar");
    await expect(page.getByTestId("login-screen")).toBeVisible();
    await page.getByTestId("login-email").fill(CONDUCTOR.email);
    await page.getByTestId("pin-input").fill(CONDUCTOR.pin);
    await page.getByTestId("pin-submit").click();
    await expect(page).not.toHaveURL(/\/entrar/);
    const cookies = await page.context().cookies();
    const session = cookies.find((c) => c.name === COOKIE);
    expect(session?.httpOnly).toBe(true);
  });

  test("password label reads Senha and wrong credentials show an error", async ({ page }) => {
    await page.goto("/entrar");
    await expect(page.getByLabel("Senha")).toBeVisible();
    await page.getByTestId("login-email").fill(`ui-${randomUUID()}@example.test`);
    await page.getByTestId("pin-input").fill("wrong-password");
    await page.getByTestId("pin-submit").click();
    await expect(page.getByTestId("pin-error-message")).toBeVisible();
    await expect(page).toHaveURL(/\/entrar/);
  });

  test("shows the expired-session notice on /entrar?expired=1", async ({ page }) => {
    await page.goto("/entrar?expired=1");
    await expect(page.getByTestId("session-expired-notice")).toBeVisible();
  });

  test("no session on a protected route redirects to /entrar", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/entrar/);
  });

  test("login screen has no horizontal overflow", async ({ page }) => {
    await page.goto("/entrar");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});
