import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";

const inter = Inter({
    subsets: ["latin"],
    variable: "--font-inter",
});

const notoDevanagari = Noto_Sans_Devanagari({
    subsets: ["devanagari", "latin"],
    weight: ["400", "500", "600", "700"],
    variable: "--font-noto-devanagari",
});

export const metadata: Metadata = {
    title: "KavachDoc AI — Indian Consumer Protection Shield",
    description:
        "Analyze rental agreements, instant loans, and scam messages in English, Hindi, and Marathi.",
};

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    themeColor: "#020617",
};

export default function RootLayout({
                                       children,
                                   }: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" className={`${inter.variable} ${notoDevanagari.variable}`}>
        <body
            className={`${notoDevanagari.className} ${inter.className} min-h-screen overflow-x-hidden bg-slate-950 text-slate-100 antialiased`}
        >
        {children}
        </body>
        </html>
    );
}