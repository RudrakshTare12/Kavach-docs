import type { Language, RedFlag } from "./samples";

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
    const normalized = verdict.toLowerCase();
    if (
        normalized.includes("high risk") ||
        normalized.includes("scam") ||
        normalized.includes("धोका") ||
        normalized.includes("जोखिम")
    ) {
        return "legal";
    }
    if (
        normalized.includes("negotiate") ||
        normalized.includes("clarify") ||
        normalized.includes("caution") ||
        normalized.includes("सावधानता") ||
        normalized.includes("सावधानी")
    ) {
        return "firm";
    }
    return "polite";
}

export function generateReplyDraft(
    verdict: string,
    redFlags: RedFlag[],
    language?: Language
): Record<Language, string> {
    void language;
    const tone = determineTone(verdict);

    let category: "rental" | "loan" | "scam" = "loan";
    if (redFlags.length > 0) {
        const firstFlag = redFlags[0] as unknown as Record<string, unknown> | undefined;
        const firstQuote = String(
            firstFlag?.quote ?? firstFlag?.clause ?? firstFlag?.title ?? ""
        ).toLowerCase();
        if (
            firstQuote.includes("rent") ||
            firstQuote.includes("deposit") ||
            firstQuote.includes("eviction") ||
            firstQuote.includes("भाड") ||
            firstQuote.includes("डिपॉझिट") ||
            firstQuote.includes("ठेव")
        ) {
            category = "rental";
        } else if (
            firstQuote.includes("scam") ||
            firstQuote.includes("parcel") ||
            firstQuote.includes("otp") ||
            firstQuote.includes("fraud") ||
            firstQuote.includes("घोटाळा")
        ) {
            category = "scam";
        }
    }

    const templates: Record<
        "rental" | "loan" | "scam",
        Record<"polite" | "firm" | "legal", Record<Language, string>>
    > = {
        rental: {
            polite: {
                mr: "नमस्कार, मला हे घर आवडले आहे. करार अंतिम करण्यापूर्वी काही अटी स्पष्ट करायच्या आहेत. कृपया पुढील माहिती लेखी स्वरूपात पाठवा: (१) लॉक-इन कालावधी आणि नोटीस कालावधी, (२) डिपॉझिट/ठेव परत मिळण्याची प्रक्रिया, (३) भाडेवाढीचे नियम. धन्यवाद.",
                hi: "नमस्ते, मुझे यह घर पसंद है। अनुबंध अंतिम करने से पहले कुछ शर्तें स्पष्ट करनी हैं। कृपया निम्नलिखित जानकारी लिखित रूप में भेजें: (1) लॉक-इन अवधि और नोटिस अवधि, (2) डिपॉज़िट वापस मिलने की प्रक्रिया, (3) किराया बढ़ाने के नियम। धन्यवाद।",
                en: "Hello, I like this property. Before finalizing the agreement, I need to clarify a few terms. Please send the following in writing: (1) Lock-in period and notice period, (2) How the deposit will be returned, (3) Rules for rent increase. Thank you.",
            },
            firm: {
                mr: "भाडेकरारात दुरुस्ती करणे आवश्यक आहे. भारतीय कायद्यानुसार (Model Tenancy Act 2021) पुढील अटी अन्यायकारक आहेत: (१) तात्काळ निष्कासन, (२) मनमानी ठेव जप्ती, (३) घरमालकाचे एकतर्फी निर्णय. कृपया ७ दिवसांत सुधारणा करा, अन्यथा मी करार रद्द करेन.",
                hi: "किराया अनुबंध में सुधार आवश्यक है। भारतीय कानून (Model Tenancy Act 2021) के तहत निम्नलिखित शर्तें अनुचित हैं: (1) तत्काल निष्कासन, (2) मनमानी डिपॉज़िट जब्ती, (3) मकान मालिक का एकतरफा निर्णय। कृपया 7 दिनों में सुधार करें, अन्यथा मैं अनुबंध रद्द कर दूंगा।",
                en: "This rental agreement requires amendments. Under Indian law (Model Tenancy Act 2021), the following terms are illegal or unreasonable: (1) Immediate eviction, (2) Arbitrary deposit forfeiture, (3) Landlord's unilateral decisions. Please revise within 7 days, or I will cancel the agreement.",
            },
            legal: {
                mr: "औपचारिक नोटीस: हा भाडेकरार Model Tenancy Act 2021 चे उल्लंघन करतो. कृपया पुढील अटी तात्काळ सुधारा: (१) निष्कासनासाठी ३० दिवसांची लेखी सूचना, (२) केवळ दस्तऐवजीकृत नुकसानीसाठी ठेव कपात, (३) निश्चित नोटीस कालावधी. ७ दिवसांत दुरुस्ती न झाल्यास मी कायदेशीर कारवाई करेन.",
                hi: "औपचारिक नोटिस: यह किराया अनुबंध Model Tenancy Act 2021 का उल्लंघन करता है। कृपया निम्नलिखित शर्तों को तत्काल सुधारें: (1) निष्कासन के लिए 30 दिन की लिखित सूचना, (2) केवल प्रलेखित नुकसान के लिए डिपॉज़िट कटौती, (3) निश्चित नोटिस अवधि। 7 दिनों में सुधार न होने पर मैं कानूनी कार्रवाई करूँगा।",
                en: "Formal Notice: This rental agreement violates Model Tenancy Act 2021. Immediately revise: (1) Eviction requires 30 days' written notice, (2) Deposit forfeited only for documented damage, (3) Fixed notice period. If not amended within 7 days, I will pursue legal action and claim damages.",
            },
        },
        loan: {
            polite: {
                mr: "कृपया कर्जाच्या सर्व अटी स्पष्ट करा. मला लेखी माहिती हवी आहे: (१) सर्व शुल्क कापल्यानंतर मिळणारी निव्वळ रक्कम, (२) एकूण व्याज आणि शुल्क, (३) विमा ऐच्छिक आहे याची स्पष्टता, (४) ऑटो-डेबिट नियम. ही माहिती मिळाल्यानंतर मी निर्णय घेईन.",
                hi: "कृपया ऋण की सभी शर्तें स्पष्ट करें। मुझे लिखित जानकारी चाहिए: (1) सभी शुल्क कटने के बाद मिलने वाली शुद्ध राशि, (2) कुल ब्याज और शुल्क, (3) बीमा वैकल्पिक है इसकी स्पष्टता, (4) ऑटो-डेबिट नियम। यह जानकारी मिलने के बाद मैं निर्णय लूँगा।",
                en: "Please clarify all loan terms. I need written information: (1) Net amount (after all fees), (2) Total interest and charges, (3) Confirm insurance is optional, (4) Auto-debit rules. I will decide after reviewing.",
            },
            firm: {
                mr: "RBI नियमांनुसार सर्व शुल्क आणि व्याजदर आगाऊ जाहीर करणे बंधनकारक आहे. मला Key Fact Statement (KFS) हवा आहे. विमा ऐच्छिक असावा. आगाऊ शुल्क कर्जाच्या रकमेतून वजा केले जाणार नसेल तर मी हा कर्ज प्रस्ताव नाकारेन.",
                hi: "RBI नियमों के अनुसार सभी शुल्क और ब्याज दर अग्रिम बताना अनिवार्य है। मुझे Key Fact Statement (KFS) चाहिए। बीमा वैकल्पिक होना चाहिए। यदि अग्रिम शुल्क ऋण राशि से नहीं काटे जाएंगे, तो मैं यह प्रस्ताव अस्वीकार कर दूँगा।",
                en: "Per RBI rules, all fees and interest rates must be disclosed upfront. I am requesting the Key Fact Statement (KFS). Insurance is not mandatory—it must be optional. If upfront fees are not deducted from the loan amount, I will reject the offer.",
            },
            legal: {
                mr: "औपचारिक नोटीस: लपलेले शुल्क आणि सक्तीचा विमा RBI मार्गदर्शक तत्त्वांचे उल्लंघन करतात. तात्काळ सुधारणा करा: (१) Key Fact Statement (KFS) पाठवा, (२) विमा ऐच्छिक करा, (३) सर्व शुल्क स्पष्ट करा. ५ दिवसांत सुधारणा न झाल्यास मी RBI (1800-180-1111) कडे तक्रार दाखल करेन.",
                hi: "औपचारिक नोटिस: छिपे शुल्क और अनिवार्य बीमा RBI दिशानिर्देशों का उल्लंघन करते हैं। तत्काल सुधार करें: (1) Key Fact Statement (KFS) भेजें, (2) बीमा वैकल्पिक करें, (3) सभी शुल्क स्पष्ट करें। 5 दिनों में सुधार न होने पर मैं RBI (1800-180-1111) में शिकायत दर्ज करूँगा।",
                en: "Formal Notice: Hidden fees and mandatory insurance violate RBI guidelines. Immediate corrections: (1) Send Key Fact Statement (KFS), (2) Make insurance optional, (3) Disclose all fees. If not corrected within 5 days, I will file a complaint with RBI (1800-180-1111).",
            },
        },
        scam: {
            polite: {
                mr: "हा संदेश संशयास्पद वाटत आहे. कृपया अधिकृत माध्यमातून खात्री करा. मी कोणत्याही लिंकवर क्लिक करणार नाही किंवा OTP शेअर करणार नाही.",
                hi: "यह संदेश संदिग्ध लगता है। कृपया आधिकारिक माध्यम से पुष्टि करें। मैं किसी लिंक पर क्लिक नहीं करूँगा या OTP साझा नहीं करूँगा।",
                en: "This message looks suspicious. Please verify through official channels. I will not click any links or share OTPs.",
            },
            firm: {
                mr: "हा फसवणूक/स्कॅम संदेश आहे. मी कोणत्याही लिंकवर क्लिक करणार नाही, OTP देणार नाही किंवा पैसे पाठवणार नाही. मी सेंडर ब्लॉक करत आहे.",
                hi: "यह एक स्कैम/धोखाधड़ी संदेश है। मैं किसी लिंक पर क्लिक नहीं करूँगा, OTP साझा नहीं करूँगा या पैसे नहीं भेजूँगा। मैं प्रेषक को ब्लॉक कर रहा हूँ।",
                en: "This is a scam. I will not click links, share OTPs, or send money. Blocking the sender.",
            },
            legal: {
                mr: "सायबर गुन्हा नोटीस: हा संदेश/लिंक स्कॅम आहे. मी पोलिस (1930) आणि RBI (1800-180-1111) कडे तक्रार करत आहे. सेंडर ब्लॉक व रिपोर्ट करत आहे तसेच cybercrime.gov.in वर तक्रार नोंदवीन.",
                hi: "साइबर अपराध नोटिस: यह संदेश/लिंक स्कैम है। मैं पुलिस (1930) और RBI (1800-180-1111) में शिकायत दर्ज कर रहा हूँ। प्रेषक को ब्लॉक व रिपोर्ट कर रहा हूँ तथा cybercrime.gov.in पर शिकायत दर्ज करूँगा।",
                en: "Cybercrime Notice: This message/link is a scam. Filing complaints with police (1930) and RBI (1800-180-1111). Blocking and reporting sender. Will file complaint on cybercrime.gov.in.",
            },
        },
    };

    const template = templates[category]?.[tone] || templates.loan[tone];

    return {
        mr: template.mr,
        hi: template.hi,
        en: template.en,
    };
}