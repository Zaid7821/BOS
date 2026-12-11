import { useParams } from "react-router-dom";
import Layout from "@/components/Layout";
import PageHeader from "@/components/PageHeader";
import PageBlocks from "@/components/PageBlocks";
import NotFound from "@/pages/NotFound";
import { pageTitle, useCustomPage } from "@/hooks/useCustomPages";
import { useLanguage } from "@/lib/i18n";
import { usePageTitle } from "@/hooks/usePageTitle";

/** A page staff made in Admin > Pages, at /p/<slug>. */
const CustomPage = () => {
  const { slug = "" } = useParams();
  const { lang, t } = useLanguage();
  const { data: page, isPending } = useCustomPage(slug);
  const title = page ? pageTitle(page, lang) : undefined;
  // NotFound sets its own title, but this (parent) effect runs after it, so repeat it here.
  usePageTitle(!isPending && !page ? t("notFound.title") : title);

  if (!isPending && !page) return <NotFound />;

  return (
    <Layout>
      {page && title ? (
        <PageHeader title={title} />
      ) : (
        // Same banner while the page loads, with a placeholder where the title goes
        <section aria-hidden className="bg-gradient-primary">
          <div className="container mx-auto px-4 py-8 md:py-14">
            <div className="mb-4 h-4 w-32 animate-pulse rounded bg-white/20" />
            <div className="h-9 w-2/3 max-w-md animate-pulse rounded bg-white/20 md:h-12" />
          </div>
        </section>
      )}
      <div className="container mx-auto max-w-4xl px-4 py-8 md:py-12">
        {page ? (
          <PageBlocks blocks={page.blocks} />
        ) : (
          <div aria-hidden className="space-y-3">
            {[0, 1, 2].map((i) => <div key={i} className="h-5 animate-pulse rounded bg-muted" />)}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default CustomPage;
