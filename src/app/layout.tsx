import type { Metadata, Viewport } from "next";
import { Vazirmatn } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers";
import { Header, Footer, FloatingAssistant } from "@/components/site-header";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  variable: "--font-vazirmatn",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "کتابینو | سامانه مدیریت هوشمند کتابخانه",
    template: "%s | کتابینو",
  },
  description:
    "کتابینو، سامانه مدیریت هوشمند کتابخانه؛ جست‌وجوی کتاب، امانت، رزرو، پیشنهاد هوشمند و دستیار کتابیار. کتاب بعدی زندگی‌ات را پیدا کن.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#020617" },
  ],
};

const themeInitScript = `
(function () {
  try {
    var stored = localStorage.getItem("ketabino-theme");
    var dark = stored === "dark" || ((!stored || stored === "system") && window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (dark) {
      document.documentElement.classList.add("dark");
      document.documentElement.style.colorScheme = "dark";
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className={vazirmatn.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-slate-50 font-[family-name:var(--font-vazirmatn),system-ui,sans-serif] text-slate-900 antialiased selection:bg-slate-900 selection:text-white dark:bg-slate-950 dark:text-slate-100 dark:selection:bg-slate-100 dark:selection:text-slate-900">
        <AppProviders>
          <div className="flex min-h-screen flex-col">
            <Header />
            <main className="flex-1">{children}</main>
            <Footer />
            <FloatingAssistant />
          </div>
        </AppProviders>
      </body>
    </html>
  );
}
