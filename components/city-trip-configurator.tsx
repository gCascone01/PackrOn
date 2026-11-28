"use client"

import { useEffect, useState } from "react"
import {
  Chip,
  CrewSelector,
  Field,
  NumberStepper,
  NoteQuickChips,
  TextArea,
  TextInput,
} from "@/components/wizard-ui"
import { TravelThought } from "@/components/travel-thought"
import { Button } from "@/components/ui/button"
import type { GenerateTripPayload } from "@/lib/types"
import { ArrowRight, CalendarDays, Compass, MapPin, Sparkles } from "lucide-react"
import { useI18n } from "@/components/locale-provider"
import type { MessageKey } from "@/lib/i18n"

const INTEREST_OPTIONS: Array<{ id: string; label: MessageKey }> = [
  { id: "art", label: "interestArt" },
  { id: "coast", label: "interestCoast" },
  { id: "nature", label: "interestNature" },
  { id: "food", label: "interestFood" },
  { id: "offbeat", label: "interestOffbeat" },
  { id: "nightlife", label: "interestNightlife" },
  { id: "shopping", label: "interestShopping" },
  { id: "architecture", label: "interestArch" },
  { id: "parks", label: "interestParks" },
  { id: "views", label: "interestViews" },
  { id: "kids", label: "interestKids" },
]

export type CityFormValue = {
  city: string
  days: number
  interests: string[]
  pace: string
  notes: string
  crew: string[]
}

export const DEFAULT_CITY_FORM: CityFormValue = {
  city: "",
  days: 3,
  interests: ["art", "food"],
  pace: "balanced",
  notes: "",
  crew: ["couple"],
}

export function CityTripConfigurator({
  onGenerate,
  loading,
  value,
  onChange,
  step,
  onStepChange,
}: {
  onGenerate: (payload: GenerateTripPayload) => void
  loading: boolean
  value: CityFormValue
  onChange: (next: CityFormValue) => void
  step: number
  onStepChange?: (step: number) => void
}) {
  const { t } = useI18n()
  const { city, days, interests, pace, notes, crew } = value
  const patch = (p: Partial<CityFormValue>) => onChange({ ...value, ...p })
  const setCity = (city: string) => patch({ city })
  const setDays = (days: number) => patch({ days })
  const setPace = (pace: string) => patch({ pace })
  const setNotes = (notes: string) => patch({ notes })
  const setCrew = (crew: string[]) => patch({ crew })
  const [stepError, setStepError] = useState<string | null>(null)
  const [extraGroup, setExtraGroup] = useState<"interests" | "pace" | "crew">("interests")

  useEffect(() => {
    setStepError(null)
  }, [step])

  const paceOptions = [
    { id: "chill", title: t("cityChill") },
    { id: "balanced", title: t("cityBalanced") },
    { id: "packed", title: t("cityPacked") },
  ]
  const paceDescription =
    pace === "chill" ? t("paceRelaxDescription")
      : pace === "packed" ? t("paceFastDescription")
        : t("paceBalancedDescription")

  const toggle = (toggleValue: string) =>
    patch({
      interests: interests.includes(toggleValue)
        ? interests.filter((v) => v !== toggleValue)
        : [...interests, toggleValue],
    })

  const canGenerate = city.trim().length > 1

  const changeStep = (nextStep: number) => {
    if (nextStep > step) {
      if (step === 1) {
        if (!city.trim()) {
          setStepError(t("cityRequired"))
          return
        }
      }
      setStepError(null)
    }
    onStepChange?.(nextStep)
  }

  const submit = () => {
    if (!canGenerate) return
    onGenerate({
      mode: "city",
      city: city.trim(),
      days,
      pace,
      interests: interests.map((id) => {
        const option = INTEREST_OPTIONS.find((item) => item.id === id)
        return option ? t(option.label) : id
      }),
      notes: notes.trim(),
      crew,
    })
  }

  return (
    <div className={step === 0 ? "hidden" : "flex flex-col gap-3"}>
      {step === 1 ? (
        <div key="city-step-1" className="animate-step-transition flex flex-col gap-4">
          {stepError ? (
            <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-1.5 text-xs text-destructive">
              {stepError}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(13rem,0.75fr)] sm:items-end">
            <Field label={t("cityLabel")} icon={<MapPin className="size-3.5" />}>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <TextInput
                  className="h-12 pl-10 text-base"
                  placeholder={t("cityPlaceholder")}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
            </Field>
            <Field label={t("howManyDays")} icon={<CalendarDays className="size-3.5" />}>
              <div className="flex justify-start">
                <NumberStepper value={days} min={1} max={10} unit={t("daysUnit")} onChange={setDays} />
              </div>
            </Field>
          </div>

        </div>
      ) : step === 2 ? (
        <div key="city-step-2" className="animate-step-transition flex flex-col gap-4">
          <Field label={t("notes")} icon={<Compass className="size-4" />}>
            <TextArea
              className="h-28 min-h-28 max-h-28 px-4 py-3 text-base"
              placeholder={t("notesPlaceholder")}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
            <p className="text-sm leading-relaxed text-muted-foreground">{t("notesHint")}</p>
            <NoteQuickChips value={notes} onChange={setNotes} />
          </Field>
        </div>
      ) : (
        <div key="city-step-3" className="animate-step-transition flex flex-col gap-3">
          <div role="tablist" aria-label={t("customizeTitle")} className="planner-extra-tabs planner-extra-tabs-city grid grid-cols-3 gap-2">
            {([
              ["interests", t("interests")],
              ["pace", t("dailyPace")],
              ["crew", t("onboard")],
            ] as const).map(([group, label]) => (
              <button
                key={group}
                id={`city-extra-tab-${group}`}
                type="button"
                role="tab"
                aria-selected={extraGroup === group}
                aria-controls="city-extra-panel"
                onClick={() => setExtraGroup(group)}
                className={`min-h-11 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:px-3 sm:text-sm ${
                  extraGroup === group
                    ? "border-brand bg-brand-muted text-foreground"
                    : "border-border bg-card/60 text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div id="city-extra-panel" role="tabpanel" aria-labelledby={`city-extra-tab-${extraGroup}`} className="min-h-36 rounded-2xl border border-border bg-card/35 p-3 sm:p-4">
            {extraGroup === "interests" ? (
            <Field label={t("interests")} hint={t("multiSelect")} icon={<Compass className="size-3.5" />}>
              <div className="flex flex-wrap gap-2">
                {INTEREST_OPTIONS.map((option) => (
                  <Chip key={option.id} active={interests.includes(option.id)} onClick={() => toggle(option.id)} className="px-3 py-2 text-sm">
                    {t(option.label)}
                  </Chip>
                ))}
              </div>
            </Field>
            ) : null}
            {extraGroup === "pace" ? (
            <Field label={t("dailyPace")} icon={<CalendarDays className="size-3.5" />}>
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-3 gap-2">
                {paceOptions.map((option) => (
                  <Chip key={option.id} active={pace === option.id} onClick={() => setPace(option.id)} className="w-full justify-center px-2 py-2.5 text-sm">
                    {option.title}
                  </Chip>
                ))}
              </div>
              <p aria-live="polite" className="text-center text-xs leading-relaxed text-muted-foreground">
                {paceDescription}
              </p>
            </div>
          </Field>
            ) : null}
            {extraGroup === "crew" ? (
              <Field label={t("onboard")} hint={t("crewHint")} icon={<MapPin className="size-3.5" />}>
                <CrewSelector crew={crew} onChange={setCrew} />
              </Field>
            ) : null}
          </div>
        </div>
      )}

      {step > 0 ? (
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <Button type="button" variant="ghost" onClick={() => changeStep(step - 1)} disabled={loading}>
            <ArrowRight className="size-3.5 rotate-180" />
            {t("back")}
          </Button>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {step < 3 ? (
              <Button type="button" variant="outline" onClick={() => changeStep(step + 1)} disabled={loading}>
                {t("continue")}
                <ArrowRight className="size-4" />
              </Button>
            ) : null}
            <Button type="button" onClick={submit} disabled={loading || !canGenerate}>
              <Sparkles className="size-4" />
              {loading ? t("generating") : t("generate")}
            </Button>
          </div>
        </div>
      ) : null}
      {step > 0 ? <TravelThought trigger={step} className="!min-h-4 !text-xs" /> : null}
    </div>
  )
}
