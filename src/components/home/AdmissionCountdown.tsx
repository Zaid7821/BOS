import { useNavigate } from "react-router-dom";
import { CalendarClock, GraduationCap, Phone, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n";
import { trackEvent } from "@/lib/analytics";
import { useSchool } from "@/hooks/useSiteContent";
import { formatLastDate, useAdmissionBanner, useDaysLeftText } from "@/hooks/useAdmissionBanner";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Home page card while admissions are open: the session, the last date, a live countdown
 * (days / hours / minutes / seconds) and Apply / Call buttons. Shown only while the principal
 * has the banner switched on and the last date hasn't passed.
 */
const AdmissionCountdown = () => {
  const banner = useAdmissionBanner(1000);
  const school = useSchool();
  const { lang, t } = useLanguage();
  const daysLeftText = useDaysLeftText();
  const navigate = useNavigate();
  if (!banner.show) return null;

  const total = Math.floor(banner.remaining / 1000);
  const parts = [
    { value: Math.floor(total / 86400), label: t("admBanner.days") },
    { value: Math.floor((total % 86400) / 3600), label: t("admBanner.hours") },
    { value: Math.floor((total % 3600) / 60), label: t("admBanner.minutes") },
    { value: total % 60, label: t("admBanner.seconds") },
  ];
  const lastDay = banner.daysLeft !== null && banner.daysLeft <= 0;

  return (
    <section data-no-reveal className="container mx-auto px-4">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-primary p-5 text-primary-foreground shadow-school-md md:p-10">
        <GraduationCap aria-hidden="true" className="pointer-events-none absolute -right-6 -top-6 h-40 w-40 text-primary-foreground/[0.06] md:h-56 md:w-56" />
        <div className="relative grid grid-cols-1 items-center gap-6 lg:grid-cols-[1fr_auto] lg:gap-10">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-bold uppercase tracking-wide text-secondary-foreground">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-600" aria-hidden="true" />
              {t("admBanner.badge")}
            </span>
            <h2 className="mt-3 text-2xl font-bold leading-tight md:text-4xl">
              {banner.session ? t("admBanner.title", { session: banner.session }) : t("admBanner.badge")}
            </h2>
            <p className="mt-2 text-primary-foreground/85 md:text-lg">{t("admBanner.text")}</p>
            {banner.lastDate && (
              <p className="mt-3 flex flex-wrap items-center gap-2 font-semibold">
                <CalendarClock className="h-5 w-5 text-secondary" aria-hidden="true" />
                {t("admBanner.lastDate", { date: formatLastDate(banner.lastDate, lang) })}
                <span className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${lastDay ? "animate-pulse bg-red-600 text-white" : "bg-primary-foreground/15"}`}>
                  {daysLeftText(banner.daysLeft)}
                </span>
              </p>
            )}
          </div>

          <div className="space-y-4">
            {banner.lastDate && (
              <div>
                <p className="mb-2 text-sm font-medium text-primary-foreground/80 lg:text-center">{t("admBanner.timeLeft")}</p>
                {/* Read out once by screen readers, not every second */}
                <div className="grid grid-cols-4 gap-2 md:gap-3" aria-hidden="true">
                  {parts.map((p) => (
                    <div key={p.label} className="rounded-xl bg-primary-foreground/10 px-1 py-3 text-center ring-1 ring-primary-foreground/15 md:min-w-20 md:px-3">
                      <span className="block text-2xl font-bold tabular-nums leading-none md:text-4xl">{pad(p.value)}</span>
                      <span className="mt-1.5 block text-[11px] font-medium uppercase tracking-wide text-primary-foreground/75 md:text-xs">{p.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex flex-col gap-2 sm:flex-row lg:justify-center">
              <Button
                size="lg"
                variant="secondary"
                className="h-12 rounded-full px-8 text-base font-bold"
                onClick={() => {
                  trackEvent("click_apply", { button_location: "home_admission_countdown", page_path: "/" });
                  navigate("/admissions#enquiry");
                }}
              >
                <Send className="mr-2 h-5 w-5" aria-hidden="true" />
                {t("admBanner.apply")}
              </Button>
              <Button size="lg" variant="outline" className="h-12 rounded-full border-primary-foreground/50 bg-transparent px-8 text-base text-primary-foreground hover:bg-primary-foreground hover:text-primary" asChild>
                <a href={`tel:${school.phone}`}>
                  <Phone className="mr-2 h-5 w-5" aria-hidden="true" />
                  {t("cta.call")}
                </a>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default AdmissionCountdown;
