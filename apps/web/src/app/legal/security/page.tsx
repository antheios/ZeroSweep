import { LegalHero } from "@/components/LegalHero";

/**
 * Security — the operating organization's published document for this
 * deployment, written from the product's actual behavior. Plain
 * language on purpose. Not legal advice.
 */
export default function Page() {
  return (
    <>
      <LegalHero title="Security" intro="How this deployment protects accounts and data, and how to report a problem. Honest security, with no fake claims." active="/legal/security" /><div className="legal-doc">
      <section>
        <div className="divide-y divide-[#e8eaec] border-t border-[#e8eaec] text-sm leading-relaxed text-[#5d5f60]">
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">Account protection</h3>
            <p>Passwords are hashed with bcrypt and never stored in plain text. Sessions use short-lived signed tokens. Sign-in, password-reset, and MFA attempts are rate-limited per account and network address, and registration is rate-capped to prevent automated abuse. Multi-factor authentication (authenticator app) is available in Settings.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">Platform controls</h3>
            <p>Every scan requires a verified target and an approved assessment — there is no way to run a scan against an unverified target through the product. Organizations are tenant-isolated: one organization cannot see another's targets, findings, or reports. Internal surfaces (metrics, administration, AI generation) are authenticated and rate-limited; the AI generation endpoint additionally requires a service key and enforces a hard request cap.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">Honest limits</h3>
            <p>ZeroSweep does not claim PCI DSS, SOC 2, ISO 27001, GDPR, or HIPAA certification, and no page in this section should be read as such a claim.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">Reporting a vulnerability</h3>
            <p>If you find a security problem in this deployment, contact forapikeyonly2008@gmail.com with the details. Please test only against your own account and data, give us a reasonable opportunity to fix the issue before disclosing it publicly, and we will acknowledge your report as quickly as we can.</p>
          </section>
          <p className="border-t border-[#e8eaec] pt-4 text-xs text-[#8E8E9A]">
            Last updated 10 October 2026 · Operator contact: forapikeyonly2008@gmail.com · These documents describe this hosted deployment and are not legal advice.
          </p>
        </div>
      </section>
    </div>
    </>
  );
}
