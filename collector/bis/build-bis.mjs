// BiS 순위(한국어 이름) → 아이템 ID. 이름표: 애드온 Names_koKR.lua, 부위 검증: Items.lua slot
import fs from "node:fs";
const [addonData, listFile, outFile] = process.argv.slice(2);
const names = new Map(); // 이름 → [id...]
for (const m of fs.readFileSync(addonData + "/Names_koKR.lua", "utf8").matchAll(/^\[(\d+)\]="((?:[^"\\]|\\.)*)"/gm)) {
  const n = m[2]; (names.get(n) ?? names.set(n, []).get(n)).push(+m[1]);
}
const slotOf = new Map();
for (const m of fs.readFileSync(addonData + "/Items.lua", "utf8").matchAll(/^\[(\d+)\]=\{name="[^"]*",quality=\d+,slot=(\d+)/gm)) slotOf.set(+m[1], +m[2]);
// 페이지 부위 → 키 + 허용 inventoryType
const SLOT = { 머리: ["HEAD", [1]], 목: ["NECK", [2]], 어깨: ["SHOULDER", [3]], 등: ["BACK", [16]], 가슴: ["CHEST", [5, 20]], 손목: ["WRIST", [9]], 손: ["HANDS", [10]], 허리: ["WAIST", [6]], 다리: ["LEGS", [7]], 발: ["FEET", [8]], 손가락: ["FINGER", [11]], 장신구: ["TRINKET", [12]], 주장비: ["MAIN_HAND", [13, 21]], 보조장비: ["OFF_HAND", [14, 22, 23]], 양손: ["TWO_HAND", [17]], 원거리: ["RANGED", [15, 25, 26]], 성물: ["RELIC", [28]] };
// 애드온 이름표에 없는 아이템 (Blizzard 아이템 검색으로 확인)
const MANUAL = { "다크문의 보주": 19426, "비전 숙련의 외투": 22330, "미늘벌레 가죽 장갑": 20716, "엔트로피 반지": 18543, "흑요석 구슬": 18316,
  "다크문의 아뮬렛": 19491, "흑요석 사슬 튜닉": 22191, "다크문 카드: 혼돈의 소용돌이": 19289, "다크문 카드: 푸른용": 19288, "성난불꽃 메달": 17111, "수정 장식 발덮개": 20710, "마력장 원반": 18168, "견고한 흑요석 흉갑": 22196, "모래언덕 장화": 20715, "사막꽃 장갑": 20717, "혼돈의 소용돌이 토템": 272432,
  "무용의 손보호대": 226870, "무용의 허리보호대": 226866, "마법으로 강화된 다리보호대": 284261, "진실의 눈 소총": 280083, "말겐의 장궁": 22318, "폭군 모쉬의 이빨": 286613,
  "레프티의 청동너클": 22317, "지옥에서 벼려낸 팔보호구": 18754, "스톰윈드의 사자 뿔피리": 14557, "늘 응시하는 누더기골렘의 눈": 284097, "아발란치온의 돌가죽 방패": 18673, "죽음의 기사 발덮개": 18692, "펄볼그 갈비뼈 보호대": 280084, "소로시안 불막대": 18755, "알코르의 태양비수": 14555, "칼날바람의 장식띠": 18676, "기지의 칼날": 276632, "고위 성직자의 인장": 284079 };
for (const [n, id] of Object.entries(MANUAL)) if (!names.has(n)) names.set(n, [id]);
// 직업 제한 (같은 이름의 직업별 아이템 구분: 엘드레탈라스 옥새 등)
const maskOf = new Map();
for (const m of fs.readFileSync(addonData + "/Items.lua", "utf8").matchAll(/^\[(\d+)\]=\{.*?classMask=(\d+)/gm)) maskOf.set(+m[1], +m[2]);
const classId = +process.argv[5];
const okClass = (id) => !maskOf.has(id) || (maskOf.get(id) & (1 << (classId - 1))) !== 0;
const out = {}; const miss = [], amb = [];
let spec;
for (const line of fs.readFileSync(listFile, "utf8").split(/\r?\n/)) {
  if (line.startsWith("SPEC ")) { spec = line.slice(5).trim(); out[spec] = {}; continue; }
  const m = line.match(/^(\S+):\s*(.+)$/); if (!m) continue;
  const [key, inv] = SLOT[m[1]];
  out[spec][key] = m[2].split("|").map((s) => s.trim()).map((raw, i) => {
    // "이름#ID" = 같은 이름의 다른 아이템을 직접 지정 (예: 야성의 우상#23198 = 곰 성물 Idol of Brutality)
    const [name, forced] = raw.split("#");
    if (forced) return +forced;
    const ids = names.get(name) ?? [];
    const fit = ids.filter((id) => okClass(id) && (!slotOf.has(id) || inv.includes(slotOf.get(id))));
    const pick = fit.length ? fit : ids;
    if (!ids.length) miss.push(`${spec}/${m[1]} #${i + 1} ${name}`);
    else if (pick.length > 1) amb.push(`${spec}/${m[1]} #${i + 1} ${name} → ${pick.join(",")}`);
    return pick.length ? pick[0] : null;
  });
}
fs.writeFileSync(outFile, JSON.stringify({ specs: out }));
const total = Object.values(out).flatMap((s) => Object.values(s)).flat();
console.log(`항목 ${total.length}개, ID 매칭 ${total.filter(Boolean).length}개, 실패 ${miss.length}개, 동명 ${amb.length}개, ${fs.statSync(outFile).size}B`);
miss.forEach((x) => console.log("  실패:", x)); amb.forEach((x) => console.log("  동명:", x));
