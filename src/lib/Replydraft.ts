import type { Language, RedFlag } from "./samples";

export function generateReplyDraft(
    verdict: string,
    flags: RedFlag[],
    language: Language
): string {
    const code = String(language).toUpperCase();
    const topIssues = flags
        .slice(0, 3)
        .map((f, i) => `${i + 1}. ${f.title || f.clause || f.reason || "Clause"}`)
        .join("\n");

    if (code === "HI") {
        return `नमस्ते, मैंने साझा किए गए विवरण/शर्तों (${verdict}) की समीक्षा की है। आगे बढ़ने से पहले कृपया इन बिंदुओं पर स्पष्ट लिखित संशोधन साझा करें:\n${topIssues || "मुख्य शर्तें व शुल्क"}`;
    }

    if (code === "MR") {
        return `नमस्कार, मी शेअर केलेल्या अटी/तपशिलांची (${verdict}) तपासणी केली आहे. पुढे जाण्यापूर्वी कृपया खालील मुद्द्यांवर स्पष्ट लेखी बदल द्या:\n${topIssues || "मुख्य अटी व शुल्क"}`;
    }

    return `Hello, I reviewed the shared terms (${verdict}). Before proceeding, please share clear written revisions on these points:\n${topIssues || "Key terms, fees, and obligations"}`;
}