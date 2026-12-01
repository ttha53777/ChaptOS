import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Fraunces } from "next/font/google";
import "./globals.css";
import "./paper-aesthetic.css";
import "./paper-overlays.css";
import "./paper-programming.css";
import "./paper-tasks.css";
import "./paper-chapter.css";
import "./paper-templates.css";
import "./paper-chat.css";
import "./paper-chat-forms.css";
import "./paper-chat-kit.css";
import "./paper-treasury.css";
import "./paper-dues.css";
import "./paper-docs.css";
import "./paper-parties.css";
import "./paper-settings.css";
import "./paper-checkin.css";
import "./paper-billing.css";
import "./paper-doors.css";
import { ChapterProvider } from "./context/ChapterContext";
import { ChatWidgetGate } from "./components/ChatWidgetGate";
import { SemesterGate } from "./components/SemesterGate";
import { TermsGate } from "./components/TermsGate";
import { LiveCheckInGate } from "./components/LiveCheckInGate";
import { ToastProvider } from "./components/dashboard/Toast";
import { APP_THEME_BOOT } from "@/lib/theme";
import { landingFontClass } from "./components/landing/fonts";
import { PaperSprite } from "./components/paper/PaperIcon";
import { SIDEBAR_RAIL_BOOT } from "@/lib/sidebar-rail";
import { SiteAnalytics } from "./components/SiteAnalytics";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Editorial serif used only by the pre-auth pages (login / join / welcome /
// create) via --font-fraunces. The dashboard never references
// it, so loading it here costs the authed app nothing at runtime.
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ChaptOS",
  description: "Chapter operations dashboard",
};

// viewportFit:cover unlocks env(safe-area-inset-*) on notched iPhones.
// interactiveWidget:resizes-content tells Android Chrome to shrink the layout
// viewport when the keyboard opens (pairs with 100dvh on the chat panel).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#07090f",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      // /create's theme boot script stamps data-crf-theme here before hydration
      // (see lib/onboarding/create-theme.ts), which React would otherwise report
      // as a server/client attribute mismatch, and APP_THEME_BOOT (lib/theme.ts)
      // does the same with data-theme (SIDEBAR_RAIL_BOOT with data-sb). Same reason next-themes requires this.
      // Only ever affects attributes on <html> itself.
      suppressHydrationWarning
      // A prop, not a boot-script stamp: React strips every attribute off <html>
      // whenever it mounts a fresh one (after global-error, e.g. the chunk-load
      // failure an open tab hits on every deploy) and restores only its props.
      // As a script-set attribute it was wiped and the paper styles stopped
      // matching: every rule in app/paper-*.css is keyed off this attribute.
      data-aesthetic="paper"
      className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} ${landingFontClass} h-full antialiased`}
    >
      {/* Blocking, before any paint: stamps data-theme so ivory never flashes
          dusk, and data-sb so a collapsed sidebar never flashes open. */}
      <head><script dangerouslySetInnerHTML={{ __html: APP_THEME_BOOT + SIDEBAR_RAIL_BOOT }} /></head>
      <body suppressHydrationWarning className="min-h-full flex flex-col"><PaperSprite /><ToastProvider><ChapterProvider><LiveCheckInGate>{children}</LiveCheckInGate><SemesterGate /><TermsGate /><ChatWidgetGate /></ChapterProvider></ToastProvider><SiteAnalytics /></body>
    </html>
  );
}
