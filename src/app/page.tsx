"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    AlertTriangle,
    ArrowRightLeft,
    Check,
    CheckCircle2,
    Copy,
    FileText,
    Gavel,
    Home,
    Info,
    Landmark,
    Languages,
    Mail,
    Printer,
    RotateCcw,
    Scale,
    Shield,
    ShieldAlert,
    ShieldCheck,
    Sparkles,
    Upload,
    Volume2,
    VolumeX,
    X,
} from "lucide-react";
import TopicMotionBackground, {
    TopicMode,
} from "@/components/TopicMotionBackground";
import { soundFx } from "@/lib/soundFx";
import { generateReplyDraft } from "@/lib/Replydraft";
import type { Language, RedFlag } from "@/lib/samples";

type LangCode = "EN" | "HI" | "MR";
type SelectedTopic = "rental" | "loan" | "scam";

interface RedFlagItem extends RedFlag {
    id?: string;
    title?: string;
    clause?: string;
    quote?: string;
    reason?: string;
    howToRefine?: string;
    indianLaw?: string;
    severity?: string;
}

interface RiskBreakdown {
    financialTrap: number;
    unfairTerms: number;
    privacyOrScamPressure: number;
    clarityAndVerifiability: number;
}

interface SeverityCounts {
    high: number;
    medium: number;
    low: number;
}

interface RiskyLineItem {
    id?: string;
    exactLine: string;
    issue: string;
    howToRefine: string;
    indianLaw?: string;
    severity?: "HIGH" | "MEDIUM" | "LOW" | string;
}

interface DomainMismatchInfo {
    isMismatch: boolean;
    selectedTopic: SelectedTopic;
    detectedDomain: SelectedTopic | "unknown" | string;
    message: string;
}

interface LegalPopupData {
    applicableLaws: string[];
    userRights: string[];
    howToDefend: string[];
    violatedLaws: string[];
}

interface AnalysisResult {
    riskScore?: number;
    verdict?: string;
    summary?: string;
    redFlags?: Array<string | RedFlagItem>;
    recommendations?: string[];
    actionSteps?: string[];
    riskBreakdown?: RiskBreakdown;
    severityCounts?: SeverityCounts;
    riskyLines?: RiskyLineItem[];
    refinementSuggestions?: string[];
    domainMismatch?: DomainMismatchInfo;
    legalPopup?: LegalPopupData;
    provider?: string;
    raw?: unknown;
}

interface UploadedFileState {
    dataUrl: string;
    name: string;
    isPdf: boolean;
    sizeLabel: string;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 10 * 1024 * 1024;

function formatFileSize(bytes: number): string {
    if (bytes < 1024 * 1024) {
        return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function inferDomainMismatch(
    selectedTopic: SelectedTopic,
    parsed: AnalysisResult,
    sourceText: string,
    fileName?: string
): DomainMismatchInfo | undefined {
    if (parsed.domainMismatch?.isMismatch) {
        const rawDetected = String(
            parsed.domainMismatch.detectedDomain || ""
        ).toLowerCase();
        const detected: SelectedTopic | "unknown" =
            rawDetected === "rental" ||
            rawDetected === "loan" ||
            rawDetected === "scam"
                ? rawDetected
                : "unknown";
        if (detected !== selectedTopic) {
            return {
                isMismatch: true,
                selectedTopic,
                detectedDomain: detected,
                message:
                    parsed.domainMismatch.message ||
                    `You selected "${selectedTopic.toUpperCase()}", but this document/case matches "${detected.toUpperCase()}".`,
            };
        }
    }

    const combined = `${sourceText} ${fileName || ""} ${parsed.summary || ""} ${
        parsed.verdict || ""
    }`.toLowerCase();

    const rentalHits = [
        "rent",
        "rental",
        "lease",
        "landlord",
        "tenant",
        "security deposit",
        "lock-in",
        "eviction",
        "kiraya",
        "bhade",
    ].filter((k) => combined.includes(k)).length;

    const loanHits = [
        "loan",
        "emi",
        "interest",
        "apr",
        "processing fee",
        "disbursement",
        "nach",
        "auto-debit",
        "foreclosure",
        "lender",
        "karz",
    ].filter((k) => combined.includes(k)).length;

    const scamHits = [
        "scam",
        "otp",
        "kyc",
        "phishing",
        "fraud",
        "suspended tonight",
        "click this verification link",
        "upi pin",
        "commission",
        "task trap",
    ].filter((k) => combined.includes(k)).length;

    const scores: Array<{ topic: SelectedTopic; count: number }> = [
        { topic: "rental", count: rentalHits },
        { topic: "loan", count: loanHits },
        { topic: "scam", count: scamHits },
    ];
    scores.sort((a, b) => b.count - a.count);

    const top = scores[0];
    const currentCount =
        scores.find((s) => s.topic === selectedTopic)?.count ?? 0;

    if (
        top &&
        top.count >= 2 &&
        top.topic !== selectedTopic &&
        top.count > currentCount
    ) {
        return {
            isMismatch: true,
            selectedTopic,
            detectedDomain: top.topic,
            message: `Wrong option selected: You selected "${selectedTopic.toUpperCase()}", but this case looks like "${top.topic.toUpperCase()}". Switch to "${top.topic.toUpperCase()}" and re-analyze.`,
        };
    }

    return undefined;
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

const QUICK_SCENARIOS: Record<
    SelectedTopic,
    Array<{ label: string; text: string }>
> = {
    rental: [
        {
            label: "3-Month Deposit Lock-In",
            text: "Landlord demands 3 months advance security deposit and refuses refund if tenant leaves during the 6-month lock-in period.",
        },
        {
            label: "Sudden Rent Hike & Entry",
            text: "Agreement allows 20% rent hike on renewal and landlord inspection entry anytime without prior notice.",
        },
    ],
    loan: [
        {
            label: "Upfront Processing Fee",
            text: "Lender asks for Rs 1,999 registration and processing fee before loan disbursal with no written sanction letter.",
        },
        {
            label: "Hidden Charges & Auto-Debit",
            text: "Loan carries unstated bounce charges, high foreclosure penalty, and blanket NACH auto-debit authorization.",
        },
    ],
    scam: [
        {
            label: "Fake KYC / Link / OTP",
            text: "SMS claims account will be blocked in 2 hours; asks to open a short link, enter card/UPI PIN, and share OTP.",
        },
        {
            label: "Part-Time Task / Refund Trap",
            text: "Message promises high daily commission for small prepaid tasks and asks for extra deposit to release payout.",
        },
    ],
};

const UI_TEXT: Record<
    LangCode,
    {
        subtitle: string;
        placeholder: string;
        analyze: string;
        analyzing: string;
        updatingLang: string;
        uploadBtn: string;
        clear: string;
        soundOn: string;
        soundOff: string;
        resultTitle: string;
        riskScore: string;
        safeVerdict: string;
        warningVerdict: string;
        emptyInputError: string;
        invalidFileError: string;
        largeImageError: string;
        largePdfError: string;
        apiError: string;
        pdfZeroWarning: string;
        breakdownTitle: string;
        financialTrap: string;
        unfairTerms: string;
        scamPressure: string;
        clarityScore: string;
        riskyLinesTitle: string;
        refineLabel: string;
        indianLawLabel: string;
        replyDraftTitle: string;
        copyBtn: string;
        copiedBtn: string;
        copyReplyBtn: string;
        copiedReplyBtn: string;
        copyAllBtn: string;
        copiedAllBtn: string;
        printBtn: string;
        switchDomainBtn: string;
        wrongOptionTitle: string;
        wrongOptionError: string;
        selectedLabel: string;
        detectedLabel: string;
        keepCurrentBtn: string;
        openPopupBtn: string;
        popupTitle: string;
        popupSubtitle: string;
        applicableLawsTitle: string;
        userRightsTitle: string;
        howToDefendTitle: string;
        violatedLawsTitle: string;
        closePopupBtn: string;
        splashLabel: string;
        aiDisclaimer: string;
    }
> = {
    EN: {
        subtitle: "Indian Consumer Protection Shield",
        placeholder:
            "Add rental agreement, loan offer, or message (text, photo, or PDF)...",
        analyze: "Analyze",
        analyzing: "Analyzing...",
        updatingLang: "Updating language...",
        uploadBtn: "Photo / PDF",
        clear: "Reset",
        soundOn: "Sound On",
        soundOff: "Muted",
        resultTitle: "Protection & Risk Report",
        riskScore: "Risk Index",
        safeVerdict: "Looks Safe & Fair",
        warningVerdict: "Caution / Red Flags Detected",
        emptyInputError:
            "Please enter text or upload a photo/PDF before analyzing.",
        invalidFileError:
            "Please upload a valid image (JPG, PNG, WEBP) or PDF file.",
        largeImageError: "Image size must be 5 MB or smaller.",
        largePdfError: "PDF size must be 10 MB or smaller.",
        apiError: "Could not complete analysis right now. Please try again.",
        pdfZeroWarning:
            "PDF was uploaded, but extracted clauses/risk score came back empty (0/100). Ensure /api/analyze processes PDF content properly.",
        breakdownTitle: "Category Risk Breakdown",
        financialTrap: "Financial / Fee Trap",
        unfairTerms: "Unfair / One-Sided Terms",
        scamPressure: "Urgency / Privacy Pressure",
        clarityScore: "Clarity & Verifiability",
        riskyLinesTitle: "Problematic Clauses & Safer Rewrite",
        refineLabel: "Safer Rewrite",
        indianLawLabel: "Indian Law",
        replyDraftTitle: "Ready Reply / Revision Draft",
        copyBtn: "Copy",
        copiedBtn: "Copied",
        copyReplyBtn: "Copy Reply",
        copiedReplyBtn: "Reply Copied",
        copyAllBtn: "Copy All",
        copiedAllBtn: "All Copied",
        printBtn: "Print / Save",
        switchDomainBtn: "Select Correct Option & Re-Analyze",
        wrongOptionTitle: "Wrong Category Selected",
        wrongOptionError:
            "Wrong option selected! This document/case does not match the selected category.",
        selectedLabel: "Selected Option",
        detectedLabel: "Detected Case Type",
        keepCurrentBtn: "Continue Anyway",
        openPopupBtn: "View Indian Laws, Rights & Defense",
        popupTitle: "Indian Laws, Your Rights & How to Defend",
        popupSubtitle:
            "Based on your analysed situation and the terms/claims presented:",
        applicableLawsTitle: "Relevant Indian Laws",
        userRightsTitle: "Your Rights",
        howToDefendTitle: "How to Defend Yourself",
        violatedLawsTitle: "Laws Violated / Breached by Agreement Giver",
        closePopupBtn: "Got It",
        splashLabel: "Activating Protection Shield...",
        aiDisclaimer:
            "Disclaimer: KavachDoc AI is an AI assistant and can make mistakes or miss context. Please double-check important clauses, laws, and decisions with a qualified legal/financial professional.",
    },
    HI: {
        subtitle: "भारतीय उपभोक्ता सुरक्षा कवच",
        placeholder:
            "किराया समझौता, लोन ऑफर या मैसेज यहाँ लिखें या फ़ोटो / PDF अपलोड करें...",
        analyze: "जाँच करें",
        analyzing: "जाँच हो रही है...",
        updatingLang: "भाषा अपडेट हो रही है...",
        uploadBtn: "फ़ोटो / PDF",
        clear: "रीसेट",
        soundOn: "साउंड चालू",
        soundOff: "म्यूट",
        resultTitle: "सुरक्षा और जोखिम रिपोर्ट",
        riskScore: "जोखिम स्तर",
        safeVerdict: "स्थिति सुरक्षित और संतुलित लग रही है",
        warningVerdict: "सावधानी / संदिग्ध शर्तें मिलीं",
        emptyInputError:
            "कृपया जाँच करने से पहले टेक्स्ट लिखें या फ़ोटो / PDF अपलोड करें।",
        invalidFileError:
            "कृपया मान्य इमेज (JPG, PNG, WEBP) या PDF फ़ाइल अपलोड करें।",
        largeImageError: "फ़ोटो का आकार 5 MB या उससे कम होना चाहिए।",
        largePdfError: "PDF का आकार 10 MB या उससे कम होना चाहिए।",
        apiError: "अभी विश्लेषण पूरा नहीं हो सका। कृपया दोबारा प्रयास करें।",
        pdfZeroWarning:
            "PDF अपलोड हुई है, लेकिन जोखिम स्कोर 0/100 आया है। कृपया /api/analyze में PDF कंटेंट प्रोसेसिंग जांचें।",
        breakdownTitle: "श्रेणी अनुसार जोखिम विश्लेषण",
        financialTrap: "आर्थिक / शुल्क जोखिम",
        unfairTerms: "एकतरफा / सख्त शर्तें",
        scamPressure: "जल्दबाजी / गोपनीयता जोखिम",
        clarityScore: "स्पष्टता और सत्यापन",
        riskyLinesTitle: "समस्या वाली शर्तें और सुरक्षित बदलाव",
        refineLabel: "सुरक्षित बदलाव",
        indianLawLabel: "भारतीय कानून",
        replyDraftTitle: "तैयार जवाब / संशोधन ड्राफ्ट",
        copyBtn: "कॉपी",
        copiedBtn: "कॉपी हुआ",
        copyReplyBtn: "जवाब कॉपी करें",
        copiedReplyBtn: "जवाब कॉपी हुआ",
        copyAllBtn: "सब कॉपी करें",
        copiedAllBtn: "सब कॉपी हुआ",
        printBtn: "प्रिंट / सेव",
        switchDomainBtn: "सही विकल्प चुनें और दोबारा जाँचें",
        wrongOptionTitle: "गलत विकल्प चुना गया है",
        wrongOptionError:
            "गलत विकल्प चुना गया! आपका दस्तावेज़/केस चुनी हुई श्रेणी से मेल नहीं खाता।",
        selectedLabel: "चुना गया विकल्प",
        detectedLabel: "पहचाना गया केस प्रकार",
        keepCurrentBtn: "इसी श्रेणी में देखें",
        openPopupBtn: "भारतीय कानून, अधिकार और बचाव देखें",
        popupTitle: "भारतीय कानून, आपके अधिकार और बचाव का तरीका",
        popupSubtitle: "आपकी जाँची गई स्थिति और शर्तों/दावों के आधार पर:",
        applicableLawsTitle: "लागू भारतीय कानून",
        userRightsTitle: "आपके अधिकार",
        howToDefendTitle: "खुद को कैसे बचाएं (How to Defend)",
        violatedLawsTitle: "एग्रीमेंट देने वाले द्वारा उल्लंघन किए गए कानून",
        closePopupBtn: "ठीक है",
        splashLabel: "सुरक्षा कवच सक्रिय हो रहा है...",
        aiDisclaimer:
            "सूचना: KavachDoc AI एक AI सिस्टम है और इससे गलती हो सकती है या संदर्भ छूट सकता है। कृपया किसी भी बड़े फैसले या कानूनी/आर्थिक कदम से पहले स्वयं या विशेषज्ञ से पुष्टि जरूर करें।",
    },
    MR: {
        subtitle: "भारतीय ग्राहक संरक्षण कवच",
        placeholder:
            "भाडेकरार, कर्ज ऑफर किंवा मेसेज येथे लिहा किंवा फोटो / PDF अपलोड करा...",
        analyze: "तपासा",
        analyzing: "तपासणी सुरू आहे...",
        updatingLang: "भाषा बदलत आहे...",
        uploadBtn: "फोटो / PDF",
        clear: "रीसेट",
        soundOn: "आवाज सुरू",
        soundOff: "म्यूट",
        resultTitle: "सुरक्षा आणि जोखीम अहवाल",
        riskScore: "जोखीम निर्देशांक",
        safeVerdict: "स्थिती सुरक्षित आणि योग्य वाटत आहे",
        warningVerdict: "सावधगिरी / संशयास्पद अटी आढळल्या",
        emptyInputError:
            "तपासणीपूर्वी कृपया मजकूर लिहा किंवा फोटो / PDF अपलोड करा.",
        invalidFileError:
            "कृपया योग्य इमेज (JPG, PNG, WEBP) किंवा PDF फाइल अपलोड करा.",
        largeImageError: "फोटोचा आकार 5 MB किंवा त्यापेक्षा कमी असावा.",
        largePdfError: "PDF चा आकार 10 MB किंवा त्यापेक्षा कमी असावा.",
        apiError: "सध्या विश्लेषण पूर्ण होऊ शकले नाही. कृपया पुन्हा प्रयत्न करा.",
        pdfZeroWarning:
            "PDF अपलोड झाली आहे, परंतु जोखीम गुण 0/100 आले आहेत. कृपया /api/analyze मध्ये PDF वाचन तपासा.",
        breakdownTitle: "श्रेणीनुसार जोखीम तपशील",
        financialTrap: "आर्थिक / शुल्क जोखीम",
        unfairTerms: "एकतर्फी / कडक अटी",
        scamPressure: "तातडी / गोपनीयता जोखीम",
        clarityScore: "स्पष्टता आणि पडताळणी",
        riskyLinesTitle: "समस्यादायक अटी आणि सुरक्षित बदल",
        refineLabel: "सुरक्षित बदल",
        indianLawLabel: "भारतीय कायदा",
        replyDraftTitle: "तयार उत्तर / दुरुस्ती मसुदा",
        copyBtn: "कॉपी",
        copiedBtn: "कॉपी केले",
        copyReplyBtn: "उत्तर कॉपी करा",
        copiedReplyBtn: "उत्तर कॉपी केले",
        copyAllBtn: "सर्व कॉपी करा",
        copiedAllBtn: "सर्व कॉपी केले",
        printBtn: "प्रिंट / सेव्ह",
        switchDomainBtn: "योग्य पर्याय निवडा आणि पुन्हा तपासा",
        wrongOptionTitle: "चुकीचा पर्याय निवडला आहे",
        wrongOptionError:
            "चुकीचा पर्याय निवडला गेला आहे! तुमचा दस्तऐवज/प्रकरण निवडलेल्या श्रेणीशी जुळत नाही.",
        selectedLabel: "निवडलेला पर्याय",
        detectedLabel: "आढळलेला प्रकार",
        keepCurrentBtn: "सध्याच्या श्रेणीतच ठेवा",
        openPopupBtn: "भारतीय कायदे, हक्क आणि बचाव पहा",
        popupTitle: "भारतीय कायदे, तुमचे हक्क आणि बचाव",
        popupSubtitle: "तपासलेल्या स्थिती आणि अटी/दाव्यांवर आधारित:",
        applicableLawsTitle: "लागू भारतीय कायदे",
        userRightsTitle: "तुमचे अधिकार",
        howToDefendTitle: "स्वतःचा बचाव कसा करावा",
        violatedLawsTitle: "करार देणाऱ्याने भंग केलेले / डावललेले कायदे",
        closePopupBtn: "समजले",
        splashLabel: "सुरक्षा कवच सुरू होत आहे...",
        aiDisclaimer:
            "सूचना: KavachDoc AI ही एक AI प्रणाली आहे आणि तिच्याकडून चूक होऊ शकते किंवा बारकावे सुटू शकतात. कृपया कोणताही अंतिम निर्णय घेण्यापूर्वी अटी आणि कायद्यांची स्वतंत्रपणे किंवा तज्ज्ञांकडून खात्री करा.",
    },
};

function clampPercent(val: unknown, fallback: number): number {
    const n = Number(val);
    if (!Number.isFinite(n)) {
        return Math.max(0, Math.min(100, Math.round(fallback)));
    }
    return Math.max(0, Math.min(100, Math.round(n)));
}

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

    const rawBreakdown =
        nested.riskBreakdown && typeof nested.riskBreakdown === "object"
            ? (nested.riskBreakdown as Record<string, unknown>)
            : {};

    const riskBreakdown: RiskBreakdown = {
        financialTrap: clampPercent(rawBreakdown.financialTrap, riskScore),
        unfairTerms: clampPercent(rawBreakdown.unfairTerms, riskScore),
        privacyOrScamPressure: clampPercent(
            rawBreakdown.privacyOrScamPressure,
            Math.max(15, riskScore - 5)
        ),
        clarityAndVerifiability: clampPercent(
            rawBreakdown.clarityAndVerifiability,
            Math.max(20, 100 - Math.round(riskScore * 0.6))
        ),
    };

    const rawCounts =
        nested.severityCounts && typeof nested.severityCounts === "object"
            ? (nested.severityCounts as Record<string, unknown>)
            : {};

    const severityCounts: SeverityCounts = {
        high: clampPercent(rawCounts.high, 0),
        medium: clampPercent(rawCounts.medium, 0),
        low: clampPercent(rawCounts.low, 0),
    };

    const riskyLinesRaw = Array.isArray(nested.riskyLines)
        ? nested.riskyLines
        : [];
    const riskyLines: RiskyLineItem[] = riskyLinesRaw
        .filter((item): item is Record<string, unknown> =>
            Boolean(item && typeof item === "object")
        )
        .map((item) => ({
            id: typeof item.id === "string" ? item.id : undefined,
            exactLine: String(item.exactLine ?? item.quote ?? item.clause ?? "").trim(),
            issue: String(item.issue ?? item.reason ?? "").trim(),
            howToRefine: String(item.howToRefine ?? item.refinement ?? "").trim(),
            indianLaw: typeof item.indianLaw === "string" ? item.indianLaw.trim() : "",
            severity: typeof item.severity === "string" ? item.severity : "MEDIUM",
        }))
        .filter((line) => line.exactLine.length > 0);

    const mismatchObj =
        nested.domainMismatch && typeof nested.domainMismatch === "object"
            ? (nested.domainMismatch as Record<string, unknown>)
            : null;

    const domainMismatch: DomainMismatchInfo | undefined =
        mismatchObj && mismatchObj.isMismatch === true
            ? {
                isMismatch: true,
                selectedTopic:
                    (mismatchObj.selectedTopic as SelectedTopic) || "rental",
                detectedDomain: String(mismatchObj.detectedDomain ?? "unknown"),
                message: String(mismatchObj.message ?? ""),
            }
            : undefined;

    const popupRaw =
        nested.legalPopup && typeof nested.legalPopup === "object"
            ? (nested.legalPopup as Record<string, unknown>)
            : null;

    const pickList = (val: unknown): string[] =>
        Array.isArray(val)
            ? val.filter(
                (v): v is string => typeof v === "string" && v.trim().length > 0
            )
            : [];

    const legalPopup: LegalPopupData | undefined = popupRaw
        ? {
            applicableLaws: pickList(popupRaw.applicableLaws),
            userRights: pickList(popupRaw.userRights),
            howToDefend: pickList(popupRaw.howToDefend),
            violatedLaws: pickList(popupRaw.violatedLaws),
        }
        : undefined;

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
        riskBreakdown,
        severityCounts,
        riskyLines,
        refinementSuggestions: Array.isArray(nested.refinementSuggestions)
            ? nested.refinementSuggestions.filter(
                (s): s is string => typeof s === "string"
            )
            : [],
        domainMismatch,
        legalPopup,
        provider: typeof nested.provider === "string" ? nested.provider : undefined,
        raw: payload,
    };
}

export default function HomePage() {
    const [showStartupShield, setShowStartupShield] = useState(true);
    const [lang, setLang] = useState<LangCode>("EN");
    const [selectedTopic, setSelectedTopic] = useState<SelectedTopic>("rental");
    const [bgTopic, setBgTopic] = useState<TopicMode>("rental");
    const [inputText, setInputText] = useState("");
    const [uploadedFile, setUploadedFile] = useState<UploadedFileState | null>(
        null
    );
    const [analysisVersion, setAnalysisVersion] = useState(0);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [isUpdatingLang, setIsUpdatingLang] = useState(false);
    const [muted, setMuted] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [result, setResult] = useState<AnalysisResult | null>(null);
    const [activeMismatch, setActiveMismatch] =
        useState<DomainMismatchInfo | null>(null);
    const [isMismatchPopupOpen, setIsMismatchPopupOpen] = useState(false);
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [copiedAllPopup, setCopiedAllPopup] = useState(false);
    const [isLegalPopupOpen, setIsLegalPopupOpen] = useState(false);

    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const formRef = useRef<HTMLFormElement | null>(null);

    const t = UI_TEXT[lang];

    useEffect(() => {
        const soundTimer = window.setTimeout(() => {
            soundFx.playOpen();
        }, 180);

        const hideTimer = window.setTimeout(() => {
            setShowStartupShield(false);
        }, 1350);

        return () => {
            window.clearTimeout(soundTimer);
            window.clearTimeout(hideTimer);
        };
    }, []);

    useEffect(() => {
        if (!isLegalPopupOpen && !isMismatchPopupOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setIsLegalPopupOpen(false);
                setIsMismatchPopupOpen(false);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [isLegalPopupOpen, isMismatchPopupOpen]);

    const runAnalysisRequest = useCallback(
        async (
            targetLang: LangCode,
            targetTopic: SelectedTopic,
            textValue: string,
            fileValue: UploadedFileState | null,
            options?: { silentLangUpdate?: boolean }
        ) => {
            const trimmedText = textValue.trim();
            if (!trimmedText && !fileValue) {
                soundFx.playWarning();
                setErrorMsg(UI_TEXT[targetLang].emptyInputError);
                return;
            }

            if (options?.silentLangUpdate) {
                setIsUpdatingLang(true);
            } else {
                setIsAnalyzing(true);
                setResult(null);
                setActiveMismatch(null);
                setIsMismatchPopupOpen(false);
            }
            setErrorMsg(null);

            try {
                const response = await fetch("/api/analyze", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    cache: "no-store",
                    body: JSON.stringify({
                        text: trimmedText,
                        image: fileValue?.dataUrl ?? null,
                        fileName: fileValue?.name ?? null,
                        fileType: fileValue?.isPdf ? "application/pdf" : "image",
                        language: targetLang,
                        topic: targetTopic,
                        requestNonce: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                    }),
                });

                if (!response.ok) {
                    throw new Error(`Request failed (${response.status})`);
                }

                const data = await response.json();
                const parsed = normalizeAnalysis(data);
                const mismatch = inferDomainMismatch(
                    targetTopic,
                    parsed,
                    trimmedText,
                    fileValue?.name
                );

                const finalResult: AnalysisResult = {
                    ...parsed,
                    domainMismatch: mismatch,
                };

                setResult(finalResult);
                setAnalysisVersion((v) => v + 1);

                if (!options?.silentLangUpdate) {
                    if (mismatch?.isMismatch) {
                        setActiveMismatch(mismatch);
                        setErrorMsg(UI_TEXT[targetLang].wrongOptionError);
                        setIsMismatchPopupOpen(true);
                        setIsLegalPopupOpen(false);
                        setBgTopic("scam");
                        soundFx.playWarning();
                    } else {
                        setActiveMismatch(null);
                        setIsMismatchPopupOpen(false);
                        setIsLegalPopupOpen(true);

                        const scoreVal = finalResult.riskScore ?? 0;
                        const hasRedFlags = (finalResult.redFlags?.length ?? 0) > 0;
                        if (!trimmedText && fileValue?.isPdf && scoreVal === 0 && !hasRedFlags) {
                            setErrorMsg(UI_TEXT[targetLang].pdfZeroWarning);
                        }

                        if (scoreVal >= 40 || hasRedFlags) {
                            setBgTopic("scam");
                            soundFx.playWarning();
                        } else {
                            setBgTopic("safe");
                            soundFx.playSuccess();
                        }
                    }
                }
            } catch {
                soundFx.playWarning();
                setErrorMsg(UI_TEXT[targetLang].apiError);
            } finally {
                setIsAnalyzing(false);
                setIsUpdatingLang(false);
            }
        },
        []
    );

    const handleLanguageChange = (nextLang: LangCode) => {
        soundFx.playClick();
        setLang(nextLang);
        if (result && (inputText.trim() || uploadedFile)) {
            void runAnalysisRequest(
                nextLang,
                selectedTopic,
                inputText,
                uploadedFile,
                {
                    silentLangUpdate: true,
                }
            );
        }
    };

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
        setActiveMismatch(null);
        setErrorMsg(null);
    };

    const handleSampleClick = (key: SelectedTopic) => {
        soundFx.playClick();
        const sample = SAMPLES[key];
        setSelectedTopic(sample.topic);
        setBgTopic(sample.topic);
        setInputText(sample.text);
        setResult(null);
        setActiveMismatch(null);
        setErrorMsg(null);
    };

    const handleQuickScenarioClick = (scenarioText: string) => {
        soundFx.playClick();
        setInputText(scenarioText);
        setResult(null);
        setActiveMismatch(null);
        setErrorMsg(null);
    };

    const clearUploadedFile = () => {
        setUploadedFile(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        soundFx.playClick();

        const isPdf =
            file.type === "application/pdf" ||
            file.name.toLowerCase().endsWith(".pdf");
        const isImage = file.type.startsWith("image/");

        if (!isPdf && !isImage) {
            setErrorMsg(t.invalidFileError);
            if (fileInputRef.current) fileInputRef.current.value = "";
            return;
        }

        if (isImage && file.size > MAX_IMAGE_BYTES) {
            setErrorMsg(t.largeImageError);
            if (fileInputRef.current) fileInputRef.current.value = "";
            return;
        }

        if (isPdf && file.size > MAX_PDF_BYTES) {
            setErrorMsg(t.largePdfError);
            if (fileInputRef.current) fileInputRef.current.value = "";
            return;
        }

        const fileName = file.name;
        const sizeLabel = formatFileSize(file.size);
        setResult(null);
        setActiveMismatch(null);
        setErrorMsg(null);

        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string") {
                setUploadedFile({
                    dataUrl: reader.result,
                    name: fileName,
                    isPdf,
                    sizeLabel,
                });
            }
        };
        reader.readAsDataURL(file);
    };

    const handleAnalyze = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        soundFx.playClick();
        await runAnalysisRequest(lang, selectedTopic, inputText, uploadedFile);
    };

    const handleSwitchToDetectedDomain = async () => {
        const detected =
            activeMismatch?.detectedDomain || result?.domainMismatch?.detectedDomain;
        if (
            detected === "rental" ||
            detected === "loan" ||
            detected === "scam"
        ) {
            soundFx.playClick();
            setSelectedTopic(detected);
            setBgTopic(detected);
            setIsMismatchPopupOpen(false);
            await runAnalysisRequest(lang, detected, inputText, uploadedFile);
        }
    };

    const handleCopyText = async (key: string, textToCopy: string) => {
        try {
            await navigator.clipboard.writeText(textToCopy);
            setCopiedKey(key);
            window.setTimeout(() => {
                setCopiedKey((prev) => (prev === key ? null : prev));
            }, 1800);
        } catch {
            // ignore clipboard errors
        }
    };

    const handleCopyAllPopup = async () => {
        if (!result?.legalPopup) return;
        const lp = result.legalPopup;
        const sections = [
            `${t.popupTitle} (${selectedTopic.toUpperCase()})`,
            "",
            `${t.applicableLawsTitle}:`,
            ...lp.applicableLaws.map((x) => `- ${x}`),
            "",
            `${t.userRightsTitle}:`,
            ...lp.userRights.map((x) => `- ${x}`),
            "",
            `${t.howToDefendTitle}:`,
            ...lp.howToDefend.map((x) => `- ${x}`),
            "",
            `${t.violatedLawsTitle}:`,
            ...lp.violatedLaws.map((x) => `- ${x}`),
            "",
            t.aiDisclaimer,
        ].join("\n");

        try {
            await navigator.clipboard.writeText(sections);
            setCopiedAllPopup(true);
            window.setTimeout(() => {
                setCopiedAllPopup(false);
            }, 1800);
        } catch {
            // ignore clipboard errors
        }
    };

    const handlePrintReport = () => {
        soundFx.playClick();
        window.print();
    };

    const handleReset = () => {
        soundFx.playClick();
        setInputText("");
        clearUploadedFile();
        setResult(null);
        setActiveMismatch(null);
        setErrorMsg(null);
        setCopiedAllPopup(false);
        setIsLegalPopupOpen(false);
        setIsMismatchPopupOpen(false);
        setBgTopic(selectedTopic);
    };

    const score = result?.riskScore ?? 0;
    const activeBreakdown = result?.riskBreakdown;
    const isWarningState = score >= 40 || (result?.redFlags?.length ?? 0) > 0;
    const recommendationsList =
        result?.recommendations && result.recommendations.length > 0
            ? result.recommendations
            : result?.actionSteps ?? [];

    const flagObjects: RedFlag[] = (result?.redFlags ?? []).map((f) =>
        typeof f === "string" ? { title: f, reason: f } : f
    );
    const replyDraftText = result
        ? generateReplyDraft(
            result.verdict || (isWarningState ? t.warningVerdict : t.safeVerdict),
            flagObjects,
            lang as Language
        )
        : "";

    const breakdownBars: Array<{
        label: string;
        value: number;
        barClass: string;
    }> = activeBreakdown
        ? [
            {
                label: t.financialTrap,
                value: activeBreakdown.financialTrap,
                barClass: "from-amber-500 to-rose-500",
            },
            {
                label: t.unfairTerms,
                value: activeBreakdown.unfairTerms,
                barClass: "from-orange-400 to-amber-500",
            },
            {
                label: t.scamPressure,
                value: activeBreakdown.privacyOrScamPressure,
                barClass: "from-rose-400 to-fuchsia-500",
            },
            {
                label: t.clarityScore,
                value: activeBreakdown.clarityAndVerifiability,
                barClass: "from-emerald-400 to-cyan-400",
            },
        ]
        : [];

    const currentMismatch = activeMismatch || result?.domainMismatch;

    return (
        <main className="relative mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center px-4 py-8 sm:px-6">
            <style>{`
        @keyframes shieldVibrationRing {
          0% {
            transform: scale(0.92);
            opacity: 0.9;
          }
          65% {
            opacity: 0.35;
          }
          100% {
            transform: scale(1.62);
            opacity: 0;
          }
        }
        @keyframes shieldBorderJitter {
          0%, 100% {
            transform: translate(0, 0) rotate(0deg);
          }
          20% {
            transform: translate(-1.5px, 1px) rotate(-0.8deg);
          }
          40% {
            transform: translate(1.5px, -1px) rotate(0.8deg);
          }
          60% {
            transform: translate(-1px, -1.5px) rotate(-0.5deg);
          }
          80% {
            transform: translate(1px, 1.5px) rotate(0.5deg);
          }
        }
        .shield-vibrate-body {
          animation: shieldBorderJitter 0.28s linear infinite;
        }
        .shield-ring-1 {
          animation: shieldVibrationRing 1.15s cubic-bezier(0.16, 1, 0.3, 1) infinite;
        }
        .shield-ring-2 {
          animation: shieldVibrationRing 1.15s cubic-bezier(0.16, 1, 0.3, 1) 0.38s infinite;
        }
        .shield-ring-3 {
          animation: shieldVibrationRing 1.15s cubic-bezier(0.16, 1, 0.3, 1) 0.76s infinite;
        }
      `}</style>

            {showStartupShield && (
                <div
                    onClick={() => setShowStartupShield(false)}
                    className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-slate-950/90 backdrop-blur-md transition-opacity duration-300"
                    role="status"
                    aria-live="polite"
                >
                    <div className="relative flex items-center justify-center">
                        <span className="shield-ring-1 pointer-events-none absolute h-28 w-28 rounded-full border-2 border-cyan-400/75 shadow-[0_0_24px_rgba(34,211,238,0.45)]" />
                        <span className="shield-ring-2 pointer-events-none absolute h-28 w-28 rounded-full border border-sky-400/60" />
                        <span className="shield-ring-3 pointer-events-none absolute h-28 w-28 rounded-full border border-emerald-400/50" />

                        <div className="shield-vibrate-body relative flex h-24 w-24 items-center justify-center rounded-3xl border-2 border-cyan-300/80 bg-gradient-to-br from-cyan-400/25 via-blue-500/20 to-slate-900 shadow-[0_0_35px_rgba(34,211,238,0.45)]">
                            <Shield className="h-12 w-12 text-cyan-300 drop-shadow-[0_0_12px_rgba(34,211,238,0.85)]" />
                        </div>
                    </div>

                    <div className="mt-7 text-center">
                        <div className="text-lg font-extrabold tracking-wide text-white">
                            KavachDoc AI
                        </div>
                        <p className="mt-1 text-xs font-medium text-cyan-200/90">
                            {t.splashLabel}
                        </p>
                    </div>
                </div>
            )}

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
                    {isUpdatingLang && (
                        <span className="rounded-lg border border-cyan-400/30 bg-cyan-500/15 px-2.5 py-1 text-xs font-medium text-cyan-200">
              {t.updatingLang}
            </span>
                    )}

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
                                    onClick={() => handleLanguageChange(code)}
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

                <form ref={formRef} onSubmit={handleAnalyze} className="space-y-4">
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
                            onChange={(e) => {
                                setInputText(e.target.value);
                                setActiveMismatch(null);
                            }}
                            rows={5}
                            placeholder={t.placeholder}
                            className="w-full resize-y bg-transparent text-sm leading-relaxed text-slate-100 placeholder-slate-400 focus:outline-none sm:text-base"
                        />

                        {uploadedFile && (
                            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-2.5">
                                <div className="flex items-center gap-3 overflow-hidden">
                                    {uploadedFile.isPdf ? (
                                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-rose-400/35 bg-rose-500/20 text-xs font-extrabold text-rose-200">
                                            PDF
                                        </div>
                                    ) : (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={uploadedFile.dataUrl}
                                            alt={uploadedFile.name || "Uploaded preview"}
                                            className="h-12 w-12 shrink-0 rounded-lg object-cover"
                                        />
                                    )}
                                    <div className="min-w-0">
                                        <div className="truncate text-xs font-medium text-slate-200">
                                            {uploadedFile.name || "Uploaded file"}
                                        </div>
                                        <div className="text-[11px] text-slate-400">
                                            {uploadedFile.isPdf ? "PDF Document" : "Image"} •{" "}
                                            {uploadedFile.sizeLabel}
                                        </div>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        soundFx.playClick();
                                        clearUploadedFile();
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
                            accept="image/*,application/pdf,.pdf"
                            onChange={handleFileChange}
                            className="hidden"
                        />

                        <button
                            type="button"
                            onClick={() => {
                                soundFx.playClick();
                                fileInputRef.current?.click();
                            }}
                            className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-slate-100 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/50 hover:bg-white/10 active:scale-[0.98] sm:col-span-4"
                        >
                            <Upload className="h-4 w-4 text-cyan-300" />
                            <span>{t.uploadBtn}</span>
                        </button>

                        <button
                            type="submit"
                            disabled={isAnalyzing}
                            className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/25 transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-8"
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

                        {QUICK_SCENARIOS[selectedTopic].map((sc) => (
                            <button
                                key={sc.label}
                                type="button"
                                onClick={() => handleQuickScenarioClick(sc.text)}
                                className="rounded-xl border border-cyan-400/20 bg-cyan-950/25 px-3 py-1.5 text-xs font-medium text-cyan-200 transition-all duration-200 hover:border-cyan-400/45 hover:bg-cyan-900/35 active:scale-[0.98]"
                            >
                                + {sc.label}
                            </button>
                        ))}
                    </div>
                </form>

                {errorMsg && (
                    <div className="animate-card-reveal mt-4 flex items-center justify-between gap-3 rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-xs font-medium text-rose-200 sm:text-sm">
                        <div className="flex items-center gap-2.5">
                            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
                            <span>{errorMsg}</span>
                        </div>
                        {currentMismatch?.isMismatch && (
                            <button
                                type="button"
                                onClick={() => setIsMismatchPopupOpen(true)}
                                className="shrink-0 rounded-lg bg-rose-400 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-rose-300"
                            >
                                {t.wrongOptionTitle}
                            </button>
                        )}
                    </div>
                )}

                {currentMismatch?.isMismatch && (
                    <div className="animate-card-reveal mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-rose-400/60 bg-rose-950/60 px-4 py-3.5 text-xs text-rose-100 sm:text-sm">
                        <div className="flex items-start gap-2.5">
                            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
                            <div>
                                <div className="font-bold text-rose-200">
                                    {t.wrongOptionTitle}:{" "}
                                    {currentMismatch.selectedTopic.toUpperCase()} →{" "}
                                    {currentMismatch.detectedDomain.toUpperCase()}
                                </div>
                                <p className="mt-0.5 text-rose-100/90">
                                    {currentMismatch.message}
                                </p>
                            </div>
                        </div>

                        {(currentMismatch.detectedDomain === "rental" ||
                            currentMismatch.detectedDomain === "loan" ||
                            currentMismatch.detectedDomain === "scam") && (
                            <button
                                type="button"
                                onClick={() => void handleSwitchToDetectedDomain()}
                                className="flex items-center gap-1.5 rounded-xl bg-rose-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-rose-300"
                            >
                                <ArrowRightLeft className="h-3.5 w-3.5" />
                                <span>{t.switchDomainBtn}</span>
                            </button>
                        )}
                    </div>
                )}

                {result && (
                    <div
                        key={`${selectedTopic}-${analysisVersion}`}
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
                                        {t.resultTitle} ({selectedTopic.toUpperCase()})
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

                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handlePrintReport}
                                    className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                                >
                                    <Printer className="h-3.5 w-3.5 text-cyan-300" />
                                    <span>{t.printBtn}</span>
                                </button>

                                {result.legalPopup && (
                                    <button
                                        type="button"
                                        onClick={() => setIsLegalPopupOpen(true)}
                                        className="flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
                                    >
                                        <Scale className="h-3.5 w-3.5" />
                                        <span>{t.openPopupBtn}</span>
                                    </button>
                                )}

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
                            <p className="mb-5 text-sm leading-relaxed text-slate-200">
                                {result.summary}
                            </p>
                        )}

                        {replyDraftText && (
                            <div className="mb-5 rounded-2xl border border-cyan-400/25 bg-slate-950/60 p-4">
                                <div className="mb-2 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                                        <Mail className="h-3.5 w-3.5" />
                                        <span>{t.replyDraftTitle}</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleCopyText("reply-draft", replyDraftText)}
                                        className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-white/10"
                                    >
                                        {copiedKey === "reply-draft" ? (
                                            <>
                                                <Check className="h-3 w-3 text-emerald-300" />
                                                <span>{t.copiedBtn}</span>
                                            </>
                                        ) : (
                                            <>
                                                <Copy className="h-3 w-3 text-cyan-300" />
                                                <span>{t.copyBtn}</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-200 sm:text-sm">
                  {replyDraftText}
                </pre>
                            </div>
                        )}

                        {breakdownBars.length > 0 && (
                            <div className="mb-5 rounded-2xl border border-white/10 bg-slate-950/50 p-4">
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                                        {t.breakdownTitle}
                                    </h3>
                                    {result.severityCounts && (
                                        <div className="flex items-center gap-2 text-[11px]">
                      <span className="rounded-md bg-rose-500/20 px-2 py-0.5 font-semibold text-rose-200">
                        High: {result.severityCounts.high}
                      </span>
                                            <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-200">
                        Med: {result.severityCounts.medium}
                      </span>
                                            <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 font-semibold text-emerald-200">
                        Low: {result.severityCounts.low}
                      </span>
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-3">
                                    {breakdownBars.map((bar) => (
                                        <div key={bar.label}>
                                            <div className="mb-1 flex justify-between text-xs text-slate-300">
                                                <span>{bar.label}</span>
                                                <span className="font-semibold text-white">
                          {bar.value}%
                        </span>
                                            </div>
                                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                                                <div
                                                    className={`h-full rounded-full bg-gradient-to-r ${bar.barClass} transition-all duration-500`}
                                                    style={{ width: `${bar.value}%` }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {result.riskyLines && result.riskyLines.length > 0 && (
                            <div className="mb-5 space-y-2.5">
                                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                                    {t.riskyLinesTitle}
                                </h3>
                                <div className="space-y-2.5">
                                    {result.riskyLines.map((line, idx) => (
                                        <div
                                            key={line.id || idx}
                                            className="rounded-xl border border-amber-400/25 bg-slate-950/60 p-3.5 text-xs text-slate-100 sm:text-sm"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <p className="font-mono text-xs text-rose-200 sm:text-sm">
                                                    &ldquo;{line.exactLine}&rdquo;
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleCopyText(`line-${idx}`, line.howToRefine)
                                                    }
                                                    className="flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-200 hover:bg-white/10"
                                                >
                                                    {copiedKey === `line-${idx}` ? (
                                                        <>
                                                            <Check className="h-3 w-3 text-emerald-300" />
                                                            <span>{t.copiedBtn}</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Copy className="h-3 w-3 text-cyan-300" />
                                                            <span>{t.copyBtn}</span>
                                                        </>
                                                    )}
                                                </button>
                                            </div>
                                            <p className="mt-1.5 text-xs text-slate-300">
                                                {line.issue}
                                            </p>
                                            <div className="mt-2 rounded-lg border border-emerald-400/25 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-200">
                                                <span className="font-semibold">{t.refineLabel}: </span>
                                                {line.howToRefine}
                                            </div>
                                            {line.indianLaw && (
                                                <div className="mt-1.5 rounded-lg border border-cyan-400/20 bg-cyan-950/25 px-3 py-1.5 text-[11px] text-cyan-200">
                          <span className="font-semibold">
                            {t.indianLawLabel}:{" "}
                          </span>
                                                    {line.indianLaw}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {result.redFlags && result.redFlags.length > 0 && (
                            <div className="mb-5 space-y-2">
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
                                        const refineTip =
                                            typeof flag === "object" && flag !== null
                                                ? flag.howToRefine
                                                : undefined;
                                        const lawRef =
                                            typeof flag === "object" && flag !== null
                                                ? flag.indianLaw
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
                                                {refineTip && (
                                                    <div className="mt-1.5 text-xs text-emerald-200">
                            <span className="font-semibold">
                              {t.refineLabel}:{" "}
                            </span>
                                                        {refineTip}
                                                    </div>
                                                )}
                                                {lawRef && (
                                                    <div className="mt-1 text-[11px] text-cyan-200">
                            <span className="font-semibold">
                              {t.indianLawLabel}:{" "}
                            </span>
                                                        {lawRef}
                                                    </div>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        )}

                        {recommendationsList.length > 0 && (
                            <div className="mb-4 space-y-2">
                                <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                                    Recommended Next Steps
                                </h3>
                                <ul className="space-y-1.5">
                                    {recommendationsList.map((rec, idx) => (
                                        <li
                                            key={idx}
                                            className="rounded-xl border border-white/10 bg-slate-950/45 px-3.5 py-2 text-xs text-slate-200 sm:text-sm"
                                        >
                                            {rec}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/10 bg-slate-950/55 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-300 sm:text-xs">
                            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                            <span>{t.aiDisclaimer}</span>
                        </div>
                    </div>
                )}
            </section>

            {isMismatchPopupOpen && currentMismatch?.isMismatch && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
                    role="dialog"
                    aria-modal="true"
                    aria-label={t.wrongOptionTitle}
                    onClick={() => setIsMismatchPopupOpen(false)}
                >
                    <div
                        className="w-full max-w-lg rounded-3xl border-2 border-rose-400/55 bg-slate-900 p-5 text-slate-100 shadow-2xl sm:p-6"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
                            <div className="flex items-start gap-3">
                                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/20 text-rose-300">
                                    <ShieldAlert className="h-5 w-5" />
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-rose-200 sm:text-lg">
                                        {t.wrongOptionTitle}
                                    </h2>
                                    <p className="mt-0.5 text-xs text-slate-300">
                                        {currentMismatch.message || t.wrongOptionError}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsMismatchPopupOpen(false)}
                                className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
                                aria-label="Close"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:text-sm">
                            <div className="rounded-2xl border border-rose-400/30 bg-rose-950/30 p-3">
                                <div className="text-[11px] text-rose-300">
                                    {t.selectedLabel}
                                </div>
                                <div className="mt-0.5 font-bold uppercase text-white">
                                    {currentMismatch.selectedTopic}
                                </div>
                            </div>
                            <div className="rounded-2xl border border-cyan-400/30 bg-cyan-950/30 p-3">
                                <div className="text-[11px] text-cyan-300">
                                    {t.detectedLabel}
                                </div>
                                <div className="mt-0.5 font-bold uppercase text-cyan-200">
                                    {currentMismatch.detectedDomain}
                                </div>
                            </div>
                        </div>

                        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsMismatchPopupOpen(false);
                                    if (result?.legalPopup) setIsLegalPopupOpen(true);
                                }}
                                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10 sm:text-sm"
                            >
                                {t.keepCurrentBtn}
                            </button>

                            {(currentMismatch.detectedDomain === "rental" ||
                                currentMismatch.detectedDomain === "loan" ||
                                currentMismatch.detectedDomain === "scam") && (
                                <button
                                    type="button"
                                    onClick={() => void handleSwitchToDetectedDomain()}
                                    className="flex items-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-300 sm:text-sm"
                                >
                                    <ArrowRightLeft className="h-4 w-4" />
                                    <span>{t.switchDomainBtn}</span>
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {isLegalPopupOpen && result?.legalPopup && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
                    role="dialog"
                    aria-modal="true"
                    aria-label={t.popupTitle}
                    onClick={() => setIsLegalPopupOpen(false)}
                >
                    <div
                        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-cyan-400/35 bg-slate-900 p-5 text-slate-100 shadow-2xl sm:p-6"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="mb-4 flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
                            <div className="flex items-start gap-3">
                                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-400/20 text-cyan-300">
                                    <Scale className="h-5 w-5" />
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-white sm:text-lg">
                                        {t.popupTitle}
                                    </h2>
                                    <p className="mt-0.5 text-xs text-slate-300">
                                        {t.popupSubtitle}
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                {replyDraftText && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            handleCopyText("popup-reply", replyDraftText)
                                        }
                                        className="flex items-center gap-1 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
                                    >
                                        {copiedKey === "popup-reply" ? (
                                            <>
                                                <Check className="h-3.5 w-3.5 text-emerald-300" />
                                                <span>{t.copiedReplyBtn}</span>
                                            </>
                                        ) : (
                                            <>
                                                <Mail className="h-3.5 w-3.5 text-emerald-300" />
                                                <span>{t.copyReplyBtn}</span>
                                            </>
                                        )}
                                    </button>
                                )}

                                <button
                                    type="button"
                                    onClick={() => void handleCopyAllPopup()}
                                    className="flex items-center gap-1 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
                                >
                                    {copiedAllPopup ? (
                                        <>
                                            <Check className="h-3.5 w-3.5 text-emerald-300" />
                                            <span>{t.copiedAllBtn}</span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="h-3.5 w-3.5 text-cyan-300" />
                                            <span>{t.copyAllBtn}</span>
                                        </>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setIsLegalPopupOpen(false)}
                                    className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
                                    aria-label="Close"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                        </div>

                        <div className="space-y-4 text-xs sm:text-sm">
                            <div className="rounded-2xl border border-cyan-400/25 bg-cyan-950/25 p-3.5">
                                <div className="mb-1.5 flex items-center gap-2 font-bold text-cyan-300">
                                    <Gavel className="h-4 w-4" />
                                    <span>{t.applicableLawsTitle}</span>
                                </div>
                                <ul className="list-inside list-disc space-y-1 text-cyan-100">
                                    {result.legalPopup.applicableLaws.map((law, idx) => (
                                        <li key={idx}>{law}</li>
                                    ))}
                                </ul>
                            </div>

                            <div className="rounded-2xl border border-emerald-400/25 bg-emerald-950/25 p-3.5">
                                <div className="mb-1.5 flex items-center gap-2 font-bold text-emerald-300">
                                    <ShieldCheck className="h-4 w-4" />
                                    <span>{t.userRightsTitle}</span>
                                </div>
                                <ul className="list-inside list-disc space-y-1 text-emerald-100">
                                    {result.legalPopup.userRights.map((right, idx) => (
                                        <li key={idx}>{right}</li>
                                    ))}
                                </ul>
                            </div>

                            <div className="rounded-2xl border border-amber-400/25 bg-amber-950/25 p-3.5">
                                <div className="mb-1.5 flex items-center gap-2 font-bold text-amber-300">
                                    <Shield className="h-4 w-4" />
                                    <span>{t.howToDefendTitle}</span>
                                </div>
                                <ul className="list-inside list-disc space-y-1 text-amber-100">
                                    {result.legalPopup.howToDefend.map((step, idx) => (
                                        <li key={idx}>{step}</li>
                                    ))}
                                </ul>
                            </div>

                            <div className="rounded-2xl border border-rose-400/25 bg-rose-950/25 p-3.5">
                                <div className="mb-1.5 flex items-center gap-2 font-bold text-rose-300">
                                    <AlertTriangle className="h-4 w-4" />
                                    <span>{t.violatedLawsTitle}</span>
                                </div>
                                <ul className="list-inside list-disc space-y-1 text-rose-100">
                                    {result.legalPopup.violatedLaws.map((item, idx) => (
                                        <li key={idx}>{item}</li>
                                    ))}
                                </ul>
                            </div>
                        </div>

                        <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-300">
                            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                            <span>{t.aiDisclaimer}</span>
                        </div>

                        <div className="mt-5 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setIsLegalPopupOpen(false)}
                                className="rounded-xl bg-cyan-400 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-cyan-300 sm:text-sm"
                            >
                                {t.closePopupBtn}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
}