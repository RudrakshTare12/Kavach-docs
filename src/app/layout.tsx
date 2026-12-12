import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
    title: "KavachDoc AI | Indian Consumer Protection Shield",
    description:
        "AI-powered analysis of rental agreements, loan offers, and scam messages. Marathi, Hindi, English support.",
    viewport: "width=device-width, initial-scale=1, viewport-fit=cover",
};

export default function RootLayout({
                                       children,
                                   }: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en" suppressHydrationWarning>
        <head>
            <meta charSet="UTF-8" />
            <meta httpEquiv="X-UA-Compatible" content="IE=edge" />

            <link rel="preconnect" href="https://fonts.googleapis.com" />
            <link
                rel="preconnect"
                href="https://fonts.gstatic.com"
                crossOrigin="anonymous"
            />
            <link
                href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap"
                rel="stylesheet"
            />

            <style>{`
          :root {
            --font-devanagari: 'Noto Sans Devanagari', 'Noto Sans', sans-serif;
            --font-sans: 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
          }

          * {
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
            box-sizing: border-box;
          }

          html {
            scroll-behavior: smooth;
          }

          body {
            font-family: var(--font-sans);
            line-height: 1.6;
            color: #1f2937;
          }

          [lang="mr"],
          [lang="hi"],
          .marathi,
          .hindi,
          .devanagari {
            font-family: var(--font-devanagari) !important;
            font-size: 1.05em;
            line-height: 1.8;
            letter-spacing: 0.3px;
            word-spacing: 0.1em;
          }

          textarea[lang="mr"],
          textarea[lang="hi"],
          input[lang="mr"],
          input[lang="hi"] {
            font-family: var(--font-devanagari) !important;
          }

          @media (max-width: 640px) {
            [lang="mr"],
            [lang="hi"],
            .marathi,
            .hindi {
              font-size: 1.1em;
              line-height: 1.9;
            }
          }
        `}</style>
        </head>
        <body>{children}</body>
        </html>
    );
}