"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import BookingForm from "@/components/booking/BookingForm"

type Profile = {
  id: string
  full_name: string
  avatar_url: string | null
  city: string | null
  bio: string | null
  job_category: string | null
  hourly_rate: number | null
  daily_rate: number | null
  project_rate: number | null
  experience_years: number | null
  avg_rating: number | null
}

export default function EmployeeProfilePage() {
  const { id } = useParams()
  const router = useRouter()
  const supabase = createClient()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadProfile() {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id)
        .single()

      if (error) {
        toast.error("Employee not found")
        router.push("/customer/dashboard")
      } else {
        setProfile(data)
      }
      setLoading(false)
    }
    loadProfile()
  }, [id, supabase, router])

  const handleSendMessage = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push("/login")
      return
    }

    const { data: customerProfile } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", user.id)
      .single()

    if (!customerProfile) return

    // Check if conversation exists
    const { data: existing } = await supabase
      .from("conversations")
      .select("id")
      .or(`and(customer_id.eq.${customerProfile.id},employee_id.eq.${id}),and(customer_id.eq.${id},employee_id.eq.${customerProfile.id})`)
      .single()

    if (existing) {
      router.push("/messages")
    } else {
      const { data: newConv } = await supabase
        .from("conversations")
        .insert({
          customer_id: customerProfile.id,
          employee_id: id as string
        })
        .select()
        .single()
      
      if (newConv) router.push("/messages")
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto p-4 md:p-8 space-y-4">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!profile) return null

  return (
    <div className="container mx-auto p-4 md:p-8 space-y-8">
      <div className="flex flex-col md:flex-row gap-8 items-start">
        <div className="w-full md:w-1/3 space-y-4">
          <Card>
            <CardHeader className="text-center">
              <div className="w-32 h-32 bg-muted rounded-full mx-auto flex items-center justify-center text-4xl overflow-hidden">
                {profile.avatar_url ? (
                  <img src={profile.avatar_url} alt={profile.full_name} className="w-full h-full object-cover" />
                ) : (
                  profile.full_name[0]
                )}
              </div>
              <CardTitle className="mt-4">{profile.full_name}</CardTitle>
              <CardDescription>{profile.job_category} in {profile.city}</CardDescription>
              <div className="flex justify-center gap-2 mt-2">
                <Badge variant="secondary">⭐ {profile.avg_rating || "New"}</Badge>
                <Badge variant="outline">{profile.experience_years}y Exp</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button className="w-full" onClick={handleSendMessage}>Send Message</Button>
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline" className="w-full">Book Now</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Book {profile.full_name}</DialogTitle>
                  </DialogHeader>
                  <BookingForm employeeId={profile.id} onSuccess={() => router.push("/customer/bookings")} />
                </DialogContent>
              </Dialog>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Pricing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between">
                <span>Hourly Rate</span>
                <span className="font-bold text-primary">₹{profile.hourly_rate}/hr</span>
              </div>
              <div className="flex justify-between">
                <span>Daily Rate</span>
                <span className="font-bold text-primary">₹{profile.daily_rate}/day</span>
              </div>
              <div className="flex justify-between">
                <span>Project Rate</span>
                <span className="font-bold text-primary">₹{profile.project_rate}/proj</span>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="w-full md:w-2/3 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>About</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap">{profile.bio || "No bio available."}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Work Samples</CardTitle>
            </CardHeader>
            <CardContent>
               <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div className="aspect-square bg-muted rounded-md flex items-center justify-center">Photo 1</div>
                  <div className="aspect-square bg-muted rounded-md flex items-center justify-center">Photo 2</div>
                  <div className="aspect-square bg-muted rounded-md flex items-center justify-center">Photo 3</div>
               </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
