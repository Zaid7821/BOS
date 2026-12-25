import { useNavigate } from "react-router-dom";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import StatsCounter from "@/components/StatsCounter";
import Toppers from "@/components/Toppers";
import Testimonials from "@/components/Testimonials";
import { useState } from "react";
import { BookOpen, Users, GraduationCap, Quote } from "lucide-react";
import HeroSlider from "@/components/home/HeroSlider";
import QuickTiles from "@/components/home/QuickTiles";
import LatestNotices from "@/components/home/LatestNotices";
import AdmissionCountdown from "@/components/home/AdmissionCountdown";
import { useSchool } from "@/hooks/useSiteContent";
import { cld, cldSrcSet } from "@/lib/cloudinary";
import { useLanguage } from "@/lib/i18n";
import { trackEvent } from "@/lib/analytics";
import { usePageTitle } from "@/hooks/usePageTitle";

/** Chairman's photo in a ring; shows his initials instead if the photo is missing or fails to load. */
const ChairmanPhoto = ({ src, name }: { src: string; name: string }) => {
  const [failed, setFailed] = useState(false);
  const initials = name
    .replace(/^(Mr|Mrs|Ms|Dr)\.?\s+/i, "")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className="mx-auto h-36 w-36 overflow-hidden rounded-full p-1 ring-4 ring-secondary/60 md:h-48 md:w-48">
      {src && !failed ? (
        <img src={cld(src, 400)} alt={name} className="h-full w-full rounded-full object-cover" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <div aria-label={name} role="img" className="flex h-full w-full items-center justify-center rounded-full bg-gradient-primary text-4xl font-bold text-primary-foreground md:text-5xl">
          {initials}
        </div>
      )}
    </div>
  );
};

const Home = () => {
  const school = useSchool();
  const navigate = useNavigate();
  const { lang, t } = useLanguage();
  usePageTitle();

  const highlights = [
    { icon: BookOpen, title: t("home.why1Title"), description: t("home.why1Text") },
    { icon: Users, title: t("home.why2Title"), description: t("home.why2Text") },
    { icon: GraduationCap, title: t("home.why3Title"), description: t("home.why3Text") },
  ];

  return (
    <Layout>
      <div className="space-y-12 md:space-y-16">
        {/* Hero photos with the quick-link tiles overlapping its bottom edge (one block, so the overlap isn't undone by the spacing) */}
        <div>
          <HeroSlider />
          <QuickTiles />
        </div>

        {/* Admission season only: switched on in Admin > Website content > Admissions banner */}
        <AdmissionCountdown />

        <LatestNotices />

        {/* Vision & Mission */}
        <section className="container mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-2xl md:text-4xl font-bold text-primary mb-6">{t("home.visionTitle")}</h2>
              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-semibold text-secondary mb-2">{t("home.vision")}</h3>
                  <p className="text-muted-foreground leading-relaxed">{t("home.visionText")}</p>
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-secondary mb-2">{t("home.mission")}</h3>
                  <p className="text-muted-foreground leading-relaxed">{t("home.missionText")}</p>
                </div>
              </div>
            </div>
            <img
              src={cld(school.visionImage, 900)}
              srcSet={cldSrcSet(school.visionImage)}
              sizes="(min-width: 1024px) 50vw, 100vw"
              alt=""
              className="w-full aspect-[4/3] object-cover rounded-xl shadow-school-md"
              loading="lazy"
            />
          </div>
        </section>

        <StatsCounter />

        {/* Chairman's Message, styled as a quote */}
        <section className="container mx-auto px-4">
          <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl border border-primary/10 bg-card p-6 shadow-school-md md:p-10">
            <Quote aria-hidden="true" className="pointer-events-none absolute -right-4 -top-4 h-32 w-32 rotate-180 text-primary/5 md:h-44 md:w-44" />
            <h2 className="relative text-2xl md:text-4xl font-bold text-primary mb-6 md:mb-8 font-serif text-center lg:text-left">{t("home.chairmanTitle")}</h2>
            <div className="relative grid grid-cols-1 items-start gap-6 lg:grid-cols-[220px_1fr] lg:gap-10">
              <div className="text-center">
                {/* key: a new photo link starts fresh, so an earlier failed link can't leave it stuck on the initials */}
                <ChairmanPhoto key={school.chairman.photo} src={school.chairman.photo} name={school.chairman.name} />
                <p className="mt-4 text-lg font-semibold text-primary">{school.chairman.name}</p>
                <p className="text-sm text-muted-foreground">{t("home.chairmanRole")}</p>
              </div>
              <div className="space-y-4 border-l-4 border-secondary pl-4 md:pl-6">
                <p className="text-foreground/85 leading-relaxed">{t("home.chairmanP1")}</p>
                <p className="text-foreground/85 leading-relaxed">{t("home.chairmanP2")}</p>
                <p className="text-foreground/85 leading-relaxed">{t("home.chairmanP3")}</p>
                <p className="pt-1 text-sm font-medium text-muted-foreground">
                  — {school.chairman.name}, {t("home.chairmanRole")}, {lang === "hi" ? school.nameHi : school.name}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Why choose us */}
        <section className="bg-gradient-subtle py-10 md:py-16">
          <div className="container mx-auto px-4">
            <h2 className="text-2xl md:text-4xl font-bold text-primary mb-10 text-center">{t("home.whyTitle")}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-8">
              {highlights.map((h) => (
                <div key={h.title} className="text-center rounded-lg bg-card p-6 md:p-8 shadow-school-sm border border-primary/10">
                  <div className="mx-auto mb-4 w-fit p-3 rounded-full bg-primary-lighter">
                    <h.icon className="h-8 w-8 text-primary" aria-hidden="true" />
                  </div>
                  <h3 className="text-xl font-semibold text-primary mb-2">{h.title}</h3>
                  <p className="text-muted-foreground">{h.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <Toppers />
        <Testimonials />

        {/* Admission call to action */}
        <section className="container mx-auto px-4">
          <div className="rounded-2xl bg-gradient-primary text-primary-foreground px-5 py-10 md:px-12 md:py-12 text-center">
            <h2 className="text-2xl md:text-4xl font-bold mb-4">{t("home.ctaTitle")}</h2>
            <p className="text-base md:text-lg text-primary-foreground/90 max-w-2xl mx-auto mb-8">{t("home.ctaText")}</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button size="lg" variant="secondary" className="text-base px-8" onClick={() => {
                trackEvent("click_apply", { button_location: "home_bottom_box", page_path: "/" });
                navigate("/admissions#enquiry");
              }}>
                {t("cta.enquire")}
              </Button>
              <Button size="lg" variant="outline" className="bg-transparent text-primary-foreground border-primary-foreground/60 hover:bg-primary-foreground hover:text-primary text-base px-8" asChild>
                <a href={school.prospectusUrl} target="_blank" rel="noopener noreferrer">
                  {t("cta.prospectus")}
                </a>
              </Button>
            </div>
          </div>
        </section>
      </div>
    </Layout>
  );
};

export default Home;
