import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { cookies } from "next/headers";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "GardenPro Trpasliczech", template: "%s · GardenPro Trpasliczech" },
  description: "Zahrádkářský deník: plánovač zahrady, kalendář prací, katalog plodin a počasí s upozorněními.",
  applicationName: "GardenPro Trpasliczech",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "GardenPro Trpasliczech", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#2E7D32" },
    { media: "(prefers-color-scheme: dark)", color: "#0F1712" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/** Theme and font size are mirrored from preferences into cookies so the first paint is right. */
export default async function RootLayout({ children }: LayoutProps<"/">) {
  const store = await cookies();
  const theme = store.get("zc-theme")?.value;
  const font = store.get("zc-font")?.value;
  return (
    <html
      lang="cs"
      className={`${jakarta.variable} antialiased`}
      data-theme={theme === "light" || theme === "dark" ? theme : undefined}
      data-font={font === "large" || font === "xlarge" ? font : undefined}
    >
      <body>
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
