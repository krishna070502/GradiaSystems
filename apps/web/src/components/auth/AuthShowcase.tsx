"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { cn } from "@/lib/utils"

const SLIDES = [
  "Run every approval from one place.",
  "Workflows that move at the speed of business.",
  "Multi-tenant ERP, built to scale.",
]

export function AuthShowcase() {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setIndex((p) => (p + 1) % SLIDES.length), 4500)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="relative hidden overflow-hidden rounded-2xl md:block">
      {/* Layered gradient backdrop evoking a dusk landscape */}
      <div className="absolute inset-0 bg-gradient-to-b from-violet-500 via-violet-900 to-slate-950" />
      <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_-10%,rgba(167,139,250,0.6),transparent_60%)]" />
      <div className="absolute -bottom-32 -left-16 h-96 w-[140%] rotate-[8deg] rounded-[100%] bg-slate-950/80 blur-2xl" />
      <div className="absolute -bottom-10 right-[-10%] h-72 w-[90%] -rotate-6 rounded-[100%] bg-violet-950/70 blur-2xl" />

      {/* Content */}
      <div className="relative flex h-full flex-col justify-between p-8 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15 text-lg font-bold backdrop-blur">
              G
            </div>
            <span className="text-lg font-semibold tracking-tight">
              GradiaSystems
            </span>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-sm font-medium backdrop-blur transition-colors hover:bg-white/25"
          >
            Back to website <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div>
          <h2 className="font-display text-3xl font-semibold leading-snug">
            {SLIDES[index]}
          </h2>
          <div className="mt-6 flex gap-2">
            {SLIDES.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setIndex(idx)}
                aria-label={`Slide ${idx + 1}`}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  idx === index ? "w-8 bg-white" : "w-4 bg-white/40"
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
