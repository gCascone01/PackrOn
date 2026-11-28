"use client"

import Image from "next/image"
import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { LanguageSwitcher } from "@/components/language-switcher"
import { ThemeToggle } from "@/components/theme-toggle"
import { UserMenu } from "@/components/auth/user-menu"
import { useI18n } from "@/components/locale-provider"
import { localizedPath } from "@/lib/paths"
import { cn } from "@/lib/utils"

const NAV = [
  { href: "/how-it-works", key: "navHow" as const },
  { href: "/examples", key: "navExamples" as const },
]

export function SiteHeader({
  onBrandClick,
  scenic = false,
}: {
  onBrandClick?: () => void
  scenic?: boolean
}) {
  const { t, locale } = useI18n()
  const pathname = usePathname()
  const [ready, setReady] = useState(false)
  const homeHref = localizedPath(locale, "/")
  const isHome = pathname === homeHref || pathname === `/${locale}`
  const isScenic = isHome || scenic

  useEffect(() => {
    setReady(true)
  }, [])

  return (
    <header className={cn(
      "sticky top-0 z-30 border-b backdrop-blur-xl transition-colors",
      isScenic
        ? "home-site-header border-white/10 bg-[#10272b]/75"
        : "border-border/70 bg-background/80 backdrop-blur-md",
    )}>
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link
          href={homeHref}
          onClick={onBrandClick}
          className={cn("flex items-center gap-3", isHome && "pointer-events-none")}
          aria-label="PackrOn home"
        >
          {!isHome && !scenic ? (
            <Image
              src="/logo.png"
              alt="PackrOn logo"
              width={80}
              height={80}
              priority
              className="h-9 w-9 object-contain"
            />
          ) : null}
          <span className={cn(
            "font-display text-xl font-extrabold tracking-tight sm:text-[1.65rem]",
            isScenic ? "text-white" : "text-foreground",
          )}>
            Packr<span className={isScenic ? "text-[#f1b866]" : "text-brand"}>On</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium lg:flex">
          {NAV.map((item) => {
            const href = localizedPath(locale, item.href)
            const active = ready && pathname === href
            return (
              <Link
                key={item.href}
                href={href}
                className={cn(
                  "transition",
                  isScenic
                    ? active ? "text-white" : "text-white/65 hover:text-white"
                    : active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t(item.key)}
              </Link>
            )
          })}
        </nav>
        <div className={cn("flex items-center gap-2", isScenic && "home-header-actions")}>
          <ThemeToggle />
          <LanguageSwitcher />
          <UserMenu />
        </div>
      </div>
    </header>
  )
}
