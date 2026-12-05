import { createApp } from "./app.js";
import { env } from "./config/env.js";

const app = createApp();

app.listen(env.port, () => {
  console.log(`\n  FixDesk API is ready 🚀`);
  console.log(`  ➜ API      : ${env.baseUrl}/api/v1`);
  console.log(`  ➜ Swagger  : ${env.baseUrl}/docs`);
  console.log(`  ➜ OpenAPI  : ${env.baseUrl}/docs/openapi.json`);
  if (env.simulateDelayMs || env.simulateErrorRate) {
    console.log(
      `  ⚠ Chaos mode: delay ${env.simulateDelayMs}ms, error rate ${env.simulateErrorRate * 100}%`,
    );
  }
  console.log("");
});
