"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { createClient } from "@/lib/supabase/client"

export default function Home() {
  const router = useRouter()
  const supabase = createClient()
  
  useEffect(() => {
    async function handleRedirect() {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (!user) {
        router.push("/jobs")
        return
      }

      // Check role to redirect to correct dashboard
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("user_id", user.id)
        .single()

      if (profile?.role === "worker") {
        router.push("/employee/dashboard")
      } else {
        router.push("/customer/dashboard")
      }
    }
    handleRedirect()
  }, [router, supabase])

  return (
    <div className="flex min-h-screen items-center justify-center">
      <p className="text-muted-foreground animate-pulse">Loading WorkForce AI...</p>
    </div>
  )
}
