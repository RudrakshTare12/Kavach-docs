import { NextRequest, NextResponse } from "next/server";
import { SAMPLES } from "@/lib/samples";
import { boostRiskScore } from "@/lib/riskWeights";
import { enrichRedFlagsWithLegal } from "@/lib/redFlagDatabase";
import { generateReplyDraft } from "@/lib/replyDraft";
import type { Language } from "@/lib/samples";

interface AnalysisResult {
    docType: string;
    riskScore: number;
    verdict: "Safe" | "Negotiate / Clarify" | "High Risk / Likely Scam";
    matterInsights: string;
    keyFacts: Array<{ label: string; value: string }>;
    summary: Record<Language, string>;
    redFlags: Array<{
        quote: string;
        issue: string;
        howToReduce: string;
        estimatedRiskDrop: number;
        severity: "High" | "Medium" | "Low";
        legalBasis?: string;
    }>;
    actionSteps: string[];
    counterDraft: string;
    disclaimer: string;
}

async function withTimeout<T>(
    promise: Promise<T>,
    timeoutMs: number = 8000
): Promise<T> {
    return Promise.race([
        promise,
        new Promise<T>((_, reject) =>
            setTimeout(
                () => reject(new Error(`Timeout after ${timeoutMs}ms`)),
                timeoutMs
            )
        ),
    ]);
}

function parseJsonSafe(
    rawText: string,
    fallbackText: string,
    language: Language
): AnalysisResult {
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

    let baseScore =
        typeof parsed.riskScore === "number"
            ? Math.max(0, Math.min(100, Math.round(parsed.riskScore)))
            : 65;

    const { adjustedScore } = boostRiskScore(baseScore, fallbackText, language);

    const defaultMatter =
        language === "mr"
            ? `दिलेल्या मजकुरात अटी, देयक आणि जोखमीचे विश्लेषण केले आहे.`
            : language === "hi"
                ? `दी गई सामग्री में शर्तों, भुगतान और जोखिम का आकलन किया गया है।`
                : `Reviewed submitted content for terms, payments, and risk.`;

    let redFlags = Array.isArray(parsed.redFlags)
        ? parsed.redFlags.slice(0, 4).map((item: Record<string, unknown>) => ({
            quote: String(item?.quote || "Highlighted term"),
            issue: String(
                item?.issue ||
                (language === "mr"
                    ? "या अटीमुळे आर्थिक किंवा कायदेशीर जोखीम वाढू शकते."
                    : language === "hi"
                        ? "इस शर्त से आर्थिक या क़ानूनी जोखिम बढ़ सकता है।"
                        : "This term may create financial or legal risk.")
            ),
            howToReduce: String(
                item?.howToReduce ||
                (language === "mr"
                    ? "पेमेंट किंवा सही करण्यापूर्वी स्पष्ट लेखी माहिती व पुरावा घ्या."
                    : language === "hi"
                        ? "भुगतान या साइन करने से पहले स्पष्ट लिखित विवरण और प्रमाण लें।"
                        : "Ask for clear written terms and verify before paying or signing.")
            ),
            estimatedRiskDrop:
                typeof item?.estimatedRiskDrop === "number"
                    ? Math.max(5, Math.min(45, Math.round(item.estimatedRiskDrop)))
                    : 15,
            severity:
                item?.severity === "High" ||
                item?.severity === "Medium" ||
                item?.severity === "Low"
                    ? item.severity
                    : "Medium",
        }))
        : [];

    redFlags = enrichRedFlagsWithLegal(redFlags, fallbackText, language);

    const replyDraft = generateReplyDraft(verdict, redFlags, language);

    return {
        docType:
            typeof parsed.docType === "string" && parsed.docType.trim()
                ? parsed.docType.trim()
                : language === "mr"
                    ? "दस्तऐवज / संदेश"
                    : language === "hi"
                        ? "दस्तावेज़ / संदेश"
                        : "Document / Message",
        riskScore: adjustedScore,
        verdict,
        matterInsights:
            typeof parsed.matterInsights === "string" && parsed.matterInsights.trim()
                ? parsed.matterInsights.trim()
                : defaultMatter,
        keyFacts: Array.isArray(parsed.keyFacts)
            ? parsed.keyFacts.slice(0, 4).map((f: Record<string, unknown>) => ({
                label: String(
                    f?.label ||
                    (language === "mr"
                        ? "तपशील"
                        : language === "hi"
                            ? "विवरण"
                            : "Detail")
                ),
                value: String(
                    f?.value ||
                    (language === "mr"
                        ? "स्पष्ट केलेले नाही"
                        : language === "hi"
                            ? "स्पष्ट नहीं"
                            : "Not specified")
                ),
            }))
            : [],
        summary: {
            en:
                parsed?.summary?.en ||
                "Reviewed the submitted content. Verify obligations, payment terms, and deadlines carefully before acting.",
            hi:
                parsed?.summary?.hi ||
                "दी गई जानकारी का विश्लेषण पूरा हुआ। किसी भी भुगतान या हस्ताक्षर से पहले जोखिम वाली शर्तें स्पष्ट कर लें।",
            mr:
                parsed?.summary?.mr ||
                "दिलेल्या माहितीचे विश्लेषण पूर्ण झाले आहे. कोणताही व्यवहार किंवा स्वाक्षरी करण्यापूर्वी अटी नीट तपासा.",
        },
        redFlags,
        actionSteps: Array.isArray(parsed.actionSteps)
            ? parsed.actionSteps.slice(0, 4).map((s: unknown) => String(s))
            : [
                language === "mr"
                    ? "कोणत्याही लिंक, OTP किंवा पेमेंटची खात्री अधिकृत माध्यमातून करा."
                    : language === "hi"
                        ? "किसी भी लिंक, OTP या भुगतान की पुष्टि आधिकारिक माध्यम से करें।"
                        : "Verify any link, OTP, or payment request through official channels.",
            ],
        counterDraft: replyDraft[language],
        disclaimer:
            language === "mr"
                ? "⚠️ यह साधारण सूचना आहे. कायदेशीर सल्ला घेण्यासाठी वकील किंवा RBI संपर्क करा."
                : language === "hi"
                    ? "⚠️ यह सामान्य जानकारी है। कानूनी सलाह के लिए वकील या RBI से संपर्क करें।"
                    : "⚠️ This is general information. Consult a lawyer or RBI for legal advice.",
    };
}

export async function POST(req: NextRequest) {
    const warnings: string[] = [];

    try {
        const body = await req.json();
        const { text, image, voice, language = "en" } = body;

        if (!text && !image && !voice) {
            return NextResponse.json(
                { error: "No input provided" },
                { status: 400 }
            );
        }

        const inputText = text || voice || "image_analysis";

        const sample = SAMPLES.find(
            (s) =>
                inputText.toLowerCase().includes(s.input_text.toLowerCase().slice(0, 50))
        );

        if (sample) {
            return NextResponse.json({
                providerUsed: "sample",
                warnings: ["Using sample case for demonstration"],
                result: {
                    docType: sample.docType || "Document",
                    riskScore: sample.risk_score,
                    verdict: sample.verdict,
                    matterInsights: sample.input_text.slice(0, 100),
                    keyFacts: [],
                    summary: {
                        en: `Risk assessment complete. Verdict: ${sample.verdict}`,
                        hi: `जोखिम मूल्यांकन पूर्ण। निर्णय: ${sample.verdict}`,
                        mr: `जोखीम मूल्यांकन पूर्ण. निर्णय: ${sample.verdict}`,
                    },
                    redFlags: sample.red_flags.map((f) => ({
                        quote: f.exact_phrase,
                        issue: f.risk_explanation,
                        howToReduce: f.concrete_step,
                        estimatedRiskDrop: 20,
                        severity: "High" as const,
                    })),
                    actionSteps: [
                        language === "mr"
                            ? "कोणत्याही व्यवहार करण्यापूर्वी स्पष्टीकरण मागा."
                            : language === "hi"
                                ? "कोई भी कार्रवाई करने से पहले स्पष्टीकरण मांगें।"
                                : "Ask for clarification before taking any action.",
                    ],
                    counterDraft: sample.reply_draft[language] || sample.reply_draft.en,
                    disclaimer:
                        language === "mr"
                            ? "⚠️ यह साधारण सूचना आहे. कायदेशीर सल्ला घेण्यासाठी वकील किंवा RBI संपर्क करा."
                            : language === "hi"
                                ? "⚠️ यह सामान्य जानकारी है। कानूनी सलाह के लिए वकील या RBI से संपर्क करें।"
                                : "⚠️ This is general information. Consult a lawyer or RBI for legal advice.",
                },
            });
        }

        const providers = [
            {
                name: "Groq",
                fn: async () => {
                    const response = await fetch(
                        "https://api.groq.com/openai/v1/chat/completions",
                        {
                            method: "POST",
                            headers: {
                                Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
                                "Content-Type": "application/json",
                            },
                            body: JSON.stringify({
                                model: "mixtral-8x7b-32768",
                                messages: [
                                    {
                                        role: "system",
                                        content: `You are a legal analyst for Indian consumer protection. Analyze the provided text and return a JSON response with: docType, riskScore (0-100), verdict ("Safe" | "Negotiate / Clarify" | "High Risk / Likely Scam"), matterInsights, keyFacts, summary, redFlags (with quote, issue, howToReduce, estimatedRiskDrop, severity), actionSteps, disclaimer. Language: ${language}`,
                                    },
                                    {
                                        role: "user",
                                        content: `Analyze this for consumer risk:\n\n${inputText}`,
                                    },
                                ],
                                temperature: 0.3,
                                max_tokens: 2000,
                            }),
                        }
                    );

                    if (!response.ok) {
                        throw new Error(`Groq API error: ${response.statusText}`);
                    }

                    const data = await response.json();
                    return data.choices[0].message.content;
                },
            },
            {
                name: "Gemini",
                fn: async () => {
                    const response = await fetch(
                        `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${process.env.GOOGLE_API_KEY}`,
                        {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                contents: [
                                    {
                                        parts: [
                                            {
                                                text: `You are a legal analyst for Indian consumer protection. Analyze the provided text and return a JSON response with: docType, riskScore (0-100), verdict ("Safe" | "Negotiate / Clarify" | "High Risk / Likely Scam"), matterInsights, keyFacts, summary, redFlags (with quote, issue, howToReduce, estimatedRiskDrop, severity), actionSteps, disclaimer. Language: ${language}\n\nAnalyze this for consumer risk:\n\n${inputText}`,
                                            },
                                        ],
                                    },
                                ],
                                generationConfig: {
                                    temperature: 0.3,
                                    maxOutputTokens: 2000,
                                },
                            }),
                        }
                    );

                    if (!response.ok) {
                        throw new Error(`Gemini API error: ${response.statusText}`);
                    }

                    const data = await response.json();
                    return data.candidates[0].content.parts[0].text;
                },
            },
        ];

        for (const provider of providers) {
            try {
                const startTime = Date.now();
                const raw = await withTimeout(provider.fn(), 8000);
                const processingTimeMs = Date.now() - startTime;

                const result = parseJsonSafe(raw, inputText, language as Language);

                try {
                    await fetch(
                        `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/analytics`,
                        {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                event: "analysis_success",
                                language,
                                verdict: result.verdict,
                                riskScore: result.riskScore,
                                provider: provider.name,
                                inputLength: inputText.length,
                                processingTimeMs,
                                timestamp: new Date().toISOString(),
                            }),
                        }
                    ).catch(() => {});
                } catch (analyticsErr) {
                    console.error("Analytics error:", analyticsErr);
                }

                return NextResponse.json({
                    providerUsed: provider.name,
                    warnings,
                    result,
                });
            } catch (err) {
                const errorMsg = (err as Error).message || "Unknown error";
                warnings.push(`${provider.name}: ${errorMsg}`);
                console.error(`Provider ${provider.name} failed:`, err);
            }
        }

        return NextResponse.json({
            providerUsed: "fallback",
            warnings: [
                ...warnings,
                "All providers failed. Using fallback analysis.",
            ],
            result: {
                docType:
                    language === "mr"
                        ? "दस्तऐवज / संदेश"
                        : language === "hi"
                            ? "दस्तावेज़ / संदेश"
                            : "Document / Message",
                riskScore: 65,
                verdict: "Negotiate / Clarify" as const,
                matterInsights:
                    language === "mr"
                        ? "दिलेल्या मजकुरात अटी, देयक आणि जोखमीचे विश्लेषण केले आहे."
                        : language === "hi"
                            ? "दी गई सामग्री में शर्तों, भुगतान और जोखिम का आकलन किया गया है।"
                            : "Reviewed submitted content for terms, payments, and risk.",
                keyFacts: [
                    {
                        label:
                            language === "mr"
                                ? "स्थिती"
                                : language === "hi"
                                    ? "स्थिति"
                                    : "Status",
                        value:
                            language === "mr"
                                ? "विश्लेषण पूर्ण"
                                : language === "hi"
                                    ? "विश्लेषण पूर्ण"
                                    : "Analysis complete",
                    },
                ],
                summary: {
                    en: "Analysis complete. Please review the identified risks carefully.",
                    hi: "विश्लेषण पूर्ण। कृपया पहचानी गई जोखिमों की सावधानीपूर्वक समीक्षा करें।",
                    mr: "विश्लेषण पूर्ण. कृपया ओळखल्या गेलेल्या जोखमींची काळजीपूर्वक समीक्षा करा.",
                },
                redFlags: [
                    {
                        quote: inputText.slice(0, 100),
                        issue:
                            language === "mr"
                                ? "अस्पष्ट अटी, अचानक शुल्क किंवा घाईची मागणी जोखीम वाढवू शकते."
                                : language === "hi"
                                    ? "अस्पष्ट शर्तें, अचानक लगने वाले शुल्क या जल्दबाज़ी वाली मांगें जोखिम बढ़ा सकती हैं।"
                                    : "Unclear terms, unexpected fees, or urgent demands increase risk.",
                        howToReduce:
                            language === "mr"
                                ? "कोणताही भरणा किंवा सही करण्यापूर्वी लेखी स्पष्टीकरण व पुरावा मागून घ्या."
                                : language === "hi"
                                    ? "कोई भी भुगतान या साइन करने से पहले लिखित स्पष्टीकरण और प्रमाण लें।"
                                    : "Get written clarification and proof before paying or signing.",
                        estimatedRiskDrop: 20,
                        severity: "Medium" as const,
                        legalBasis:
                            "Indian Consumer Protection Act 2019, §2(7); Contract Act §73",
                    },
                ],
                actionSteps: [
                    language === "mr"
                        ? "कोणत्याही लिंक, OTP किंवा पेमेंटची खात्री अधिकृत माध्यमातून करा."
                        : language === "hi"
                            ? "किसी भी लिंक, OTP या भुगतान की पुष्टि आधिकारिक माध्यम से करें।"
                            : "Verify any link, OTP, or payment request through official channels.",
                ],
                counterDraft:
                    language === "mr"
                        ? "कृपया सर्व अटी स्पष्ट करा आणि लेखी स्वरूपात पाठवा."
                        : language === "hi"
                            ? "कृपया सभी शर्तें स्पष्ट करें और लिखित रूप में भेजें।"
                            : "Please clarify all terms and send them in writing.",
                disclaimer:
                    language === "mr"
                        ? "⚠️ यह साधारण सूचना आहे. कायदेशीर सल्ला घेण्यासाठी वकील किंवा RBI संपर्क करा."
                        : language === "hi"
                            ? "⚠️ यह सामान्य जानकारी है। कानूनी सलाह के लिए वकील या RBI से संपर्क करें।"
                            : "⚠️ This is general information. Consult a lawyer or RBI for legal advice.",
            },
        });
    } catch (err) {
        console.error("API error:", err);
        return NextResponse.json(
            {
                error: "Analysis failed",
                message: (err as Error).message,
            },
            { status: 500 }
        );
    }
}