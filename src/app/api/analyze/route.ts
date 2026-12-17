import { NextRequest, NextResponse } from "next/server";
import { SAMPLES } from "@/lib/samples";
import { boostRiskScore } from "@/lib/riskWeights";
import { enrichRedFlagsWithLegal } from "@/lib/redFlagDatabase";
import { generateReplyDraft } from "@/lib/Replydraft";
import type { Language, AnalysisResult, RedFlag } from "@/lib/samples";

type DomainTopic = "rental" | "loan" | "scam";

interface RiskBreakdown {
    financialTrap: number;
    unfairTerms: number;
    privacyOrScamPressure: number;
    clarityAndVerifiability: number;
}

interface SeverityCounts {
    high: number;
    medium: number;
    low: number;
}

interface RiskyLineItem {
    id: string;
    exactLine: string;
    issue: string;
    howToRefine: string;
    indianLaw: string;
    severity: "HIGH" | "MEDIUM" | "LOW";
}

interface DomainMismatchInfo {
    isMismatch: boolean;
    selectedTopic: DomainTopic;
    detectedDomain: DomainTopic | "unknown";
    message: string;
}

export interface LegalPopupPayload {
    applicableLaws: string[];
    userRights: string[];
    howToDefend: string[];
    violatedLaws: string[];
}

type EnrichedAnalysisPayload = AnalysisResult & {
    riskBreakdown: RiskBreakdown;
    severityCounts: SeverityCounts;
    riskyLines: RiskyLineItem[];
    refinementSuggestions: string[];
    domainMismatch: DomainMismatchInfo;
    legalPopup: LegalPopupPayload;
};

async function withTimeout<T>(
    promise: Promise<T>,
    timeoutMs: number = 12000
): Promise<T> {
    if (timeoutMs <= 0) {
        throw new Error("Timeout must be greater than 0");
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
            reject(new Error(`Operation timed out after ${timeoutMs}ms`));
        }, timeoutMs);
    });

    try {
        return await Promise.race([promise, timeoutPromise]);
    } finally {
        if (timer) clearTimeout(timer);
    }
}

function normalizeLanguage(rawLang: unknown): Language {
    if (typeof rawLang !== "string") return "EN" as Language;
    const upper = rawLang.trim().toUpperCase();
    if (upper === "HI" || upper === "HINDI") return "HI" as Language;
    if (upper === "MR" || upper === "MARATHI") return "MR" as Language;
    return "EN" as Language;
}

function normalizeTopic(rawTopic: unknown): DomainTopic {
    if (typeof rawTopic !== "string") return "rental";
    const lower = rawTopic.trim().toLowerCase();
    if (
        lower.includes("loan") ||
        lower.includes("credit") ||
        lower.includes("emi")
    ) {
        return "loan";
    }
    if (
        lower.includes("scam") ||
        lower.includes("fraud") ||
        lower.includes("phish") ||
        lower.includes("message")
    ) {
        return "scam";
    }
    return "rental";
}

function clampScore(value: unknown, fallback: number): number {
    const num = Number(value);
    if (!Number.isFinite(num)) {
        return Math.max(0, Math.min(100, Math.round(fallback)));
    }
    return Math.max(0, Math.min(100, Math.round(num)));
}

function normalizeSeverity(
    raw: unknown,
    fallbackScore: number
): "HIGH" | "MEDIUM" | "LOW" {
    const s = String(raw ?? "").toUpperCase();
    if (s.includes("HIGH") || s.includes("CRITICAL")) return "HIGH";
    if (s.includes("LOW")) return "LOW";
    if (s.includes("MED")) return "MEDIUM";
    return fallbackScore >= 70 ? "HIGH" : fallbackScore >= 40 ? "MEDIUM" : "LOW";
}

function computeDeterministicBaseScore(
    text: string,
    topic: DomainTopic,
    fileName?: string
): number {
    const combined = `${text} ${fileName || ""}`.toLowerCase();
    if (!combined.trim()) return 60;

    let score = topic === "scam" ? 55 : 48;

    const riskPatterns: Array<{ pattern: RegExp; weight: number }> = [
        { pattern: /non-refundable|non refundable/i, weight: 14 },
        { pattern: /lock-in|lock in/i, weight: 10 },
        { pattern: /penalty|penal|fine/i, weight: 9 },
        {
            pattern:
                /unilateral|sole discretion|without prior notice|any time|anytime/i,
            weight: 10,
        },
        {
            pattern: /upfront|advance fee|processing fee|registration fee/i,
            weight: 12,
        },
        { pattern: /auto-debit|nach|mandate/i, weight: 9 },
        {
            pattern: /otp|pin|password|kyc|click.*link|urgent|suspended/i,
            weight: 16,
        },
        { pattern: /20%|24%|3%|15%/i, weight: 7 },
    ];

    for (const item of riskPatterns) {
        if (item.pattern.test(combined)) {
            score += item.weight;
        }
    }

    return Math.max(15, Math.min(95, score));
}

function getDefaultLegalPopup(
    topic: DomainTopic,
    language: Language
): LegalPopupPayload {
    const code = String(language).toUpperCase();

    if (code === "HI") {
        if (topic === "loan") {
            return {
                applicableLaws: [
                    "RBI Fair Practices Code व Key Facts Statement (KFS) दिशा-निर्देश",
                    "Consumer Protection Act, 2019 (अनुचित अनुबंध व अनुचित व्यापार प्रथाएं)",
                    "Indian Contract Act, 1872 (Sec. 23 व Sec. 74)",
                ],
                userRights: [
                    "सभी शुल्कों, ब्याज दर (APR), पेनल्टी और प्रीपेमेंट नियमों की स्पष्ट लिखित जानकारी पाने का अधिकार।",
                    "अनुचित या एकतरफा शर्तों व छुपे शुल्कों के विरुद्ध शिकायत दर्ज करने का अधिकार।",
                ],
                howToDefend: [
                    "बिना लिखित KFS और स्पष्ट शुल्क विवरण के किसी भी लोन या ऑटो-डेबिट पर सहमति न दें।",
                    "सभी चैट, ईमेल, रसीदें और सैंक्शन लेटर सुरक्षित रखें; विवाद होने पर नोडल अधिकारी / लोकपाल या Consumer Helpline का सहारा लें।",
                ],
                violatedLaws: [
                    "यदि शुल्क या ब्याज छिपाया जा रहा है या भ्रामक वादे किए जा रहे हैं, तो यह RBI Fair Practices Code और Consumer Protection Act, 2019 (Unfair Trade Practice) के सिद्धांतों का उल्लंघन है।",
                    "अत्यधिक या अनुचित जुर्माने की शर्तें Indian Contract Act, 1872 (Sec. 74) व अनुचित अनुबंध नियमों के विपरीत मानी जा सकती हैं।",
                ],
            };
        }
        if (topic === "scam") {
            return {
                applicableLaws: [
                    "Consumer Protection Act, 2019 (Unfair / Deceptive Trade Practice)",
                    "Information Technology Act, 2000 व भारतीय साइबर अपराध कानून",
                    "RBI साइबर सुरक्षा व UPI/बैंक सुरक्षा नियम",
                ],
                userRights: [
                    "भ्रामक दावों, नकली तात्कालिकता और धोखाधड़ीपूर्ण मांगों से सुरक्षित रहने का अधिकार।",
                    "साइबर फ्रॉड होने पर तुरंत शिकायत दर्ज कर खाते/लेनदेन पर कार्रवाई कराने का अधिकार।",
                ],
                howToDefend: [
                    "OTP, PIN, पासवर्ड या संदिग्ध लिंक पर क्लिक करने से बचें और आधिकारिक ऐप/वेबसाइट से ही सत्यापन करें।",
                    "संदिग्ध नंबर/लिंक को ब्लॉक करें और किसी भी धोखाधड़ी पर 1930 या cybercrime.gov.in पर तुरंत रिपोर्ट करें।",
                ],
                violatedLaws: [
                    "झूठे दावों या नकली डर से पैसा/जानकारी ऐंठने का प्रयास Consumer Protection Act, 2019 और IT Act के अंतर्गत अवैध/दंडनीय श्रेणी में आता है।",
                ],
            };
        }
        return {
            applicableLaws: [
                "Model Tenancy Act, 2021 (जहाँ राज्य में लागू हो — डिपॉज़िट व कब्ज़ा वापसी नियम)",
                "Indian Contract Act, 1872 (Sec. 23 व Sec. 74: विधि विरुद्ध/अत्यधिक दंड शर्तें)",
                "Consumer Protection Act, 2019 (अनुचित शर्तें व सेवा/अनुबंध विवाद)",
            ],
            userRights: [
                "डिपॉज़िट की वापसी, नोटिस अवधि और नुकसान की वास्तविक जांच के आधार पर उचित व्यवहार पाने का अधिकार।",
                "बिना उचित कानूनी प्रक्रिया या स्पष्ट समझौते के मनमानी कटौती या जबरन बेदखली का विरोध करने का अधिकार।",
            ],
            howToDefend: [
                "हस्ताक्षर से पहले अत्यधिक डिपॉज़िट, एकतरफा लॉक-इन और मनमानी कटौती वाली पंक्तियों में लिखित संशोधन करवाएं।",
                "किराया, डिपॉज़िट और कमरा/घर सौंपने के समय की फोटो/वीडियो व लिखित रसीद संभालकर रखें।",
            ],
            violatedLaws: [
                "जहाँ राज्य में Model Tenancy Act लागू है, वहाँ अतिरिक्त डिपॉज़िट या बिना कारण डिपॉज़िट रोकना उसके नियमों के विरुद्ध हो सकता है।",
                "अत्यधिक या एकतरफा जुर्माना/कटौती Indian Contract Act, 1872 (Sec. 74) व अनुचित अनुबंध मानकों के विरुद्ध जा सकती है।",
            ],
        };
    }

    if (code === "MR") {
        if (topic === "loan") {
            return {
                applicableLaws: [
                    "RBI Fair Practices Code आणि Key Facts Statement (KFS) नियम",
                    "Consumer Protection Act, 2019 (अनुचित करार आणि व्यापार प्रथा)",
                    "Indian Contract Act, 1872 (कलम २३ आणि कलम ७४)",
                ],
                userRights: [
                    "सर्व शुल्क, व्याजदर, दंड आणि अटींची स्पष्ट लेखी माहिती मिळवण्याचा अधिकार.",
                    "अनुचित अटी आणि फसव्या शुल्काविरोधात तक्रार करण्याचा अधिकार.",
                ],
                howToDefend: [
                    "लेखी KFS आणि स्पष्ट अटींशिवाय कोणताही करार किंवा ऑटो-डेबिट मंजूर करू नका.",
                    "सर्व कागदपत्रे, पावत्या आणि मेसेज जतन ठेवा; तक्रारीसाठी अधिकृत तक्रार निवारण यंत्रणेचा वापर करा.",
                ],
                violatedLaws: [
                    "लपलेले शुल्क किंवा दिशाभूल करणारे दावे हे RBI Fair Practices Code व Consumer Protection Act, 2019 (Unfair Trade Practice) च्या विरोधात आहेत.",
                ],
            };
        }
        if (topic === "scam") {
            return {
                applicableLaws: [
                    "Consumer Protection Act, 2019 (Deceptive / Unfair Trade Practice)",
                    "Information Technology Act, 2000 आणि सायबर सुरक्षा नियम",
                ],
                userRights: [
                    "खोट्या धाकापासून आणि फसव्या संदेशांपासून सुरक्षित राहण्याचा अधिकार.",
                    "सायबर फसवणुकीवर त्वरित तक्रार नोंदवण्याचा अधिकार.",
                ],
                howToDefend: [
                    "OTP, PIN किंवा संशयास्पद लिंकवर क्लिक करू नका; अधिकृत माध्यमातून पडताळणी करा.",
                    "फसवणुकीचा प्रकार वाटल्यास १९३० किंवा cybercrime.gov.in वर तक्रार करा.",
                ],
                violatedLaws: [
                    "खोटा दावा, तातडीचा दबाव किंवा OTP/लिंक फसवणूक ही Consumer Protection Act, 2019 व IT Act अंतर्गत कायद्याचे उल्लंघन आहे.",
                ],
            };
        }
        return {
            applicableLaws: [
                "Model Tenancy Act, 2021 (राज्यात लागू असल्यास — डिपॉझिट व ताबा परतफेड नियम)",
                "Indian Contract Act, 1872 (कलम २३ आणि कलम ७४)",
                "Consumer Protection Act, 2019 (अनुचित अटी)",
            ],
            userRights: [
                "डिपॉझिट परतफेडीची स्पष्ट व न्याय्य अट आणि योग्य नोटीस कालावधी मिळण्याचा अधिकार.",
                "एकतर्फी दंड किंवा अयोग्य कपातीविरोधात भूमिका मांडण्याचा अधिकार.",
            ],
            howToDefend: [
                "सही करण्यापूर्वी एकतर्फी किंवा जाचक अटी बदलून लेखी मसुदा घ्या.",
                "पेमेंट पावत्या, डिपॉझिट पुरावे आणि जागा सोडतानाचे फोटो/नोंदी सुरक्षित ठेवा.",
            ],
            violatedLaws: [
                "राज्यात Model Tenancy Act लागू असल्यास अवाजवी डिपॉझिट किंवा अयोग्य कपात त्याच्या तरतुदींच्या विरोधात जाऊ शकते.",
                "अतिरेकी दंडाच्या अटी Indian Contract Act, 1872 (कलम ७४) व अनुचित अटींच्या तत्त्वांशी विसंगत ठरू शकतात.",
            ],
        };
    }

    if (topic === "loan") {
        return {
            applicableLaws: [
                "RBI Fair Practices Code & Key Facts Statement (KFS) Norms",
                "Consumer Protection Act, 2019 (Unfair Contracts & Unfair Trade Practices)",
                "Indian Contract Act, 1872 (Sections 23 & 74)",
            ],
            userRights: [
                "Right to clear, upfront written disclosure of APR, interest, fees, and penalties.",
                "Right to challenge one-sided terms, hidden charges, or misleading loan promises.",
            ],
            howToDefend: [
                "Do not pay upfront fees or sign auto-debit mandates until written KFS and all charges are verified.",
                "Keep copies of sanction letters, fee receipts, and communications; escalate unresolved grievances via lender nodal/ombudsman or consumer forums.",
            ],
            violatedLaws: [
                "Concealing material charges or making misleading claims conflicts with RBI Fair Practices Code and Consumer Protection Act, 2019 (Unfair Trade Practice).",
                "Disproportionate penal clauses can conflict with Indian Contract Act, 1872 (Section 74) and unfair contract principles.",
            ],
        };
    }

    if (topic === "scam") {
        return {
            applicableLaws: [
                "Consumer Protection Act, 2019 (Unfair & Deceptive Trade Practices)",
                "Information Technology Act, 2000 & Cyber Fraud Rules",
            ],
            userRights: [
                "Right to protection against deceptive urgency, fake claims, and unauthorized data/fund extraction.",
                "Right to report cyber fraud immediately and seek account/transaction protection.",
            ],
            howToDefend: [
                "Never share OTPs, PINs, or credentials, and verify claims only through official apps/websites.",
                "Block suspicious senders/links and report cyber fraud promptly via helpline 1930 or cybercrime.gov.in.",
            ],
            violatedLaws: [
                "Deceptive urgency, impersonation, or fraudulent demands violate Consumer Protection Act, 2019 (Unfair Trade Practice) and Information Technology Act provisions.",
            ],
        };
    }

    return {
        applicableLaws: [
            "Model Tenancy Act, 2021 (where adopted by the state — deposit limits, notice & handover refund rules)",
            "Indian Contract Act, 1872 (Sections 23 & 74 on unlawful or disproportionate penalties)",
            "Consumer Protection Act, 2019 (unfair contract terms & unfair trade practices)",
        ],
        userRights: [
            "Right to clear, fair terms on security deposit refund, notice period, and actual damage assessment.",
            "Right to refuse one-sided forfeiture clauses and demand transparent written terms before signing.",
        ],
        howToDefend: [
            "Request written edits to excessive deposit, unfair lock-in forfeiture, or arbitrary deductions before signing.",
            "Document property condition and payments in writing with receipts/photos at move-in and handover.",
        ],
        violatedLaws: [
            "Where a state has adopted the Model Tenancy Act, 2021, excessive deposit demands or unfair withholding can conflict with its tenancy provisions.",
            "Disproportionate forfeiture or one-sided penalty clauses may conflict with Indian Contract Act, 1872 (Section 74) and unfair contract standards.",
        ],
    };
}

function getLocalizedStrings(language: Language, topic: DomainTopic) {
    const langCode = String(language).toUpperCase();

    if (langCode === "MR") {
        return {
            languageLabel: "Marathi (मराठी — शुद्ध मराठी देवनागरी लिपी)",
            promptRule:
                "CRITICAL: Write ALL narrative fields ('verdict', 'summary', every 'redFlags[].title', every 'redFlags[].reason', every 'redFlags[].howToRefine', every 'redFlags[].indianLaw', every 'riskyLines[].issue', every 'riskyLines[].howToRefine', every 'riskyLines[].indianLaw', every item in 'recommendations', every item in 'refinementSuggestions', 'domainMismatch.message', and every string inside 'legalPopup') strictly in clean, natural Marathi (Devanagari script only—do NOT use Arabic/Urdu/Persian script or garbled characters). Keep exact quoted clauses intact.",
            defaultSummary: `${topic} मजकुराचे ग्राहक संरक्षण दृष्टिकोनातून विश्लेषण पूर्ण झाले आहे.`,
            fallbackSummary:
                "ग्राहक संरक्षण जोखीम नियमांवर आधारित स्वयंचलित तपासणी तयार केली आहे.",
            cautionVerdict: "सावधानता / संभाव्य धोके आढळले",
            safeVerdict: "सध्या सुरक्षित व संतुलित वाटते",
            defaultFlagTitle: "एकतर्फी किंवा कडक अटींची तपासणी",
            defaultFlagReason:
                "पैसे देण्यापूर्वी किंवा स्वाक्षरी करण्यापूर्वी डिपॉझिट कपात, नोटीस कालावधी आणि दंड/शुल्क अटी काळजीपूर्वक तपासा.",
            defaultRefinement:
                "अस्पष्ट किंवा एकतर्फी अटी स्पष्ट, परस्पर संमतीच्या आणि लेखी स्वरूपात बदलून घ्या.",
            defaultRecommendations: [
                "कोणतेही शुल्क, डिपॉझिट किंवा पेमेंट करण्यापूर्वी महत्त्वाच्या अटी लेखी स्वरूपात तपासा.",
                "करार, पावत्या आणि सर्व अधिकृत संवादाच्या प्रती जतन करून ठेवा.",
            ],
            fallbackRecommendations: [
                "पडताळणीशिवाय OTP, PIN किंवा आगाऊ शुल्क/डिपॉझिट देऊ नका.",
                "परतावा, लॉक-इन कालावधी आणि व्याज/शुल्काबाबत स्पष्ट लेखी अटी मागवा.",
            ],
            mismatchMessage: (selected: string, detected: string) =>
                `हा दस्तऐवज/मजकूर '${detected.toUpperCase()}' प्रकाराचा वाटतो, परंतु तुम्ही '${selected.toUpperCase()}' पर्याय निवडला आहे. योग्य तपासणीसाठी '${detected.toUpperCase()}' पर्याय निवडा.`,
        };
    }

    if (langCode === "HI") {
        return {
            languageLabel: "Hindi (हिन्दी — देवनागरी लिपी)",
            promptRule:
                "CRITICAL: Write ALL narrative fields ('verdict', 'summary', every 'redFlags[].title', every 'redFlags[].reason', every 'redFlags[].howToRefine', every 'redFlags[].indianLaw', every 'riskyLines[].issue', every 'riskyLines[].howToRefine', every 'riskyLines[].indianLaw', every item in 'recommendations', every item in 'refinementSuggestions', 'domainMismatch.message', and every string inside 'legalPopup') strictly in natural, clear Hindi (Devanagari script). Keep exact quoted clauses intact.",
            defaultSummary: `${topic} विवरण का उपभोक्ता सुरक्षा के नज़रिए से विश्लेषण पूरा हुआ।`,
            fallbackSummary:
                "उपभोक्ता सुरक्षा जोखिम नियमों के आधार पर स्वचालित समीक्षा तैयार की गई है।",
            cautionVerdict: "सावधानी / संभावित जोखिम मिले",
            safeVerdict: "सामान्यतः सुरक्षित और संतुलित",
            defaultFlagTitle: "एकतरफा या सख्त शर्तों की जांच",
            defaultFlagReason:
                "भुगतान या हस्ताक्षर करने से पहले डिपॉज़िट कटौती, नोटिस अवधि और जुर्माने/शुल्क की शर्तें ध्यान से जांचें।",
            defaultRefinement:
                "एकतरफा या अस्पष्ट शर्त को स्पष्ट, संतुलित और लिखित रूप में संशोधित करवाएं।",
            defaultRecommendations: [
                "भुगतान या समझौते पर हस्ताक्षर करने से पहले मुख्य शर्तें लिखित में सत्यापित करें।",
                "अनुबंध, रसीदों और आधिकारिक बातचीत की प्रतियां सुरक्षित रखें।",
            ],
            fallbackRecommendations: [
                "सत्यापन के बिना OTP, PIN या अग्रिम शुल्क/डिपॉज़िट साझा न करें।",
                "रिफंड, लॉक-इन अवधि और शुल्क/ब्याज की स्पष्ट लिखित शर्तें मांगें।",
            ],
            mismatchMessage: (selected: string, detected: string) =>
                `यह विवरण/दस्तावेज़ '${detected.toUpperCase()}' से जुड़ा लगता है, जबकि आपने '${selected.toUpperCase()}' विकल्प चुना है। सही विश्लेषण के लिए कृपया '${selected.toUpperCase()}' विकल्प चुनें।`,
        };
    }

    return {
        languageLabel: "English",
        promptRule:
            "Write ALL narrative fields ('verdict', 'summary', every 'redFlags[].title', every 'redFlags[].reason', every 'redFlags[].howToRefine', every 'redFlags[].indianLaw', every 'riskyLines[].issue', every 'riskyLines[].howToRefine', every 'riskyLines[].indianLaw', every item in 'recommendations', every item in 'refinementSuggestions', 'domainMismatch.message', and every string inside 'legalPopup') clearly in English.",
        defaultSummary: `Analysis completed for ${topic} input.`,
        fallbackSummary:
            "Automated clause review generated using consumer-protection risk rules.",
        cautionVerdict: "Caution / Red Flags Detected",
        safeVerdict: "Looks Safe & Fair",
        defaultFlagTitle: "Unilateral or High-Penalty Terms Check",
        defaultFlagReason:
            "Review deposit/fee deductions, notice periods, and authority claims carefully before proceeding.",
        defaultRefinement:
            "Rewrite one-sided or vague terms into clear, mutual, and verifiable written language.",
        defaultRecommendations: [
            "Verify key terms in writing before making any payment or signing.",
            "Keep copies of agreements, receipts, and official communication.",
        ],
        fallbackRecommendations: [
            "Do not share OTPs, PINs, or upfront processing/security fees without verification.",
            "Request clear written terms for refunds, lock-in, and interest/charges.",
        ],
        mismatchMessage: (selected: string, detected: string) =>
            `This document/case appears to belong to '${detected.toUpperCase()}', whereas you selected '${selected.toUpperCase()}'. Please switch to '${selected.toUpperCase()}' and re-analyze.`,
    };
}

function detectDomainMismatch(
    rawText: string,
    selectedTopic: DomainTopic,
    language: Language,
    fileName?: string
): DomainMismatchInfo {
    const strings = getLocalizedStrings(language, selectedTopic);
    const text = `${rawText} ${fileName || ""}`.toLowerCase();

    if (!text.trim() || text.trim().length < 4) {
        return {
            isMismatch: false,
            selectedTopic,
            detectedDomain: "unknown",
            message: "",
        };
    }

    const scores: Record<DomainTopic, number> = {
        rental: 0,
        loan: 0,
        scam: 0,
    };

    const rentalKeywords = [
        "rent",
        "rental",
        "landlord",
        "tenant",
        "lease",
        "security deposit",
        "lock-in",
        "lock in",
        "notice period",
        "eviction",
        "maintenance",
        "flat",
        "apartment",
        "pg",
        "kiraya",
        "मकान",
        "किराया",
        "डिपॉझिट",
        "डिपॉज़िट",
        "भाडे",
        "भाड़े",
        "घरमालक",
        "मकानमालिक",
    ];
    const loanKeywords = [
        "loan",
        "emi",
        "interest rate",
        "apr",
        "processing fee",
        "foreclosure",
        "sanction",
        "disbursal",
        "collateral",
        "cibil",
        "lender",
        "borrower",
        "prepayment",
        "default penalty",
        "auto-debit",
        "कर्ज",
        "लोन",
        "ब्याज",
        "ईएमआई",
        "व्याजदर",
        "प्रोसेसिंग",
    ];
    const scamKeywords = [
        "otp",
        "kyc",
        "lottery",
        "prize",
        "won",
        "urgent",
        "click here",
        "bit.ly",
        "tinyurl",
        "upi",
        "refund pending",
        "account blocked",
        "customs",
        "job offer",
        "registration fee",
        "scam",
        "fraud",
        "ओटीपी",
        "केवाईसी",
        "लॉटरी",
        "बंद हो जाएगा",
        "खाते",
        "फसवणूक",
    ];

    for (const kw of rentalKeywords) {
        if (text.includes(kw)) scores.rental += 1;
    }
    for (const kw of loanKeywords) {
        if (text.includes(kw)) scores.loan += 1;
    }
    for (const kw of scamKeywords) {
        if (text.includes(kw)) scores.scam += 1;
    }

    const sorted = (Object.entries(scores) as Array<[DomainTopic, number]>).sort(
        (a, b) => b[1] - a[1]
    );
    const [topDomain, topScore] = sorted[0];
    const selectedScore = scores[selectedTopic] ?? 0;

    if (
        topScore >= 2 &&
        topDomain !== selectedTopic &&
        topScore >= selectedScore + 2
    ) {
        return {
            isMismatch: true,
            selectedTopic,
            detectedDomain: topDomain,
            message: strings.mismatchMessage(selectedTopic, topDomain),
        };
    }

    return {
        isMismatch: false,
        selectedTopic,
        detectedDomain: topScore > 0 ? topDomain : "unknown",
        message: "",
    };
}

function extractJsonObject(rawText: string): Record<string, unknown> | null {
    const fenceStart = new RegExp("```json", "gi");
    const fenceAny = new RegExp("```", "g");
    const cleaned = rawText.replace(fenceStart, "").replace(fenceAny, "").trim();

    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) return null;

    try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
    } catch {
        return null;
    }
}

function ensureFlagShape(
    flags: RedFlag[],
    language: Language,
    topic: DomainTopic,
    fallbackText = ""
): RedFlag[] {
    const strings = getLocalizedStrings(language, topic);
    const baseFallback = fallbackText.trim() || strings.defaultFlagReason;
    const defaultLaw = getDefaultLegalPopup(topic, language).applicableLaws[0];

    return flags.map((f, idx) => {
        const obj = (f && typeof f === "object" ? f : {}) as Record<string, unknown>;
        const rawQuote =
            typeof obj.quote === "string" && obj.quote.trim()
                ? obj.quote.trim()
                : typeof obj.clause === "string" && obj.clause.trim()
                    ? obj.clause.trim()
                    : typeof obj.title === "string" && obj.title.trim()
                        ? obj.title.trim()
                        : typeof obj.reason === "string" && obj.reason.trim()
                            ? obj.reason.trim()
                            : baseFallback;

        const titleText =
            typeof obj.title === "string" && obj.title.trim()
                ? obj.title.trim()
                : strings.defaultFlagTitle;
        const reasonText =
            typeof obj.reason === "string" && obj.reason.trim()
                ? obj.reason.trim()
                : baseFallback;
        const refinementText =
            typeof obj.howToRefine === "string" && obj.howToRefine.trim()
                ? obj.howToRefine.trim()
                : typeof obj.refinement === "string" && obj.refinement.trim()
                    ? obj.refinement.trim()
                    : strings.defaultRefinement;
        const lawText =
            typeof obj.indianLaw === "string" && obj.indianLaw.trim()
                ? obj.indianLaw.trim()
                : defaultLaw;

        return {
            ...obj,
            id: String(obj.id ?? `flag-${idx + 1}`),
            title: titleText,
            quote: rawQuote,
            clause: String(obj.clause ?? rawQuote),
            reason: reasonText,
            howToRefine: refinementText,
            indianLaw: lawText,
            severity: String(obj.severity ?? "MEDIUM"),
        } as unknown as RedFlag;
    });
}

function applyEnrichment(
    flags: RedFlag[],
    language: Language,
    topic: DomainTopic,
    fallbackText = ""
): RedFlag[] {
    const safeFlags = ensureFlagShape(flags, language, topic, fallbackText);
    try {
        const out: unknown = (
            enrichRedFlagsWithLegal as unknown as (
                f: RedFlag[],
                lang: Language
            ) => unknown
        )(safeFlags, language);
        if (Array.isArray(out)) {
            return ensureFlagShape(out as RedFlag[], language, topic, fallbackText);
        }
    } catch (err) {
        console.error("[KavachDoc enrichRedFlagsWithLegal]:", err);
    }
    return safeFlags;
}

function applyRiskBoost(score: number, text: string, flags: RedFlag[]): number {
    try {
        const out: unknown = (
            boostRiskScore as unknown as (
                s: number,
                t: string,
                f: RedFlag[]
            ) => unknown
        )(score, String(text || ""), flags);

        if (typeof out === "number" && Number.isFinite(out)) {
            return Math.max(0, Math.min(100, Math.round(out)));
        }
        if (out && typeof out === "object") {
            const obj = out as Record<string, unknown>;
            const candidate = Number(obj.riskScore ?? obj.score ?? score);
            if (Number.isFinite(candidate)) {
                return Math.max(0, Math.min(100, Math.round(candidate)));
            }
        }
    } catch (err) {
        console.error("[KavachDoc boostRiskScore]:", err);
    }
    return Math.max(0, Math.min(100, Math.round(score)));
}

function applyReplyDraft(
    verdict: string,
    flags: RedFlag[],
    language: Language,
    topic: DomainTopic,
    fallbackText = ""
): unknown {
    const safeFlags = ensureFlagShape(flags, language, topic, fallbackText);
    try {
        return (
            generateReplyDraft as unknown as (
                v: string,
                f: RedFlag[],
                lang: Language
            ) => unknown
        )(verdict, safeFlags, language);
    } catch (err) {
        console.error("[KavachDoc generateReplyDraft]:", err);
        return undefined;
    }
}

function buildRiskBreakdown(
    parsed: Record<string, unknown> | null,
    adjustedScore: number,
    enrichedFlags: RedFlag[]
): { riskBreakdown: RiskBreakdown; severityCounts: SeverityCounts } {
    const rawBreakdown =
        parsed?.riskBreakdown && typeof parsed.riskBreakdown === "object"
            ? (parsed.riskBreakdown as Record<string, unknown>)
            : parsed?.breakdown && typeof parsed.breakdown === "object"
                ? (parsed.breakdown as Record<string, unknown>)
                : {};

    let high = 0;
    let medium = 0;
    let low = 0;

    for (const flag of enrichedFlags) {
        const sev = normalizeSeverity(
            (flag as unknown as Record<string, unknown>).severity,
            adjustedScore
        );
        if (sev === "HIGH") high += 1;
        else if (sev === "LOW") low += 1;
        else medium += 1;
    }

    const severityCounts: SeverityCounts = { high, medium, low };

    const riskBreakdown: RiskBreakdown = {
        financialTrap: clampScore(
            rawBreakdown.financialTrap ?? rawBreakdown.financial_trap,
            Math.min(100, adjustedScore + high * 6)
        ),
        unfairTerms: clampScore(
            rawBreakdown.unfairTerms ?? rawBreakdown.unfair_terms,
            Math.min(100, adjustedScore + medium * 4)
        ),
        privacyOrScamPressure: clampScore(
            rawBreakdown.privacyOrScamPressure ?? rawBreakdown.scamOrPrivacyRisk,
            Math.max(15, Math.min(100, adjustedScore - 5 + high * 8))
        ),
        clarityAndVerifiability: clampScore(
            rawBreakdown.clarityAndVerifiability ?? rawBreakdown.ambiguityRisk,
            Math.max(20, Math.min(100, 100 - Math.round(adjustedScore * 0.65)))
        ),
    };

    return { riskBreakdown, severityCounts };
}

function buildRiskyLines(
    parsed: Record<string, unknown> | null,
    enrichedFlags: RedFlag[],
    adjustedScore: number,
    language: Language,
    topic: DomainTopic
): RiskyLineItem[] {
    const strings = getLocalizedStrings(language, topic);
    const defaultLaw = getDefaultLegalPopup(topic, language).applicableLaws[0];
    const rawLines = Array.isArray(parsed?.riskyLines)
        ? parsed.riskyLines
        : Array.isArray(parsed?.risky_lines)
            ? parsed.risky_lines
            : [];

    const fromModel: RiskyLineItem[] = rawLines
        .map((item, idx) => {
            if (!item || typeof item !== "object") return null;
            const obj = item as Record<string, unknown>;
            const exactLine = String(
                obj.exactLine ?? obj.line ?? obj.quote ?? obj.clause ?? ""
            ).trim();
            if (!exactLine) return null;

            return {
                id: `line-${idx + 1}`,
                exactLine,
                issue:
                    typeof obj.issue === "string" && obj.issue.trim()
                        ? obj.issue.trim()
                        : strings.defaultFlagReason,
                howToRefine:
                    typeof obj.howToRefine === "string" && obj.howToRefine.trim()
                        ? obj.howToRefine.trim()
                        : typeof obj.refinement === "string" && obj.refinement.trim()
                            ? obj.refinement.trim()
                            : strings.defaultRefinement,
                indianLaw:
                    typeof obj.indianLaw === "string" && obj.indianLaw.trim()
                        ? obj.indianLaw.trim()
                        : defaultLaw,
                severity: normalizeSeverity(obj.severity, adjustedScore),
            };
        })
        .filter((x): x is RiskyLineItem => x !== null);

    if (fromModel.length > 0) return fromModel;

    return enrichedFlags.map((flag, idx) => {
        const obj = flag as unknown as Record<string, unknown>;
        return {
            id: `line-${idx + 1}`,
            exactLine: String(obj.quote ?? obj.clause ?? obj.title ?? ""),
            issue: String(obj.reason ?? strings.defaultFlagReason),
            howToRefine: String(obj.howToRefine ?? strings.defaultRefinement),
            indianLaw: String(obj.indianLaw ?? defaultLaw),
            severity: normalizeSeverity(obj.severity, adjustedScore),
        };
    });
}

function buildLegalPopup(
    parsed: Record<string, unknown> | null,
    language: Language,
    topic: DomainTopic
): LegalPopupPayload {
    const fallbackPopup = getDefaultLegalPopup(topic, language);
    const rawPopup =
        parsed?.legalPopup && typeof parsed.legalPopup === "object"
            ? (parsed.legalPopup as Record<string, unknown>)
            : {};

    const pickStrings = (val: unknown, fallback: string[]): string[] => {
        if (!Array.isArray(val)) return fallback;
        const cleaned = val.filter(
            (item): item is string => typeof item === "string" && item.trim().length > 0
        );
        return cleaned.length > 0 ? cleaned : fallback;
    };

    return {
        applicableLaws: pickStrings(
            rawPopup.applicableLaws,
            fallbackPopup.applicableLaws
        ),
        userRights: pickStrings(rawPopup.userRights, fallbackPopup.userRights),
        howToDefend: pickStrings(rawPopup.howToDefend, fallbackPopup.howToDefend),
        violatedLaws: pickStrings(rawPopup.violatedLaws, fallbackPopup.violatedLaws),
    };
}

function buildStructuredResult(
    parsed: Record<string, unknown> | null,
    fallbackText: string,
    language: Language,
    topic: DomainTopic,
    fileName?: string
): EnrichedAnalysisPayload {
    const strings = getLocalizedStrings(language, topic);
    const defaultLaw = getDefaultLegalPopup(topic, language).applicableLaws[0];

    const deterministicScore = computeDeterministicBaseScore(
        fallbackText,
        topic,
        fileName
    );
    const modelScoreRaw = Number(
        parsed?.riskScore ?? parsed?.risk_score ?? parsed?.score
    );
    const hasValidModelScore =
        Number.isFinite(modelScoreRaw) && modelScoreRaw > 0;

    const baseScore = hasValidModelScore
        ? Math.round(
            deterministicScore * 0.65 +
            Math.min(100, Math.round(modelScoreRaw)) * 0.35
        )
        : deterministicScore;

    const rawFlags = Array.isArray(parsed?.redFlags)
        ? parsed.redFlags
        : Array.isArray(parsed?.red_flags)
            ? parsed.red_flags
            : [];

    const normalizedFlags: RedFlag[] = rawFlags
        .map((item, idx) => {
            if (typeof item === "string") {
                return {
                    id: `flag-${idx + 1}`,
                    title: strings.defaultFlagTitle,
                    quote: item,
                    clause: item,
                    reason: item,
                    howToRefine: strings.defaultRefinement,
                    indianLaw: defaultLaw,
                    severity: baseScore >= 70 ? "HIGH" : "MEDIUM",
                } as unknown as RedFlag;
            }
            if (item && typeof item === "object") {
                const obj = item as Record<string, unknown>;
                const quote = String(
                    obj.quote ??
                    obj.clause ??
                    obj.title ??
                    obj.reason ??
                    strings.defaultFlagTitle
                );
                const title = String(obj.title ?? strings.defaultFlagTitle);
                return {
                    id: String(obj.id ?? `flag-${idx + 1}`),
                    title,
                    quote,
                    clause: String(obj.clause ?? quote),
                    reason: String(obj.reason ?? title),
                    howToRefine: String(
                        obj.howToRefine ?? obj.refinement ?? strings.defaultRefinement
                    ),
                    indianLaw: String(obj.indianLaw ?? defaultLaw),
                    severity: String(
                        obj.severity ?? (baseScore >= 70 ? "HIGH" : "MEDIUM")
                    ),
                } as unknown as RedFlag;
            }
            return null;
        })
        .filter((f): f is RedFlag => f !== null);

    const effectiveFlags =
        normalizedFlags.length > 0
            ? normalizedFlags
            : [
                {
                    id: "flag-1",
                    title: strings.defaultFlagTitle,
                    quote: fallbackText.trim() || fileName || strings.defaultFlagTitle,
                    clause: fallbackText.trim() || fileName || strings.defaultFlagTitle,
                    reason: strings.defaultFlagReason,
                    howToRefine: strings.defaultRefinement,
                    indianLaw: defaultLaw,
                    severity: baseScore >= 70 ? "HIGH" : "MEDIUM",
                } as unknown as RedFlag,
            ];

    const enrichedFlags = applyEnrichment(
        effectiveFlags,
        language,
        topic,
        fallbackText || fileName || ""
    );

    const boostContext = [
        fallbackText,
        fileName || "",
        ...enrichedFlags.map((f) => `${f.title ?? ""}`),
    ].join(" ");

    const adjustedScore = applyRiskBoost(baseScore, boostContext, enrichedFlags);

    const summary =
        typeof parsed?.summary === "string" && parsed.summary.trim()
            ? parsed.summary.trim()
            : strings.defaultSummary;

    const verdict =
        typeof parsed?.verdict === "string" && parsed.verdict.trim()
            ? parsed.verdict.trim()
            : adjustedScore >= 40 || enrichedFlags.length > 0
                ? strings.cautionVerdict
                : strings.safeVerdict;

    const rawRecs = Array.isArray(parsed?.recommendations)
        ? parsed.recommendations.filter(
            (r): r is string => typeof r === "string" && r.trim().length > 0
        )
        : Array.isArray(parsed?.actionSteps)
            ? parsed.actionSteps.filter(
                (r): r is string => typeof r === "string" && r.trim().length > 0
            )
            : [];

    const recommendations =
        rawRecs.length > 0 ? rawRecs : strings.defaultRecommendations;

    const riskyLines = buildRiskyLines(
        parsed,
        enrichedFlags,
        adjustedScore,
        language,
        topic
    );

    const rawRefinements = Array.isArray(parsed?.refinementSuggestions)
        ? parsed.refinementSuggestions.filter(
            (r): r is string => typeof r === "string" && r.trim().length > 0
        )
        : [];

    const refinementSuggestions =
        rawRefinements.length > 0
            ? rawRefinements
            : riskyLines.map((l) => l.howToRefine).slice(0, 4);

    const { riskBreakdown, severityCounts } = buildRiskBreakdown(
        parsed,
        adjustedScore,
        enrichedFlags
    );

    const domainMismatch = detectDomainMismatch(
        fallbackText,
        topic,
        language,
        fileName
    );
    const legalPopup = buildLegalPopup(parsed, language, topic);

    const replyDraft = applyReplyDraft(
        verdict,
        enrichedFlags,
        language,
        topic,
        fallbackText
    );

    return {
        riskScore: adjustedScore,
        verdict,
        summary,
        redFlags: enrichedFlags,
        recommendations,
        riskBreakdown,
        severityCounts,
        riskyLines,
        refinementSuggestions,
        domainMismatch,
        legalPopup,
        ...(replyDraft ? { replyDraft } : {}),
    } as unknown as EnrichedAnalysisPayload;
}

function findSampleByTopic(
    topic: DomainTopic
): Record<string, unknown> | undefined {
    const normalizedTopic = topic.toLowerCase();
    const source: unknown = SAMPLES;

    if (Array.isArray(source)) {
        const matched = source.find((item: unknown) => {
            if (!item || typeof item !== "object") return false;
            const record = item as Record<string, unknown>;
            const fields = [record.id, record.category, record.topic, record.title]
                .filter((v): v is string => typeof v === "string")
                .map((v) => v.toLowerCase());
            return fields.some((f) => f.includes(normalizedTopic));
        });
        if (matched && typeof matched === "object") {
            return matched as Record<string, unknown>;
        }
        return source[0] && typeof source[0] === "object"
            ? (source[0] as Record<string, unknown>)
            : undefined;
    }

    if (source && typeof source === "object") {
        const map = source as Record<string, unknown>;
        const direct = map[normalizedTopic] ?? Object.values(map)[0];
        if (direct && typeof direct === "object") {
            return direct as Record<string, unknown>;
        }
    }

    return undefined;
}

function buildSafeFallback(
    text: string,
    language: Language,
    topic: DomainTopic,
    fileName?: string
): EnrichedAnalysisPayload {
    const strings = getLocalizedStrings(language, topic);
    const sampleFallback = findSampleByTopic(topic);
    const quoteText =
        text.slice(0, 180) || fileName || strings.defaultFlagTitle;
    const legalPopup = getDefaultLegalPopup(topic, language);

    const baseFlags: RedFlag[] = Array.isArray(sampleFallback?.redFlags)
        ? (sampleFallback.redFlags as RedFlag[])
        : [
            {
                id: "rf-1",
                title: strings.defaultFlagTitle,
                quote: quoteText,
                clause: quoteText,
                reason: strings.defaultFlagReason,
                howToRefine: strings.defaultRefinement,
                indianLaw: legalPopup.applicableLaws[0],
                severity: "HIGH",
            } as unknown as RedFlag,
        ];

    const enriched = applyEnrichment(baseFlags, language, topic, quoteText);
    const deterministicBase = computeDeterministicBaseScore(
        text,
        topic,
        fileName
    );
    const score = applyRiskBoost(
        deterministicBase,
        `${text} ${fileName || ""}`,
        enriched
    );
    const { riskBreakdown, severityCounts } = buildRiskBreakdown(
        null,
        score,
        enriched
    );
    const riskyLines = buildRiskyLines(null, enriched, score, language, topic);
    const domainMismatch = detectDomainMismatch(
        text,
        topic,
        language,
        fileName
    );
    const replyDraft = applyReplyDraft(
        strings.cautionVerdict,
        enriched,
        language,
        topic,
        quoteText
    );

    return {
        riskScore: score,
        verdict: strings.cautionVerdict,
        summary: strings.fallbackSummary,
        redFlags: enriched,
        recommendations: strings.fallbackRecommendations,
        riskBreakdown,
        severityCounts,
        riskyLines,
        refinementSuggestions: [strings.defaultRefinement],
        domainMismatch,
        legalPopup,
        ...(replyDraft ? { replyDraft } : {}),
    } as unknown as EnrichedAnalysisPayload;
}

function buildUrl(host: string, path: string): string {
    return "https://" + host + path;
}

async function getActiveGroqModels(apiKey: string): Promise<string[]> {
    try {
        const modelsUrl = buildUrl("api.groq.com", "/openai/v1/models");
        const res = await fetch(modelsUrl, {
            headers: { Authorization: `Bearer ${apiKey}` },
        });
        if (!res.ok) return ["llama-3.1-8b-instant"];
        const json = (await res.json()) as {
            data?: Array<{ id?: string }>;
        };
        const allIds = (json.data ?? [])
            .map((m) => m.id ?? "")
            .filter(
                (id) =>
                    id &&
                    !id.includes("whisper") &&
                    !id.includes("tts") &&
                    !id.includes("guard") &&
                    !id.includes("safeguard")
            );
        return allIds.length > 0 ? allIds : ["llama-3.1-8b-instant"];
    } catch {
        return ["llama-3.1-8b-instant"];
    }
}

async function callGroq(prompt: string): Promise<string> {
    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey) {
        throw new Error("GROQ_API_KEY is missing");
    }

    const endpoint = buildUrl("api.groq.com", "/openai/v1/chat/completions");
    const models = await getActiveGroqModels(apiKey);
    let lastError: Error | null = null;

    for (const model of models.slice(0, 4)) {
        const response = await fetch(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                model,
                temperature: 0.2,
                messages: [
                    {
                        role: "system",
                        content:
                            "You are KavachDoc AI, an Indian consumer protection analyzer. Always respond strictly in valid JSON and honor the requested output language across every narrative field.",
                    },
                    { role: "user", content: prompt },
                ],
            }),
        });

        if (!response.ok) {
            const errBody = await response.text().catch(() => "");
            lastError = new Error(
                `Groq (${model}) HTTP ${response.status}: ${errBody || response.statusText}`
            );
            continue;
        }

        const data = (await response.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content?.trim() || "";
        if (content) {
            return content;
        }
        lastError = new Error(`Groq (${model}) returned empty content`);
    }

    throw lastError ?? new Error("Groq failed");
}

async function getActiveGeminiModels(apiKey: string): Promise<string[]> {
    try {
        const listUrl =
            buildUrl("generativelanguage.googleapis.com", "/v1beta/models") +
            `?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(listUrl);
        if (!res.ok) return ["gemini-2.5-flash", "gemini-2.5-pro"];
        const json = (await res.json()) as {
            models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
        };
        const usable = (json.models ?? [])
            .filter((m) =>
                m.supportedGenerationMethods?.includes("generateContent")
            )
            .map((m) => (m.name ?? "").replace(/^models\//, ""))
            .filter((id) => id && id.includes("flash"));
        return usable.length > 0 ? usable : ["gemini-2.5-flash"];
    } catch {
        return ["gemini-2.5-flash"];
    }
}

function parseDataUrlMedia(
    dataUrl: string,
    explicitMimeType?: string | null
): { mimeType: string; base64Data: string } | null {
    const trimmed = dataUrl.trim();
    const match = trimmed.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
        const mime =
            explicitMimeType && explicitMimeType.includes("/")
                ? explicitMimeType
                : match[1];
        return { mimeType: mime, base64Data: match[2].trim() };
    }
    return null;
}

async function callGemini(
    prompt: string,
    fileDataUrl?: string | null,
    fileMimeType?: string | null
): Promise<string> {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
        throw new Error("GEMINI_API_KEY is missing");
    }

    const parts: Array<Record<string, unknown>> = [{ text: prompt }];

    if (fileDataUrl && typeof fileDataUrl === "string") {
        const parsedMedia = parseDataUrlMedia(fileDataUrl, fileMimeType);
        if (parsedMedia) {
            parts.push({
                inline_data: {
                    mime_type: parsedMedia.mimeType,
                    data: parsedMedia.base64Data,
                },
            });
        }
    }

    const models = await getActiveGeminiModels(apiKey);
    let lastError: Error | null = null;

    for (const model of models.slice(0, 3)) {
        const endpoint =
            buildUrl(
                "generativelanguage.googleapis.com",
                `/v1beta/models/${model}:generateContent`
            ) + `?key=${encodeURIComponent(apiKey)}`;

        const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contents: [{ parts }],
                generationConfig: { temperature: 0.2 },
            }),
        });

        if (!response.ok) {
            const errBody = await response.text().catch(() => "");
            lastError = new Error(
                `Gemini (${model}) HTTP ${response.status}: ${errBody || response.statusText}`
            );
            continue;
        }

        const data = (await response.json()) as {
            candidates?: Array<{
                content?: { parts?: Array<{ text?: string }> };
            }>;
        };
        const text =
            data.candidates?.[0]?.content?.parts
                ?.map((p) => p.text ?? "")
                .join("")
                .trim() || "";

        if (text) {
            return text;
        }
        lastError = new Error(`Gemini (${model}) returned empty content`);
    }

    throw lastError ?? new Error("Gemini failed");
}

async function callAdaption(prompt: string): Promise<string> {
    const apiKey = process.env.ADAPTION_API_KEY?.trim();
    const rawUrl = process.env.ADAPTION_API_URL?.trim() || "";
    const cleanedUrl = rawUrl.replace(/^\[([^\]]+)\]\([^)]+\)$/, "$1");
    const endpoint =
        cleanedUrl ||
        buildUrl("api.prod.adaptionlabs.ai", "/api/v1/chat/completions");
    const model = process.env.ADAPTION_MODEL?.trim() || "qwen3.5-397b";

    if (!apiKey) {
        throw new Error("ADAPTION_API_KEY is missing");
    }

    const response = await fetch(endpoint, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            model,
            temperature: 0.2,
            messages: [
                {
                    role: "system",
                    content:
                        "You are KavachDoc AI, an Indian consumer protection analyzer. Always respond strictly in valid JSON and honor the requested output language across every narrative field.",
                },
                { role: "user", content: prompt },
            ],
        }),
    });

    if (!response.ok) {
        const errBody = await response.text().catch(() => "");
        throw new Error(
            `Adaption HTTP ${response.status}: ${errBody || response.statusText}`
        );
    }

    const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content?.trim() || "";
    if (!content) throw new Error("Adaption returned empty content");
    return content;
}

async function runWithProviderChain(
    prompt: string,
    fileDataUrl: string | null,
    fileMimeType: string | null
): Promise<{ rawOutput: string; providerName: string } | null> {
    const providers: Array<{ name: string; run: () => Promise<string> }> = [
        ...(fileDataUrl
            ? [
                {
                    name: "Gemini",
                    run: () =>
                        withTimeout(
                            callGemini(prompt, fileDataUrl, fileMimeType),
                            15000
                        ),
                },
            ]
            : []),
        { name: "Groq", run: () => withTimeout(callGroq(prompt), 10000) },
        {
            name: "Gemini",
            run: () =>
                withTimeout(
                    callGemini(prompt, fileDataUrl, fileMimeType),
                    15000
                ),
        },
        { name: "Adaption", run: () => withTimeout(callAdaption(prompt), 8000) },
    ];

    for (const provider of providers) {
        try {
            const rawOutput = await provider.run();
            if (rawOutput && rawOutput.trim()) {
                return { rawOutput, providerName: provider.name };
            }
        } catch (err) {
            console.error(`[KavachDoc /api/analyze] ${provider.name} failed:`, err);
        }
    }

    return null;
}

export async function POST(req: NextRequest) {
    let body: Record<string, unknown> = {};
    try {
        body = (await req.json()) as Record<string, unknown>;
    } catch {
        return NextResponse.json(
            { error: "Invalid JSON request body" },
            { status: 400 }
        );
    }

    const language = normalizeLanguage(body.language);
    const topic = normalizeTopic(body.topic);
    const text = typeof body.text === "string" ? body.text.trim() : "";
    const image = typeof body.image === "string" ? body.image : null;
    const fileName =
        typeof body.fileName === "string" && body.fileName.trim()
            ? body.fileName.trim()
            : undefined;
    const fileType =
        typeof body.fileType === "string" && body.fileType.trim()
            ? body.fileType.trim()
            : undefined;

    if (!text && !image) {
        return NextResponse.json(
            { error: "Please provide text or a document/image to analyze." },
            { status: 400 }
        );
    }

    const strings = getLocalizedStrings(language, topic);
    const domainMismatch = detectDomainMismatch(text, topic, language, fileName);

    const prompt = `
Analyze the attached document/image and/or text for an Indian consumer under the selected category "${topic}" in language "${strings.languageLabel}" (code: "${language}").
${strings.promptRule}

Also check whether the uploaded document/text actually matches the selected category "${topic}" ("rental", "loan", or "scam"):
- If the document/text clearly belongs to a different category than "${topic}" (for example, it is mostly a loan agreement when "${topic}" is "rental", or a rental agreement when "${topic}" is "loan", or a scam/OTP message), set "domainMismatch.isMismatch" = true, set "domainMismatch.detectedDomain" to that detected category, and write a clear explanation in "domainMismatch.message".
- If the document/text contains clauses from "${topic}", analyze those "${topic}" clauses thoroughly and set a realistic riskScore (0 to 100) reflecting real financial, contractual, or scam risks.

Tailor 'legalPopup' specifically to the analysed situation/clauses:
- "applicableLaws": exact Indian laws/rules relevant to this situation (e.g., Model Tenancy Act 2021 where state-adopted, Indian Contract Act 1872 Sec. 23/74, Consumer Protection Act 2019, RBI Fair Practices Code / KFS, IT Act / 1930 cyber helpline).
- "userRights": what rights the user has in this exact situation.
- "howToDefend": concrete steps for the user to defend/protect themselves.
- "violatedLaws": which Indian laws/rules are violated or breached (or risked being breached) by the agreement giver / sender / lender.

Return ONLY a JSON object with keys:
{
  "riskScore": number (0 to 100),
  "verdict": string,
  "summary": string,
  "riskBreakdown": {
    "financialTrap": number (0 to 100),
    "unfairTerms": number (0 to 100),
    "privacyOrScamPressure": number (0 to 100),
    "clarityAndVerifiability": number (0 to 100)
  },
  "redFlags": [
    {
      "title": string,
      "quote": string,
      "reason": string,
      "howToRefine": string,
      "indianLaw": string,
      "severity": "LOW" | "MEDIUM" | "HIGH"
    }
  ],
  "riskyLines": [
    {
      "exactLine": string,
      "issue": string,
      "howToRefine": string,
      "indianLaw": string,
      "severity": "LOW" | "MEDIUM" | "HIGH"
    }
  ],
  "refinementSuggestions": [string],
  "recommendations": [string],
  "legalPopup": {
    "applicableLaws": [string],
    "userRights": [string],
    "howToDefend": [string],
    "violatedLaws": [string]
  },
  "domainMismatch": {
    "isMismatch": boolean,
    "detectedDomain": "rental" | "loan" | "scam" | "unknown",
    "message": string
  }
}

File name: ${fileName || "none"}
Text content:
${text || "[Attached PDF/Image document — read all text inside the attached file]"}
`.trim();

    const chainResult = await runWithProviderChain(prompt, image, fileType ?? null);
    if (chainResult) {
        const parsedJson = extractJsonObject(chainResult.rawOutput);
        if (parsedJson) {
            const result = buildStructuredResult(
                parsedJson,
                text,
                language,
                topic,
                fileName
            );
            const rawMismatch =
                parsedJson.domainMismatch &&
                typeof parsedJson.domainMismatch === "object"
                    ? (parsedJson.domainMismatch as Record<string, unknown>)
                    : null;

            const mergedMismatch: DomainMismatchInfo =
                rawMismatch && rawMismatch.isMismatch === true
                    ? {
                        isMismatch: true,
                        selectedTopic: topic,
                        detectedDomain: normalizeTopic(rawMismatch.detectedDomain),
                        message:
                            typeof rawMismatch.message === "string" &&
                            rawMismatch.message.trim()
                                ? rawMismatch.message.trim()
                                : strings.mismatchMessage(
                                    topic,
                                    String(rawMismatch.detectedDomain ?? "unknown")
                                ),
                    }
                    : domainMismatch;

            return NextResponse.json({
                ...result,
                domainMismatch: mergedMismatch,
                provider: chainResult.providerName,
            });
        }
    }

    const fallbackResult = buildSafeFallback(text, language, topic, fileName);
    return NextResponse.json({ ...fallbackResult, provider: "fallback" });
}