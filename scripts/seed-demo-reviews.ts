import { loadProjectEnv } from "./load-env";

loadProjectEnv();

async function main() {
  const { seedDemoReviews } = await import("../src/lib/seed-demo-reviews");
  const force = process.argv.includes("--force");
  const result = await seedDemoReviews({ force });
  console.log(JSON.stringify(result, null, 2));
  if (result.missing.length) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
