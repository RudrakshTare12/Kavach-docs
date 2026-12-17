"use client";

import React, { useMemo, useState } from "react";
import { CheckSquare, ShieldCheck, Square } from "lucide-react";
import type { RedFlag } from "@/lib/samples";

interface RiskcalculatorProps {
    baseRiskScore: number;
    redFlags: RedFlag[];
}

export default function Riskcalculator({
                                           baseRiskScore,
                                           redFlags,
                                       }: RiskcalculatorProps) {
    const [selectedIds, setSelectedIds] = useState<string[]>(() =>
        redFlags.map((f, idx) => f.id || `flag-${idx}`)
    );

    const toggleFlag = (id: string) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const { totalDrop, projectedScore } = useMemo(() => {
        const drop = redFlags.reduce((sum, f, idx) => {
            const id = f.id || `flag-${idx}`;
            if (!selectedIds.includes(id)) return sum;
            const itemDrop =
                typeof f.estimatedRiskDrop === "number" && Number.isFinite(f.estimatedRiskDrop)
                    ? f.estimatedRiskDrop
                    : 10;
            return sum + itemDrop;
        }, 0);

        const nextScore = Math.max(0, Math.min(100, Math.round(baseRiskScore - drop)));
        return { totalDrop: drop, projectedScore: nextScore };
    }, [baseRiskScore, redFlags, selectedIds]);

    if (!redFlags || redFlags.length === 0) return null;

    return (
        <div className="rounded-2xl border border-emerald-400/25 bg-slate-950/60 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Projected Risk After Fixes</span>
                </div>
                <div className="text-xs font-bold text-white">
                    {baseRiskScore} → <span className="text-emerald-300">{projectedScore}/100</span>{" "}
                    <span className="text-[11px] font-normal text-slate-400">
            (-{totalDrop} pts)
          </span>
                </div>
            </div>

            <div className="space-y-2">
                {redFlags.map((flag, idx) => {
                    const id = flag.id || `flag-${idx}`;
                    const checked = selectedIds.includes(id);
                    const dropVal =
                        typeof flag.estimatedRiskDrop === "number" &&
                        Number.isFinite(flag.estimatedRiskDrop)
                            ? flag.estimatedRiskDrop
                            : 10;

                    return (
                        <button
                            key={id}
                            type="button"
                            onClick={() => toggleFlag(id)}
                            className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left text-xs text-slate-200 transition hover:bg-white/10"
                        >
              <span className="flex items-center gap-2">
                {checked ? (
                    <CheckSquare className="h-4 w-4 shrink-0 text-emerald-300" />
                ) : (
                    <Square className="h-4 w-4 shrink-0 text-slate-400" />
                )}
                  <span>{flag.title || flag.clause || flag.reason || "Clause"}</span>
              </span>
                            <span className="shrink-0 rounded-md bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
                -{dropVal}
              </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}