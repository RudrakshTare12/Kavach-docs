import { NextRequest, NextResponse } from "next/server";
import { SAMPLES } from "@/lib/samples";
import { boostRiskScore } from "@/lib/riskWeights";
import { enrichRedFlagsWithLegal } from "@/lib/redFlagDatabase";
import { generateReplyDraft } from "@/lib/Replydraft";
import type { Language, AnalysisResult, RedFlag } from "@/lib/samples";

async function withTimeout<T>(
    promise: Promise<T>,
    timeoutMs: number = 10000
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

function getLocalizedStrings(language: Language, topic: string) {
    const langCode = String(language).toUpperCase();
    const cleanTopic = topic || "rental";

    if (langCode === "MR") {
        return {
            languageLabel: "Marathi (मराठी - देवनागरी लिपी)",
            promptRule:
                "CRITICAL: Write ALL text fields ('verdict', 'summary', every 'redFlags[].title', every 'redFlags[].reason', and every item in 'recommendations') strictly in natural, clear Marathi (Devanagari script). Only keep short exact quoted phrases from the user's input inside 'quote' if helpful.",
            defaultSummary: `${cleanTopic} मजकुराचे ग्राहक संरक्षण दृष्टिकोनातून विश्लेषण पूर्ण झाले आहे.`,
            fallbackSummary:
                "ग्राहक संरक्षण जोखीम नियमांवर आधारित स्वयंचलित मजकूर तपासणी तयार केली आहे.",
            cautionVerdict: "सावधानता / संभाव्य धोके आढळले",
            safeVerdict: "सध्या सुरक्षित व संतुलित वाटते",
            defaultFlagTitle: "एकतर्फी किंवा कडक अटींची तपासणी",
            defaultFlagReason:
                "पैसे देण्यापूर्वी किंवा स्वाक्षरी करण्यापूर्वी डिपॉझिट कपात, नोटीस कालावधी आणि दंड/शुल्क अटी काळजीपूर्वक तपासा.",
            defaultRecommendations: [
                "कोणतेही शुल्क, डिपॉझिट किंवा पेमेंट करण्यापूर्वी महत्त्वाच्या अटी लेखी स्वरूपात तपासा.",
                "करार, पावत्या आणि सर्व अधिकृत संवादाच्या प्रती जतन करून ठेवा.",
            ],
            fallbackRecommendations: [
                "पडताळणीशिवाय OTP, PIN किंवा आगाऊ शुल्क/डिपॉझिट देऊ नका.",
                "परतावा, लॉक-इन कालावधी आणि व्याज/शुल्काबाबत स्पष्ट लेखी अटी मागवा.",
            ],
        };
    }

    if (langCode === "HI") {
        return {
            languageLabel: "Hindi (हिन्दी - देवनागरी लिपि)",
            promptRule:
                "CRITICAL: Write ALL text fields ('verdict', 'summary', every 'redFlags[].title', every 'redFlags[].reason', and every item in 'recommendations') strictly in natural, clear Hindi (Devanagari script). Only keep short exact quoted phrases from the user's input inside 'quote' if helpful.",
            defaultSummary: `${cleanTopic} विवरण का उपभोक्ता सुरक्षा के नज़रिए से विश्लेषण पूरा हुआ।`,
            fallbackSummary:
                "उपभोक्ता सुरक्षा जोखिम नियमों के आधार पर स्वचालित समीक्षा तैयार की गई है।",
            cautionVerdict: "सावधानी / संभावित जोखिम मिले",
            safeVerdict: "सामान्यतः सुरक्षित और संतुलित",
            defaultFlagTitle: "एकतरफा या सख्त शर्तों की जांच",
            defaultFlagReason:
                "भुगतान या हस्ताक्षर करने से पहले डिपॉज़िट कटौती, नोटिस अवधि और जुर्माने/शुल्क की शर्तें ध्यान से जांचें।",
            defaultRecommendations: [
                "भुगतान या समझौते पर हस्ताक्षर करने से पहले मुख्य शर्तें लिखित में सत्यापित करें।",
                "अनुबंध, रसीदों और आधिकारिक बातचीत की प्रतियां सुरक्षित रखें।",
            ],
            fallbackRecommendations: [
                "सत्यापन के बिना OTP, PIN या अग्रिम शुल्क/डिपॉज़िट साझा न करें।",
                "रिफंड, लॉक-इन अवधि और शुल्क/ब्याज की स्पष्ट लिखित शर्तें मांगें।",
            ],
        };
    }

    return {
        languageLabel: "English",
        promptRule:
            "Write ALL text fields ('verdict', 'summary', every 'redFlags[].title', every 'redFlags[].reason', and every item in 'recommendations') clearly in English.",
        defaultSummary: `Analysis completed for ${cleanTopic} input.`,
        fallbackSummary:
            "Automated clause review generated using consumer-protection risk rules.",
        cautionVerdict: "Caution / Red Flags Detected",
        safeVerdict: "Looks Safe & Fair",
        defaultFlagTitle: "Unilateral or High-Penalty Terms Check",
        defaultFlagReason:
            "Review deposit/fee deductions, notice periods, and authority claims carefully before proceeding.",
        defaultRecommendations: [
            "Verify key terms in writing before making any payment or signing.",
            "Keep copies of agreements, receipts, and official communication.",
        ],
        fallbackRecommendations: [
            "Do not share OTPs, PINs, or upfront processing/security fees without verification.",
            "Request clear written terms for refunds, lock-in, and interest/charges.",
        ],
    };
}

function extractJsonObject(rawText: string): Record<string, unknown> | null {
    const fenceStart = new RegExp("```json", "gi");
    const fenceAny = new RegExp("```", "g");
    const cleaned = rawText
        .replace(fenceStart, "")
        .replace(fenceAny, "")
        .trim();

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
    topic: string,
    fallbackText = ""
): RedFlag[] {
    const strings = getLocalizedStrings(language, topic);
    const baseFallback = fallbackText.trim() || strings.defaultFlagReason;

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

        return {
            ...obj,
            id: String(obj.id ?? `flag-${idx + 1}`),
            title: titleText,
            quote: rawQuote,
            clause: String(obj.clause ?? rawQuote),
            reason: reasonText,
            severity: String(obj.severity ?? "MEDIUM"),
        } as unknown as RedFlag;
    });
}

function applyEnrichment(
    flags: RedFlag[],
    language: Language,
    topic: string,
    fallbackText = ""
): RedFlag[] {
    const safeFlags = ensureFlagShape(flags, language, topic, fallbackText);
    const fn = enrichRedFlagsWithLegal as unknown as (
        f: RedFlag[],
        lang: Language
    ) => unknown;
    try {
        const out = fn(safeFlags, language);
        if (Array.isArray(out)) {
            return ensureFlagShape(out as RedFlag[], language, topic, fallbackText);
        }
    } catch (err) {
        console.error("[KavachDoc enrichRedFlagsWithLegal]:", err);
    }
    return safeFlags;
}

function applyRiskBoost(
    score: number,
    text: string,
    flags: RedFlag[]
): number {
    const fn = boostRiskScore as unknown as (
        s: number,
        t: string,
        f: RedFlag[]
    ) => unknown;
    try {
        const out = fn(score, String(text || ""), flags);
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
    topic: string,
    fallbackText = ""
): unknown {
    const safeFlags = ensureFlagShape(flags, language, topic, fallbackText);
    const fn = generateReplyDraft as unknown as (
        v: string,
        f: RedFlag[],
        lang: Language
    ) => unknown;
    try {
        return fn(verdict, safeFlags, language);
    } catch (err) {
        console.error("[KavachDoc generateReplyDraft]:", err);
        return undefined;
    }
}

function buildStructuredResult(
    parsed: Record<string, unknown> | null,
    fallbackText: string,
    language: Language,
    topic: string
): AnalysisResult {
    const strings = getLocalizedStrings(language, topic);
    const rawScore = Number(
        parsed?.riskScore ?? parsed?.risk_score ?? parsed?.score ?? 55
    );
    const baseScore = Number.isFinite(rawScore)
        ? Math.max(0, Math.min(100, Math.round(rawScore)))
        : 55;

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
                    severity: String(
                        obj.severity ?? (baseScore >= 70 ? "HIGH" : "MEDIUM")
                    ),
                } as unknown as RedFlag;
            }
            return null;
        })
        .filter((f): f is RedFlag => f !== null);

    const enrichedFlags = applyEnrichment(
        normalizedFlags,
        language,
        topic,
        fallbackText
    );
    const adjustedScore = applyRiskBoost(baseScore, fallbackText, enrichedFlags);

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
        ...(replyDraft ? { replyDraft } : {}),
    } as unknown as AnalysisResult;
}

function findSampleByTopic(topic: string): Record<string, unknown> | undefined {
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
        const key = normalizedTopic.includes("loan")
            ? "loan"
            : normalizedTopic.includes("scam")
                ? "scam"
                : "rental";
        const direct = map[key] ?? map[normalizedTopic] ?? Object.values(map)[0];
        if (direct && typeof direct === "object") {
            return direct as Record<string, unknown>;
        }
    }

    return undefined;
}

function buildSafeFallback(
    text: string,
    language: Language,
    topic: string
): AnalysisResult {
    const strings = getLocalizedStrings(language, topic);
    const sampleFallback = findSampleByTopic(topic);
    const quoteText = text.slice(0, 180) || strings.defaultFlagTitle;

    const baseFlags: RedFlag[] = Array.isArray(sampleFallback?.redFlags)
        ? (sampleFallback.redFlags as RedFlag[])
        : [
            {
                id: "rf-1",
                title: strings.defaultFlagTitle,
                quote: quoteText,
                clause: quoteText,
                reason: strings.defaultFlagReason,
                severity: "MEDIUM",
            } as unknown as RedFlag,
        ];

    const enriched = applyEnrichment(baseFlags, language, topic, quoteText);
    const score = applyRiskBoost(62, text, enriched);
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
        ...(replyDraft ? { replyDraft } : {}),
    } as unknown as AnalysisResult;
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
        console.log("[KavachDoc] Available Groq models:", allIds);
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
                            "You are KavachDoc AI, an Indian consumer protection assistant. Always respond strictly in valid JSON and honor the requested output language across every narrative field.",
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
            console.log(`[KavachDoc] Groq succeeded using model: ${model}`);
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
        console.log("[KavachDoc] Available Gemini flash models:", usable);
        return usable.length > 0 ? usable : ["gemini-2.5-flash"];
    } catch {
        return ["gemini-2.5-flash"];
    }
}

async function callGemini(
    prompt: string,
    imageBase64?: string | null
): Promise<string> {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
        throw new Error("GEMINI_API_KEY is missing");
    }

    const parts: Array<Record<string, unknown>> = [{ text: prompt }];

    if (imageBase64 && typeof imageBase64 === "string") {
        const match = imageBase64.match(
            /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/
        );
        if (match) {
            parts.push({
                inline_data: {
                    mime_type: match[1],
                    data: match[2],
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
            console.log(`[KavachDoc] Gemini succeeded using model: ${model}`);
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
                        "You are KavachDoc AI, an Indian consumer protection assistant. Always respond strictly in valid JSON and honor the requested output language across every narrative field.",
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

    const text = typeof body.text === "string" ? body.text.trim() : "";
    const image = typeof body.image === "string" ? body.image : null;
    const language = normalizeLanguage(body.language);
    const topic = typeof body.topic === "string" ? body.topic : "rental";

    if (!text && !image) {
        return NextResponse.json(
            { error: "Please provide text or an image to analyze." },
            { status: 400 }
        );
    }

    const strings = getLocalizedStrings(language, topic);

    const prompt = `
Analyze the following ${topic} content for an Indian consumer in language "${strings.languageLabel}" (code: "${language}").
${strings.promptRule}

Return ONLY a JSON object with keys:
{
  "riskScore": number (0 to 100),
  "verdict": string,
  "summary": string,
  "redFlags": [{ "title": string, "quote": string, "reason": string, "severity": "LOW" | "MEDIUM" | "HIGH" }],
  "recommendations": [string]
}

Content:
${text || "[Image attached]"}
`.trim();

    // Groq is ultra-fast (~1s) and dynamically discovers your key's available models
    const providers: Array<{ name: string; run: () => Promise<string> }> = [
        ...(image
            ? [
                {
                    name: "Gemini",
                    run: () => withTimeout(callGemini(prompt, image), 12000),
                },
            ]
            : []),
        { name: "Groq", run: () => withTimeout(callGroq(prompt), 10000) },
        {
            name: "Gemini",
            run: () => withTimeout(callGemini(prompt, image), 12000),
        },
        { name: "Adaption", run: () => withTimeout(callAdaption(prompt), 8000) },
    ];

    for (const provider of providers) {
        try {
            const rawOutput = await provider.run();
            const parsedJson = extractJsonObject(rawOutput);
            if (parsedJson) {
                const result = buildStructuredResult(parsedJson, text, language, topic);
                return NextResponse.json({ ...result, provider: provider.name });
            }
        } catch (err) {
            console.error(`[KavachDoc /api/analyze] ${provider.name} failed:`, err);
        }
    }

    const fallbackResult = buildSafeFallback(text, language, topic);
    return NextResponse.json({ ...fallbackResult, provider: "fallback" });
}