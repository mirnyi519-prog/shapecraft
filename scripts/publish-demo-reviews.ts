import { loadProjectEnv } from "./load-env";

loadProjectEnv();

async function main() {
  const base =
    process.env.WORLD_PUBLISH_URL?.replace(/\/api\/world\/import\/?$/, "") ||
    "https://shapecraft.ru";
  const secret = process.env.WORLD_IMPORT_SECRET?.trim();
  if (!secret) {
    throw new Error("Нужен WORLD_IMPORT_SECRET в .env");
  }

  const url = `${base.replace(/\/$/, "")}/api/reviews/seed-demo`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    // false: только пересчитать даты уже залитых демо (после правок stamp).
    body: JSON.stringify({ force: false }),
  });
  const data = await response.json().catch(() => null);
  console.log(response.status, JSON.stringify(data, null, 2));
  if (!response.ok) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
