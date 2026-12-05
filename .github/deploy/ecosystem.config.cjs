const root = `${process.env.HOME}/echocv`;

module.exports = {
  apps: [
    {
      name: "echocv",
      cwd: `${root}/current/apps/web`,
      script: "server.js",
      node_args: `--env-file=${root}/shared/.env`,
      env: { NODE_ENV: "production", HOSTNAME: "127.0.0.1", PORT: "3000", APP_ORIGIN: "https://echocv.ked.my.id" },
      max_memory_restart: "600M",
    },
  ],
};
