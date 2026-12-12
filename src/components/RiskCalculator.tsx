"use client";

import React, { useMemo } from "react";
import type { RedFlag } from "@/lib/samples";

interface Props {
    baseRisk: number;
    redFlags: RedFlag[];
    mitigatedFlags: Record<number, boolean>;
}

export function RiskCalculator({
                                   baseRisk,
                                   redFlags,
                                   mitigatedFlags,
                               }: Props) {
    const { finalRisk, savedPoints, breakdown } = useMemo(() => {
        const saved = redFlags.reduce(
            (sum, f, i) => (mitigatedFlags[i] ? sum + f.estimatedRiskDrop : sum),
            0
        );
        const final = Math.max(5, Math.min(100, baseRisk - saved));

        return {
            finalRisk: final,
            savedPoints: saved,
            breakdown: redFlags.map((f, i) => ({
                flag: f.quote,
                potential: f.estimatedRiskDrop,
                mitigated: mitigatedFlags[i] || false,
            })),
        };
    }, [baseRisk, redFlags, mitigatedFlags]);

    const riskColor =
        finalRisk >= 70
            ? "text-rose-600"
            : finalRisk >= 40
                ? "text-amber-600"
                : "text-emerald-600";

    const riskBgColor =
        finalRisk >= 70
            ? "bg-rose-50 border-rose-200"
            : finalRisk >= 40
                ? "bg-amber-50 border-amber-200"
                : "bg-emerald-50 border-emerald-200";

    return (
        <div className={`border rounded-xl p-4 space-y-3 ${riskBgColor}`}>
            <h3 className="text-sm font-semibold text-slate-900">
                📊 Risk Reduction Breakdown
            </h3>

            <div className="space-y-2 max-h-48 overflow-y-auto">
                {breakdown.map((item, i) => (
                    <div key={i} className="flex justify-between text-xs">
                        <span className="text-slate-700 truncate flex-1">{item.flag}</span>
                        <span
                            className={`font-semibold flex-shrink-0 ml-2 ${
                                item.mitigated ? "text-emerald-600" : "text-slate-500"
                            }`}
                        >
              {item.mitigated ? `−${item.potential}` : `+${item.potential}`}
            </span>
                    </div>
                ))}
            </div>

            <div className="border-t pt-2 flex justify-between font-semibold">
                <span className="text-slate-900">Final Risk Score:</span>
                <span className={`text-lg ${riskColor}`}>{finalRisk}/100</span>
            </div>

            {savedPoints > 0 && (
                <p className="text-xs text-emerald-700 bg-white bg-opacity-50 rounded px-2 py-1">
                    ✅ You've reduced risk by <strong>{savedPoints} points</strong> by
                    addressing these issues!
                </p>
            )}
        </div>
    );
}