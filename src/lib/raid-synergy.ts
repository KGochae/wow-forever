// 레이드 구성 — 특성·역할 정의 + 시너지 계산
// 시너지 목록(38개)은 raid-synergy-data.ts (WOW Forever 기준)
import { RAID_SYNERGIES } from "./raid-synergy-data";
import type { Member } from "./wow";

export type Role = "tank" | "healer" | "physical" | "caster";
export type Scope = "raid" | "party";

export interface SynergyProvider {
  classId: number;
  /** 필요한 특성 (없으면 직업만 맞으면 됨) — 우리 데이터의 특성 이름(무기·야성…)과 같음 */
  spec?: string;
  name: string;
  icon: string;
  scope: Scope;
  /** 핵심·수치 요약 (화면 표시) */
  brief: string;
  /** 게임 원문 설명 (hover 시) */
  desc: string;
}

// ── 한 사람이 하나만 쓸 수 있는 묶음 (계열) ──
// WOW Forever 기준:
//  - 주술사 토템 바 = 원소(바람·불·대지·물)마다 1칸 → 주술사 1명은 계열마다 토템 하나만
//  - 성기사 축복: "한 대원에게 성기사마다 하나의 축복만" (상급 축복은 직업 단위) / 오라: "성기사마다 동시에 하나만"
//  - 흑마법사 저주: "흑마법사마다 한 대상에 하나의 저주만"
// 직업 인원이 N명이면 계열별 순위(tiers) 앞에서 N단계까지 걸린다고 봄.
// 같은 단계(tier)의 스킬은 대상이 겹치지 않아 함께 걸림 (상급 힘=근접 직업, 상급 지혜=마나 직업)
// 마나 해일은 짧은 재사용 토템이라 계열 칸 계산 제외
/** icon: 태그 대신 보일 아이콘 (토템 원소 — zamimg 원소 정기 아이콘), 없으면 tag 글자 */
export interface ExclusiveGroup { id: string; classId: number; tag: string; color: string; /** 설명 문구용 — noun: 서로 다른 "축복" / verb: 동시에 "줄" 수 / target: "한 대원에게 " */
  noun: string; verb: string; verbTo: string; target?: string; /** 태그 숨김 (계열 판정·안내 문구는 그대로) */ noTag?: boolean; tiers: string[][]; icon?: string }
export const EXCLUSIVE_GROUPS: ExclusiveGroup[] = [
  { id: "air", classId: 7, icon: "inv_elemental_primal_air", tag: "바람 토템", color: "#9fd3ff", noun: "바람 토템", verb: "깔", verbTo: "깔려면", tiers: [["질풍의 토템"], ["은총의 토템"], ["자연 저항 토템"]] },
  { id: "fire", classId: 7, icon: "inv_elemental_primal_fire", tag: "불 토템", color: "#ff8a5c", noun: "불 토템", verb: "깔", verbTo: "깔려면", tiers: [["불꽃의 토템"], ["냉기 저항 토템"]] },
  { id: "earth", classId: 7, icon: "inv_elemental_primal_earth", tag: "대지 토템", color: "#c9a26b", noun: "대지 토템", verb: "깔", verbTo: "깔려면", tiers: [["대지력 토템"], ["진동의 토템"]] },
  { id: "water", classId: 7, icon: "inv_elemental_primal_water", tag: "물 토템", color: "#6fb6ff", noun: "물 토템", verb: "깔", verbTo: "깔려면", tiers: [["마나샘 토템"], ["화염 저항 토템"]] },
  { id: "blessing", classId: 2, tag: "축", color: "#f2d47a", noun: "축복", verb: "줄", verbTo: "주려면", target: "한 대원에게 ", tiers: [["상급 왕의 축복"], ["상급 힘의 축복", "상급 지혜의 축복"]] },
  { id: "aura", classId: 2, tag: "오라", noTag: true, color: "#f0a8d0", noun: "오라", verb: "켤", verbTo: "켜려면", tiers: [["기원의 오라"], ["화염 저항의 오라"], ["냉기 저항의 오라"], ["암흑 저항의 오라"]] },
  { id: "curse", classId: 9, tag: "저주", color: "#b48cff", noun: "저주", verb: "걸", verbTo: "걸려면", target: "한 대상에게 ", tiers: [["원소의 저주"], ["무모함의 저주"]] },
];
/** 스킬이 속한 계열 + 필요한 직업 인원 + 앞 단계 스킬들 (계열 없으면 null) */
export function exclusiveNeed(p: SynergyProvider) {
  for (const g of EXCLUSIVE_GROUPS) {
    if (g.classId !== p.classId) continue;
    const i = g.tiers.findIndex((t) => t.includes(p.name));
    if (i >= 0) return { group: g, need: i + 1, before: g.tiers.slice(0, i).flat() };
  }
  return null;
}
export interface RaidSynergy {
  id: string;
  cat: CatId;
  /** 핵심 버프 (부족 표시 대상) */
  core: boolean;
  /** 여러 스킬이 같은 효과일 때 묶음 이름 (없으면 첫 스킬 이름) */
  label?: string;
  providers: SynergyProvider[];
}

export type CatId = "physical" | "caster" | "survival" | "debuff" | "utility" | "resist";
export const CATS: { id: CatId; label: string }[] = [
  { id: "physical", label: "물리 딜" },
  { id: "caster", label: "주문 · 마나" },
  { id: "survival", label: "생존" },
  { id: "debuff", label: "적 약화" },
  { id: "utility", label: "해제 · 지원" },
  { id: "resist", label: "저항" },
];
/** 다른 분류에도 같이 보일 항목 (치명타·극대화율 → 주문·마나에도) */
const ALSO_IN: Record<string, CatId[]> = { crit: ["caster"] };
export const synergiesOf = (cat: CatId) => RAID_SYNERGIES.filter((s) => s.cat === cat || ALSO_IN[s.id]?.includes(cat));
export const synergyTitle = (s: RaidSynergy) => s.label ?? s.providers[0].name;
export { RAID_SYNERGIES };

// ── 역할 ──
export const ROLE_INFO: Record<Role, { label: string; short: string; color: string }> = {
  tank: { label: "탱커", short: "탱", color: "#7fb2ff" },
  healer: { label: "힐러", short: "힐", color: "#7ee0a1" },
  physical: { label: "물리 딜러", short: "물리", color: "#ffb36b" },
  caster: { label: "주문 딜러", short: "주문", color: "#c9a2ff" },
};
export const ROLES: Role[] = ["tank", "healer", "physical", "caster"];

/** 화면 표시용 역할 (WEB_PROJECT 딜러·힐러·탱커) — 물리·주문 딜러는 "딜러"로 묶음 */
export type RoleGroup = "dps" | "healer" | "tank";
export const ROLE_GROUPS: RoleGroup[] = ["dps", "healer", "tank"];
export const ROLE_GROUP_INFO: Record<RoleGroup, { label: string; short: string; color: string }> = {
  dps: { label: "딜러", short: "딜", color: "#d4918e" },
  healer: { label: "힐러", short: "힐", color: "#7bb899" },
  tank: { label: "탱커", short: "탱", color: "#7a9fd4" },
};
export const roleGroup = (r?: Role): RoleGroup | undefined => (r === "physical" || r === "caster" ? "dps" : r);

/** 직업별 특성 선택지 (드루이드 야성은 딜러·탱커로 나눔) */
export interface SpecOption { key: string; spec: string; label: string; role: Role }
const o = (key: string, spec: string, role: Role, label = spec): SpecOption => ({ key, spec, label, role });
export const SPEC_OPTIONS: Record<number, SpecOption[]> = {
  1: [o("arms", "무기", "physical"), o("fury", "분노", "physical"), o("prot", "방어", "tank")],
  2: [o("holy", "신성", "healer"), o("prot", "보호", "tank"), o("ret", "징벌", "physical")],
  3: [o("bm", "야수", "physical"), o("mm", "사격", "physical"), o("surv", "생존", "physical")],
  4: [o("assa", "암살", "physical"), o("combat", "전투", "physical"), o("sub", "잠행", "physical")],
  5: [o("disc", "수양", "healer"), o("holy", "신성", "healer"), o("shadow", "암흑", "caster")],
  7: [o("ele", "정기", "caster"), o("enh", "고양", "physical"), o("resto", "복원", "healer")],
  8: [o("arcane", "비전", "caster"), o("fire", "화염", "caster"), o("frost", "냉기", "caster")],
  9: [o("aff", "고통", "caster"), o("demo", "악마", "caster"), o("destro", "파괴", "caster")],
  11: [o("balance", "조화", "caster"), o("feral", "야성", "physical", "야성딜"), o("bear", "야성", "tank", "야성탱"), o("resto", "회복", "healer")],
};
export const specOption = (classId: number, key?: string | null) => SPEC_OPTIONS[classId]?.find((s) => s.key === key);
/** 수집된 대표 특성 → 기본 선택지 (모르면 undefined) — 같은 특성에 선택지가 여럿이면(드루이드 야성) 탱커 우선 = 야성탱 */
export const defaultSpecKey = (m: Pick<Member, "classId" | "spec">) => {
  const opts = SPEC_OPTIONS[m.classId]?.filter((s) => s.spec === m.spec) ?? [];
  return (opts.find((s) => s.role === "tank") ?? opts[0])?.key;
};

/** 직업 아이콘 (zamimg) */
const CLASS_EN: Record<number, string> = { 1: "warrior", 2: "paladin", 3: "hunter", 4: "rogue", 5: "priest", 7: "shaman", 8: "mage", 9: "warlock", 11: "druid" };
export const classIcon = (classId: number) => `https://wow.zamimg.com/images/wow/icons/medium/classicon_${CLASS_EN[classId] ?? "warrior"}.jpg`;

// ── 계산 ──
export interface RaidSlot { member: Member; specKey?: string }
export type Groups = (RaidSlot | null)[][];

export const GROUPS = 8; // 40인 (예전 25인 저장·링크는 파티 1~5로 그대로 복원)
export const GROUP_SIZE = 5;
export const RAID_SIZE = GROUPS * GROUP_SIZE;

export function slotRole(s: RaidSlot): Role | undefined {
  return specOption(s.member.classId, s.specKey)?.role;
}

const providesFor = (p: SynergyProvider, s: RaidSlot) =>
  s.member.classId === p.classId && (!p.spec || specOption(s.member.classId, s.specKey)?.spec === p.spec);

export interface SynergyState {
  synergy: RaidSynergy;
  /** raid: 공대 전체 / party: 일부 파티만 / none: 없음 */
  status: "raid" | "party" | "none";
  /** 효과를 받는 파티 (0부터) */
  groups: number[];
  /** 실제로 효과를 주는 스킬별 제공자 */
  sources: { provider: SynergyProvider; members: Member[] }[];
}

/**
 * 시너지 판정
 * - scope raid: 공대 안에 제공자가 slot명 이상 있으면 공대 전체
 * - scope party: 제공자가 있는 파티만 (공유 묶음이면 그 파티 안에서 slot명 이상)
 */
export function evaluate(groups: Groups): Map<string, SynergyState> {
  const res = new Map<string, SynergyState>();
  const all = groups.flat().filter(Boolean) as RaidSlot[];
  const counts = classCounts(groups);
  for (const syn of RAID_SYNERGIES) {
    const covered = new Set<number>();
    let raidWide = false;
    const sources: SynergyState["sources"] = [];
    for (const p of syn.providers) {
      // 계열 스킬(토템·축복·오라·저주): 공대 안 직업 인원이 계열 순위만큼 있어야 걸림
      // (파티 범위 스킬은 그 위에 제공자가 있는 파티만)
      const ex = exclusiveNeed(p);
      if (ex && (counts.get(p.classId) ?? 0) < ex.need) continue;
      const need = 1;
      if (p.scope === "raid") {
        const ms = all.filter((s) => providesFor(p, s)).map((s) => s.member);
        if (ms.length >= need) { raidWide = true; sources.push({ provider: p, members: ms }); }
      } else {
        const ms: Member[] = [];
        groups.forEach((g, gi) => {
          const inG = (g.filter(Boolean) as RaidSlot[]).filter((s) => providesFor(p, s));
          if (inG.length >= need) { covered.add(gi); ms.push(...inG.map((s) => s.member)); }
        });
        if (ms.length) sources.push({ provider: p, members: ms });
      }
    }
    const filledGroups = groups.map((g, i) => (g.some(Boolean) ? i : -1)).filter((i) => i >= 0);
    res.set(syn.id, {
      synergy: syn,
      status: raidWide ? "raid" : covered.size ? "party" : "none",
      groups: raidWide ? filledGroups : [...covered].sort((a, b) => a - b),
      sources,
    });
  }
  return res;
}

/** 받침 있으면 a, 없으면 b (과/와 · 을/를 · 이/가) */
/** 받침 있으면 a, 없으면 b — 조사만 반환 */
const pp = (w: string, a: string, b: string) => {
  const c = w.charCodeAt(w.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 ? a : b;
};
/** 문구 조각 — k: 색 구분용 (class 직업명 · skill 스킬명 · noun 계열명 · num 인원) */
export type MsgPart = { t: string; k?: "class" | "skill" | "noun" | "num" };
/**
 * 계열 때문에 안 걸리는 이유 — "한 명은 동시에 못 주지만, 여러 명이면 서로 다른 걸 함께 줄 수 있다"
 * 예) 성기사 1명이 한 대원에게 서로 다른 축복을 동시에 줄 수 없지만, 성기사가 2명이면 함께 줄 수 있어요
 * 화면에서 조각별로 색을 입히도록 조각 배열로 반환
 */
export function exclusiveMessage(ex: NonNullable<ReturnType<typeof exclusiveNeed>>, name: string, className: string): MsgPart[] {
  const g = ex.group;
  const cls = (): MsgPart => ({ t: className, k: "class" });
  // 앞 순위가 둘 이상(3순위~): "1명은 하나만 → 앞 순위에 이어 이것까지 쓰려면 N명"
  if (ex.before.length > 1)
    return [
      cls(), { t: " " }, { t: "1명", k: "num" }, { t: `이 ${g.target ?? ""}서로 다른 ` }, { t: g.noun, k: "noun" }, { t: `${pp(g.noun, "을", "를")} 동시에 ${g.verb} 수 없어서, 이것까지 ${g.verbTo} ` },
      cls(), { t: pp(className, "이", "가") + " " }, { t: `${ex.need}명`, k: "num" }, { t: " 필요해요" },
    ];
  return [
    cls(), { t: " " }, { t: "1명", k: "num" }, { t: `이 ${g.target ?? ""}서로 다른 ` }, { t: g.noun, k: "noun" }, { t: `${pp(g.noun, "을", "를")} 동시에 ${g.verb} 수 없지만, ` },
    cls(), { t: pp(className, "이", "가") + " " }, { t: `${ex.need}명`, k: "num" }, { t: `이면 함께 ${g.verb} 수 있어요` },
  ];
}

/** 공대 안 직업별 인원 */
export function classCounts(groups: Groups) {
  const m = new Map<number, number>();
  for (const s of groups.flat()) if (s) m.set(s.member.classId, (m.get(s.member.classId) ?? 0) + 1);
  return m;
}

export const spellIcon = (icon: string, size: "small" | "medium" | "large" = "medium") =>
  `https://wow.zamimg.com/images/wow/icons/${size}/${icon}.jpg`;
