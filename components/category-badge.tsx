"use client"

import type { StopCategory } from "@/lib/types"
import { CATEGORY_KEYS } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import {
  Building2,
  Camera,
  Landmark,
  Leaf,
  Moon,
  ParkingCircle,
  UtensilsCrossed,
  Castle,
  Zap,
  type LucideIcon,
} from "lucide-react"
import { useI18n } from "@/components/locale-provider"

const META: Record<StopCategory, LucideIcon> = {
  citta: Building2,
  natura: Leaf,
  borgo: Castle,
  panorama: Camera,
  food: UtensilsCrossed,
  cultura: Landmark,
  sosta: ParkingCircle,
  ricarica: Zap,
  notte: Moon,
}

export function CategoryBadge({
  category,
  className,
}: {
  category: StopCategory
  className?: string
}) {
  const { t } = useI18n()
  const Icon = META[category]
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-brand-muted px-2.5 py-1 text-xs font-medium text-[color:var(--brand)]",
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {t(CATEGORY_KEYS[category])}
    </span>
  )
}
