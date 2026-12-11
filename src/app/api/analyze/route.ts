import { NextRequest, NextResponse } from "next/server";
import type { AnalysisResult, Language } from "@/lib/samples";

interface AnalyzeRequestBody {
    text?: string;
    language?: Language;
    provider?: "auto" | "gemini" | "groq" | "adaption";
}

function buildSystemPrompt(language: Language): string {
    const langLabel =
        language === "hi"
            ? "Hindi (in Hinglish/Hindi clear tone)"
            : language === "mr"
                ? "Marathi (clear practical tone)"
                : "English";

    return `You are KavachDocs, an Indian consumer protection, contract-clause, and scam-detection assistant.
Analyze the user's document, agreement, notice, or message with Indian context (rent/lease locks, security deposits, hidden charges, digital/cyber/legal/parcel scams, UPI/OTP traps).
Respond ONLY with valid JSON matching this exact shape:
{
  "docType": "string",
  "riskScore": 0,
  "verdict": "Safe" | "Negotiate / Clarify" | "High Risk / Likely Scam",
  "summary": {
    "en": "concise English summary",
    "hi": "concise Hindi summary",
    "mr": "concise Marathi summary"
  },
  "redFlags": [
    {
      "quote": "exact short phrase from text",
      "issue": "why this is risky in plain words",
      "severity": "High" | "Medium" | "Low"
    }
  ],
  "actionSteps": ["step 1", "step 2", "step 3"],
  "counterDraft": "polite practical reply or negotiation draft",
  "disclaimer": "Informational analysis only—not formal legal advice."
}
Primary user language preference: ${langLabel}. Keep riskScore between 0 and 100.`;
}

function parseJsonSafe(rawText: string, fallbackText: string): AnalysisResult {
    const cleaned = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .trim();

    const parsed = JSON.parse(cleaned);

    const validVerdicts: AnalysisResult["verdict"][] = [
        "Safe",
        "Negotiate / Clarify",
        "High Risk / Likely Scam",
    ];

    const verdict: AnalysisResult["verdict"] = validVerdicts.includes(
        parsed.verdict
    )
        ? parsed.verdict
        : "Negotiate / Clarify";

    const clampedScore =
        typeof parsed.riskScore === "number"
            ? Math.max(0, Math.min(100, Math.round(parsed.riskScore)))
            : 65;

    return {
        docType:
            typeof parsed.docType === "string" && parsed.docType.trim()
                ? parsed.docType.trim()
                : "Document / Message",
        riskScore: clampedScore,
        verdict,
        summary: {
            en:
                parsed?.summary?.en ||
                `Analyzed text (${fallbackText.slice(0, 80)}...). Review highlighted clauses carefully before taking action.`,
            hi:
                parsed?.summary?.hi ||
                "Document/message ka analysis poora hua. Kisi bhi payment ya signature se pehle risky clauses check karein.",
            mr:
                parsed?.summary?.mr ||
                "दस्तऐवज/मेसेजचे विश्लेषण पूर्ण झाले आहे. स्वाक्षरी किंवा पेमेंटपूर्वी धोकादायक अटी तपासा.",
        },
        redFlags: Array.isArray(parsed.redFlags)
            ? parsed.redFlags.slice(0, 6).map((item: Record<string, unknown>) => ({
                quote: String(item?.quote || "Clause highlight"),
                issue: String(item?.issue || "Potentially unfavorable or high-risk term."),
                severity:
                    item?.severity === "High" ||
                    item?.severity === "Medium" ||
                    item?.severity === "Low"
                        ? item.severity
                        : "Medium",
            }))
            : [],
        actionSteps: Array.isArray(parsed.actionSteps)
            ? parsed.actionSteps.slice(0, 5).map((s: unknown) => String(s))
            : [
                "Verify sender or counterparty independently before sharing sensitive details or money.",
                "Ask for unclear or one-sided terms in writing.",
            ],
        counterDraft:
            typeof parsed.counterDraft === "string" && parsed.counterDraft.trim()
                ? parsed.counterDraft.trim()
                : "Please share clear written terms and official verification details before I proceed.",
        disclaimer:
            typeof parsed.disclaimer === "string" && parsed.disclaimer.trim()
                ? parsed.disclaimer.trim()
                : "Informational analysis only—not formal legal advice. Consult a qualified advocate for binding contracts.",
    };
}

async function callGemini(promptText: string, systemPrompt: string): Promise<string> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.startsWith("paste_")) {
        throw new Error("Missing GEMINI_API_KEY");
    }

    const res = await fetch(
        `[https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=$](https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=$){encodeURIComponent(
      apiKey
    )}`,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemPrompt }] },
                contents: [{ role: "user", parts: [{ text: promptText }] }],
                generationConfig: {
                    temperature: 0.2,
                    responseMimeType: "application/json",
                },
            }),
        }
    );

    if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Gemini error ${res.status}: ${errBody}`);
    }

    const data = await res.json();
    const content = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!content) throw new Error("Empty Gemini response");
    return content;
}

async function callGroq(promptText: string, systemPrompt: string): Promise<string> {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey || apiKey.startsWith("paste_")) {
        throw new Error("Missing GROQ_API_KEY");
    }

    const res = await fetch("[https://api.groq.com/openai/v1/chat/completions](https://api.groq.com/openai/v1/chat/completions)", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            temperature: 0.2,
            response_format: { type: "json_object" },
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: promptText },
            ],
        }),
    });

    if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Groq error ${res.status}: ${errBody}`);
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new Error("Empty Groq response");
    return content;
}

async function callAdaption(promptText: string, systemPrompt: string): Promise<string> {
    const apiKey = process.env.ADAPTION_API_KEY;
    if (!apiKey || apiKey.startsWith("paste_")) {
        throw new Error("Missing ADAPTION_API_KEY");
    }

    const res = await fetch("[https://api.adaptionlabs.ai/v1/chat/completions](https://api.adaptionlabs.ai/v1/chat/completions)", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            model: "adaption-default",
            temperature: 0.2,
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: promptText },
            ],
        }),
    });

    if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Adaption error ${res.status}: ${errBody}`);
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new Error("Empty Adaption response");
    return content;
}

export async function POST(req: NextRequest) {
    try {
        const body = (await req.json()) as AnalyzeRequestBody;
        const text = (body.text || "").trim();
        const language: Language =
            body.language === "hi" || body.language === "mr" ? body.language : "en";
        const provider = body.provider || "auto";

        if (!text) {
            return NextResponse.json(
                { error: "Please provide document or message text to analyze." },
                { status: 400 }
            );
        }

        const systemPrompt = buildSystemPrompt(language);
        const promptText = `Analyze this text:\n"""\n${text}\n"""`;

        const providersInOrder: Array<{
            name: "gemini" | "groq" | "adaption";
            fn: () => Promise<string>;
        }> = [
            { name: "gemini", fn: () => callGemini(promptText, systemPrompt) },
            { name: "groq", fn: () => callGroq(promptText, systemPrompt) },
            { name: "adaption", fn: () => callAdaption(promptText, systemPrompt) },
        ];

        const ordered =
            provider === "auto"
                ? providersInOrder
                : [
                    ...providersInOrder.filter((p) => p.name === provider),
                    ...providersInOrder.filter((p) => p.name !== provider),
                ];

        const errors: string[] = [];

        for (const p of ordered) {
            try {
                const raw = await p.fn();
                const result = parseJsonSafe(raw, text);
                return NextResponse.json({
                    providerUsed: p.name,
                    result,
                });
            } catch (err) {
                errors.push(`${p.name}: ${(err as Error).message}`);
            }
        }

        // Fallback safety response if external APIs are unreachable or rate-limited during demo
        const fallbackResult: AnalysisResult = {
            docType: "Quick Heuristic Scan",
            riskScore: 70,
            verdict: "Negotiate / Clarify",
            summary: {
                en: "Live AI providers could not all be reached right now; here is a baseline clause & scam safety check.",
                hi: "Abhi external AI APIs se turant response nahi mila; neeche basic safety aur clause check diya gaya hai.",
                mr: "सध्या बाह्य AI APIs कडून त्वरित उत्तर मिळाले नाही; खाली मूलभूत तपासणी दिली आहे.",
            },
            redFlags: [
                {
                    quote: text.slice(0, 120),
                    issue:
                        "Check for urgent payment demands, lock-in penalties, or unverified links/claims before acting.",
                    severity: "Medium",
                },
            ],
            actionSteps: [
                "Verify any payment request, deadline, or legal claim via official channels.",
                "Keep written proof of all agreements, receipts, and promises.",
            ],
            counterDraft:
                "Could you please share official written terms and verification details so I can review them carefully?",
            disclaimer:
                "Informational analysis only—not formal legal advice. Consult a qualified advocate for binding contracts.",
        };

        return NextResponse.json({
            providerUsed: "fallback",
            warnings: errors,
            result: fallbackResult,
        });
    } catch (err) {
        return NextResponse.json(
            { error: (err as Error).message || "Failed to analyze document." },
            { status: 500 }
        );
    }
}