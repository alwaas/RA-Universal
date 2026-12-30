import type { Metadata } from "next";
import "./globals.css";
import { ToastContainer } from "@/components/ui/Toast";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://rauniversal.in";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: "RA Universal | Handcrafted Scarves, Dupattas, Gamchas & Wholesale Textiles",
    template: "%s | RA Universal Handlooms",
  },
  description:
    "Authentic Indian ethnic handloom textiles for B2C retail & B2B wholesale. Shop breathable Men's Cotton Gamchas, Women's Dupattas, Scarves, Stoles, and Handloom Fabrics directly from weaver clusters.",
  keywords: [
    "handloom gamcha",
    "banarasi dupatta",
    "cotton scarves wholesale",
    "indian textile manufacturer",
    "b2b wholesale textiles india",
    "ra universal",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: APP_URL,
    siteName: "RA Universal Handlooms",
    title: "RA Universal | Handcrafted Scarves, Dupattas & Gamchas",
    description:
      "Direct-from-loom B2C & B2B Indian ethnic textiles across 8 handloom categories with pan-India delivery and GST invoicing.",
  },
  twitter: {
    card: "summary_large_image",
    title: "RA Universal Handlooms | Retail & Wholesale Textiles",
    description:
      "Shop authentic Bengal cotton gamchas, Banarasi & Chanderi dupattas, scarves, and wholesale loom lots.",
  },
  ...(process.env.NEXT_PUBLIC_GSC_VERIFICATION
    ? { verification: { google: process.env.NEXT_PUBLIC_GSC_VERIFICATION } }
    : {}),
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: "RA Heritage Weaves Pvt. Ltd. (RA Universal)",
        url: APP_URL,
        contactPoint: {
          "@type": "ContactPoint",
          telephone: "+91-93351-59036",
          contactType: "customer service",
          areaServed: "IN",
          availableLanguage: ["en", "hi"],
        },
        address: {
          "@type": "PostalAddress",
          streetAddress: "Handloom Heritage Cluster, Chowk",
          addressLocality: "Varanasi",
          addressRegion: "Uttar Pradesh",
          postalCode: "221001",
          addressCountry: "IN",
        },
      },
      {
        "@type": "WebSite",
        name: "RA Universal",
        url: APP_URL,
        potentialAction: {
          "@type": "SearchAction",
          target: `${APP_URL}/shop?search={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col font-sans antialiased text-neutral-900 bg-brand-secondary">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        {children}
        <ToastContainer />
      </body>
    </html>
  );
}
