import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { useLanguage, type TKey } from "@/lib/i18n";
import { usePageTitle } from "@/hooks/usePageTitle";

// The pages parents look for most, offered as a way back.
const links: { to: string; key: TKey }[] = [
  { to: "/admissions", key: "nav.admissions" },
  { to: "/fees", key: "nav.fees" },
  { to: "/events", key: "nav.events" },
  { to: "/gallery", key: "nav.gallery" },
  { to: "/contact", key: "nav.contact" },
];

const NotFound = () => {
  const { t } = useLanguage();
  usePageTitle(t("notFound.title"));
  return (
    <Layout>
      <section className="container mx-auto px-4 py-16 text-center md:py-24">
        <span className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Compass className="h-10 w-10" aria-hidden="true" />
        </span>
        <h1 className="mb-3 text-3xl font-bold text-primary md:text-4xl">{t("notFound.title")}</h1>
        <p className="mx-auto mb-8 max-w-md text-lg text-muted-foreground">{t("notFound.text")}</p>
        <Button size="lg" className="h-12 rounded-full px-8" asChild>
          <Link to="/">{t("notFound.home")}</Link>
        </Button>
        <ul className="mx-auto mt-10 flex max-w-xl flex-wrap justify-center gap-2">
          {links.map((l) => (
            <li key={l.to}>
              <Link to={l.to} className="inline-flex min-h-11 items-center rounded-full border border-primary/20 px-4 text-sm font-medium text-primary hover:bg-primary/5">
                {t(l.key)}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </Layout>
  );
};

export default NotFound;
