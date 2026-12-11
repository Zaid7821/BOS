import Layout from "@/components/Layout";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin, Phone, Mail, Clock, Send, MessageCircle, Navigation } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";
import { useSchool } from "@/hooks/useSiteContent";
import { api } from "@/lib/api";
import { trackEvent } from "@/lib/analytics";
import { useLanguage } from "@/lib/i18n";
import { usePageTitle } from "@/hooks/usePageTitle";

const emptyForm = { name: "", email: "", phone: "", subject: "", message: "" };

const Contact = () => {
  const school = useSchool();
  const { t } = useLanguage();
  usePageTitle(t("nav.contact"));

  const mapQuery = encodeURIComponent(school.mapQuery);
  const whatsappHref = `https://wa.me/${school.whatsapp}?text=${encodeURIComponent(t("whatsapp.message"))}`;

  const [form, setForm] = useState(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<{ success?: boolean; message?: string }>({});

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((prev) => ({ ...prev, [e.target.id]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject) {
      setStatus({ success: false, message: t("contact.chooseSubject") });
      return;
    }
    setIsSubmitting(true);
    setStatus({});
    const res = await api("/api/contact", { method: "POST", body: JSON.stringify(form) });
    if (res.success) {
      trackEvent("contact_form_submit", { subject: form.subject });
      setForm(emptyForm);
    }
    setStatus({ success: res.success, message: res.message });
    setIsSubmitting(false);
  };

  return (
    <Layout>
      <div className="space-y-12 md:space-y-16">
        <PageHeader badge={t("contact.badge")} title={t("contact.title")} crumb={t("nav.contact")} intro={t("contact.intro")} />

        {/* Quick actions + details */}
        <section className="container mx-auto px-4">
          {/* One-tap actions: three app-style tiles in a row, even on small phones */}
          <div className="mb-8 grid grid-cols-3 gap-2 sm:gap-4 md:mb-10">
            {[
              { href: `tel:${school.phone}`, label: t("cta.call"), Icon: Phone, color: "bg-primary text-primary-foreground", external: false },
              { href: whatsappHref, label: t("cta.whatsapp"), Icon: MessageCircle, color: "bg-[#25D366] text-white", external: true },
              { href: `https://www.google.com/maps/dir/?api=1&destination=${mapQuery}`, label: t("cta.directions"), Icon: Navigation, color: "bg-secondary text-secondary-foreground", external: true },
            ].map(({ href, label, Icon, color, external }) => (
              <a
                key={label}
                href={href}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border border-primary/10 bg-card p-3 text-center shadow-school-sm transition hover:shadow-school-md active:scale-95"
              >
                <span className={`flex h-11 w-11 items-center justify-center rounded-full ${color}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-[13px] font-semibold leading-tight sm:text-base">{label}</span>
              </a>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[2fr_3fr] gap-8">
            {/* Visit us: all the details in one card */}
            <div className="divide-y divide-border/70 rounded-2xl border border-primary/10 bg-card px-5 shadow-school-sm">
              <div className="flex gap-4 py-4">
                <MapPin className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <h2 className="font-semibold text-primary">{t("contact.address")}</h2>
                  <p className="text-muted-foreground">{school.addressLines.join(", ")}</p>
                </div>
              </div>
              <div className="flex gap-4 py-4">
                <Phone className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <h2 className="font-semibold text-primary">{t("contact.phone")}</h2>
                  <a href={`tel:${school.phone}`} className="text-muted-foreground hover:text-primary hover:underline">
                    {school.phoneDisplay}
                  </a>
                </div>
              </div>
              <div className="flex gap-4 py-4">
                <Mail className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <h2 className="font-semibold text-primary">{t("contact.email")}</h2>
                  <a href={`mailto:${school.email}`} className="text-muted-foreground hover:text-primary hover:underline">
                    {school.email}
                  </a>
                </div>
              </div>
              <div className="flex gap-4 py-4">
                <Clock className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <h2 className="font-semibold text-primary">{t("contact.hours")}</h2>
                  {school.officeHours.map((h) => (
                    <p key={h} className="text-muted-foreground">{h}</p>
                  ))}
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-primary/10 shadow-school-sm min-h-[260px] md:min-h-[320px]">
              <iframe
                title={`Map showing ${school.name}`}
                src={`https://maps.google.com/maps?q=${mapQuery}&z=15&output=embed`}
                className="h-full min-h-[260px] md:min-h-[320px] w-full"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </section>

        {/* Contact form */}
        <section className="container mx-auto px-4">
          <div className="max-w-2xl mx-auto">
            <Card className="shadow-school-lg border-primary/10">
              <CardHeader>
                <CardTitle className="text-2xl text-primary">{t("contact.formTitle")}</CardTitle>
                <CardDescription>
                  {t("contact.formDesc")}{" "}
                  <Link to="/admissions#enquiry" className="font-semibold text-primary underline underline-offset-2">{t("contact.formLink")}</Link>
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="name">{t("contact.name")} *</Label>
                    <Input id="name" value={form.name} onChange={handleChange} required maxLength={120} />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="email">{t("contact.email")} *</Label>
                      <Input id="email" type="email" value={form.email} onChange={handleChange} required maxLength={160} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">{t("contact.phoneLabel")}</Label>
                      <Input id="phone" type="tel" inputMode="numeric" pattern="[0-9+\-\s]{10,15}" value={form.phone} onChange={handleChange} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="subject">{t("contact.subject")} *</Label>
                    <Select value={form.subject} onValueChange={(v) => setForm((p) => ({ ...p, subject: v }))}>
                      <SelectTrigger id="subject">
                        <SelectValue placeholder={t("contact.chooseSubject")} />
                      </SelectTrigger>
                      <SelectContent>
                        {/* Values are saved with the message, so they stay in English; only the labels change. */}
                        <SelectItem value="admissions">{t("contact.subjectAdmissions")}</SelectItem>
                        <SelectItem value="visit">{t("contact.subjectVisit")}</SelectItem>
                        <SelectItem value="fees">{t("contact.subjectFees")}</SelectItem>
                        <SelectItem value="academics">{t("contact.subjectAcademics")}</SelectItem>
                        <SelectItem value="general">{t("contact.subjectGeneral")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="message">{t("contact.message")} *</Label>
                    <Textarea id="message" rows={5} value={form.message} onChange={handleChange} required maxLength={3000} />
                  </div>
                  <Button type="submit" variant="hero" className="w-full text-base py-3" disabled={isSubmitting}>
                    <Send className="w-5 h-5 mr-2" aria-hidden="true" />
                    {isSubmitting ? t("form.sending") : t("contact.send")}
                  </Button>
                  {status.message && (
                    <p role="status" className={`text-sm ${status.success ? "text-green-700" : "text-red-600"}`}>
                      {status.message}
                    </p>
                  )}
                </form>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Helpful links */}
        <section className="container mx-auto px-4">
          <h2 className="text-2xl md:text-3xl font-bold text-primary mb-8 text-center">{t("contact.quickTitle")}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { title: t("contact.quick1Title"), text: t("contact.quick1Text"), to: "/admissions", cta: t("contact.quick1Cta") },
              { title: t("contact.quick2Title"), text: t("contact.quick2Text"), to: "/fees", cta: t("contact.quick2Cta") },
              { title: t("contact.quick3Title"), text: t("contact.quick3Text"), to: "/academics", cta: t("contact.quick3Cta") },
            ].map((item) => (
              <Card key={item.to} className="text-center shadow-school-sm border-primary/10">
                <CardHeader>
                  <CardTitle className="text-primary">{item.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground mb-4">{item.text}</p>
                  <Button variant="outline" size="sm" asChild>
                    <Link to={item.to}>{item.cta}</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </Layout>
  );
};

export default Contact;
