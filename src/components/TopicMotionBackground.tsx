"use client";

import React from "react";

export type TopicMode = "rental" | "loan" | "scam" | "safe";

interface TopicMotionBackgroundProps {
    topic?: TopicMode;
}

export default function TopicMotionBackground({
                                                  topic = "rental",
                                              }: TopicMotionBackgroundProps) {
    const accentMap: Record<
        TopicMode,
        { primary: string; secondary: string; tertiary: string }
    > = {
        rental: {
            primary: "rgba(34, 211, 238, 0.14)", // cyan
            secondary: "rgba(99, 102, 241, 0.12)", // indigo
            tertiary: "rgba(168, 85, 247, 0.08)", // soft violet/magenta
        },
        loan: {
            primary: "rgba(251, 191, 36, 0.14)", // amber
            secondary: "rgba(56, 189, 248, 0.11)", // sky
            tertiary: "rgba(244, 63, 94, 0.08)", // soft rose
        },
        scam: {
            primary: "rgba(244, 63, 94, 0.15)", // rose
            secondary: "rgba(168, 85, 247, 0.12)", // purple/magenta
            tertiary: "rgba(251, 146, 60, 0.09)", // warm orange
        },
        safe: {
            primary: "rgba(52, 211, 153, 0.14)", // emerald
            secondary: "rgba(34, 211, 238, 0.11)", // cyan
            tertiary: "rgba(59, 130, 246, 0.08)", // blue
        },
    };

    const palette = accentMap[topic] ?? accentMap.rental;

    return (
        <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-slate-950"
        >
            <style>{`
        @keyframes kavachDriftSlowA {
          0%, 100% {
            transform: translate3d(0px, 0px, 0) scale(1);
          }
          50% {
            transform: translate3d(38px, -28px, 0) scale(1.08);
          }
        }
        @keyframes kavachDriftSlowB {
          0%, 100% {
            transform: translate3d(0px, 0px, 0) scale(1);
          }
          50% {
            transform: translate3d(-34px, 26px, 0) scale(1.06);
          }
        }
        @keyframes kavachGridPulse {
          0%, 100% {
            opacity: 0.12;
          }
          50% {
            opacity: 0.22;
          }
        }
        .kavach-orb-a {
          animation: kavachDriftSlowA 14s ease-in-out infinite;
        }
        .kavach-orb-b {
          animation: kavachDriftSlowB 18s ease-in-out infinite;
        }
        .kavach-orb-c {
          animation: kavachDriftSlowA 22s ease-in-out infinite reverse;
        }
        .kavach-subtle-grid {
          animation: kavachGridPulse 9s ease-in-out infinite;
          background-image:
            linear-gradient(to right, rgba(255, 255, 255, 0.03) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255, 255, 255, 0.03) 1px, transparent 1px);
          background-size: 48px 48px;
        }
      `}</style>

            {/* Base dark slate & subtle theme tint */}
            <div
                className="absolute inset-0 transition-colors duration-700"
                style={{
                    background:
                        "radial-gradient(circle at 50% 15%, rgba(30, 41, 59, 0.55), rgba(2, 6, 23, 0.98) 75%)",
                }}
            />

            {/* Subtle animated dot/line mesh */}
            <div className="kavach-subtle-grid absolute inset-0" />

            {/* Soft drifting ambient orbs (same dark palette, smooth motion) */}
            <div
                className="kavach-orb-a absolute -top-24 -left-24 h-96 w-96 rounded-full blur-3xl transition-colors duration-700"
                style={{ background: palette.primary }}
            />
            <div
                className="kavach-orb-b absolute top-1/3 -right-28 h-[28rem] w-[28rem] rounded-full blur-3xl transition-colors duration-700"
                style={{ background: palette.secondary }}
            />
            <div
                className="kavach-orb-c absolute -bottom-32 left-1/4 h-96 w-96 rounded-full blur-3xl transition-colors duration-700"
                style={{ background: palette.tertiary }}
            />
        </div>
    );
}