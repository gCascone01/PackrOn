"use client"

import { useEffect, useRef, useState } from "react"
import { locateCityMessageKey, resolveCurrentCity } from "@/lib/current-city"
import {
  Chip,
  CrewSelector,
  Field,
  NumberStepper,
  NoteQuickChips,
  TextArea,
  TextInput,
  Toggle,
} from "@/components/wizard-ui"
import { TravelThought } from "@/components/travel-thought"
import { Button } from "@/components/ui/button"
import type { GenerateTripPayload, VehicleType } from "@/lib/types"
import {
  ArrowRight,
  BatteryCharging,
  CalendarDays,
  CarFront,
  Fuel,
  Gauge,
  Map,
  MapPin,
  Navigation,
  ReceiptText,
  Repeat,
  Route,
  Sparkles,
  Users,
  Zap,
} from "lucide-react"
import { useI18n } from "@/components/locale-provider"
import type { MessageKey } from "@/lib/i18n"

const VEHICLE_OPTIONS: Array<{ id: VehicleType; label: MessageKey }> = [
  { id: "benzina", label: "vehiclePetrol" },
  { id: "diesel", label: "vehicleDiesel" },
  { id: "elettrica", label: "vehicleEv" },
  { id: "camper", label: "vehicleCamper" },
  { id: "moto", label: "vehicleMoto" },
]

const ROUTE_STYLE_OPTIONS: Array<{ id: string; label: MessageKey }> = [
  { id: "villages", label: "routeVillages" },
  { id: "coast", label: "routeCoast" },
  { id: "nature", label: "routeNature" },
  { id: "food", label: "routeFood" },
  { id: "offbeat", label: "routeOffbeat" },
]

export type RoadFormValue = {
  origin: string
  destination: string
  loop: boolean
  days: number
  routeTags: string[]
  pace: string
  basecamp: boolean
  crew: string[]
  notes: string
  vehicle: VehicleType
  consumption: string
  /** Real EV range in km (electric only, optional). */
  evRange: string
  /** Personal energy price in EUR/kWh (electric only, optional — e.g. charging subscription). */
  kwhPrice: string
  avoidTolls: boolean
}

export const DEFAULT_ROAD_FORM: RoadFormValue = {
  origin: "",
  destination: "",
  loop: true,
  days: 5,
  routeTags: [],
  pace: "balanced",
  basecamp: false,
  crew: ["couple"],
  notes: "",
  vehicle: "diesel",
  consumption: "6.5",
  evRange: "",
  kwhPrice: "",
  avoidTolls: false,
}

const DEFAULT_CONSUMPTION_FOSSIL = "6.5"
const DEFAULT_CONSUMPTION_EV = "18"

export function RoadTripConfigurator({
  onGenerate,
  loading,
  value,
  onChange,
  step,
  onStepChange,
}: {
  onGenerate: (payload: GenerateTripPayload) => void
  loading: boolean
  value: RoadFormValue
  onChange: (next: RoadFormValue) => void
  step: number
  onStepChange?: (step: number) => void
}) {
  const { t, locale } = useI18n()
  const { origin, destination, loop, days, routeTags, pace, basecamp, crew, notes, vehicle, consumption, evRange, kwhPrice, avoidTolls } = value
  const patch = (p: Partial<RoadFormValue>) => onChange({ ...value, ...p })
  const setOrigin = (origin: string) => patch({ origin })
  const setDestination = (destination: string) => patch({ destination })
  const setLoop = (loop: boolean) => patch({ loop })
  const setDays = (days: number) => patch({ days })
  const setRouteTags = (routeTags: string[]) => patch({ routeTags })
  const setPace = (pace: string) => patch({ pace })
  const setBasecamp = (basecamp: boolean) => patch({ basecamp })
  const setCrew = (crew: string[]) => patch({ crew })
  const setNotes = (notes: string) => patch({ notes })
  // Whether the consumption field still holds an automatic value (default
  // or auto-prefilled on a previous vehicle switch) rather than something
  // the user typed. Both the ref (cleared on manual edit) and the value
  // itself must agree: this also covers rehydrated drafts, whose manual
  // values arrive without the ref ever being touched.
  const consumptionAuto = useRef(true)
  const isAutoConsumption = (c: string) =>
    consumptionAuto.current && (c === "" || c === DEFAULT_CONSUMPTION_FOSSIL || c === DEFAULT_CONSUMPTION_EV)
  const setVehicle = (next: VehicleType) => {
    // Swap defaults in both directions while the field is automatic, so
    // neither "6.5 kWh/100km" nor "18 L/100km" nonsense survives a switch.
    // A manually typed value is always respected and never clobbered.
    if (isAutoConsumption(consumption)) {
      patch({ vehicle: next, consumption: next === "elettrica" ? DEFAULT_CONSUMPTION_EV : DEFAULT_CONSUMPTION_FOSSIL })
    } else {
      patch({ vehicle: next })
    }
  }
  const setConsumption = (consumption: string) => {
    consumptionAuto.current = false
    patch({ consumption })
  }
  const setEvRange = (evRange: string) => patch({ evRange })
  const setKwhPrice = (kwhPrice: string) => patch({ kwhPrice })
  const setAvoidTolls = (avoidTolls: boolean) => patch({ avoidTolls })
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [stepError, setStepError] = useState<string | null>(null)
  const [livePrice, setLivePrice] = useState<{
    priceEur: number
    unit: string
    countryCode: string | null
    source: string
    fallback: boolean
  } | null>(null)
  const [liveLoading, setLiveLoading] = useState(false)
  const liveReq = useRef(0)
  const [extraGroup, setExtraGroup] = useState<"pace" | "preferences" | "crew" | "vehicle">("pace")

  useEffect(() => {
    setStepError(null)
  }, [step])

  // Country-dependent live fuel/electricity price for the origin country.
  // Debounced so typing the origin does not spam the API; never blocks submit.
  useEffect(() => {
    const query = origin.trim()
    if (query.length < 3) {
      setLivePrice(null)
      setLiveLoading(false)
      return
    }
    const id = ++liveReq.current
    setLiveLoading(true)
    const timer = setTimeout(async () => {
      try {
        const url = new URL("/api/energy-prices", window.location.origin)
        url.searchParams.set("origin", query)
        url.searchParams.set("vehicle", vehicle)
        const res = await fetch(url.toString())
        if (!res.ok) throw new Error("price lookup failed")
        const data = (await res.json()) as {
          priceEur: number
          unit: string
          countryCode: string | null
          source: string
          fallback: boolean
        }
        if (liveReq.current === id) setLivePrice(data)
      } catch {
        if (liveReq.current === id) setLivePrice(null)
      } finally {
        if (liveReq.current === id) setLiveLoading(false)
      }
    }, 500)
    return () => clearTimeout(timer)
  }, [origin, vehicle])

  const paceOptions = [
    { id: "relax", title: t("paceRelax") },
    { id: "balanced", title: t("paceBalanced") },
    { id: "fast", title: t("paceFast") },
  ]
  const paceDescription =
    pace === "relax" ? t("paceRelaxDescription")
      : pace === "fast" ? t("paceFastDescription")
        : t("paceBalancedDescription")

  const toggle = (list: string[], value: string, set: (v: string[]) => void) =>
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value])

  const canGenerate = origin.trim().length > 1 && destination.trim().length > 1

  const changeStep = (nextStep: number) => {
    if (nextStep > step) {
      if (step === 1) {
        if (!origin.trim()) {
          setStepError(t("originRequired"))
          return
        }
        if (!destination.trim()) {
          setStepError(t("destinationRequired"))
          return
        }
      }
      setStepError(null)
    }
    onStepChange?.(nextStep)
  }

  const submit = () => {
    if (!canGenerate) return
    const evRangeKm = vehicle === "elettrica" ? Number.parseFloat(evRange) : NaN
    const customKwh = vehicle === "elettrica" ? Number.parseFloat((kwhPrice ?? "").replace(",", ".")) : NaN
    onGenerate({
      mode: "road",
      origin: origin.trim(),
      destination: destination.trim(),
      days,
      pace,
      routeTags,
      loop,
      basecamp,
      crew,
      notes: notes.trim(),
      vehicle,
      consumption: Number.parseFloat(consumption) || (vehicle === "elettrica" ? 18 : 6.5),
      ...(Number.isFinite(evRangeKm) && evRangeKm > 0 ? { evRangeKm: Math.round(evRangeKm) } : {}),
      ...(Number.isFinite(customKwh) && customKwh > 0 ? { kwhPrice: customKwh } : {}),
      avoidTolls,
    })
  }

  return (
    <div className={step === 0 ? "hidden" : "flex flex-col gap-3"}>
      {step === 1 ? (
        <div key="road-step-1" className="animate-step-transition flex flex-col gap-4">
          {stepError ? (
            <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-1.5 text-xs text-destructive">
              {stepError}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("origin")} icon={<MapPin className="size-3.5" />}>
              <div className="flex gap-1.5">
                <div className="relative min-w-0 flex-1">
                  <MapPin className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <TextInput
                    className="h-12 pl-10 text-base"
                    placeholder={t("originPlaceholder")}
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-12 shrink-0"
                  aria-label={t("useLocation")}
                  title={t("useLocation")}
                  disabled={locating || loading}
                  onClick={async () => {
                    setLocationError(null)
                    setLocating(true)
                    try {
                      const city = await resolveCurrentCity(locale)
                      setOrigin(city)
                    } catch (error) {
                      setLocationError(t(locateCityMessageKey(error)))
                    } finally {
                      setLocating(false)
                    }
                  }}
                >
                  {locating ? <span className="size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" /> : <Navigation className="size-4" />}
                </Button>
              </div>
              {locationError ? <p role="alert" className="text-sm text-destructive">{locationError}</p> : null}
            </Field>

            <Field label={t("destination")} icon={<Map className="size-3.5" />}>
              <TextInput
                className="h-12 text-base"
                placeholder={t("destinationPlaceholder")}
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(13rem,0.8fr)]">
            <Field label={t("itineraryType")} icon={<Route className="size-3.5" />}>
              <div className="grid grid-cols-2 gap-1.5">
                <Chip active={loop} onClick={() => setLoop(true)} className="justify-center px-3 py-2 text-sm">
                  <Repeat className="size-3.5" />
                  {t("loop")}
                </Chip>
                <Chip active={!loop} onClick={() => setLoop(false)} className="justify-center px-3 py-2 text-sm">
                  <ArrowRight className="size-3.5" />
                  {t("oneWay")}
                </Chip>
              </div>
            </Field>
            <Field label={t("duration")} icon={<CalendarDays className="size-3.5" />}>
              <div className="flex justify-start">
                <NumberStepper value={days} min={2} max={30} unit={t("daysUnit")} onChange={setDays} />
              </div>
            </Field>
          </div>

        </div>
      ) : step === 2 ? (
        <div key="road-step-2" className="animate-step-transition flex flex-col gap-4">
          <Field label={t("notes")} icon={<Route className="size-4" />}>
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
        <div key="road-step-3" className="animate-step-transition flex flex-col gap-3">
          <div role="tablist" aria-label={t("customizeTitle")} className="planner-extra-tabs planner-extra-tabs-road grid grid-cols-2 gap-2 sm:grid-cols-4">
            {([
              ["pace", t("drivingPace")],
              ["preferences", t("routeStyle")],
              ["crew", t("onboard")],
              ["vehicle", t("vehicle")],
            ] as const).map(([group, label]) => (
              <button
                key={group}
                id={`road-extra-tab-${group}`}
                type="button"
                role="tab"
                aria-selected={extraGroup === group}
                aria-controls="road-extra-panel"
                onClick={() => setExtraGroup(group)}
                className={`min-h-11 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                  extraGroup === group
                    ? "border-brand bg-brand-muted text-foreground"
                    : "border-border bg-card/60 text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div id="road-extra-panel" role="tabpanel" aria-labelledby={`road-extra-tab-${extraGroup}`} className="min-h-36 rounded-2xl border border-border bg-card/35 p-3 sm:p-4">
            {extraGroup === "pace" ? (
            <Field label={t("drivingPace")} icon={<Gauge className="size-3.5" />}>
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

            {extraGroup === "preferences" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("routeStyle")} hint={t("pickMany")} icon={<Route className="size-3.5" />}>
                  <div className="flex flex-wrap gap-2">
                <Chip active={routeTags.length === 0} onClick={() => setRouteTags([])} className="px-2.5 py-1 text-[11px]">
                  {t("routeMix")}
                </Chip>
                {ROUTE_STYLE_OPTIONS.map((style) => (
                  <Chip
                    key={style.id}
                    active={routeTags.includes(style.id)}
                    onClick={() => toggle(routeTags, style.id, setRouteTags)}
                    className="px-3 py-2 text-sm"
                  >
                    {t(style.label)}
                  </Chip>
                ))}
                  </div>
                </Field>
                <Field label={t("stays")} icon={<Route className="size-3.5" />}>
                  <div className="flex flex-wrap gap-2">
                    <Chip active={!basecamp} onClick={() => setBasecamp(false)} className="px-3 py-2 text-sm">
                      {t("stayMove")}
                    </Chip>
                    <Chip active={basecamp} onClick={() => setBasecamp(true)} className="px-3 py-2 text-sm">
                      {t("stayBase")}
                    </Chip>
                  </div>
                </Field>
              </div>
            ) : null}

            {extraGroup === "crew" ? (
              <Field label={t("onboard")} hint={t("crewHint")} icon={<Users className="size-3.5" />}>
                <CrewSelector crew={crew} onChange={setCrew} />
              </Field>
            ) : null}

            {extraGroup === "vehicle" ? (
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(14rem,1fr)]">
                <Field label={t("vehicle")} icon={<CarFront className="size-3.5" />}>
                  <div className="flex flex-wrap gap-2">
                {VEHICLE_OPTIONS.map((option) => (
                  <Chip key={option.id} active={vehicle === option.id} onClick={() => setVehicle(option.id)} className="px-3 py-2 text-sm">
                    {t(option.label)}
                  </Chip>
                ))}
                  </div>
                </Field>
                <Field label={t("tolls")} icon={<ReceiptText className="size-3.5" />}>
                  <Toggle checked={avoidTolls} onChange={setAvoidTolls} label={t("avoidTolls")} />
                </Field>
                <details className="rounded-xl border border-border bg-card/60 px-3 py-2 text-sm text-muted-foreground sm:col-span-2">
                  <summary className="w-fit cursor-pointer font-medium text-foreground">{t("vehicleDetails")}</summary>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Field label={t("consumption")} hint={t(vehicle === "elettrica" ? "consumptionHintEv" : "consumptionHint")} icon={<Fuel className="size-3.5" />}>
                      <div className="flex items-center gap-2">
                        <TextInput
                          type="number"
                          step="0.1"
                          className="h-11 max-w-[140px] text-sm"
                          value={consumption}
                          onChange={(e) => setConsumption(e.target.value)}
                          aria-label={t("consumption")}
                        />
                        <span className="text-xs text-muted-foreground">{vehicle === "elettrica" ? "kWh / 100 km" : "L / 100 km"}</span>
                      </div>
                      <details className="text-xs text-muted-foreground">
                        <summary className="w-fit cursor-pointer underline decoration-dotted underline-offset-2">{t("fuelPriceDetails")}</summary>
                        {liveLoading ? (
                          <p className="mt-1">{t("fuelPriceLoading")}</p>
                        ) : livePrice && !livePrice.fallback && livePrice.countryCode ? (
                          <p className="mt-1">
                            {t("fuelPriceLive", {
                              country: livePrice.countryCode,
                              price: `€${livePrice.priceEur.toFixed(livePrice.unit === "kWh" ? 3 : 2)}`,
                              unit: livePrice.unit,
                              source: livePrice.source,
                            })}
                          </p>
                        ) : null}
                      </details>
                    </Field>
                    {vehicle === "elettrica" ? (
                      <>
                        <Field label={t("evRange")} icon={<BatteryCharging className="size-3.5" />}>
                          <div className="flex items-center gap-2">
                            <TextInput type="number" step="10" min="50" className="h-11 max-w-[140px] text-sm" value={evRange} onChange={(e) => setEvRange(e.target.value)} placeholder={t("evRangePlaceholder")} />
                            <span className="text-xs text-muted-foreground">km</span>
                          </div>
                        </Field>
                        <Field label={t("kwhPrice")} icon={<Zap className="size-3.5" />}>
                          <div className="flex items-center gap-2">
                            <TextInput type="number" step="0.01" min="0" className="h-11 max-w-[140px] text-sm" value={kwhPrice} onChange={(e) => setKwhPrice(e.target.value)} placeholder={t("kwhPricePlaceholder")} />
                            <span className="text-xs text-muted-foreground">€ / kWh</span>
                          </div>
                          {kwhPrice.trim() ? <p className="text-xs text-muted-foreground">{t("kwhPriceCustomNote")}</p> : null}
                        </Field>
                      </>
                    ) : null}
                  </div>
                </details>
              </div>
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
