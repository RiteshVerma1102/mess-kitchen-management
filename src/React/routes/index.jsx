import { createFileRoute } from "@tanstack/react-router";
import { PublicSiteShell } from "../components/public-site-shell.jsx";
import { AudienceMarquee, Faq, Features, FinalCta, Hero, HowItWorks, LoopSection, Outcomes, Pricing, ProblemSolutionSection, TestimonialsSection, } from "../features/marketing/sections.jsx";
const TITLE = "SmartMess FoodFlow — Campus Kitchen & Mess Management";
const DESCRIPTION = "Plan hostel menus, forecast every meal, scale raw rice & dal weights, check in students offline via QR, track waste and donations, and export GST-ready mess bills.";
const STRUCTURED_DATA = {
    "@context": "https://schema.org",
    "@graph": [
        {
            "@type": "Organization",
            name: "SmartMess FoodFlow",
            url: "https://foodflow.in",
            founder: {
                "@type": "Person",
                name: "Ritesh Kumar",
            },
            contactPoint: {
                "@type": "ContactPoint",
                email: "vermaritesh24106867@gmail.com",
                contactType: "customer support",
                areaServed: "IN",
                availableLanguage: ["English", "Hindi"],
            },
        },
        {
            "@type": "SoftwareApplication",
            name: "SmartMess FoodFlow | Campus Kitchen",
            applicationCategory: "BusinessApplication",
            operatingSystem: "Web",
            offers: {
                "@type": "Offer",
                price: "2999",
                priceCurrency: "INR",
            },
            description: DESCRIPTION,
        },
    ],
};
export const Route = createFileRoute("/")({
    head: () => ({
        meta: [
            { title: TITLE },
            { name: "description", content: DESCRIPTION },
            { property: "og:title", content: TITLE },
            { property: "og:description", content: DESCRIPTION },
            { property: "og:type", content: "website" },
            { name: "twitter:card", content: "summary_large_image" },
            { name: "twitter:title", content: TITLE },
            { name: "twitter:description", content: DESCRIPTION },
        ],
    }),
    component: Index,
});
function Index() {
    return (<PublicSiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}/>
      <Hero />
      <AudienceMarquee />
      <ProblemSolutionSection />
      <LoopSection />
      <Features />
      <HowItWorks />
      <Outcomes />
      <Pricing />
      <TestimonialsSection />
      <Faq />
      <FinalCta />
    </PublicSiteShell>);
}
