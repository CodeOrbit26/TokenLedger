import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { brandConfig } from "@/config/brand";
import { AppProviders } from "@/components/layout/providers";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(brandConfig.appUrl),
  title: {
    default: `${brandConfig.fullTitle} | ${brandConfig.ownerName}`,
    template: `%s | ${brandConfig.appName}`,
  },
  description:
    "Compare published LLM token rates across 9 providers and calculate deterministic savings with no double-counting.",
};

// Default to clean light theme unless user explicitly selected 'dark'
const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('tokenledger_theme');var r=document.documentElement;if(t==='dark'){r.classList.remove('light');r.classList.add('dark');}else{r.classList.remove('dark');r.classList.add('light');}}catch(e){}})();`;

// Progressive-enhancement guard: only hide below-the-fold [data-reveal] nodes when JS runs
// and motion is allowed; automatically disarms if React hydration fails within 2 seconds.
const REVEAL_INIT_SCRIPT = `(function(){try{if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;var r=document.documentElement;r.classList.add('tl-reveal-armed');window.setTimeout(function(){if(!r.hasAttribute('data-reveal-hydrated'))r.classList.remove('tl-reveal-armed');},2000);}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`light ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: REVEAL_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] antialiased">
        <AppProviders>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </AppProviders>
      </body>
    </html>
  );
}
