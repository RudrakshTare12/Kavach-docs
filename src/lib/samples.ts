export type Language = "en" | "hi" | "mr";
export type ProviderOption = "auto" | "gemini" | "groq" | "adaption";

export interface RedFlag {
    quote: string;
    issue: string;
    howToReduce: string;
    estimatedRiskDrop: number;
    severity: "High" | "Medium" | "Low";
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
    sampleText: string;
    result: AnalysisResult;
}

export const SAMPLE_CASES: SampleCase[] = [
    {
        id: "rental",
        title: "Rental Agreement",
        tag: "Lease",
        sampleText:
            "11-month residential agreement. Tenant cannot vacate before 8 months; early exit forfeits full 2-month deposit. Flat Rs 12,000 will be deducted from deposit regardless of condition for painting and cleaning.",
        result: {
            docType: "Rental Agreement",
            riskScore: 82,
            verdict: "Negotiate / Clarify",
            matterInsights:
                "11 महिन्यांचा भाडेकरार आहे; 8 महिन्यांपूर्वी घर सोडल्यास 2 महिन्यांचे डिपॉझिट जप्त होईल आणि घराची स्थिती कशीही असली तरी रंगरंगोटी व साफसफाईसाठी ₹12,000 कापले जातील.",
            keyFacts: [
                { label: "कालावधी", value: "11 महिने" },
                { label: "लॉक-इन", value: "8 महिने" },
                { label: "लवकर बाहेर पडल्यास", value: "2 महिन्यांचे डिपॉझिट जप्त" },
                { label: "निश्चित कपात", value: "₹12,000" },
            ],
            summary: {
                en: "An 8-month lock-in with full deposit forfeiture and a flat Rs 12,000 deduction creates high financial risk even if you maintain the home well.",
                hi: "8 महीने का लॉक-इन, जल्दी जाने पर पूरा डिपॉज़िट ज़ब्त होना, और घर साफ़ रखने पर भी ₹12,000 की सीधी कटौती आपके लिए भारी पड़ सकती है।",
                mr: "8 महिन्यांचा लॉक-इन, लवकर घर सोडल्यास संपूर्ण डिपॉझिट जप्त होणे आणि घर स्वच्छ ठेवले तरी ₹12,000 ची थेट कपात तुमच्यासाठी खर्चिक ठरू शकते.",
            },
            redFlags: [
                {
                    quote: "early exit forfeits full 2-month deposit",
                    issue:
                        "अचानक बदली किंवा अत्यावश्यक कामामुळे 8 महिन्यांपूर्वी घर सोडल्यास संपूर्ण डिपॉझिट जाऊ शकते.",
                    howToReduce:
                        "लॉक-इन 3 ते 6 महिन्यांपर्यंत कमी करा किंवा 1 महिन्याच्या लेखी नोटीसवर बाहेर पडण्याची अट जोडा.",
                    estimatedRiskDrop: 24,
                    severity: "High",
                },
                {
                    quote: "Flat Rs 12,000 will be deducted ... regardless of condition",
                    issue:
                        "संयुक्त तपासणी किंवा खऱ्या बिलाशिवाय थेट ₹12,000 कापण्याची अट एकतर्फी आहे.",
                    howToReduce:
                        "घर घेताना फोटो/व्हिडिओ पुरावा घ्या आणि प्रत्यक्ष बिलापुरतीच कपात होईल असे लिहून घ्या.",
                    estimatedRiskDrop: 18,
                    severity: "Medium",
                },
            ],
            actionSteps: [
                "लॉक-इन कालावधी आणि नोटीस पिरियडबद्दल स्पष्ट लेखी बदल मागून घ्या.",
                "घर ताब्यात घेताना भिंती, फरशी आणि फिटिंग्जचे फोटो/व्हिडिओ जतन करा.",
                "अटी स्पष्ट आणि लेखी झाल्यानंतरच डिपॉझिट भरा.",
            ],
            counterDraft:
                "नमस्कार, मला हे घर आवडले आहे. करार अंतिम करण्यापूर्वी लॉक-इन 3 महिने किंवा 1 महिन्याच्या नोटीसपुरता मर्यादित ठेवता येईल का, आणि कपात केवळ तपासणी व खऱ्या बिलापुरती ठेवता येईल का?",
            disclaimer:
                "ही केवळ प्राथमिक माहिती व जोखमीची जाणीव आहे; हा अधिकृत कायदेशीर सल्ला नाही.",
        },
    },
    {
        id: "scam",
        title: "Scam / Threat Notice",
        tag: "Alert",
        sampleText:
            "FINAL NOTICE: Your Aadhaar/SIM/bank account is linked to an illegal parcel. Pay Rs 4,900 compliance clearance fee within 30 minutes via link or face immediate arrest/account freeze.",
        result: {
            docType: "Threat / Scam Message",
            riskScore: 96,
            verdict: "High Risk / Likely Scam",
            matterInsights:
                "बेकायदेशीर पार्सलचे कारण देऊन 30 मिनिटांत लिंकवरून ₹4,900 भरण्याची मागणी करणारा आणि अटक/खाते गोठवण्याची धमकी देणारा हा फसवणुकीचा संदेश आहे.",
            keyFacts: [
                { label: "दावा", value: "बेकायदेशीर पार्सल / आधार-SIM" },
                { label: "वेळ मर्यादा", value: "30 मिनिटे" },
                { label: "मागणी", value: "लिंकवरून ₹4,900 शुल्क" },
                { label: "धमकी", value: "अटक / खाते गोठवणे" },
            ],
            summary: {
                en: "Classic urgency-and-fear scam. Official authorities or banks never demand instant payments through links to prevent arrest or account freeze.",
                hi: "यह साफ़ तौर पर डर और जल्दबाज़ी का इस्तेमाल करने वाला स्कैम है। कोई भी पुलिस, एजेंसी या बैंक गिरफ़्तारी या खाता बंद होने से बचाने के लिए लिंक से पैसे नहीं माँगता।",
                mr: "हा स्पष्टपणे भीती आणि घाई वापरणारा स्कॅम आहे. अटक किंवा खाते गोठवणे थांबवण्यासाठी कोणतीही अधिकृत यंत्रणा किंवा बँक लिंकद्वारे पैसे मागत नाही.",
            },
            redFlags: [
                {
                    quote: "Pay Rs 4,900 compliance clearance fee within 30 minutes",
                    issue:
                        "अल्प कालावधीची डेडलाइन आणि लिंकद्वारे पैसे मागणे हे फसवणुकीचे प्रमुख लक्षण आहे.",
                    howToReduce:
                        "लिंकवर अजिबात क्लिक करू नका आणि कोणताही भरणा करू नका—आर्थिक जोखीम लगेच टळते.",
                    estimatedRiskDrop: 40,
                    severity: "High",
                },
                {
                    quote: "face immediate arrest/account freeze",
                    issue: "घाबरवून त्वरित पैसे उकळण्याची ही ठगबाजीची पद्धत आहे.",
                    howToReduce:
                        "सेंडर ब्लॉक/रिपोर्ट करा आणि खात्याची स्थिती केवळ अधिकृत बँक अॅपमध्ये तपासा.",
                    estimatedRiskDrop: 30,
                    severity: "High",
                },
            ],
            actionSteps: [
                "कोणत्याही संशयास्पद लिंकवर क्लिक करू नका, OTP/PIN शेअर करू नका आणि पैसे पाठवू नका.",
                "संदेश पाठवणारा नंबर किंवा खाते त्वरित ब्लॉक व रिपोर्ट करा.",
                "गरज भासल्यास 1930 किंवा cybercrime.gov.in वर तक्रार नोंदवा.",
            ],
            counterDraft:
                "मी कोणत्याही अनधिकृत लिंक किंवा संदेशावरून पैसे पाठवत नाही. कोणतीही अधिकृत माहिती मी केवळ खात्रीशीर माध्यमातूनच तपासेन.",
            disclaimer:
                "ही केवळ प्राथमिक सुरक्षा माहिती आहे; कायदेशीर किंवा पोलिस सल्ला नाही.",
        },
    },
    {
        id: "loan",
        title: "Loan Fee Trap",
        tag: "Finance",
        sampleText:
            "Pre-approved Rs 1,50,000 personal loan at 10.5% p.a. Processing fee Rs 3,499 + insurance mandate payable upfront before disbursal. Auto-debit mandate activates on approval.",
        result: {
            docType: "Loan Offer Terms",
            riskScore: 74,
            verdict: "Negotiate / Clarify",
            matterInsights:
                "₹1,50,000 च्या वैयक्तिक कर्जाचा प्रस्ताव आहे ज्यात 10.5% व्याजदरासोबत ₹3,499 प्रोसेसिंग फी, आधीच विमा अनिवार्य आणि ऑटो-डेबिटची अट आहे.",
            keyFacts: [
                { label: "कर्ज रक्कम", value: "₹1,50,000" },
                { label: "व्याजदर", value: "10.5% वार्षिक" },
                { label: "आगाऊ खर्च", value: "₹3,499 शुल्क + विमा" },
                { label: "परतफेड", value: "मंजुरीनंतर ऑटो-डेबिट" },
            ],
            summary: {
                en: "Upfront fees and bundled insurance reduce net take-home cash and can increase your effective borrowing cost.",
                hi: "लोन मिलने से पहले प्रोसेसिंग फ़ीस और अनिवार्य बीमा कटने से हाथ में आने वाली रक़म कम हो जाती है और कुल लागत बढ़ सकती है।",
                mr: "कर्ज मिळण्यापूर्वीच शुल्क आणि विमा घेतल्यास हातात येणारी रक्कम कमी होते आणि एकूण खर्च वाढू शकतो.",
            },
            redFlags: [
                {
                    quote: "Processing fee Rs 3,499 + insurance mandate payable upfront",
                    issue: "रक्कम हातात येण्यापूर्वीच शुल्क किंवा विमा जोडल्याने एकूण कर्ज खर्च वाढतो.",
                    howToReduce:
                        "लेखी Key Fact Statement (KFS) मागा आणि विमा ऐच्छिक आहे की बंधनकारक ते स्पष्ट करा.",
                    estimatedRiskDrop: 25,
                    severity: "High",
                },
                {
                    quote: "Auto-debit mandate activates on approval",
                    issue:
                        "EMI तारीख, बाउंस शुल्क आणि ऑटो-डेबिट नियम स्पष्ट नसल्यास खात्यावर परिणाम होऊ शकतो.",
                    howToReduce:
                        "ऑटो-डेबिट मंजूर करण्यापूर्वी EMI वेळापत्रक आणि सर्व शुल्कांची लेखी खात्री घ्या.",
                    estimatedRiskDrop: 16,
                    severity: "Medium",
                },
            ],
            actionSteps: [
                "हातात येणारी निव्वळ रक्कम आणि एकूण परतफेडीचा लेखी तपशील मागा.",
                "विमा पूर्णपणे ऐच्छिक आहे का याची खात्री करा.",
                "सर्व अटी समजल्यानंतरच ई-मँडेट मान्य करा.",
            ],
            counterDraft:
                "कृपया कर्ज मंजूर करण्यापूर्वी मला संपूर्ण Key Fact Statement पाठवा—ज्यामध्ये हातात येणारी रक्कम, एकूण व्याज/शुल्क आणि विमा ऐच्छिक असल्याची स्पष्ट नोंद असेल.",
            disclaimer:
                "हे केवळ माहितीपूर्ण विश्लेषण आहे; हा आर्थिक किंवा कायदेशीर सल्ला नाही.",
        },
    },
];