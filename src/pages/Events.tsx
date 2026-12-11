import Layout from "@/components/Layout";
import PageHeader from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Calendar, ExternalLink, Megaphone, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import SampleTag from "@/components/SampleTag";
import { useNotices } from "@/hooks/useNotices";
import { useSiteContent } from "@/hooks/useSiteContent";
import { useLanguage } from "@/lib/i18n";
import { usePageTitle } from "@/hooks/usePageTitle";

/** "Share on WhatsApp" link: the notice title plus a link to this page, ready to forward to class groups. */
const shareLink = (title: string) =>
  `https://wa.me/?text=${encodeURIComponent(`📢 ${title}\n${window.location.origin}/events`)}`;

const Events = () => {
  const { lang, t } = useLanguage();
  usePageTitle(t("nav.events"));
  const locale = lang === "hi" ? "hi-IN" : "en-IN";
  const part = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleDateString(locale, opts);
  const { notices, loaded } = useNotices();
  const eventList = useSiteContent().events;

  return (
    <Layout>
      <div className="space-y-12 md:space-y-16">
        <PageHeader badge={t("events.badge")} title={t("events.title")} crumb={t("nav.events")} intro={t("events.intro")} />

        <section className="container mx-auto px-4 max-w-4xl">
          <h2 className="text-2xl md:text-3xl font-bold text-primary mb-6 flex items-center gap-3">
            <Megaphone className="h-7 w-7 text-secondary" aria-hidden="true" />
            {t("events.noticeBoard")}
          </h2>
          {!loaded ? (
            <div aria-hidden className="space-y-3">
              {[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />)}
            </div>
          ) : notices.length === 0 ? (
            <p className="rounded-xl border border-dashed p-6 text-muted-foreground">{t("events.noNotices")}</p>
          ) : (
            <ul className="space-y-3 md:space-y-4">
              {notices.map((n) => (
                <li
                  key={n.id}
                  className={`flex gap-3 rounded-xl border p-4 shadow-school-sm md:gap-4 md:p-5 ${n.is_important ? "border-red-200 bg-red-50/70" : "border-primary/10 bg-card"}`}
                >
                  {/* Date block */}
                  <div className={`flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-lg text-center ${n.is_important ? "bg-red-600 text-white" : "bg-primary/10 text-primary"}`}>
                    <span className="text-xl font-bold leading-none">{part(n.created_at, { day: "numeric" })}</span>
                    <span className="mt-1 text-[11px] font-semibold uppercase leading-none">{part(n.created_at, { month: lang === "hi" ? "long" : "short" })}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    {n.is_important && <Badge className="mb-1 bg-red-600 hover:bg-red-600">{t("notice.important")}</Badge>}
                    <h3 className="text-lg font-semibold leading-snug text-primary">{n.title}</h3>
                    <p className="text-xs text-muted-foreground">{part(n.created_at, { day: "numeric", month: "long", year: "numeric" })}</p>
                    {n.body && <p className="mt-2 whitespace-pre-line text-muted-foreground">{n.body}</p>}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {n.link && (
                        <Button variant="outline" size="sm" className="h-10 rounded-full" asChild>
                          <a href={n.link} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-4 w-4 mr-1.5" aria-hidden="true" />
                            {t("notice.attachment")}
                          </a>
                        </Button>
                      )}
                      <Button variant="outline" size="sm" className="h-10 rounded-full border-[#25D366]/50 text-[#128C7E] hover:bg-[#25D366]/10 hover:text-[#128C7E]" asChild>
                        <a href={shareLink(n.title)} target="_blank" rel="noopener noreferrer">
                          <Share2 className="h-4 w-4 mr-1.5" aria-hidden="true" />
                          {t("notice.share")}
                        </a>
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {eventList.length > 0 && (
          <section className="container mx-auto px-4 max-w-4xl">
            <h2 className="text-2xl md:text-3xl font-bold text-primary mb-6 flex items-center gap-3">
              <Calendar className="h-7 w-7 text-secondary" aria-hidden="true" />
              {t("events.upcoming")}
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
              {eventList.map((e) => (
                <article key={e.title} className="overflow-hidden rounded-xl border border-primary/10 bg-card shadow-school-sm">
                  <div className="flex items-center justify-between gap-2 bg-primary/5 px-4 py-2.5">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-primary">
                      <Calendar className="h-4 w-4" aria-hidden="true" />
                      {e.date}
                    </span>
                    {e.category && <Badge variant="secondary">{e.category}</Badge>}
                  </div>
                  <div className="p-4">
                    <h3 className="text-lg font-semibold text-primary">{e.title} <SampleTag show={e.isSample} /></h3>
                    {e.description && <p className="mt-1 text-muted-foreground">{e.description}</p>}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </Layout>
  );
};

export default Events;
