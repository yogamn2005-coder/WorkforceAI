"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "sonner"
import { Calendar, MapPin, Clock, ArrowLeft, CheckCircle2, Clock3 } from "lucide-react"

type Booking = {
  id: string
  job_description: string
  date: string
  time_slot: string
  address: string
  status: string
  profiles: {
    full_name: string
    job_category: string
  }
}

export default function BookingsPage() {
  const router = useRouter()
  const supabase = createClient()
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadBookings() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push("/login")
        return
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("id")
        .eq("user_id", user.id)
        .single()

      if (profile) {
        // In mock mode, we'll generate some sample bookings if empty
        const { data, error } = await supabase
          .from("bookings")
          .select("*, profiles!employee_id(full_name, job_category)")
          .eq("customer_id", profile.id)
          .order("created_at", { ascending: false })

        if (error) {
            toast.error("Failed to load bookings")
        } else {
            // For demo: if no real bookings, show mock ones
            if (data.length === 0) {
                setBookings([
                    {
                        id: "b1",
                        job_description: "Leaking bathroom pipe needs immediate fixing.",
                        date: "2024-05-18",
                        time_slot: "10:00 AM - 12:00 PM",
                        address: "Flat 402, Sunshine Apartments, Andheri West",
                        status: "pending",
                        profiles: { full_name: "Rajesh Kumar", job_category: "Plumber" }
                    },
                    {
                        id: "b2",
                        job_description: "AC servicing and filter cleaning.",
                        date: "2024-05-15",
                        time_slot: "2:00 PM - 4:00 PM",
                        address: "Flat 402, Sunshine Apartments, Andheri West",
                        status: "completed",
                        profiles: { full_name: "Amit Singh", job_category: "AC Technician" }
                    }
                ])
            } else {
                setBookings(data)
            }
        }
      }
      setLoading(false)
    }
    loadBookings()
  }, [supabase, router])

  if (loading) {
    return (
      <div className="container mx-auto p-4 md:p-8 space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    )
  }

  return (
    <div className="container mx-auto p-4 md:p-8 space-y-8 min-h-screen pb-20">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push("/customer/dashboard")}>
            <ArrowLeft className="w-6 h-6" />
        </Button>
        <div>
            <h1 className="text-3xl font-black tracking-tight">My Bookings</h1>
            <p className="text-muted-foreground">Track your service requests and history.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 max-w-3xl">
        {bookings.length === 0 ? (
            <Card className="border-dashed py-20 text-center">
                <CardContent>
                    <p className="text-muted-foreground mb-4">No bookings found.</p>
                    <Button onClick={() => router.push("/customer/dashboard")}>Find a Worker</Button>
                </CardContent>
            </Card>
        ) : (
            bookings.map((booking) => (
                <Card key={booking.id} className="overflow-hidden border-none shadow-lg hover:shadow-xl transition-shadow bg-card/50 backdrop-blur-sm">
                    <CardHeader className="flex flex-row items-start justify-between bg-muted/30 pb-4">
                        <div className="space-y-1">
                            <CardTitle className="text-xl font-bold">{booking.profiles?.full_name}</CardTitle>
                            <CardDescription className="font-medium text-primary uppercase tracking-wider text-xs">
                                {booking.profiles?.job_category}
                            </CardDescription>
                        </div>
                        <Badge variant={booking.status === "completed" ? "default" : "secondary"} className={booking.status === "completed" ? "bg-green-500" : "bg-orange-500 text-white"}>
                            {booking.status === "completed" ? (
                                <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Completed</span>
                            ) : (
                                <span className="flex items-center gap-1"><Clock3 className="w-3 h-3" /> Pending</span>
                            )}
                        </Badge>
                    </CardHeader>
                    <CardContent className="pt-6 space-y-4">
                        <p className="text-sm font-medium leading-relaxed">{booking.job_description}</p>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                            <div className="flex items-center gap-3 text-sm text-muted-foreground">
                                <div className="bg-primary/10 p-2 rounded-lg"><Calendar className="w-4 h-4 text-primary" /></div>
                                <span>{new Date(booking.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                            </div>
                            <div className="flex items-center gap-3 text-sm text-muted-foreground">
                                <div className="bg-primary/10 p-2 rounded-lg"><Clock className="w-4 h-4 text-primary" /></div>
                                <span>{booking.time_slot}</span>
                            </div>
                            <div className="flex items-center gap-3 text-sm text-muted-foreground md:col-span-2">
                                <div className="bg-primary/10 p-2 rounded-lg"><MapPin className="w-4 h-4 text-primary" /></div>
                                <span>{booking.address}</span>
                            </div>
                        </div>

                        {booking.status === "pending" && (
                            <div className="flex gap-2 pt-4 border-t">
                                <Button variant="outline" size="sm" className="flex-1 rounded-xl">Reschedule</Button>
                                <Button variant="ghost" size="sm" className="flex-1 rounded-xl text-red-500">Cancel Booking</Button>
                            </div>
                        )}
                    </CardContent>
                </Card>
            ))
        )}
      </div>
    </div>
  )
}
