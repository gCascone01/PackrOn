"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import type { GenerateTripPayload, TripMode } from "@/lib/types"
import { SiteHeader } from "./site-header"
import { ModeSelector } from "./mode-selector"
import { DEFAULT_ROAD_FORM, RoadTripConfigurator, type RoadFormValue } from "./road-trip-configurator"
import { DEFAULT_CITY_FORM, CityTripConfigurator, type CityFormValue } from "./city-trip-configurator"
import { GeneratingSkeleton } from "./generating-skeleton"
import { MouseDistanceCounter } from "./mouse-distance-counter"
import { ArrowRight, Fuel, MapPinned, Route, AlertCircle, MapPin, Plane, RotateCcw, X } from "lucide-react"
import { RoadSceneCanvas } from "./road-scene-canvas"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/components/locale-provider"
import { useAuth } from "@/components/auth/auth-provider"
import { useGuestTrips } from "@/hooks/use-guest-trips"
import { localizedPath } from "@/lib/paths"
import { cn } from "@/lib/utils"
import type { MessageKey } from "@/lib/i18n"
import { StepProgress } from "@/components/wizard-ui"

function ErrorExplanation({ error, t }: { error: string; t: (key: MessageKey, vars?: Record<string, string | number>) => string }) {
  // Gemini reasons are free text with unpredictable capitalization
  // (e.g. "City 'Xyz' not found"), so match case-insensitively —
  // otherwise the category is missed and the fallback repeats the title.
  const lower = error.toLowerCase()
  const isOverloaded = lower.includes("sovraccarico") || lower.includes("overloaded")
  const isImpossibleTrip = lower.includes("flight") || lower.includes("intercontinental") || lower.includes("volo")
  const isTooFar = lower.includes("too great") || lower.includes("troppo grande") || lower.includes("supera il limite")
  const isInvalidOrigin = lower.includes("origin") || lower.includes("origine") || lower.includes("partenza")
  const isInvalidDestination = lower.includes("destination") || lower.includes("destinazione")
  const isInvalidCity = lower.includes("city") || lower.includes("città")

  const getIcon = () => {
    if (isOverloaded) return <AlertCircle className="size-4" />
    if (isImpossibleTrip) return <Plane className="size-4" />
    if (isTooFar) return <AlertCircle className="size-4" />
    if (isInvalidOrigin || isInvalidDestination || isInvalidCity) return <MapPin className="size-4" />
    return <AlertCircle className="size-4" />
  }

  const getExplanation = () => {
    const tk = (k: string) => t(k as MessageKey)
    if (isOverloaded) {
      return (
        <>
          <p className="text-sm leading-relaxed">
            {tk("errorOverloadedExplanation")}
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorOverloadedTip1")}</li>
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorOverloadedTip2")}</li>
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorOverloadedTip3")}</li>
          </ul>
        </>
      )
    }
    if (isImpossibleTrip) {
      return (
        <>
          <p className="text-sm leading-relaxed">
            {tk("errorImpossibleTripExplanation")}
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorImpossibleTripTip1")}</li>
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorImpossibleTripTip2")}</li>
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorImpossibleTripTip3")}</li>
          </ul>
        </>
      )
    }
    // Checked before origin/destination: the apiTooFar message itself mentions
    // "origin and destination", so it would otherwise match the wrong category.
    if (isTooFar) {
      return (
        <>
          <p className="text-sm leading-relaxed">
            {tk("errorTooFarExplanation")}
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorTooFarTip1")}</li>
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorTooFarTip2")}</li>
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorTooFarTip3")}</li>
          </ul>
        </>
      )
    }
    if (isInvalidOrigin) {
      return (
        <>
          <p className="text-sm leading-relaxed">
            {tk("errorInvalidOriginExplanation")}
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorInvalidOriginTip1")}</li>
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorInvalidOriginTip2")}</li>
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorInvalidOriginTip3")}</li>
          </ul>
        </>
      )
    }
    if (isInvalidDestination) {
      return (
        <>
          <p className="text-sm leading-relaxed">
            {tk("errorInvalidDestinationExplanation")}
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorInvalidDestinationTip1")}</li>
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorInvalidDestinationTip2")}</li>
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorInvalidDestinationTip3")}</li>
          </ul>
        </>
      )
    }
    if (isInvalidCity) {
      return (
        <>
          <p className="text-sm leading-relaxed">
            {tk("errorInvalidCityExplanation")}
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorInvalidCityTip1")}</li>
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorInvalidCityTip2")}</li>
            <li className="flex items-start gap-2"><span className="flex size-1.5 shrink-0 mt-1.5 rounded-full bg-destructive" />{tk("errorInvalidCityTip3")}</li>
          </ul>
        </>
      )
    }
    // Unknown error: the title above already shows the message, so render
    // nothing extra instead of repeating the same text.
    return null
  }

  const explanation = getExplanation()

  return (
    <div role="alert" className="mb-5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-4 text-destructive">
      <div className="flex items-start gap-3">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-destructive/20 text-destructive">
          {getIcon()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm">{error}</p>
          {explanation ? <div className="mt-3">{explanation}</div> : null}
        </div>
      </div>
    </div>
  )
}

const PLANNER_DRAFT_KEY = "packron-planner-draft"
const PLANNER_DRAFT_VERSION = 2

interface PlannerDraft {
  stepVersion: number
  mode: TripMode
  roadForm: RoadFormValue
  cityForm: CityFormValue
  roadStep: number
  cityStep: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function sanitizeDraft(raw: unknown): PlannerDraft {
  const fallback: PlannerDraft = {
    stepVersion: PLANNER_DRAFT_VERSION,
    mode: "road",
    roadForm: DEFAULT_ROAD_FORM,
    cityForm: DEFAULT_CITY_FORM,
    roadStep: 0,
    cityStep: 0,
  }
  if (!isRecord(raw)) return fallback
  const draft: PlannerDraft = { ...fallback }
  if (raw.mode === "road" || raw.mode === "city") draft.mode = raw.mode
  if (isRecord(raw.roadForm)) {
    draft.roadForm = {
      origin: typeof raw.roadForm.origin === "string" ? raw.roadForm.origin : DEFAULT_ROAD_FORM.origin,
      destination: typeof raw.roadForm.destination === "string" ? raw.roadForm.destination : DEFAULT_ROAD_FORM.destination,
      loop: typeof raw.roadForm.loop === "boolean" ? raw.roadForm.loop : DEFAULT_ROAD_FORM.loop,
      days: typeof raw.roadForm.days === "number" && raw.roadForm.days >= 2 && raw.roadForm.days <= 30
        ? Math.round(raw.roadForm.days)
        : DEFAULT_ROAD_FORM.days,
      routeTags: Array.isArray(raw.roadForm.routeTags)
        ? [...new Set(raw.roadForm.routeTags
            .filter((v): v is string => typeof v === "string")
            .map((tag) => tag === "alpine" ? "nature" : tag))]
        : DEFAULT_ROAD_FORM.routeTags,
      pace: typeof raw.roadForm.pace === "string" ? raw.roadForm.pace : DEFAULT_ROAD_FORM.pace,
      basecamp: typeof raw.roadForm.basecamp === "boolean" ? raw.roadForm.basecamp : DEFAULT_ROAD_FORM.basecamp,
      crew: Array.isArray(raw.roadForm.crew) ? raw.roadForm.crew.filter((v): v is string => typeof v === "string") : DEFAULT_ROAD_FORM.crew,
      notes: typeof raw.roadForm.notes === "string" ? raw.roadForm.notes : DEFAULT_ROAD_FORM.notes,
      vehicle: raw.roadForm.vehicle === "benzina" || raw.roadForm.vehicle === "diesel" || raw.roadForm.vehicle === "elettrica" || raw.roadForm.vehicle === "camper" || raw.roadForm.vehicle === "moto"
        ? raw.roadForm.vehicle
        : DEFAULT_ROAD_FORM.vehicle,
      consumption: typeof raw.roadForm.consumption === "string" ? raw.roadForm.consumption : DEFAULT_ROAD_FORM.consumption,
      evRange: typeof raw.roadForm.evRange === "string" ? raw.roadForm.evRange : DEFAULT_ROAD_FORM.evRange,
      kwhPrice: typeof raw.roadForm.kwhPrice === "string" ? raw.roadForm.kwhPrice : DEFAULT_ROAD_FORM.kwhPrice,
      avoidTolls: typeof raw.roadForm.avoidTolls === "boolean" ? raw.roadForm.avoidTolls : DEFAULT_ROAD_FORM.avoidTolls,
    }
  }
  if (isRecord(raw.cityForm)) {
    draft.cityForm = {
      city: typeof raw.cityForm.city === "string" ? raw.cityForm.city : DEFAULT_CITY_FORM.city,
      days: typeof raw.cityForm.days === "number" && raw.cityForm.days >= 1 && raw.cityForm.days <= 30
        ? Math.round(raw.cityForm.days)
        : DEFAULT_CITY_FORM.days,
      interests: Array.isArray(raw.cityForm.interests) ? raw.cityForm.interests.filter((v): v is string => typeof v === "string") : DEFAULT_CITY_FORM.interests,
      pace: typeof raw.cityForm.pace === "string" ? raw.cityForm.pace : DEFAULT_CITY_FORM.pace,
      notes: typeof raw.cityForm.notes === "string" ? raw.cityForm.notes : DEFAULT_CITY_FORM.notes,
      crew: Array.isArray(raw.cityForm.crew) ? raw.cityForm.crew.filter((v): v is string => typeof v === "string") : DEFAULT_CITY_FORM.crew,
    }
  }
  if (raw.stepVersion === PLANNER_DRAFT_VERSION) {
    if (typeof raw.roadStep === "number" && raw.roadStep >= 0 && raw.roadStep <= 3) draft.roadStep = Math.round(raw.roadStep)
    if (typeof raw.cityStep === "number" && raw.cityStep >= 0 && raw.cityStep <= 3) draft.cityStep = Math.round(raw.cityStep)
  } else {
    if (typeof raw.roadStep === "number" && raw.roadStep >= 0 && raw.roadStep <= 2) {
      draft.roadStep = Math.round(raw.roadStep) === 0 ? 1 : 3
    }
    if (typeof raw.cityStep === "number" && raw.cityStep >= 0 && raw.cityStep <= 1) {
      draft.cityStep = Math.round(raw.cityStep) === 0 ? 1 : 3
    }
  }
  return draft
}

export function Planner() {
  const { t, locale } = useI18n()
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { trips: guestTrips } = useGuestTrips()
  const [mode, setMode] = useState<TripMode>("road")
  const [roadForm, setRoadForm] = useState(DEFAULT_ROAD_FORM)
  const [cityForm, setCityForm] = useState(DEFAULT_CITY_FORM)
  const [roadStep, setRoadStep] = useState(0)
  const [cityStep, setCityStep] = useState(0)
  const [wizardStepError, setWizardStepError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [generationKey, setGenerationKey] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [plannerOpen, setPlannerOpen] = useState(false)
  const [plannerClosing, setPlannerClosing] = useState(false)
  const planButtonRef = useRef<HTMLButtonElement>(null)
  const plannerBackButtonRef = useRef<HTMLButtonElement>(null)
  const plannerWasOpenRef = useRef(false)
  const wizardCardRef = useRef<HTMLDivElement>(null)
  const draftRef = useRef<PlannerDraft>({
    stepVersion: PLANNER_DRAFT_VERSION,
    mode: "road",
    roadForm: DEFAULT_ROAD_FORM,
    cityForm: DEFAULT_CITY_FORM,
    roadStep: 0,
    cityStep: 0,
  })
  const didLoadDraftRef = useRef(false)

  const closePlanner = () => {
    if (loading || plannerClosing) return
    const activeElement = document.activeElement
    if (activeElement instanceof HTMLElement && wizardCardRef.current?.contains(activeElement)) {
      activeElement.blur()
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPlannerOpen(false)
      return
    }
    setPlannerClosing(true)
    setPlannerOpen(false)
  }

  useEffect(() => {
    if (plannerOpen) {
      plannerWasOpenRef.current = true
      plannerBackButtonRef.current?.focus()
    } else if (plannerWasOpenRef.current && !plannerClosing) {
      plannerWasOpenRef.current = false
      planButtonRef.current?.focus()
    }
  }, [plannerOpen, plannerClosing])

  // Generation navigates to /trip/[id] (unmounting Planner), so drafts are
  // persisted to localStorage: Back from a trip restores the inputs instead
  // of a fresh blank form. Rehydrate in an effect (not the useState
  // initializer) to avoid a server/client hydration mismatch.
  useEffect(() => {
    if (didLoadDraftRef.current) return
    didLoadDraftRef.current = true
    try {
      const raw = window.localStorage.getItem(PLANNER_DRAFT_KEY)
      if (!raw) return
      const draft = sanitizeDraft(JSON.parse(raw))
      draftRef.current = draft
      setMode(draft.mode)
      setRoadForm(draft.roadForm)
      setCityForm(draft.cityForm)
      setRoadStep(draft.roadStep)
      setCityStep(draft.cityStep)
    } catch {
      // Corrupt draft or blocked storage — fall back to defaults.
    }
  }, [])

  // Write-through persistence: every user change saves synchronously in the
  // event handler. There is deliberately NO persist effect — an effect that
  // writes on mount would store blank defaults before the rehydrated values
  // land, and dev double-effects would then re-read that clobbered blank
  // draft (this is what broke the first version of this fix).
  const persistDraft = (patch: Partial<PlannerDraft>) => {
    draftRef.current = { ...draftRef.current, ...patch }
    try {
      window.localStorage.setItem(PLANNER_DRAFT_KEY, JSON.stringify(draftRef.current))
    } catch {
      // Quota/private mode — the planner works without persistence.
    }
  }
  const handleMode = (next: TripMode) => {
    setMode(next)
    setWizardStepError(null)
    persistDraft({ mode: next })
  }
  const handleRoadForm = (next: RoadFormValue) => {
    setRoadForm(next)
    persistDraft({ roadForm: next })
  }
  const handleCityForm = (next: CityFormValue) => {
    setCityForm(next)
    persistDraft({ cityForm: next })
  }
  const handleRoadStep = (next: number) => {
    setRoadStep(next)
    setWizardStepError(null)
    persistDraft({ roadStep: next })
  }
  const handleCityStep = (next: number) => {
    setCityStep(next)
    setWizardStepError(null)
    persistDraft({ cityStep: next })
  }

  const currentStep = mode === "road" ? roadStep : cityStep
  const handleWizardStep = (nextStep: number) => {
    if (nextStep > currentStep && nextStep > 1) {
      if (mode === "road") {
        if (!roadForm.origin.trim()) {
          setWizardStepError(t("originRequired"))
          return
        }
        if (!roadForm.destination.trim()) {
          setWizardStepError(t("destinationRequired"))
          return
        }
      } else if (!cityForm.city.trim()) {
        setWizardStepError(t("cityRequired"))
        return
      }
    }
    if (mode === "road") handleRoadStep(nextStep)
    else handleCityStep(nextStep)
  }

  // Start over: clear both drafts (and their stored copy) back to defaults.
  const resetDraft = () => {
    const fresh: PlannerDraft = {
      stepVersion: PLANNER_DRAFT_VERSION,
      mode: "road",
      roadForm: DEFAULT_ROAD_FORM,
      cityForm: DEFAULT_CITY_FORM,
      roadStep: 0,
      cityStep: 0,
    }
    draftRef.current = fresh
    setMode(fresh.mode)
    setRoadForm(fresh.roadForm)
    setCityForm(fresh.cityForm)
    setRoadStep(fresh.roadStep)
    setCityStep(fresh.cityStep)
    setWizardStepError(null)
    setError(null)
    try {
      window.localStorage.setItem(PLANNER_DRAFT_KEY, JSON.stringify(fresh))
    } catch {
      // Quota/private mode — in-memory reset is enough.
    }
  }

  const features: Array<{ icon: typeof Route; title: MessageKey; text: MessageKey }> = [
    { icon: Route, title: "featureRouteTitle", text: "featureRouteText" },
    { icon: Fuel, title: "featureFuelTitle", text: "featureFuelText" },
    { icon: MapPinned, title: "featureNavTitle", text: "featureNavText" },
  ]

  const wizardSteps = [
    t("plannerStepType"),
    t("plannerStepDetails"),
    t("plannerStepNotes"),
    t("plannerStepExtras"),
  ]
  const stepTitle = [
    t("configTitle"),
    t("whereDaysTitle"),
    t("notes"),
    t("customizeTitle"),
  ][currentStep]
  const stepSubtitle = [
    t("configSubtitle"),
    t("whereDaysSubtitle"),
    t("notesStepSubtitle"),
    t("step2Optional"),
  ][currentStep]

  const generate = async (payload: GenerateTripPayload) => {
    if (wizardCardRef.current) wizardCardRef.current.scrollTop = 0
    setLoading(true)
    setGenerationKey((key) => key + 1)
    setError(null)
    try {
      const res = await fetch("/api/generate-trip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, locale }),
      })
      // The platform may answer with an HTML error page instead of JSON
      // (e.g. a timeout page for very long generations) — never let
      // res.json() throw a raw SyntaxError at the user.
      const contentType = res.headers.get("content-type") ?? ""
      if (!contentType.includes("application/json")) {
        throw new Error(t("apiUnexpected"))
      }
      let data: { id?: string; error?: string }
      try {
        data = (await res.json()) as { id?: string; error?: string }
      } catch {
        throw new Error(t("apiUnexpected"))
      }
      if (!res.ok || !data.id) {
        throw new Error(data.error || t("generateFail"))
      }
      router.push(localizedPath(locale, `/trip/${encodeURIComponent(data.id)}`))
    } catch (err) {
      setError(err instanceof Error ? err.message : t("generateUnexpected"))
    } finally {
      setLoading(false)
    }
  }

  const ticketOrigin = mode === "road" ? roadForm.origin.trim() : ""
  const ticketDestination = mode === "road" ? roadForm.destination.trim() : cityForm.city.trim()
  const ticketDays = mode === "road" ? roadForm.days : cityForm.days
  const ticketSignature = [mode, ticketOrigin, ticketDestination, ticketDays].join("\u0000")

  return (
    <div className="home-page h-dvh overflow-hidden bg-background">
      <SiteHeader />
      <main>
        <section className="home-page-scene relative isolate flex h-[calc(100dvh-3.5625rem)] min-h-[calc(100dvh-3.5625rem)] items-center overflow-hidden px-4 py-6 sm:px-6 sm:py-8 lg:py-5">
          <RoadSceneCanvas themeAware />
          <div className="home-page-overlay pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(16,39,43,0.42)_0%,rgba(16,39,43,0.84)_52%,rgba(16,39,43,0.48)_100%)]" aria-hidden="true" />
          <div className={cn("planner-slot relative z-10 mx-auto grid w-full max-w-6xl items-center", plannerClosing && "is-closing")}>
            <div
              aria-hidden={plannerOpen}
              inert={plannerOpen}
              onTransitionEnd={(event) => {
                if (event.target !== event.currentTarget || event.propertyName !== "opacity" || !plannerClosing) return
                setPlannerClosing(false)
              }}
              className={cn(
                "planner-landing-panel col-start-1 row-start-1 flex min-w-0 flex-col items-center text-center",
                plannerOpen ? "is-hidden" : "is-visible",
              )}
            >
              <p className="home-hero-eyebrow mb-4 rounded-full border border-white/15 bg-[#10272b]/65 px-4 py-2 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-[#b8d5ca] shadow-lg backdrop-blur-md">
                {t("heroEyebrow")}
              </p>
              <h1 className="home-hero-title animate-hero-reveal max-w-5xl font-display text-[clamp(3.2rem,8vw,7.25rem)] font-extrabold leading-[0.94] tracking-[-0.055em] text-balance text-white drop-shadow-[0_8px_32px_rgba(0,0,0,0.3)] lg:text-[clamp(3.75rem,6.3vw,6rem)]">
                {t("heroTitle")}
                <span className="mt-2 block text-[#f1b866]">{t("heroAccent")}</span>
              </h1>
              <p className="home-hero-description mt-5 max-w-2xl text-base leading-relaxed text-white/80 text-pretty sm:mt-6 sm:text-lg">
                {t("heroBody")}
              </p>
              <Button
                ref={planButtonRef}
                type="button"
                onClick={(event) => {
                  if (plannerClosing) return
                  event.currentTarget.blur()
                  setPlannerOpen(true)
                }}
                disabled={plannerClosing}
                className="mt-6 h-13 rounded-full bg-[#f1b866] px-7 text-base font-bold text-[#18292c] shadow-[0_12px_42px_rgba(241,184,102,0.22)] transition hover:-translate-y-0.5 hover:bg-[#f5c77e] hover:shadow-[0_16px_50px_rgba(241,184,102,0.3)] focus-visible:ring-[#f1b866]"
              >
                {t("heroCta")}
                <ArrowRight className="ml-1 size-4" />
              </Button>
              <MouseDistanceCounter className="mt-2 text-white/55" />

              <ul className="mt-8 grid w-full max-w-4xl gap-3 text-left sm:mt-10 sm:grid-cols-3 lg:mt-8">
                {features.map((f) => (
                  <li key={f.title} className="home-feature-card group flex min-w-0 items-start gap-3 rounded-2xl border border-white/10 bg-[#10272b]/45 p-4 shadow-lg backdrop-blur-sm transition-colors duration-200 hover:border-white/20 hover:bg-[#10272b]/65">
                    <span className="home-feature-icon flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#f1b866] transition-transform duration-200 group-hover:scale-105">
                      <f.icon className="size-4" />
                    </span>
                    <div>
                      <div className="home-feature-title text-sm font-semibold leading-snug text-white">{t(f.title)}</div>
                      <div className="home-feature-description mt-1 text-xs leading-relaxed text-white/65">{t(f.text)}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div
              ref={wizardCardRef}
              aria-hidden={!plannerOpen}
              inert={!plannerOpen}
              className={cn(
                "planner-inplace-panel col-start-1 row-start-1 mx-auto w-full max-w-4xl min-h-0 max-h-[calc(100dvh-7rem)] overflow-hidden px-2 py-3 lg:max-h-[calc(100dvh-6.0625rem)]",
                plannerOpen ? "is-visible" : "is-hidden",
              )}
            >
              <div className="mb-2 flex items-center justify-between gap-3">
                <Button
                  ref={plannerBackButtonRef}
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={closePlanner}
                  disabled={loading}
                  className="shrink-0 text-foreground hover:bg-white/10 hover:text-foreground"
                >
                  <X className="size-4" />
                  {t("close")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetDraft}
                  disabled={loading}
                  aria-label={t("resetForm")}
                  className="shrink-0 text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="size-4" />
                  {t("resetForm")}
                </Button>
              </div>
              {!loading ? (
                <div className="mb-3">
                  <StepProgress steps={wizardSteps} current={currentStep} onSelect={handleWizardStep} />
                </div>
              ) : null}
              <div className="mb-3">
                <h2 id="planner-heading" className="font-display text-2xl font-bold tracking-tight text-foreground">
                  {stepTitle}
                </h2>
                <p className="mt-1 max-w-lg text-xs leading-relaxed text-muted-foreground">
                  {stepSubtitle}
                </p>
              </div>
              {wizardStepError ? (
                <div role="alert" className="mb-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {wizardStepError}
                </div>
              ) : null}

              {loading ? (
                <div className="mb-3 rounded-2xl border border-border bg-card/85 p-3 backdrop-blur-xl sm:p-4">
                  <GeneratingSkeleton trigger={generationKey} />
                </div>
              ) : null}

              <div className={loading ? "hidden" : undefined}>
                {currentStep === 0 ? (
                  <div className="animate-step-transition mb-4 sm:mb-6">
                    <ModeSelector
                      mode={mode}
                      onChange={handleMode}
                    />
                  </div>
                ) : null}

                {error ? (
                  <ErrorExplanation error={error} t={t} />
                ) : null}

                {mode === "road" ? (
                  <RoadTripConfigurator
                    onGenerate={generate}
                    loading={loading}
                    value={roadForm}
                    onChange={handleRoadForm}
                    step={roadStep}
                    onStepChange={handleRoadStep}
                  />
                ) : (
                  <CityTripConfigurator
                    onGenerate={generate}
                    loading={loading}
                    value={cityForm}
                    onChange={handleCityForm}
                    step={cityStep}
                    onStepChange={handleCityStep}
                  />
                )}

                {!authLoading && !user && guestTrips.length > 0 && currentStep === 0 ? (
                  <details className="mt-3 rounded-xl border border-border bg-card/40 px-4 py-3">
                    <summary className="cursor-pointer text-sm font-semibold text-foreground">
                      {t("recentTrips")} ({guestTrips.length})
                    </summary>
                    <ul className="mt-2 divide-y divide-border">
                      {guestTrips.map((trip) => (
                        <li key={trip.id}>
                          <Link
                            href={localizedPath(locale, `/trip/${encodeURIComponent(trip.id)}`)}
                            className="flex min-w-0 items-center justify-between gap-3 py-2 text-sm text-foreground hover:text-brand"
                          >
                            <span className="min-w-0 truncate font-medium">{trip.title}</span>
                            {trip.destination ? <span className="shrink-0 truncate text-xs text-muted-foreground">{trip.destination}</span> : null}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </div>
              {!loading && currentStep === 0 ? (
                <div className="mt-4 flex justify-end border-t border-border pt-3">
                  <Button type="button" onClick={() => handleWizardStep(1)}>
                    {t("continue")}
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              ) : null}
            </div>
            <aside
              aria-hidden={!plannerOpen}
              aria-label={t("travelTicket")}
              className={cn("travel-ticket hidden xl:flex", plannerOpen ? "is-visible" : "is-hidden")}
            >
              <article key={ticketSignature} className="travel-ticket-card" data-mode={mode}>
                <div className="travel-ticket-head">
                  <span className="travel-ticket-brand">PACKRON</span>
                  <span className="travel-ticket-label">{t("travelTicket")}</span>
                </div>
                <div className="travel-ticket-mode">
                  {t(mode === "road" ? "modeRoadTitle" : "modeCityTitle")}
                </div>
                {mode === "road" ? (
                  <div className="travel-ticket-route">
                    <div className="travel-ticket-location">
                      <span>{t("ticketFrom")}</span>
                      <strong title={ticketOrigin || t("previewOrigin")}>
                        {ticketOrigin || t("previewOrigin")}
                      </strong>
                    </div>
                    <ArrowRight className="travel-ticket-arrow" aria-hidden="true" />
                    <div className="travel-ticket-location">
                      <span>{t("ticketTo")}</span>
                      <strong title={ticketDestination || t("previewDestination")}>
                        {ticketDestination || t("previewDestination")}
                      </strong>
                    </div>
                  </div>
                ) : (
                  <div className="travel-ticket-location travel-ticket-city">
                    <span>{t("ticketCity")}</span>
                    <strong title={ticketDestination || t("previewCity")}>
                      {ticketDestination || t("previewCity")}
                    </strong>
                  </div>
                )}
                <div className="travel-ticket-perforation" aria-hidden="true" />
                <div className="travel-ticket-days">
                  <strong>{ticketDays}</strong>
                  <span>{t("daysUnit")}</span>
                </div>
              </article>
            </aside>
          </div>
        </section>
      </main>
    </div>
  )
}
