export type Language = "en" | "hi" | "mr";

export interface RedFlag {
    quote: string;
    issue: string;
    severity: "High" | "Medium" | "Low";
}

export interface AnalysisResult {
    docType: string;
    riskScore: number;
    verdict: "Safe" | "Negotiate / Clarify" | "High Risk / Likely Scam";
    summary: {
        en: string;
        hi: string;
        mr: string;
    };
    redFlags: RedFlag[];
    actionSteps: string[];
    counterDraft: string;
    disclaimer: string;
}

export const SAMPLE_CASES: {
    id: string;
    title: string;
    category: string;
    sampleText: string;
    result: AnalysisResult;
}[] = [
    {
        id: "rental",
        title: "Rental Agreement Trap",
        category: "Housing / Rent",
        sampleText:
            "11-month residential agreement. Tenant cannot vacate before 8 months; early exit forfeits full 2-month deposit. Flat Rs 12,000 will be deducted from deposit regardless of condition for painting and cleaning.",
        result: {
            docType: "Rental Agreement",
            riskScore: 82,
            verdict: "Negotiate / Clarify",
            summary: {
                en: "Strict 8-month lock-in with full deposit forfeiture and a flat Rs 12,000 deduction even if the flat is kept clean.",
                hi: "8 mahine ka strict lock-in hai jisme pehle nikalne par poora deposit kat sakta hai, aur saaf-suthra rakhne par bhi Rs 12,000 fixed katoti likhi hai.",
                mr: "8 महिन्यांचा कडक लॉक-इन आहे; लवकर गेल्यास पूर्ण ठेव जाऊ शकते आणि घर स्वच्छ ठेवले तरी Rs 12,000 ठराविक कपात लिहिली आहे.",
            },
            redFlags: [
                {
                    quote: "early exit forfeits full 2-month deposit",
                    issue: "Leaving early wipes out the entire deposit instead of fair notice or rent adjustment.",
                    severity: "High",
                },
                {
                    quote: "Flat Rs 12,000 will be deducted ... regardless of condition",
                    issue: "Automatic deduction removes incentive to maintain the property and lacks transparent inspection.",
                    severity: "Medium",
                },
            ],
            actionSteps: [
                "Ask for a shorter lock-in (e.g., 3–6 months) or clear notice-period terms in writing.",
                "Request joint photo/video check-in inspection and actual-bill-based deductions only.",
                "Do not transfer security deposit until revised terms are updated in the draft.",
            ],
            counterDraft:
                "Hello, I am keen to move in. Before signing, could we update the lock-in/exit clause to standard notice terms and make any repainting/repair deduction subject to joint inspection and actual bills?",
            disclaimer:
                "Informational analysis only—not formal legal advice. Consult a qualified advocate for binding contracts.",
        },
    },
    {
        id: "scam",
        title: "Fake Legal / Police Threat",
        category: "Scam Alert",
        sampleText:
            "FINAL NOTICE: Your Aadhaar/SIM/bank account is linked to an illegal parcel. Pay Rs 4,900 compliance clearance fee within 30 minutes via link or face immediate arrest/account freeze.",
        result: {
            docType: "Threat / Scam Message",
            riskScore: 96,
            verdict: "High Risk / Likely Scam",
            summary: {
                en: "Classic urgency-and-fear scam. Official authorities do not demand instant payments via links to stop arrests or account freezes.",
                hi: "Yeh dar aur jaldbazi dikhane wala scam hai. Arrest ya account freeze rokne ke naam par koi official agency link ya turant payment nahi maangti.",
                mr: "हा भीती आणि घाई दाखवणारा स्कॅम आहे. अटक किंवा खाते गोठवणे थांबवण्यासाठी कोणतीही अधिकृत यंत्रणा लिंक किंवा त्वरित पैसे मागत नाही.",
            },
            redFlags: [
                {
                    quote: "Pay Rs 4,900 compliance clearance fee within 30 minutes",
                    issue: "Artificial deadline + fee demand is a hallmark of fraud.",
                    severity: "High",
                },
                {
                    quote: "face immediate arrest/account freeze",
                    issue: "Intimidation tactic designed to make victims act without verifying.",
                    severity: "High",
                },
            ],
            actionSteps: [
                "Do NOT click links, share OTPs/PINs, or send any money.",
                "Block and report the sender; verify bank/account status only inside your official banking app.",
                "If money was lost or threat persists, report on the National Cyber Crime Helpline (1930) / cybercrime.gov.in.",
            ],
            counterDraft:
                "I am not sending payments or clicking links from unverified messages. I will verify any official notice directly through verified channels.",
            disclaimer:
                "Informational safety triage only—not legal or law-enforcement advice.",
        },
    },
];