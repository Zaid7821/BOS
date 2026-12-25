import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ChevronRight, GraduationCap, X } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { trackEvent } from "@/lib/analytics";
import { admissionBannerState, formatLastDate, useAdmissionBanner, useDaysLeftText } from "@/hooks/useAdmissionBanner";

type BannerState = ReturnType<typeof admissionBannerState>;

const CLOSED_KEY = "bos-admission-strip-closed";

/**
 * Thin "Admissions open" strip above the header, on every page while the principal has the banner
 * switched on. It scrolls away with the page (not sticky), and a visitor can close it for this visit.
 * `preview` shows a given banner instead (admin panel preview; the buttons do nothing there).
 */
const AdmissionStrip = ({ preview }: { preview?: BannerState }) => {
  const live = useAdmissionBanner();
  const banner = preview ?? live;
  const { lang, t } = useLanguage();
  const daysLeftText = useDaysLeftText();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [closed, setClosed] = useState(() => {
    try {
      return sessionStorage.getItem(CLOSED_KEY) === "1";
    } catch {
      return false;
    }
  });

  if (!banner.show || (closed && !preview)) return null;

  const close = () => {
    setClosed(true);
    try {
      sessionStorage.setItem(CLOSED_KEY, "1");
    } catch {
      /* private mode: closes for this page only */
    }
  };
  const apply = () => {
    if (preview) return;
    trackEvent("click_apply", { button_location: "admission_strip", page_path: pathname });
    navigate("/admissions#enquiry");
  };

  const title = banner.session ? t("admBanner.title", { session: banner.session }) : t("admBanner.badge");
  const lastDay = banner.daysLeft !== null && banner.daysLeft <= 0;

  return (
    <div className="relative bg-gradient-primary text-primary-foreground">
      <div className="container mx-auto flex items-center gap-2 px-4 py-2 pr-12 sm:gap-3">
        <GraduationCap className="hidden h-6 w-6 shrink-0 text-secondary sm:block" aria-hidden="true" />
        <button type="button" onClick={apply} className="min-w-0 flex-1 text-left">
          <span className="block text-sm font-bold leading-snug sm:inline sm:text-base">{title}</span>
          {banner.lastDate && (
            <span className="block text-xs text-primary-foreground/85 sm:ml-3 sm:inline sm:text-sm">
              {t("admBanner.lastDate", { date: formatLastDate(banner.lastDate, lang) })}
              <span className={`ml-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold sm:text-xs ${lastDay ? "animate-pulse bg-red-600 text-white" : "bg-secondary text-secondary-foreground"}`}>
                {daysLeftText(banner.daysLeft)}
              </span>
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={apply}
          className="flex h-10 shrink-0 items-center gap-0.5 rounded-full bg-secondary px-3 text-sm font-bold text-secondary-foreground shadow-sm transition-transform active:scale-95 sm:px-4"
        >
          {t("admBanner.apply")}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <button
        type="button"
        onClick={close}
        aria-label={t("admBanner.close")}
        title={t("admBanner.close")}
        className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-primary-foreground/80 hover:text-primary-foreground"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
};

export default AdmissionStrip;
