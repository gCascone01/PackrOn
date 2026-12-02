"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2, X } from "lucide-react"
import { SiteHeader } from "@/components/site-header"
import { ResultView } from "@/components/result/result-view"
import { AuthDialog } from "@/components/auth/auth-dialog"
import { useAuth } from "@/components/auth/auth-provider"
import { useI18n } from "@/components/locale-provider"
import { localizedPath } from "@/lib/paths"
import type { Itinerary } from "@/lib/types"
import { isItinerary, type SavedTrip } from "@/lib/trips"
import { Button } from "@/components/ui/button"
import { useGuestTrips } from "@/hooks/use-guest-trips"

export function SavedTripView({ tripId, publicView = false }: { tripId: string; publicView?: boolean }) {
  const { t, locale } = useI18n()
  const router = useRouter()
  const { user, loading: authLoading, configured } = useAuth()
  const { addTrip, removeTrip } = useGuestTrips()
  const [itinerary, setItinerary] = useState<Itinerary | null>(null)
  const [tripOwnerId, setTripOwnerId] = useState<string | null>(null)
  const [isFavorite, setIsFavorite] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [claimIntent, setClaimIntent] = useState(false)
  const claimAttempted = useRef(false)
  // The guest signup pill floats over the map/nav area — dismissable per
  // tab session (lazy initializer is SSR-safe: no window on the server).
  const [bannerDismissed, setBannerDismissed] = useState(() => {
    try {
      return typeof window !== "undefined" && window.sessionStorage.getItem("packron-guest-banner-dismissed") === "1"
    } catch {
      return false
    }
  })
  const dismissBanner = () => {
    setBannerDismissed(true)
    try {
      window.sessionStorage.setItem("packron-guest-banner-dismissed", "1")
    } catch {
      // Private mode — in-memory dismissal is enough.
    }
  }

  const homeHref = localizedPath(locale, "/")
  const tripsHref = localizedPath(locale, "/trips")

  useEffect(() => {
    if (authLoading) return
    if (!configured || (!publicView && !user)) return
    setItinerary(null)
    setTripOwnerId(null)
    setIsFavorite(false)
    setError(null)
    let cancelled = false
    const load = async () => {
      try {
        const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}`)
        const data = (await res.json()) as { trip?: SavedTrip; error?: string }
        if (!res.ok || !data.trip || !isItinerary(data.trip.data)) {
          if (data.error === "setup_required") throw new Error(t("tripsSetupRequired"))
          throw new Error(res.status === 404 ? t("sharedInvalid") : t("tripsLoadFail"))
        }
        if (!cancelled) {
          setItinerary(data.trip.data)
          setTripOwnerId(data.trip.user_id)
          setIsFavorite(Boolean(data.trip.is_favorite))
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : t("tripsLoadFail"))
      }
    }
    void load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, configured, publicView, user, tripId])

  useEffect(() => {
    if (publicView && !authLoading && !user && itinerary && tripOwnerId === null) {
      addTrip({
        id: tripId,
        title: itinerary.title,
        destination: itinerary.mode === "city" ? itinerary.origin : "",
      })
    }
  }, [addTrip, authLoading, itinerary, publicView, tripId, tripOwnerId, user])

  useEffect(() => {
    if (!publicView || authLoading || !user || !itinerary || tripOwnerId !== null || !claimIntent || claimAttempted.current) {
      return
    }
    claimAttempted.current = true
    const claim = async () => {
      try {
        const response = await fetch("/api/trips/claim", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tripId }),
        })
        if (!response.ok) throw new Error("Trip claim failed")
        setTripOwnerId(user.id)
        removeTrip(tripId)
        setClaimIntent(false)
      } catch {
        claimAttempted.current = false
        console.error("[trips] claim request failed")
      }
    }
    void claim()
  }, [authLoading, claimIntent, itinerary, publicView, removeTrip, tripId, tripOwnerId, user])

  if (authLoading) {
    return (
      <div className="itinerary-theme min-h-screen">
        <SiteHeader scenic />
        <main className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-16 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> {t("authWorking")}
        </main>
      </div>
    )
  }

  if (!configured) {
    return (
      <div className="itinerary-theme min-h-screen">
        <SiteHeader scenic />
        <main className="mx-auto max-w-3xl px-4 py-16">
          <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {t("authNotConfigured")}
          </p>
        </main>
      </div>
    )
  }

  if (!user && !publicView) {
    return (
      <div className="itinerary-theme min-h-screen">
        <SiteHeader scenic />
        <main className="mx-auto max-w-md px-4 py-16 text-center">
          <p className="text-sm text-muted-foreground">{t("tripsSignInPrompt")}</p>
          <Button size="lg" className="mt-4" onClick={() => setDialogOpen(true)}>
            {t("authLogin")}
          </Button>
          <AuthDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
        </main>
      </div>
    )
  }

  if (error || (itinerary === null && error !== null)) {
    return (
      <div className="itinerary-theme min-h-screen">
        <SiteHeader scenic />
        <main className="mx-auto max-w-3xl px-4 py-16">
          <p role="alert" className="text-base text-muted-foreground">{error ?? t("sharedInvalid")}</p>
          <Button size="lg" className="mt-6" onClick={() => router.push(tripsHref)}>
            {t("authMyTrips")}
          </Button>
        </main>
      </div>
    )
  }

  if (!itinerary) {
    return (
      <div className="itinerary-theme min-h-screen">
        <SiteHeader scenic />
        <main className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-16 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> {t("sharedLoading")}
        </main>
      </div>
    )
  }

  return (
    <div className="itinerary-theme min-h-screen">
    <SiteHeader scenic onBrandClick={() => router.push(homeHref)} />
      {publicView ? (
        <AuthDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          initialMode="signup"
          returnTo={localizedPath(locale, `/trip/${encodeURIComponent(tripId)}`)}
          onSignupSuccess={() => setClaimIntent(true)}
        />
      ) : null}
      <ResultView
        key={tripId}
        initial={itinerary}
        onBack={() => router.push(publicView ? homeHref : tripsHref)}
        savedId={tripId}
        initialIsFavorite={isFavorite}
        shareUrl={localizedPath(locale, `/trip/${encodeURIComponent(tripId)}`)}
        // A foreign-owned row can never be favourited (PATCH is owner-only):
        // offer "save an owned copy" instead of the toggle. Orphans stay
        // toggleable — the button claims them on first tap.
        showFavoriteButton={(!publicView || Boolean(user)) && (tripOwnerId === null || tripOwnerId === user?.id)}
        showSaveCopyButton={tripOwnerId !== null && tripOwnerId !== user?.id && Boolean(user)}
        onSaveCopy={(id) => router.push(localizedPath(locale, `/trips/${encodeURIComponent(id)}`))}
        // Foreign-owned rows reject PUT for everyone but the owner: warn on
        // edits even when logged out (the guest text points at signup, which
        // leads to the save-copy flow above once a session exists).
        showEditsNotSavedNotice={tripOwnerId !== null && tripOwnerId !== user?.id}
      />
      {/* Signup banner for every logged-out public viewer: orphans get claimed
        after signup, foreign-owned trips get the save-copy flow instead. */}
      {publicView && !user && !bannerDismissed ? (
        <div className="guest-trip-banner fixed bottom-4 left-4 z-[1100] flex w-72 max-w-[calc(100vw_-_2rem)] items-center gap-2.5 rounded-2xl border border-white/15 bg-[#10272b]/95 p-2.5 shadow-xl shadow-black/20 backdrop-blur-xl max-[359px]:top-20 max-[359px]:bottom-auto sm:bottom-6 sm:left-6 lg:bottom-6 lg:left-6 lg:right-auto lg:w-72">
          <p className="min-w-0 flex-1 text-xs leading-snug font-medium text-white/85">{t("guestTripBanner")}</p>
          <Button
            size="sm"
            className="h-8 shrink-0 px-3 text-xs motion-reduce:transition-none motion-reduce:transform-none"
            onClick={() => setDialogOpen(true)}
          >
            {t("authSignup")}
          </Button>
          <button
            type="button"
            onClick={dismissBanner}
            aria-label={t("close")}
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand motion-reduce:transition-none"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}
    </div>
  )
}
