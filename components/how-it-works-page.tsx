"use client"

import { HomeCta, MarketingShell } from "@/components/marketing-shell"
import { useI18n } from "@/components/locale-provider"
import type { MessageKey } from "@/lib/i18n"

const STEPS: Array<{ title: MessageKey; body: MessageKey }> = [
  { title: "howStep1Title", body: "howStep1Body" },
  { title: "howStep2Title", body: "howStep2Body" },
  { title: "howStep3Title", body: "howStep3Body" },
  { title: "howStep4Title", body: "howStep4Body" },
]

export function HowItWorksPage() {
  const { t } = useI18n()

  return (
    <MarketingShell eyebrow="howEyebrow" title="howTitle" intro="howIntro" wide singleScreen>
      <ol className="grid grid-cols-2 gap-3 sm:gap-4">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#10272b]/55 p-5 shadow-lg shadow-black/10 backdrop-blur-md sm:flex-row sm:gap-4"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#f1b866] text-sm font-bold text-[#10272b]">
              {index + 1}
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-white">{t(step.title)}</h2>
              <p className="mt-1 text-sm leading-relaxed text-white/65">{t(step.body)}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-4">
        <HomeCta label="howCta" />
      </div>
    </MarketingShell>
  )
}
