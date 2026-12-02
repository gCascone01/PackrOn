"use client"

import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"
import { RoadSceneCanvas } from "@/components/road-scene-canvas"
import { AuthForm } from "./auth-form"
import { useI18n } from "@/components/locale-provider"

export function AuthDialog({
  open,
  onClose,
  initialMode,
  returnTo,
  onSignupSuccess,
}: {
  open: boolean
  onClose: () => void
  initialMode?: "login" | "signup"
  returnTo?: string
  onSignupSuccess?: () => void
}) {
  const { t } = useI18n()
  const [mounted, setMounted] = useState(false)
  const [present, setPresent] = useState(open)

  useEffect(() => {
    setMounted(true)
    return () => setMounted(false)
  }, [])

  useEffect(() => {
    if (open) {
      setPresent(true)
      return
    }
    if (!present) return

    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 240
    const timeout = window.setTimeout(() => setPresent(false), delay)
    return () => window.clearTimeout(timeout)
  }, [open, present])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    document.body.style.overflow = "hidden"
    return () => {
      window.removeEventListener("keydown", onKey)
      document.body.style.overflow = ""
    }
  }, [open, onClose])

  if (!present || !mounted) return null

  // Portal to document.body: callers live inside transformed/filtered
  // ancestors (e.g. the sticky blurred header), which would otherwise trap
  // `position: fixed` and break viewport centering.
  return createPortal(
    <div
      className="auth-dialog-root fixed inset-0 z-50 isolate overflow-y-auto bg-[#10272b]"
      role="dialog"
      aria-modal="true"
      aria-label={t("authTitle")}
      data-auth-closing={open ? undefined : "true"}
    >
      <RoadSceneCanvas themeAware />
      <div className="auth-scene-vignette pointer-events-none absolute inset-0" aria-hidden="true" />
      <button
        type="button"
        aria-label={t("authClose")}
        onClick={onClose}
        className="auth-dialog-backdrop absolute inset-0 cursor-default bg-black/25 backdrop-blur-[2px]"
      />
      <div className="relative z-10 flex min-h-full items-center justify-center px-4 py-6 sm:p-8">
        <div className="auth-surface auth-dialog-panel relative w-full max-w-md rounded-3xl border p-5 sm:p-6">
          <button
            type="button"
            onClick={onClose}
            aria-label={t("authClose")}
            className="absolute right-4 top-4 inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
          <h2 className="font-display text-xl font-bold tracking-tight text-foreground">{t("authTitle")}</h2>
          <p className="mb-4 mt-1 text-sm text-muted-foreground">{t("authSubtitle")}</p>
          <AuthForm
            compact
            initialMode={initialMode}
            returnTo={returnTo}
            onSuccess={onClose}
            onSignupSuccess={onSignupSuccess}
          />
        </div>
      </div>
    </div>,
    document.body,
  )
}
