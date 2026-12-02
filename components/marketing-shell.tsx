"use client"

import Link from "next/link"
import type { ReactNode } from "react"
import { SiteHeader } from "@/components/site-header"
import { useI18n } from "@/components/locale-provider"
import type { MessageKey } from "@/lib/i18n"
import { localizedPath } from "@/lib/paths"
import { RoadSceneCanvas } from "@/components/road-scene-canvas"

export function MarketingShell({
  eyebrow,
  title,
  intro,
  children,
  wide,
  singleScreen,
}: {
  eyebrow: MessageKey
  title: MessageKey
  intro: MessageKey
  children: ReactNode
  wide?: boolean
  singleScreen?: boolean
}) {
  const { t } = useI18n()

  return (
    <div className={`marketing-scene min-h-dvh bg-[#10272b] text-white ${singleScreen ? "marketing-single-screen" : ""}`}>
      <SiteHeader scenic />
      <main className="relative isolate min-h-[calc(100dvh-3.5625rem)] overflow-hidden">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <RoadSceneCanvas themeAware />
          <div className="auth-scene-vignette absolute inset-0" />
        </div>
        <div className={`marketing-content relative z-10 mx-auto px-4 py-10 sm:px-6 lg:py-16 ${wide ? "max-w-6xl" : "max-w-3xl"}`}>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#f1b866]">{t(eyebrow)}</p>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white text-balance drop-shadow-sm sm:text-5xl">
            {t(title)}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/70 text-pretty">{t(intro)}</p>
          <div className="marketing-content-body mt-8 sm:mt-10">{children}</div>
        </div>
      </main>
    </div>
  )
}

export function HomeCta({ label }: { label: MessageKey }) {
  const { t, locale } = useI18n()
  return (
    <Link
      href={localizedPath(locale, "/")}
      className="inline-flex h-12 items-center justify-center rounded-full bg-[#f1b866] px-6 text-sm font-bold text-[#18292c] shadow-[0_12px_42px_rgba(241,184,102,0.18)] transition hover:-translate-y-0.5 hover:bg-[#f5c77e] hover:shadow-[0_16px_50px_rgba(241,184,102,0.26)] motion-reduce:transform-none motion-reduce:transition-none"
    >
      {t(label)}
    </Link>
  )
}
