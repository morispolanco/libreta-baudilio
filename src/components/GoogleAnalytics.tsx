"use client";

import Script from "next/script";

export default function GoogleAnalytics({ gaId }: { gaId?: string }) {
  const cleanId = (gaId || "").trim();
  if (!cleanId || !/^G-[A-Z0-9]+$/i.test(cleanId)) {
    return null;
  }

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${cleanId}`}
        strategy="afterInteractive"
      />
      <Script id="baudilio-ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${cleanId}', { anonymize_ip: true });
        `}
      </Script>
    </>
  );
}
