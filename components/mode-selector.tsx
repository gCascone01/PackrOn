"use client"

import type { TripMode } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Building2, Car, Check } from "lucide-react"
import { useI18n } from "@/components/locale-provider"

export function ModeSelector({
  mode,
  onChange,
}: {
  mode: TripMode
  onChange: (mode: TripMode) => void
}) {
  const { t } = useI18n()
  const modes: Array<{
    id: TripMode
    icon: typeof Car
    title: string
    subtitle: string
  }> = [
    {
      id: "road",
      icon: Car,
      title: t("modeRoadTitle"),
      subtitle: t("modeRoadSubtitle"),
    },
    {
      id: "city",
      icon: Building2,
      title: t("modeCityTitle"),
      subtitle: t("modeCitySubtitle"),
    },
  ]

  return (
    <div role="group" aria-label={t("itineraryType")} className="grid grid-cols-2 gap-2">
      {modes.map((m) => {
        const active = mode === m.id
        const Icon = m.icon
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => onChange(m.id)}
            aria-pressed={active}
            aria-label={m.title}
            className={cn(
              "group relative flex min-h-32 flex-col items-center justify-center gap-3 rounded-2xl border p-5 text-center outline-none transition-all duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20 sm:min-h-40 sm:p-6",
              active
                ? "border-brand bg-brand-muted/60 text-foreground shadow-sm ring-1 ring-brand/20"
                : "border-border bg-card/60 text-muted-foreground hover:border-brand/45 hover:text-foreground",
            )}
          >
            <Icon className="size-7 text-brand" />
            <span className="font-display text-lg font-bold">{m.title}</span>
            <span className="max-w-56 text-sm leading-relaxed text-muted-foreground">{m.subtitle}</span>
            {active ? (
              <span className="absolute right-4 top-4 flex size-6 items-center justify-center rounded-full bg-brand text-brand-foreground">
                <Check className="size-4" />
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
