/**
 * Manually import the private wuwa-knowledge RAG bundle into the app.
 *
 *   node scripts/import-kb-bundle.mjs <path-to-wuwa-knowledge-repo>
 *
 * Reads dist/rag/chunks.jsonl + chunks.meta.json from the KB repo and writes
 * src/data/seed/kb-chunks.generated.json. This is a build-time/manual step —
 * the app never fetches catalog knowledge at runtime.
 */
import { createHash } from "node:crypto";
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

const metaPath = resolve(ragDir, "chunks.meta.json");
const jsonlPath = resolve(ragDir, "chunks.jsonl");
const meta = JSON.parse(readFileSync(metaPath, "utf8"));
const jsonlRaw = readFileSync(jsonlPath);
const sha256 = createHash("sha256").update(jsonlRaw).digest("hex");

const requiredMeta = ["chunk_count", "sha256", "tracked_game_version"];
for (const key of requiredMeta) {
  if (!(key in meta)) {
    console.error(`Missing required meta field: ${key}`);
    process.exit(1);
  }
}

if (typeof meta.sha256 === "string" && meta.sha256 !== sha256) {
  console.error(`sha256 mismatch: meta=${meta.sha256}, actual=${sha256}`);
  process.exit(1);
}

const chunks = jsonlRaw
  .toString("utf8")
  .split(/\r?\n/)
  .filter((line) => line.trim())
  .map((line) => JSON.parse(line));

if (meta.chunk_count !== chunks.length) {
  console.error(`Chunk count mismatch: meta=${meta.chunk_count}, file=${chunks.length}`);
  process.exit(1);
}

const requiredChunkFields = ["chunk_id", "type", "title", "text", "fact_class", "record_status", "last_verified_version", "source_ids", "related", "introduced_in", "path", "kind"];
for (const [i, chunk] of chunks.entries()) {
  for (const key of requiredChunkFields) {
    if (!(key in chunk)) {
      console.error(`Chunk ${i} missing required field: ${key}`);
      process.exit(1);
    }
  }
}

const target = resolve(appRoot, "src/data/seed/kb-chunks.generated.json");
const payload = `${JSON.stringify({ meta, chunks }, null, 2)}\n`;
writeFileSync(target, payload, "utf8");

console.log(`Imported ${chunks.length} chunks (v${meta.tracked_game_version}) -> ${target}`);
console.log(`Bundle sha256: ${meta.sha256}`);
