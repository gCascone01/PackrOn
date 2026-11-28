"use client"

import { useEffect, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { KeyRound, LogIn, UserPlus, Loader2 } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { isSupabaseConfigured } from "@/lib/supabase/config"
import { getPasskeyErrorCode, isPasskeyCancelled } from "@/lib/passkeys"
import { defaultUsername } from "@/lib/username"
import { localizedPath } from "@/lib/paths"
import { useI18n } from "@/components/locale-provider"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type Mode = "login" | "signup"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function AuthForm({
  initialMode = "login",
  onSuccess,
  onSignupSuccess,
  returnTo,
  compact = false,
}: {
  initialMode?: Mode
  onSuccess?: () => void
  onSignupSuccess?: () => void
  returnTo?: string
  compact?: boolean
}) {
  const { t, locale } = useI18n()
  const router = useRouter()
  const [mode, setMode] = useState<Mode>(initialMode)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [passkeyPending, setPasskeyPending] = useState(false)
  // Gated in a mount effect (not the useState initializer) so server and
  // client render the same thing on first paint — no hydration mismatch.
  const [passkeySupported, setPasskeySupported] = useState(false)

  const configured = isSupabaseConfigured()

  useEffect(() => {
    setPasskeySupported(typeof window.PublicKeyCredential !== "undefined")
  }, [])

  const passkeyError = (error: unknown): string | null => {
    // A dismissed browser prompt is not an error — stay silent.
    if (isPasskeyCancelled(error)) return null
    const code = getPasskeyErrorCode(error)
    if (code === "passkey_disabled") return t("authPasskeyUnavailable")
    const raw = error instanceof Error ? error.message : ""
    const low = `${raw} ${code}`.toLowerCase()
    if (low.includes("does not support webauthn") || low.includes("not supported"))
      return t("authPasskeyUnsupported")
    if (code === "webauthn_credential_not_found" || low.includes("no passkey"))
      return t("authPasskeyNotFound")
    return raw.length > 200 || raw.length === 0 ? t("authGenericError") : raw
  }

  const signInWithPasskey = async () => {
    if (!configured) {
      setServerError(t("authNotConfigured"))
      return
    }
    setFieldError(null)
    setServerError(null)
    setPasskeyPending(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase.auth.signInWithPasskey()
      if (error) {
        const mapped = passkeyError(error)
        if (mapped) setServerError(mapped)
        return
      }
      if (data.session) {
        onSuccess?.()
        router.push(localizedPath(locale, "/trips"))
        router.refresh()
      } else {
        setServerError(t("authGenericError"))
      }
    } catch (err) {
      const mapped = passkeyError(err)
      if (mapped) setServerError(mapped)
    } finally {
      setPasskeyPending(false)
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setFieldError(null)
    setServerError(null)

    const cleanEmail = email.trim().toLowerCase()
    if (!EMAIL_RE.test(cleanEmail)) {
      setFieldError(t("authInvalidEmail"))
      return
    }
    if (password.length < 8) {
      setFieldError(t("authPasswordShort"))
      return
    }
    if (!configured) {
      setServerError(t("authNotConfigured"))
      return
    }

    setPending(true)
    try {
      const supabase = createClient()
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { data: { username: defaultUsername(cleanEmail) } },
        })
        if (error) throw error
        if (data.session) {
          onSuccess?.()
          onSignupSuccess?.()
          if (!returnTo) router.push(localizedPath(locale, "/trips"))
          router.refresh()
        } else {
          setServerError(t("authGenericError"))
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        })
        if (error) throw error
        onSuccess?.()
        if (!returnTo) router.push(localizedPath(locale, "/trips"))
        router.refresh()
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : t("authGenericError")
      const code =
        err && typeof err === "object" && "code" in err
          ? String((err as { code?: unknown }).code ?? "").toLowerCase()
          : ""
      const status =
        err && typeof err === "object" && "status" in err
          ? Number((err as { status?: unknown }).status)
          : NaN
      const low = `${raw} ${code}`.toLowerCase()
      if (low.includes("invalid login credentials")) setServerError(t("authWrongCredentials"))
      else if (low.includes("already registered") || low.includes("user already")) setServerError(t("authAlreadyRegistered"))
      // Supabase returns 429 for several distinct limits. The built-in email
      // provider allows 2 emails/hour project-wide (`over_email_send_rate_limit`),
      // which needs an hour-long wait / custom SMTP — not the generic "a minute".
      else if (
        code === "over_email_send_rate_limit" ||
        low.includes("email rate limit") ||
        low.includes("over_email")
      )
        setServerError(t("authEmailRateLimited"))
      else if (low.includes("rate limit") || low.includes("too many requests") || low.includes("over_request") || status === 429)
        setServerError(t("authRateLimited"))
      else setServerError(raw.length > 200 ? t("authGenericError") : raw)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className={cn("flex flex-col gap-4", compact ? "" : "mx-auto w-full max-w-md")}>
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/60 p-1" role="tablist" aria-label={t("authTitle")}>
        {(["login", "signup"] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m)
              setServerError(null)
              setFieldError(null)
            }}
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition-all duration-300 ease-out",
              mode === m ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {m === "login" ? <LogIn className="size-4" /> : <UserPlus className="size-4" />}
            {m === "login" ? t("authLogin") : t("authSignup")}
          </button>
        ))}
      </div>

      <div key={mode} className="auth-mode-panel flex flex-col gap-4" data-auth-mode={mode}>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="auth-email" className="text-sm font-medium text-foreground">
              {t("authEmail")}
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none transition-all duration-200 placeholder:text-muted-foreground hover:border-brand/45 focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="auth-password" className="text-sm font-medium text-foreground">
              {t("authPassword")}
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="h-11 rounded-xl border border-input bg-background px-3.5 text-sm text-foreground outline-none transition-all duration-200 placeholder:text-muted-foreground hover:border-brand/45 focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20"
            />
            <p className="text-xs text-muted-foreground">{t("authPasswordHint")}</p>
          </div>

          {fieldError ? (
            <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {fieldError}
            </p>
          ) : null}
          {serverError ? (
            <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </p>
          ) : null}
          <Button type="submit" size="lg" disabled={pending || passkeyPending} className="h-11 w-full rounded-xl">
            {pending ? <Loader2 className="size-4 animate-spin" /> : mode === "login" ? <LogIn className="size-4" /> : <UserPlus className="size-4" />}
            {pending ? t("authWorking") : mode === "login" ? t("authLoginAction") : t("authSignupAction")}
          </Button>
          <p className="text-center text-xs leading-relaxed text-muted-foreground">{t("authSecurityNote")}</p>
        </form>

        {configured && passkeySupported && mode === "login" ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-border" />
              <span className="text-xs font-medium text-muted-foreground">{t("authPasskeyOr")}</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={pending || passkeyPending}
              onClick={signInWithPasskey}
              className="h-11 w-full rounded-xl"
            >
              {passkeyPending ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
              {passkeyPending ? t("authPasskeyWorking") : t("authPasskeyButton")}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
