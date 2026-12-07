"use client";

import { useState } from "react";
import { HelpCircle } from "lucide-react";
import { sumGear, topGearAxes } from "@/lib/gear-stats";
import { useItemTooltip } from "@/components/common/item-tooltip";
import { HoverTip } from "@/components/common/hover-tip";
import { ModelViewer } from "@/components/character/model-viewer";
import { CLASS_INFO, NO_API_LABEL, classColor, iconUrl, num, topSpec, type CharacterDetail, type EquipItem } from "@/lib/wow";
import { bisColor, bisRank, useClassBis, useGuildOwners, type BisRank, type ClassBis, type GuildOwners } from "@/lib/bis";

// WEB_PROJECT 배치: 왼쪽 / 오른쪽 / 하단 무기
const LEFT = ["HEAD", "NECK", "SHOULDER", "BACK", "CHEST", "SHIRT", "TABARD", "WRIST"];
const RIGHT = ["HANDS", "WAIST", "LEGS", "FEET", "FINGER_1", "FINGER_2", "TRINKET_1", "TRINKET_2"];
const BOTTOM = ["MAIN_HAND", "OFF_HAND", "RANGED"];
/** BiS 현황 집계 제외 칸 — 셔츠·휘장(외형), 탄환(BiS 목록에 칸 없음 → 항상 '일반'으로 잡힘) */
const BIS_SKIP = new Set(["SHIRT", "TABARD", "AMMO"]);

/** WEB_PROJECT 툴팁 이름 옆 배지: badge(col, txt) — 글자색 = col, 배경 col 13%, 테두리 col 33% */
function Badge({ col, children }: { col: string; children: React.ReactNode }) {
  return (
    <span
      className="ml-[5px] inline-block shrink-0 whitespace-nowrap rounded-[3px] border px-[5px] py-[1px] align-middle text-[10px] font-bold leading-[1.3]"
      style={{ color: col, background: `${col}22`, borderColor: `${col}55` }}
    >
      {children}
    </span>
  );
}

/**
 * WEB_PROJECT BiS 배지 묶음 — [BIS #1](금색) / [Alt #n](회색) + [특성](연두, WEB_PROJECT Cat/Bear 자리)
 * 주특성·부특성 각각 순위가 있으면 특성마다 한 줄씩 세로로 (같은 특성이면 한 줄)
 */
function BisBadges({ specs, ranks }: { specs: { spec: string }[]; ranks: (BisRank | null)[] }) {
  return (
    <>
      {specs.map((s, i) => {
        const r = ranks[i];
        if (!r) return null;
        return (
          <span key={s.spec} className="whitespace-nowrap">
            <Badge col={bisColor(r.rank)}>{r.rank === 1 ? "BIS" : "Alt"} #{r.rank}</Badge>
            <Badge col="#a0e8b0">{s.spec}</Badge>
          </span>
        );
      })}
    </>
  );
}

/** WEB_PROJECT 직업별 보유 현황 (툴팁 옆 패널) — 이 아이템을 착용한 길드원 수 */
function OwnersPanel({ byClass }: { byClass?: Map<number, number> }) {
  const rows = [...(byClass ?? [])].sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((s, [, n]) => s + n, 0);
  return (
    <div>
      <div className="mb-2 text-[10.5px] font-bold uppercase tracking-[.07em] text-tx1">직업별 보유 현황</div>
      {!total ? (
        <div className="text-[12px] text-tx3">보유 길드원 없음</div>
      ) : (
        <>
          <div className="mb-1.5 border-b border-line pb-1.5 text-[11.5px] text-tx2">총 {total}명</div>
          {rows.map(([cls, n]) => (
            <div key={cls} className="flex items-center gap-1.5 py-[2px]">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: classColor(cls) }} />
              <span className="flex-1 text-[12.5px]" style={{ color: classColor(cls) }}>{CLASS_INFO[cls]?.name ?? cls}</span>
              <span className="text-[12.5px] font-bold text-tx2">{n}명</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

/** WEB_PROJECT .slot (품질 테두리, hover scale + glow, 커서 툴팁) + BiS 순위 배지·빛 (직업 전 특성, 활성 특성 우선: 1위 금빛, 그 외 품질색) */
function Slot({ item, delay, bis, specs, owners }: { item?: EquipItem; delay: number; bis: ClassBis | null; specs: { label: string; spec: string }[]; owners: GuildOwners | null }) {
  const tt = useItemTooltip();
  const ranks = item && bis ? specs.map((s) => bisRank(bis, s.spec, item.itemId)) : [];
  // 칸 #순위·빛: 활성 특성 순위 우선, 없으면 다른 특성 중 처음 순위가 있는 것
  const main = ranks.find(Boolean);
  // BiS 목록에 있는 아이템만: 이름 옆 배지 + 직업별 보유 현황 패널 (WEB_PROJECT와 동일)
  const opts = item && ranks.some(Boolean)
    ? { badge: <BisBadges specs={specs} ranks={ranks} />, side: <OwnersPanel byClass={owners?.get(item.itemId)} /> }
    : undefined;
  return (
    <div
      className="slot anim-fade"
      data-q={item ? item.quality : "EMPTY"}
      data-bis={main ? (main.rank === 1 ? "bis" : "alt") : undefined}
      style={{ animationDelay: `${delay}ms` }}
      onMouseEnter={item ? (e) => tt.show(item, e, undefined, opts) : undefined}
      onMouseMove={item ? tt.move : undefined}
      onMouseLeave={item ? tt.hide : undefined}
    >
      {item?.icon && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={iconUrl(item.icon)} alt="" />
      )}
      {item?.ilvl != null && (
        <span className="absolute right-[1px] top-[1px] rounded-[2px] border border-white/20 bg-black/70 px-[3px] text-[8px] font-black leading-[1.2] text-white">
          {item.ilvl}
        </span>
      )}
      {main && (
        <span
          className="pointer-events-none absolute bottom-[1px] left-[1px] rounded-[2px] border px-[3px] text-[9px] font-black leading-[1.2] tracking-[.3px]"
          style={{
            color: bisColor(main.rank),
            borderColor: `${bisColor(main.rank)}55`,
            background: `linear-gradient(rgba(0,0,0,.75),rgba(0,0,0,.75)),${bisColor(main.rank)}33`,
          }}
        >
          #{main.rank}
        </span>
      )}
    </div>
  );
}

/** 레이더 축 값 — v: 0~1 정규화, 툴팁용 합계·내역 */
interface RadarValue { label: string; v: number; total: number; base: number; spell: number; ench: number; pct?: Record<string, number> }

/** 레이더 축 툴팁 — WEB_PROJECT showRadarAxisTT: 축 이름 / 구분선 / 합계(큰 글씨) / 장비스탯·착용효과·마법부여 (0이면 생략) */
function RadarTip({ v }: { v: RadarValue }) {
  const n = (x: number) => x.toLocaleString();
  return (
    <div>
      <div className="mb-[2px] text-[17px] font-extrabold text-tx">{v.label}</div>
      <hr className="my-[5px] border-0 border-t border-line" />
      <div className="text-[20.8px] font-extrabold text-tx2">+{n(v.total)}</div>
      {v.base > 0 && <div className="mt-1 text-[13px] text-tx3">장비스탯 <span className="font-semibold text-tx2">+{n(v.base)}</span></div>}
      {v.spell > 0 && <div className="mt-[2px] text-[13px] text-[#ffb97a]">착용효과 <span className="font-semibold">+{n(v.spell)}</span></div>}
      {v.ench > 0 && <div className="mt-[2px] text-[13px] text-ps-green">마법부여 <span className="font-semibold">+{n(v.ench)}</span></div>}
      {/* % 착용 효과 세부 (WEB_PROJECT 적중도 세부 행 형식: 항목명 왼쪽 · 값 오른쪽) — 합계와 단위가 달라 따로 */}
      {v.pct && Object.keys(v.pct).length > 0 && (
        <>
          <hr className="my-[5px] border-0 border-t border-line" />
          {Object.entries(v.pct).map(([l, p]) => (
            <div key={l} className="mt-[5px] flex items-baseline justify-between gap-2 text-[12px]">
              <span className="whitespace-nowrap text-tx3">{l}</span>
              <span className="whitespace-nowrap font-semibold text-[#ffb97a]">착용효과 +{p}%</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

/** 레이더 (WEB_PROJECT radarIn 애니메이션) — 장비 합산 능력치 분포, 축 hover 시 내역 툴팁 */
function Radar({ values, color }: { values: RadarValue[]; color: string }) {
  const tt = useItemTooltip();
  const [hover, setHover] = useState<number | null>(null);
  const n = values.length, R = 44, cx = 80, cy = 64;
  const pt = (i: number, r: number) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };
  const poly = (r: (i: number) => number) => values.map((_, i) => pt(i, r(i)).join(",")).join(" ");
  return (
    <svg viewBox="0 0 160 128" className="h-full w-full">
      {[1, 0.66, 0.33].map((k) => (
        <polygon key={k} points={poly(() => R * k)} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="0.8" />
      ))}
      {values.map((_, i) => {
        const [x, y] = pt(i, R);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(255,255,255,.05)" strokeWidth="0.6" />;
      })}
      <g className="anim-radar" style={{ transformOrigin: `${cx}px ${cy}px` }}>
        <polygon points={poly((i) => R * Math.max(0.06, Math.min(1, values[i].v)))} fill={`${color}55`} stroke={color} strokeWidth="1.2" strokeLinejoin="round" />
      </g>
      {values.map((v, i) => {
        const [x, y] = pt(i, R + 11);
        return (
          <text key={v.label} x={x} y={y} fontSize="10" fontWeight="700" fill="#d1d1d1" textAnchor="middle" dominantBaseline="middle">
            {v.label}
          </text>
        );
      })}
      {/* hover 영역: 축 끝 꼭짓점 + 라벨 주변 */}
      {values.map((v, i) => {
        const [x, y] = pt(i, R * Math.max(0.06, Math.min(1, v.v)));
        const [lx, ly] = pt(i, R + 11);
        return (
          <g
            key={`hit-${v.label}`}
            className="cursor-pointer"
            onMouseEnter={(e) => { setHover(i); tt.showNode(`radar-${v.label}`, <RadarTip v={v} />, e, 170); }}
            onMouseMove={tt.move}
            onMouseLeave={() => { setHover(null); tt.hide(); }}
          >
            <circle cx={x} cy={y} r="7" fill="transparent" />
            <circle cx={lx} cy={ly} r="10" fill="transparent" />
            {hover === i && <circle cx={x} cy={y} r="2.2" fill={color} />}
          </g>
        );
      })}
    </svg>
  );
}

function Card({ label, value, help }: { label: string; value: React.ReactNode; help?: string }) {
  return (
    <div className="anim-count relative flex flex-1 flex-col justify-center rounded-[5px] border border-line bg-bg3 px-[10px] py-2">
      <div className="mb-[2px] flex items-center gap-1 text-[12px] font-bold tracking-[1px] text-tx2">
        {label}
        {help && (
          <HoverTip label={help} tip={help} className="rounded-full">
            <HelpCircle className="h-3 w-3 text-tx3 transition-colors group-hover:text-tx group-focus:text-tx" />
          </HoverTip>
        )}
      </div>
      <div className="text-[20px] font-extrabold tracking-[-.5px] text-tx">{value}</div>
    </div>
  );
}

/** BiS 현황 막대 — 착용 장비(셔츠·휘장·탄환 제외) 중 BiS 1위(금색) · 그 외 순위 Alt(은색) · 순위 밖(빈칸)
 *  기본 주특성 기준, 드롭다운으로 직업의 다른 특성 기준 선택 */
const BIS_GOLD = "#ffd700", ALT_SILVER = "#c0c8d4";
export interface SpecCount { spec: string; bis: number; alt: number }

function BisBar({ id, spec, bis, alt, total, thin }: SpecCount & { id: string; total: number; thin?: boolean }) {
  const tt = useItemTooltip();
  const pct = (n: number) => (total ? (n / total) * 100 : 0);
  // 숫자는 막대에 마우스를 올렸을 때만 (커서 툴팁)
  const tip = (
    <div className="text-[13px] font-bold leading-[1.6]">
      {thin && <div className="mb-0.5 text-[11px] text-tx2">{spec}</div>}
      <div className="flex justify-between gap-3" style={{ color: BIS_GOLD }}><span>BiS</span><span className="tabular-nums">{bis}</span></div>
      <div className="flex justify-between gap-3" style={{ color: ALT_SILVER }}><span>Alt</span><span className="tabular-nums">{alt}</span></div>
      <div className="flex justify-between gap-3 text-tx3"><span>일반</span><span className="tabular-nums">{Math.max(0, total - bis - alt)}</span></div>
    </div>
  );
  return (
    /* 위아래 여백까지 hover 영역 (막대가 얇아서) */
    <div
      className={`cursor-help ${thin ? "-my-1 flex items-center gap-1.5 py-1" : "-my-1.5 py-1.5"}`}
      role="img"
      aria-label={`${spec} BiS ${bis}개, Alt ${alt}개, 일반 ${Math.max(0, total - bis - alt)}개`}
      onMouseEnter={(e) => tt.showNode(id, tip, e, 110)}
      onMouseMove={tt.move}
      onMouseLeave={tt.hide}
    >
      {thin && <span className="w-[42px] shrink-0 truncate text-[10px] font-semibold text-tx3">{spec}</span>}
      <div className={`flex w-full overflow-hidden rounded-full bg-white/[.07] ${thin ? "h-1.5" : "h-3"}`}>
        <div className="h-full transition-[width] duration-700" style={{ width: `${pct(bis)}%`, background: BIS_GOLD, boxShadow: bis && !thin ? "0 0 6px rgba(255,215,0,.6)" : undefined }} />
        <div className="h-full transition-[width] duration-700" style={{ width: `${pct(alt)}%`, background: ALT_SILVER }} />
      </div>
    </div>
  );
}

/** 기본 = 주특성, 머리줄 드롭다운으로 직업의 다른 특성 기준으로 바꿔 보기 (캐릭터 바뀌면 key로 초기화) */
function BisStatus({ counts, mainSpec, total }: { counts: SpecCount[]; mainSpec?: string; total: number }) {
  const [sel, setSel] = useState(mainSpec);
  const cur = counts.find((c) => c.spec === sel) ?? counts[0];
  return (
    <div className="anim-count relative flex flex-1 flex-col justify-center rounded-[5px] border border-line bg-bg3 px-[10px] py-2">
      <div className="mb-1.5 flex items-center justify-between gap-1 text-[12px] font-bold tracking-[1px] text-tx2">
        <span className="flex shrink-0 items-center gap-1">
          BiS 현황
          <HoverTip
            label="BiS 순위는 달라질 수 있습니다"
            tip={<>BiS 순위는 달라질 수 있습니다.<span className="mt-1 block text-[10px] text-tx3">(데이터 출처 wowf)</span></>}
            className="rounded-full"
          >
            <HelpCircle className="h-3 w-3 text-tx3 transition-colors group-hover:text-tx group-focus:text-tx" />
          </HoverTip>
        </span>
        {counts.length > 1 ? (
          <select
            value={cur?.spec}
            onChange={(e) => setSel(e.target.value)}
            aria-label="BiS 기준 특성"
            className="min-w-0 max-w-[64px] cursor-pointer truncate rounded border border-line2 bg-bg4 py-[1px] pl-1 text-[10.5px] font-semibold tracking-normal text-tx2 outline-none hover:border-white/25 focus:border-white/40"
          >
            {counts.map((c) => (
              <option key={c.spec} value={c.spec}>{c.spec}</option>
            ))}
          </select>
        ) : (
          cur && <span className="truncate text-[10.5px] font-semibold tracking-normal text-tx3">{cur.spec}</span>
        )}
      </div>
      <BisBar id="bis-status" {...(cur ?? { spec: "", bis: 0, alt: 0 })} total={total} />
    </div>
  );
}

export function GearColumn({ c }: { c?: CharacterDetail }) {
  const bySlot = new Map((c?.equipment ?? []).map((e) => [e.slot, e]));
  const col = classColor(c?.classId);
  // BiS 순위: 주특성·부특성의 대표 특성 기준 (같은 특성이면 한 줄)
  const bis = useClassBis(c?.classId);
  const s1 = topSpec({ talents: c?.talents }), s2 = topSpec({ talents: c?.talents2 ?? undefined });
  const specs = [
    ...(s1 ? [{ label: s2 && s2 !== s1 ? "주특성" : "특성", spec: s1 }] : []),
    ...(s2 && s2 !== s1 ? [{ label: "부특성", spec: s2 }] : []),
  ];
  const owners = useGuildOwners();
  // BiS 현황: 셔츠·휘장·탄환 제외 착용 장비의 주특성 순위 집계 (반지·장신구는 칸마다 따로)
  const counted = (c?.equipment ?? []).filter((e) => !BIS_SKIP.has(e.slot));
  // 특성별 집계 — 직업 BiS 데이터의 모든 특성 (전 직업 공통)
  const countSpec = (spec: string): SpecCount => {
    const rs = counted.map((e) => bisRank(bis, spec, e.itemId)?.rank);
    return { spec, bis: rs.filter((r) => r === 1).length, alt: rs.filter((r) => r != null && r > 1).length };
  };
  // 주특성 먼저, 이어서 BiS 데이터의 나머지 특성
  // 드루이드 야성은 곰(야성(곰)) 목록을 맨 앞·기본값으로
  const bisMain = s1 === "야성" && bis?.specs["야성(곰)"] ? "야성(곰)" : s1;
  const specCounts = bis ? [...(bisMain && bis.specs[bisMain] ? [bisMain] : []), ...Object.keys(bis.specs).filter((sp) => sp !== bisMain)].map(countSpec) : [];
  // 칸 배지: 활성 특성(주·부) 먼저, 이어서 직업의 나머지 모든 특성 (분노 전사도 방어 BiS 템이면 표시)
  const allSpecs = [...specs, ...Object.keys(bis?.specs ?? {}).filter((sp) => !specs.some((s) => s.spec === sp)).map((sp) => ({ label: "기타", spec: sp }))];
  const slot = (k: string, delay: number) => <Slot key={k} item={bySlot.get(k)} delay={delay} bis={bis} specs={allSpecs} owners={owners} />;
  // 레이더: 장비 합산 능력치 (장비 + 착용 효과 + 마법부여) 상위 5축, 그중 최댓값 기준 (WEB_PROJECT 방식)
  const gear = sumGear(c?.equipment);
  const axes = topGearAxes(gear);
  const gearMax = Math.max(1, ...axes.map((a) => a.total));
  const radar: RadarValue[] = axes.map((a) => ({
    label: a.l, v: a.total / gearMax, total: a.total,
    base: gear.base[a.k] ?? 0, spell: gear.spell[a.k] ?? 0, ench: gear.ench[a.k] ?? 0, pct: gear.pct[a.k],
  }));

  return (
    <div className="glass-panel no-scrollbar min-w-0 overflow-y-auto px-2.5 pb-4">
      <div className="-mx-2.5 flex h-10 items-center border-b border-line px-4 text-fl-sm font-bold text-tx1">캐릭터</div>

      <div className="mt-3 grid grid-cols-[150px_1fr] gap-[5px]">
        <div className="flex flex-col gap-[5px]">
          <BisStatus key={`${c?.id}-${bisMain}`} counts={specCounts} mainSpec={bisMain ?? undefined} total={counted.length} />
          <Card label="기어스코어" value="—" help="Forever 산식 확정 후 측정 예정" />
        </div>
        <div className="rounded-[5px] border border-line bg-bg3 px-[10px] py-2">
          <div className="flex items-center gap-1 text-[12px] font-bold tracking-[1px] text-tx2">
            장비 스탯
            <HoverTip label="장비 스탯 기준" tip="착용 장비의 능력치 + 착용 효과 + 영구 마법부여 합계 중 큰 순서 5개. 레벨·특성·버프로 오르는 능력치는 제외됩니다." className="rounded-full">
              <HelpCircle className="h-3 w-3 text-tx3 transition-colors group-hover:text-tx group-focus:text-tx" />
            </HoverTip>
          </div>
          <div key={c?.id} className="h-[120px]">
            {radar.length >= 3 ? <Radar values={radar} color={col} /> : <div className="flex h-full items-center justify-center text-fl-xs text-tx3">장비 능력치 없음</div>}
          </div>
        </div>
      </div>

      {/* 장비 + 모델 (WEB_PROJECT .gear-cols / .model-wrap) */}
      <div className="mt-4 flex items-start justify-center gap-2.5">
        <div className="flex flex-col gap-[9px]">
          {LEFT.map((k, i) => slot(k, i * 25))}
        </div>
        {c ? (
          <ModelViewer c={c} />
        ) : (
          /* 데이터 없는 유저: 모델 자리에 안내 (크기는 ModelViewer와 동일) */
          <div className="flex h-[calc(var(--slot)*8+63px)] w-[calc((var(--slot)*3+6rem)*1.5)] min-w-0 shrink items-center justify-center rounded-[5px] border border-dashed border-line text-fl-sm text-tx3">
            {NO_API_LABEL}
          </div>
        )}
        <div className="flex flex-col gap-[9px]">
          {RIGHT.map((k, i) => slot(k, i * 25 + 12))}
        </div>
      </div>
      <div className="mt-3 flex justify-center gap-[9px]">
        {BOTTOM.map((k, i) => slot(k, 220 + i * 30))}
      </div>
    </div>
  );
}
