import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { brandConfig } from "@/config/brand";
import { AppProviders } from "@/components/layout/providers";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(brandConfig.appUrl),
  title: {
    default: `${brandConfig.fullTitle} | ${brandConfig.ownerName}`,
    template: `%s | ${brandConfig.appName}`,
  },
  description:
    "Analyze your production LLM API spend across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Groq Llama. Identify safe model downgrades, prompt caching, batching, and routing savings.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-white text-[#0b1526] antialiased">
        <AppProviders>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </AppProviders>
      </body>
    </html>
  );
}
