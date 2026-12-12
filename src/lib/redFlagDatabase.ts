/**
 * Indian Legal Red-Flag Database
 * Maps common risky clauses to legal violations with Act/Section citations.
 */

import type { Language } from "./samples";

export interface RedFlagDatabaseEntry {
    patterns: string[];
    issue: Record<Language, string>;
    howToReduce: Record<Language, string>;
    severity: "High" | "Medium" | "Low";
    legalBasis: string;
    estimatedRiskDrop: number;
    category: "rental" | "loan" | "scam";
}

export interface EnrichedRedFlag {
    quote: string;
    issue: string;
    howToReduce: string;
    estimatedRiskDrop: number;
    severity: "High" | "Medium" | "Low";
    legalBasis?: string;
}

export const INDIAN_RED_FLAGS: RedFlagDatabaseEntry[] = [
    {
        patterns: ["immediate eviction", "eviction without notice"],
        issue: {
            mr: "कोणत्याही नोटिसशिवाय त्वरित निष्कासन भारतीय कायद्यानुसार अवैध आहे. किरायेदारांना कायदेशीर प्रक्रिया व न्यायालयीन आदेशाचा अधिकार आहे.",
            hi: "बिना नोटिस के तात्कालिक निष्कासन भारतीय कानून के तहत अवैध है। किरायेदारों को कानूनी प्रक्रिया और अदालत के आदेश का अधिकार है।",
            en: "Immediate eviction without notice is illegal under Indian law. Tenants have the right to legal process and court order.",
        },
        howToReduce: {
            mr: "लिखित करार मागा: 'निष्कासनासाठी 30 दिवसांची लिखित सूचना आवश्यक. अदालतीन आदेश शिवाय निष्कासन होणार नाही.'",
            hi: "लिखित शर्त मांगें: 'निष्कासन के लिए 30 दिन की लिखित सूचना आवश्यक है। अदालत के आदेश के बिना निष्कासन नहीं होगा।'",
            en: "Demand in writing: 'Eviction requires 30 days' written notice and court order. No eviction without legal process.'",
        },
        severity: "High",
        legalBasis: "Model Tenancy Act 2021, §5; Indian Contract Act §73; CPC §21",
        estimatedRiskDrop: 35,
        category: "rental",
    },
    {
        patterns: ["forfeiture of deposit", "deposit forfeited", "forfeits full"],
        issue: {
            mr: "सुरक्षा जमा केवळ दस्तऐवजीकृत नुकसानीसाठी जप्त करता येते, मनमानेपणे किंवा अटीच्या उल्लंघनासाठी नाही.",
            hi: "सुरक्षा जमा केवल प्रलेखित क्षति के लिए जब्त किया जा सकता है, मनमाने ढंग से या शर्तों के उल्लंघन के लिए नहीं।",
            en: "Security deposit can only be forfeited for documented damage, not arbitrarily or for breach of terms.",
        },
        howToReduce: {
            mr: "करार सुधारा: 'जमा केवळ लिखित पुरावा (रसीद, फोटो) असलेल्या नुकसानीसाठी जप्त. सामान्य टूट-फूट वगळली जाईल.'",
            hi: "अनुबंध संशोधित करें: 'जमा केवल लिखित प्रमाण (रसीद, फोटो) के साथ क्षति के लिए जब्त। सामान्य टूट-फूट को छोड़ा जाएगा।'",
            en: "Revise contract: 'Deposit forfeited only for documented damage (receipts, photos). Normal wear and tear excluded.'",
        },
        severity: "High",
        legalBasis:
            "Model Tenancy Act 2021, §4; Indian Consumer Protection Act 2019, §2(7)",
        estimatedRiskDrop: 32,
        category: "rental",
    },
    {
        patterns: ["at landlord's discretion", "landlord's discretion"],
        issue: {
            mr: "मकान मालिकाच्या एकतर्फी निर्णयावर अवलंबून असलेल्या अटी अप्रवर्तनीय असू शकतात कारण ते अनिश्चित व अन्यायसंगत आहेत.",
            hi: "मकान मालिक के एकतरफा निर्णय पर निर्भर शर्तें अप्रवर्तनीय हो सकती हैं क्योंकि वे अनिश्चित और अन्यायसंगत हैं।",
            en: "Terms dependent on landlord's sole discretion may be unenforceable as they are uncertain and unreasonable.",
        },
        howToReduce: {
            mr: "निश्चित मापदंड मागा: 'नोटीस पीरियड = 60 दिवस (निश्चित). वाढ = वार्षिक 10% किंवा CPI, जो भी कमी हो.'",
            hi: "निश्चित मानदंड मांगें: 'नोटिस अवधि = 60 दिन (निश्चित)। वृद्धि = वार्षिक 10% या CPI, जो भी कम हो।'",
            en: "Demand fixed terms: 'Notice period = 60 days (fixed). Increase = 10% p.a. or CPI, whichever is lower.'",
        },
        severity: "Medium",
        legalBasis:
            "Indian Contract Act §29 (unreasonable restraint); Model Tenancy Act 2021, §2(h)",
        estimatedRiskDrop: 28,
        category: "rental",
    },
    {
        patterns: ["flat deduction", "regardless of condition"],
        issue: {
            mr: "घराची स्थिती कशीही असली तरी निश्चित रक्कम कापण्याची अट अन्यायसंगत आहे. किरायेदारांना वास्तविक नुकसान सिद्ध करण्याचा अधिकार आहे.",
            hi: "घर की स्थिति कुछ भी हो, निश्चित राशि काटना अन्यायसंगत है। किरायेदारों को वास्तविक क्षति साबित करने का अधिकार है।",
            en: "Deducting a fixed amount regardless of actual condition is unreasonable. Tenants have the right to dispute.",
        },
        howToReduce: {
            mr: "घर ताब्यात घेताना फोटो/व्हिडिओ पुरावा घ्या. करारात लिहून घ्या: 'कपात केवळ वास्तविक नुकसान व खर्चाशी संबंधित (रसीद आवश्यक).'",
            hi: "घर लेते समय फोटो/वीडियो सबूत लें। अनुबंध में लिखवाएं: 'कटौती केवल वास्तविक नुकसान और खर्च के लिए (रसीद आवश्यक)।'",
            en: "Take photo/video evidence when taking possession. Write: 'Deductions only for actual damage with receipts.'",
        },
        severity: "High",
        legalBasis: "Indian Contract Act §73 (reasonable compensation); Model Tenancy Act 2021, §4",
        estimatedRiskDrop: 30,
        category: "rental",
    },
    {
        patterns: ["upfront processing fee", "pay before disbursement"],
        issue: {
            mr: "वैध कर्जदाता कर्जाच्या रकमेतून शुल्क कापतात, अग्रिम नाही. अग्रिम रक्कम मागणे हे advance-fee scam किंवा अवैध व्यवहार आहे.",
            hi: "वैध ऋणदाता ऋण राशि से शुल्क काटते हैं, अग्रिम नहीं। अग्रिम राशि मांगना advance-fee scam या अवैध व्यवहार है।",
            en: "Legitimate lenders deduct fees from loan amount, not upfront. Demanding upfront payment is an advance-fee scam.",
        },
        howToReduce: {
            mr: "कोणताही अग्रिम रक्कम पाठवू नका. पोलिस (1930) किंवा RBI (1800-180-1111) ला तक्रार करा. अधिकृत बँकेशी संपर्क साधा.",
            hi: "कोई अग्रिम राशि न भेजें। पुलिस (1930) या RBI (1800-180-1111) को शिकायत दर्ज करें। अधिकृत बैंक से संपर्क करें।",
            en: "Do not send any upfront amount. Report to police (1930) or RBI (1800-180-1111). Contact authorized bank directly.",
        },
        severity: "High",
        legalBasis:
            "RBI Consumer Protection Notice; Indian Penal Code §420 (cheating); RBI Master Circular on Lending",
        estimatedRiskDrop: 40,
        category: "loan",
    },
    {
        patterns: ["mandatory insurance", "cannot be declined"],
        issue: {
            mr: "बंधनकारक विमा कर्जाचा खर्च वाढवते आणि RBI नियमांनुसार विमा ऐच्छिक असले पाहिजे.",
            hi: "अनिवार्य बीमा ऋण की लागत बढ़ाता है और RBI नियमों के अनुसार बीमा वैकल्पिक होना चाहिए।",
            en: "Mandatory insurance increases loan cost and violates RBI guidelines requiring insurance to be optional.",
        },
        howToReduce: {
            mr: "लेखी मागा: '(1) विमा ऐच्छिक आहे, (2) विमा नाकारल्यास कर्जदर वाढणार नाही, (3) पॉलिसी दस्तऐवज व दावा निपटान अनुपात दाखवा.'",
            hi: "लिखित मांगें: '(1) बीमा वैकल्पिक है, (2) बीमा नकारने पर दर नहीं बढ़ेगी, (3) पॉलिसी दस्तावेज़ और दावा निपटान अनुपात दिखाएं।'",
            en: "Demand in writing: '(1) Insurance is optional, (2) No rate increase if declined, (3) Show policy document and claim settlement ratio.'",
        },
        severity: "High",
        legalBasis:
            "RBI Master Circular on Lending; Insurance Act §41 (voluntary insurance); Consumer Protection Act 2019",
        estimatedRiskDrop: 28,
        category: "loan",
    },
    {
        patterns: ["click here immediately", "verify otp", "confirm upi"],
        issue: {
            mr: "लिंक क्लिक करणे, OTP शेअर करणे किंवा UPI पुष्टी करणे तात्काळ आर्थिक नुकसान किंवा खाता हॅकिंग करू शकते.",
            hi: "लिंक क्लिक करना, OTP साझा करना या UPI पुष्टि करना तत्काल वित्तीय नुकसान या खाता हैकिंग कर सकता है।",
            en: "Clicking links, sharing OTPs, or confirming UPI can result in immediate financial loss or account hacking.",
        },
        howToReduce: {
            mr: "कोणत्याही लिंकवर क्लिक करू नका. OTP किंवा PIN कोणाला शेअर करू नका. अधिकृत अॅपमधून थेट सत्यापन करा.",
            hi: "किसी भी लिंक पर क्लिक न करें। OTP या PIN किसी को साझा न करें। अधिकृत ऐप से सीधे सत्यापन करें।",
            en: "Do not click any links. Never share OTP or PIN. Verify directly through official app or website.",
        },
        severity: "High",
        legalBasis:
            "Indian Penal Code §420 (cheating); Information Technology Act 2000, §66 (phishing); Cybercrime Act",
        estimatedRiskDrop: 40,
        category: "scam",
    },
    {
        patterns: ["parcel arrested", "illegal parcel", "customs clearance"],
        issue: {
            mr: "कोणत्याही पार्सल अटक किंवा सीमा शुल्क समस्या सरकारी संस्था सरकारी माध्यमातून सूचित करते, SMS/लिंकद्वारे नाही.",
            hi: "किसी भी पार्सल गिरफ्तारी या सीमा शुल्क समस्या के बारे में सरकारी एजेंसी आधिकारिक माध्यम से सूचित करती है, SMS/लिंक से नहीं।",
            en: "Any parcel arrest or customs issue is communicated by official government channels, never via SMS or links.",
        },
        howToReduce: {
            mr: "लिंक अनदेखी करा. सेंडर ब्लॉक करा. अधिकृत सीमा शुल्क वेबसाइट (cbic.gov.in) वर तपासा किंवा 1930 ला कॉल करा.",
            hi: "लिंक को अनदेखा करें। प्रेषक को ब्लॉक करें। अधिकृत सीमा शुल्क वेबसाइट (cbic.gov.in) पर जांचें या 1930 पर कॉल करें।",
            en: "Ignore the link. Block the sender. Check official customs website (cbic.gov.in) or call 1930.",
        },
        severity: "High",
        legalBasis:
            "Indian Penal Code §420, §506 (cheating, criminal intimidation); Customs Act §110",
        estimatedRiskDrop: 40,
        category: "scam",
    },
];

/**
 * Enrich LLM-generated red flags with legal database entries
 * Adds legal citations and standardized language
 *
 * KEY FIX: Proper type handling and cleaner loop logic
 */
export function enrichRedFlagsWithLegal(
    llmFlags: Array<{
        quote: string;
        issue: string;
        howToReduce: string;
        estimatedRiskDrop: number;
        severity: "High" | "Medium" | "Low";
    }>,
    text: string,
    language: Language
): EnrichedRedFlag[] {
    const enriched: EnrichedRedFlag[] = [];
    const lowerText = text.toLowerCase();
    const processedPatterns = new Set<string>();

    // PASS 1: Enrich existing LLM flags with legal database
    for (const llmFlag of llmFlags) {
        const enrichedFlag: EnrichedRedFlag = {
            quote: llmFlag.quote,
            issue: llmFlag.issue,
            howToReduce: llmFlag.howToReduce,
            estimatedRiskDrop: llmFlag.estimatedRiskDrop,
            severity: llmFlag.severity,
        };

        // Try to match with database entry
        let found = false;
        for (const dbEntry of INDIAN_RED_FLAGS) {
            for (const pattern of dbEntry.patterns) {
                const matchesQuote = llmFlag.quote.toLowerCase().includes(pattern);
                const matchesText = lowerText.includes(pattern);

                if (matchesQuote || matchesText) {
                    enrichedFlag.severity = dbEntry.severity;
                    enrichedFlag.issue = dbEntry.issue[language];
                    enrichedFlag.howToReduce = dbEntry.howToReduce[language];
                    enrichedFlag.estimatedRiskDrop = Math.max(
                        enrichedFlag.estimatedRiskDrop,
                        dbEntry.estimatedRiskDrop
                    );
                    enrichedFlag.legalBasis = dbEntry.legalBasis;
                    processedPatterns.add(pattern);
                    found = true;
                    break;
                }
            }
            if (found) break;
        }

        enriched.push(enrichedFlag);
    }

    // PASS 2: Add new flags from database if not already covered
    for (const dbEntry of INDIAN_RED_FLAGS) {
        if (enriched.length >= 4) break;

        for (const pattern of dbEntry.patterns) {
            const alreadyProcessed = processedPatterns.has(pattern);
            const patternInText = lowerText.includes(pattern);

            if (!alreadyProcessed && patternInText) {
                enriched.push({
                    quote: pattern,
                    issue: dbEntry.issue[language],
                    howToReduce: dbEntry.howToReduce[language],
                    estimatedRiskDrop: dbEntry.estimatedRiskDrop,
                    severity: dbEntry.severity,
                    legalBasis: dbEntry.legalBasis,
                });
                processedPatterns.add(pattern);
                break;
            }
        }
    }

    // Return top 4 flags
    return enriched.slice(0, 4);
}