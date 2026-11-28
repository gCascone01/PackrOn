"use client"

import { useRef, useState } from "react"
import type { DragEvent } from "react"
import type { Stop } from "@/lib/types"
import { CategoryBadge } from "@/components/category-badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { BedDouble, Camera, Car, ChevronDown, ChevronUp, Church, Clock, Ellipsis, FileText, Footprints, GripVertical, Hourglass, Landmark, MapPin, ParkingSquare, RefreshCw, Search, Ticket, Trash2, UtensilsCrossed, X } from "lucide-react"
import { bookingSearchUrl, getYourGuideSearchUrl, googleMapsSearchUrl } from "@/lib/external-links"
import { withPreviousStop } from "@/lib/alternatives"
import type { StopImage } from "@/lib/stop-image"
import { useI18n } from "@/components/locale-provider"

function estimatedEndTime(start: string, duration?: string): string | null {
  if (!duration) return null
  const match = duration.match(/(?:(\d+)h)?\s*(?:(\d+)m)?/)
  if (!match || (!match[1] && !match[2])) return null
  const [hours, minutes] = start.split(":").map(Number)
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null
  const total = hours * 60 + minutes + Number(match[1] || 0) * 60 + Number(match[2] || 0)
  const endHours = Math.floor((total % 1440) / 60)
  const endMinutes = total % 60
  return `${String(endHours).padStart(2, "0")}:${String(endMinutes).padStart(2, "0")}`
}

function substopIcon(type: string | undefined, name: string) {
  const normalizedType = (type ?? "").toLowerCase()
  const normalizedName = name.toLowerCase()
  if (/walk|stroll|trail|hike|path/.test(`${normalizedType} ${normalizedName}`)) return Footprints
  if (/church|basilica|cathedral|chapel/.test(`${normalizedType} ${normalizedName}`)) return Church
  if (/museum|monument|palace|castle|fort|ruins|temple|landmark/.test(`${normalizedType} ${normalizedName}`)) return Landmark
  if (/food|taste|try|market|dish|wine|gelato|waffle/.test(`${normalizedType} ${normalizedName}`)) return UtensilsCrossed
  if (/viewpoint/.test(`${normalizedType} ${normalizedName}`)) return Camera
  return MapPin
}

function isExternalHttpUrl(value: string | undefined): value is string {
  if (!value) return false
  try {
    const protocol = new URL(value).protocol
    return protocol === "https:" || protocol === "http:"
  } catch {
    return false
  }
}

function closeStopActions(element: HTMLElement) {
  element.closest("details")?.removeAttribute("open")
}

export function StopCard({
  stop,
  seq,
  selected,
  showParking,
  onSelect,
  onRemove,
  onReplace,
  previousStop,
  dragging,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
  onDragStart,
  onDragEnter,
  onDragEnd,
  onDrop,
}: {
  stop: Stop
  seq: number
  selected: boolean
  showParking: boolean
  onSelect: () => void
  onRemove: () => void
  onReplace: (next: Stop) => void
  /** Stop this one replaced, if any — pinned atop the alternatives for revert. */
  previousStop?: Stop | null
  dragging: boolean
  /** Tap-friendly reorder (mobile-first alternative to drag & drop). */
  onMoveUp: () => void
  onMoveDown: () => void
  canMoveUp: boolean
  canMoveDown: boolean
  onDragStart: (e: DragEvent) => void
  onDragEnter: (e: DragEvent) => void
  onDragEnd: (e: DragEvent) => void
  onDrop: (e: DragEvent) => void
}) {
  const { t, locale } = useI18n()
  const [alts, setAlts] = useState<Stop[] | null>(null)
  const [loadingAlts, setLoadingAlts] = useState(false)
  const [hint, setHint] = useState("")
  const altsAbort = useRef<AbortController | null>(null)
  const [description, setDescription] = useState<string | null>(null)
  const [stopImage, setStopImage] = useState<StopImage | null>(null)
  const [loadingDescription, setLoadingDescription] = useState(false)
  const [showDescription, setShowDescription] = useState(false)
  const isOvernightStop = stop.category === "notte"
  const isDriveStop = stop.kind === "drive"
  const endTime = stop.endTime || estimatedEndTime(stop.time, stop.duration)
  const experienceQuery = (() => {
    const candidate = (stop.getYourGuideQuery || stop.name || "").trim()
    if (!candidate) return stop.name
    return stop.name.toLowerCase().includes(candidate.toLowerCase()) ? stop.name : candidate
  })()

  const fetchAlternatives = async (hintValue: string) => {
    // A new search supersedes the in-flight one: abort it so a stale
    // response can never overwrite fresher results.
    altsAbort.current?.abort()
    const ctrl = new AbortController()
    altsAbort.current = ctrl
    setLoadingAlts(true)
    try {
      const res = await fetch("/api/suggest-stops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stop, locale, hint: hintValue.trim().slice(0, 200) }),
        signal: ctrl.signal,
      })
      const data = (await res.json()) as { alternatives?: Stop[]; error?: string }
      if (!res.ok || !data.alternatives?.length) {
        throw new Error(data.error || t("apiAltsFail"))
      }
      setAlts(data.alternatives)
    } catch (e) {
      // Superseded by a newer search: keep whatever is shown, don't wipe it.
      if (e instanceof Error && e.name === "AbortError") return
      setAlts(null)
    } finally {
      if (altsAbort.current === ctrl) setLoadingAlts(false)
    }
  }

  const closeAlternatives = () => {
    altsAbort.current?.abort()
    setAlts(null)
  }

  const openAlternatives = async () => {
    if (alts) {
      closeAlternatives()
      return
    }
    await fetchAlternatives(hint)
  }

  const applyHint = async () => {
    if (!hint.trim()) return
    await fetchAlternatives(hint)
  }

  // Stop this one replaced (if any), pinned atop the alternatives so the
  // user can revert. Owned by ResultView: StopCard remounts on replace
  // (keyed by stop.id), so local state would not survive.
  const pinnedPrev = previousStop && previousStop.id !== stop.id ? previousStop : null
  const shownAlts = withPreviousStop(alts ?? [], pinnedPrev)

  const useAlternative = (a: Stop) => {
    altsAbort.current?.abort()
    onReplace({ ...a, time: stop.time, parking: stop.parking })
    setAlts(null)
  }

  // Single alternative row, shared by the loaded list and the pinned
  // previous-stop row that stays visible while fresh results load.
  const renderAltRow = (a: Stop) => (
    <li
      key={a.id}
      onClick={(e) => {
        e.stopPropagation()
        useAlternative(a)
      }}
      className={cn(
        "flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2 transition hover:border-brand/50 hover:shadow-sm",
        pinnedPrev &&
          a.id === pinnedPrev.id &&
          "border-brand/60 bg-brand-muted dark:border-brand/40 dark:bg-brand/15",
      )}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-foreground">{a.name}</span>
          <CategoryBadge category={a.category} />
          {pinnedPrev && a.id === pinnedPrev.id ? (
            <span className="inline-flex shrink-0 items-center rounded-full bg-brand-muted px-2 py-0.5 text-[11px] font-semibold text-[color:var(--brand)] dark:bg-brand/20 dark:text-[color:var(--brand)]">
              {t("previousStop")}
            </span>
          ) : null}
        </div>
        <p className="truncate text-xs text-muted-foreground">{a.description}</p>
      </div>
      <Button
        type="button"
        size="sm"
        className="cursor-pointer"
        onClick={(e) => {
          e.stopPropagation()
          useAlternative(a)
        }}
      >
        {t("useAlt")}
      </Button>
    </li>
  )

  const fetchDescription = async () => {
    if (description) {
      setShowDescription(true)
      return
    }
    setLoadingDescription(true)
    try {
      const res = await fetch("/api/describe-stop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stop, locale }),
      })
      const data = (await res.json()) as { description?: string; image?: StopImage | null; error?: string }
      if (!res.ok || !data.description) {
        throw new Error(data.error || t("descriptionUnavailable"))
      }
      setDescription(data.description)
      setStopImage(data.image ?? null)
      setShowDescription(true)
    } catch {
      setDescription(t("descriptionUnavailable"))
      setShowDescription(true)
    } finally {
      setLoadingDescription(false)
    }
  }

  return (
    <li
      id={`stop-card-${stop.id}`}
      draggable
      onDragStart={onDragStart}
      onDragEnter={onDragEnter}
      onDragEnd={onDragEnd}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      onClick={onSelect}
      className={cn(
        "group relative rounded-2xl bg-transparent p-4 motion-safe:transition-colors motion-safe:duration-200 motion-reduce:transition-none",
        selected ? "bg-brand-muted/20 shadow-sm" : "hover:bg-card/55",
        dragging && "opacity-50",
      )}
    >
      <span className="absolute top-4 left-[-30px] z-10 flex size-7 shrink-0 items-center justify-center rounded-full bg-[#f1b866] text-xs font-bold text-[#10272b] sm:left-[-34px]">
        {seq}
      </span>
      <div className="flex items-start gap-2">
        {/* Tap-friendly reorder: chevron buttons work on touch where HTML5
            drag & drop is impractical; the grip handle remains for desktop. */}
        <div
          className="flex shrink-0 flex-col items-center gap-0.5 opacity-50 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 motion-reduce:transition-none"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            aria-label={t("moveUp")}
            title={t("moveUp")}
            disabled={!canMoveUp}
            onClick={onMoveUp}
            className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
          >
            <ChevronUp className="size-5" />
          </button>
          <button
            type="button"
            aria-label={t("drag")}
            title={t("drag")}
            onClick={(e) => e.stopPropagation()}
            className="hidden cursor-grab touch-none text-muted-foreground/60 transition hover:text-foreground group-hover:text-foreground group-focus-within:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand active:cursor-grabbing sm:block"
          >
            <GripVertical className="size-5" />
          </button>
          <button
            type="button"
            aria-label={t("moveDown")}
            title={t("moveDown")}
            disabled={!canMoveDown}
            onClick={onMoveDown}
            className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
          >
            <ChevronDown className="size-5" />
          </button>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-muted px-2.5 py-1 font-semibold tabular-nums text-brand">
              <Clock className="size-3.5" aria-hidden />
              <span aria-label={endTime ? `${stop.time} - ${endTime}` : stop.time}>
                {endTime ? `${stop.time}–${endTime}` : stop.time}
              </span>
            </span>
            {stop.duration ? (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Hourglass className="size-3.5 text-brand" />
                {stop.duration}
              </span>
            ) : null}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h4 className="font-display text-base font-bold leading-tight text-foreground sm:text-lg">
              {stop.name}
            </h4>
            {isDriveStop ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-400/20 dark:text-slate-200">
                <Car className="size-3.5" aria-hidden />
                {t("drive")}
              </span>
            ) : <CategoryBadge category={stop.category} />}
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{stop.description}</p>

          {showParking && !isDriveStop && stop.parking ? (
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <ParkingSquare className="size-3.5 shrink-0 text-brand" />
              {stop.parking}
            </p>
          ) : null}

          {stop.substops?.length ? (
            <div className="mt-4 ml-1 sm:ml-2">
              <p className="text-xs font-medium text-muted-foreground">{t("subStopsTitle")}</p>
              <div className="mt-2.5 ml-1 flex min-w-0 flex-col border-l border-[#c1842b]/35 dark:border-white/10">
                {stop.substops.map((substop, index) => {
                  const Icon = substopIcon(substop.type, substop.name)
                  const ticketUrl = (isExternalHttpUrl(substop.bookingUrl) ? substop.bookingUrl : null) || (substop.getYourGuideQuery
                    ? getYourGuideSearchUrl(substop.getYourGuideQuery)
                    : null)
                  return (
                    <article
                      key={`${substop.name}-${index}`}
                      className="min-w-0 border-b border-border/35 px-3 py-3 first:pt-1 last:border-b-0 last:pb-1 transition-colors hover:bg-[#f1b866]/[0.06] motion-safe:duration-200 motion-reduce:transition-none dark:hover:bg-white/[0.04]"
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#f1b866]/15 text-[#9a650f] dark:text-[#f1b866]">
                          <Icon className="size-4" aria-hidden />
                        </span>
                        <h5 className="min-w-0 flex-1 break-words pt-1 text-sm font-semibold leading-snug text-foreground">{substop.name}</h5>
                        <a
                          href={googleMapsSearchUrl(substop.name)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`${t("openInMaps")}: ${substop.name}`}
                          title={t("openInMaps")}
                          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-background hover:text-[#9a650f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c1842b] dark:hover:text-[#f1b866] dark:focus-visible:ring-[#f1b866] motion-reduce:transition-none"
                        >
                          <MapPin className="size-4" />
                        </a>
                      </div>
                      {substop.description ? (
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                          {substop.description}
                        </p>
                      ) : null}
                      {substop.bookingQuery || ticketUrl ? (
                        <div className="mt-3 flex justify-end gap-2">
                          {substop.bookingQuery ? (
                            <a
                              href={bookingSearchUrl(substop.bookingQuery)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-semibold text-foreground transition hover:border-brand/40 hover:text-brand"
                            >
                              <BedDouble className="size-3.5" aria-hidden />
                              {t("lodging")}
                            </a>
                          ) : null}
                          {ticketUrl ? (
                            <a
                              href={ticketUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#c1842b]/45 bg-transparent px-3 text-xs font-semibold text-[#9a650f] transition-colors hover:bg-[#f1b866]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c1842b] dark:border-[#f1b866]/40 dark:text-[#f1b866] dark:hover:bg-[#f1b866]/10 dark:focus-visible:ring-[#f1b866] motion-reduce:transition-none"
                            >
                              <Ticket className="size-3.5" aria-hidden />
                              {t("getTickets")}
                            </a>
                          ) : null}
                        </div>
                      ) : null}
                    </article>
                  )
                })}
              </div>
            </div>
          ) : null}

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/70 pt-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {stop.lat != null && stop.lng != null ? (
                <a
                  href={googleMapsSearchUrl(stop.name, stop.lat, stop.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[#f1b866] px-2.5 text-xs font-semibold text-[#10272b] transition-colors hover:brightness-95 motion-reduce:transition-none"
                >
                  <MapPin className="size-3.5" />
                  {t("openInMaps")}
                </a>
              ) : null}
              {!isDriveStop ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-lg px-2.5 text-xs font-semibold motion-reduce:transition-none motion-reduce:transform-none"
                  onClick={(e) => {
                    e.stopPropagation()
                    fetchDescription()
                  }}
                >
                  <FileText className={cn("size-3.5", loadingDescription && "animate-spin")} />
                  {t("description")}
                </Button>
              ) : null}
            </div>

            <details
              className="relative shrink-0"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                if (e.key !== "Escape" || !e.currentTarget.open) return
                e.preventDefault()
                e.currentTarget.open = false
                e.currentTarget.querySelector("summary")?.focus()
              }}
            >
              <summary
                aria-label={t("moreStopActions")}
                title={t("moreStopActions")}
                className="flex size-8 cursor-pointer list-none items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:border-brand/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand motion-reduce:transition-none [&::-webkit-details-marker]:hidden"
              >
                <Ellipsis className="size-4" aria-hidden />
              </summary>
              <div className="absolute right-0 bottom-full z-30 mb-2 flex min-w-48 flex-col rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-xl">
                {isOvernightStop ? (
                  <>
                    <a
                      href={bookingSearchUrl(stop.bookingQuery || stop.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => closeStopActions(e.currentTarget)}
                      className="flex min-h-9 items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand motion-reduce:transition-none"
                    >
                      <BedDouble className="size-4" />
                      {t("lodging")}
                    </a>
                    {stop.bookingCity ? (
                      <a
                        href={bookingSearchUrl(stop.bookingCity)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => closeStopActions(e.currentTarget)}
                        className="flex min-h-9 items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand motion-reduce:transition-none"
                      >
                        <Search className="size-4" />
                        {t("otherLodgings")}
                      </a>
                    ) : null}
                  </>
                ) : null}
                {!isOvernightStop && !isDriveStop && !stop.substops?.length ? (
                  <a
                    href={getYourGuideSearchUrl(experienceQuery)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => closeStopActions(e.currentTarget)}
                    className="flex min-h-9 items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand motion-reduce:transition-none"
                  >
                    <Ticket className="size-4" />
                    {t("experiences")}
                  </a>
                ) : null}
                {!isDriveStop ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      closeStopActions(e.currentTarget)
                      openAlternatives()
                    }}
                    className="flex min-h-9 items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand motion-reduce:transition-none"
                  >
                    <RefreshCw className={cn("size-4", loadingAlts && "animate-spin motion-reduce:animate-none")} />
                    {t("changeStop")}
                  </button>
                ) : null}
                <div className="my-1 border-t border-border/70" />
                <button
                  type="button"
                  onClick={(e) => {
                    closeStopActions(e.currentTarget)
                    onRemove()
                  }}
                  className="flex min-h-9 items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/40 motion-reduce:transition-none"
                >
                  <Trash2 className="size-4" />
                  {t("remove")}
                </button>
              </div>
            </details>
          </div>

          {(loadingAlts || alts) && (
            <div className="mt-3 rounded-xl border border-border bg-muted/50 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">{t("altsTitle")}</span>
                {alts ? (
                  <button
                    type="button"
                    aria-label={t("closeAlts")}
                    onClick={(e) => {
                      e.stopPropagation()
                      closeAlternatives()
                    }}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-4" />
                  </button>
                ) : null}
              </div>
              {loadingAlts ? (
                <div className="flex flex-col gap-2">
                  {pinnedPrev ? (
                    <ul className="flex flex-col gap-2">{renderAltRow(pinnedPrev)}</ul>
                  ) : null}
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
                  ))}
                </div>
              ) : (
                <ul className="flex flex-col gap-2">{shownAlts.map(renderAltRow)}</ul>
              )}
              <form
                className="mt-2 flex items-center gap-2"
                onClick={(e) => e.stopPropagation()}
                onSubmit={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  applyHint()
                }}
              >
                <input
                  type="text"
                  value={hint}
                  maxLength={200}
                  onChange={(e) => setHint(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  placeholder={t("altsHintPlaceholder")}
                  aria-label={t("altsHintPlaceholder")}
                  className="h-9 min-w-0 flex-1 rounded-xl border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-brand focus:outline-none disabled:opacity-60"
                />
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  className="h-9 shrink-0 rounded-xl font-semibold"
                  disabled={!hint.trim()}
                >
                  <Search className={cn("size-3.5", loadingAlts && "animate-spin")} />
                  {t("altsHintApply")}
                </Button>
              </form>
            </div>
          )}

          {showDescription && description && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
              onClick={() => setShowDescription(false)}
              role="dialog"
              aria-modal="true"
              aria-labelledby="description-title"
            >
              <div
                className="relative w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mb-3 flex items-center justify-between">
                  <h3 id="description-title" className="font-semibold text-foreground">
                    {t("description")} - {stop.name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowDescription(false)}
                    className="rounded-lg p-1 text-muted-foreground hover:bg-muted transition"
                    aria-label="Close"
                  >
                    <X className="size-5" />
                  </button>
                </div>
                <div className="prose prose-sm max-w-none text-foreground">
                  {stopImage ? (
                    <figure className="mb-4">
                      <img
                        src={stopImage.url}
                        alt={stopImage.title}
                        loading="lazy"
                        className="aspect-video w-full rounded-xl object-cover"
                      />
                      <figcaption className="mt-1.5 text-xs text-muted-foreground">
                        <a
                          href={stopImage.pageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="underline underline-offset-2 hover:text-foreground"
                        >
                          {stopImage.title}
                        </a>{" "}
                        · {t("imageViaWikipedia")}
                      </figcaption>
                    </figure>
                  ) : null}
                  <p className="whitespace-pre-wrap">{description}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </li>
  )
}
