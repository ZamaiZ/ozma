import { Geist_Mono, Manrope } from "next/font/google"
import type { Metadata, Viewport } from "next"

import "./globals.css"
import { ThemeProvider } from "@/components/theme/theme-provider"
import { MotionProvider } from "@/components/motion/motion-provider"
import { MobileBackProvider } from "@/components/ui/mobile-back"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Ozma",
  icons: {
    icon: [
      {
        url: "/brand/favicon/favicon.ico",
        type: "image/x-icon",
      },
      {
        url: "/brand/favicon/favicon.svg",
        type: "image/svg+xml",
        sizes: "any",
      },
    ],
    apple: "/brand/app-icons/ios/dark-apple-touch-icon-180.png",
  },
  appleWebApp: {
    capable: true,
    title: "Ozma",
    statusBarStyle: "default",
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F6F3" },
    { media: "(prefers-color-scheme: dark)", color: "#0E0E11" },
  ],
}

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
})

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontMono.variable,
        "font-sans",
        manrope.variable
      )}
    >
      <body>
        <ThemeProvider>
          <MotionProvider>
            <MobileBackProvider>{children}</MobileBackProvider>
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
