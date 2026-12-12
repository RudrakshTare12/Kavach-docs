"use client";

import React, { useState, useRef, useCallback } from "react";
import { SAMPLES } from "@/lib/samples";
import { RiskCalculator } from "@/components/RiskCalculator";
import { ResultSkeleton } from "@/components/ResultSkeleton";
import { ErrorBoundary } from "@/components/errorboundary";
import type { Language } from "@/lib/samples";

interface RedFlag {
    quote: string;
    issue: string;
    howToReduce: string;
    estimatedRiskDrop: number;
    severity: "High" | "Medium" | "Low";
    legalBasis?: string;
}

interface AnalysisResult {
    docType: string;
    riskScore: number;
    verdict: "Safe" | "Negotiate / Clarify" | "High Risk / Likely Scam";
    matterInsights: string;
    keyFacts: Array<{ label: string; value: string }>;
    summary: Record<Language, string>;
    redFlags: RedFlag[];
    actionSteps: string[];
    counterDraft: string;
    disclaimer: string;
}

const UI_TEXT: Record<Language, Record<string, string>> = {
    mr: {
        title: "🛡️ KavachDoc AI",
        subtitle: "भारतीय ग्राहक संरक्षण शील्ड",
        inputLabel: "भाड्याचा करार, कर्ज किंवा संदेश जोडा",
        placeholder: "मजकूर, फोटो किंवा आवाज येथे जोडा...",
        uploadImage: "📸 फोटो",
        voice: "🎤 आवाज",
        listening: "🔴 ऐकत आहे...",
        analyze: "विश्लेषण करा",
        analyzing: "विश्लेषण करत आहे...",
        language: "भाषा",
        sample: "नमुना",
        riskScore: "जोखीम स्कोर",
        verdict: "निर्णय",
        summary: "सारांश",
        keyFacts: "मुख्य तथ्य",
        redFlags: "⚠️ जोखीम चिन्हे",
        actionSteps: "कार्य पायऱ्या",
        replyTitle: "📝 उत्तर मसुदा",
        copy: "कॉपी करा",
        copied: "कॉपी झाले ✓",
        riskPrefix: "जोखीम",
        fixPrefix: "सुधार",
        fixedRisk: "सुधारले",
        lowerRisk: "कमी करा",
        errorNetwork: "नेटवर्क समस्या. कृपया पुन्हा प्रयत्न करा.",
        errorTimeout: "विश्लेषण खूप लांब चाल रहे आहे. कृपया पुन्हा प्रयत्न करा.",
        errorNoInput: "कृपया मजकूर, फोटो किंवा आवाज जोडा.",
        errorInvalidImage: "कृपया वैध प्रतिमा निवडा (PNG, JPG, WEBP).",
        errorGeneric: "काहीतरी चुकीचे झाले. कृपया पुन्हा प्रयत्न करा.",
    },
    hi: {
        title: "🛡️ KavachDoc AI",
        subtitle: "भारतीय उपभोक्ता सुरक्षा ढाल",
        inputLabel: "किराया समझौता, ऋण या संदेश जोड़ें",
        placeholder: "पाठ, फोटो या आवाज यहाँ जोड़ें...",
        uploadImage: "📸 फोटो",
        voice: "🎤 आवाज",
        listening: "🔴 सुन रहे हैं...",
        analyze: "विश्लेषण करें",
        analyzing: "विश्लेषण जारी है...",
        language: "भाषा",
        sample: "नमूना",
        riskScore: "जोखिम स्कोर",
        verdict: "निर्णय",
        summary: "सारांश",
        keyFacts: "मुख्य तथ्य",
        redFlags: "⚠️ जोखिम संकेत",
        actionSteps: "कार्य कदम",
        replyTitle: "📝 जवाब का मसौदा",
        copy: "कॉपी करें",
        copied: "कॉपी किया गया ✓",
        riskPrefix: "जोखिम",
        fixPrefix: "सुधार",
        fixedRisk: "सुधारा गया",
        lowerRisk: "कम करें",
        errorNetwork: "नेटवर्क समस्या। कृपया फिर से कोशिश करें।",
        errorTimeout: "विश्लेषण बहुत लंबा चल रहा है। कृपया फिर से कोशिश करें।",
        errorNoInput: "कृपया टेक्स्ट, फोटो या आवाज जोड़ें।",
        errorInvalidImage: "कृपया वैध छवि चुनें (PNG, JPG, WEBP)।",
        errorGeneric: "कुछ गलत हो गया। कृपया फिर से कोशिश करें।",
    },
    en: {
        title: "🛡️ KavachDoc AI",
        subtitle: "Indian Consumer Protection Shield",
        inputLabel: "Add rental agreement, loan, or message",
        placeholder: "Add text, photo, or voice here...",
        uploadImage: "📸 Photo",
        voice: "🎤 Voice",
        listening: "🔴 Listening...",
        analyze: "Analyze",
        analyzing: "Analyzing...",
        language: "Language",
        sample: "Sample",
        riskScore: "Risk Score",
        verdict: "Verdict",
        summary: "Summary",
        keyFacts: "Key Facts",
        redFlags: "⚠️ Risk Flags",
        actionSteps: "Action Steps",
        replyTitle: "📝 Reply Draft",
        copy: "Copy",
        copied: "Copied ✓",
        riskPrefix: "Risk",
        fixPrefix: "Fix",
        fixedRisk: "Fixed",
        lowerRisk: "Lower Risk",
        errorNetwork: "Network issue. Please try again.",
        errorTimeout: "Analysis taking too long. Please retry.",
        errorNoInput: "Please add text, photo, or voice input.",
        errorInvalidImage: "Please select a valid image (PNG, JPG, WEBP).",
        errorGeneric: "Something went wrong. Please try again.",
    },
};

function PageContent() {
    const [language, setLanguage] = useState<Language>("en");
    const [text, setText] = useState("");
    const [imageBase64, setImageBase64] = useState("");
    const [voiceText, setVoiceText] = useState("");
    const [listening, setListening] = useState(false);
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<AnalysisResult | null>(null);
    const [error, setError] = useState("");
    const [copied, setCopied] = useState(false);
    const [mitigatedFlags, setMitigatedFlags] = useState<Record<number, boolean>>(
        {}
    );
    const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>(
        {}
    );
    const fileInputRef = useRef<HTMLInputElement>(null);
    const t = UI_TEXT[language];

    const handleImageUpload = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            if (!file) return;

            const validTypes = ["image/png", "image/jpeg", "image/webp"];
            if (!validTypes.includes(file.type)) {
                setError(t.errorInvalidImage);
                return;
            }

            const reader = new FileReader();
            reader.onload = (event) => {
                const base64 = (event.target?.result as string)?.split(",")[1];
                if (base64) {
                    setImageBase64(base64);
                    setError("");
                }
            };
            reader.readAsDataURL(file);
        },
        [t.errorInvalidImage]
    );

    const startVoiceInput = useCallback(() => {
        const SpeechRecognition =
            (window as any).webkitSpeechRecognition ||
            (window as any).SpeechRecognition;

        if (!SpeechRecognition) {
            setError("Voice input not supported in your browser");
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.lang =
            language === "mr" ? "mr-IN" : language === "hi" ? "hi-IN" : "en-IN";
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onstart = () => setListening(true);
        recognition.onend = () => setListening(false);
        recognition.onresult = (event: any) => {
            const transcript = Array.from(event.results)
                .map((result: any) => result[0].transcript)
                .join("");
            setVoiceText(transcript);
            setError("");
        };
        recognition.onerror = (event: any) => {
            setError(`Voice error: ${event.error}`);
            setListening(false);
        };

        recognition.start();
    }, [language]);

    const handleSubmit = useCallback(async () => {
        try {
            if (!text.trim() && !imageBase64 && !voiceText.trim()) {
                setError(t.errorNoInput);
                return;
            }

            setLoading(true);
            setError(" ");
            setResult(null);

            const response = await fetch("/api/analyze", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    text: text.trim(),
                    image: imageBase64,
                    voice: voiceText.trim(),
                    language,
                }),
                signal: AbortSignal.timeout(30000),
            });

            if (!response.ok) {
                throw new Error(`API error: ${response.statusText}`);
            }

            const data = await response.json();

            if (data.result) {
                setResult(data.result);
                setMitigatedFlags({});
                setCompletedSteps({});
            } else {
                setError(t.errorGeneric);
            }
        } catch (err) {
            const errorMsg = (err as Error).message;

            if (errorMsg.includes("Timeout")) {
                setError(t.errorTimeout);
            } else if (errorMsg.includes("Network")) {
                setError(t.errorNetwork);
            } else {
                setError(t.errorGeneric);
            }

            console.error("Submit error:", err);
        } finally {
            setLoading(false);
        }
    }, [text, imageBase64, voiceText, language, t]);

    const copyDraft = useCallback(async () => {
        if (!result?.counterDraft) return;

        const tone =
            result.verdict === "High Risk / Likely Scam"
                ? "legal"
                : result.verdict === "Negotiate / Clarify"
                    ? "firm"
                    : "polite";

        const sendVia =
            result.verdict === "High Risk / Likely Scam"
                ? "Police (1930) + RBI (1800-180-1111)"
                : tone === "legal"
                    ? "Registered Letter (keep proof of sending)"
                    : "Email / WhatsApp (keep screenshot)";

        const formatted = `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📋 REPLY DRAFT [${tone.toUpperCase()}]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${result.counterDraft}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📮 SEND VIA: ${sendVia}
⚠️  KEEP A COPY FOR YOUR RECORDS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`;

        await navigator.clipboard.writeText(formatted);
        setCopied(true);
        setTimeout(() => setCopied(false), 3000);
    }, [result?.counterDraft, result?.verdict]);

    const loadSample = useCallback(
        (sampleIndex: number) => {
            const sample = SAMPLES[sampleIndex];
            if (sample) {
                setText(sample.input_text);
                setImageBase64("");
                setVoiceText("");
                setError("");
                setTimeout(() => handleSubmit(), 100);
            }
        },
        [handleSubmit]
    );

    const getRiskColor = (score: number) => {
        if (score >= 70) return "text-rose-600 bg-rose-50 border-rose-200";
        if (score >= 40) return "text-amber-600 bg-amber-50 border-amber-200";
        return "text-emerald-600 bg-emerald-50 border-emerald-200";
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-slate-100">
            {/* Header */}
            <div className="bg-white border-b border-slate-200 shadow-sm sticky top-0 z-40">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
                                {t.title}
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-600 mt-1">
                                {t.subtitle}
                            </p>
                        </div>

                        <div className="flex items-center gap-2">
                            <label className="text-xs font-semibold text-slate-700">
                                {t.language}:
                            </label>
                            <div className="flex gap-1">
                                {(["en", "hi", "mr"] as const).map((lang) => (
                                    <button
                                        key={lang}
                                        onClick={() => setLanguage(lang)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                                            language === lang
                                                ? "bg-blue-600 text-white"
                                                : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                                        }`}
                                    >
                                        {lang.toUpperCase()}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
                {/* Input Section */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
                    <label className="block text-sm font-semibold text-slate-900 mb-3">
                        {t.inputLabel}
                    </label>

                    <textarea
                        value={text}
                        onChange={(e) => {
                            setText(e.target.value);
                            setError("");
                        }}
                        lang={language}
                        placeholder={t.placeholder}
                        className="w-full h-32 p-4 border border-slate-300 rounded-xl font-sans focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                    />

                    {/* File and Voice Inputs */}
                    <div className="flex flex-col sm:flex-row gap-3 mt-4">
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="flex-1 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium text-sm transition cursor-pointer min-h-[44px]"
                        >
                            {imageBase64 ? "✓ " : ""}{t.uploadImage}
                        </button>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleImageUpload}
                            className="hidden"
                        />

                        <button
                            type="button"
                            onClick={startVoiceInput}
                            disabled={listening}
                            className={`flex-1 px-4 py-2.5 rounded-lg font-medium text-sm transition cursor-pointer min-h-[44px] ${
                                listening
                                    ? "bg-rose-500 text-white"
                                    : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                            }`}
                        >
                            {listening ? t.listening : t.voice}
                        </button>
                    </div>

                    {voiceText && (
                        <p className="text-xs text-slate-600 mt-2 p-2 bg-blue-50 rounded">
                            🎤 {voiceText}
                        </p>
                    )}

                    {/* Error Display */}
                    {error && (
                        <div className="mt-4 p-3 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800">
                            {error}
                        </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex flex-col sm:flex-row gap-3 mt-4">
                        <button
                            onClick={handleSubmit}
                            disabled={loading}
                            className="flex-1 px-4 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white rounded-lg font-semibold transition cursor-pointer min-h-[44px]"
                        >
                            {loading ? t.analyzing : t.analyze}
                        </button>

                        <div className="flex gap-2">
                            {SAMPLES.slice(0, 3).map((_, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => loadSample(idx)}
                                    disabled={loading}
                                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 disabled:bg-slate-300 text-slate-700 rounded-lg text-xs font-medium transition cursor-pointer"
                                >
                                    {t.sample} {idx + 1}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Results Section */}
                {loading && <ResultSkeleton />}

                {result && !loading && (
                    <div className="space-y-6">
                        {/* Risk Score Card */}
                        <div
                            className={`rounded-2xl border p-6 shadow-xs ${getRiskColor(
                                result.riskScore
                            )}`}
                        >
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-wider opacity-75">
                                        {t.riskScore}
                                    </p>
                                    <p className="text-4xl font-bold mt-1">{result.riskScore}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-xs font-semibold uppercase tracking-wider opacity-75">
                                        {t.verdict}
                                    </p>
                                    <p className="text-sm font-bold mt-1 max-w-xs">
                                        {result.verdict}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Summary */}
                        {result.summary && (
                            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-2">
                                <h3 className="text-sm font-semibold text-blue-900">
                                    📋 {t.summary}
                                </h3>
                                <p
                                    lang={language}
                                    className="text-xs sm:text-sm text-blue-800 leading-relaxed"
                                >
                                    {result.summary[language] || result.summary.en}
                                </p>
                            </div>
                        )}

                        {/* Key Facts */}
                        {result.keyFacts && result.keyFacts.length > 0 && (
                            <div className="space-y-2">
                                <h3 className="text-sm font-semibold text-slate-900">
                                    {t.keyFacts}
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {result.keyFacts.map((fact, i) => (
                                        <div
                                            key={i}
                                            className="bg-white border border-slate-200 rounded-lg p-3"
                                        >
                                            <p className="text-xs font-semibold text-slate-700">
                                                {fact.label}
                                            </p>
                                            <p
                                                lang={language}
                                                className="text-xs text-slate-600 mt-1"
                                            >
                                                {fact.value}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Red Flags */}
                        {result.redFlags && result.redFlags.length > 0 && (
                            <div className="space-y-3">
                                <h3 className="text-sm font-semibold text-slate-900">
                                    {t.redFlags}
                                </h3>
                                {result.redFlags.map((flag, i) => {
                                    const fixed = !!mitigatedFlags[i];
                                    return (
                                        <div
                                            key={i}
                                            className={`rounded-xl border p-4 space-y-2.5 transition ${
                                                fixed
                                                    ? "bg-emerald-50/40 border-emerald-200"
                                                    : "bg-slate-50/70 border-slate-200/80"
                                            }`}
                                        >
                                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                                <code className="text-xs sm:text-sm text-rose-700 bg-rose-50 border border-rose-100 px-2.5 py-1 rounded-md overflow-x-auto max-w-full">
                                                    {flag.quote}
                                                </code>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setMitigatedFlags((prev) => ({
                                                            ...prev,
                                                            [i]: !prev[i],
                                                        }))
                                                    }
                                                    className={`w-full sm:w-auto text-xs font-medium px-3 py-2 sm:py-1 rounded-lg border transition cursor-pointer min-h-[44px] sm:min-h-auto ${
                                                        fixed
                                                            ? "bg-emerald-600 text-white border-emerald-600"
                                                            : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                                                    }`}
                                                >
                                                    {fixed
                                                        ? `${t.fixedRisk} (-${flag.estimatedRiskDrop})`
                                                        : `${t.lowerRisk} (-${flag.estimatedRiskDrop})`}
                                                </button>
                                            </div>

                                            {flag.legalBasis && (
                                                <div className="text-[10px] text-indigo-700 bg-indigo-50 border border-indigo-200 rounded px-2.5 py-1.5 font-mono">
                                                    <strong>⚖️ Legal Basis:</strong> {flag.legalBasis}
                                                </div>
                                            )}

                                            <div className="flex items-center gap-2">
                        <span
                            className={`text-[10px] font-semibold px-2 py-1 rounded ${
                                flag.severity === "High"
                                    ? "bg-rose-100 text-rose-700"
                                    : flag.severity === "Medium"
                                        ? "bg-amber-100 text-amber-700"
                                        : "bg-blue-100 text-blue-700"
                            }`}
                        >
                          {flag.severity === "High"
                              ? "🔴 HIGH RISK"
                              : flag.severity === "Medium"
                                  ? "🟡 MEDIUM"
                                  : "🟢 LOW"}
                        </span>
                                            </div>

                                            <p
                                                lang={language}
                                                className="text-xs sm:text-sm text-slate-800 leading-relaxed"
                                            >
                                                <strong className="font-semibold text-slate-950">
                                                    {t.riskPrefix}:
                                                </strong>{" "}
                                                {flag.issue}
                                            </p>

                                            <p
                                                lang={language}
                                                className="text-xs sm:text-sm text-emerald-950 bg-white border border-emerald-200/70 rounded-lg px-3.5 py-2 leading-relaxed"
                                            >
                                                <strong className="font-semibold text-emerald-800">
                                                    {t.fixPrefix}:
                                                </strong>{" "}
                                                {flag.howToReduce}
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {/* Risk Calculator */}
                        {result.redFlags && result.redFlags.length > 0 && (
                            <RiskCalculator
                                baseRisk={result.riskScore}
                                redFlags={result.redFlags}
                                mitigatedFlags={mitigatedFlags}
                            />
                        )}

                        {/* Action Steps */}
                        {result.actionSteps && result.actionSteps.length > 0 && (
                            <div className="space-y-2">
                                <h3 className="text-sm font-semibold text-slate-900">
                                    ✅ {t.actionSteps}
                                </h3>
                                <div className="space-y-2">
                                    {result.actionSteps.map((step, i) => (
                                        <label
                                            key={i}
                                            className="flex items-start gap-3 cursor-pointer"
                                        >
                                            <input
                                                type="checkbox"
                                                checked={completedSteps[i] || false}
                                                onChange={() => {
                                                    setCompletedSteps((prev) => ({
                                                        ...prev,
                                                        [i]: !prev[i],
                                                    }));
                                                }}
                                                className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 cursor-pointer flex-shrink-0"
                                            />
                                            <span
                                                lang={language}
                                                className={`text-xs sm:text-sm leading-relaxed ${
                                                    completedSteps[i]
                                                        ? "line-through text-slate-400"
                                                        : "text-slate-700"
                                                }`}
                                            >
                        {step}
                      </span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Reply Draft */}
                        {result.counterDraft && (
                            <div className="bg-slate-900 text-white border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-4">
                                <div className="space-y-2.5">
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                        <div>
                                            <h2 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                                                {t.replyTitle}
                                            </h2>
                                            <p className="text-[10px] text-slate-400 mt-1">
                                                💡 Tone:{" "}
                                                <strong>
                                                    {result.verdict === "High Risk / Likely Scam"
                                                        ? "LEGAL"
                                                        : result.verdict === "Negotiate / Clarify"
                                                            ? "FIRM"
                                                            : "POLITE"}
                                                </strong>
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={copyDraft}
                                            className="w-full sm:w-auto text-xs px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 font-medium transition cursor-pointer min-h-[44px] sm:min-h-auto"
                                        >
                                            {copied ? t.copied : t.copy}
                                        </button>
                                    </div>
                                    <p
                                        lang={language}
                                        className="text-xs sm:text-sm text-slate-200 leading-relaxed"
                                    >
                                        {result.counterDraft}
                                    </p>
                                </div>
                                <p className="text-[11px] text-slate-400 border-t border-slate-800/90 pt-2.5">
                                    {result.disclaimer}
                                </p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

export default function Page() {
    return (
        <ErrorBoundary>
            <PageContent />
        </ErrorBoundary>
    );
}