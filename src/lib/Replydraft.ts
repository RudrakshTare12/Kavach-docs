/**
 * Multilingual Reply Draft Generator
 * Produces polite/firm/legal tone variants with delivery method guidance.
 */

import type { Language } from "./samples";

export interface ReplyDraft {
    mr: string;
    hi: string;
    en: string;
    tone: "polite" | "firm" | "legal";
    sendVia: string;
    copyHint: string;
}

export function determineTone(
    verdict: string
): "polite" | "firm" | "legal" {
    if (verdict === "High Risk / Likely Scam") return "legal";
    if (verdict === "Negotiate / Clarify") return "firm";
    return "polite";
}

export function generateReplyDraft(
    verdict: string,
    redFlags: Array<{
        quote: string;
        issue: string;
        howToReduce: string;
        estimatedRiskDrop: number;
        severity: "High" | "Medium" | "Low";
    }>,
    language: Language
): ReplyDraft {
    const tone = determineTone(verdict);
    const isScam = verdict === "High Risk / Likely Scam";

    let category: "rental" | "loan" | "scam" = "loan";
    if (redFlags.length > 0) {
        const firstQuote = redFlags[0].quote.toLowerCase();
        if (
            firstQuote.includes("rent") ||
            firstQuote.includes("deposit") ||
            firstQuote.includes("eviction")
        ) {
            category = "rental";
        } else if (
            firstQuote.includes("scam") ||
            firstQuote.includes("parcel") ||
            firstQuote.includes("otp")
        ) {
            category = "scam";
        }
    }

    const templates: Record<
        "rental" | "loan" | "scam",
        Record<
            "polite" | "firm" | "legal",
            Record<Language, string>
        >
    > = {
        rental: {
            polite: {
                mr: "नमस्कार, मला हे घर आवडले आहे. करार अंतिम करण्यापूर्वी काही अटी स्पष्ट करायला हव्या. कृपया लेखी स्वरूपात पुढील माहिती पाठवा: (1) लॉक-इन कालावधी आणि नोटीस पीरियड, (2) जमा कसे परत मिळेल, (3) वाढीचे नियम. धन्यवाद.",
                hi: "नमस्ते, मुझे यह घर पसंद है। अनुबंध अंतिम करने से पहले कुछ शर्तें स्पष्ट करनी हैं। कृपया निम्नलिखित जानकारी लिखित रूप में भेजें: (1) लॉक-इन अवधि और नोटिस अवधि, (2) जमा कैसे वापस मिलेगा, (3) वृद्धि के नियम। धन्यवाद।",
                en: "Hello, I like this property. Before finalizing the agreement, I need to clarify a few terms. Please send the following in writing: (1) Lock-in period and notice period, (2) How the deposit will be returned, (3) Rules for rent increase. Thank you.",
            },
            firm: {
                mr: "भाड्याची करार सुधार आवश्यक आहे. भारतीय कायद्यानुसार (Model Tenancy Act 2021), पुढील अटी अवैध किंवा अन्यायसंगत आहेत: (1) तात्काळ निष्कासन, (2) मनमानी जमा जप्ती, (3) मकान मालिकाच्या एकतर्फी निर्णय. कृपया 7 दिवसांत सुधार करा, अन्यथा मैं करार रद्द करीन.",
                hi: "भाड़े के अनुबंध में सुधार आवश्यक है। भारतीय कानून (Model Tenancy Act 2021) के तहत, निम्नलिखित शर्तें अवैध या अन्यायसंगत हैं: (1) तत्काल निष्कासन, (2) मनमानी जमा जब्ती, (3) मकान मालिक का एकतरफा निर्णय। कृपया 7 दिनों में सुधार करें, अन्यथा मैं अनुबंध रद्द कर दूंगा।",
                en: "This rental agreement requires amendments. Under Indian law (Model Tenancy Act 2021), the following terms are illegal or unreasonable: (1) Immediate eviction, (2) Arbitrary deposit forfeiture, (3) Landlord's unilateral decisions. Please revise within 7 days, or I will cancel the agreement.",
            },
            legal: {
                mr: "औपचारिक नोटिस: भाड्याची करार Model Tenancy Act 2021 चे उल्लंघन करते. पुढील अटी तात्काळ सुधारा: (1) निष्कासनासाठी 30 दिवसांची लिखित सूचना, (2) जमा केवळ दस्तऐवजीकृत नुकसानीसाठी, (3) निश्चित नोटीस पीरियड. 7 दिवसांत सुधार न झाल्यास, मैं कायदेशीर कार्रवाई करीन व नुकसान दावा दाखल करीन.",
                hi: "औपचारिक नोटिस: यह भाड़े का अनुबंध Model Tenancy Act 2021 का उल्लंघन करता है। निम्नलिखित शर्तों को तत्काल सुधारें: (1) निष्कासन के लिए 30 दिन की लिखित सूचना, (2) जमा केवल प्रलेखित क्षति के लिए, (3) निश्चित नोटिस अवधि। 7 दिनों में सुधार न होने पर, मैं कानूनी कार्रवाई करूंगा और नुकसान का दावा दाखिल करूंगा।",
                en: "Formal Notice: This rental agreement violates Model Tenancy Act 2021. Immediately revise: (1) Eviction requires 30 days' written notice, (2) Deposit forfeited only for documented damage, (3) Fixed notice period. If not amended within 7 days, I will pursue legal action and claim damages.",
            },
        },
        loan: {
            polite: {
                mr: "कृपया कर्जाच्या सर्व अटी स्पष्ट करा. मुझे लेखी माहिती हवी: (1) निव्वळ रक्कम (सर्व शुल्क कापल्यानंतर), (2) एकूण व्याज आणि शुल्क, (3) विमा ऐच्छिक आहे हे स्पष्ट करा, (4) ऑटो-डेबिट नियम. हे माहिती मिळल्यानंतर मैं निर्णय घेईन.",
                hi: "कृपया ऋण की सभी शर्तें स्पष्ट करें। मुझे लिखित जानकारी चाहिए: (1) शुद्ध राशि (सभी शुल्क कटने के बाद), (2) कुल ब्याज और शुल्क, (3) बीमा वैकल्पिक है यह स्पष्ट करें, (4) ऑटो-डेबिट नियम। यह जानकारी मिलने के बाद मैं निर्णय लूंगा।",
                en: "Please clarify all loan terms. I need written information: (1) Net amount (after all fees), (2) Total interest and charges, (3) Confirm insurance is optional, (4) Auto-debit rules. I will decide after reviewing.",
            },
            firm: {
                mr: "RBI नियमांनुसार, सर्व शुल्क आणि व्याज दर अग्रिम प्रकट करणे अनिवार्य आहे. Key Fact Statement (KFS) मागत आहे. विमा बंधनकारक नाही—हे ऐच्छिक असले पाहिजे. अग्रिम शुल्क कर्जाच्या रकमेतून कापा जाणार नाही तर मैं कर्ज नाकारीन.",
                hi: "RBI नियमों के अनुसार, सभी शुल्क और ब्याज दर अग्रिम प्रकट करना अनिवार्य है। Key Fact Statement (KFS) मांग रहा हूं। बीमा अनिवार्य नहीं है—यह वैकल्पिक होना चाहिए। यदि अग्रिम शुल्क ऋण राशि से नहीं काटे जाएंगे, तो मैं ऋण अस्वीकार करूंगा।",
                en: "Per RBI rules, all fees and interest rates must be disclosed upfront. I am requesting the Key Fact Statement (KFS). Insurance is not mandatory—it must be optional. If upfront fees are not deducted from the loan amount, I will reject the offer.",
            },
            legal: {
                mr: "औपचारिक नोटिस: लपलेले शुल्क आणि अनिवार्य विमा RBI नियमांचे उल्लंघन करते. तात्काळ सुधार: (1) Key Fact Statement (KFS) पाठवा, (2) विमा ऐच्छिक करा, (3) सर्व शुल्क प्रकट करा. 5 दिवसांत सुधार न झाल्यास, मैं RBI (1800-180-1111) ला तक्रार दाखल करीन.",
                hi: "औपचारिक नोटिस: छिपे हुए शुल्क और अनिवार्य बीमा RBI नियमों का उल्लंघन करते हैं। तत्काल सुधार: (1) Key Fact Statement (KFS) भेजें, (2) बीमा को वैकल्पिक बनाएं, (3) सभी शुल्क प्रकट करें। 5 दिनों में सुधार न होने पर, मैं RBI (1800-180-1111) को शिकायत दर्ज करूंगा।",
                en: "Formal Notice: Hidden fees and mandatory insurance violate RBI guidelines. Immediate corrections: (1) Send Key Fact Statement (KFS), (2) Make insurance optional, (3) Disclose all fees. If not corrected within 5 days, I will file a complaint with RBI (1800-180-1111).",
            },
        },
        scam: {
            polite: {
                mr: "हे संदेश संदिग्ध दिसत आहे. कृपया अधिकृत माध्यमातून पुष्टी करा. मैं कोणताही लिंक क्लिक करणार नाही किंवा OTP शेअर करणार नाही.",
                hi: "यह संदेश संदिग्ध लगता है। कृपया आधिकारिक माध्यम से पुष्टि करें। मैं कोई लिंक क्लिक नहीं करूंगा या OTP साझा नहीं करूंगा।",
                en: "This message looks suspicious. Please verify through official channels. I will not click any links or share OTPs.",
            },
            firm: {
                mr: "हे scam आहे. कोणताही लिंक क्लिक करणार नाही, OTP शेअर करणार नाही, पैसे पाठवणार नाही. सेंडर ब्लॉक करत आहे.",
                hi: "यह एक scam है। कोई लिंक क्लिक नहीं करूंगा, OTP साझा नहीं करूंगा, पैसे नहीं भेजूंगा। प्रेषक को ब्लॉक कर रहा हूं।",
                en: "This is a scam. I will not click links, share OTPs, or send money. Blocking the sender.",
            },
            legal: {
                mr: "साइबर क्राइम नोटिस: हा संदेश/लिंक scam आहे. पोलिस (1930) आणि RBI (1800-180-1111) ला तक्रार करत आहे. सेंडर ब्लॉक व रिपोर्ट करत आहे. cybercrime.gov.in वर तक्रार दाखल करीन.",
                hi: "साइबर क्राइम नोटिस: यह संदेश/लिंक एक scam है। पुलिस (1930) और RBI (1800-180-1111) को शिकायत दर्ज कर रहा हूं। प्रेषक को ब्लॉक और रिपोर्ट कर रहा हूं। cybercrime.gov.in पर शिकायत दाखिल करूंगा।",
                en: "Cybercrime Notice: This message/link is a scam. Filing complaints with police (1930) and RBI (1800-180-1111). Blocking and reporting sender. Will file complaint on cybercrime.gov.in.",
            },
        },
    };

    const template = templates[category]?.[tone] || templates.loan[tone];

    return {
        mr: template.mr,
        hi: template.hi,
        en: template.en,
        tone,
        sendVia: isScam
            ? "Police (1930) + RBI (1800-180-1111)"
            : tone === "legal"
                ? "Registered Letter / Advocate Notice"
                : "Email / WhatsApp",
        copyHint: `[${tone.toUpperCase()} TONE] Send via: ${
            isScam
                ? "Police (1930) + RBI (1800-180-1111) + cybercrime.gov.in"
                : tone === "legal"
                    ? "Registered Letter (keep proof of sending)"
                    : "Email (keep screenshot)"
        }. Keep a copy for your records.`,
    };
}