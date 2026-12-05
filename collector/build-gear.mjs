// gear.json 만 다시 만들기 (Blizzard 요청 없음) — 첫 배포 시드 / 로컬 테스트용
//   node --env-file-if-exists=.env.local collector/build-gear.mjs         (STORAGE 기본 local → public/data)
import { buildGear } from "./lib/gear.mjs";
import { CACHE, createStorage } from "./lib/storage.mjs";

const store = await createStorage(process.env);
const index = await store.getJSON("index.json");
if (!index) throw new Error("index.json 없음 — 먼저 수집기를 실행하세요");
const ids = index.members.filter((m) => m.has).map((m) => m.id);
const gear = await buildGear(store, ids, new Map(), index.collectedAt, { log: console.log });
await store.putJSON("gear.json", gear, { cacheControl: CACHE.data });
console.log(`gear.json 저장 — ${gear.rows.length}명 · ${JSON.stringify(gear).length}바이트 · ${store.root}`);
