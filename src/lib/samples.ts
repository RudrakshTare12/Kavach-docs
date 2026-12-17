export type Language = "EN" | "HI" | "MR";

export type SampleCategory = "rental" | "loan" | "scam";

export interface RedFlag {
    id?: string;
    title?: string;
    clause?: string;
    quote?: string;
    reason?: string;
    howToRefine?: string;
    indianLaw?: string;
    severity?: string;
    estimatedRiskDrop?: number;
}

export interface LegalPopup {
    applicableLaws: string[];
    userRights: string[];
    howToDefend: string[];
    violatedLaws: string[];
}

export interface SampleItem {
    id: string;
    category: SampleCategory;
    title: string;
    text: string;
    redFlags: RedFlag[];
}

export interface AnalysisResult {
    riskScore: number;
    verdict: string;
    summary: string;
    redFlags: RedFlag[];
    recommendations: string[];
    legalPopup?: LegalPopup;
}

export const SAMPLES: SampleItem[] = [
    {
        id: "rental-sample",
        category: "rental",
        title: "Residential Rental Clause Check",
        text: "11-month residential lease agreement. Security deposit is 3 months rent, non-refundable if vacated before 10 months, plus 15% annual lock-in penalty and unilateral landlord entry notice of 2 hours.",
        redFlags: [
            {
                id: "rent-1",
                title: "Non-Refundable Deposit & Lock-In Forfeiture",
                quote:
                    "Security deposit is 3 months rent, non-refundable if vacated before 10 months",
                reason:
                    "Blocking deposit refund over early exit or lock-in creates heavy financial risk for the tenant.",
                howToRefine:
                    "Make deposit refundable at handover subject only to documented unpaid rent or verified actual damage.",
                indianLaw:
                    "Model Tenancy Act, 2021 (where state-adopted), Indian Contract Act, 1872 (Sec. 74), and Consumer Protection Act, 2019.",
                severity: "HIGH",
                estimatedRiskDrop: 25,
            },
            {
                id: "rent-2",
                title: "Short-Notice Unilateral Entry",
                quote: "unilateral landlord entry notice of 2 hours",
                reason:
                    "Short-notice entry disrupts privacy and peaceful possession of the rented home.",
                howToRefine:
                    "Require at least 24 hours' prior notice and mutually convenient inspection timings except in emergencies.",
                indianLaw:
                    "Model Tenancy Act, 2021 (where state-adopted) and residential tenancy fair-use principles.",
                severity: "MEDIUM",
                estimatedRiskDrop: 12,
            },
        ],
    },
    {
        id: "loan-sample",
        category: "loan",
        title: "Instant Loan Fee & Interest Check",
        text: "Instant personal loan approved for Rs 50,000 at 2.4% flat monthly interest with Rs 2,500 upfront processing fee before disbursement and mandatory auto-debit mandate.",
        redFlags: [
            {
                id: "loan-1",
                title: "Upfront Fee Before Disbursal & Flat Rate",
                quote:
                    "2.4% flat monthly interest with Rs 2,500 upfront processing fee before disbursement",
                reason:
                    "Flat monthly interest costs significantly more than reducing balance, and paying upfront before loan credit carries high risk.",
                howToRefine:
                    "Verify reducing-balance interest, full APR, and Key Facts Statement (KFS) in writing before paying any fee or signing auto-debit.",
                indianLaw:
                    "RBI Fair Practices Code, Key Facts Statement (KFS) norms, and Consumer Protection Act, 2019.",
                severity: "HIGH",
                estimatedRiskDrop: 25,
            },
        ],
    },
    {
        id: "scam-sample",
        category: "scam",
        title: "Urgent KYC & Link Fraud Check",
        text: "URGENT: Your bank KYC & electricity connection will be suspended tonight. Click this verification link and enter OTP to keep service active.",
        redFlags: [
            {
                id: "scam-1",
                title: "Fake Urgency, Link & OTP Request",
                quote:
                    "Click this verification link and enter OTP to keep service active",
                reason:
                    "Artificial panic combined with external links or OTP/credential requests is a classic fraud pattern.",
                howToRefine:
                    "Do not click unverified links or share OTPs; check status directly on the official bank or utility app/website.",
                indianLaw:
                    "Consumer Protection Act, 2019 (Unfair/Deceptive Trade Practice), Information Technology Act, and cyber helpline 1930.",
                severity: "HIGH",
                estimatedRiskDrop: 30,
            },
        ],
    },
];