/**
 * Runs the E2E suite in parallel against a disposable MongoDB (Testcontainers).
 *
 * One mongo:7 container for the run. Each Playwright worker gets its own
 * database and its own `next start` process (see playwright.config.ts).
 *
 *   E2E_WORKERS=4      number of workers (default 4)
 *   E2E_SKIP_BUILD=1   reuse the existing .next build
 *
 * Extra arguments go to `playwright test`.
 */
import { MongoDBContainer } from "@testcontainers/mongodb";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const nextBin = require.resolve("next/dist/bin/next");
const playwrightBin = path.join(
  path.dirname(require.resolve("@playwright/test/package.json")),
  "cli.js",
);

process.env.NEXT_DIST_DIR = ".next-e2e";

const workers = Number(process.env.E2E_WORKERS ?? 4);
if (!Number.isInteger(workers) || workers < 1) {
  throw new Error("E2E_WORKERS must be a positive integer");
}
const basePort = Number(process.env.E2E_BASE_PORT ?? 3061);
const storageRoot = mkdtempSync(path.join(tmpdir(), "choirmember-e2e-"));
const children = [];
let container;

function run(args, env = process.env, stdio = "inherit") {
  const child = spawn(process.execPath, args, { env, stdio });
  children.push(child);
  return child;
}

const exitCodeOf = (child) =>
  new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code) => resolve(code ?? 1));
  });

function assertPortFree(port) {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", () => reject(new Error(`Port ${port} is already in use`)));
    probe.listen(port, "127.0.0.1", () => probe.close(resolve));
  });
}

async function waitForServer(child, port) {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`next start on ${port} exited early`);
    try {
      await fetch(`http://localhost:${port}/`);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  throw new Error(`next start on ${port} did not answer within 120 s`);
}

let cleaning = false;
async function cleanup() {
  if (cleaning) return;
  cleaning = true;
  for (const child of children) if (child.exitCode === null) child.kill();
  await container?.stop().catch(() => undefined);
  rmSync(storageRoot, { recursive: true, force: true });
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => cleanup().finally(() => process.exit(130)));
}

let exitCode = 1;
try {
  for (let i = 0; i < workers; i++) await assertPortFree(basePort + i);

  if (!process.env.E2E_SKIP_BUILD) {
    // next build points next-env.d.ts at its distDir; put the file back afterwards.
    const nextEnv = readFileSync("next-env.d.ts");
    const code = await exitCodeOf(run([nextBin, "build"])).finally(() =>
      writeFileSync("next-env.d.ts", nextEnv),
    );
    if (code !== 0) throw new Error(`next build failed with exit code ${code}`);
  }

  container = await new MongoDBContainer("mongo:7").start();
  const mongoHost = `${container.getHost()}:${container.getMappedPort(27017)}`;
  console.log(`[e2e] MongoDB container on ${mongoHost}, ${workers} worker(s)`);

  const servers = Array.from({ length: workers }, (_, i) => {
    const database = `choirmember_e2e_w${i}`;
    const child = run(
      [nextBin, "start", "-p", String(basePort + i)],
      {
        ...process.env,
        MONGODB_URI: `mongodb://${mongoHost}/${database}?directConnection=true`,
        MONGODB_DB_NAME: database,
        REGENTE_EMAIL: "regente@teste.local",
        REGENTE_PIN: "123456",
        SESSION_SECRET: "test-session-secret-with-at-least-32-chars",
        STORAGE_DRIVER: "local",
        LOCAL_STORAGE_DIR: path.join(storageRoot, `w${i}`),
      },
      ["ignore", "ignore", "inherit"],
    );
    return waitForServer(child, basePort + i);
  });
  await Promise.all(servers);

  exitCode = await exitCodeOf(
    run([playwrightBin, "test", ...process.argv.slice(2)], {
      ...process.env,
      E2E_MONGO_HOST: mongoHost,
      E2E_BASE_PORT: String(basePort),
      E2E_WORKERS: String(workers),
      REGENTE_EMAIL: "regente@teste.local",
      REGENTE_PIN: "123456",
    }),
  );
} catch (error) {
  console.error(`[e2e] ${error instanceof Error ? error.message : error}`);
} finally {
  await cleanup();
}
process.exit(exitCode);
