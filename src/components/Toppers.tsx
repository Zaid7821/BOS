import { Trophy } from "lucide-react";
import { useSiteContent } from "@/hooks/useSiteContent";
import { cld } from "@/lib/cloudinary";
import { useLanguage } from "@/lib/i18n";
import SampleTag from "./SampleTag";

const Toppers = () => {
  const { t } = useLanguage();
  const items = useSiteContent().toppers;
  if (!items.length) return null;
  return (
    <section className="container mx-auto px-4">
      <h2 className="text-2xl md:text-4xl font-bold text-primary mb-6 md:mb-8 text-center">{t("home.toppersTitle")}</h2>
      {/* Phones: swipe through the toppers. Computers: a grid. */}
      <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:gap-6 md:overflow-visible md:px-0 md:pb-0 md:grid-cols-3 lg:grid-cols-4">
        {items.map((s, i) => (
          <div key={i} className="w-[62%] shrink-0 snap-start overflow-hidden rounded-2xl border border-primary/10 bg-card text-center shadow-school-sm sm:w-[40%] md:w-auto">
            <div className="bg-gradient-primary px-4 pb-10 pt-4">
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-lg font-bold text-secondary-foreground shadow">
                <Trophy className="h-4 w-4" aria-hidden="true" />
                {s.percentage}
              </span>
            </div>
            <div className="-mt-8 px-4 pb-5">
              {s.photo ? (
                <img src={cld(s.photo, 200)} alt={s.name} className="mx-auto h-20 w-20 rounded-full border-4 border-card object-cover shadow" loading="lazy" />
              ) : (
                <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border-4 border-card bg-secondary-lighter shadow">
                  <Trophy className="h-8 w-8 text-secondary" aria-hidden="true" />
                </div>
              )}
              <p className="mt-3 font-semibold leading-tight">{s.name} <SampleTag show={s.isSample} /></p>
              <p className="mt-1 text-sm text-muted-foreground">{s.className}{s.year ? `, ${s.year}` : ""}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default Toppers;
