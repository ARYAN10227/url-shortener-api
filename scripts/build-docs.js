// The docs page needs the OpenAPI spec (read from comments in the source files) and the Swagger UI
// files (in node_modules). This writes both to one file that Vercel ships with the app.
import { rm, writeFile } from "node:fs/promises";

const target = new URL("../src/config/docs.generated.json", import.meta.url);
await rm(target, { force: true }); // otherwise an old copy would be read back in

const { swaggerSpec, docsFiles } = await import("../src/config/swagger.js");
const routes = Object.keys(swaggerSpec.paths ?? {}).length;
if (routes === 0) throw new Error("The OpenAPI spec has no paths, so the docs page would be empty.");

const files = Object.fromEntries(Object.entries(docsFiles).map(([name, data]) => [name, data.toString("base64")]));
await writeFile(target, JSON.stringify({ spec: swaggerSpec, files }));
console.log(`Docs ready: ${routes} paths, ${Object.keys(files).length} files`);
