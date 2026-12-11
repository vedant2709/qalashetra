/**
 * Error monitoring via Sentry. Follows the project's "only wire up when keys
 * exist" pattern: without SENTRY_DSN this is a no-op, so local/dev and anyone
 * without a Sentry account runs exactly as before.
 *
 * We keep it to error capture only (no performance tracing) to stay simple and
 * within the free tier. Import this FIRST in server.js so init runs before
 * anything can throw.
 *
 *   SENTRY_DSN   from sentry.io → your project → Client Keys (DSN)
 */
import * as Sentry from "@sentry/node";

const dsn = process.env.SENTRY_DSN;
export const isSentryOn = Boolean(dsn);

if (isSentryOn) {
    Sentry.init({
        dsn,
        environment: process.env.NODE_ENV || "development",
        tracesSampleRate: 0, // errors only — no perf traces
    });
    console.log("🛰️  Sentry error monitoring enabled");
}

// Send an error to Sentry (no-op when not configured).
export const captureError = (err, context) => {
    if (isSentryOn) Sentry.captureException(err, context ? { extra: context } : undefined);
};

export default Sentry;
