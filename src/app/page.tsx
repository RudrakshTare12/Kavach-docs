"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    SAMPLE_CASES,
    type AnalysisResult,
    type Language,
    type ProviderOption,
} from "@/lib/samples";

interface SpeechRecognitionAlternativeLike {
    transcript: string;
}

interface SpeechRecognitionResultLike {
    0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
    results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
    lang: string;
    interimResults: boolean;
    maxAlternatives: number;
    onresult: ((event: SpeechRecognitionEventLike) => void) | null;
    onerror: (() => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
}

const UI_TEXT: Record<
    Language,
    {
        tagline: string;
        placeholder: string;
        voice: string;
        listening: string;
        photo: string;
        clear: string;
        analyze: string;
        analyzing: string;
        riskLabel: string;
        fixedBadge: string;
        listen: string;
        stop: string;
        risksTitle: string;
        riskPrefix: string;
        fixPrefix: string;
        lowerRisk: string;
        fixedRisk: string;
        stepsTitle: string;
        replyTitle: string;
        copy: string;
        copied: string;
    }
> = {
    mr: {
        tagline: "दस्तऐवज आणि फसवणूक तपासणी",
        placeholder: "मजकूर पेस्ट करा, फोटो जोडा किंवा माइकवरून बोला...",
        voice: "आवाज",
        listening: "ऐकत आहे...",
        photo: "फोटो",
        clear: "पुसून टाका",
        analyze: "जोखीम व उपाय तपासा",
        analyzing: "तपासणी सुरू आहे...",
        riskLabel: "जोखीम गुण",
        fixedBadge: "कमी झाले",
        listen: "ऐका",
        stop: "थांबवा",
        risksTitle: "धोके आणि जोखीम कमी करण्याचे उपाय",
        riskPrefix: "धोका",
        fixPrefix: "उपाय",
        lowerRisk: "जोखीम कमी करा",
        fixedRisk: "उपाय लागू",
        stepsTitle: "पुढील पावले",
        replyTitle: "तयार प्रतिसाद मसुदा",
        copy: "कॉपी करा",
        copied: "कॉपी झाले",
    },
    hi: {
        tagline: "दस्तावेज़ और स्कैम सुरक्षा",
        placeholder: "मैसेज/शर्त लिखें, फ़ोटो लगाएं या माइक से बोलें...",
        voice: "माइक",
        listening: "सुन रहे हैं...",
        photo: "फ़ोटो",
        clear: "साफ़ करें",
        analyze: "जोखिम और उपाय देखें",
        analyzing: "जाँच जारी है...",
        riskLabel: "जोखिम स्कोर",
        fixedBadge: "घटा",
        listen: "सुनें",
        stop: "रोकें",
        risksTitle: "मुख्य जोखिम और कम करने के उपाय",
        riskPrefix: "जोखिम",
        fixPrefix: "उपाय",
        lowerRisk: "जोखिम घटाएं",
        fixedRisk: "उपाय लागू",
        stepsTitle: "ज़रूरी कदम",
        replyTitle: "तैयार जवाब ड्राफ़्ट",
        copy: "कॉपी करें",
        copied: "कॉपी हो गया",
    },
    en: {
        tagline: "Document & Scam Shield",
        placeholder: "Paste clause or message, upload photo, or speak...",
        voice: "Voice",
        listening: "Listening...",
        photo: "Photo",
        clear: "Clear",
        analyze: "Check Risk & Solutions",
        analyzing: "Analyzing...",
        riskLabel: "Risk Score",
        fixedBadge: "reduced",
        listen: "Listen",
        stop: "Stop",
        risksTitle: "Risks & How to Lower",
        riskPrefix: "Risk",
        fixPrefix: "Fix",
        lowerRisk: "Lower Risk",
        fixedRisk: "Fixed",
        stepsTitle: "Next Steps",
        replyTitle: "Ready Reply Draft",
        copy: "Copy",
        copied: "Copied",
    },
};

export default function KavachDocPage() {
    const [booting, setBooting] = useState<boolean>(true);

    const [selectedSampleId, setSelectedSampleId] = useState<string>(
        SAMPLE_CASES[0].id
    );
    const [inputText, setInputText] = useState<string>(
        SAMPLE_CASES[0].sampleText
    );
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [imageBase64, setImageBase64] = useState<string | null>(null);
    const [imageMimeType, setImageMimeType] = useState<string | null>(null);
    const [fileName, setFileName] = useState<string | null>(null);

    const [language, setLanguage] = useState<Language>("mr");
    const [provider, setProvider] = useState<ProviderOption>("auto");
    const [result, setResult] = useState<AnalysisResult | null>(
        SAMPLE_CASES[0].result
    );
    const [providerUsed, setProviderUsed] = useState<string>("sample");
    const [warnings, setWarnings] = useState<string[]>([]);
    const [showLogs, setShowLogs] = useState<boolean>(false);

    const [mitigatedFlags, setMitigatedFlags] = useState<Record<number, boolean>>(
        {}
    );
    const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});

    const [listening, setListening] = useState<boolean>(false);
    const [speaking, setSpeaking] = useState<boolean>(false);
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState<boolean>(false);

    const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const t = UI_TEXT[language];

    useEffect(() => {
        const timer = setTimeout(() => setBooting(false), 800);
        return () => {
            clearTimeout(timer);
            if (typeof window !== "undefined" && "speechSynthesis" in window) {
                window.speechSynthesis.cancel();
            }
            if (recognitionRef.current) {
                try {
                    recognitionRef.current.stop();
                } catch {
                    // ignore cleanup
                }
            }
        };
    }, []);

    function resetStates() {
        setMitigatedFlags({});
        setCheckedSteps({});
        setError(null);
        setCopied(false);
    }

    function selectSample(id: string) {
        const found = SAMPLE_CASES.find((s) => s.id === id);
        if (!found) return;
        setSelectedSampleId(found.id);
        setInputText(found.sampleText);
        setResult(found.result);
        setProviderUsed("sample");
        setWarnings([]);
        resetStates();
    }

    function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            setError("Please select a valid image (PNG, JPG, WEBP).");
            return;
        }
        setError(null);
        setFileName(file.name);
        setImageMimeType(file.type);
        setSelectedSampleId("");

        const reader = new FileReader();
        reader.onload = () => {
            const url = typeof reader.result === "string" ? reader.result : "";
            setImagePreview(url || null);
            const b64 = url.includes(",") ? url.split(",")[1] : "";
            setImageBase64(b64 || null);
        };
        reader.readAsDataURL(file);
    }

    function clearImage() {
        setImagePreview(null);
        setImageBase64(null);
        setImageMimeType(null);
        setFileName(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    }

    function toggleVoice() {
        if (typeof window === "undefined") return;

        if (listening && recognitionRef.current) {
            recognitionRef.current.stop();
            setListening(false);
            return;
        }

        const win = window as unknown as {
            SpeechRecognition?: new () => SpeechRecognitionInstance;
            webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
        };
        const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
        if (!SR) {
            setError("Voice input requires Chrome or Edge.");
            return;
        }

        const rec = new SR();
        rec.lang =
            language === "hi" ? "hi-IN" : language === "mr" ? "mr-IN" : "en-IN";
        rec.interimResults = false;
        rec.maxAlternatives = 1;

        rec.onresult = (event: SpeechRecognitionEventLike) => {
            const spoken = event.results?.[0]?.[0]?.transcript || "";
            if (spoken.trim()) {
                setSelectedSampleId("");
                setInputText((prev) =>
                    prev ? `${prev} ${spoken.trim()}` : spoken.trim()
                );
            }
        };
        rec.onerror = () => {
            setListening(false);
            setError("Microphone access issue.");
        };
        rec.onend = () => setListening(false);

        recognitionRef.current = rec;
        setError(null);
        setListening(true);
        rec.start();
    }

    function toggleSpeak() {
        if (typeof window === "undefined" || !("speechSynthesis" in window)) {
            setError("Audio output not supported in this browser.");
            return;
        }
        if (speaking) {
            window.speechSynthesis.cancel();
            setSpeaking(false);
            return;
        }
        if (!result) return;

        const textToSpeak = `${result.summary[language] || result.summary.en} ${
            result.matterInsights
        }`;
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(textToSpeak);
        utter.lang =
            language === "hi" ? "hi-IN" : language === "mr" ? "mr-IN" : "en-IN";
        utter.onend = () => setSpeaking(false);
        utter.onerror = () => setSpeaking(false);

        setSpeaking(true);
        window.speechSynthesis.speak(utter);
    }

    async function handleAnalyze(e?: React.FormEvent) {
        if (e) e.preventDefault();
        const trimmed = inputText.trim();
        if (!trimmed && !imageBase64) {
            setError("Enter text, attach an image, or use voice input.");
            return;
        }

        setLoading(true);
        setError(null);
        setCopied(false);

        try {
            const res = await fetch("/api/analyze", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    text: trimmed,
                    language,
                    provider,
                    imageBase64: imageBase64 || undefined,
                    imageMimeType: imageMimeType || undefined,
                    fileName: fileName || undefined,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.error || "Analysis failed");

            setResult(data.result);
            setProviderUsed(data.providerUsed || provider);
            setWarnings(Array.isArray(data.warnings) ? data.warnings : []);
            resetStates();
        } catch (err) {
            setError((err as Error).message || "Error analyzing input");
        } finally {
            setLoading(false);
        }
    }

    async function copyDraft() {
        if (!result?.counterDraft) return;
        try {
            await navigator.clipboard.writeText(result.counterDraft);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            setCopied(false);
        }
    }

    const baseRisk = result?.riskScore ?? 0;
    const savedPoints = useMemo(() => {
        if (!result?.redFlags) return 0;
        return result.redFlags.reduce(
            (sum, f, i) => (mitigatedFlags[i] ? sum + f.estimatedRiskDrop : sum),
            0
        );
    }, [result, mitigatedFlags]);

    const finalRisk = Math.max(5, Math.min(100, baseRisk - savedPoints));

    const barColor =
        finalRisk >= 80
            ? "bg-rose-600"
            : finalRisk >= 50
                ? "bg-amber-500"
                : "bg-emerald-600";

    if (booting) {
        return (
            <div className="min-h-screen bg-[#0b1120] text-white flex flex-col items-center justify-center px-6">
                <div className="relative flex items-center justify-center mb-5">
                    <span className="absolute h-20 w-20 rounded-full bg-cyan-400/15 animate-ping" />
                    <div className="relative h-16 w-16 rounded-2xl bg-gradient-to-br from-sky-400 via-indigo-500 to-emerald-400 flex items-center justify-center text-slate-950 shadow-2xl">
                        <svg viewBox="0 0 24 24" className="w-8 h-8 fill-current">
                            <path d="M12 2L4 5.5v6.2c0 5.2 3.4 9.9 8 11.3 4.6-1.4 8-6.1 8-11.3V5.5L12 2z" />
                        </svg>
                    </div>
                </div>
                <p className="text-lg font-semibold tracking-tight">KavachDoc AI</p>
                <p className="text-xs text-slate-400 mt-1">Initializing shield...</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#f6f8fb] text-slate-900">
            <header className="bg-[#0b1120] text-white border-b border-slate-800/80">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-sky-400 via-indigo-500 to-emerald-400 flex items-center justify-center text-slate-950">
                            <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current">
                                <path d="M12 2L4 5.5v6.2c0 5.2 3.4 9.9 8 11.3 4.6-1.4 8-6.1 8-11.3V5.5L12 2z" />
                            </svg>
                        </div>
                        <div>
                            <h1 className="text-base sm:text-lg font-semibold tracking-tight leading-none">
                                KavachDoc AI
                            </h1>
                            <p className="text-xs text-slate-400 mt-1">{t.tagline}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="flex bg-slate-900 border border-slate-800 rounded-xl p-1">
                            {(
                                [
                                    { id: "hi", label: "हिंदी" },
                                    { id: "mr", label: "मराठी" },
                                    { id: "en", label: "English" },
                                ] as const
                            ).map((l) => (
                                <button
                                    key={l.id}
                                    type="button"
                                    onClick={() => setLanguage(l.id)}
                                    className={`px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                                        language === l.id
                                            ? "bg-white text-slate-950 font-semibold"
                                            : "text-slate-300 hover:text-white"
                                    }`}
                                >
                                    {l.label}
                                </button>
                            ))}
                        </div>

                        <select
                            aria-label="AI Provider"
                            value={provider}
                            onChange={(e) => setProvider(e.target.value as ProviderOption)}
                            className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-400 cursor-pointer"
                        >
                            <option value="auto">Auto</option>
                            <option value="gemini">Gemini</option>
                            <option value="groq">Groq</option>
                            <option value="adaption">Adaption AI</option>
                        </select>
                    </div>
                </div>
            </header>

            <main className="max-w-4xl mx-auto px-4 sm:px-6 py-7 space-y-6">
                <section className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            {SAMPLE_CASES.map((s) => (
                                <button
                                    key={s.id}
                                    type="button"
                                    onClick={() => selectSample(s.id)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                                        selectedSampleId === s.id
                                            ? "bg-[#0b1120] text-white border-[#0b1120]"
                                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                                    }`}
                                >
                                    {s.tag} · {s.title}
                                </button>
                            ))}
                        </div>

                        <div className="flex items-center gap-2.5 text-xs text-slate-500">
              <span>
                Engine:{" "}
                  <strong className="text-slate-800 uppercase">
                  {providerUsed}
                </strong>
              </span>
                            {warnings.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setShowLogs((v) => !v)}
                                    className="text-amber-700 hover:underline font-medium cursor-pointer"
                                >
                                    {showLogs ? "Hide Logs" : `Logs (${warnings.length})`}
                                </button>
                            )}
                        </div>
                    </div>

                    {showLogs && warnings.length > 0 && (
                        <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-3 text-xs text-amber-950 space-y-1">
                            {warnings.map((w, i) => (
                                <p key={i} className="font-mono text-[11px] break-all">
                                    {w}
                                </p>
                            ))}
                        </div>
                    )}

                    <form onSubmit={handleAnalyze} className="space-y-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={toggleVoice}
                                className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                                    listening
                                        ? "bg-rose-600 text-white border-rose-600"
                                        : "bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100"
                                }`}
                            >
                                {listening ? t.listening : t.voice}
                            </button>

                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-slate-50 text-slate-800 border border-slate-200 hover:bg-slate-100 transition cursor-pointer"
                            >
                                {t.photo}
                            </button>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleImageUpload}
                                className="hidden"
                            />

                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedSampleId("");
                                    setInputText("");
                                    clearImage();
                                    setResult(null);
                                    setWarnings([]);
                                    resetStates();
                                }}
                                className="px-3 py-1.5 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                            >
                                {t.clear}
                            </button>
                        </div>

                        {imagePreview && (
                            <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                                <img
                                    src={imagePreview}
                                    alt="Document preview"
                                    className="h-14 w-20 object-contain rounded-lg bg-white border border-slate-200"
                                />
                                <span className="text-xs font-medium text-slate-700 truncate flex-1">
                  {fileName || "Document Image"}
                </span>
                                <button
                                    type="button"
                                    onClick={clearImage}
                                    className="text-xs font-medium text-rose-600 hover:text-rose-800 cursor-pointer"
                                >
                                    Remove
                                </button>
                            </div>
                        )}

                        <textarea
                            rows={3}
                            value={inputText}
                            onChange={(e) => {
                                setSelectedSampleId("");
                                setInputText(e.target.value);
                            }}
                            placeholder={t.placeholder}
                            className="w-full rounded-xl bg-slate-50/70 border border-slate-200 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 focus:outline-none p-3.5 text-sm text-slate-800 leading-relaxed transition"
                        />

                        {error && (
                            <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2">
                                {error}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-2.5 rounded-xl text-sm font-semibold bg-[#0b1120] hover:bg-indigo-600 disabled:opacity-50 text-white transition cursor-pointer"
                        >
                            {loading ? t.analyzing : t.analyze}
                        </button>
                    </form>
                </section>

                {result && (
                    <section className="space-y-5">
                        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-100 text-slate-800">
                    {result.verdict}
                  </span>
                                    <span className="text-sm font-semibold text-slate-900">
                    {t.riskLabel}: {finalRisk}/100
                                        {savedPoints > 0 && (
                                            <span className="ml-2 text-xs font-semibold text-emerald-700">
                        (-{savedPoints} {t.fixedBadge})
                      </span>
                                        )}
                  </span>
                                </div>

                                <button
                                    type="button"
                                    onClick={toggleSpeak}
                                    className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-[#0b1120] hover:bg-indigo-600 text-white transition cursor-pointer"
                                >
                                    {speaking ? t.stop : t.listen}
                                </button>
                            </div>

                            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                    className={`h-full ${barColor} transition-all duration-300`}
                                    style={{ width: `${finalRisk}%` }}
                                />
                            </div>

                            <p className="text-sm text-slate-900 leading-relaxed font-medium">
                                {result.summary[language] || result.summary.en}
                            </p>
                            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                                {result.matterInsights}
                            </p>

                            {result.keyFacts.length > 0 && (
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                                    {result.keyFacts.map((f, i) => (
                                        <div
                                            key={i}
                                            className="bg-slate-50/80 border border-slate-200/70 rounded-xl px-3.5 py-2.5"
                                        >
                                            <p className="text-[11px] font-medium text-slate-500">
                                                {f.label}
                                            </p>
                                            <p className="text-xs font-semibold text-slate-900 mt-0.5">
                                                {f.value}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-3.5">
                            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                {t.risksTitle}
                            </h2>

                            <div className="space-y-3">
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
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <code className="text-xs text-rose-700 bg-rose-50 border border-rose-100 px-2.5 py-1 rounded-md">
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
                                                    className={`text-xs font-medium px-3 py-1 rounded-lg border transition cursor-pointer ${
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

                                            <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                                                <strong className="font-semibold text-slate-950">
                                                    {t.riskPrefix}:
                                                </strong>{" "}
                                                {flag.issue}
                                            </p>
                                            <p className="text-xs sm:text-sm text-emerald-950 bg-white border border-emerald-200/70 rounded-lg px-3.5 py-2 leading-relaxed">
                                                <strong className="font-semibold text-emerald-800">
                                                    {t.fixPrefix}:
                                                </strong>{" "}
                                                {flag.howToReduce}
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-3">
                                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                    {t.stepsTitle}
                                </h2>
                                <ul className="space-y-2.5">
                                    {result.actionSteps.map((step, i) => {
                                        const done = !!checkedSteps[i];
                                        return (
                                            <li key={i}>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setCheckedSteps((prev) => ({
                                                            ...prev,
                                                            [i]: !prev[i],
                                                        }))
                                                    }
                                                    className="w-full text-left flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 cursor-pointer"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={done}
                                                        onChange={() => {}}
                                                        className="mt-1 h-4 w-4 rounded border-slate-300"
                                                    />
                                                    <span
                                                        className={`leading-relaxed ${
                                                            done ? "line-through text-slate-400" : ""
                                                        }`}
                                                    >
                            {step}
                          </span>
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>

                            <div className="bg-[#0b1120] text-white border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-4">
                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <h2 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                                            {t.replyTitle}
                                        </h2>
                                        <button
                                            type="button"
                                            onClick={copyDraft}
                                            className="text-xs px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 font-medium transition cursor-pointer"
                                        >
                                            {copied ? t.copied : t.copy}
                                        </button>
                                    </div>
                                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                                        {result.counterDraft}
                                    </p>
                                </div>
                                <p className="text-[11px] text-slate-400 border-t border-slate-800/90 pt-2.5">
                                    {result.disclaimer}
                                </p>
                            </div>
                        </div>
                    </section>
                )}
            </main>
        </div>
    );
}