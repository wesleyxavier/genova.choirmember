// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  PIN_RATE_LIMIT_KEY,
  REGENTE_SESSION_COOKIE_NAME,
  resetInMemoryRateLimitStore,
} from "@/server/auth/regente";
import { POST as loginPost } from "./route";
import { GET as sessionGet } from "../session/route";
import { POST as modePost } from "../mode/route";
import { POST as logoutPost } from "../logout/route";

const TEST_SECRET = "test-session-secret-with-at-least-32-characters";

describe("auth routes (/api/auth/login, session, mode, logout)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.REGENTE_EMAIL = "regente@coral.local";
    process.env.REGENTE_PIN = "123456";
    process.env.SESSION_SECRET = TEST_SECRET;
    resetInMemoryRateLimitStore();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("logs in with matching email (case-insensitive) and PIN, sets cookie, reads session, switches mode, and logs out", async () => {
    const req = new NextRequest("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "  REGENTE@coral.local ", pin: "123456" }),
    });
    const loginRes = await loginPost(req);
    expect(loginRes.status).toBe(200);
    const loginBody = await loginRes.json();
    expect(loginBody).toEqual({
      authenticated: true,
      role: "conductor",
      mode: "conductor",
    });

    const setCookie = loginRes.headers.get("set-cookie");
    expect(setCookie).toContain(REGENTE_SESSION_COOKIE_NAME);
    const cookieHeader = setCookie!.split(";")[0];

    const sessionRes = await sessionGet(
      new NextRequest("http://localhost/api/auth/session", {
        headers: { cookie: cookieHeader },
      })
    );
    expect(sessionRes.status).toBe(200);
    expect(await sessionRes.json()).toEqual({
      authenticated: true,
      role: "conductor",
      mode: "conductor",
    });

    const modeRes = await modePost(
      new NextRequest("http://localhost/api/auth/mode", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: cookieHeader,
        },
        body: JSON.stringify({ mode: "chorister" }),
      })
    );
    expect(modeRes.status).toBe(200);
    expect(await modeRes.json()).toEqual({
      authenticated: true,
      role: "conductor",
      mode: "chorister",
    });

    const logoutRes = await logoutPost(
      new NextRequest("http://localhost/api/auth/logout", {
        method: "POST",
        headers: { cookie: cookieHeader },
      })
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get("set-cookie")).toContain(`${REGENTE_SESSION_COOKIE_NAME}=`);
  });

  it("rejects invalid email/PIN and rate limits using Fly-Client-IP while ignoring X-Forwarded-For", async () => {
    for (let i = 0; i < 5; i++) {
      const res = await loginPost(
        new NextRequest("http://localhost/api/auth/login", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-forwarded-for": `10.0.0.${i}`,
            "fly-client-ip": "203.0.113.10",
          },
          body: JSON.stringify({ email: "regente@coral.local", pin: "wrong" }),
        })
      );
      expect(res.status).toBe(i < 4 ? 401 : 429);
    }

    // Even with a spoofed X-Forwarded-For on the same Fly-Client-IP, it remains blocked
    const blocked = await loginPost(
      new NextRequest("http://localhost/api/auth/login", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "198.51.100.99",
          "fly-client-ip": "203.0.113.10",
        },
        body: JSON.stringify({ email: "regente@coral.local", pin: "123456" }),
      })
    );
    expect(blocked.status).toBe(429);
    expect(PIN_RATE_LIMIT_KEY).toBe("regente-pin");
  });
});
