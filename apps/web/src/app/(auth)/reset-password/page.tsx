"use client"

import { Suspense, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { PasswordInput } from "@/components/auth/PasswordInput"
import { api, apiErrorMessage } from "@/lib/api"

const schema = z.object({
  new_password: z.string().min(8, "At least 8 characters"),
})
type FormValues = z.infer<typeof schema>

const fieldClass = "h-12 bg-white/5 border-white/10"

function ResetForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get("token") ?? ""
  const [loading, setLoading] = useState(false)

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { new_password: "" },
  })

  async function onSubmit(values: FormValues) {
    if (!token) {
      toast.error("Missing reset token")
      return
    }
    setLoading(true)
    try {
      await api.post("/auth/reset-password", {
        token,
        new_password: values.new_password,
      })
      toast.success("Password updated. Please sign in.")
      router.push("/login")
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <h1 className="font-display text-4xl font-bold tracking-tight">
        Set a new password
      </h1>
      <p className="mt-3 text-muted-foreground">Choose a strong password.</p>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="mt-8 space-y-4">
          <FormField
            control={form.control}
            name="new_password"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="sr-only">New password</FormLabel>
                <FormControl>
                  <PasswordInput
                    placeholder="New password"
                    autoComplete="new-password"
                    className={fieldClass}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button
            type="submit"
            disabled={loading}
            className="h-12 w-full bg-violet-600 text-white hover:bg-violet-700"
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Update password
          </Button>
        </form>
      </Form>

      <p className="mt-6 text-sm text-muted-foreground">
        <Link href="/login" className="text-violet-400 hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={<div className="text-sm text-muted-foreground">Loading…</div>}
    >
      <ResetForm />
    </Suspense>
  )
}
