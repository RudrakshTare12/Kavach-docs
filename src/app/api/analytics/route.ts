import { NextRequest, NextResponse } from "next/server";

export interface AnalyticsEvent {
    event: string;
    language: string;
    verdict: string;
    riskScore: number;
    provider: string;
    timestamp: string;
    inputLength?: number;
    processingTimeMs?: number;
}

const events: AnalyticsEvent[] = [];

export async function POST(req: NextRequest) {
    try {
        const body = (await req.json()) as AnalyticsEvent;

        const enriched: AnalyticsEvent = {
            ...body,
            timestamp: new Date().toISOString(),
        };

        events.push(enriched);

        if (events.length > 1000) {
            events.shift();
        }

        console.log("[ANALYTICS]", JSON.stringify(enriched, null, 2));

        return NextResponse.json({ success: true, eventId: Date.now() });
    } catch (err) {
        console.error("Analytics error:", err);
        return NextResponse.json(
            { error: "Failed to log event" },
            { status: 500 }
        );
    }
}

export async function GET() {
    const stats = {
        totalEvents: events.length,
        byLanguage: {
            en: events.filter((e) => e.language === "en").length,
            hi: events.filter((e) => e.language === "hi").length,
            mr: events.filter((e) => e.language === "mr").length,
        },
        byVerdict: {
            safe: events.filter((e) => e.verdict === "Safe").length,
            negotiate: events.filter(
                (e) => e.verdict === "Negotiate / Clarify"
            ).length,
            scam: events.filter((e) => e.verdict === "High Risk / Likely Scam")
                .length,
        },
        averageRiskScore:
            events.length > 0
                ? parseFloat(
                    (
                        events.reduce((sum, e) => sum + e.riskScore, 0) / events.length
                    ).toFixed(1)
                )
                : 0,
    };

    return NextResponse.json(stats);
}