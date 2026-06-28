import { AuthShowcase } from "@/components/auth/AuthShowcase"

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="dark min-h-screen w-full bg-[#23232b] text-foreground">
      <div className="mx-auto flex min-h-screen max-w-6xl items-center justify-center p-3 sm:p-6">
        <div className="grid w-full overflow-hidden rounded-3xl border border-white/10 bg-[#1b1b21] p-3 shadow-2xl md:h-[860px] md:max-h-[92vh] md:grid-cols-2">
          <AuthShowcase />
          <div className="flex items-center justify-center overflow-y-auto p-6 md:p-12">
            <div className="w-full max-w-md">{children}</div>
          </div>
        </div>
      </div>
    </div>
  )
}
