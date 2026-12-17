import type { RedFlag } from "./samples";

const HIGH_RISK_PATTERNS: string[] = [
    "non-refundable",
    "non refundable",
    "upfront fee",
    "processing fee before",
    "otp",
    "pin",
    "click this link",
    "account will be suspended",
    "lock-in",
    "forfeit",
    "वापस नहीं",
    "अग्रिम शुल्क",
    "ओटीपी",
    "परत न मिळणारा",
];

export function boostRiskScore(
    baseScore: number,
    text: string,
    flags: RedFlag[]
): number {
    const lower = String(text || "").toLowerCase();
    let hits = 0;

    for (const pattern of HIGH_RISK_PATTERNS) {
        if (lower.includes(pattern)) {
            hits += 1;
        }
    }

    const boosted = baseScore + hits * 6 + Math.min(15, flags.length * 3);
    return Math.max(0, Math.min(100, Math.round(boosted)));
}