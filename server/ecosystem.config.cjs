/**
 * PM2 process definitions: `api` (HTTP) and `worker` (BullMQ), scaled independently.
 * Environment comes from real variables or `.env.production` next to this file.
 */
const common = {
  cwd: __dirname,
  exec_mode: "fork",
  instances: 1,
  watch: false,
  // No log_date_format: pino writes its own timestamp, and a prefix would break the JSON lines.
  env: { NODE_ENV: "production", TZ: "UTC" },
};

module.exports = {
  apps: [
    {
      ...common,
      name: "novelforge-api",
      script: "index.js",
      kill_timeout: 15000, // graceful shutdown: HTTP drain, Redis + DB close
      max_memory_restart: "512M",
    },
    {
      ...common,
      name: "novelforge-worker",
      script: "worker.js",
      kill_timeout: 60000, // let running jobs finish
      max_memory_restart: "1G", // Playwright needs more headroom
    },
  ],
};
