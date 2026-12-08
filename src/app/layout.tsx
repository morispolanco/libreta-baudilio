import type { Metadata } from "next";
import { Inter, Lora } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const lora = Lora({
  subsets: ["latin"],
  variable: "--font-lora",
  display: "swap",
});

function getSafeSiteUrl(): URL {
  const raw = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    "https://la-libreta-de-baudilio.vercel.app"
  ).trim();
  const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    return new URL(normalized);
  } catch {
    return new URL("https://la-libreta-de-baudilio.vercel.app");
  }
}

export const metadata: Metadata = {
  metadataBase: getSafeSiteUrl(),
  title: {
    default: "La libreta de Baudilio · Novela por entregas de Moris Polanco",
    template: "%s · La libreta de Baudilio",
  },
  description:
    "Novela por entregas semanales de Moris Polanco ambientada entre Asunción Mita y la Ciudad de Guatemala. Nueva entrega todos los martes a las 8:00 a.m.",
  openGraph: {
    title: "La libreta de Baudilio · Novela por entregas",
    description:
      "Hay preguntas que llegan a la hora exacta en que a uno ya se le acabaron las ganas de mentir. Nueva entrega todos los martes a las 8:00 a.m.",
    type: "website",
    locale: "es_GT",
    siteName: "La libreta de Baudilio",
    images: [
      {
        url: "/images/hero-corredor.jpg",
        width: 1600,
        height: 900,
        alt: "El corredor de Asunción Mita al atardecer con el volcán Suchitán al fondo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "La libreta de Baudilio · Novela por entregas",
    description:
      "Hay preguntas que llegan a la hora exacta en que a uno ya se le acabaron las ganas de mentir. Nueva entrega todos los martes a las 8:00 a.m.",
    images: ["/images/hero-corredor.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${inter.variable} ${lora.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
