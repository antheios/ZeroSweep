"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

/**
 * Dark Kanit hero for the four legal pages (Terms, Privacy, Acceptable
 * Use, Security), from the owner's supplied "About Me" layout: gradient
 * heading, scroll-brightening intro text, four decorative corner images
 * (self-hosted copies in /public/legal), gradient pill contact button.
 * The legal document itself renders below, restyled by .legal-doc rules.
 */
const TABS = [
  { href: "/legal/terms", label: "Terms" },
  { href: "/legal/privacy", label: "Privacy" },
  { href: "/legal/acceptable-use", label: "Use Rules" },
  { href: "/legal/security", label: "Security" },
];

export function LegalHero({ title, intro, active }: { title: string; intro: string; active: string }) {
  const introRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = introRef.current;
    if (!el) return;
    const spans = Array.from(el.querySelectorAll("span"));
    const update = () => {
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (window.innerHeight * 0.8 - r.top) / (window.innerHeight * 0.6)));
      spans.forEach((s, i) => {
        s.style.opacity = p >= i / spans.length ? "1" : "0.2";
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <section className="legal-hero">
      <style>{`
        @font-face{font-family:'Kanit';font-style:normal;font-weight:300;font-display:swap;src:url(/legal/fonts/kanit-300.ttf) format('truetype')}@font-face{font-family:'Kanit';font-style:normal;font-weight:500;font-display:swap;src:url(/legal/fonts/kanit-500.ttf) format('truetype')}@font-face{font-family:'Kanit';font-style:normal;font-weight:600;font-display:swap;src:url(/legal/fonts/kanit-600.ttf) format('truetype')}@font-face{font-family:'Kanit';font-style:normal;font-weight:900;font-display:swap;src:url(/legal/fonts/kanit-900.ttf) format('truetype')}
        .legal-hero{position:relative;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:80px 20px;overflow:hidden;background:#0C0C0C;font-family:'Kanit',sans-serif}
        .legal-hero .corner{position:absolute;z-index:0;height:auto;animation:legal-fade .9s cubic-bezier(.25,.1,.25,1) both}
        .legal-hero .tl{top:4%;left:1%;width:120px;animation-delay:.1s}
        .legal-hero .bl{bottom:8%;left:3%;width:100px;animation-delay:.25s}
        .legal-hero .tr{top:4%;right:1%;width:120px;animation-delay:.15s}
        .legal-hero .br{bottom:8%;right:3%;width:130px;animation-delay:.3s}
        @media(min-width:640px){.legal-hero .tl,.legal-hero .tr{width:160px}.legal-hero .bl{width:140px}.legal-hero .br{width:170px}}
        @media(min-width:768px){.legal-hero{padding:80px 40px}.legal-hero .tl{left:4%;width:210px}.legal-hero .tr{right:4%;width:210px}.legal-hero .bl{left:10%;width:180px}.legal-hero .br{right:10%;width:220px}}
        @keyframes legal-fade{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}
        .legal-hero .center{position:relative;z-index:1;max-width:896px;width:100%;display:flex;flex-direction:column;align-items:center;gap:56px}
        .legal-hero h1{font-weight:900;text-transform:uppercase;line-height:.95;letter-spacing:-.02em;text-align:center;font-size:clamp(3rem,12vw,160px);background:linear-gradient(180deg,#646973 0%,#BBCCD7 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:legal-fade .7s both}
        .legal-hero .intro{margin:26px auto 0;font-weight:500;text-align:center;line-height:1.65;max-width:560px;font-size:clamp(1rem,2vw,1.35rem);color:#D7E2EA}
        .legal-hero .intro span{opacity:.2;transition:opacity .2s}
        .legal-hero .btn{display:inline-block;border-radius:999px;padding:12px 32px;color:#fff;font-weight:500;text-transform:uppercase;letter-spacing:.15em;font-size:12px;text-decoration:none;background:linear-gradient(123deg,#18011F 7%,#B600A8 37%,#7621B0 72%,#BE4C00 100%);box-shadow:0 4px 4px rgba(181,1,167,.25),4px 4px 12px #7721B1 inset;outline:2px solid #E3E3E3;outline-offset:-3px;transition:opacity .2s}
        .legal-hero .btn:hover{opacity:.9}.legal-hero .btn:active{opacity:.75}
        @media(min-width:768px){.legal-hero .btn{padding:16px 48px;font-size:16px}}
        .legal-hero .tabs{display:flex;flex-wrap:nowrap;gap:10px;width:100%;max-width:640px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;padding:2px 18px;-webkit-mask-image:linear-gradient(to right,transparent,#000 36px,#000 calc(100% - 36px),transparent);mask-image:linear-gradient(to right,transparent,#000 36px,#000 calc(100% - 36px),transparent)}
        .legal-hero .tabs::-webkit-scrollbar{display:none}
        @media(min-width:768px){.legal-hero .tabs{justify-content:center;overflow-x:visible;-webkit-mask-image:none;mask-image:none;padding:2px}}
        .legal-hero .tabs a{flex:0 0 auto;display:flex;align-items:center;justify-content:center;min-height:42px;min-width:118px;color:#D7E2EA;text-decoration:none;border:1px solid #333;border-radius:999px;padding:8px 10px;font-size:13px;letter-spacing:.12em;text-transform:uppercase;text-align:center;white-space:nowrap}
        .legal-hero .tabs a.on{background:#D7E2EA;color:#0C0C0C;font-weight:600}
        .legal-doc{font-family:'Kanit',sans-serif;max-width:820px;margin:0 auto;padding:10px 20px 90px;background:#0C0C0C}
        .legal-doc section section{border-top:1px solid #26262b;padding:26px 0}
        .legal-doc h3{color:#fff!important;font-size:20px!important;font-weight:600;margin-bottom:8px}
        .legal-doc p{color:#B9C4CE!important;font-size:16px;line-height:1.75;font-weight:300}
        .legal-doc a{color:#D7E2EA;text-decoration:underline}
        .legal-doc .divide-y>*{border-color:#26262b!important}
      `}</style>
      <img className="corner tl" src="/legal/moon.png" alt="" />
      <img className="corner bl" src="/legal/smiley.png" alt="" />
      <img className="corner tr" src="/legal/lego.png" alt="" />
      <img className="corner br" src="/legal/cursor.png" alt="" />
      <div className="center">
        <nav className="tabs" aria-label="Legal documents">
          {TABS.map((t) => (
            <Link key={t.href} href={t.href} className={t.href === active ? "on" : undefined}>
              {t.label}
            </Link>
          ))}
        </nav>
        <div>
          <h1>{title}</h1>
          <p className="intro" ref={introRef}>
            {[...intro].map((c, i) => (
              <span key={i}>{c}</span>
            ))}
          </p>
        </div>
        <a className="btn" href="mailto:forapikeyonly2008@gmail.com">
          Contact Us
        </a>
      </div>
    </section>
  );
}
