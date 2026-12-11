"use client";

import React, { useState } from "react";
import {
  SAMPLE_CASES,
  type AnalysisResult,
  type Language,
} from "@/lib/samples";

export default function KavachDocsPage() {
  const [inputText, setInputText] = useState<string>(
      SAMPLE_CASES[0].sampleText
  );
  const [language, setLanguage] = useState<Language>("hi");
  const [provider, setProvider] = useState<
      "auto" | "gemini" | "groq" | "adaption"
  >("auto");
  const [result, setResult] = useState<AnalysisResult | null>(
      SAMPLE_CASES[0].result
  );
  const [providerUsed, setProviderUsed] = useState<string>("sample");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  function loadSample(index: number) {
    const sample = SAMPLE_CASES[index];
    if (!sample) return;
    setInputText(sample.sampleText);
    setResult(sample.result);
    setProviderUsed("sample");
    setError(null);
  }

  async function handleAnalyze(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) {
      setError("Koi agreement, notice, ya message text daalo pehle.");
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
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Analysis failed");
      }

      setResult(data.result);
      setProviderUsed(data.providerUsed || provider);
    } catch (err) {
      setError((err as Error).message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleCopyDraft() {
    if (!result?.counterDraft) return;
    try {
      await navigator.clipboard.writeText(result.counterDraft);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const verdictBadgeClass =
      result?.verdict === "High Risk / Likely Scam"
          ? "bg-red-100 text-red-800 border-red-300"
          : result?.verdict === "Negotiate / Clarify"
              ? "bg-amber-100 text-amber-800 border-amber-300"
              : "bg-emerald-100 text-emerald-800 border-emerald-300";

  return (
      <main className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Header */}
          <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-800 pb-5">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
                KavachDocs
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Vernacular Clause &amp; Scam Decoder for Indian Agreements, Notices &amp; Messages
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                  aria-label="Language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
              >
                <option value="hi">Hindi / Hinglish</option>
                <option value="mr">Marathi</option>
                <option value="en">English</option>
              </select>

              <select
                  aria-label="AI Provider"
                  value={provider}
                  onChange={(e) =>
                      setProvider(
                          e.target.value as "auto" | "gemini" | "groq" | "adaption"
                      )
                  }
                  className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100"
              >
                <option value="auto">Engine: Auto (Gemini → Groq → Adaption)</option>
                <option value="gemini">Gemini</option>
                <option value="groq">Groq</option>
                <option value="adaption">Adaption AI</option>
              </select>
            </div>
          </header>

          {/* Sample Preset Buttons */}
          <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-wider text-slate-400 mr-1">
            Quick Samples:
          </span>
            {SAMPLE_CASES.map((item, idx) => (
                <button
                    key={item.id}
                    type="button"
                    onClick={() => loadSample(idx)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 transition cursor-pointer"
                >
                  {item.title}
                </button>
            ))}
          </div>

          {/* Main Two-Column Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Input Panel */}
            <form
                onSubmit={handleAnalyze}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <label
                    htmlFor="doc-input"
                    className="text-sm font-semibold text-slate-200"
                >
                  Paste Agreement, Clause, Notice, or Suspicious Message
                </label>
                <span className="text-xs text-slate-400">
                {inputText.length} chars
              </span>
              </div>

              <textarea
                  id="doc-input"
                  rows={11}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Yahan rental agreement, loan/job offer, ya suspicious message paste karo..."
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:outline-none p-3.5 text-sm text-slate-100 leading-relaxed"
              />

              {error && (
                  <div className="rounded-lg bg-red-950/60 border border-red-800 px-3.5 py-2.5 text-xs text-red-200">
                    {error}
                  </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                    type="button"
                    onClick={() => {
                      setInputText("");
                      setResult(null);
                      setError(null);
                    }}
                    className="px-4 py-2.5 rounded-xl text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
                >
                  Clear
                </button>

                <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 px-5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition cursor-pointer"
                >
                  {loading ? "Analyzing..." : "Analyze Risk & Clauses"}
                </button>
              </div>
            </form>

            {/* Output Panel */}
            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5">
              {!result ? (
                  <div className="h-full min-h-[300px] flex items-center justify-center text-sm text-slate-400 text-center px-4">
                    Koi sample choose karo ya apna text daalkar &ldquo;Analyze Risk &amp; Clauses&rdquo; dabao.
                  </div>
              ) : (
                  <>
                    {/* Verdict & Risk Score */}
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                      <div>
                        <p className="text-xs uppercase tracking-wider text-slate-400">
                          {result.docType} • Engine: {providerUsed}
                        </p>
                        <div className="mt-2 flex items-center gap-2.5">
                      <span
                          className={`inline-block px-3 py-1 rounded-full text-xs font-semibold border ${verdictBadgeClass}`}
                      >
                        {result.verdict}
                      </span>
                          <span className="text-sm font-bold text-white">
                        Risk Score: {result.riskScore}/100
                      </span>
                        </div>
                      </div>
                    </div>

                    {/* Summary */}
                    <div className="space-y-1.5">
                      <h2 className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                        Plain Summary ({language.toUpperCase()})
                      </h2>
                      <p className="text-sm text-slate-200 leading-relaxed">
                        {result.summary[language] || result.summary.en}
                      </p>
                    </div>

                    {/* Red Flags */}
                    {result.redFlags.length > 0 && (
                        <div className="space-y-2.5">
                          <h2 className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                            Red Flags Detected
                          </h2>
                          <div className="space-y-2">
                            {result.redFlags.map((flag, i) => (
                                <div
                                    key={i}
                                    className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-1"
                                >
                                  <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-mono text-rose-300">
                              &ldquo;{flag.quote}&rdquo;
                            </span>
                                    <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                              {flag.severity}
                            </span>
                                  </div>
                                  <p className="text-xs text-slate-300 leading-relaxed">
                                    {flag.issue}
                                  </p>
                                </div>
                            ))}
                          </div>
                        </div>
                    )}

                    {/* Action Steps */}
                    <div className="space-y-2">
                      <h2 className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                        Recommended Actions
                      </h2>
                      <ul className="list-disc list-inside space-y-1.5 text-sm text-slate-200">
                        {result.actionSteps.map((step, i) => (
                            <li key={i} className="leading-relaxed">
                              {step}
                            </li>
                        ))}
                      </ul>
                    </div>

                    {/* Counter Draft */}
                    <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                      Ready-to-Send Reply / Negotiation Draft
                    </span>
                        <button
                            type="button"
                            onClick={handleCopyDraft}
                            className="text-xs px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                        >
                          {copied ? "Copied!" : "Copy"}
                        </button>
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {result.counterDraft}
                      </p>
                    </div>

                    {/* Disclaimer */}
                    <p className="text-[11px] text-slate-400 border-t border-slate-800 pt-3">
                      {result.disclaimer}
                    </p>
                  </>
              )}
            </section>
          </div>
        </div>
      </main>
  );
}