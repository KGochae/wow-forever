// 장비 능력치 합산 — WEB_PROJECT 레이더(js/character.js) 방식
//   base  = 장비 고유 능력치 + 장착 보너스(녹색)  (stats / bonusStats)
//   spell = 착용 효과 문구 (조건부 발동 제외, 지역 배율은 무시하고 기본값만)
//   ench  = 영구 마법부여 ("마법부여:"로 시작하는 것만 — 무기 오일·독·주문석·숫돌 등 임시 효과 제외)
// 캐릭터 최종 능력치(statistics)와 달리 레벨 기본치·힘→전투력 환산·특성·버프가 들어가지 않음
import type { EquipItem } from "@/lib/wow";

export type GearKey =
  | "stamina" | "strength" | "agility" | "intellect" | "spirit"
  | "attack_power" | "spell_dmg" | "healing" | "hit" | "crit"
  | "defense" | "dodge" | "block" | "mp5";

export const GEAR_AXES: { k: GearKey; l: string }[] = [
  { k: "stamina", l: "체력" }, { k: "strength", l: "힘" }, { k: "agility", l: "민첩" },
  { k: "intellect", l: "지능" }, { k: "spirit", l: "정신력" }, { k: "attack_power", l: "전투력" },
  { k: "spell_dmg", l: "주문공격" }, { k: "healing", l: "치유" }, { k: "hit", l: "적중도" },
  { k: "crit", l: "치명타" }, { k: "defense", l: "방어" }, { k: "dodge", l: "회피" },
  { k: "block", l: "방패 막기" }, { k: "mp5", l: "마나 회복" },
];

export type Part = "base" | "spell" | "ench";
export type GearSums = Record<Part, Partial<Record<GearKey, number>>> & {
  /** % 단위 착용 효과 — 수치(+N)와 단위가 달라 합계에 넣지 않고 툴팁 세부 항목으로만 (축 → 항목명 → %) */
  pct: Partial<Record<GearKey, Record<string, number>>>;
};

/** % 착용 효과 → 축·세부 항목명 */
const PCT_RE: [RegExp, GearKey, string][] = [
  [/^착용 효과: 원거리 무기의 적중률이 ([\d.]+)%만큼 증가/, "hit", "원거리 적중률"],
  [/^착용 효과: 근접 및 원거리 공격의 치명타 및 극대화율이 ([\d.]+)%만큼 증가/, "crit", "근접·원거리 치명타율"],
  [/^착용 효과: 주문의 치명타 및 극대화율이 ([\d.]+)%만큼 증가/, "crit", "주문 치명타율"],
];

const PRIMARY: GearKey[] = ["strength", "agility", "stamina", "intellect", "spirit"];

/** "이름 +N" 형식의 능력치 이름 → 축 (여러 축에 동시 반영 가능) */
const NAME_MAP: Record<string, GearKey[]> = {
  "체력": ["stamina"], "힘": ["strength"], "민첩성": ["agility"], "민첩": ["agility"],
  "지능": ["intellect"], "정신력": ["spirit"], "모든 능력치": PRIMARY,
  "전투력": ["attack_power"],
  "주문력": ["spell_dmg", "healing"], "치유 및 주문 공격력": ["spell_dmg", "healing"],
  "주문 공격력": ["spell_dmg"], "공격 주문": ["spell_dmg"],
  "주문 치유": ["healing"], "치유 주문": ["healing"], "치유 효과 증가": ["healing"],
  "적중": ["hit"], "치명타 및 극대화": ["crit"],
  "방어": ["defense"], "방어 숙련도": ["defense"], "회피": ["dodge"], "방패 막기": ["block"],
  "5초당 마나 회복": ["mp5"],
};

/** 착용 효과 문구 → 축 (지역 배율 문장은 첫 숫자만 사용) */
const SPELL_RE: [RegExp, GearKey[]][] = [
  [/^착용 효과: 전투력이 (\d+)만큼 증가/, ["attack_power"]],
  [/^착용 효과: 마법 주문 및 효과로 입히는 피해와 치유량이 최대 (\d+)만큼 증가/, ["spell_dmg", "healing"]],
];

const add = (o: Partial<Record<GearKey, number>>, keys: GearKey[], v: number) => {
  for (const k of keys) o[k] = (o[k] ?? 0) + v;
};

/** "힘 +12" / "마법부여: 체력 +7 / 방어도 +30" 한 줄 → 합산 */
function addLine(o: Partial<Record<GearKey, number>>, line: string) {
  for (const part of line.replace(/^마법부여:\s*/, "").split(/\s*\/\s*/)) {
    const m = part.trim().match(/^(.+?)\s*([+-]\d+)$/);
    const keys = m && NAME_MAP[m[1]];
    if (keys) add(o, keys, parseInt(m[2], 10));
  }
}

export function sumGear(equipment: EquipItem[] = []): GearSums {
  const s: GearSums = { base: {}, spell: {}, ench: {}, pct: {} };
  for (const e of equipment) {
    for (const t of [...(e.stats ?? []), ...(e.bonusStats ?? [])]) addLine(s.base, t);
    for (const t of e.spells ?? []) {
      const m = SPELL_RE.map(([re, keys]) => [t.match(re), keys] as const).find(([mm]) => mm);
      if (m) { add(s.spell, m[1], parseInt(m[0]![1], 10)); continue; }
      for (const [re, k, label] of PCT_RE) {
        const p = t.match(re);
        if (!p) continue;
        const o = (s.pct[k] ??= {});
        o[label] = Math.round(((o[label] ?? 0) + parseFloat(p[1])) * 100) / 100;
        break;
      }
    }
    for (const t of e.enchants ?? []) if (t.startsWith("마법부여:")) addLine(s.ench, t);
  }
  return s;
}

export const gearTotal = (s: GearSums, k: GearKey) => (s.base[k] ?? 0) + (s.spell[k] ?? 0) + (s.ench[k] ?? 0);

/** 레이더 축: 합계가 큰 순 상위 n개 (0 이하 제외) */
export function topGearAxes(s: GearSums, n = 5) {
  return GEAR_AXES.map((a) => ({ ...a, total: gearTotal(s, a.k) }))
    .filter((a) => a.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, n);
}
