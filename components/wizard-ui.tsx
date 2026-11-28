"use client"

import type { ReactNode } from "react"
import {
  Building2,
  CarFront,
  Check,
  Minus,
  Plus,
  Route,
  Sparkles,
} from "lucide-react"
import { useI18n } from "@/components/locale-provider"
import { cn } from "@/lib/utils"
import type { MessageKey } from "@/lib/i18n"

export function Field({
  label,
  hint,
  icon,
  children,
}: {
  label: string
  hint?: string
  icon?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label className="flex items-center gap-2 text-sm font-semibold text-foreground">
          {icon ? <span className="text-brand">{icon}</span> : null}
          {label}
        </label>
        {hint ? <span className="text-[10px] text-muted-foreground">{hint}</span> : null}
      </div>
      {children}
    </div>
  )
}

export function TextInput({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-xl border border-border bg-card px-3.5 text-sm text-foreground shadow-xs outline-none transition-all duration-200 ease-out",
        "placeholder:text-muted-foreground hover:border-brand/45 hover:shadow-sm focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20",
        className,
      )}
      {...props}
    />
  )
}

export function TextArea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "min-h-[88px] w-full resize-none rounded-xl border border-border bg-card px-3.5 py-3 text-sm leading-relaxed text-foreground shadow-xs outline-none transition-all duration-200 ease-out",
        "placeholder:text-muted-foreground hover:border-brand/45 hover:shadow-sm focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20",
        className,
      )}
      {...props}
    />
  )
}

export function Chip({
  active,
  onClick,
  children,
  className,
}: {
  active?: boolean
  onClick?: () => void
  children: ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium outline-none transition-all duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-95 focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20",
        active
          ? "border-brand bg-brand-muted text-[color:var(--brand)] shadow-sm ring-1 ring-brand/15"
          : "border-border bg-card text-muted-foreground hover:border-brand/45 hover:text-foreground hover:shadow-sm",
        className,
      )}
    >
      {children}
    </button>
  )
}

export function NoteQuickChips({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  const { t } = useI18n()
  const suggestions = [
    { label: "noteChipAvoid", text: "noteTextAvoid" },
    { label: "noteChipStops", text: "noteTextStops" },
    { label: "noteChipCalm", text: "noteTextCalm" },
  ] as const

  const append = (text: MessageKey) => {
    const phrase = t(text)
    if (value.includes(phrase)) return
    const current = value.trim().replace(/[.!?;,\s]+$/, "")
    onChange(current ? `${current}; ${phrase}` : phrase)
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {suggestions.map((suggestion) => (
        <Chip
          key={suggestion.label}
          onClick={() => append(suggestion.text)}
          className="px-3 py-1.5 text-xs"
        >
          {t(suggestion.label)}
        </Chip>
      ))}
    </div>
  )
}

export function CrewSelector({
  crew,
  onChange,
}: {
  crew: string[]
  onChange: (crew: string[]) => void
}) {
  const { t } = useI18n()
  const options = [
    { id: "solo", label: "crewSolo" },
    { id: "couple", label: "crewCouple" },
    { id: "family", label: "crewFamily" },
    { id: "friends", label: "crewFriends" },
    { id: "dog", label: "crewDog" },
  ] as const

  const select = (id: string) => {
    if (id === "dog") {
      onChange(crew.includes(id) ? crew.filter((item) => item !== id) : [...crew, id])
    } else if (crew.includes(id)) {
      onChange(crew.filter((item) => item !== id))
    } else {
      onChange([...crew.filter((item) => item === "dog"), id])
    }
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <Chip
          key={option.id}
          active={crew.includes(option.id)}
          onClick={() => select(option.id)}
          className="px-3 py-2 text-sm"
        >
          {t(option.label)}
        </Chip>
      ))}
    </div>
  )
}

export function OptionCard({
  active,
  onClick,
  title,
  description,
  icon,
}: {
  active?: boolean
  onClick?: () => void
  title: string
  description?: string
  icon?: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex w-full flex-col items-start gap-1 rounded-2xl border p-4 text-left outline-none transition-all duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20",
        active
          ? "border-brand bg-brand-muted/60 shadow-sm ring-1 ring-brand/20"
          : "border-border bg-card hover:border-brand/45 hover:shadow-sm",
      )}
    >
      <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
        {icon}
        {title}
      </span>
      {description ? (
        <span className="text-xs leading-relaxed text-muted-foreground">{description}</span>
      ) : null}
    </button>
  )
}

export function NumberStepper({
  value,
  min = 1,
  max = 30,
  unit,
  onChange,
}: {
  value: number
  min?: number
  max?: number
  unit?: string
  onChange: (value: number) => void
}) {
  const { t } = useI18n()
  const dec = () => onChange(Math.max(min, value - 1))
  const inc = () => onChange(Math.min(max, value + 1))
  return (
    <div className="inline-flex h-12 items-center gap-1 rounded-xl border border-border bg-card p-1 shadow-xs transition-all duration-200 hover:border-brand/35 hover:shadow-sm">
      <button
        type="button"
        onClick={dec}
        disabled={value <= min}
        aria-label={t("decrease")}
        className="flex size-10 items-center justify-center rounded-lg text-foreground outline-none transition-all duration-200 hover:bg-brand-muted hover:text-brand active:scale-90 focus-visible:ring-3 focus-visible:ring-brand/20 disabled:pointer-events-none disabled:opacity-40"
      >
        <Minus className="size-4" />
      </button>
      <span className="min-w-[92px] text-center text-sm font-semibold tabular-nums text-foreground">
        {value} {unit}
      </span>
      <button
        type="button"
        onClick={inc}
        disabled={value >= max}
        aria-label={t("increase")}
        className="flex size-10 items-center justify-center rounded-lg text-foreground outline-none transition-all duration-200 hover:bg-brand-muted hover:text-brand active:scale-90 focus-visible:ring-3 focus-visible:ring-brand/20 disabled:pointer-events-none disabled:opacity-40"
      >
        <Plus className="size-4" />
      </button>
    </div>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-3 text-left shadow-xs outline-none transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-brand/45 hover:shadow-sm active:translate-y-0 focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20"
    >
      <span className="text-sm font-medium text-foreground">{label}</span>
      <span
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full transition",
          checked ? "bg-brand" : "bg-muted-foreground/30",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-5 rounded-full bg-white shadow transition-all",
            checked ? "left-[22px]" : "left-0.5",
          )}
        />
      </span>
    </button>
  )
}

export function StepProgress({
  steps,
  current,
  onSelect,
}: {
  steps: string[]
  current: number
  /** Jump to a step (forward jumps run the same validation as Continue). */
  onSelect?: (index: number) => void
}) {
  return (
    <ol className="flex items-center rounded-2xl border border-border bg-muted/30 p-2 sm:p-2.5">
      {steps.map((label, i) => {
        const done = i < current
        const active = i === current
        const clickable = Boolean(onSelect) && !active
        const content = (
          <>
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all duration-300",
                  done && "bg-brand text-brand-foreground",
                  active && "bg-brand text-brand-foreground ring-4 ring-brand/15",
                  !done && !active && "bg-muted text-muted-foreground",
                )}
              >
                {done ? <Check className="size-3.5" /> : i + 1}
              </span>
              <span
                className={cn(
                  "min-w-0 truncate text-[11px] font-medium",
                  active && "font-semibold text-foreground",
                  done && !active && "text-foreground",
                  !done && !active && "text-muted-foreground",
                )}
              >
                {label}
              </span>
            </div>
            {i < steps.length - 1 ? (
              <span className="relative mx-2 hidden h-1 flex-1 overflow-hidden rounded-full bg-border md:block" aria-hidden="true">
                <span className={cn("absolute inset-y-0 left-0 rounded-full bg-brand transition-all duration-500", done ? "w-full" : "w-0")} />
              </span>
            ) : null}
          </>
        )
        return (
          <li
            key={label}
            aria-current={active ? "step" : undefined}
            className={cn(
              "relative flex min-w-0 flex-1 items-center rounded-xl px-1.5 py-1.5 transition-all duration-300 sm:px-2",
              active && "bg-card shadow-sm ring-1 ring-brand/15",
              done && !active && "bg-brand-muted/45",
            )}
          >
            {clickable ? (
              <button
                type="button"
                onClick={() => onSelect?.(i)}
                aria-label={label}
                className="flex min-w-0 flex-1 cursor-pointer items-center rounded-lg transition hover:bg-card/70 hover:shadow-sm hover:ring-1 hover:ring-brand/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                {content}
              </button>
            ) : (
              content
            )}
          </li>
        )
      })}
    </ol>
  )
}

export function WizardPreview({
  mode,
  title,
  detail,
  accent = "brand",
  icon,
  meta,
  label,
}: {
  mode: "road" | "city"
  title: string
  detail: string
  accent?: "brand" | "amber" | "green"
  icon?: ReactNode
  meta: string
  label: string
}) {
  const Icon = icon ? null : mode === "road" ? CarFront : Building2
  const accentColor = {
    brand: "text-brand",
    amber: "text-amber-300",
    green: "text-emerald-300",
  }[accent]

  return (
    <aside
      aria-label={label}
      className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card/60 px-3 py-2"
    >
      <div className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted", accentColor)}>
        {icon ?? (Icon ? <Icon className="size-4" /> : null)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-0.5 flex items-center gap-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          <Sparkles className="size-2.5 text-brand" />
          {label}
        </div>
        <div className="truncate text-xs font-semibold text-foreground">
          {title} <span className="text-muted-foreground">{mode === "road" ? "→" : "·"}</span> {detail}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1 text-[10px] font-medium text-muted-foreground">
        <Route className="size-3" />
        <span>{meta}</span>
      </div>
    </aside>
  )
}
