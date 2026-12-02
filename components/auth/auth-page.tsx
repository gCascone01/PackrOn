"use client"

import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { SiteHeader } from "@/components/site-header"
import { AuthForm } from "@/components/auth/auth-form"
import { useAuth } from "@/components/auth/auth-provider"
import { useI18n } from "@/components/locale-provider"
import { localizedPath } from "@/lib/paths"
import { RoadSceneCanvas } from "@/components/road-scene-canvas"

export function AuthPage({ mode }: { mode: "login" | "signup" }) {
  const { t, locale } = useI18n()
  const { configured } = useAuth()

  return (
    <div className="auth-page min-h-dvh bg-[#10272b]">
      <SiteHeader scenic />
      <main className="auth-scene relative isolate flex min-h-[calc(100dvh-3.5625rem)] items-center justify-center px-4 py-4 sm:px-6">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <RoadSceneCanvas themeAware />
          <div className="auth-scene-vignette absolute inset-0" aria-hidden="true" />
        </div>
        <div
          className="auth-route-panel relative z-10 w-full max-w-md"
          data-auth-mode={mode}
        >
          <section className="auth-surface rounded-3xl border p-5 sm:p-6">
            <Link
              href={localizedPath(locale, "/")}
              className="mb-4 inline-flex items-center gap-2 rounded-lg text-sm font-medium text-white/65 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <ArrowLeft className="size-4" />
              {t("authBackToPlanner")}
            </Link>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
              {mode === "login" ? t("authTitle") : t("authSignupAction")}
            </h1>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">{t("authSubtitle")}</p>
            {configured === false ? (
              <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {t("authNotConfigured")}
              </p>
            ) : (
              <AuthForm compact initialMode={mode} />
            )}
            <p className="mt-4 text-center text-sm text-muted-foreground">
              {mode === "login" ? (
                <>
                  {t("authNeedAccount")}{" "}
                  <Link href={localizedPath(locale, "/signup")} className="font-semibold text-brand hover:underline">
                    {t("authSignupAction")}
                  </Link>
                </>
              ) : (
                <>
                  {t("authAlreadyAccount")}{" "}
                  <Link href={localizedPath(locale, "/login")} className="font-semibold text-brand hover:underline">
                    {t("authLoginAction")}
                  </Link>
                </>
              )}
            </p>
          </section>
        </div>
      </main>
    </div>
  )
}
