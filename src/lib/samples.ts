export type Language = "en" | "hi" | "mr";
export type ProviderOption = "auto" | "gemini" | "groq" | "adaption";

export interface RedFlag {
    quote: string;
    issue: string;
    howToReduce: string;
    estimatedRiskDrop: number;
    severity: "High" | "Medium" | "Low";
    legalBasis?: string;
}

export interface KeyFact {
    label: string;
    value: string;
}

export interface AnalysisResult {
    docType: string;
    riskScore: number;
    verdict: "Safe" | "Negotiate / Clarify" | "High Risk / Likely Scam";
    matterInsights: string;
    keyFacts: KeyFact[];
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

export interface SampleCase {
    id: string;
    title: string;
    tag: string;
    input_text: string;
    docType: string;
    risk_score: number;
    verdict: "Safe" | "Negotiate / Clarify" | "High Risk / Likely Scam";
    red_flags: Array<{
        exact_phrase: string;
        risk_explanation: string;
        concrete_step: string;
    }>;
    reply_draft: Record<Language, string>;
}

export const SAMPLES: SampleCase[] = [
    {
        id: "rental",
        title: "Rental Agreement",
        tag: "Lease",
        input_text:
            "11-month residential agreement. Tenant cannot vacate before 8 months; early exit forfeits full 2-month deposit. Flat Rs 12,000 will be deducted from deposit regardless of condition for painting and cleaning.",
        docType: "Rental Agreement",
        risk_score: 82,
        verdict: "Negotiate / Clarify",
        red_flags: [
            {
                exact_phrase: "early exit forfeits full 2-month deposit",
                risk_explanation:
                    "अचानक बदली किंवा अत्यावश्यक कामामुळे 8 महिन्यांपूर्वी घर सोडल्यास संपूर्ण डिपॉझिट जाऊ शकते.",
                concrete_step:
                    "लॉक-इन 3 ते 6 महिन्यांपर्यंत कमी करा किंवा 1 महिन्याच्या लेखी नोटीसवर बाहेर पडण्याची अट जोडा.",
            },
            {
                exact_phrase: "Flat Rs 12,000 will be deducted ... regardless of condition",
                risk_explanation:
                    "संयुक्त तपासणी किंवा खऱ्या बिलाशिवाय थेट ₹12,000 कापण्याची अट एकतर्फी आहे.",
                concrete_step:
                    "घर घेताना फोटो/व्हिडिओ पुरावा घ्या आणि प्रत्यक्ष बिलापुरतीच कपात होईल असे लिहून घ्या.",
            },
        ],
        reply_draft: {
            mr: "नमस्कार, मला हे घर आवडले आहे. करार अंतिम करण्यापूर्वी लॉक-इन 3 महिने किंवा 1 महिन्याच्या नोटीसपुरता मर्यादित ठेवता येईल का, आणि कपात केवळ तपासणी व खऱ्या बिलापुरती ठेवता येईल का?",
            hi: "नमस्ते, मुझे यह घर पसंद है। अनुबंध अंतिम करने से पहले लॉक-इन 3 महीने या 1 महीने की सूचना तक सीमित किया जा सकता है, और कटौती केवल निरीक्षण और वास्तविक बिल तक सीमित की जा सकती है?",
            en: "Hello, I like this property. Before finalizing the agreement, can the lock-in be limited to 3 months or 1 month's notice, and can deductions be limited to inspection and actual bills only?",
        },
    },
    {
        id: "scam",
        title: "Scam / Threat Notice",
        tag: "Alert",
        input_text:
            "FINAL NOTICE: Your Aadhaar/SIM/bank account is linked to an illegal parcel. Pay Rs 4,900 compliance clearance fee within 30 minutes via link or face immediate arrest/account freeze.",
        docType: "Threat / Scam Message",
        risk_score: 96,
        verdict: "High Risk / Likely Scam",
        red_flags: [
            {
                exact_phrase: "Pay Rs 4,900 compliance clearance fee within 30 minutes",
                risk_explanation:
                    "अल्प कालावधीची डेडलाइन आणि लिंकद्वारे पैसे मागणे हे फसवणुकीचे प्रमुख लक्षण आहे.",
                concrete_step:
                    "लिंकवर अजिबात क्लिक करू नका आणि कोणताही भरणा करू नका—आर्थिक जोखीम लगेच टळते.",
            },
            {
                exact_phrase: "face immediate arrest/account freeze",
                risk_explanation:
                    "घाबरवून त्वरित पैसे उकळण्याची ही ठगबाजीची पद्धत आहे.",
                concrete_step:
                    "सेंडर ब्लॉक/रिपोर्ट करा आणि खात्याची स्थिती केवळ अधिकृत बँक अॅपमध्ये तपासा.",
            },
        ],
        reply_draft: {
            mr: "मी कोणत्याही अनधिकृत लिंक किंवा संदेशावरून पैसे पाठवत नाही. कोणतीही अधिकृत माहिती मी केवळ खात्रीशीर माध्यमातूनच तपासेन.",
            hi: "मैं किसी भी अनधिकृत लिंक या संदेश से पैसे नहीं भेजूंगा। कोई भी आधिकारिक जानकारी मैं केवल सत्यापित माध्यम से ही जांचूंगा।",
            en: "I will not send money through any unauthorized link or message. I will verify any official information only through authorized channels.",
        },
    },
    {
        id: "loan",
        title: "Loan Fee Trap",
        tag: "Finance",
        input_text:
            "Pre-approved Rs 1,50,000 personal loan at 10.5% p.a. Processing fee Rs 3,499 + insurance mandate payable upfront before disbursal. Auto-debit mandate activates on approval.",
        docType: "Loan Offer Terms",
        risk_score: 74,
        verdict: "Negotiate / Clarify",
        red_flags: [
            {
                exact_phrase:
                    "Processing fee Rs 3,499 + insurance mandate payable upfront",
                risk_explanation:
                    "रक्कम हातात येण्यापूर्वीच शुल्क किंवा विमा जोडल्याने एकूण कर्ज खर्च वाढतो.",
                concrete_step:
                    "लेखी Key Fact Statement (KFS) मागा आणि विमा ऐच्छिक आहे की बंधनकारक ते स्पष्ट करा.",
            },
            {
                exact_phrase: "Auto-debit mandate activates on approval",
                risk_explanation:
                    "EMI तारीख, बाउंस शुल्क आणि ऑटो-डेबिट नियम स्पष्ट नसल्यास खात्यावर परिणाम होऊ शकतो.",
                concrete_step:
                    "ऑटो-डेबिट मंजूर करण्यापूर्वी EMI वेळापत्रक आणि सर्व शुल्कांची लेखी खात्री घ्या.",
            },
        ],
        reply_draft: {
            mr: "कृपया कर्ज मंजूर करण्यापूर्वी मला संपूर्ण Key Fact Statement पाठवा—ज्यामध्ये हातात येणारी रक्कम, एकूण व्याज/शुल्क आणि विमा ऐच्छिक असल्याची स्पष्ट नोंद असेल.",
            hi: "कृपया ऋण मंजूर करने से पहले मुझे संपूर्ण Key Fact Statement भेजें—जिसमें हाथ में आने वाली राशि, कुल ब्याज/शुल्क और बीमा वैकल्पिक होने की स्पष्ट नोट हो।",
            en: "Please send me the complete Key Fact Statement before approving the loan—with clear notes on net disbursement, total interest/fees, and that insurance is optional.",
        },
    },
];