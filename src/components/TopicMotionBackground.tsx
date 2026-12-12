"use client";

import React from "react";
import { Home, Landmark, ShieldAlert, ShieldCheck } from "lucide-react";

export type TopicMode = "rental" | "loan" | "scam" | "safe";

interface TopicMotionBackgroundProps {
    topic: TopicMode;
}

const TOPIC_THEMES: Record<
    TopicMode,
    {
        bgClass: string;
        blobOne: string;
        blobTwo: string;
        accentText: string;
        badgeBg: string;
        label: string;
        Icon: React.ComponentType<{ className?: string }>;
    }
> = {
    rental: {
        bgClass: "from-slate-950 via-indigo-950 to-slate-900",
        blobOne: "bg-indigo-500/20",
        blobTwo: "bg-cyan-400/15",
        accentText: "text-cyan-300",
        badgeBg: "bg-indigo-500/15 border-indigo-400/30",
        label: "Rental & Lease Shield",
        Icon: Home,
    },
    loan: {
        bgClass: "from-slate-950 via-amber-950/70 to-slate-900",
        blobOne: "bg-amber-500/20",
        blobTwo: "bg-orange-400/15",
        accentText: "text-amber-300",
        badgeBg: "bg-amber-500/15 border-amber-400/30",
        label: "Loan & Finance Guard",
        Icon: Landmark,
    },
    scam: {
        bgClass: "from-slate-950 via-rose-950/75 to-slate-900",
        blobOne: "bg-rose-500/20",
        blobTwo: "bg-red-400/15",
        accentText: "text-rose-300",
        badgeBg: "bg-rose-500/15 border-rose-400/30",
        label: "Scam & Fraud Radar",
        Icon: ShieldAlert,
    },
    safe: {
        bgClass: "from-slate-950 via-emerald-950/70 to-slate-900",
        blobOne: "bg-emerald-500/20",
        blobTwo: "bg-teal-400/15",
        accentText: "text-emerald-300",
        badgeBg: "bg-emerald-500/15 border-emerald-400/30",
        label: "Verified Safe Status",
        Icon: ShieldCheck,
    },
};

export default function TopicMotionBackground({
                                                  topic,
                                              }: TopicMotionBackgroundProps) {
    const theme = TOPIC_THEMES[topic];
    const ActiveIcon = theme.Icon;

    return (
        <div
            aria-hidden="true"
            className={`pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-br ${theme.bgClass} transition-colors duration-700`}
        >
            <div
                className="animate-drift-grid absolute inset-0 opacity-20"
                style={{
                    backgroundImage:
                        "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
                    backgroundSize: "48px 48px",
                }}
            />

            <div
                className={`animate-float-slow absolute -top-24 -left-20 h-80 w-80 rounded-full blur-3xl transition-colors duration-700 ${theme.blobOne}`}
            />
            <div
                className={`animate-float-reverse absolute -right-14 -bottom-14 h-96 w-96 rounded-full blur-3xl transition-colors duration-700 ${theme.blobTwo}`}
            />

            <div
                className={`animate-float-slow fixed right-6 bottom-6 hidden items-center gap-2.5 rounded-full border px-4 py-2 text-xs font-medium backdrop-blur-md transition-all duration-500 sm:flex ${theme.badgeBg} ${theme.accentText}`}
            >
                <ActiveIcon className="h-4 w-4" />
                <span>{theme.label}</span>
            </div>
        </div>
    );
}