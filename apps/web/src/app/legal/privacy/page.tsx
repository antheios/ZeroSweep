import { LegalHero } from "@/components/LegalHero";

/**
 * Privacy Policy — the operating organization's published document for this
 * deployment, written from the product's actual behavior. Plain
 * language on purpose. Not legal advice.
 */
export default function Page() {
  return (
    <>
      <LegalHero title="Privacy" intro="What this deployment collects, why, and what it never does with your data. Your targets, findings and reports remain yours." active="/legal/privacy" /><div className="legal-doc">
      <section>
        <div className="divide-y divide-[#e8eaec] border-t border-[#e8eaec] text-sm leading-relaxed text-[#5d5f60]">
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">What we collect — account data</h3>
            <p>Your name, email address, and a bcrypt-hashed password (passwords are never stored or logged in plain text), plus your organizations, workspaces, and membership roles.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">What we collect — assessment data</h3>
            <p>The targets you register, ownership-verification details, scope definitions, scan configurations, findings, evidence artifacts, and reports you generate with the service.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">What we collect — security and operations data</h3>
            <p>Sign-in events and IP addresses (used for login protection and abuse prevention), an audit trail of significant actions inside your organization, and aggregated operational metrics such as request counts.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">How we use it</h3>
            <p>Only to operate and secure the service for you: running your assessments, enforcing the authorization policy, protecting accounts, preventing abuse, and supporting you. We do not sell personal data, and we do not use it for advertising.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">AI processing</h3>
            <p>When you use the copilot, normalized finding data is first passed through automated secret redaction — detected credentials and tokens are stripped — and only then sent to the configured AI provider to generate the answer. Account passwords and API keys are never sent. Provider details are available to account holders on request.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">Tracking</h3>
            <p>This deployment runs no advertising trackers, no third-party analytics, and no session-replay tools. Your sign-in token is kept only in page memory while you use the console — it is never written to local storage — and your session is maintained with a secure, HttpOnly cookie that the server can revoke at any time.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">Cookies</h3>
            <p>ZeroSweep sets essential cookies only. <span className="font-mono">zerosweep_session</span> keeps you signed in (7 days, HttpOnly, Secure). <span className="font-mono">zs_v</span> and <span className="font-mono">zs_a</span> remember your sign-in state for 1 minute so pages load directly. <span className="font-mono">zs_consent</span> remembers your cookie choice for 1 year. There are no tracking, advertising, or analytics cookies, so these essential cookies stay whichever option you pick in the cookie banner — the banner records your choice and explains each cookie. You can clear cookies anytime in your browser settings; clearing them signs you out.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">Free scan</h3>
            <p>The public free scan needs no account. It processes the domain you submit and your IP address (for rate limiting and abuse prevention) and shows results on the page. Free-scan results are not tied to any account.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">Storage and security</h3>
            <p>Data is stored with our hosting, database, and storage providers, over encrypted connections. Provider details are available to account holders on request. Report artifacts live in private object storage that is not publicly readable. Access inside the platform is controlled by accounts, roles, and tenant isolation between organizations.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">Retention and your rights</h3>
            <p>Your data is kept while your account is active. You can review and correct your profile in Settings, and you may ask us at any time to export or delete your account and its data — contact us and we will action it. Deleting your account removes your organization's data except records we must keep for security or legal reasons.</p>
          </section>
          <section className="py-5">
            <h3 className="mb-1.5 text-[15px] font-semibold text-[#131416]">Who this is for</h3>
            <p>ZeroSweep is a professional security tool and is not directed at children under 18.</p>
          </section>
          <p className="border-t border-[#e8eaec] pt-4 text-xs text-[#8E8E9A]">
            Last updated 14 December 2026 · Operator contact: forapikeyonly2008@gmail.com · These documents describe this hosted deployment and are not legal advice.
          </p>
        </div>
      </section>
    </div>
    </>
  );
}
