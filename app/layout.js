import "./globals.css";
import { Fraunces, Inter, Noto_Sans_Devanagari, Noto_Serif_Devanagari } from "next/font/google";
import { getSiteUrl } from "../lib/seo";
import { I18nProvider } from "../components/i18n-provider";

const display = Fraunces({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-fraunces",
});

const body = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  display: "swap",
  variable: "--font-devanagari",
});

const devanagariSerif = Noto_Serif_Devanagari({
  subsets: ["devanagari"],
  display: "swap",
  variable: "--font-deva-serif",
});

const siteUrl = getSiteUrl();

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Pitho Bazaar — Your catalog on WhatsApp.",
    template: "%s | Pitho Bazaar",
  },
  description:
    "Give any local business a simple catalog link and QR. Customers order or enquire on WhatsApp with no app download.",
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "Pitho Bazaar",
    title: "Pitho Bazaar — Your catalog on WhatsApp.",
    description: "Simple digital catalog + QR for local businesses. Orders and enquiries go to WhatsApp.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Pitho Bazaar",
    description: "Your catalog on WhatsApp.",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en-IN"
      className={`${display.variable} ${body.variable} ${devanagari.variable} ${devanagariSerif.variable}`}
    >
      <body>
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
