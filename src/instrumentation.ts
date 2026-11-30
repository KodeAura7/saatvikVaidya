import type { Instrumentation } from "next";

/**
 * Runs once when the server starts. On a server it refuses to start with
 * settings that would break sign-in or mix test and live data
 * (src/server/site-check.ts), and logs a plain reason when the database
 * isn't ready (src/server/health.ts). Not during `next build`.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { assertSiteSettings } = await import("@/server/site-check");
  assertSiteSettings();
  // A database that isn't ready makes every page fail with a bare 500, so
  // say why in the server log (Hostinger's runtime log). Log only: the site
  // still starts, and /api/health shows the same answer.
  if (process.env.NODE_ENV !== "production") return;
  try {
    const [{ databaseHealth }, { healthProblem }] = await Promise.all([
      import("@/server/health-db"),
      import("@/server/health"),
    ]);
    const problem = healthProblem(await databaseHealth());
    if (problem) console.error(`[health] ${problem}`);
  } catch (error) {
    console.error("[health] The database check could not run.", error);
  }
}

/**
 * Records every unhandled server error (route handlers, server actions,
 * server components) in the error log. Runs only in the Node server; the
 * logger itself never throws.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { recordServerError } = await import("@/server/errors/server");
  await recordServerError(error, request, context);
};
