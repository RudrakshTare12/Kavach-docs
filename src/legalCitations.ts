/**
 * Legal citations database for Indian consumer law
 * Maps risk phrases to relevant legal acts and sections
 */

export const LEGAL_CITATIONS: Record<string, string[]> = {
    // Rental agreements
    "immediate eviction": [
        "Model Tenancy Act 2021, §5",
        "Indian Contract Act 1872, §73",
        "CPC 1908, §21",
    ],
    "eviction without notice": [
        "Model Tenancy Act 2021, §5",
        "Indian Contract Act 1872, §73",
    ],
    "forfeiture of deposit": [
        "Model Tenancy Act 2021, §4",
        "Indian Consumer Protection Act 2019, §2(7)",
    ],
    "deposit forfeited": [
        "Model Tenancy Act 2021, §4",
        "Indian Consumer Protection Act 2019, §2(7)",
    ],
    "landlord's discretion": [
        "Indian Contract Act 1872, §29",
        "Model Tenancy Act 2021, §2(h)",
    ],
    "lock-in period": [
        "Model Tenancy Act 2021, §2(h)",
        "Indian Contract Act 1872, §27",
    ],

    // Loan agreements
    "upfront processing fee": [
        "RBI Master Circular on Lending",
        "Indian Penal Code 1860, §420",
        "Consumer Protection Act 2019, §2(7)",
    ],
    "mandatory insurance": [
        "RBI Master Circular on Lending",
        "Insurance Act 1938, §41",
        "Consumer Protection Act 2019, §2(7)",
    ],
    "auto-debit": [
        "RBI Guidelines on Recurring Transactions",
        "Payment and Settlement Systems Act 2007, §4",
    ],
    "hidden charges": [
        "RBI Master Circular on Lending",
        "Consumer Protection Act 2019, §2(7)",
    ],

    // Scams
    "click here immediately": [
        "Indian Penal Code 1860, §420",
        "Information Technology Act 2000, §66",
    ],
    "verify otp": [
        "Indian Penal Code 1860, §420",
        "Information Technology Act 2000, §66",
        "Cybercrime Act",
    ],
    "parcel arrested": [
        "Indian Penal Code 1860, §420",
        "Indian Penal Code 1860, §506",
        "Customs Act 1962, §110",
    ],
    "confirm upi": [
        "Indian Penal Code 1860, §420",
        "Information Technology Act 2000, §66",
    ],
};

export function getCitationsForFlag(quote: string): string[] {
    const lowerQuote = quote.toLowerCase();

    for (const [key, citations] of Object.entries(LEGAL_CITATIONS)) {
        if (lowerQuote.includes(key)) {
            return citations;
        }
    }

    return [];
}

export function getCitationText(citations: string[]): string {
    if (citations.length === 0) return "";
    if (citations.length === 1) return citations[0];
    if (citations.length === 2) return citations.join(" & ");
    return citations.slice(0, -1).join(", ") + " & " + citations[citations.length - 1];
}