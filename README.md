# KavachDoc AI — Indian Consumer Protection Shield

Spot risky clauses, hidden fees, and scam patterns in contracts, loans, and messages—in plain language across **English, Hindi, and Marathi**.

## 🎯 What Problem It Solves
People often sign rental agreements, accept loan terms, or react to urgent messages without spotting hidden traps like unfair deposit deductions, sudden eviction notice periods, hidden charges, or scam/OTP/parcel tricks. Legal language is hard to read, and generic AI tools often miss Indian context or break when a single model/API times out.

## 💡 What KavachDoc AI Does
- **Analyzes Rental, Loan, and Scam inputs** (pasted text, images, or built-in samples).
- **Supports English, Hindi, and Marathi** so users understand risks in their preferred language.
- **Gives a structured breakdown:** Risk score & verdict, detected red flags/clauses, recommended next steps, and a ready-to-use reply draft.
- **Uses resilient multi-provider AI routing** (Groq, Gemini, Adaption AI) with dynamic model discovery and safe fallbacks so live demos stay reliable.

## 🚀 How It Helps Users & Beats Alternatives
- **Actionable, not just chat:** Instead of a long wall of text, you get a clear risk score, specific red flags, next steps, and a reply draft right away.
- **Built for Indian scenarios & regional languages:** Tailored for Rental, Loan, and Scam checks in EN, HI, and MR.
- **High reliability:** Automatically discovers available models and falls back safely instead of crashing with model-not-found or timeout errors.

## 🛠️ Tech Stack
- **Next.js (App Router)**, **React**, **TypeScript**
- **Tailwind CSS** + smooth CSS animations
- **Groq**, **Gemini**, **Adaption AI** APIs with timeout & fallback handling

## ⚙️ Run Locally
1. Create a `.env.local` file in the project root with your API keys (`GROQ_API_KEY`, `GEMINI_API_KEY`, `ADAPTION_API_KEY`).
2. Install dependencies:
   ```bash
   npm install