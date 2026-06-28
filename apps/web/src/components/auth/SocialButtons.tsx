"use client"

import { toast } from "sonner"

import { Button } from "@/components/ui/button"

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 48 48" aria-hidden>
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.5 0 10.4-2.1 14.1-5.6l-6.5-5.5C29.6 34.6 26.9 36 24 36c-5.2 0-9.6-3.3-11.2-7.9l-6.5 5C9.6 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.5l6.5 5.5C39.8 36.5 44 31 44 24c0-1.3-.1-2.3-.4-3.5z"
      />
    </svg>
  )
}

function AppleIcon() {
  return (
    <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden>
      <path d="M16.365 1.43c0 1.14-.42 2.2-1.12 2.99-.74.86-1.96 1.53-3.06 1.44-.13-1.1.42-2.27 1.06-3 .73-.83 2-1.46 3.12-1.43zM20.5 17.05c-.55 1.27-.82 1.84-1.53 2.96-.99 1.57-2.39 3.53-4.12 3.54-1.54.02-1.94-1.01-4.03-1-2.09.01-2.52 1.02-4.06 1.01-1.73-.02-3.05-1.78-4.04-3.35C-.05 16.05-.4 11.8 1.21 9.55c.94-1.34 2.42-2.13 3.81-2.13 1.42 0 2.31.97 3.49.97 1.14 0 1.84-.97 3.48-.97 1.24 0 2.55.68 3.49 1.85-3.07 1.68-2.57 6.06.02 7.78z" />
    </svg>
  )
}

export function SocialButtons() {
  const notify = () =>
    toast.info("Social sign-in isn't configured in this boilerplate.")

  return (
    <div className="grid grid-cols-2 gap-3">
      <Button
        type="button"
        variant="outline"
        className="h-11 gap-2 border-white/15 bg-transparent hover:bg-white/5"
        onClick={notify}
      >
        <GoogleIcon /> Google
      </Button>
      <Button
        type="button"
        variant="outline"
        className="h-11 gap-2 border-white/15 bg-transparent hover:bg-white/5"
        onClick={notify}
      >
        <AppleIcon /> Apple
      </Button>
    </div>
  )
}

export function AuthDivider({ label }: { label: string }) {
  return (
    <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      {label}
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}
