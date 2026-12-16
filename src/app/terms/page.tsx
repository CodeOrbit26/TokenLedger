import type { Metadata } from "next";
import { brandConfig } from "@/config/brand";
import { PRICING_SNAPSHOT_DATE } from "@/lib/catalog/pricing";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: `Terms governing the use of ${brandConfig.appName} cost diagnostics and estimates.`,
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <Badge variant="neutral">Legal</Badge>
      <h1 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-[#0b1526]">
        Terms of Service
      </h1>
      <p className="mt-3 text-sm text-slate-600 leading-relaxed">
        By using {brandConfig.fullTitle}, you agree to the following operating
        terms.
      </p>

      <div className="mt-8 space-y-5">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>1. Informational cost estimates</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 leading-relaxed">
            All cost figures use published provider rates verified on{" "}
            {PRICING_SNAPSHOT_DATE} alongside documented operational assumptions
            (such as a 90% cache read ratio and a conservative 30% routing
            split). Actual production invoices depend on live prompt lengths,
            cache TTL hit rates, and vendor pricing changes.
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>2. Quality validation responsibility</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 leading-relaxed">
            Model tier classifications rely on published leaderboards and
            provider documentation. Teams should validate candidate models
            against their internal evaluation suite before cutting over
            production traffic.
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>3. Fair usage &amp; rate limits</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 leading-relaxed">
            Automated scraping or bypassing IP rate limits on the AI intake or
            lead-capture endpoints is prohibited. The AI extraction endpoint is
            capped by a strict daily spending ceiling to maintain free public
            access.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
