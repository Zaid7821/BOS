import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Menu, X, Phone, Mail, MapPin, Facebook, Youtube, Instagram, Languages, MessageCircle, Send, Lock, ShieldCheck, ChevronDown, ArrowUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cld } from "@/lib/cloudinary";
import { useSchool, useSiteContent } from "@/hooks/useSiteContent";
import { pageTitle, usePublishedPages } from "@/hooks/useCustomPages";

import { useLanguage, type TKey } from "@/lib/i18n";
import { trackEvent } from "@/lib/analytics";
import NoticeTicker from "./NoticeTicker";
import AdmissionStrip from "./AdmissionStrip";
import WhatsAppButton from "./WhatsAppButton";

const navItems: { to: string; key: TKey }[] = [
  { to: "/", key: "nav.home" },
  { to: "/about", key: "nav.about" },
  { to: "/academics", key: "nav.academics" },
  { to: "/admissions", key: "nav.admissions" },
  { to: "/fees", key: "nav.fees" },
  { to: "/events", key: "nav.events" },
  { to: "/gallery", key: "nav.gallery" },
  { to: "/contact", key: "nav.contact" },
];

/** Scrolls to the top on page change, or to #section when the URL has a hash. */
const useScrollOnNavigate = () => {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
};

/**
 * Sections that start below the first screen fade up as they scroll into view. Sections already on
 * screen are left alone (no flicker on load), and nothing moves for reduced-motion visitors.
 * Mark a section with data-no-reveal to skip it.
 */
const useRevealOnScroll = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const sections = [...document.querySelectorAll<HTMLElement>("#main section:not([data-no-reveal])")].filter(
      // only top-level sections, and only those below the first screen
      (el) => !el.parentElement?.closest("#main section") && el.getBoundingClientRect().top > window.innerHeight,
    );
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("reveal-in");
          observer.unobserve(entry.target);
        }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    sections.forEach((el) => {
      el.classList.add("reveal");
      observer.observe(el);
    });
    return () => observer.disconnect();
  }, [pathname]);
};

/**
 * Photos still loading fade in when they arrive, instead of popping in. Only images that are not yet
 * loaded are touched (never hide an image that is already showing); off for reduced-motion visitors.
 */
const useFadeInImages = () => {
  useEffect(() => {
    const main = document.getElementById("main");
    if (!main || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const prepare = (img: HTMLImageElement) => {
      if (img.complete || img.dataset.fade) return;
      img.dataset.fade = "1";
      img.classList.add("img-fade");
      const show = () => img.classList.add("img-in");
      img.addEventListener("load", show, { once: true });
      img.addEventListener("error", show, { once: true });
    };
    main.querySelectorAll("img").forEach(prepare);
    // Photos that appear later (gallery, notices, slider…)
    const observer = new MutationObserver((records) =>
      records.forEach((r) =>
        r.addedNodes.forEach((n) => {
          if (n instanceof HTMLImageElement) prepare(n);
          else if (n instanceof HTMLElement) n.querySelectorAll("img").forEach(prepare);
        }),
      ),
    );
    observer.observe(main, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
};

/** Round "back to top" button, shown once the visitor has scrolled well down a long page. */
const BackToTop = () => {
  const { t } = useLanguage();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 900);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  if (!show) return null;
  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" })}
      aria-label={t("cta.backToTop")}
      title={t("cta.backToTop")}
      // Phones: above the Call / WhatsApp / Apply bar. Computers: above the floating Apply button.
      className="fixed right-4 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-primary/20 bg-background/95 text-primary shadow-school-md backdrop-blur transition hover:bg-primary hover:text-primary-foreground bottom-[calc(5rem+env(safe-area-inset-bottom))] md:right-6 md:bottom-24"
    >
      <ArrowUp className="h-5 w-5" aria-hidden="true" />
    </button>
  );
};

/** A footer column: always open on computers, a tap-to-open section on phones (keeps the footer short). */
const FooterSection = ({ title, children }: { title: string; children: React.ReactNode }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-primary-foreground/15 md:border-0">
      <h2 className="hidden md:block text-lg font-semibold mb-4">{title}</h2>
      <h2 className="md:hidden">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex min-h-12 w-full items-center justify-between py-3 text-left text-lg font-semibold"
        >
          {title}
          <ChevronDown className={`h-5 w-5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
      </h2>
      <div className={`${open ? "block" : "hidden"} pb-4 md:block md:pb-0`}>{children}</div>
    </div>
  );
};

const LanguageToggle = ({ className = "" }: { className?: string }) => {
  const { lang, setLang, t } = useLanguage();
  return (
    <Button
      variant="outline"
      size="sm"
      className={className}
      onClick={() => {
        const next = lang === "en" ? "hi" : "en";
        trackEvent("language_switch", { language: next });
        setLang(next);
      }}
      aria-label={t("lang.switchLabel")}
    >
      <Languages className="h-4 w-4 mr-1.5" aria-hidden="true" />
      {t("lang.switch")}
    </Button>
  );
};

const Layout = ({ children }: { children: React.ReactNode }) => {
  const school = useSchool();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const { lang, t } = useLanguage();
  useScrollOnNavigate();
  useRevealOnScroll();
  useFadeInImages();
  // Keep --header-h (the sticky header's height) up to date, so things can stick just below it.
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = headerRef.current;
    if (!el || !("ResizeObserver" in window)) return;
    const set = () => document.documentElement.style.setProperty("--header-h", `${el.offsetHeight}px`);
    set();
    const observer = new ResizeObserver(set);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const { pathname } = useLocation();
  const { logo, hasCustomLogo, stages } = useSiteContent();
  // Pages staff made in Admin > Pages: "menu" ones go in the phone menu and top bar; all linked ones in the footer.
  const customPages = usePublishedPages();
  const menuPages = customPages.filter((p) => p.placement === "menu").map((p) => ({ to: `/p/${p.slug}`, label: pageTitle(p, lang) }));
  const footerPages = customPages.filter((p) => p.placement !== "none").map((p) => ({ to: `/p/${p.slug}`, label: pageTitle(p, lang) }));

  // Use the admin-uploaded logo as the browser tab icon too.
  useEffect(() => {
    if (!hasCustomLogo) return;
    const icon = document.querySelector<HTMLLinkElement>("link[rel='icon']");
    if (icon) {
      icon.href = cld(logo, 64);
      icon.removeAttribute("type");
    }
  }, [logo, hasCustomLogo]);

  const schoolName = lang === "hi" ? school.nameHi : school.name;
  /** Opens the enquiry form; `where` records which Apply button was tapped (for Google Analytics). */
  const goApply = (where: string) => {
    trackEvent("click_apply", { button_location: where, page_path: pathname });
    navigate("/admissions#enquiry");
  };
  const whatsappHref = `https://wa.me/${school.whatsapp}?text=${encodeURIComponent(t("whatsapp.message"))}`;

  // Close the mobile menu whenever the page changes (including back/forward).
  useEffect(() => setIsMobileMenuOpen(false), [pathname]);

  return (
    <div className="min-h-screen bg-background pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>

      {/* "Admissions open" strip (admission season only). Above the sticky header, so it scrolls away. */}
      <AdmissionStrip />

      {/* Header */}
      <header ref={headerRef} className="sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 border-b border-border shadow-school-sm">
        {/* Top contact bar */}
        <div className="hidden md:block border-b border-border/50 text-sm text-muted-foreground">
          <div className="container mx-auto px-4 flex items-center justify-between py-2">
            <div className="flex items-center gap-6">
              <a href={`tel:${school.phone}`} className="flex items-center gap-2 hover:text-primary">
                <Phone className="h-4 w-4 text-primary" aria-hidden="true" />
                {school.phoneDisplay}
              </a>
              <a href={`mailto:${school.email}`} className="flex items-center gap-2 hover:text-primary">
                <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
                {school.email}
              </a>
              <span className="hidden lg:flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                {school.addressShort}
              </span>
            </div>
            <div className="flex items-center gap-4">
              {menuPages.map((p) => (
                <Link key={p.to} to={p.to} className="hover:text-primary hover:underline">
                  {p.label}
                </Link>
              ))}
              {/* CBSE expects this page to be easy to find, so it stands out from the grey contact links */}
              <Link
                to="/mandatory-disclosure"
                className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                {t("nav.disclosure")}
              </Link>
              <span className="font-medium text-primary">
                {t("header.affiliationNo")} {school.affiliationNo}
              </span>
            </div>
          </div>
        </div>

        <div className="container mx-auto px-4">
          {/* Main navigation */}
          <div className="flex items-center justify-between gap-2 py-2 md:gap-4 md:py-3">
            <Link to="/" className="flex items-center gap-2.5 min-w-0 md:gap-3">
              {logo ? (
                <img src={cld(logo, 112)} alt="" className="h-10 w-10 md:h-14 md:w-14 shrink-0 object-contain" />
              ) : (
                <span aria-hidden className="h-10 w-10 md:h-14 md:w-14 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-[13.5px] sm:text-base md:text-xl font-bold leading-[1.2] text-primary">{schoolName}</p>
                <p className="hidden md:block text-sm text-muted-foreground">{t("header.affiliated")}</p>
                <p className="md:hidden mt-0.5 text-[11px] text-muted-foreground whitespace-nowrap">
                  CBSE Aff. No. {school.affiliationNo}
                </p>
              </div>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden xl:flex items-center gap-5" aria-label="Main">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  className={({ isActive }) =>
                    `text-sm font-medium whitespace-nowrap transition-colors hover:text-primary ${
                      isActive ? "text-primary border-b-2 border-primary pb-1" : "text-foreground"
                    }`
                  }
                >
                  {t(item.key)}
                </NavLink>
              ))}
              <LanguageToggle />
              <Button variant="hero" size="sm" onClick={() => goApply("header")}>
                {t("cta.apply")}
              </Button>
            </nav>

            {/* Mobile menu button */}
            <div className="flex items-center gap-2 xl:hidden">
              <LanguageToggle className="h-9 px-2.5 text-[13px]" />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
                aria-expanded={isMobileMenuOpen}
              >
                {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </Button>
            </div>
          </div>

          {/* Mobile Navigation */}
          {isMobileMenuOpen && (
            <nav className="xl:hidden pb-4 border-t border-border/50 pt-3 max-h-[calc(100dvh-5rem)] overflow-y-auto" aria-label="Main">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {[
                  ...navItems.map((item) => ({ to: item.to, label: t(item.key) })),
                  // Most visitors are on phones, where the top bar is hidden: keep the CBSE page one tap away.
                  { to: "/mandatory-disclosure", label: t("nav.disclosure") },
                  ...menuPages,
                ].map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === "/"}
                    className={({ isActive }) =>
                      `block text-base font-medium transition-colors hover:text-primary px-3 py-3 rounded ${
                        isActive ? "text-primary bg-primary-lighter" : "text-foreground"
                      }`
                    }
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2 px-3">
                <Button variant="hero" size="sm" onClick={() => { setIsMobileMenuOpen(false); goApply("phone_menu"); }}>
                  {t("cta.apply")}
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <a href={`tel:${school.phone}`}>
                    <Phone className="h-4 w-4 mr-1.5" aria-hidden="true" />
                    {t("cta.call")}
                  </a>
                </Button>
              </div>
            </nav>
          )}
        </div>
        <NoticeTicker />
      </header>

      {/* Main Content */}
      <main id="main">{children}</main>

      {/* Footer */}
      <footer className="bg-primary text-primary-foreground mt-12 md:mt-16">
        <div className="container mx-auto px-4 py-12">
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-8 lg:grid-cols-4">
            {/* School Info */}
            <div className="pb-4 md:pb-0">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-12 w-12 shrink-0 rounded bg-white flex items-center justify-center overflow-hidden">
                  {logo && <img src={cld(logo, 80)} alt="" className="h-10 w-10 object-contain" loading="lazy" />}
                </div>
                <p className="text-lg font-semibold leading-tight">{schoolName}</p>
              </div>
              <p className="text-primary-foreground/80 text-sm mb-1">{t("footer.about")}</p>
              <p className="text-sm font-semibold text-secondary mb-4">
                {t("header.affiliated")}
                <br />
                {t("header.affiliationNo")} {school.affiliationNo}
              </p>
              <div className="space-y-2 text-sm text-primary-foreground/80">
                <p className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
                  {school.addressShort}
                </p>
                <a href={`tel:${school.phone}`} className="flex items-center gap-2 hover:text-primary-foreground hover:underline">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  {school.phoneDisplay}
                </a>
                <a href={`mailto:${school.email}`} className="flex items-center gap-2 hover:text-primary-foreground hover:underline">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  {school.email}
                </a>
              </div>
            </div>

            {/* Quick Links */}
            <FooterSection title={t("footer.quickLinks")}>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-1 md:grid-cols-1 md:gap-y-2">
                {[
                  ...navItems.slice(1).map((item) => ({ to: item.to, label: t(item.key) })),
                  { to: "/mandatory-disclosure", label: t("nav.disclosure") },
                  ...footerPages,
                ].map((item) => (
                  <li key={item.to}>
                    <Link to={item.to} className="block py-1.5 text-sm text-primary-foreground/80 hover:text-primary-foreground hover:underline md:inline md:py-0">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </FooterSection>

            {/* Academics */}
            <FooterSection title={t("footer.academics")}>
              <ul className="space-y-2 text-sm text-primary-foreground/80">
                {stages.map((s) => (
                  <li key={s.level}>
                    {s.level} <span className="text-primary-foreground/60">({s.classes})</span>
                  </li>
                ))}
              </ul>
            </FooterSection>

            {/* Connect */}
            <div className="pt-4 md:pt-0">
              <h2 className="text-lg font-semibold mb-4">{t("footer.connect")}</h2>
              <div className="flex gap-3">
                {[
                  { href: school.social.facebook, label: "Facebook", Icon: Facebook },
                  { href: school.social.youtube, label: "YouTube", Icon: Youtube },
                  { href: school.social.instagram, label: "Instagram", Icon: Instagram },
                ].map(({ href, label, Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-primary-foreground/30 transition-colors hover:bg-primary-foreground hover:text-primary"
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </a>
                ))}
              </div>
              <Button variant="secondary" size="sm" className="mt-6" onClick={() => goApply("footer")}>
                {t("cta.apply")}
              </Button>
            </div>
          </div>

          <div className="border-t border-primary-foreground/20 mt-8 pt-8 flex flex-col items-center gap-3 text-center text-sm text-primary-foreground/60 sm:flex-row sm:justify-between sm:text-left">
            <p>
              &copy; {new Date().getFullYear()} {school.name}. {t("footer.rights")}
            </p>
            {/* For teachers and office staff: opens the admin panel */}
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded px-2 py-2 text-primary-foreground/70 hover:text-primary-foreground hover:underline"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              {t("footer.staffLogin")}
            </Link>
          </div>
          <p className="mt-4 text-center text-xs text-primary-foreground/60">{t("footer.credit")}</p>
        </div>
      </footer>

      <WhatsAppButton />
      <BackToTop />

      {/* Mobile action bar: most visitors are on phones, so keep call / WhatsApp / apply one tap away. */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-50 grid grid-cols-3 border-t border-border/70 bg-background/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(15,23,42,0.08)]">
        <a href={`tel:${school.phone}`} className="flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold text-primary active:bg-muted">
          <Phone className="h-5 w-5" aria-hidden="true" />
          {t("cta.call")}
        </a>
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold text-[#128C7E] active:bg-muted"
        >
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
          {t("cta.whatsapp")}
        </a>
        <button type="button" onClick={() => goApply("bottom_bar")} className="flex h-16 items-center justify-center p-2">
          <span className="flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-xl bg-secondary text-xs font-bold text-secondary-foreground shadow-sm transition-transform active:scale-95">
            <Send className="h-5 w-5" aria-hidden="true" />
            {t("cta.apply")}
          </span>
        </button>
      </div>

      {/* Sticky Apply Now button (desktop). Hidden on the Admissions page, which already has the form. */}
      {pathname !== "/admissions" && (
      <Button
        variant="hero"
        className="fixed bottom-6 right-6 z-50 rounded-full shadow-lg px-6 py-3 text-base hidden md:flex"
        onClick={() => goApply("floating_button")}
      >
        {t("cta.apply")}
      </Button>
      )}
    </div>
  );
};

export default Layout;
