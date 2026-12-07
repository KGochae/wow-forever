"use client";

import { spellIcon, type SynergyProvider } from "@/lib/raid-synergy";
import { cn } from "@/lib/utils";

/**
 * 스킬 아이콘 (툴팁은 쓰는 쪽에서 — 공대 스킬 요약은 hover 시 게임 원문 설명)
 */
export function SkillIcon({ p, className, dim }: { p: SynergyProvider; className?: string; dim?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={spellIcon(p.icon, "small")}
      alt={p.name}
      loading="lazy"
      className={cn("rounded-[3px] border border-black/70", dim && "opacity-50 grayscale", className)}
    />
  );
}
