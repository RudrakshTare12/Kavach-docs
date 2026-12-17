import type { Language, RedFlag } from "./samples";

function defaultLawByLang(lang: Language): string {
    const code = String(lang).toUpperCase();
    if (code === "HI") {
        return "Indian Contract Act, 1872 (Sec. 23/74), Consumer Protection Act, 2019 व Model Tenancy Act, 2021 (राज्य में लागू होने पर)।";
    }
    if (code === "MR") {
        return "Indian Contract Act, 1872 (Sec. 23/74), Consumer Protection Act, 2019 व Model Tenancy Act, 2021 (राज्यात लागू असल्यास)।";
    }
    return "Indian Contract Act, 1872 (Sec. 23/74), Consumer Protection Act, 2019, and Model Tenancy Act, 2021 (where state-adopted).";
}

function defaultRefinementByLang(lang: Language): string {
    const code = String(lang).toUpperCase();
    if (code === "HI") {
        return "हस्ताक्षर या भुगतान से पहले एकतरफा या अस्पष्ट शर्त को स्पष्ट, संतुलित और लिखित रूप में बदलवाएं।";
    }
    if (code === "MR") {
        return "सही किंवा पैसे देण्यापूर्वी एकतर्फी किंवा अस्पष्ट अट स्पष्ट, संतुलित आणि लेखी स्वरूपात बदलून घ्या.";
    }
    return "Rewrite one-sided or vague terms into clear, mutual, and verifiable written language before signing or paying.";
}

export function enrichRedFlagsWithLegal(
    flags: RedFlag[],
    language: Language
): RedFlag[] {
    const fallbackLaw = defaultLawByLang(language);
    const fallbackRefine = defaultRefinementByLang(language);

    return flags.map((flag, idx) => ({
        ...flag,
        id: flag.id || `rf-${idx + 1}`,
        indianLaw:
            flag.indianLaw && flag.indianLaw.trim() ? flag.indianLaw : fallbackLaw,
        howToRefine:
            flag.howToRefine && flag.howToRefine.trim()
                ? flag.howToRefine
                : fallbackRefine,
    }));
}