import { Quote } from "lucide-react";
import { useSiteContent } from "@/hooks/useSiteContent";
import { useLanguage } from "@/lib/i18n";
import SampleTag from "./SampleTag";

const Testimonials = () => {
  const { t } = useLanguage();
  const items = useSiteContent().testimonials;
  if (!items.length) return null;
  return (
    <section className="bg-gradient-subtle py-10 md:py-16">
      <div className="container mx-auto px-4">
        <h2 className="text-2xl md:text-4xl font-bold text-primary mb-6 md:mb-10 text-center">{t("home.testimonialsTitle")}</h2>
        {/* Phones: swipe through the reviews. Computers: a grid. */}
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:gap-6 md:overflow-visible md:px-0 md:pb-0 md:grid-cols-3">
          {items.map((item, i) => (
            <figure key={i} className="flex w-[82%] shrink-0 snap-start flex-col rounded-2xl border border-primary/10 bg-card p-5 shadow-school-sm sm:w-[60%] md:w-auto md:p-6">
              <Quote className="h-7 w-7 text-secondary mb-3" aria-hidden="true" />
              <blockquote className="flex-1 text-foreground leading-relaxed">{item.quote}</blockquote>
              <figcaption className="mt-4 border-t border-border/70 pt-3 text-sm">
                <span className="font-semibold text-primary">{item.name}</span>{" "}
                <span className="text-muted-foreground">{item.role}</span> <SampleTag show={item.isSample} />
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Testimonials;
