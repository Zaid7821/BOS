import Layout from "@/components/Layout";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import Lightbox from "yet-another-react-lightbox";
import "yet-another-react-lightbox/styles.css";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import Thumbnails from "yet-another-react-lightbox/plugins/thumbnails";
import "yet-another-react-lightbox/plugins/thumbnails.css";
import { Youtube } from "lucide-react";
import { useGallery, useSchool, useSiteContent } from "@/hooks/useSiteContent";
import { cld, cldSrcSet } from "@/lib/cloudinary";
import { useLanguage, type TKey } from "@/lib/i18n";
import { usePageTitle } from "@/hooks/usePageTitle";

const KNOWN_CATEGORIES = ["campus", "academics", "events", "sports", "facilities", "celebrations"];

const Gallery = () => {
  const school = useSchool();
  const { t } = useLanguage();
  usePageTitle(t("nav.gallery"));
  // Standard categories are translated; ones staff typed themselves are shown as typed.
  const label = (c: string) =>
    c === "all" ? t("gallery.all") : KNOWN_CATEGORIES.includes(c) ? t(`gallery.cat.${c}` as TKey) : c.charAt(0).toUpperCase() + c.slice(1);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const { photos: galleryImages, isLoading } = useGallery();
  const { videoIds: youtubeVideoIds } = useSiteContent();

  const categories = ["all", ...Array.from(new Set(galleryImages.map((img) => img.category)))];

  const countOf = (c: string) => (c === "all" ? galleryImages.length : galleryImages.filter((img) => img.category === c).length);
  const filteredImages =
    selectedCategory === "all" ? galleryImages : galleryImages.filter((img) => img.category === selectedCategory);

  return (
    <Layout>
      <div className="space-y-12 md:space-y-16">
        <PageHeader title={t("gallery.title")} crumb={t("nav.gallery")} intro={t("gallery.intro")} />

        <section className="container mx-auto px-4">
          {/* Category chips: one swipeable row that stays just under the header while scrolling */}
          <div
            className="sticky z-30 -mx-4 mb-4 bg-background/95 px-4 py-3 backdrop-blur sm:mb-6"
            style={{ top: "var(--header-h, 0px)" }}
          >
            <div className="no-scrollbar flex gap-2 overflow-x-auto sm:flex-wrap sm:justify-center sm:overflow-visible" role="group" aria-label={t("gallery.filterLabel")}>
              {categories.map((c) => (
                <Button
                  key={c}
                  variant={selectedCategory === c ? "default" : "outline"}
                  className="h-10 shrink-0 rounded-full px-4"
                  aria-pressed={selectedCategory === c}
                  onClick={() => setSelectedCategory(c)}
                >
                  {label(c)}
                  <span className={`ml-1.5 rounded-full px-1.5 text-xs ${selectedCategory === c ? "bg-white/20" : "bg-muted text-muted-foreground"}`}>
                    {countOf(c)}
                  </span>
                </Button>
              ))}
            </div>
          </div>

          {!isLoading && filteredImages.length === 0 && (
            <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">{t("gallery.empty")}</p>
          )}
          {/* Photo grid: square tiles on phones; on larger screens the first photo is shown big */}
          <div className="grid grid-cols-2 gap-2 auto-rows-[44vw] sm:gap-3 sm:auto-rows-[200px] md:grid-cols-4">
            {isLoading &&
              Array.from({ length: 8 }, (_, i) => <div key={i} aria-hidden className="animate-pulse rounded-xl bg-muted" />)}
            {filteredImages.map((img, index) => {
              const featured = index === 0 && filteredImages.length >= 5;
              return (
                <button
                  key={img.src}
                  type="button"
                  className={`group relative overflow-hidden rounded-xl bg-muted shadow-school-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${featured ? "md:col-span-2 md:row-span-2" : ""}`}
                  onClick={() => {
                    setActiveIndex(index);
                    setLightboxOpen(true);
                  }}
                  aria-label={t("gallery.openPhoto", { name: img.alt })}
                >
                  <img
                    src={cld(img.src, featured ? 1000 : 600)}
                    srcSet={cldSrcSet(img.src, featured ? [600, 1000] : [300, 600])}
                    sizes={featured ? "(min-width: 768px) 50vw, 50vw" : "(min-width: 768px) 25vw, 50vw"}
                    alt=""
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    loading="lazy"
                  />
                  {img.alt && (
                    <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2.5 pb-2 pt-6 text-left text-xs font-medium text-white sm:text-sm">
                      {img.alt}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        <section className="container mx-auto px-4">
          <h2 className="text-2xl md:text-3xl font-bold text-primary mb-6 text-center">{t("gallery.videosTitle")}</h2>
          {youtubeVideoIds.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mb-8">
              {youtubeVideoIds.map((id) => (
                <div key={id} className="aspect-video overflow-hidden rounded-lg shadow-school-sm">
                  <iframe
                    className="h-full w-full"
                    src={`https://www.youtube-nocookie.com/embed/${id}`}
                    title="School video"
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ))}
            </div>
          )}
          <div className="text-center">
            <Button variant="outline" size="lg" className="h-auto whitespace-normal py-3" asChild>
              <a href={school.social.youtube} target="_blank" rel="noopener noreferrer">
                <Youtube className="h-5 w-5 mr-2 text-red-600" aria-hidden="true" />
                {t("gallery.youtube")}
              </a>
            </Button>
          </div>
        </section>

        <Lightbox
          open={lightboxOpen}
          close={() => setLightboxOpen(false)}
          slides={filteredImages.map((img) => ({ src: cld(img.src, 1600), alt: img.alt }))}
          index={activeIndex}
          plugins={[Zoom, Thumbnails]}
        />
      </div>
    </Layout>
  );
};

export default Gallery;
