// public/data/bis/*.json → 저장소 업로드 (운영: STORAGE=worker)
//   STORAGE=worker node --env-file-if-exists=.env.local collector/bis/upload-bis.mjs
import fs from "node:fs";
import path from "node:path";
import { CACHE, createStorage } from "../lib/storage.mjs";

const store = await createStorage(process.env);
const dir = path.resolve("public/data/bis");
for (const f of fs.readdirSync(dir).filter((x) => /^\d+\.json$/.test(x))) {
  await store.putJSON(`bis/${f}`, JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")), { cacheControl: CACHE.static });
  console.log(`bis/${f} 업로드 → ${store.root}`);
}
