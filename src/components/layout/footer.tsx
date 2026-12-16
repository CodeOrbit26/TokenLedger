import Link from "next/link";
import { Layers } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { PRICING_SNAPSHOT_DATE } from "@/lib/catalog/pricing";
import { DEMO_REPORT_ID } from "@/lib/reports/sample-workloads";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50/70">
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0b1526] text-white">
                <Layers className="h-3.5 w-3.5 text-[#2dd4bf]" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold text-[#0b1526]">
                {brandConfig.fullTitle}
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm text-slate-600 leading-relaxed">
              Deterministic LLM token spend modeling across OpenAI, Anthropic,
              Google Gemini, Mistral, DeepSeek, and Groq open-weight Llama
              models. Built for {brandConfig.ownerName} committed-capacity
              planning.
            </p>
            <p className="mt-3 font-mono text-xs text-slate-500">
              Pricing snapshot verified: {PRICING_SNAPSHOT_DATE} · Zero login
              required
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Product
            </h4>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li>
                <Link
                  href="/analyze"
                  className="text-slate-600 hover:text-[#0b1526]"
                >
                  Analyze Workload
                </Link>
              </li>
              <li>
                <Link
                  href={`/results/${DEMO_REPORT_ID}`}
                  className="text-slate-600 hover:text-[#0b1526]"
                >
                  Interactive Sample Results
                </Link>
              </li>
              <li>
                <Link
                  href={`/report/${DEMO_REPORT_ID}`}
                  className="text-slate-600 hover:text-[#0b1526]"
                >
                  Public Shareable Report
                </Link>
              </li>
              <li>
                <Link
                  href="/#how-it-works"
                  className="text-slate-600 hover:text-[#0b1526]"
                >
                  How Optimization Works
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Trust &amp; Legal
            </h4>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li>
                <Link
                  href="/privacy"
                  className="text-slate-600 hover:text-[#0b1526]"
                >
                  Privacy &amp; Data Handling
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="text-slate-600 hover:text-[#0b1526]"
                >
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link
                  href="/#faq"
                  className="text-slate-600 hover:text-[#0b1526]"
                >
                  Methodology FAQ
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {brandConfig.ownerName} (
            {brandConfig.appName}). All provider pricing belongs to its
            respective vendor.
          </p>
          <p>
            Deterministic calculation engine · Public reports omit email &amp;
            company identifiers.
          </p>
        </div>
      </div>
    </footer>
  );
}
