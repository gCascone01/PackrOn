"use client"

import type { Itinerary } from "@/lib/types"
import { fuelCost, formatEur, formatKm, tollsCost, totalCost, totalDistanceKm } from "@/lib/trip-metrics"
import { AlertTriangle, ChevronDown, Fuel, Receipt, Route, Ticket } from "lucide-react"
import { useI18n } from "@/components/locale-provider"

export function CostSummary({ itinerary }: { itinerary: Itinerary }) {
  const { t, locale } = useI18n()
  const km = totalDistanceKm(itinerary)
  const fuel = fuelCost(itinerary)
  const tolls = tollsCost(itinerary)
  const computedTotal = totalCost(itinerary)
  const { consumption, fuelPrice } = itinerary.vehicle
  const isEv = itinerary.vehicle.type === "elettrica"
  const energyUnit = isEv ? "kWh" : "L"
  // Both rows are deterministic: (km/100) x consumption x live price.
  // Gemini's estimatedFuelCostRange is deliberately NOT shown — it is a
  // free-text guess that routinely contradicts its own km estimate (e.g.
  // "450€ - 550€" next to a computed €157), which made every total look
  // broken. The field stays in the type/DB for compatibility.
  const fuelLabel = formatEur(fuel, locale)
  const totalLabel = formatEur(computedTotal, locale)
  const hasLiveTolls = typeof itinerary.tollTotalEur === "number"
  const hasTollAlerts = !hasLiveTolls && tolls <= 0 && itinerary.tollNotices.length > 0
  const tollRoute = (itinerary.tollCountries ?? []).join(" → ")
  const estimateKey = isEv ? "fuelEstimateEnergy" : "fuelEstimateFuel"

  return (
    <section className="rounded-3xl border border-[#c1842b]/20 bg-card/85 p-5 shadow-lg shadow-black/10 backdrop-blur-sm dark:border-[#f1b866]/15 dark:bg-[#10272b]/90">
      <div className="flex items-center gap-2">
        <Receipt className="size-4 text-[#9a650f] dark:text-[#f1b866]" />
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9a650f] dark:text-[#f1b866]">
          {t("costTitle")}
        </h3>
      </div>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-b border-border/60 pb-4 dark:border-white/10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          {t("costTotal")}
        </p>
        <p className="ml-auto font-display text-3xl leading-none font-extrabold tabular-nums text-[#9a650f] dark:text-[#f1b866] sm:text-4xl">
          {totalLabel}
        </p>
      </div>

      <div className="mt-1 grid grid-cols-1 divide-y divide-border/50 border-b border-border/50 sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-white/10 dark:border-white/10">
        <Stat icon={<Route className="size-4" />} label={t("costDistance")} value={formatKm(km, locale)} />
        <Stat icon={<Fuel className="size-4" />} label={t("costFuel")} value={fuelLabel} />
        <Stat
          icon={<Ticket className="size-4" />}
          label={t("costTolls")}
          value={hasTollAlerts ? t("seeAlerts") : tolls > 0 ? formatEur(tolls, locale) : formatEur(0, locale)}
          badge={hasTollAlerts}
        />
      </div>

      <details className="group mt-1 border-b border-border/50 pb-1 dark:border-white/10">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3 text-xs font-semibold text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          {t("costDetails")}
          <ChevronDown className="size-4 shrink-0 motion-safe:transition-transform motion-safe:duration-200 group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <div className="mb-3 ml-1 space-y-1.5 border-l border-[#c1842b]/35 pl-3 dark:border-[#f1b866]/25">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t(estimateKey, { consumption, unit: energyUnit, price: formatEur(fuelPrice, locale) })}
          </p>
          {hasLiveTolls && !itinerary.tollAvoided && itinerary.tollSource ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {tollRoute
                ? t("tollEstimateLive", {
                    route: tollRoute,
                    price: formatEur(tolls, locale),
                    source: itinerary.tollSource,
                  })
                : t("tollEstimateLiveNoRoute", { price: formatEur(tolls, locale), source: itinerary.tollSource })}
            </p>
          ) : null}
          {itinerary.tollAvoided ? (
            <p className="text-xs leading-relaxed text-muted-foreground">{t("tollAvoided")}</p>
          ) : null}
          {itinerary.vehicle.fuelPriceCustom ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t("fuelPriceCustom", {
                price: formatEur(fuelPrice, locale),
                unit: energyUnit,
              })}
            </p>
          ) : itinerary.vehicle.fuelCountryCode && itinerary.vehicle.fuelPriceSource && !itinerary.vehicle.fuelPriceFallback ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t("fuelPriceLive", {
                country: itinerary.vehicle.fuelCountryCode,
                price: formatEur(fuelPrice, locale),
                unit: energyUnit,
                source: itinerary.vehicle.fuelPriceSource,
              })}
            </p>
          ) : null}
        </div>
      </details>

      {itinerary.tollBreakdown && itinerary.tollBreakdown.length > 0 ? (
        <div className="mt-4 flex flex-col">
          <span className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9a650f] dark:text-[#f1b866]">
            {t("tollBreakdownTitle")}
          </span>
          {itinerary.tollBreakdown.map((line, i) => (
            <div
              key={`${line.country}-${line.label}-${i}`}
              className="flex items-start justify-between gap-3 border-b border-border/40 py-2 last:border-b-0 dark:border-white/10"
            >
              <div className="min-w-0 flex-1 text-xs leading-relaxed text-foreground">
                {line.kind === "perKm"
                  ? t("tollBreakdownPerKm", { country: line.country, km: line.km ?? 0 })
                  : `${line.label} · ${line.country}`}
              </div>
              <span className="shrink-0 text-xs font-semibold tabular-nums text-[#9a650f] dark:text-[#f1b866]">
                {formatEur(line.amountEur, locale)}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {itinerary.tollNotices.length > 0 && (
        <div className="mt-4 flex flex-col gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9a650f] dark:text-[#f1b866]">
            {t("alerts")}
          </span>
          {itinerary.tollNotices.map((n) => (
            <div
              key={n.id}
              className="flex items-start gap-2.5 rounded-r-lg border-l-2 border-amber-500/60 bg-amber-500/[0.06] px-3 py-2 dark:border-amber-300/40 dark:bg-amber-400/[0.06]"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-300" />
              <div className="flex-1 text-xs leading-relaxed text-amber-900 dark:text-amber-100">
                <span className="font-semibold">{n.country}:</span> {n.label}
                {n.cost > 0 ? (
                  <span className="ml-1 font-semibold">· {t("about", { value: formatEur(n.cost, locale) })}</span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function Stat({
  icon,
  label,
  value,
  badge,
}: {
  icon: React.ReactNode
  label: string
  value: string
  badge?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-1 py-3 sm:flex-col sm:items-start sm:justify-start sm:gap-1 sm:px-3">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
        <span className="text-[#9a650f] dark:text-[#f1b866]">{icon}</span>
        <span>{label}</span>
      </div>
      {badge ? (
        <span className="inline-flex rounded-full border border-amber-500/30 bg-amber-500/[0.06] px-2 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-300/20 dark:text-amber-100">
          {value}
        </span>
      ) : (
        <span className="font-display text-lg font-bold tabular-nums text-foreground sm:text-xl">{value}</span>
      )}
    </div>
  )
}
