"use client";

import { useEffect, useState } from "react";
import { DATA_BASE } from "@/lib/config";

/**
 * 직업·특성별 BiS 순위
 * 파일: bis/{classId}.json = { specs: { 특성이름: { 부위키: [아이템ID(1위부터), …] } } }
 * 부위키: HEAD NECK SHOULDER BACK CHEST WRIST HANDS WAIST LEGS FEET FINGER TRINKET MAIN_HAND OFF_HAND TWO_HAND RANGED RELIC(성물)
 * (드루이드 `야성(곰)` = 야성 탱커 목록 — 특성 트리 이름과 달라 기본 표시 안 됨)
 * 이름 → ID 매칭에 실패한 순위 칸은 null
 */
export interface ClassBis {
  specs: Record<string, Record<string, (number | null)[]>>;
}

export interface BisRank {
  spec: string;
  rank: number;
  total: number;
}

const cache = new Map<number, Promise<ClassBis | null>>();

/** 직업 BiS 데이터 — 해당 직업 캐릭터를 볼 때만 로드 (없는 직업이면 null) */
export function useClassBis(classId?: number) {
  const [data, setData] = useState<{ classId: number; bis: ClassBis | null } | null>(null);
  useEffect(() => {
    if (classId == null) return;
    let alive = true;
    if (!cache.has(classId)) {
      cache.set(classId, fetch(`${DATA_BASE}/bis/${classId}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
    }
    cache.get(classId)!.then((bis) => alive && setData({ classId, bis }));
    return () => { alive = false; };
  }, [classId]);
  return data && data.classId === classId ? data.bis : null;
}

/** 특성 `spec`의 순위표에서 아이템 순위 (어느 부위 목록이든 처음 나오는 곳, 없으면 null) */
export function bisRank(bis: ClassBis | null, spec: string | null | undefined, itemId: number): BisRank | null {
  const slots = spec ? bis?.specs[spec] : undefined;
  if (!slots) return null;
  for (const list of Object.values(slots)) {
    const i = list.indexOf(itemId);
    if (i >= 0) return { spec, rank: i + 1, total: list.length } as BisRank;
  }
  return null;
}

/** 순위 색 (WEB_PROJECT): 1위 금색, 그 외 회색 */
export const bisColor = (rank: number) => (rank === 1 ? "#ffd700" : "#d0d8e8");

/**
 * 길드 착용 장비 gear.json = { collectedAt, rows: [[charId, classId, itemId...]] } (매시간 수집기 생성, ~30KB)
 * → 아이템별 직업별 보유 인원 Map<itemId, Map<classId, 명>>  (툴팁 "직업별 보유 현황")
 */
export type GuildOwners = Map<number, Map<number, number>>;
let gearRows: Map<number, number[]> | null = null; // charId → [classId, itemId...]
let gearPromise: Promise<GuildOwners | null> | null = null;
let owners: GuildOwners | null = null;
const ownerListeners = new Set<(m: GuildOwners) => void>();

function aggregate(rows: Map<number, number[]>): GuildOwners {
  const m: GuildOwners = new Map();
  for (const [cls, ...ids] of rows.values()) {
    for (const id of ids) {
      const byCls = m.get(id) ?? m.set(id, new Map()).get(id)!;
      byCls.set(cls, (byCls.get(cls) ?? 0) + 1);
    }
  }
  return m;
}
function loadOwners() {
  // 받을 때는 서버에 재확인 (ETag → 같으면 304) — Update 버튼 직후 새로 연 화면에도 최신값
  gearPromise ??= fetch(`${DATA_BASE}/gear.json`, { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : null))
    .then((g: { rows: number[][] } | null) => {
      if (!g) return null;
      gearRows = new Map(g.rows.map(([id, ...rest]) => [id, rest]));
      return (owners = aggregate(gearRows));
    })
    .catch(() => { gearPromise = null; return null; });
  return gearPromise;
}

/** Update 버튼 성공 시: 이 캐릭터 착용 장비로 보유 현황 즉시 갱신 (Worker도 gear.json 행을 같은 값으로 교체) */
export function applyCharacterGear(c: { id: number; classId: number; equipment?: { itemId: number }[] }) {
  if (!gearRows) return; // 아직 안 받았으면 다음 로드 때 Worker가 갱신한 파일을 받음
  gearRows.set(c.id, [c.classId, ...new Set((c.equipment ?? []).map((e) => e.itemId).filter(Boolean))]);
  owners = aggregate(gearRows);
  ownerListeners.forEach((f) => f(owners!));
}

/** 길드 보유 현황 — 캐릭터 화면에서 1회 로드 (페이지 이동 간 메모리 공유) */
export function useGuildOwners() {
  const [state, setState] = useState<GuildOwners | null>(owners);
  useEffect(() => {
    let alive = true;
    loadOwners().then((m) => alive && setState(m));
    const on = (m: GuildOwners) => alive && setState(m);
    ownerListeners.add(on);
    return () => { alive = false; ownerListeners.delete(on); };
  }, []);
  return state;
}
