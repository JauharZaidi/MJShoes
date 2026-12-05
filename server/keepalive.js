import logger from './logger.js';

// Render's free plan puts a web service to sleep after 15 minutes without
// inbound traffic, and the next visitor then waits ~1 min for a cold start.
// Pinging our own public URL every 10 minutes counts as traffic and keeps it
// awake. Render sets RENDER_EXTERNAL_URL itself; KEEPALIVE_URL overrides it.
// Off unless one of them is set, so local and emulator runs never ping.
const PING_INTERVAL_MS = 10 * 60 * 1000; // 10 mins

export function startKeepAlive() {
  const baseUrl = process.env.KEEPALIVE_URL || process.env.RENDER_EXTERNAL_URL;
  if (!baseUrl) return;

  const url = baseUrl.replace(/\/+$/, '') + '/api/health';
  logger.info(`Keep-alive enabled: pinging ${url} every ${PING_INTERVAL_MS / 60000} mins.`);

  setInterval(async () => {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) logger.warn(`Keep-alive: ${url} returned ${res.status}`);
    } catch (err) {
      logger.warn(`Keep-alive: ping to ${url} failed: ${err.message}`);
    }
  }, PING_INTERVAL_MS).unref();
}
