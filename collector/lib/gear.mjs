// 길드 장비 목록 gear.json — 아이템 툴팁 "직업별 보유 현황"용
//   { collectedAt, rows: [[charId, classId, itemId, itemId, ...]] }   (착용 장비, 캐릭터당 중복 제거)
//   rank.json 과 같은 방식: 이번에 수집한 캐릭터만 새 행, 나머지는 이전 행 재사용 → 없으면 chars/{id}.json 1회 읽기
export const gearRow = (c) => [c.id, c.classId, ...new Set((c.equipment ?? []).map((e) => e.itemId).filter(Boolean))];

export async function buildGear(store, memberIds, built, collectedAt, { log = () => {} } = {}) {
  const prev = await store.getJSON("gear.json");
  const prevRows = new Map((prev?.rows ?? []).map((r) => [r[0], r]));
  const rows = [];
  let loaded = 0;
  for (const id of memberIds) {
    const c = built.get(id);
    if (c) { rows.push(gearRow(c)); continue; }
    const p = prevRows.get(id);
    if (p) { rows.push(p); continue; }
    const file = await store.getJSON(`chars/${id}.json`);
    if (file?.equipment) { rows.push(gearRow(file)); loaded++; }
  }
  if (loaded) log(`   gear: 이전 행 없음 → chars/ ${loaded}개 읽어 채움`);
  return { collectedAt, rows };
}
