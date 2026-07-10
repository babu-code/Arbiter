import EmbeddedPostgres from "embedded-postgres";
import { fileURLToPath } from "url";
import path from "path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "..", ".pgdata");

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: "postgres",
  password: "postgres",
  port: 5432,
  persistent: true,
});

try {
  await pg.initialise();
  await pg.start();

  try {
    await pg.createDatabase("app_db");
    console.log("Created database app_db");
  } catch {
    console.log("Database app_db already exists");
  }

  console.log("PostgreSQL running at postgresql://postgres:postgres@127.0.0.1:5432/app_db");
  console.log("Press Ctrl+C to stop");

  process.on("SIGINT", async () => {
    await pg.stop();
    process.exit(0);
  });
  process.on("SIGTERM", async () => {
    await pg.stop();
    process.exit(0);
  });

  await new Promise(() => {});
} catch (error) {
  console.error("Failed to start PostgreSQL:", error);
  process.exit(1);
}
