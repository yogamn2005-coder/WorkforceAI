"use client"

import { useEffect, useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { getNotificationsFor, markNotificationRead } from "@/lib/notifications"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { toast } from "sonner"
import { Skeleton } from "@/components/ui/skeleton"

type WorkerProfile = {
  id: string
  full_name: string
  avatar_url: string | null
  city: string | null
  job_category: string | null
  hourly_rate: number | null
  avg_rating: number | null
  availability: boolean
}

const CATEGORIES = [
  "All", "Plumber", "Electrician", "Carpenter", "Painter", "Welder", "Mason", 
  "AC Technician", "Home Cleaner", "Driver", "Security Guard", "Cook", 
  "Gardener", "Pest Control", "Helper", "Fabricator", "Tile Worker", 
  "Roofer", "HVAC Technician"
]

export default function CustomerDashboard() {
  const router = useRouter()
  const supabase = createClient()
  
  const [loading, setLoading] = useState(true)
  const [workers, setWorkers] = useState<WorkerProfile[]>([])
  
  // Filters
  const [category, setCategory] = useState("All")
  const [city, setCity] = useState("")
  const [maxRate, setMaxRate] = useState<number[]>([1000])

  // Notifications
  const [customerNotifications, setCustomerNotifications] = useState<any[]>([])
  const [customerNotificationCount, setCustomerNotificationCount] = useState(0)
  const [showNotificationPanel, setShowNotificationPanel] = useState(false)
  const bellRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const syncNotifications = () => {
      const customerNotifs = getNotificationsFor('customer');
      setCustomerNotifications(customerNotifs);
      const unread = customerNotifs.filter((n: any) => !n.read).length;
      setCustomerNotificationCount(unread);
    };
  
    syncNotifications();
    const interval = setInterval(syncNotifications, 3000);
    window.addEventListener('storage', syncNotifications);
  
    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', syncNotifications);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(event.target as Node)) {
        setShowNotificationPanel(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const markCustomerNotifRead = (index: number) => {
    markNotificationRead(index, 'customer')
    const updated = [...customerNotifications]
    updated[index].read = true
    setCustomerNotifications(updated)
    setCustomerNotificationCount(Math.max(0, customerNotificationCount - 1))
  }

  useEffect(() => {
    async function checkRoleAndLoadWorkers() {
      setLoading(true)
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) {
          router.push("/login")
          return
        }

        // Check actual role from profile
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("user_id", user.id)
          .single()

        if (profile && profile.role === "worker") {
          router.push("/employee/dashboard")
          return
        }

        // Load workers only if user is a customer
        let query = supabase
          .from("profiles")
          .select("id, full_name, avatar_url, city, job_category, hourly_rate, avg_rating, availability")
          .eq("role", "worker")

        if (category !== "All") query = query.eq("job_category", category)
        if (city.trim() !== "") query = query.ilike("city", `%${city}%`)
        query = query.lte("hourly_rate", maxRate[0])

        const { data, error } = await query

        if (error) {
          toast.error("Failed to load workers: " + error.message)
        } else {
          setWorkers(data || [])
        }
      } catch (err: any) {
        toast.error("An unexpected error occurred")
      } finally {
        setLoading(false)
      }
    }
    checkRoleAndLoadWorkers()
  }, [category, city, maxRate, supabase, router])

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push("/login")
  }

  return (
    <div className="container mx-auto p-4 md:p-8 space-y-6 min-h-screen">
      <div className="flex justify-between items-center z-50">
        <h1 className="text-3xl font-bold tracking-tight">Customer Dashboard</h1>
        <div className="flex items-center">
          <div ref={bellRef} style={{ position: 'relative', display: 'inline-block' }}>
            <button
              onClick={() => setShowNotificationPanel(!showNotificationPanel)}
              style={{
                background: 'none',
                border: '1px solid #e5e7eb',
                borderRadius: '50%',
                width: '40px',
                height: '40px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                marginRight: '12px'
              }}
            >
              🔔
              {customerNotificationCount > 0 && (
                <span style={{
                  position: 'absolute',
                  top: '-4px',
                  right: '-4px',
                  background: '#EF4444',
                  color: 'white',
                  borderRadius: '50%',
                  width: '18px',
                  height: '18px',
                  fontSize: '11px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 'bold'
                }}>
                  {customerNotificationCount}
                </span>
              )}
            </button>
          
            {/* Notification Dropdown Panel */}
            {showNotificationPanel && (
              <div style={{
                position: 'absolute',
                top: '48px',
                right: '0',
                width: '360px',
                background: 'white',
                borderRadius: '12px',
                boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
                zIndex: 1000,
                maxHeight: '480px',
                overflowY: 'auto',
                border: '1px solid #e5e7eb'
              }}>
                <div style={{ padding: '16px', borderBottom: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '600' }}>Notifications</h3>
                  <button onClick={() => { 
                    customerNotifications.forEach((_, i) => markNotificationRead(i, 'customer'));
                    setCustomerNotifications(customerNotifications.map(n => ({...n, read: true}))); 
                    setCustomerNotificationCount(0); 
                  }} style={{ fontSize: '12px', color: '#6b7280', background: 'none', border: 'none', cursor: 'pointer' }}>
                    Clear all
                  </button>
                </div>
          
                {customerNotifications.length === 0 ? (
                  <div style={{ padding: '32px', textAlign: 'center', color: '#9ca3af' }}>
                    No notifications yet
                  </div>
                ) : (
                  customerNotifications.map((notif, i) => (
                    <div key={i} style={{
                      padding: '14px 16px',
                      borderBottom: '1px solid #f9fafb',
                      background: notif.read ? 'white' : '#eff6ff',
                      cursor: 'pointer'
                    }}
                      onClick={() => markCustomerNotifRead(i)}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                        <span style={{ fontSize: '20px' }}>{notif.icon}</span>
                        <div>
                          <p style={{ margin: '0 0 4px', fontWeight: '600', fontSize: '14px', color: '#111827' }}>{notif.title}</p>
                          <p style={{ margin: '0 0 4px', fontSize: '13px', color: '#374151' }}>{notif.customerMessage || notif.message}</p>
                          <p style={{ margin: 0, fontSize: '11px', color: '#9ca3af' }}>{notif.time}</p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
          <Button variant="outline" onClick={handleSignOut}>Sign Out</Button>
        </div>
      </div>

      <Tabs defaultValue="search" className="space-y-4">
        <TabsList className="grid grid-cols-3 w-full max-w-md">
          <TabsTrigger value="search">Search Workers</TabsTrigger>
          <TabsTrigger value="ai-match">AI Match</TabsTrigger>
          <TabsTrigger value="bookings">Bookings</TabsTrigger>
        </TabsList>

        <TabsContent value="search" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Find Professionals</CardTitle>
              <CardDescription>Filter by category, city, or price to find the best match.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>City</Label>
                <Input value={city} onChange={e => setCity(e.target.value)} placeholder="e.g. Mumbai" />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Max Hourly Rate (₹{maxRate[0]})</Label>
                <Slider max={5000} step={100} value={maxRate} onValueChange={setMaxRate} className="pt-4" />
              </div>
            </CardContent>
          </Card>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[1,2,3,4].map(i => (
                <Card key={i} className="overflow-hidden">
                  <div className="p-4 space-y-3">
                    <Skeleton className="h-6 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {workers.length === 0 ? (
                <div className="col-span-full flex flex-col items-center justify-center py-12 border-2 border-dashed rounded-lg bg-muted/50">
                  <p className="text-muted-foreground">No workers found matching your criteria.</p>
                  <Button variant="link" onClick={() => {setCategory("All"); setCity(""); setMaxRate([1000])}}>Clear filters</Button>
                </div>
              ) : (
                workers.map(worker => (
                  <Card key={worker.id} className="group cursor-pointer hover:border-primary transition-all duration-300 hover:shadow-lg" onClick={() => router.push(`/customer/employee/${worker.id}`)}>
                    <CardHeader className="pb-2">
                      <div className="flex justify-between items-start">
                        <div className="space-y-1">
                          <CardTitle className="text-lg group-hover:text-primary transition-colors">{worker.full_name}</CardTitle>
                          <CardDescription className="flex items-center gap-1">
                            {worker.job_category} • {worker.city}
                          </CardDescription>
                        </div>
                        <div className={`w-2.5 h-2.5 rounded-full ${worker.availability ? "bg-green-500" : "bg-red-500"} shadow-[0_0_8px_rgba(34,197,94,0.4)]`}></div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex justify-between items-center text-sm font-medium">
                        <span className="flex items-center gap-1">⭐ {worker.avg_rating || "New"}</span>
                        <span className="text-primary font-bold text-base">₹{worker.hourly_rate || 0}/hr</span>
                      </div>
                      <Button className="w-full mt-4 group-hover:bg-primary" variant="secondary">View Profile</Button>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="ai-match">
          <Card className="border-primary/20 bg-primary/5">
            <CardHeader>
              <CardTitle className="text-primary">AI Matchmaker</CardTitle>
              <CardDescription>We'll analyze your needs and match you with the best available professional.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <Label>What do you need help with?</Label>
                <Input placeholder="Describe your job (e.g. leaking tap in bathroom, wiring for new AC...)" className="bg-background" />
                <Button className="w-full md:w-auto px-8">Find My Match</Button>
              </div>
              <div className="pt-6 border-t border-primary/10">
                <p className="text-sm text-muted-foreground italic text-center">AI recommendations will appear here...</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bookings">
          <Card>
            <CardHeader>
              <CardTitle>My Bookings</CardTitle>
              <CardDescription>Track the status of your service requests.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">📅</div>
              <p className="text-muted-foreground">You don't have any active bookings.</p>
              <Button variant="link" onClick={() => (document.querySelector('[data-value="search"]') as any)?.click()}>Find a worker</Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
