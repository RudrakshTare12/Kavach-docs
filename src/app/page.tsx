"use client";

import React, { useEffect, useRef, useState } from "react";
import {
    AlertTriangle,
    Camera,
    CheckCircle2,
    FileText,
    Home,
    Landmark,
    Languages,
    Mic,
    RotateCcw,
    ShieldAlert,
    ShieldCheck,
    Sparkles,
    Volume2,
    VolumeX,
} from "lucide-react";
import TopicMotionBackground, {
    TopicMode,
} from "@/components/TopicMotionBackground";
import { soundFx } from "@/lib/soundFx";

type LangCode = "EN" | "HI" | "MR";
type SelectedTopic = "rental" | "loan" | "scam";

interface RedFlagItem {
    title?: string;
    clause?: string;
    reason?: string;
    severity?: string;
}

interface AnalysisResult {
    riskScore?: number;
    verdict?: string;
    summary?: string;
    redFlags?: Array<string | RedFlagItem>;
    recommendations?: string[];
    actionSteps?: string[];
    raw?: unknown;
}

interface SpeechRecognitionAlternativeLike {
    transcript?: string;
}

interface SpeechRecognitionResultLike {
    0?: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
    results?: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
    lang: string;
    interimResults: boolean;
    maxAlternatives: number;
    onresult: ((event: SpeechRecognitionEventLike) => void) | null;
    onerror: (() => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
}

const SAMPLES: Record<
    SelectedTopic,
    { label: string; topic: SelectedTopic; text: string }
> = {
    rental: {
        label: "Sample 1: Rental",
        topic: "rental",
        text: "11-month residential lease agreement. Security deposit is 3 months rent, non-refundable if vacated before 10 months, plus 15% annual lock-in penalty and unilateral landlord entry notice of 2 hours.",
    },
    loan: {
        label: "Sample 2: Loan",
        topic: "loan",
        text: "Instant personal loan approved for Rs 50,000 at 2.4% flat monthly interest with Rs 2,500 upfront processing fee before disbursement and mandatory auto-debit mandate.",
    },
    scam: {
        label: "Sample 3: Scam",
        topic: "scam",
        text: "URGENT: Your bank KYC & electricity connection will be suspended tonight. Click this verification link and enter OTP to keep service active.",
    },
};

const UI_TEXT: Record<
    LangCode,
    {
        subtitle: string;
        placeholder: string;
        analyze: string;
        analyzing: string;
        photo: string;
        voice: string;
        listening: string;
        clear: string;
        soundOn: string;
        soundOff: string;
        resultTitle: string;
        riskScore: string;
        safeVerdict: string;
        warningVerdict: string;
        emptyInputError: string;
        apiError: string;
    }
> = {
    EN: {
        subtitle: "Indian Consumer Protection Shield",
        placeholder:
            "Add rental agreement, loan offer, or message (text, photo, or voice)...",
        analyze: "Analyze",
        analyzing: "Analyzing...",
        photo: "Photo",
        voice: "Voice",
        listening: "Listening...",
        clear: "Reset",
        soundOn: "Sound On",
        soundOff: "Muted",
        resultTitle: "Protection & Risk Report",
        riskScore: "Risk Index",
        safeVerdict: "Looks Safe & Fair",
        warningVerdict: "Caution / Red Flags Detected",
        emptyInputError:
            "Please enter text, upload a photo, or speak before analyzing.",
        apiError: "Could not complete analysis right now. Please try again.",
    },
    HI: {
        subtitle: "भारतीय उपभोक्ता सुरक्षा कवच",
        placeholder:
            "किराया समझौता, लोन ऑफर या मैसेज यहाँ लिखें, फोटो डालें या बोलें...",
        analyze: "जाँच करें",
        analyzing: "जाँच हो रही है...",
        photo: "फ़ोटो",
        voice: "आवाज़",
        listening: "सुन रहा हूँ...",
        clear: "रीसेट",
        soundOn: "साउंड चालू",
        soundOff: "म्यूट",
        resultTitle: "सुरक्षा और जोखिम रिपोर्ट",
        riskScore: "जोखिम स्तर",
        safeVerdict: "स्थिति सुरक्षित और संतुलित लग रही है",
        warningVerdict: "सावधानी / संदिग्ध शर्तें मिलीं",
        emptyInputError:
            "कृपया जाँच करने से पहले टेक्स्ट लिखें, फ़ोटो चुनें या आवाज़ रिकॉर्ड करें।",
        apiError: "अभी विश्लेषण पूरा नहीं हो सका। कृपया दोबारा प्रयास करें।",
    },
    MR: {
        subtitle: "भारतीय ग्राहक संरक्षण कवच",
        placeholder:
            "भाडेकरार, कर्ज ऑफर किंवा मेसेज येथे लिहा, फोटो टाका किंवा बोला...",
        analyze: "तपासा",
        analyzing: "तपासणी सुरू आहे...",
        photo: "फोटो",
        voice: "आवाज",
        listening: "ऐकत आहे...",
        clear: "रीसेट",
        soundOn: "आवाज सुरू",
        soundOff: "म्यूट",
        resultTitle: "सुरक्षा आणि जोखीम अहवाल",
        riskScore: "जोखीम निर्देशांक",
        safeVerdict: "स्थिती सुरक्षित आणि योग्य वाटत आहे",
        warningVerdict: "सावधगिरी / संशयास्पद अटी आढळल्या",
        emptyInputError:
            "तपासणीपूर्वी कृपया मजकूर लिहा, फोटो निवडा किंवा आवाज रेकॉर्ड करा.",
        apiError: "सध्या विश्लेषण पूर्ण होऊ शकले नाही. कृपया पुन्हा प्रयत्न करा.",
    },
};

function normalizeAnalysis(payload: unknown): AnalysisResult {
    const obj =
        payload && typeof payload === "object"
            ? (payload as Record<string, unknown>)
            : {};
    const nested =
        obj.data && typeof obj.data === "object"
            ? (obj.data as Record<string, unknown>)
            : obj;

    const rawScore = Number(
        nested.riskScore ?? nested.risk_score ?? nested.score ?? 0
    );
    const riskScore = Number.isFinite(rawScore)
        ? Math.max(0, Math.min(100, Math.round(rawScore)))
        : 0;

    const flagsRaw = Array.isArray(nested.redFlags)
        ? nested.redFlags
        : Array.isArray(nested.red_flags)
            ? nested.red_flags
            : Array.isArray(nested.warnings)
                ? nested.warnings
                : [];

    const stepsRaw = Array.isArray(nested.recommendations)
        ? nested.recommendations
        : Array.isArray(nested.actionSteps)
            ? nested.actionSteps
            : Array.isArray(nested.steps)
                ? nested.steps
                : [];

    return {
        riskScore,
        verdict:
            typeof nested.verdict === "string"
                ? nested.verdict
                : typeof nested.status === "string"
                    ? nested.status
                    : undefined,
        summary:
            typeof nested.summary === "string"
                ? nested.summary
                : typeof nested.explanation === "string"
                    ? nested.explanation
                    : typeof nested.analysis === "string"
                        ? nested.analysis
                        : undefined,
        redFlags: flagsRaw as Array<string | RedFlagItem>,
        recommendations: stepsRaw.filter(
            (item): item is string => typeof item === "string"
        ),
        raw: payload,
    };
}

export default function HomePage() {
    const [lang, setLang] = useState<LangCode>("EN");
    const [selectedTopic, setSelectedTopic] = useState<SelectedTopic>("rental");
    const [bgTopic, setBgTopic] = useState<TopicMode>("rental");
    const [inputText, setInputText] = useState("");
    const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
    const [imageName, setImageName] = useState<string>("");
    const [isListening, setIsListening] = useState(false);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [muted, setMuted] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [result, setResult] = useState<AnalysisResult | null>(null);

    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

    const t = UI_TEXT[lang];

    useEffect(() => {
        const timer = window.setTimeout(() => {
            soundFx.playOpen();
        }, 180);
        return () => window.clearTimeout(timer);
    }, []);

    const toggleMute = () => {
        const nextMuted = !muted;
        soundFx.muted = nextMuted;
        setMuted(nextMuted);
        if (!nextMuted) {
            soundFx.playClick();
        }
    };

    const handleTopicSelect = (topic: SelectedTopic) => {
        soundFx.playClick();
        setSelectedTopic(topic);
        setBgTopic(topic);
    };

    const handleSampleClick = (key: SelectedTopic) => {
        soundFx.playClick();
        const sample = SAMPLES[key];
        setSelectedTopic(sample.topic);
        setBgTopic(sample.topic);
        setInputText(sample.text);
        setErrorMsg(null);
    };

    const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        soundFx.playClick();
        setImageName(file.name);
        setErrorMsg(null);

        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string") {
                setImageDataUrl(reader.result);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleVoiceToggle = () => {
        soundFx.playClick();
        if (isListening) {
            recognitionRef.current?.stop();
            setIsListening(false);
            return;
        }

        const win = window as unknown as {
            SpeechRecognition?: new () => SpeechRecognitionLike;
            webkitSpeechRecognition?: new () => SpeechRecognitionLike;
        };
        const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

        if (!SpeechRec) {
            setErrorMsg(
                "Voice input is not supported in this browser. Please type or upload a photo."
            );
            return;
        }

        const recognition = new SpeechRec();
        recognition.lang =
            lang === "HI" ? "hi-IN" : lang === "MR" ? "mr-IN" : "en-IN";
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        recognition.onresult = (event: SpeechRecognitionEventLike) => {
            const spoken = event.results?.[0]?.[0]?.transcript;
            if (spoken) {
                setInputText((prev) => (prev ? `${prev} ${spoken}` : spoken));
                setErrorMsg(null);
            }
        };

        recognition.onerror = () => {
            setIsListening(false);
            setErrorMsg("Microphone permission or voice capture failed.");
        };

        recognition.onend = () => {
            setIsListening(false);
        };

        recognitionRef.current = recognition;
        setIsListening(true);
        recognition.start();
    };

    const handleAnalyze = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();

        if (!inputText.trim() && !imageDataUrl) {
            soundFx.playWarning();
            setErrorMsg(t.emptyInputError);
            return;
        }

        soundFx.playClick();
        setIsAnalyzing(true);
        setErrorMsg(null);

        try {
            const response = await fetch("/api/analyze", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    text: inputText.trim(),
                    image: imageDataUrl,
                    language: lang,
                    topic: selectedTopic,
                }),
            });

            if (!response.ok) {
                throw new Error(`Request failed (${response.status})`);
            }

            const data = await response.json();
            const parsed = normalizeAnalysis(data);
            setResult(parsed);

            const hasRedFlags = (parsed.redFlags?.length ?? 0) > 0;
            const highRisk = (parsed.riskScore ?? 0) >= 40 || hasRedFlags;

            if (highRisk) {
                setBgTopic("scam");
                soundFx.playWarning();
            } else {
                setBgTopic("safe");
                soundFx.playSuccess();
            }
        } catch {
            soundFx.playWarning();
            setErrorMsg(t.apiError);
        } finally {
            setIsAnalyzing(false);
        }
    };

    const handleReset = () => {
        soundFx.playClick();
        setInputText("");
        setImageDataUrl(null);
        setImageName("");
        setResult(null);
        setErrorMsg(null);
        setBgTopic(selectedTopic);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const score = result?.riskScore ?? 0;
    const isWarningState = score >= 40 || (result?.redFlags?.length ?? 0) > 0;

    return (
        <main className="relative mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center px-4 py-8 sm:px-6">
            <TopicMotionBackground topic={bgTopic} />

            <header className="animate-card-reveal mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/15 bg-slate-900/65 px-5 py-4 shadow-2xl backdrop-blur-xl">
                <div className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 shadow-lg shadow-cyan-500/20">
                        <ShieldCheck className="h-6 w-6 stroke-[2.2]" />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                            KavachDoc AI
                        </h1>
                        <p className="text-xs text-slate-300 sm:text-sm">{t.subtitle}</p>
                    </div>
                </div>

                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={toggleMute}
                        className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition-all duration-200 hover:border-white/30 hover:bg-white/10 active:scale-[0.98]"
                        aria-label={muted ? t.soundOff : t.soundOn}
                    >
                        {muted ? (
                            <>
                                <VolumeX className="h-4 w-4 text-rose-400" />
                                <span className="hidden sm:inline">{t.soundOff}</span>
                            </>
                        ) : (
                            <>
                                <Volume2 className="h-4 w-4 text-emerald-400" />
                                <span className="hidden sm:inline">{t.soundOn}</span>
                            </>
                        )}
                    </button>

                    <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 p-1">
                        <Languages className="ml-1.5 h-4 w-4 text-cyan-300" />
                        {(["EN", "HI", "MR"] as LangCode[]).map((code) => {
                            const active = lang === code;
                            return (
                                <button
                                    key={code}
                                    type="button"
                                    onClick={() => {
                                        soundFx.playClick();
                                        setLang(code);
                                    }}
                                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all duration-200 active:scale-[0.97] ${
                                        active
                                            ? "bg-cyan-400 text-slate-950 shadow-sm"
                                            : "text-slate-300 hover:bg-white/10 hover:text-white"
                                    }`}
                                >
                                    {code}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </header>

            <section className="animate-card-reveal rounded-3xl border border-white/15 bg-slate-900/70 p-5 shadow-2xl backdrop-blur-xl sm:p-7">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => handleTopicSelect("rental")}
                            className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all duration-200 active:scale-[0.98] ${
                                selectedTopic === "rental"
                                    ? "border-cyan-400/60 bg-cyan-400/20 text-cyan-200 shadow-md shadow-cyan-500/10"
                                    : "border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:bg-white/10"
                            }`}
                        >
                            <Home className="h-3.5 w-3.5" />
                            <span>Rental</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => handleTopicSelect("loan")}
                            className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all duration-200 active:scale-[0.98] ${
                                selectedTopic === "loan"
                                    ? "border-amber-400/60 bg-amber-400/20 text-amber-200 shadow-md shadow-amber-500/10"
                                    : "border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:bg-white/10"
                            }`}
                        >
                            <Landmark className="h-3.5 w-3.5" />
                            <span>Loan</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => handleTopicSelect("scam")}
                            className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all duration-200 active:scale-[0.98] ${
                                selectedTopic === "scam"
                                    ? "border-rose-400/60 bg-rose-400/20 text-rose-200 shadow-md shadow-rose-500/10"
                                    : "border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:bg-white/10"
                            }`}
                        >
                            <ShieldAlert className="h-3.5 w-3.5" />
                            <span>Scam Check</span>
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={handleReset}
                        className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-300 transition-all duration-200 hover:border-white/25 hover:bg-white/10 hover:text-white active:scale-[0.98]"
                    >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{t.clear}</span>
                    </button>
                </div>

                <form onSubmit={handleAnalyze} className="space-y-4">
                    <div className="relative rounded-2xl border border-white/15 bg-slate-950/65 p-3 transition-colors duration-200 focus-within:border-cyan-400/60">
                        <div className="mb-1.5 flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1.5 font-medium text-slate-300">
                <FileText className="h-3.5 w-3.5 text-cyan-400" />
                Document / Clause / Message
              </span>
                            <span>{inputText.length} chars</span>
                        </div>

                        <textarea
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            rows={5}
                            placeholder={t.placeholder}
                            className="w-full resize-y bg-transparent text-sm leading-relaxed text-slate-100 placeholder-slate-400 focus:outline-none sm:text-base"
                        />

                        {imageDataUrl && (
                            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-2.5">
                                <div className="flex items-center gap-3 overflow-hidden">
                                    <img
                                        src={imageDataUrl}
                                        alt={imageName || "Uploaded preview"}
                                        className="h-12 w-12 rounded-lg object-cover"
                                    />
                                    <span className="truncate text-xs text-slate-200">
                    {imageName || "Uploaded image"}
                  </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        soundFx.playClick();
                                        setImageDataUrl(null);
                                        setImageName("");
                                    }}
                                    className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-xs font-medium text-rose-200 transition hover:bg-rose-500/30"
                                >
                                    Remove
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handlePhotoChange}
                            className="hidden"
                        />

                        <button
                            type="button"
                            onClick={() => {
                                soundFx.playClick();
                                fileInputRef.current?.click();
                            }}
                            className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-slate-100 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/50 hover:bg-white/10 active:scale-[0.98] sm:col-span-3"
                        >
                            <Camera className="h-4 w-4 text-cyan-300" />
                            <span>{t.photo}</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleVoiceToggle}
                            className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] sm:col-span-3 ${
                                isListening
                                    ? "animate-mic-pulse border-rose-400 bg-rose-500/25 text-rose-100"
                                    : "border-white/15 bg-white/5 text-slate-100 hover:border-cyan-400/50 hover:bg-white/10"
                            }`}
                        >
                            <Mic
                                className={`h-4 w-4 ${
                                    isListening ? "text-rose-300" : "text-cyan-300"
                                }`}
                            />
                            <span>{isListening ? t.listening : t.voice}</span>
                        </button>

                        <button
                            type="submit"
                            disabled={isAnalyzing}
                            className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/25 transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-6"
                        >
                            <Sparkles
                                className={`h-4 w-4 ${isAnalyzing ? "animate-spin" : ""}`}
                            />
                            <span>{isAnalyzing ? t.analyzing : t.analyze}</span>
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                        {(["rental", "loan", "scam"] as const).map((key) => (
                            <button
                                key={key}
                                type="button"
                                onClick={() => handleSampleClick(key)}
                                className="rounded-xl border border-white/10 bg-slate-950/50 px-3 py-1.5 text-xs font-medium text-slate-300 transition-all duration-200 hover:border-cyan-400/40 hover:bg-white/10 hover:text-white active:scale-[0.98]"
                            >
                                {SAMPLES[key].label}
                            </button>
                        ))}
                    </div>
                </form>

                {errorMsg && (
                    <div className="animate-card-reveal mt-4 flex items-center gap-2.5 rounded-2xl border border-rose-400/35 bg-rose-500/15 px-4 py-3 text-xs font-medium text-rose-200 sm:text-sm">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
                        <span>{errorMsg}</span>
                    </div>
                )}

                {result && (
                    <div
                        className={`animate-card-reveal mt-6 rounded-2xl border p-5 transition-colors duration-300 ${
                            isWarningState
                                ? "border-rose-400/35 bg-rose-950/35"
                                : "border-emerald-400/35 bg-emerald-950/35"
                        }`}
                    >
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                {isWarningState ? (
                                    <AlertTriangle className="h-5 w-5 text-rose-300" />
                                ) : (
                                    <CheckCircle2 className="h-5 w-5 text-emerald-300" />
                                )}
                                <div>
                                    <h2 className="text-base font-bold text-white sm:text-lg">
                                        {t.resultTitle}
                                    </h2>
                                    <p
                                        className={`text-xs font-medium ${
                                            isWarningState ? "text-rose-200" : "text-emerald-200"
                                        }`}
                                    >
                                        {result.verdict ||
                                            (isWarningState ? t.warningVerdict : t.safeVerdict)}
                                    </p>
                                </div>
                            </div>

                            <div className="rounded-xl border border-white/15 bg-slate-950/60 px-3.5 py-2 text-right">
                                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                                    {t.riskScore}
                                </div>
                                <div
                                    className={`text-lg font-extrabold ${
                                        score >= 70
                                            ? "text-rose-300"
                                            : score >= 40
                                                ? "text-amber-300"
                                                : "text-emerald-300"
                                    }`}
                                >
                                    {score}/100
                                </div>
                            </div>
                        </div>

                        <div className="mb-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-950/70">
                            <div
                                className={`h-full rounded-full transition-all duration-700 ${
                                    score >= 70
                                        ? "bg-gradient-to-r from-amber-500 to-rose-500"
                                        : score >= 40
                                            ? "bg-gradient-to-r from-yellow-400 to-amber-500"
                                            : "bg-gradient-to-r from-emerald-400 to-teal-400"
                                }`}
                                style={{ width: `${score}%` }}
                            />
                        </div>

                        {result.summary && (
                            <p className="mb-4 text-sm leading-relaxed text-slate-200">
                                {result.summary}
                            </p>
                        )}

                        {result.redFlags && result.redFlags.length > 0 && (
                            <div className="mb-4 space-y-2">
                                <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-300">
                                    Detected Clauses / Warnings
                                </h3>
                                <ul className="space-y-2">
                                    {result.redFlags.map((flag, idx) => {
                                        const label =
                                            typeof flag === "string"
                                                ? flag
                                                : flag.title || flag.clause || flag.reason || "Flag";
                                        const detail =
                                            typeof flag === "object" && flag !== null
                                                ? flag.reason || flag.clause
                                                : undefined;
                                        return (
                                            <li
                                                key={idx}
                                                className="rounded-xl border border-rose-400/20 bg-slate-950/50 px-3.5 py-2.5 text-xs text-slate-100 sm:text-sm"
                                            >
                                                <div className="font-semibold text-rose-200">
                                                    {label}
                                                </div>
                                                {detail && detail !== label && (
                                                    <div className="mt-0.5 text-xs text-slate-300">
                                                        {detail}
                                                    </div>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        )}

                        {result.recommendations && result.recommendations.length > 0 && (
                            <div className="space-y-1.5">
                                <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                                    Recommended Next Steps
                                </h3>
                                <ul className="list-disc space-y-1 pl-5 text-xs text-slate-200 sm:text-sm">
                                    {result.recommendations.map((step, idx) => (
                                        <li key={idx}>{step}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                )}
            </section>
        </main>
    );
}