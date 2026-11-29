/**
 * Manually import the private wuwa-knowledge RAG bundle into the app.
 *
 *   node scripts/import-kb-bundle.mjs <path-to-wuwa-knowledge-repo>
 *
 * Reads dist/rag/chunks.jsonl + chunks.meta.json from the KB repo and writes
 * src/data/seed/kb-chunks.generated.json. This is a build-time/manual step —
 * the app never fetches catalog knowledge at runtime.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const kbRepo = process.argv[2];
if (!kbRepo) {
  console.error("Usage: node scripts/import-kb-bundle.mjs <path-to-wuwa-knowledge-repo>");
  process.exit(1);
}

const appRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const ragDir = resolve(kbRepo, "dist/rag");

const meta = JSON.parse(readFileSync(resolve(ragDir, "chunks.meta.json"), "utf8"));
const chunks = readFileSync(resolve(ragDir, "chunks.jsonl"), "utf8")
  .split(/\r?\n/)
  .filter((line) => line.trim())
  .map((line) => JSON.parse(line));

if (meta.chunk_count !== chunks.length) {
  console.error(`Chunk count mismatch: meta=${meta.chunk_count}, file=${chunks.length}`);
  process.exit(1);
}

const target = resolve(appRoot, "src/data/seed/kb-chunks.generated.json");
const payload = `${JSON.stringify({ meta, chunks }, null, 2)}\n`;
writeFileSync(target, payload, "utf8");

console.log(`Imported ${chunks.length} chunks (v${meta.tracked_game_version}) -> ${target}`);
console.log(`Bundle sha256: ${meta.sha256}`);
