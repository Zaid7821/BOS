import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

type Props = {
  title: string;
  /** Line under the title. */
  intro?: ReactNode;
  /** Small pill above the title, e.g. "Session 2026–27". */
  badge?: ReactNode;
  /** Name in the "Home › …" trail; defaults to the title. */
  crumb?: string;
  /** Buttons under the intro (shown on the dark background, so use light-coloured buttons). */
  children?: ReactNode;
};

/**
 * The same banner at the top of every inner page (About, Fees, Admissions…): deep blue with soft
 * colour glows, a "Home › Page" trail, an optional badge, the title and a short intro.
 * Left-aligned like the home page hero, so the site reads the same everywhere.
 */
const PageHeader = ({ title, intro, badge, crumb, children }: Props) => {
  const { t } = useLanguage();
  return (
    <section data-no-reveal className="relative overflow-hidden bg-gradient-primary text-white">
      {/* Decorative glows */}
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-secondary/25 blur-3xl md:h-96 md:w-96" />
      <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-emerald-400/20 blur-3xl" />

      <div className="container relative mx-auto px-4 py-8 md:py-14">
        <nav aria-label={t("nav.breadcrumb")} className="mb-4 text-sm text-white/75">
          <ol className="flex min-w-0 items-center gap-1">
            <li className="shrink-0">
              <Link to="/" className="underline-offset-2 hover:text-white hover:underline">
                {t("nav.home")}
              </Link>
            </li>
            <li aria-hidden className="shrink-0">
              <ChevronRight className="h-3.5 w-3.5" />
            </li>
            <li aria-current="page" className="truncate font-medium text-white">
              {crumb ?? title}
            </li>
          </ol>
        </nav>

        {badge && (
          <span className="inline-block rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur md:text-sm">
            {badge}
          </span>
        )}
        <h1 className="mt-3 text-[1.75rem] font-bold leading-tight md:text-5xl">{title}</h1>
        {intro && <p className="mt-3 max-w-3xl text-base leading-relaxed text-white/85 md:text-xl">{intro}</p>}
        {children && <div className="mt-6">{children}</div>}
      </div>
    </section>
  );
};

export default PageHeader;
