/**
 * Google Analytics 4, kept light for phones on slow data.
 *
 * - Turned on only when VITE_GA_MEASUREMENT_ID is set at build time (e.g. G-XXXXXXXXXX; public, not a
 *   secret) and the site is not running on localhost, so local testing never mixes with real visitors.
 * - Google's script loads after the page has finished loading and the phone is idle.
 * - The admin panel (/admin) is never tracked.
 * - Never send personal details (names, phone numbers, emails) in events.
 * - In development, events are printed to the browser console ("[analytics] …") so they can be checked.
 */

type Params = Record<string, string | number | boolean | undefined>;
type Gtag = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

const GA_ID = (import.meta.env.VITE_GA_MEASUREMENT_ID ?? "").trim();
const isLocal = typeof window !== "undefined" && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
const enabled = /^G-[A-Z0-9]+$/.test(GA_ID) && !isLocal;
const debug = import.meta.env.DEV;

const isAdminPage = () => window.location.pathname.startsWith("/admin");

let started = false;

/** Sets up GA once. Safe to call more than once; does nothing when analytics is off. */
export const initAnalytics = () => {
  if (started || typeof window === "undefined") return;
  // Opened straight on the admin panel: don't start yet (Google's tag would count the page on load).
  // trackPageView starts it once a public page is shown.
  if (enabled && isAdminPage()) return;
  started = true;
  if (debug) console.info(`[analytics] ${enabled ? `on (${GA_ID})` : "off (no ID or running locally): events are only printed here"}`);
  if (!enabled) return;

  window.dataLayer = window.dataLayer || [];
  // gtag must push the arguments object itself, exactly as Google's snippet does.
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("js", new Date());
  // Google's tag sends the first page view by itself when it loads (it ignored send_page_view: false
  // on the live site, which doubled the first view), so it is left to do that. trackPageView sends
  // the page views for later route changes.
  window.gtag("config", GA_ID);

  // Calls made before the script arrives wait in dataLayer, so loading late loses nothing.
  const load = () => {
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
    document.head.appendChild(script);
  };
  const whenIdle = () => (window.requestIdleCallback ? window.requestIdleCallback(load, { timeout: 4000 }) : window.setTimeout(load, 1500));
  if (document.readyState === "complete") whenIdle();
  else window.addEventListener("load", whenIdle, { once: true });
};

/** Sends any GA4 event (no personal details). */
export const trackEvent = (name: string, params: Params = {}) => {
  if (typeof window === "undefined" || isAdminPage()) return;
  if (debug) console.info("[analytics]", name, params);
  if (enabled) window.gtag?.("event", name, params);
};

// The first public page of a visit is counted by Google's tag itself (see initAnalytics).
let firstViewPending = true;

/** Sends a page view for the current address. Called on every route change. */
export const trackPageView = () => {
  if (typeof window === "undefined" || isAdminPage()) return;
  if (!started) initAnalytics(); // the visit began on /admin
  if (firstViewPending) {
    firstViewPending = false;
    if (debug) console.info("[analytics] page_view (first page: sent automatically by Google's tag)", { page_path: window.location.pathname });
    return;
  }
  trackEvent("page_view", {
    page_location: window.location.href,
    page_path: window.location.pathname,
    page_title: document.title,
  });
};

/**
 * One listener for links all over the site (call, WhatsApp, documents), so each button doesn't
 * need its own tracking code. Records which page the tap happened on.
 */
export const trackLinkClicks = () => {
  if (typeof window === "undefined") return;
  document.addEventListener(
    "click",
    (e) => {
      const link = (e.target as Element | null)?.closest?.("a");
      const href = link?.getAttribute("href") ?? "";
      if (!href) return;
      const where = { page_path: window.location.pathname };
      if (href.startsWith("tel:")) trackEvent("click_call", where);
      // wa.me/?text=… (no number) is "Share on WhatsApp", not a message to the school
      else if (/^https:\/\/wa\.me\/\?text=/.test(href)) trackEvent("share_whatsapp", where);
      else if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(href)) trackEvent("click_whatsapp", where);
      else if (href.startsWith("mailto:")) trackEvent("click_email", where);
      else if (/\.pdf($|\?)|drive\.google\.com|docs\.google\.com|res\.cloudinary\.com\/.+\/raw\//i.test(href)) {
        trackEvent("open_document", { ...where, link_text: (link?.textContent ?? "").trim().slice(0, 100) });
      }
    },
    { capture: true },
  );
};
