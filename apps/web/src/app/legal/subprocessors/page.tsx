import { PageHeader } from "@/components/Shell";

/**
 * Subprocessors — the operating organization's published document for this
 * deployment, written from the product's actual behavior. Plain
 * language on purpose. Not legal advice.
 */
export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Legal" title="Subprocessors" body="The providers this hosted deployment actually uses, and what each one touches." />
      <section>
        <div className="divide-y divide-[#e8eaec] border-t border-[#e8eaec] text-sm leading-relaxed text-[#5d5f60]">
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">Oracle Cloud — application hosting</h3>
            <p>Runs the web console, API, AI service, and background worker (Mumbai, India). Processes all service traffic in transit.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">Neon — database</h3>
            <p>Managed PostgreSQL (Singapore) storing account, organization, target, and finding records.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">Supabase — object storage</h3>
            <p>Private storage bucket (United States) for report artifacts and evidence files. Not publicly readable.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">UptimeRobot — availability monitoring</h3>
            <p>Pings the public health endpoints every few minutes. Receives only the service URLs and up/down status — no user data.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">AI provider route — copilot inference</h3>
            <p>Copilot requests are served through the operator's own AI gateway to free-tier model providers. Only redacted, normalized finding data is sent — never account credentials or raw evidence files.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">Scope of this list</h3>
            <p>This list describes the hosted demo deployment. Anyone self-hosting ZeroSweep chooses their own providers, and this page places no obligations on them.</p>
          </section>
          <p className="border-t border-[#e8eaec] pt-4 text-xs text-[#8E8E9A]">
            Last updated 14 December 2026 · Operator contact: forapikeyonly2008@gmail.com · These documents describe this hosted deployment and are not legal advice.
          </p>
        </div>
      </section>
    </div>
  );
}
