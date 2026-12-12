import { NextRequest, NextResponse } from "next/server";
import type { AnalysisResult, Language, ProviderOption } from "@/lib/samples";

interface AnalyzeRequestBody {
    text?: string;
    language?: Language;
    provider?: ProviderOption;
    imageBase64?: string;
    imageMimeType?: string;
    fileName?: string;
}

function getLanguageLabel(language: Language): string {
    if (language === "mr") return "Marathi (मराठी, Devanagari script)";
    if (language === "hi") return "Hindi (हिंदी, Devanagari script)";
    return "English";
}

function getDefaultDisclaimer(language: Language): string {
    if (language === "mr") {
        return "ही केवळ प्राथमिक माहिती आहे; कायदेशीर सल्ला नाही.";
    }
    if (language === "hi") {
        return "यह केवल प्राथमिक जानकारी है; क़ानूनी सलाह नहीं है।";
    }
    return "Informational guidance only—not formal legal advice.";
}

function buildSystemPrompt(language: Language): string {
    const targetLang = getLanguageLabel(language);
    const styleRule =
        language === "mr"
            ? "Write EVERY text field (matterInsights, keyFacts labels & values, redFlags.issue, redFlags.howToReduce, actionSteps, counterDraft, disclaimer, and summary.mr) in natural, simple Marathi in Devanagari script."
            : language === "hi"
                ? "Write EVERY text field (matterInsights, keyFacts labels & values, redFlags.issue, redFlags.howToReduce, actionSteps, counterDraft, disclaimer, and summary.hi) in natural, everyday Hindi in Devanagari script."
                : "Write every text field clearly and practically in English.";

    return `You are KavachDoc AI, an Indian consumer protection, contract-clause, financial-term, and scam-detection assistant.
Primary requested output language: ${targetLang}.
${styleRule}

Handle any category of input (rental/lease agreements, loans/EMI/credit offers, cyber/parcel/OTP/UPI/job scams, refunds/subscriptions, notices, bills, or general clauses).
Analyze the user's text and/or attached document/screenshot image accurately.
Respond ONLY with valid JSON matching this exact structure:
{
  "docType": "string",
  "riskScore": 0,
  "verdict": "Safe" | "Negotiate / Clarify" | "High Risk / Likely Scam",
  "matterInsights": "What this document/message/image is about in ${targetLang}",
  "keyFacts": [
    { "label": "Short label in ${targetLang}", "value": "Short value in ${targetLang}" }
  ],
  "summary": {
    "en": "clear English summary",
    "hi": "clear Hindi summary in Devanagari",
    "mr": "clear Marathi summary in Devanagari"
  },
  "redFlags": [
    {
      "quote": "exact short phrase from text/image",
      "issue": "why this creates risk in ${targetLang}",
      "howToReduce": "concrete step to lower this risk in ${targetLang}",
      "estimatedRiskDrop": 15,
      "severity": "High" | "Medium" | "Low"
    }
  ],
  "actionSteps": ["step 1 in ${targetLang}", "step 2 in ${targetLang}", "step 3 in ${targetLang}"],
  "counterDraft": "polite practical reply in ${targetLang}",
  "disclaimer": "Short disclaimer in ${targetLang}"
}
Keep riskScore between 0 and 100 and estimatedRiskDrop between 5 and 45.`;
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

    const clampedScore =
        typeof parsed.riskScore === "number"
            ? Math.max(0, Math.min(100, Math.round(parsed.riskScore)))
            : 65;

    const defaultMatter =
        language === "mr"
            ? `दिलेल्या मजकुरात ("${fallbackText.slice(0, 75)}") अटी, देयक आणि जोखमीचे विश्लेषण केले आहे.`
            : language === "hi"
                ? `दी गई सामग्री ("${fallbackText.slice(0, 75)}") में शर्तों, भुगतान और जोखिम का आकलन किया गया है।`
                : `Reviewed submitted content ("${fallbackText.slice(0, 75)}") for terms, payments, and risk.`;

    return {
        docType:
            typeof parsed.docType === "string" && parsed.docType.trim()
                ? parsed.docType.trim()
                : language === "mr"
                    ? "दस्तऐवज / संदेश"
                    : language === "hi"
                        ? "दस्तावेज़ / संदेश"
                        : "Document / Message",
        riskScore: clampedScore,
        verdict,
        matterInsights:
            typeof parsed.matterInsights === "string" && parsed.matterInsights.trim()
                ? parsed.matterInsights.trim()
                : defaultMatter,
        keyFacts: Array.isArray(parsed.keyFacts)
            ? parsed.keyFacts.slice(0, 4).map((f: Record<string, unknown>) => ({
                label: String(
                    f?.label ||
                    (language === "mr" ? "तपशील" : language === "hi" ? "विवरण" : "Detail")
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
        redFlags: Array.isArray(parsed.redFlags)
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
            : [],
        actionSteps: Array.isArray(parsed.actionSteps)
            ? parsed.actionSteps.slice(0, 4).map((s: unknown) => String(s))
            : [
                language === "mr"
                    ? "कोणत्याही लिंक, OTP किंवा पेमेंटची खात्री अधिकृत माध्यमातून करा."
                    : language === "hi"
                        ? "किसी भी लिंक, OTP या भुगतान की पुष्टि आधिकारिक माध्यम से करें।"
                        : "Verify any link, OTP, or payment request through official channels.",
            ],
        counterDraft:
            typeof parsed.counterDraft === "string" && parsed.counterDraft.trim()
                ? parsed.counterDraft.trim()
                : language === "mr"
                    ? "कृपया पुढे जाण्यापूर्वी सर्व मुख्य अटी आणि शुल्क लेखी स्वरूपात स्पष्ट करा."
                    : language === "hi"
                        ? "कृपया आगे बढ़ने से पहले सभी मुख्य शर्तें और शुल्क लिखित रूप में स्पष्ट करें।"
                        : "Please clarify all key terms and charges in writing before proceeding.",
        disclaimer:
            typeof parsed.disclaimer === "string" && parsed.disclaimer.trim()
                ? parsed.disclaimer.trim()
                : getDefaultDisclaimer(language),
    };
}

async function callGemini(
    promptText: string,
    systemPrompt: string,
    imageBase64?: string,
    imageMimeType?: string
): Promise<string> {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey.startsWith("paste_")) {
        throw new Error("Missing GEMINI_API_KEY");
    }

    const parts: Array<Record<string, unknown>> = [{ text: promptText }];
    if (imageBase64 && imageMimeType) {
        parts.push({
            inlineData: {
                mimeType: imageMimeType,
                data: imageBase64,
            },
        });
    }

    const endpoint =
        "[https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=](https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=)" +
        encodeURIComponent(apiKey);

    const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts }],
            generationConfig: {
                temperature: 0.2,
                responseMimeType: "application/json",
            },
        }),
    });

    if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Gemini status ${res.status}: ${errBody.slice(0, 120)}`);
    }

    const data = await res.json();
    const content = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!content) throw new Error("Empty Gemini response");
    return content;
}

async function callGroq(
    promptText: string,
    systemPrompt: string
): Promise<string> {
    const apiKey = process.env.GROQ_API_KEY?.trim();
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
        throw new Error(`Groq status ${res.status}: ${errBody.slice(0, 120)}`);
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new Error("Empty Groq response");
    return content;
}

async function callAdaption(
    promptText: string,
    systemPrompt: string
): Promise<string> {
    const apiKey = process.env.ADAPTION_API_KEY?.trim();
    if (!apiKey || apiKey.startsWith("paste_")) {
        throw new Error("Missing ADAPTION_API_KEY");
    }

    const endpoint =
        process.env.ADAPTION_API_URL?.trim() ||
        "[https://api.prod.adaptionlabs.ai/api/v1/chat/completions](https://api.prod.adaptionlabs.ai/api/v1/chat/completions)";
    const model = process.env.ADAPTION_MODEL?.trim() || "qwen3.5-397b";

    const res = await fetch(endpoint, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            model,
            temperature: 0.2,
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: promptText },
            ],
        }),
    });

    if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Adaption status ${res.status}: ${errBody.slice(0, 120)}`);
    }

    const data = await res.json();
    const content =
        data?.choices?.[0]?.message?.content ||
        data?.output_text ||
        data?.message ||
        "";
    if (!String(content).trim()) throw new Error("Empty Adaption response");
    return String(content);
}

export async function POST(req: NextRequest) {
    let language: Language = "en";
    try {
        const body = (await req.json()) as AnalyzeRequestBody;
        const text = (body.text || "").trim();
        const hasImage = Boolean(body.imageBase64 && body.imageMimeType);
        language =
            body.language === "hi" || body.language === "mr" ? body.language : "en";
        const provider: ProviderOption = body.provider || "auto";

        if (!text && !hasImage) {
            return NextResponse.json(
                {
                    error:
                        language === "mr"
                            ? "कृपया दस्तऐवज/मॅसेजचा फोटो जोडा, मजकूर लिहा किंवा माइकवरून बोला."
                            : language === "hi"
                                ? "कृपया दस्तावेज़/मैसेज की फ़ोटो अटैच करें, टेक्स्ट लिखें, या माइक से बोलें।"
                                : "Please attach a document image, type text, or use voice input.",
                },
                { status: 400 }
            );
        }

        const systemPrompt = buildSystemPrompt(language);
        const promptText = [
            body.fileName ? `Attached Document Image: ${body.fileName}` : "",
            text ? `User Text / Transcript:\n"""\n${text}\n"""` : "",
            hasImage && !text
                ? "Extract and analyze all clauses, numbers, dates, deadlines, and warnings visible in the attached document image."
                : "",
        ]
            .filter(Boolean)
            .join("\n\n");

        const providersInOrder: Array<{
            name: Exclude<ProviderOption, "auto">;
            fn: () => Promise<string>;
        }> = [
            {
                name: "gemini",
                fn: () =>
                    callGemini(
                        promptText,
                        systemPrompt,
                        body.imageBase64,
                        body.imageMimeType
                    ),
            },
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

        const warnings: string[] = [];

        for (const p of ordered) {
            try {
                const raw = await p.fn();
                const result = parseJsonSafe(
                    raw,
                    text || body.fileName || "image",
                    language
                );
                return NextResponse.json({
                    providerUsed: p.name,
                    warnings,
                    result,
                });
            } catch (err) {
                warnings.push(`${p.name}: ${(err as Error).message}`);
            }
        }

        const snippet = (text || body.fileName || "Document").slice(0, 75);

        const fallbackResult: AnalysisResult = {
            docType:
                language === "mr"
                    ? "जोखीम व अटी तपासणी"
                    : language === "hi"
                        ? "जोखिम व शर्त जाँच"
                        : "Clause & Risk Check",
            riskScore: 72,
            verdict: "Negotiate / Clarify",
            matterInsights:
                language === "mr"
                    ? `"${snippet}" या प्रकरणात पेमेंट, मुदत किंवा जबाबदारीच्या अटी नीट तपासण्याची गरज आहे.`
                    : language === "hi"
                        ? `"${snippet}" से जुड़े इस मामले में भुगतान, समय-सीमा या ज़िम्मेदारी की शर्तों को ध्यान से समझने की ज़रूरत है।`
                        : `This matter ("${snippet}") involves payment, timeline, or liability terms that need careful review.`,
            keyFacts: [
                {
                    label:
                        language === "mr" ? "माध्यम" : language === "hi" ? "माध्यम" : "Input",
                    value: hasImage
                        ? body.fileName ||
                        (language === "mr" ? "प्रतिमा" : language === "hi" ? "फ़ोटो" : "Image")
                        : language === "mr"
                            ? "मजकूर / आवाज"
                            : language === "hi"
                                ? "टेक्स्ट / वॉइस"
                                : "Text / Voice",
                },
                {
                    label:
                        language === "mr" ? "भाषा" : language === "hi" ? "भाषा" : "Language",
                    value:
                        language === "mr" ? "मराठी" : language === "hi" ? "हिंदी" : "English",
                },
            ],
            summary: {
                en: "External AI providers could not be reached right now; showing a structured protection check so you can review key risks and next steps.",
                hi: "फ़िलहाल बाहरी AI सर्वर से सीधा उत्तर नहीं मिल पाया, इसलिए मुख्य जोखिम और बचाव के कदम नीचे दिए गए हैं।",
                mr: "सध्या बाह्य AI सर्व्हरकडून थेट प्रतिसाद मिळालेला नाही, त्यामुळे मुख्य धोके आणि सुरक्षिततेचे उपाय खाली दिले आहेत.",
            },
            redFlags: [
                {
                    quote: (text || body.fileName || "Submitted clause").slice(0, 100),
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
                    severity: "Medium",
                },
            ],
            actionSteps:
                language === "mr"
                    ? [
                        "कोणतेही शुल्क, OTP किंवा आगाऊ रक्कम पाठवण्यापूर्वी खात्री करा.",
                        "सर्व अटी व बदल लेखी स्वरूपात ठेवा.",
                    ]
                    : language === "hi"
                        ? [
                            "कोई भी शुल्क, OTP या एडवांस राशि भेजने से पहले पुष्टि करें।",
                            "सभी बदलाव और शर्तें लिखित रूप में रखें।",
                        ]
                        : [
                            "Verify any fee, OTP, or upfront payment before sending.",
                            "Keep all terms and changes in writing.",
                        ],
            counterDraft:
                language === "mr"
                    ? "कृपया पुढे जाण्यापूर्वी सर्व मुख्य अटी आणि शुल्क लेखी स्वरूपात स्पष्ट करा."
                    : language === "hi"
                        ? "कृपया आगे बढ़ने से पहले सभी मुख्य शर्तें और शुल्क लिखित रूप में स्पष्ट करें।"
                        : "Please clarify all key terms, fees, and responsibilities in writing before proceeding.",
            disclaimer: getDefaultDisclaimer(language),
        };

        return NextResponse.json({
            providerUsed: "fallback",
            warnings,
            result: fallbackResult,
        });
    } catch (err) {
        return NextResponse.json(
            { error: (err as Error).message || "Failed to analyze document." },
            { status: 500 }
        );
    }
}