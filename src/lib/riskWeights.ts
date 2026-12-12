/**
 * Phrase-Level Risk Weighting System
 * Dynamically boosts risk scores based on specific high-risk phrases
 * found in rental agreements, loan offers, and scam messages.
 *
 * This ensures consistent, explainable risk scoring backed by
 * Indian legal/consumer protection patterns.
 */

export interface PhraseRiskEntry {
    weight: number;
    category: "rental" | "loan" | "scam";
    severity: "High" | "Medium" | "Low";
}

export const PHRASE_RISK_WEIGHTS: Record<string, PhraseRiskEntry> = {
    // ============= RENTAL AGREEMENTS =============
    "immediate eviction": {
        weight: 25,
        category: "rental",
        severity: "High",
    },
    "eviction without notice": {
        weight: 25,
        category: "rental",
        severity: "High",
    },
    "without notice": {
        weight: 20,
        category: "rental",
        severity: "High",
    },
    "forfeiture of deposit": {
        weight: 22,
        category: "rental",
        severity: "High",
    },
    "forfeits full": {
        weight: 20,
        category: "rental",
        severity: "High",
    },
    "deposit forfeited": {
        weight: 22,
        category: "rental",
        severity: "High",
    },
    "arbitrary": {
        weight: 15,
        category: "rental",
        severity: "Medium",
    },
    "at landlord's discretion": {
        weight: 16,
        category: "rental",
        severity: "Medium",
    },
    "landlord's discretion": {
        weight: 16,
        category: "rental",
        severity: "Medium",
    },
    "lock-in period": {
        weight: 14,
        category: "rental",
        severity: "Medium",
    },
    "early exit": {
        weight: 13,
        category: "rental",
        severity: "Medium",
    },
    "flat deduction": {
        weight: 12,
        category: "rental",
        severity: "Medium",
    },
    "regardless of condition": {
        weight: 14,
        category: "rental",
        severity: "Medium",
    },
    "no prior notice": {
        weight: 16,
        category: "rental",
        severity: "Medium",
    },
    "right to enter": {
        weight: 10,
        category: "rental",
        severity: "Low",
    },

    // ============= INSTANT LOANS & FINANCIAL OFFERS =============
    "upfront processing fee": {
        weight: 22,
        category: "loan",
        severity: "High",
    },
    "upfront fee": {
        weight: 22,
        category: "loan",
        severity: "High",
    },
    "pay before disbursement": {
        weight: 24,
        category: "loan",
        severity: "High",
    },
    "non-refundable": {
        weight: 18,
        category: "loan",
        severity: "Medium",
    },
    "mandatory insurance": {
        weight: 18,
        category: "loan",
        severity: "Medium",
    },
    "cannot be declined": {
        weight: 16,
        category: "loan",
        severity: "Medium",
    },
    "auto-debit": {
        weight: 14,
        category: "loan",
        severity: "Medium",
    },
    "auto-debit mandate": {
        weight: 16,
        category: "loan",
        severity: "Medium",
    },
    "standing instruction": {
        weight: 14,
        category: "loan",
        severity: "Medium",
    },
    "₹500 per day": {
        weight: 20,
        category: "loan",
        severity: "High",
    },
    "per failed attempt": {
        weight: 18,
        category: "loan",
        severity: "High",
    },
    "failed debit charge": {
        weight: 16,
        category: "loan",
        severity: "Medium",
    },
    "rollover": {
        weight: 15,
        category: "loan",
        severity: "Medium",
    },
    "loan rollover": {
        weight: 16,
        category: "loan",
        severity: "Medium",
    },
    "interest resets": {
        weight: 14,
        category: "loan",
        severity: "Medium",
    },
    "salary account linkage": {
        weight: 20,
        category: "loan",
        severity: "High",
    },
    "monitor your spending": {
        weight: 18,
        category: "loan",
        severity: "High",
    },
    "data shared with": {
        weight: 17,
        category: "loan",
        severity: "High",
    },
    "partner companies": {
        weight: 15,
        category: "loan",
        severity: "Medium",
    },
    "fine print": {
        weight: 12,
        category: "loan",
        severity: "Medium",
    },
    "hidden charges": {
        weight: 16,
        category: "loan",
        severity: "Medium",
    },

    // ============= SCAMS & EXTORTION MESSAGES =============
    "click here immediately": {
        weight: 28,
        category: "scam",
        severity: "High",
    },
    "click immediately": {
        weight: 26,
        category: "scam",
        severity: "High",
    },
    "verify otp": {
        weight: 26,
        category: "scam",
        severity: "High",
    },
    "confirm otp": {
        weight: 25,
        category: "scam",
        severity: "High",
    },
    "share otp": {
        weight: 26,
        category: "scam",
        severity: "High",
    },
    "parcel arrested": {
        weight: 25,
        category: "scam",
        severity: "High",
    },
    "parcel arrest": {
        weight: 25,
        category: "scam",
        severity: "High",
    },
    "confirm upi": {
        weight: 24,
        category: "scam",
        severity: "High",
    },
    "verify upi": {
        weight: 24,
        category: "scam",
        severity: "High",
    },
    "pay upfront": {
        weight: 23,
        category: "scam",
        severity: "High",
    },
    "immediate arrest": {
        weight: 24,
        category: "scam",
        severity: "High",
    },
    "account freeze": {
        weight: 22,
        category: "scam",
        severity: "High",
    },
    "account frozen": {
        weight: 22,
        category: "scam",
        severity: "High",
    },
    "limited time offer": {
        weight: 17,
        category: "scam",
        severity: "Medium",
    },
    "within 30 minutes": {
        weight: 20,
        category: "scam",
        severity: "High",
    },
    "within 1 hour": {
        weight: 18,
        category: "scam",
        severity: "High",
    },
    "within 24 hours": {
        weight: 14,
        category: "scam",
        severity: "Medium",
    },
    "urgent action": {
        weight: 16,
        category: "scam",
        severity: "Medium",
    },
    "final notice": {
        weight: 15,
        category: "scam",
        severity: "Medium",
    },
    "click link": {
        weight: 18,
        category: "scam",
        severity: "High",
    },
    "confirm identity": {
        weight: 16,
        category: "scam",
        severity: "High",
    },
    "verify identity": {
        weight: 16,
        category: "scam",
        severity: "High",
    },
    "aadhaar linked": {
        weight: 14,
        category: "scam",
        severity: "Medium",
    },
    "sim linked": {
        weight: 14,
        category: "scam",
        severity: "Medium",
    },
    "bank account linked": {
        weight: 14,
        category: "scam",
        severity: "Medium",
    },
    "illegal parcel": {
        weight: 20,
        category: "scam",
        severity: "High",
    },
    "illegal shipment": {
        weight: 20,
        category: "scam",
        severity: "High",
    },
    "customs clearance": {
        weight: 16,
        category: "scam",
        severity: "Medium",
    },
    "compliance fee": {
        weight: 18,
        category: "scam",
        severity: "High",
    },
    "clearance fee": {
        weight: 18,
        category: "scam",
        severity: "High",
    },
};

export function boostRiskScore(
    baseScore: number,
    text: string,
    language: "en" | "hi" | "mr"
): {
    adjustedScore: number;
    triggers: string[];
    scoreBoost: number;
} {
    const lowerText = text.toLowerCase();
    const triggers: string[] = [];
    let scoreBoost = 0;

    const sortedPhrases = Object.entries(PHRASE_RISK_WEIGHTS).sort(
        (a, b) => b[1].weight - a[1].weight
    );

    for (const [phrase, { weight }] of sortedPhrases) {
        if (lowerText.includes(phrase)) {
            triggers.push(phrase);
            scoreBoost += weight;
        }
    }

    const cappedBoost = Math.min(scoreBoost, 50);
    const adjustedScore = Math.min(100, baseScore + cappedBoost);

    return {
        adjustedScore: Math.round(adjustedScore),
        triggers: [...new Set(triggers)].slice(0, 5),
        scoreBoost: cappedBoost,
    };
}

export function getPhraseSeverity(phrase: string): "High" | "Medium" | "Low" {
    const lowerPhrase = phrase.toLowerCase();
    for (const [key, entry] of Object.entries(PHRASE_RISK_WEIGHTS)) {
        if (lowerPhrase.includes(key)) {
            return entry.severity;
        }
    }
    return "Medium";
}

export function getPhraseCategory(
    phrase: string
): "rental" | "loan" | "scam" | null {
    const lowerPhrase = phrase.toLowerCase();
    for (const [key, entry] of Object.entries(PHRASE_RISK_WEIGHTS)) {
        if (lowerPhrase.includes(key)) {
            return entry.category;
        }
    }
    return null;
}