import Layout from "@/components/Layout";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, Download, Phone } from "lucide-react";
import EnquiryForm from "@/components/EnquiryForm";
import { useSchool, useSiteContent } from "@/hooks/useSiteContent";
import { useLanguage } from "@/lib/i18n";
import { usePageTitle } from "@/hooks/usePageTitle";

const Admissions = () => {
  const school = useSchool();
  const { admissionSteps, admissionDocuments, ageCriteria } = useSiteContent();
  const { lang, t } = useLanguage();
  usePageTitle(t("nav.admissions"));

  return (
    <Layout>
      <div className="space-y-12 md:space-y-16">
        <PageHeader
          badge={t("admissions.badge")}
          title={t("admissions.title")}
          crumb={t("nav.admissions")}
          intro={t("admissions.intro", { name: lang === "hi" ? school.nameHi : school.name })}
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button size="lg" className="h-12 rounded-full bg-secondary px-7 text-secondary-foreground hover:bg-secondary-light" asChild>
              <a href="#enquiry">{t("cta.enquire")}</a>
            </Button>
            <Button size="lg" variant="outline" className="h-12 rounded-full border-white/60 bg-white/10 px-7 text-white hover:bg-white hover:text-primary" asChild>
              <a href={school.prospectusUrl} target="_blank" rel="noopener noreferrer">
                <Download className="h-5 w-5 mr-2" aria-hidden="true" />
                {t("cta.prospectus")}
              </a>
            </Button>
          </div>
        </PageHeader>

        {/* Steps + form */}
        <section className="container mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start">
            <div>
              <h2 className="text-2xl md:text-3xl font-bold text-primary mb-8">{t("admissions.stepsTitle")}</h2>
              {/* Steps as a timeline: numbered circles joined by a line */}
              <ol>
                {admissionSteps.map((step, index) => (
                  <li key={step.title} className="relative flex gap-4 pb-7 last:pb-0">
                    {index < admissionSteps.length - 1 && (
                      <span aria-hidden className="absolute left-5 top-11 bottom-1 w-0.5 -translate-x-1/2 rounded bg-primary/20" />
                    )}
                    <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold shadow-md ring-4 ring-primary/10">
                      {index + 1}
                    </span>
                    <div className="pt-1.5">
                      <h3 className="text-lg font-semibold text-primary">{step.title}</h3>
                      <p className="text-muted-foreground">{step.description}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-8 rounded-xl border border-secondary/40 bg-secondary-lighter p-5">
                <p className="font-semibold mb-2">{t("admissions.talk")}</p>
                <a href={`tel:${school.phone}`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-lg font-bold text-primary-foreground shadow-sm hover:bg-primary-light">
                  <Phone className="h-5 w-5" aria-hidden="true" />
                  {school.phoneDisplay}
                </a>
                <p className="text-sm text-muted-foreground mt-1">{school.officeHours[0]}</p>
              </div>
            </div>
            <EnquiryForm />
          </div>
        </section>

        {/* Documents + age */}
        <section className="bg-gradient-subtle py-10 md:py-16">
          <div className="container mx-auto px-4 grid grid-cols-1 lg:grid-cols-2 gap-8">
            <Card className="shadow-school-sm border-primary/10">
              <CardHeader>
                <CardTitle className="text-2xl text-primary">{t("admissions.documentsTitle")}</CardTitle>
              </CardHeader>
              <CardContent>
                {/* A checklist parents can go through before visiting the office */}
                <ul className="space-y-2">
                  {admissionDocuments.map((doc) => (
                    <li key={doc} className="flex items-start gap-3 rounded-lg bg-muted/50 px-3 py-2.5">
                      <CheckCircle className="w-5 h-5 mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
                      <span>{doc}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
            <Card className="shadow-school-sm border-primary/10">
              <CardHeader>
                <CardTitle className="text-2xl text-primary">{t("admissions.ageTitle")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-hidden rounded-lg border border-primary/10">
                  <table className="w-full text-left">
                    <thead className="bg-primary text-primary-foreground">
                      <tr>
                        <th className="px-3 py-2.5 font-semibold">{t("admissions.ageClass")}</th>
                        <th className="px-3 py-2.5 font-semibold">{t("admissions.ageMin")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ageCriteria.map((row) => (
                        <tr key={row.className} className="border-b last:border-0 even:bg-muted/50">
                          <td className="px-3 py-2.5 font-medium">{row.className}</td>
                          <td className="px-3 py-2.5 text-muted-foreground">{row.age}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-sm text-muted-foreground mt-4">{t("admissions.class11Note")}</p>
              </CardContent>
            </Card>
          </div>
        </section>
      </div>
    </Layout>
  );
};

export default Admissions;
