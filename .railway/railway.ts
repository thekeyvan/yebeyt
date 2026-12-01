// WARNING: never run `railway config apply` with this file. `railway config plan` would delete the services' variables (the CLI ignores
// `variables: { managed: false }`), and some of them are secrets that exist only in Railway. Use `plan` to read, nothing else.
import { defineRailway, group, image, postgres, project, service, volume } from "railway/iac";

export default defineRailway(() => {
  const PostgresExvV = postgres("Postgres-ExvV", { region: "europe-west4-drams3a" });
  PostgresExvV.deploy = { multiRegionConfig: { "europe-west4-drams3a": { numReplicas: 1 } } };
  PostgresExvV.networking = { privateNetworkEndpoint: "postgres-exvv" };
  const postgresVolume1kOn = volume("postgres-volume-1kOn", { alerts: { usage: { "100": {}, "80": {}, "95": {} } }, allowOnlineResize: true, region: "europe-west4-drams3a", sizeMB: 5000 });
  // The visit counter of the website (Umami): its own Postgres and Valkey, apart from the app's database. The site reaches it over the private
  // network (UMAMI_URL on `web`); the dashboard is on its Railway address only.
  const Postgres = postgres("Postgres", { region: "europe-west4-drams3a" });
  Postgres.networking = { privateNetworkEndpoint: "postgres", tcpProxies: { "5432": {} } };
  const postgresVolume = volume("postgres-volume", { alerts: { usage: { "100": {}, "80": {}, "95": {} } }, allowOnlineResize: true, region: "europe-west4-drams3a", sizeMB: 5000 });
  const valkeyVolume = volume("valkey-volume", { alerts: { usage: { "100": {}, "80": {}, "95": {} } }, allowOnlineResize: true, region: "europe-west4-drams3a", sizeMB: 5000 });
  const Valkey = service("Valkey", {
    source: image("valkey/valkey:latest"),
    start: "/bin/sh -c \"exec docker-entrypoint.sh valkey-server --port ${VALKEY_PORT} --requirepass ${VALKEY_PASSWORD}\"",
    replicas: { "europe-west4-drams3a": 1 },
    networking: { privateNetworkEndpoint: "valkey", tcpProxies: { "6379": {} } },
    volumeMounts: { "/data": valkeyVolume },
  });
  const umami = service("umami", {
    source: image("umamisoftware/umami:postgresql-latest"),
    healthcheck: "/api/heartbeat",
    replicas: { "europe-west4-drams3a": 1 },
  });
  const Umami = group("Umami", [umami, Postgres, Valkey]);

  const server = service("server", {
    source: { repo: "thekeyvan/yebeyt", branch: "main" },
    build: { buildEnvironment: "V3", builder: "DOCKERFILE", dockerfilePath: "apps/server/Dockerfile", watchPatterns: ["apps/server/**", "packages/**", "apps/ios/Yebeyt/Resources/Data/games.json", "apps/ios/Yebeyt/Resources/Data/library.json", "apps/ios/Yebeyt/Resources/Data/poets.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", "package.json"] },
    healthcheckPath: "/health",
    healthcheckTimeout: 60,
    replicas: { "europe-west4-drams3a": 1 },
    domains: ["api.yebeyt.com"],
  });

  const web = service("web", {
    source: { repo: "thekeyvan/yebeyt", branch: "main" },
    build: { buildEnvironment: "V3", builder: "DOCKERFILE", dockerfilePath: "apps/web/Dockerfile", watchPatterns: ["apps/web/**", "packages/tokens/**", "packages/avatar/**", "assets/fonts/**", "apps/ios/Yebeyt/Resources/Data/**", "tools/ganjoor/intros.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", "package.json"] },
    healthcheckPath: "/",
    healthcheckTimeout: 60,
    replicas: { "europe-west4-drams3a": 1 },
    // www.yebeyt.com is sent to the apex by the app's own proxy (apps/web/proxy.ts).
    domains: ["yebeyt.com", "www.yebeyt.com"],
  });

  const webapp = service("webapp", {
    source: { repo: "thekeyvan/yebeyt", branch: "main" },
    build: { buildEnvironment: "V3", builder: "DOCKERFILE", dockerfilePath: "apps/webapp/Dockerfile", watchPatterns: ["apps/webapp/**", "packages/tokens/**", "packages/avatar/**", "assets/fonts/**", "apps/ios/Yebeyt/Resources/Data/**", "pnpm-lock.yaml", "pnpm-workspace.yaml", "package.json"] },
    healthcheckPath: "/",
    healthcheckTimeout: 60,
    replicas: { "europe-west4-drams3a": 1 },
    domains: ["app.yebeyt.com"],
  });

  return project("yebeyt", {
    variables: { managed: false },
    resources: [PostgresExvV, server, web, webapp, postgresVolume1kOn, postgresVolume, valkeyVolume, Umami],
  });
});
