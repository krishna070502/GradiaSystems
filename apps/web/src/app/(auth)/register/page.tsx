"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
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
import { Input } from "@/components/ui/input"
import { PasswordInput } from "@/components/auth/PasswordInput"
import { AuthDivider, SocialButtons } from "@/components/auth/SocialButtons"
import { useAuthStore } from "@/stores/authStore"
import { apiErrorMessage } from "@/lib/api"

const schema = z.object({
  tenant_name: z.string().min(2, "Company name is required"),
  first_name: z.string().min(1, "First name is required"),
  last_name: z.string().min(1, "Last name is required"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters"),
  agree: z.boolean().refine((v) => v === true, {
    message: "You must accept the Terms & Conditions",
  }),
})

type FormValues = z.infer<typeof schema>

const fieldClass = "h-12 bg-white/5 border-white/10"

export default function RegisterPage() {
  const router = useRouter()
  const register = useAuthStore((s) => s.register)
  const [loading, setLoading] = useState(false)

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      tenant_name: "",
      first_name: "",
      last_name: "",
      email: "",
      password: "",
      agree: false,
    },
  })

  async function onSubmit(values: FormValues) {
    setLoading(true)
    try {
      await register({
        tenant_name: values.tenant_name,
        first_name: values.first_name,
        last_name: values.last_name,
        email: values.email,
        password: values.password,
      })
      toast.success("Account created — your workspace is ready!")
      router.push("/dashboard")
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <h1 className="font-display text-4xl font-bold tracking-tight">
        Create an account
      </h1>
      <p className="mt-3 text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="text-violet-400 hover:underline">
          Log in
        </Link>
      </p>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="mt-8 space-y-4">
          <FormField
            control={form.control}
            name="tenant_name"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="sr-only">Company name</FormLabel>
                <FormControl>
                  <Input placeholder="Company name" className={fieldClass} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="first_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="sr-only">First name</FormLabel>
                  <FormControl>
                    <Input placeholder="First name" className={fieldClass} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="last_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="sr-only">Last name</FormLabel>
                  <FormControl>
                    <Input placeholder="Last name" className={fieldClass} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="sr-only">Email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    placeholder="Email"
                    autoComplete="email"
                    className={fieldClass}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="sr-only">Password</FormLabel>
                <FormControl>
                  <PasswordInput
                    placeholder="Enter your password"
                    autoComplete="new-password"
                    className={fieldClass}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="agree"
            render={({ field }) => (
              <FormItem>
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <input
                    type="checkbox"
                    className="h-5 w-5 rounded border-white/20 accent-violet-600"
                    checked={field.value}
                    onChange={(e) => field.onChange(e.target.checked)}
                  />
                  <span>
                    I agree to the{" "}
                    <Link href="#" className="text-violet-400 hover:underline">
                      Terms &amp; Conditions
                    </Link>
                  </span>
                </label>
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
            Create account
          </Button>
        </form>
      </Form>

      <AuthDivider label="Or register with" />
      <SocialButtons />
    </div>
  )
}
