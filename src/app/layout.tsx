import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
    title: "KavachDoc AI | Indian Consumer Protection Shield",
    description:
        "AI-powered analysis of rental agreements, loan offers, and scam messages. Marathi, Hindi, English support.",
    viewport: "width=device-width, initial-scale=1, viewport-fit=cover",
    charset: "utf-8",
    icons: {
        icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path fill='%231e40af' d='M12 2L4 5.5v6.2c0 5.2 3.4 9.9 8 11.3 4.6-1.4 8-6.1 8-11.3V5.5L12 2z'/></svg>",
    },
};

export default function RootLayout({
                                       children,
                                   }: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en" suppressHydrationWarning>
        <head>
            {/* Character encoding */}
            <meta charSet="UTF-8" />
            <meta httpEquiv="X-UA-Compatible" content="IE=edge" />

            {/* Devanagari fonts for Marathi/Hindi */}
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

            {/* Devanagari rendering optimization */}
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

          /* Marathi/Hindi text rendering */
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

          /* Ensure textarea respects language font */
          textarea[lang="mr"],
          textarea[lang="hi"],
          input[lang="mr"],
          input[lang="hi"] {
            font-family: var(--font-devanagari) !important;
          }

          /* Improve readability on small screens */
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

            {/* Security headers */}
            <meta
                httpEquiv="Content-Security-Policy"
                content="default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://fonts.googleapis.com https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: https:; font-src 'self' https://fonts.gstatic.com; connect-src 'self' https://api.groq.com https://generativelanguage.googleapis.com https://api.prod.adaptionlabs.ai;"
            />
            <meta name="referrer" content="strict-origin-when-cross-origin" />
        </head>
        <body>{children}</body>
        </html>
    );
}