import { Geist, Geist_Mono, Inter, Roboto } from "next/font/google"
import type { Metadata, Viewport } from "next"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { MotionProvider } from "@/components/motion/motion-provider"
import { MobileBackProvider } from "@/components/ui/mobile-back"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Ozma",
  icons: {
    apple: "/apple-touch-icon.png",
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
    { media: "(prefers-color-scheme: light)", color: "#F5F7F2" },
    { media: "(prefers-color-scheme: dark)", color: "#101512" },
  ],
}

const robotoHeading = Roboto({ subsets: ["latin"], variable: "--font-heading" })

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" })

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
        inter.variable,
        robotoHeading.variable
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
