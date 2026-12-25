import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { useSiteContent, type AdmissionBanner } from "@/hooks/useSiteContent";

const DAY = 24 * 60 * 60 * 1000;
const IST_OFFSET = 5.5 * 60 * 60 * 1000;
const isDate = (d?: string): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d));

/** Works out whether the banner shows and how long is left. Dates are counted in India time. */
export const admissionBannerState = (banner: AdmissionBanner, now: number) => {
  const lastDate = isDate(banner.lastDate) ? banner.lastDate : null;
  // Applications close at the end of the last date (23:59:59 India time).
  const deadline = lastDate ? new Date(`${lastDate}T23:59:59+05:30`).getTime() : null;
  const todayInIndia = new Date(now + IST_OFFSET).toISOString().slice(0, 10);
  return {
    session: banner.session?.trim() ?? "",
    lastDate,
    // Hides itself once the last date has passed, even if nobody switches it off.
    show: Boolean(banner.enabled) && (deadline === null || now <= deadline),
    /** Calendar days until the last date: 0 = today is the last day. Null when no date is set. */
    daysLeft: lastDate ? Math.round((Date.parse(lastDate) - Date.parse(todayInIndia)) / DAY) : null,
    /** Milliseconds until applications close (for the live countdown). */
    remaining: deadline === null ? 0 : Math.max(0, deadline - now),
  };
};

/** The admin-set banner plus its countdown, updated every `tickMs` (every second for the big countdown). */
export const useAdmissionBanner = (tickMs = 60 * 1000) => {
  const banner = useSiteContent().admissionBanner;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), tickMs);
    return () => window.clearInterval(id);
  }, [tickMs]);
  return admissionBannerState(banner, now);
};

/** "31 March 2027" in English or Hindi. */
export const formatLastDate = (lastDate: string, lang: "en" | "hi") =>
  new Date(`${lastDate}T12:00:00+05:30`).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

/** "12 days left" / "Last day today!" for a number of calendar days. */
export const useDaysLeftText = () => {
  const { t } = useLanguage();
  return (days: number | null) =>
    days === null ? "" : days <= 0 ? t("admBanner.lastDay") : days === 1 ? t("admBanner.oneDay") : t("admBanner.daysLeft", { days });
};
