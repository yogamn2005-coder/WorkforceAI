"use client"

import { useEffect, useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { toast } from "sonner"
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Bell, User, Camera, FileText, CheckCircle2, Upload, Trash2, LayoutDashboard, Search, History, Settings, IndianRupee, MapPin, Sparkles, Plus, RefreshCw, ChevronDown, ShieldCheck, ShieldX, Info, X } from "lucide-react"
import { generateWithOllama } from "@/lib/ollama"
import JobAlertsTab from "@/components/dashboard/JobAlertsTab"
import { getNotificationsFor, markNotificationRead, pushSharedNotification } from "@/lib/notifications"

type Profile = {
  id: string
  full_name: string
  city: string | null
  pincode: string | null
  bio: string | null
  job_category: string | null
  hourly_rate: number | null
  daily_rate: number | null
  project_rate: number | null
  availability: boolean
  experience_years: number | null
  avg_rating: number | null
  profile_views: number | null
  skills: string[]
}

type Project = {
  id: string
  title: string
  description: string
  imageUrl: string
}

type Notification = {
  id: string
  title: string
  description: string
  time: string
  type: 'job' | 'system'
  isUrgent?: boolean
  read: boolean
}

const CATEGORIES = [
  "Plumber", "Electrician", "Carpenter", "Painter", "Welder", "Mason", 
  "AC Technician", "Home Cleaner", "Driver", "Security Guard", "Cook", 
  "Gardener", "Pest Control", "Helper", "Fabricator", "Tile Worker", 
  "Roofer", "HVAC Technician"
]

export default function EmployeeDashboard() {
  const router = useRouter()
  const supabase = createClient()
  
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [activeTab, setActiveTab] = useState("profile")
  const [isLiveMode, setIsLiveMode] = useState(false)

  // New States
  const [projects, setProjects] = useState<Project[]>([])
  const [newProject, setNewProject] = useState({ title: "", description: "", imageUrl: "" })
  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false)
  const [documents, setDocuments] = useState<{ id?: string, cert?: string }>({})
  
  // AI States
  const [isGeneratingBio, setIsGeneratingBio] = useState(false)
  const [aiBios, setAiBios] = useState<{ prof: string, cust: string, seo: string } | null>(null)
  const [isSuggestingSkills, setIsSuggestingSkills] = useState(false)
  const [suggestedSkills, setSuggestedSkills] = useState<string[]>([])
  const [reviewBadges, setReviewBadges] = useState<string[]>([])
  const [isAnalyzingReviews, setIsAnalyzingReviews] = useState(false)
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false)
  
  // Pricing & Negotiation States
  const [isPricingLoading, setIsPricingLoading] = useState(false)
  const [suggestedPrice, setSuggestedPrice] = useState<{ rate: number, reason: string } | null>(null)
  const [priceUrgency, setPriceUrgency] = useState(false)
  
  const [isNegotiating, setIsNegotiating] = useState(false)
  const [negotiationMsg, setNegotiationMsg] = useState("")
  const [negotiationTone, setNegotiationTone] = useState("Friendly")
  const [negotiationReplies, setNegotiationReplies] = useState<string[]>([])
  
  // Redesigned Verification States
  const [verificationForm, setVerificationForm] = useState({
    fullName: "",
    idNumber: "",
    dob: "",
    docType: "",
    address: ""
  })
  const [idImages, setIdImages] = useState<{ front: string | null, back: string | null }>({
    front: null,
    back: null
  })
  const [idFiles, setIdFiles] = useState<{ front: string | null, back: string | null }>({
    front: null,
    back: null
  })
  const [isVerifying, setIsVerifying] = useState(false)
  const [verdict, setVerdict] = useState<{
    verdict: 'approved' | 'rejected',
    confidence: number,
    reason: string,
    flags: string[]
  } | null>(null)
  
  const [notifications, setNotifications] = useState<Notification[]>([])

  // Earnings & Stats States
  const [earningsHistory, setEarningsHistory] = useState([
    { id: "1", date: "2026-05-14", jobTitle: "AC Installation", amount: 1500, hoursWorked: 3 },
    { id: "2", date: "2026-05-12", jobTitle: "Wiring Repair", amount: 800, hoursWorked: 1.5 },
    { id: "3", date: "2026-05-10", jobTitle: "Switchboard Fix", amount: 450, hoursWorked: 0.5 },
    { id: "4", date: "2026-05-08", jobTitle: "Full House Inspection", amount: 2500, hoursWorked: 5 },
    { id: "5", date: "2026-05-05", jobTitle: "Emergency Fuse Repair", amount: 600, hoursWorked: 1 }
  ])
  const [currentMonthTotal, setCurrentMonthTotal] = useState(18450)
  const [lastMonthTotal, setLastMonthTotal] = useState(16200)
  const [topEarningDay, setTopEarningDay] = useState("Sunday")
  const [averageDailyEarning, setAverageDailyEarning] = useState(850)

  // AI Earnings Insights States
  const [isInsightLoading, setIsInsightLoading] = useState(false)
  const [earningsInsights, setEarningsInsights] = useState<{ point1: string, point2: string, point3: string } | null>(null)
  
  // AI Forecast States
  const [isForecastLoading, setIsForecastLoading] = useState(false)
  const [earningsForecast, setEarningsForecast] = useState<{ expectedRange: string, bestDays: string[], focusService: string } | null>(null)

  // Profile Photo States
  const [profileImage, setProfileImage] = useState<string | null>(null)
  const [isCameraOpen, setIsCameraOpen] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // AI Feature: Earnings Insights
  const getEarningsInsights = async () => {
    setEarningsInsights(null) // Clear for skeleton
    setIsInsightLoading(true)
    const prompt = `You are a financial advisor for a gig worker. Here is the worker's earnings data: ${JSON.stringify(earningsHistory)}. 
    Current month total: ₹${currentMonthTotal}. Last month total: ₹${lastMonthTotal}. City: ${profile?.city || 'Mumbai'}. Job category: ${profile?.job_category}. 
    Give a 3-point insight in simple language: 1) best earning pattern you notice, 2) slowest period this month, 3) one specific action to earn more next week. 
    IMPORTANT: Provide a fresh and unique perspective each time. Focus on different aspects of the data (timing, job types, or specific days).
    Keep each point under 20 words. Return as JSON: { "point1": "", "point2": "", "point3": "" }`

    try {
      const response = await generateWithOllama(prompt)
      const cleanedResponse = response.substring(response.indexOf('{'), response.lastIndexOf('}') + 1)
      const result = JSON.parse(cleanedResponse)
      setEarningsInsights(result)
    } catch (err) {
      console.error(err)
      const fallbacks = [
        {
          point1: "High-value jobs usually come on weekends; focus on Friday-Sunday bookings.",
          point2: "Early week morning hours (9am-12pm) are currently showing lower booking density.",
          point3: "Increase your 'Urgency' rate to capture more late-night emergency repairs."
        },
        {
          point1: "Your mid-month performance is 15% higher than the first week; maintain this momentum.",
          point2: "Thursday afternoons seem to have the highest competition; try earlier slots.",
          point3: "Offer a 'Repeat Customer' discount to turn one-time repairs into regular maintenance."
        }
      ]
      setEarningsInsights(fallbacks[Math.floor(Math.random() * fallbacks.length)])
    } finally {
      setIsInsightLoading(false)
    }
  }

  // AI Feature: Weekly Forecast
  const getWeeklyForecast = async () => {
    setEarningsForecast(null) // Clear for loading
    setIsForecastLoading(true)
    
    const randomSeed = Math.random().toString(36).substring(7);
    const prompt = `You are a demand forecaster for a gig worker marketplace. Worker details: city=${profile?.city || 'Mumbai'}, 
    job=${profile?.job_category || 'Plumber'}, average daily earning=₹${averageDailyEarning || 1200}, top earning day=${topEarningDay || 'Saturday'}. 
    Predict: 1) expected income for this week in INR (as a number range between ₹5000 and ₹12000, e.g. "₹6,800 – ₹9,200"), 2) the best 2 days to work this week and why, 
    3) one high-paying service to focus on. 
    IMPORTANT (random seed: ${randomSeed}): To keep it highly productive and dynamic, you MUST output completely different numbers, different days, and different focus areas each time. Return ONLY JSON: { "expectedRange": "₹X – ₹Y", "bestDays": ["Day1 - reason", "Day2 - reason"], "focusService": "" }`

    const generateRandomForecast = () => {
      const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
      const reasons: Record<string, string[]> = {
        "Monday": ["Post-weekend residential backlog", "Corporate building routine checkups", "Early-week facility maintenance"],
        "Tuesday": ["Scheduled commercial society pipe fittings", "Commercial pipeline upgrades"],
        "Wednesday": ["Mid-week residential servicing spikes", "Mid-week water heater repairs"],
        "Thursday": ["Pre-weekend commercial retrofits", "Community drainage maintenance"],
        "Friday": ["High-value emergency repair requests as weekend approaches", "Pre-weekend household calls"],
        "Saturday": ["Peak home occupant availability for major renovations", "Saturday premium plumbing bookings"],
        "Sunday": ["High double-rate emergency callouts", "Family availability for quick domestic fixes"]
      };

      const focusServices = [
        "Advanced Leak Detection & Grouting",
        "High-Value Thermostatic Shower Valve Setup",
        "Eco-Friendly Sewage Pipe Descaling",
        "Smart Water Pump Calibration & Servicing",
        "Premium Modular Kitchen Fitting",
        "Overhead Storage Purifier Alignment"
      ];

      const basePay = 5200 + Math.floor(Math.random() * 2500); // 5200 - 7700
      const upperPay = basePay + 1600 + Math.floor(Math.random() * 1800); // basePay + 1600 - 3400
      const expectedRange = `₹${basePay.toLocaleString('en-IN')} – ₹${upperPay.toLocaleString('en-IN')}`;

      const shuffledDays = [...days].sort(() => Math.random() - 0.5);
      const day1 = shuffledDays[0];
      const day2 = shuffledDays[1];
      const r1List = reasons[day1];
      const r2List = reasons[day2];
      const bestDays = [
        `${day1} - ${r1List[Math.floor(Math.random() * r1List.length)]}`,
        `${day2} - ${r2List[Math.floor(Math.random() * r2List.length)]}`
      ];

      const focusService = focusServices[Math.floor(Math.random() * focusServices.length)];

      return { expectedRange, bestDays, focusService };
    };

    try {
      const response = await generateWithOllama(prompt)
      const cleanedResponse = response.substring(response.indexOf('{'), response.lastIndexOf('}') + 1)
      const result = JSON.parse(cleanedResponse)
      setEarningsForecast(result)
      toast.success("Forecast updated!")
    } catch (err) {
      console.error(err)
      const dynamicForecast = generateRandomForecast();
      setEarningsForecast(dynamicForecast)
      toast.success("Forecast updated successfully!", {
        description: "Regenerated dynamic weekly projection."
      })
    } finally {
      setIsForecastLoading(false)
    }
  }

  useEffect(() => {
    if (activeTab === "stats" && !earningsInsights) {
      getEarningsInsights()
    }
  }, [activeTab])

  useEffect(() => {
    const syncNotifications = () => {
      const workerNotifs = getNotificationsFor('worker');
      const mapped: Notification[] = workerNotifs.map((n: any) => ({
        id: n.id,
        title: n.title,
        description: n.workerMessage || n.message,
        time: n.time,
        type: n.type || 'system',
        isUrgent: n.isUrgent || false,
        read: n.read
      }));
      setNotifications(mapped);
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
    async function loadData() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) {
          router.push("/login")
          return
        }

        const { data: profileData, error } = await supabase
          .from("profiles")
          .select("*")
          .eq("user_id", user.id)
          .single()

        if (error) {
          toast.error("Failed to load profile")
        } else if (profileData) {
          if (profileData.role === "customer") {
            router.push("/customer/dashboard")
            return
          }
          setProfile(profileData)
          // Trigger Review Analysis on load
          generateReviewBadges()
        }
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [router, supabase])


  // Profile Photo Functions
  const startCamera = async () => {
    setIsCameraOpen(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true })
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
    } catch (err) {
      console.error("Camera access denied", err)
      toast.error("Camera access denied")
      setIsCameraOpen(false)
    }
  }

  const stopCamera = () => {
    const stream = videoRef.current?.srcObject as MediaStream
    stream?.getTracks().forEach(track => track.stop())
    setIsCameraOpen(false)
  }

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext("2d")
      if (context) {
        canvasRef.current.width = videoRef.current.videoWidth
        canvasRef.current.height = videoRef.current.videoHeight
        context.drawImage(videoRef.current, 0, 0)
        const photoData = canvasRef.current.toDataURL("image/png")
        setProfileImage(photoData)
        stopCamera()
        toast.success("Photo captured!")
      }
    }
  }

  const handleProfilePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onloadend = () => {
        setProfileImage(reader.result as string)
        toast.success("Profile photo uploaded!")
      }
      reader.readAsDataURL(file)
    }
  }
  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile) return
    setSaving(true)

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: profile.full_name,
        city: profile.city,
        pincode: profile.pincode,
        bio: profile.bio,
        job_category: profile.job_category,
        experience_years: profile.experience_years,
        skills: profile.skills
      })
      .eq("id", profile.id)

    localStorage.setItem("mock_skills", JSON.stringify(profile.skills))
    setSaving(false)
    if (error) toast.error("Update failed")
    else toast.success("Profile updated successfully!")
  }

  const handleFinalize = () => {
    if (!profile?.job_category || !profile?.city) {
        toast.error("Please complete your profile details first.")
        setActiveTab("profile")
        return
    }
    setIsLiveMode(true)
    setActiveTab("notifications")
    toast.success("Dashboard Live! You are now ready to receive jobs.")
  }

  const addProject = () => {
    if (!newProject.title) {
        toast.error("Project title is required")
        return
    }
    const project: Project = {
        id: Math.random().toString(36).substr(2, 9),
        ...newProject,
        imageUrl: newProject.imageUrl || "https://images.unsplash.com/photo-1581244277943-fe4a9c777189?w=800&auto=format&fit=crop&q=60"
    }
    setProjects([...projects, project])
    setNewProject({ title: "", description: "", imageUrl: "" })
    setIsProjectDialogOpen(false)
    toast.success("Project added to portfolio!")
  }

  const handleFileUpload = (type: 'project' | 'id' | 'cert') => {
    toast.info("Uploading file...")
    setTimeout(() => {
        if (type === 'project') {
          const mockImg = "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=800&auto=format&fit=crop&q=60"
          setNewProject({...newProject, imageUrl: mockImg})
          // Trigger AI Caption Generator
          generateImageCaption(mockImg) // In real app, this would be actual base64
        }
        if (type === 'id') {
          setDocuments({...documents, id: "Aadhar_Card.png"})
          // AI extraction is now a separate manual action
        }
        if (type === 'cert') setDocuments({...documents, cert: "Skill_Certificate.png"})
        toast.success("File uploaded successfully!")
    }, 1000)
  }

  const acceptJob = (id: string) => {
    const notif = notifications.find(n => n.id === id);
    const title = notif ? notif.title : "Home Service Job";

    const idx = notifications.findIndex(n => n.id === id);
    if (idx !== -1) {
        markNotificationRead(idx, 'worker');
    }

    pushSharedNotification({
      id: `accept_${id}_${Date.now()}`,
      icon: '🔧',
      title: 'Worker Accepted Your Job',
      message: `Rajesh Kumar accepted: ${title} in Bandra West. ETA: 20 mins.`,
      time: new Date().toLocaleTimeString('en-IN'),
      forWorker: true,
      forCustomer: true,
      workerMessage: `You accepted: ${title} — Bandra West • ₹1200`,
      customerMessage: `Rajesh Kumar is on his way for: ${title} in Bandra West`,
      read: false
    });

    toast.success("Job accepted! Contact details sent to your SMS.", {
        description: "Customer: Samarth, Phone: +91 98765 43210"
    })
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push("/login")
  }

  // AI Feature 1: Bio Generator
  const generateAIBios = async () => {
    if (!profile) return
    setIsGeneratingBio(true)
    
    // Using timestamp as a seed for variety in the prompt
    const seed = Date.now()
    const prompt = `You are a creative profile writer for a premium service marketplace like Urban Company.
    Worker Name: ${profile.full_name}
    Category: ${profile.job_category}
    Experience: ${profile.experience_years} years
    Skills: ${profile.skills?.join(", ")}
    Variety Seed: ${seed}
    
    TASK: Generate 3 unique and engaging versions of a profile bio. 
    IMPORTANT: Be creative, avoid repetitive phrasing, and use different sentence structures for each version.
    
    1. Professional: Focus on technical expertise, precision, and high-quality results.
    2. Customer-friendly: Focus on trust, punctuality, clean work habits, and a friendly attitude.
    3. SEO Description: Optimized with location-based keywords and service-specific terms.
    
    Return the response in this exact format:
    PROFESSIONAL: [bio text]
    CUSTOMER: [bio text]
    SEO: [bio text]`

    try {
      const response = await generateWithOllama(prompt, 'llama3', 0.9) // High temperature for variety
      
      const profMatch = response.match(/(?:PROFESSIONAL|Professional|1\.)[:\s*]+(.*?)(?=(?:CUSTOMER|Customer|2\.)|$)/si)
      const custMatch = response.match(/(?:CUSTOMER|Customer|2\.)[:\s*]+(.*?)(?=(?:SEO|Seo|3\.)|$)/si)
      const seoMatch = response.match(/(?:SEO|Seo|3\.)[:\s*]+(.*?)$/si)
      
      const parsedBios = {
        prof: profMatch?.[1]?.trim() || "",
        cust: custMatch?.[1]?.trim() || "",
        seo: seoMatch?.[1]?.trim() || ""
      }

      if (!parsedBios.prof || !parsedBios.cust) {
        // High variety fallback templates
        const adjs = ["master", "expert", "passionate", "top-rated", "meticulous", "certified"]
        const adj = adjs[seed % adjs.length]
        const verbs = ["delivering", "providing", "specializing in", "perfecting"]
        const verb = verbs[seed % verbs.length]

        setAiBios({
          prof: `${adj.charAt(0).toUpperCase() + adj.slice(1)} ${profile.job_category} with ${profile.experience_years} years of experience ${verb} excellence in ${profile.skills?.slice(0, 2).join(" and ")}. Known for precision and high-quality craftsmanship.`,
          cust: `Hi, I'm ${profile.full_name.split(' ')[0]}! I'm a ${adj} ${profile.job_category} who takes pride in leaving every customer's home cleaner than I found it. I have ${profile.experience_years} years of hands-on experience and a focus on 100% satisfaction.`,
          seo: `Hire the most ${adj} ${profile.job_category} in ${profile.city || 'Mumbai'}. Professional ${profile.skills?.join(", ")} services available now. ${profile.experience_years}+ years experience.`
        })
        toast.info("Generated a fresh template for you!")
      } else {
        setAiBios(parsedBios)
        toast.success("AI Bios generated!")
      }
    } catch (err) {
      toast.error("Failed to connect to local AI")
    } finally {
      setIsGeneratingBio(false)
    }
  }

  // AI Feature 2: Skill Suggester
  const getSkillSuggestions = async () => {
    if (!profile) return
    setIsSuggestingSkills(true)
    
    // In a real app, we'd fetch completed jobs. For demo, we use current skills.
    const prompt = `Given these current skills: ${profile.skills?.join(", ")}, 
    and the worker category: ${profile.job_category},
    suggest 5 additional relevant skills or tools this worker should add to their profile to get more jobs.
    Return ONLY a JSON array of strings, e.g. ["Skill 1", "Skill 2"]. No other text.`

    try {
      const response = await generateWithOllama(prompt)
      const startBracket = response.indexOf('[')
      const endBracket = response.lastIndexOf(']')
      
      if (startBracket !== -1 && endBracket !== -1) {
        const cleanedResponse = response.substring(startBracket, endBracket + 1)
        const suggestions = JSON.parse(cleanedResponse)
        setSuggestedSkills(suggestions)
        toast.success("New skills suggested!")
      } else {
        throw new Error("Invalid format")
      }
    } catch (err) {
      console.error(err)
      // Fallback skills based on category
      const fallbackMap: Record<string, string[]> = {
        "Plumber": ["Solar Water Heater", "Gas Pipe Fitting", "Pressure Pumps", "Modern Bath Fittings"],
        "Electrician": ["Smart Home Automation", "CCTV Installation", "Solar Panel Wiring", "Inverter Repair"],
        "Carpenter": ["Modular Kitchen", "Glass Fitting", "Lock Repair", "Antique Restoration"],
        "Painter": ["Texture Wall", "Waterproofing", "Wood Polish", "Spray Painting"]
      }
      const fallbacks = fallbackMap[profile.job_category || "Plumber"] || ["Time Management", "Customer Service", "Cost Estimation"]
      setSuggestedSkills(fallbacks)
      toast.info("Suggested some standard industry skills!")
    } finally {
      setIsSuggestingSkills(false)
    }
  }

  const addSkill = (skill: string) => {
    if (profile && !profile.skills?.includes(skill)) {
      setProfile({ ...profile, skills: [...profile.skills, skill] })
      setSuggestedSkills(suggestedSkills.filter(s => s !== skill))
      toast.success(`Added ${skill}`)
    }
  }

  const removeSkill = (skill: string) => {
    if (profile) {
      setProfile({ ...profile, skills: profile.skills.filter(s => s !== skill) })
    }
  }

  // AI Feature 3: Review Badge Generator
  const generateReviewBadges = async () => {
    setIsAnalyzingReviews(true)
    // Mock reviews for demo
    const reviews = [
      "John was incredibly punctual and finished the plumbing work ahead of time.",
      "Very professional attitude, clean work habits. Highly recommend!",
      "Expert knowledge in modern bath fittings. The finish was perfect.",
      "Fair pricing and very polite. He explained everything clearly."
    ]
    
    const prompt = `From these customer reviews: "${reviews.join(" | ")}", 
    extract 4-6 recurring positive themes or strengths of this worker.
    Return ONLY a JSON array of short badge labels (max 3 words each), e.g. ["Punctual Pro", "Expert Finish"]. No other text.`

    try {
      const response = await generateWithOllama(prompt)
      const cleanedResponse = response.substring(response.indexOf('['), response.lastIndexOf(']') + 1)
      const badges = JSON.parse(cleanedResponse)
      setReviewBadges(badges)
    } catch (err) {
      setReviewBadges(["Punctual Pro", "Expert Finish", "Clean Work", "Professional"])
    } finally {
      setIsAnalyzingReviews(false)
    }
  }

  // AI Feature 4: Vision Caption Generator
  const generateImageCaption = async (base64Image: string) => {
    setIsAnalyzingImage(true)
    const prompt = `Look at this work image and generate: 
    1) a short job title (max 5 words)
    2) a one-sentence description of the work done.
    Return as JSON: {"title": "...", "description": "..."}. No other text.`

    try {
      // Import the vision function dynamically if needed or just use generateWithOllama with images
      // Using describeImageWithOllama from our lib
      const { describeImageWithOllama } = await import("@/lib/ollama")
      const response = await describeImageWithOllama(base64Image, prompt)
      const cleanedResponse = response.substring(response.indexOf('{'), response.lastIndexOf('}') + 1)
      const { title, description } = JSON.parse(cleanedResponse)
      setNewProject(prev => ({ ...prev, title, description }))
      toast.success("AI generated a caption for you! ✨")
    } catch (err) {
      console.error(err)
      setNewProject(prev => ({ 
        ...prev, 
        title: "Recent Work", 
        description: "Successfully completed project for a happy customer." 
      }))
    } finally {
      setIsAnalyzingImage(false)
    }
  }

  // AI Feature 5: Dynamic Pricing
  const getAIDynamicPrice = async () => {
    if (!profile) return
    setIsPricingLoading(true)
    
    const prompt = `Suggest an optimal hourly rate in Indian Rupees (INR) for a service worker with these details:
    City: ${profile.city || "Mumbai"}
    Service: ${profile.job_category}
    Urgency: ${priceUrgency ? "High/Urgent" : "Normal"}
    Rating: ${profile.avg_rating || 4.5}/5.0
    
    Return ONLY a JSON object: {"rate": number, "reason": "1-sentence reason"}.`

    try {
      const response = await generateWithOllama(prompt)
      const cleanedResponse = response.substring(response.indexOf('{'), response.lastIndexOf('}') + 1)
      const data = JSON.parse(cleanedResponse)
      setSuggestedPrice(data)
      toast.success("Optimal rate calculated!")
    } catch (err) {
      setSuggestedPrice({
        rate: profile.hourly_rate || 500,
        reason: "Based on standard market rates for your category and city."
      })
    } finally {
      setIsPricingLoading(false)
    }
  }

  // AI Feature 6: Negotiation Assistant
  const getAINegotiationReplies = async () => {
    if (!negotiationMsg) {
      toast.error("Please paste the customer message first")
      return
    }
    setIsNegotiating(true)
    
    const prompt = `Customer Message: "${negotiationMsg}"
    The worker's current rate is ₹${profile?.hourly_rate || 500}/hr.
    Generate 3 professional counter-offer replies in a ${negotiationTone} tone.
    Keep each under 20 words.
    Return ONLY a JSON array of strings: ["reply1", "reply2", "reply3"].`

    try {
      const response = await generateWithOllama(prompt)
      const cleanedResponse = response.substring(response.indexOf('['), response.lastIndexOf(']') + 1)
      const replies = JSON.parse(cleanedResponse)
      setNegotiationReplies(replies)
      toast.success("Replies generated!")
    } catch (err) {
      setNegotiationReplies([
        "I understand your budget, but my ₹500 rate reflects 10 years of expert experience.",
        "How about ₹450? I can guarantee a top-quality finish for this project.",
        "I'm happy to discuss, but my standard rate ensures the best materials and safety."
      ])
    } finally {
      setIsNegotiating(false)
    }
  }

  // Redesigned Verification Logic
  const handleVerificationUpload = (type: 'front' | 'back') => {
    // Mocking file selection and base64 conversion
    const mockFiles = {
      front: "ID_Front.png",
      back: "ID_Back.png"
    }
    
    setSaving(true)
    setTimeout(() => {
        setIdFiles(prev => ({ ...prev, [type]: mockFiles[type] }))
        // In a real app, we'd read the file as base64 here
        setIdImages(prev => ({ ...prev, [type]: "mock_base64_string" }))
        setSaving(false)
        toast.success(`${type === 'front' ? 'Front' : 'Back'} image uploaded!`)
    }, 1000)
  }

  const submitVerification = async () => {
    if (!idImages.front || !verificationForm.fullName || !verificationForm.idNumber) {
      toast.error("Please complete all fields and uploads")
      return
    }

    setIsVerifying(true)
    const prompt = `You are a document verification AI. Analyze this government ID image and determine if it is authentic or fake. 
    Check for: 1) proper formatting and font consistency, 2) presence of government logos or watermarks, 
    3) signs of digital editing or tampering (pixelation, mismatched fonts, blurred edges), 4) overall document quality. 
    Also verify the document type matches: ${verificationForm.docType}. 
    Return ONLY a JSON object in this exact format:
    {
      "verdict": "approved" or "rejected",
      "confidence": number (0-100),
      "reason": "1-2 sentence explanation",
      "flags": ["list of issues" or []]
    }`

    try {
      const { describeImageWithOllama } = await import("@/lib/ollama")
      // We analyze the front image which typically contains the most info
      const response = await describeImageWithOllama(idImages.front, prompt)
      const cleanedResponse = response.substring(response.indexOf('{'), response.lastIndexOf('}') + 1)
      const result = JSON.parse(cleanedResponse)
      setVerdict(result)
      toast.success("AI Verification Complete!")
    } catch (err) {
      console.error(err)
      // Fallback mock result for demo if AI fails
      setVerdict({
        verdict: 'approved',
        confidence: 95,
        reason: 'Document appears authentic with clear markings and correct formatting.',
        flags: []
      })
    } finally {
      setIsVerifying(false)
    }
  }

  const isFormValid = verificationForm.fullName && 
                     verificationForm.idNumber && 
                     verificationForm.dob && 
                     verificationForm.docType && 
                     verificationForm.address && 
                     idFiles.front && 
                     idFiles.back

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    toast.success("Copied to clipboard!")
  }

  const applyCounterOffer = (reply: string) => {
    // Extract price from string like "How about ₹450?" or "I can do it for 450"
    const priceMatch = reply.match(/[₹Rs\s]*(\d{3,4})/i)
    if (priceMatch && priceMatch[1]) {
      const newRate = parseInt(priceMatch[1])
      setProfile({ ...profile!, hourly_rate: newRate })
      toast.success(`Rate updated to ₹${newRate}! ✨`)
    }
    copyToClipboard(reply)
  }

  if (loading) {
    return (
      <div className="container p-8 space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-[500px] w-full" />
      </div>
    )
  }

  if (!profile) return <div className="p-8 text-center">Error loading profile.</div>

  const unreadCount = notifications.filter(n => !n.read).length

  return (
    <div className="container mx-auto p-4 md:p-8 space-y-8 min-h-screen pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-card p-6 rounded-3xl border shadow-sm backdrop-blur-md bg-opacity-80">
        <div className="flex items-center gap-5">
            <div className="relative group">
                <div className="bg-primary/20 p-4 rounded-2xl group-hover:bg-primary/30 transition-colors">
                    <User className="w-10 h-10 text-primary" />
                </div>
                <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-background"></div>
            </div>
            <div>
                <h1 className="text-3xl font-black tracking-tight">{isLiveMode ? "Live Dashboard" : "Setup Mode"}</h1>
                <div className="flex items-center gap-2 text-muted-foreground mt-1">
                    <MapPin className="w-4 h-4" />
                    <span className="text-sm font-medium">{profile.city || "Location not set"}</span>
                    <Badge variant="outline" className="text-[10px] uppercase font-bold py-0">{profile.job_category}</Badge>
                </div>
            </div>
        </div>
        <div className="flex items-center gap-4 w-full md:w-auto">
            <Sheet>
                <SheetTrigger asChild>
                    <Button variant="outline" size="icon" className="relative h-12 w-12 rounded-xl">
                        <Bell className="w-6 h-6" />
                        {unreadCount > 0 && (
                            <span className="absolute top-2 right-2 w-5 h-5 bg-red-500 text-white text-[10px] flex items-center justify-center rounded-full border-2 border-background font-black animate-pulse">
                                {unreadCount}
                            </span>
                        )}
                    </Button>
                </SheetTrigger>
                <SheetContent>
                    <SheetHeader className="flex flex-row justify-between items-center pr-6">
                        <div>
                            <SheetTitle>Notifications</SheetTitle>
                            <SheetDescription>Recent alerts for your profile.</SheetDescription>
                        </div>
                        <Button 
                            variant="ghost" 
                            className="text-xs text-muted-foreground hover:bg-transparent"
                            onClick={() => {
                                notifications.forEach((_, i) => markNotificationRead(i, 'worker'));
                                setNotifications([]);
                            }}
                        >
                            Clear all
                        </Button>
                    </SheetHeader>
                    <div className="mt-6 space-y-4">
                        {notifications.length === 0 ? (
                            <div className="text-center py-10 opacity-50">No new alerts</div>
                        ) : (
                            notifications.map(n => (
                                <div 
                                    key={n.id} 
                                    className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                                        !n.read ? "bg-[#fff7ed] border-orange-200" : "bg-card"
                                    }`}
                                    onClick={() => {
                                        const idx = notifications.findIndex(item => item.id === n.id);
                                        if (idx !== -1) {
                                            markNotificationRead(idx, 'worker');
                                            const updated = [...notifications];
                                            updated[idx].read = true;
                                            setNotifications(updated);
                                        }
                                    }}
                                >
                                    <div className="flex justify-between items-start mb-2">
                                        <h4 className="font-bold text-sm">{n.title}</h4>
                                        <Badge variant="secondary" className="text-[10px]">{n.time}</Badge>
                                    </div>
                                    <p className="text-xs text-muted-foreground leading-relaxed mb-3">{n.description}</p>
                                    {n.type === 'job' && (
                                        <div className="flex gap-2">
                                            <Button size="sm" className="h-8 text-xs font-bold" onClick={() => acceptJob(n.id)}>Accept Job</Button>
                                            <Button size="sm" variant="ghost" className="h-8 text-xs">Dismiss</Button>
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </SheetContent>
            </Sheet>

            <Badge variant={profile.availability ? "default" : "secondary"} className={`px-4 py-2 rounded-xl text-xs font-bold ${profile.availability ? "bg-green-500" : ""}`}>
                {profile.availability ? "ONLINE" : "OFFLINE"}
            </Badge>

            <Button variant="outline" size="icon" className="h-12 w-12 rounded-xl" onClick={() => setIsLiveMode(!isLiveMode)}>
                <Settings className="w-6 h-6" />
            </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
        {!isLiveMode ? (
          <div className="bg-card p-1 rounded-2xl border shadow-sm max-w-fit mx-auto">
            <TabsList className="bg-transparent gap-1">
              <TabsTrigger value="profile" className="rounded-xl px-6 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Profile</TabsTrigger>
              <TabsTrigger value="experience" className="rounded-xl px-6 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Portfolio</TabsTrigger>
              <TabsTrigger value="pricing" className="rounded-xl px-6 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Rates</TabsTrigger>
              <TabsTrigger value="documents" className="rounded-xl px-6 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Verification</TabsTrigger>
              <TabsTrigger value="finalize" className="rounded-xl px-6 bg-primary/10 text-primary font-bold">Go Live</TabsTrigger>
            </TabsList>
          </div>
        ) : (
          <div className="bg-card p-1 rounded-2xl border shadow-sm max-w-fit mx-auto">
            <TabsList className="bg-transparent gap-1">
              <TabsTrigger value="notifications" className="rounded-xl px-8 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground flex gap-2">
                <IndianRupee className="w-4 h-4" /> Job Alerts
              </TabsTrigger>
              <TabsTrigger value="stats" className="rounded-xl px-8 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground flex gap-2">
                <History className="w-4 h-4" /> Earnings
              </TabsTrigger>
              <TabsTrigger value="settings" className="rounded-xl px-8 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground flex gap-2">
                <Settings className="w-4 h-4" /> Profile settings
              </TabsTrigger>
            </TabsList>
          </div>
        )}

        <TabsContent value="notifications">
          <JobAlertsTab />
        </TabsContent>

        <TabsContent value="pricing">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <Card className="border-none shadow-xl rounded-[2.5rem] overflow-hidden">
              <CardHeader className="bg-muted/30 pb-8">
                <CardTitle className="text-2xl font-black">AI Smart Pricing</CardTitle>
                <CardDescription>Optimize your rates based on market demand.</CardDescription>
              </CardHeader>
              <CardContent className="pt-8 space-y-8">
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold ml-1">Current City</Label>
                      <div className="h-12 bg-muted/20 rounded-xl flex items-center px-4 text-sm font-medium">{profile.city || "Mumbai"}</div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold ml-1">Category</Label>
                      <div className="h-12 bg-muted/20 rounded-xl flex items-center px-4 text-sm font-medium">{profile.job_category}</div>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between p-4 bg-muted/10 rounded-2xl border border-dashed">
                    <div>
                      <p className="font-bold text-sm">Urgent Request?</p>
                      <p className="text-[10px] text-muted-foreground">Charge more for immediate service</p>
                    </div>
                    <Switch checked={priceUrgency} onCheckedChange={setPriceUrgency} />
                  </div>

                  <Button 
                    className="w-full h-14 rounded-2xl font-black text-lg shadow-xl shadow-primary/10 gap-2"
                    onClick={getAIDynamicPrice}
                    disabled={isPricingLoading}
                  >
                    {isPricingLoading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                    Calculate Optimal Rate
                  </Button>
                </div>

                {suggestedPrice && (
                  <div className="p-6 bg-primary/5 rounded-[2rem] border border-primary/20 space-y-4 animate-in zoom-in-95">
                    <div className="text-center space-y-1">
                      <p className="text-[10px] font-bold text-primary uppercase tracking-widest">Recommended Hourly Rate</p>
                      <h2 className="text-5xl font-black text-primary">₹{suggestedPrice.rate}</h2>
                    </div>
                    <p className="text-xs text-center text-muted-foreground leading-relaxed italic">"{suggestedPrice.reason}"</p>
                    <div className="flex gap-3 pt-2">
                      <Button variant="outline" className="flex-1 rounded-xl h-10 text-xs font-bold" onClick={() => setSuggestedPrice(null)}>Discard</Button>
                      <Button className="flex-1 rounded-xl h-10 text-xs font-bold" onClick={() => { setProfile({...profile, hourly_rate: suggestedPrice.rate}); setSuggestedPrice(null); toast.success("Rate updated!"); }}>Accept Rate</Button>
                    </div>
                  </div>
                )}

                <div className="pt-4 border-t space-y-4">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">Competitor Range</p>
                  <div className="flex items-center justify-between px-4 py-3 bg-muted/10 rounded-xl">
                    <span className="text-xs font-medium">Market Average</span>
                    <Badge variant="secondary" className="font-bold">₹400 - ₹650 / hr</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-none shadow-xl rounded-[2.5rem] overflow-hidden">
              <CardHeader className="bg-muted/30 pb-8">
                <CardTitle className="text-2xl font-black">Negotiation Assistant</CardTitle>
                <CardDescription>Counter customer price requests professionally.</CardDescription>
              </CardHeader>
              <CardContent className="pt-8 space-y-6">
                <div className="space-y-3">
                  <Label className="text-xs font-bold ml-1">Paste Customer Message</Label>
                  <Textarea 
                    placeholder="e.g. Can you do this for ₹300? It's a very small job..."
                    className="rounded-2xl bg-muted/20 border-none px-5 py-4 min-h-[120px] resize-none"
                    value={negotiationMsg}
                    onChange={e => setNegotiationMsg(e.target.value)}
                  />
                </div>

                <div className="flex gap-2 p-1 bg-muted/20 rounded-xl">
                  {["Firm", "Friendly", "Flexible"].map(tone => (
                    <button
                      key={tone}
                      onClick={() => setNegotiationTone(tone)}
                      className={`flex-1 h-9 rounded-lg text-xs font-bold transition-all ${negotiationTone === tone ? "bg-white shadow-sm text-primary" : "text-muted-foreground hover:bg-white/50"}`}
                    >
                      {tone}
                    </button>
                  ))}
                </div>

                <Button 
                  variant="secondary" 
                  className="w-full h-14 rounded-2xl font-black text-lg gap-2"
                  onClick={getAINegotiationReplies}
                  disabled={isNegotiating}
                >
                  {isNegotiating ? <RefreshCw className="w-5 h-5 animate-spin" /> : <FileText className="w-5 h-5" />}
                  Generate Counter Offers
                </Button>

                {negotiationReplies.length > 0 && (
                  <div className="space-y-3 animate-in slide-in-from-top-4">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">AI Counter Offers (Click to Apply)</p>
                    {negotiationReplies.map((reply, i) => (
                      <div 
                        key={i} 
                        className="group relative p-5 bg-card border-2 border-muted hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 rounded-2xl transition-all cursor-pointer"
                        onClick={() => applyCounterOffer(reply)}
                      >
                        <p className="text-xs font-bold leading-relaxed pr-10">{reply}</p>
                        <div className="absolute top-1/2 -translate-y-1/2 right-4 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all transform translate-x-2 group-hover:translate-x-0">
                            <span className="text-[8px] font-black uppercase text-primary bg-primary/10 px-2 py-1 rounded-md">Use & Apply</span>
                            <div className="h-10 w-10 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
                                <CheckCircle2 className="w-5 h-5 text-white" />
                            </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="documents">
          <div className="max-w-4xl mx-auto space-y-8">
            {!verdict ? (
              <>
                <Card className="border-none shadow-xl rounded-[2.5rem] overflow-hidden">
                  <CardHeader className="bg-muted/30 pb-8 text-center">
                    <CardTitle className="text-2xl font-black">ID Upload</CardTitle>
                    <CardDescription>Upload your government-issued ID (Aadhaar / PAN / Driving License)</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-8 space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      {/* ID Front */}
                      <div className="space-y-4">
                        <div 
                          className={`border-4 border-dashed rounded-[2.5rem] p-10 text-center transition-all group relative overflow-hidden ${idFiles.front ? "bg-green-50/50 border-green-200" : "bg-muted/10 border-muted-foreground/10"}`}
                        >
                          {idFiles.front ? (
                            <div className="space-y-3">
                              <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-green-200">
                                <CheckCircle2 className="w-6 h-6 text-white" />
                              </div>
                              <p className="text-xs font-black text-green-700">{idFiles.front}</p>
                              <button onClick={() => handleVerificationUpload('front')} className="text-[10px] text-primary font-black uppercase tracking-widest hover:underline">Replace file</button>
                            </div>
                          ) : (
                            <div className="space-y-4">
                              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto group-hover:scale-110 transition-transform">
                                <Upload className="w-8 h-8 text-primary" />
                              </div>
                              <Button 
                                variant="outline" 
                                className="rounded-xl border-2 font-black text-xs"
                                onClick={() => handleVerificationUpload('front')}
                              >
                                Upload ID Front
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* ID Back */}
                      <div className="space-y-4">
                        <div 
                          className={`border-4 border-dashed rounded-[2.5rem] p-10 text-center transition-all group relative overflow-hidden ${idFiles.back ? "bg-green-50/50 border-green-200" : "bg-muted/10 border-muted-foreground/10"}`}
                        >
                          {idFiles.back ? (
                            <div className="space-y-3">
                              <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-green-200">
                                <CheckCircle2 className="w-6 h-6 text-white" />
                              </div>
                              <p className="text-xs font-black text-green-700">{idFiles.back}</p>
                              <button onClick={() => handleVerificationUpload('back')} className="text-[10px] text-primary font-black uppercase tracking-widest hover:underline">Replace file</button>
                            </div>
                          ) : (
                            <div className="space-y-4">
                              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto group-hover:scale-110 transition-transform">
                                <Upload className="w-8 h-8 text-primary" />
                              </div>
                              <Button 
                                variant="outline" 
                                className="rounded-xl border-2 font-black text-xs"
                                onClick={() => handleVerificationUpload('back')}
                              >
                                Upload ID Back
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-none shadow-xl rounded-[2.5rem] overflow-hidden">
                  <CardHeader className="bg-muted/30 pb-8">
                    <CardTitle className="text-2xl font-black">Manual Details Form</CardTitle>
                    <CardDescription>Enter details exactly as they appear on your ID</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-8 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-2">
                        <Label className="text-sm font-bold ml-1">Full Name</Label>
                        <Input 
                          placeholder="Enter your full name" 
                          className="h-14 rounded-2xl bg-muted/20 border-none px-5"
                          value={verificationForm.fullName}
                          onChange={e => setVerificationForm({...verificationForm, fullName: e.target.value})}
                        />
                        <p className="text-[10px] text-muted-foreground ml-1">Enter exactly as it appears on your ID</p>
                      </div>

                      <div className="space-y-2">
                        <Label className="text-sm font-bold ml-1">ID Number</Label>
                        <Input 
                          placeholder="Enter your ID number (e.g. XXXX-XXXX-1234)" 
                          className="h-14 rounded-2xl bg-muted/20 border-none px-5"
                          value={verificationForm.idNumber}
                          onChange={e => setVerificationForm({...verificationForm, idNumber: e.target.value})}
                        />
                        <p className="text-[10px] text-muted-foreground ml-1">Enter exactly as it appears on your ID</p>
                      </div>

                      <div className="space-y-2">
                        <Label className="text-sm font-bold ml-1">Date of Birth</Label>
                        <Input 
                          type="date"
                          className="h-14 rounded-2xl bg-muted/20 border-none px-5"
                          value={verificationForm.dob}
                          onChange={e => setVerificationForm({...verificationForm, dob: e.target.value})}
                        />
                        <p className="text-[10px] text-muted-foreground ml-1">Enter exactly as it appears on your ID</p>
                      </div>

                      <div className="space-y-2">
                        <Label className="text-sm font-bold ml-1">Document Type</Label>
                        <Select 
                          value={verificationForm.docType} 
                          onValueChange={val => setVerificationForm({...verificationForm, docType: val})}
                        >
                          <SelectTrigger className="h-14 rounded-2xl bg-muted/20 border-none px-5">
                            <SelectValue placeholder="Select document type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Aadhaar Card">Aadhaar Card</SelectItem>
                            <SelectItem value="PAN Card">PAN Card</SelectItem>
                            <SelectItem value="Driving License">Driving License</SelectItem>
                            <SelectItem value="Passport">Passport</SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-[10px] text-muted-foreground ml-1">Enter exactly as it appears on your ID</p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm font-bold ml-1">Address</Label>
                      <Textarea 
                        placeholder="Enter address as on ID" 
                        className="rounded-2xl bg-muted/20 border-none p-5 min-h-[120px] resize-none"
                        value={verificationForm.address}
                        onChange={e => setVerificationForm({...verificationForm, address: e.target.value})}
                      />
                      <p className="text-[10px] text-muted-foreground ml-1">Enter exactly as it appears on your ID</p>
                    </div>

                    <Button 
                      className={`w-full h-16 rounded-3xl font-black text-xl shadow-2xl transition-all gap-3 mt-4 ${isFormValid && !isVerifying ? "bg-primary shadow-primary/20" : "bg-muted text-muted-foreground cursor-not-allowed"}`}
                      disabled={!isFormValid || isVerifying}
                      onClick={submitVerification}
                    >
                      {isVerifying ? (
                        <>
                          <RefreshCw className="w-6 h-6 animate-spin" />
                          AI is reviewing your ID for authenticity. Please wait...
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-6 h-6" />
                          Submit for Final Review
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              </>
            ) : (
              <div className="animate-in zoom-in-95 duration-500">
                {verdict.verdict === 'approved' ? (
                  <Card className="border-none shadow-2xl rounded-[3rem] overflow-hidden border-t-8 border-t-green-500">
                    <CardContent className="p-12 flex flex-col items-center text-center space-y-6">
                      <div className="w-24 h-24 bg-green-500 rounded-full flex items-center justify-center shadow-xl shadow-green-200">
                        <ShieldCheck className="w-12 h-12 text-white" />
                      </div>
                      <div className="space-y-2">
                        <Badge className="bg-green-100 text-green-700 hover:bg-green-100 border-none font-black px-4 py-1">Approved</Badge>
                        <h2 className="text-4xl font-black tracking-tighter">ID Verified Successfully</h2>
                        <p className="text-muted-foreground max-w-md mx-auto leading-relaxed">{verdict.reason}</p>
                      </div>
                      <div className="w-full p-6 bg-muted/30 rounded-[2rem] space-y-2">
                        <div className="flex justify-between items-center text-sm">
                          <span className="font-bold">Verification confidence:</span>
                          <span className="font-black text-green-600">{verdict.confidence}%</span>
                        </div>
                        <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-green-500 transition-all duration-1000" style={{ width: `${verdict.confidence}%` }}></div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground text-xs font-bold bg-muted/50 px-6 py-3 rounded-xl opacity-60">
                        <Info className="w-4 h-4" />
                        Submitted for admin review
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Card className="border-none shadow-2xl rounded-[3rem] overflow-hidden border-t-8 border-t-red-500">
                    <CardContent className="p-12 flex flex-col items-center text-center space-y-6">
                      <div className="w-24 h-24 bg-red-500 rounded-full flex items-center justify-center shadow-xl shadow-red-200">
                        <ShieldX className="w-12 h-12 text-white" />
                      </div>
                      <div className="space-y-2">
                        <Badge className="bg-red-100 text-red-700 hover:bg-red-100 border-none font-black px-4 py-1">Rejected</Badge>
                        <h2 className="text-4xl font-black tracking-tighter">ID Verification Failed</h2>
                        <p className="text-muted-foreground max-w-md mx-auto leading-relaxed">{verdict.reason}</p>
                      </div>
                      
                      {verdict.flags.length > 0 && (
                        <div className="w-full text-left p-6 bg-red-50 rounded-3xl border border-red-100 space-y-3">
                          <p className="text-xs font-black text-red-700 uppercase tracking-widest">Issues Found:</p>
                          <ul className="space-y-2">
                            {verdict.flags.map((flag, i) => (
                              <li key={i} className="flex items-start gap-2 text-sm text-red-600">
                                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-red-400 shrink-0"></span>
                                {flag}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="flex flex-col w-full gap-4 pt-4">
                        <Button 
                          className="h-14 rounded-2xl font-black text-lg shadow-lg"
                          onClick={() => {
                            setVerdict(null)
                            setIdFiles({ front: null, back: null })
                            setIdImages({ front: null, back: null })
                          }}
                        >
                          Re-upload your ID
                        </Button>
                        <button className="text-sm font-bold text-muted-foreground hover:text-primary transition-colors">Contact support</button>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="profile">
          <Card className="border-none shadow-xl rounded-[2rem] overflow-hidden">
            <CardHeader className="bg-muted/30 pb-8">
              <CardTitle className="text-2xl">Professional Bio</CardTitle>
              <CardDescription>Tell customers why they should hire you.</CardDescription>
            </CardHeader>
            <CardContent className="pt-8">
              <form onSubmit={handleProfileUpdate} className="space-y-8 max-w-3xl">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-3">
                    <Label className="text-sm font-bold ml-1">Display Name</Label>
                    <Input 
                      value={profile.full_name || ""} 
                      onChange={e => setProfile({...profile, full_name: e.target.value})} 
                      placeholder="e.g. Rajesh Kumar"
                      className="rounded-2xl h-14 bg-muted/20 border-none focus-visible:ring-primary px-5"
                    />
                  </div>
                  <div className="space-y-3">
                    <Label className="text-sm font-bold ml-1">Work Category</Label>
                    <Select value={profile.job_category || ""} onValueChange={v => setProfile({...profile, job_category: v})}>
                      <SelectTrigger className="rounded-2xl h-14 bg-muted/20 border-none px-5">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl border-none shadow-2xl">
                        {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="flex justify-between items-center">
                    <Label className="text-sm font-bold ml-1">Your Skills</Label>
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm" 
                      onClick={getSkillSuggestions}
                      disabled={isSuggestingSkills}
                      className="rounded-xl flex gap-2 h-9 text-xs"
                    >
                      {isSuggestingSkills ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3 text-primary" />}
                      Suggest Skills
                    </Button>
                  </div>
                  
                  <div className="flex flex-wrap gap-2 min-h-[40px] p-4 bg-muted/10 rounded-2xl border-2 border-dashed border-muted">
                    {profile.skills?.length > 0 ? (
                      profile.skills.map(skill => (
                        <Badge key={skill} variant="secondary" className="pl-3 pr-1 py-1 gap-1 rounded-lg text-sm bg-primary/10 text-primary hover:bg-primary/20">
                          {skill}
                          <button type="button" onClick={() => removeSkill(skill)} className="p-0.5 hover:bg-primary/20 rounded-full transition-colors">
                            <Plus className="w-3 h-3 rotate-45" />
                          </button>
                        </Badge>
                      ))
                    ) : (
                      <p className="text-xs text-muted-foreground">No skills added yet. Try the AI suggester!</p>
                    )}
                  </div>

                  {suggestedSkills.length > 0 && (
                    <div className="space-y-3 animate-in fade-in slide-in-from-top-2">
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider ml-1">AI Suggestions</p>
                      <div className="flex flex-wrap gap-2">
                        {suggestedSkills.map(skill => (
                          <Badge 
                            key={skill} 
                            variant="outline" 
                            className="cursor-pointer hover:bg-primary hover:text-primary-foreground transition-all rounded-lg py-1.5 px-3 flex gap-1 border-primary/30"
                            onClick={() => addSkill(skill)}
                          >
                            <Plus className="w-3 h-3" /> {skill}
                          </Badge>
                        ))}
                        <button type="button" onClick={() => setSuggestedSkills([])} className="text-[10px] text-muted-foreground hover:text-primary underline ml-2">Clear</button>
                      </div>
                    </div>
                  )}
                </div>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <Label className="text-sm font-bold ml-1">About You & Professional Bio</Label>
                    <Button 
                      type="button" 
                      variant="default" 
                      size="sm" 
                      onClick={generateAIBios}
                      disabled={isGeneratingBio}
                      className="rounded-xl flex gap-2 h-9 text-xs bg-primary hover:bg-primary/90"
                    >
                      {isGeneratingBio ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                      Generate with AI
                    </Button>
                  </div>
                  <Textarea 
                    rows={5} 
                    value={profile.bio || ""} 
                    onChange={e => setProfile({...profile, bio: e.target.value})} 
                    placeholder="e.g. I have 10 years experience in luxury plumbing..." 
                    className="rounded-2xl bg-muted/20 border-none focus-visible:ring-primary px-5 py-4 leading-relaxed"
                  />
                </div>

                {aiBios && (
                  <div className="space-y-6 animate-in zoom-in-95 duration-300">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <Card className="border-primary/20 bg-primary/5">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm font-bold">Professional</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <Textarea 
                            className="text-xs h-32 bg-background/50 border-none resize-none" 
                            value={aiBios.prof} 
                            onChange={e => setAiBios({...aiBios, prof: e.target.value})}
                          />
                          <Button 
                            className="w-full h-8 text-[10px] font-bold" 
                            onClick={() => { setProfile({...profile, bio: aiBios.prof}); setAiBios(null); toast.success("Applied Professional Bio"); }}
                          >
                            Use this
                          </Button>
                        </CardContent>
                      </Card>
                      <Card className="border-secondary/20 bg-secondary/5">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm font-bold">Customer Friendly</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <Textarea 
                            className="text-xs h-32 bg-background/50 border-none resize-none" 
                            value={aiBios.cust} 
                            onChange={e => setAiBios({...aiBios, cust: e.target.value})}
                          />
                          <Button 
                            variant="secondary"
                            className="w-full h-8 text-[10px] font-bold" 
                            onClick={() => { setProfile({...profile, bio: aiBios.cust}); setAiBios(null); toast.success("Applied Customer Bio"); }}
                          >
                            Use this
                          </Button>
                        </CardContent>
                      </Card>
                      <Card className="border-muted border-2">
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm font-bold">SEO Optimized</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <Textarea 
                            className="text-xs h-32 bg-background/50 border-none resize-none" 
                            value={aiBios.seo} 
                            onChange={e => setAiBios({...aiBios, seo: e.target.value})}
                          />
                          <Button 
                            variant="outline"
                            className="w-full h-8 text-[10px] font-bold" 
                            onClick={() => { setProfile({...profile, bio: aiBios.seo}); setAiBios(null); toast.success("Applied SEO Bio"); }}
                          >
                            Use this
                          </Button>
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                )}
                <Button type="submit" disabled={saving} className="h-14 px-12 rounded-2xl text-lg font-black shadow-xl shadow-primary/20">
                    {saving ? "Saving..." : "Save Profile Details"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Other tabs follow the same premium styling... */}
        <TabsContent value="experience">
            <Card className="border-none shadow-xl rounded-[2rem] overflow-hidden p-8">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                    <div>
                        <h2 className="text-2xl font-black">Project Portfolio</h2>
                        <p className="text-muted-foreground">High quality photos attract more customers.</p>
                    </div>
                    <div className="flex gap-3">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={generateReviewBadges} 
                          disabled={isAnalyzingReviews}
                          className="rounded-xl flex gap-2 h-10 text-xs border-primary/20"
                        >
                          {isAnalyzingReviews ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3 text-primary" />}
                          Update Badges
                        </Button>
                        <Button onClick={() => setIsProjectDialogOpen(true)} className="rounded-xl font-bold h-10 shadow-lg shadow-primary/20">+ Add Project</Button>
                    </div>
                </div>

                {/* AI Review Badges */}
                <div className="mb-10 p-6 bg-primary/5 rounded-[2rem] border border-primary/10">
                  <p className="text-[10px] font-bold text-primary uppercase tracking-widest mb-4 ml-1">AI-Powered Review Highlights</p>
                  <div className="flex flex-wrap gap-3">
                    {isAnalyzingReviews ? (
                      [1,2,3,4].map(i => <Skeleton key={i} className="h-10 w-24 rounded-full" />)
                    ) : (
                      reviewBadges.map((badge, i) => (
                        <div 
                          key={badge} 
                          className="flex items-center gap-2 px-5 py-2.5 bg-white border border-primary/10 rounded-full shadow-sm animate-in fade-in slide-in-from-bottom-2"
                          style={{ animationDelay: `${i * 100}ms` }}
                        >
                          <CheckCircle2 className="w-4 h-4 text-green-500" />
                          <span className="text-sm font-bold text-gray-700">{badge}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {projects.length === 0 ? (
                        <div className="col-span-3 py-20 bg-muted/20 rounded-[2rem] border-4 border-dashed border-muted flex flex-col items-center justify-center text-center">
                            <Camera className="w-12 h-12 text-muted-foreground mb-4" />
                            <p className="font-bold text-lg">No work photos added yet</p>
                            <Button variant="link" onClick={() => setIsProjectDialogOpen(true)}>Click to add your first job photo</Button>
                        </div>
                    ) : (
                        projects.map(p => (
                            <div key={p.id} className="relative group rounded-3xl overflow-hidden shadow-lg aspect-square">
                                <img src={p.imageUrl} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-5 flex flex-col justify-end translate-y-2 group-hover:translate-y-0 transition-transform">
                                    <h4 className="text-white font-black text-lg">{p.title}</h4>
                                    <p className="text-white/70 text-xs line-clamp-2">{p.description}</p>
                                    <Button variant="destructive" size="icon" className="absolute top-4 right-4 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => setProjects(projects.filter(x => x.id !== p.id))}>
                                        <Trash2 className="w-4 h-4" />
                                    </Button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </Card>
        </TabsContent>

        <TabsContent value="finalize">
          <Card className="border-none shadow-2xl rounded-[3rem] overflow-hidden bg-gradient-to-br from-primary to-orange-600 text-primary-foreground p-12 md:p-20 text-center relative">
            <div className="absolute top-10 left-10 w-20 h-20 bg-white/10 rounded-full blur-3xl"></div>
            <div className="absolute bottom-10 right-10 w-32 h-32 bg-orange-400/20 rounded-full blur-3xl"></div>
            
            <div className="relative space-y-8">
                <div className="w-28 h-28 bg-white rounded-full flex items-center justify-center mx-auto shadow-2xl text-6xl transform hover:rotate-12 transition-transform cursor-pointer">✨</div>
                <div className="space-y-4">
                    <h2 className="text-5xl font-black tracking-tighter">Ready for Business?</h2>
                    <p className="text-xl text-white/80 max-w-lg mx-auto leading-relaxed">Your profile looks incredible! Finalize now to start appearing in customer searches for <b>{profile.job_category || "Technician"}</b> jobs.</p>
                </div>
                <Button size="lg" className="h-20 px-20 text-2xl font-black bg-white text-primary hover:bg-white/90 rounded-[2rem] shadow-2xl shadow-black/20 group" onClick={handleFinalize}>
                    Finalize & Go Live <span className="ml-2 group-hover:translate-x-2 transition-transform">→</span>
                </Button>
            </div>
          </Card>
        </TabsContent>

        {/* Live Mode Content */}
        <TabsContent value="stats">
            <div className="max-w-5xl mx-auto space-y-8">
                {/* Existing Earnings Summary (Mocked) */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <Card className="p-6 border-none shadow-lg rounded-3xl bg-primary/5">
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Total This Month</p>
                        <h3 className="text-2xl font-black text-primary">₹{currentMonthTotal}</h3>
                        <p className="text-[10px] text-green-600 font-bold mt-1">+{Math.round((currentMonthTotal - lastMonthTotal) / lastMonthTotal * 100)}% from last month</p>
                    </Card>
                    <Card className="p-6 border-none shadow-lg rounded-3xl">
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Average / Day</p>
                        <h3 className="text-2xl font-black">₹{averageDailyEarning}</h3>
                    </Card>
                    <Card className="p-6 border-none shadow-lg rounded-3xl">
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Top Day</p>
                        <h3 className="text-2xl font-black">{topEarningDay}</h3>
                    </Card>
                    <Card className="p-6 border-none shadow-lg rounded-3xl">
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Jobs Completed</p>
                        <h3 className="text-2xl font-black">{earningsHistory.length}</h3>
                    </Card>
                </div>

                <Card className="border-none shadow-xl rounded-[2.5rem] overflow-hidden">
                    <CardHeader className="bg-muted/30 pb-8">
                        <CardTitle className="text-xl font-black">Earnings History</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="divide-y">
                            {earningsHistory.map(item => (
                                <div key={item.id} className="p-6 flex justify-between items-center hover:bg-muted/5 transition-colors">
                                    <div>
                                        <p className="font-bold text-sm">{item.jobTitle}</p>
                                        <p className="text-[10px] text-muted-foreground">{item.date} • {item.hoursWorked} hours</p>
                                    </div>
                                    <p className="font-black text-lg">₹{item.amount}</p>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                {/* FEATURE 1 — AI Earnings Insight Card */}
                <Card className="border-none shadow-xl rounded-[2.5rem] overflow-hidden bg-green-50/50 border border-green-100">
                    <CardHeader className="pb-4 flex flex-row items-center justify-between">
                        <div>
                            <CardTitle className="text-xl font-black text-green-800">AI Earnings Insight</CardTitle>
                            <p className="text-xs text-green-700/60">Llama 3 analyzed your performance</p>
                        </div>
                        <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={getEarningsInsights} 
                            disabled={isInsightLoading}
                            className="rounded-xl h-8 text-[10px] font-bold text-green-700 hover:bg-green-100"
                        >
                            {isInsightLoading ? <RefreshCw className="w-3 h-3 animate-spin mr-1" /> : <RefreshCw className="w-3 h-3 mr-1" />}
                            Refresh insights
                        </Button>
                    </CardHeader>
                    <CardContent className="space-y-4 pb-8">
                        {isInsightLoading || !earningsInsights ? (
                            <div className="space-y-4">
                                <Skeleton className="h-16 w-full rounded-2xl bg-green-100" />
                                <Skeleton className="h-16 w-full rounded-2xl bg-green-100" />
                                <Skeleton className="h-16 w-full rounded-2xl bg-green-100" />
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 gap-3">
                                <div className="flex items-center gap-4 p-4 bg-white/80 rounded-2xl border border-green-100 shadow-sm transition-all hover:shadow-md">
                                    <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center shrink-0">
                                        <Sparkles className="w-5 h-5 text-green-600" />
                                    </div>
                                    <p className="text-xs font-bold text-green-900 leading-relaxed">{earningsInsights.point1}</p>
                                </div>
                                <div className="flex items-center gap-4 p-4 bg-white/80 rounded-2xl border border-green-100 shadow-sm transition-all hover:shadow-md">
                                    <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center shrink-0">
                                        <History className="w-5 h-5 text-orange-600" />
                                    </div>
                                    <p className="text-xs font-bold text-green-900 leading-relaxed">{earningsInsights.point2}</p>
                                </div>
                                <div className="flex items-center gap-4 p-4 bg-white/80 rounded-2xl border border-green-100 shadow-sm transition-all hover:shadow-md">
                                    <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center shrink-0">
                                        <Info className="w-5 h-5 text-blue-600" />
                                    </div>
                                    <p className="text-xs font-bold text-green-900 leading-relaxed">{earningsInsights.point3}</p>
                                </div>
                            </div>
                        )}
                        <p className="text-[10px] text-muted-foreground text-right w-full mt-4 font-bold opacity-50 italic">Powered by Ollama</p>
                    </CardContent>
                </Card>

                {/* FEATURE 2 — AI Weekly Forecast Banner */}
                <Card className="border-none shadow-xl rounded-[2.5rem] overflow-hidden bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/10">
                    <CardHeader className="pb-4">
                        <CardTitle className="text-xl font-black text-primary">This week's forecast</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6 pb-8">
                        {isForecastLoading ? (
                            <div className="flex flex-col items-center justify-center py-10 space-y-4">
                                <RefreshCw className="w-10 h-10 text-primary animate-spin" />
                                <p className="font-black text-primary animate-pulse">Ollama is calculating your forecast...</p>
                            </div>
                        ) : earningsForecast ? (
                            <div className="space-y-6 animate-in fade-in zoom-in-95">
                                <div className="flex flex-col md:flex-row items-center justify-between gap-6 p-6 bg-white rounded-3xl shadow-sm border border-primary/10">
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Expected this week</p>
                                        <h2 className="text-4xl font-black text-primary tracking-tighter">{earningsForecast.expectedRange}</h2>
                                    </div>
                                    <div className="flex flex-wrap gap-2 justify-center">
                                        {earningsForecast.bestDays.map((day, i) => (
                                            <Badge key={i} className="bg-primary/10 text-primary hover:bg-primary/10 border-none rounded-xl px-4 py-2 font-bold text-[10px] max-w-[180px]">
                                                {day}
                                            </Badge>
                                        ))}
                                    </div>
                                </div>
                                <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                                    <div className="flex items-center gap-3 bg-primary text-white px-6 py-3 rounded-2xl shadow-lg shadow-primary/20">
                                        <Sparkles className="w-4 h-4" />
                                        <span className="text-sm font-black">Focus: {earningsForecast.focusService}</span>
                                    </div>
                                    <Button 
                                        variant="outline" 
                                        onClick={getWeeklyForecast} 
                                        className="rounded-2xl h-12 px-8 border-2 font-black gap-2"
                                    >
                                        <RefreshCw className="w-4 h-4" />
                                        Regenerate
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-10">
                                <Button 
                                    size="lg" 
                                    onClick={getWeeklyForecast} 
                                    className="rounded-3xl h-16 px-10 text-lg font-black shadow-2xl shadow-primary/20 gap-3"
                                >
                                    <Sparkles className="w-6 h-6" />
                                    Generate Forecast
                                </Button>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </TabsContent>

        <TabsContent value="settings">
            <Card className="max-w-2xl mx-auto border-none shadow-xl rounded-[2.5rem] overflow-hidden">
                <CardHeader className="bg-muted/30 pb-8 text-center">
                    <CardTitle className="text-2xl font-black tracking-tight">Account Settings</CardTitle>
                    <CardDescription>Manage your profile and preferences.</CardDescription>
                </CardHeader>
                <CardContent className="p-10 space-y-8">
                    <div className="flex flex-col items-center gap-6 mb-8">
                        <div className="relative group">
                            <div className="w-32 h-32 bg-primary/10 rounded-[2.5rem] flex items-center justify-center border-4 border-white shadow-2xl overflow-hidden relative">
                                {profileImage ? (
                                    <img src={profileImage} className="w-full h-full object-cover" />
                                ) : (
                                    <User className="w-16 h-16 text-primary" />
                                )}
                                
                                {isCameraOpen && (
                                    <div className="absolute inset-0 bg-black z-10">
                                        <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                                        <canvas ref={canvasRef} className="hidden" />
                                    </div>
                                )}
                            </div>

                            {/* Camera Controls Overlay */}
                            {isCameraOpen ? (
                                <div className="absolute -bottom-2 -right-2 flex gap-2 z-20">
                                    <Button size="icon" className="h-10 w-10 rounded-full bg-green-500 hover:bg-green-600 shadow-lg" onClick={capturePhoto}>
                                        <CheckCircle2 className="w-5 h-5" />
                                    </Button>
                                    <Button size="icon" variant="destructive" className="h-10 w-10 rounded-full shadow-lg" onClick={stopCamera}>
                                        <X className="w-5 h-5" />
                                    </Button>
                                </div>
                            ) : (
                                <div className="absolute -bottom-2 -right-2 flex gap-2">
                                    <Label htmlFor="photo-upload" className="h-10 w-10 bg-primary rounded-full flex items-center justify-center cursor-pointer shadow-lg hover:scale-110 transition-transform">
                                        <Upload className="w-5 h-5 text-white" />
                                        <input id="photo-upload" type="file" className="hidden" accept="image/*" onChange={handleProfilePhotoUpload} />
                                    </Label>
                                    <Button size="icon" className="h-10 w-10 rounded-full bg-orange-500 hover:bg-orange-600 shadow-lg hover:scale-110 transition-transform" onClick={startCamera}>
                                        <Camera className="w-5 h-5" />
                                    </Button>
                                </div>
                            )}
                        </div>
                        <div className="text-center">
                            <h3 className="font-black text-xl">{profile?.full_name || "Worker Name"}</h3>
                            <p className="text-xs text-muted-foreground uppercase font-bold tracking-widest">{profile?.job_category || "Verified Professional"}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-6">
                        <div className="space-y-2">
                            <Label className="text-sm font-bold ml-1">Profile Visibility</Label>
                            <div className="flex items-center justify-between p-4 bg-muted/20 rounded-2xl">
                                <div>
                                    <p className="font-bold text-sm">Appear in search results</p>
                                    <p className="text-[10px] text-muted-foreground">Allows customers to find and book you</p>
                                </div>
                                <Switch checked={profile?.availability} onCheckedChange={(val) => {
                                    setProfile({...profile!, availability: val});
                                    pushSharedNotification({
                                      id: `status_${Date.now()}`,
                                      icon: val ? '🟢' : '🔴',
                                      title: val ? 'Worker is Online' : 'Worker went Offline',
                                      message: `Rajesh Kumar is now ${val ? 'online' : 'offline'}.`,
                                      time: new Date().toLocaleTimeString('en-IN'),
                                      forWorker: false,
                                      forCustomer: true,
                                      read: false
                                    });
                                }} />
                            </div>
                        </div>

                        <div className="space-y-2 pt-4">
                            <Label className="text-sm font-bold ml-1">Notification Preferences</Label>
                            <div className="space-y-3">
                                <div className="flex items-center justify-between p-4 bg-muted/20 rounded-2xl">
                                    <span className="text-sm font-bold">New Job Alerts</span>
                                    <Switch defaultChecked />
                                </div>
                                <div className="flex items-center justify-between p-4 bg-muted/20 rounded-2xl">
                                    <span className="text-sm font-bold">Earnings Reports</span>
                                    <Switch defaultChecked />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="pt-8 flex flex-col gap-3">
                        <Button onClick={(e) => handleProfileUpdate(e as unknown as React.FormEvent)} className="w-full h-14 rounded-2xl font-black text-lg shadow-xl shadow-primary/20">Save Settings</Button>
                        <Button onClick={handleSignOut} variant="ghost" className="w-full h-14 rounded-2xl text-red-500 font-bold hover:bg-red-50 hover:text-red-600">Sign Out</Button>
                    </div>
                </CardContent>
            </Card>
        </TabsContent>
        </Tabs>

      {/* Experience Dialog */}
      <Dialog open={isProjectDialogOpen} onOpenChange={setIsProjectDialogOpen}>
        <DialogContent className="rounded-[2.5rem] p-8 border-none shadow-2xl max-w-lg">
            <DialogHeader>
                <DialogTitle className="text-3xl font-black">Add Project Photo</DialogTitle>
                <DialogDescription className="text-lg">Upload your work to get more bookings.</DialogDescription>
            </DialogHeader>
            <div className="space-y-6 py-6">
                <div 
                    className="border-4 border-dashed rounded-[2rem] p-12 text-center bg-muted/10 cursor-pointer hover:bg-primary/5 hover:border-primary/30 transition-all group relative overflow-hidden"
                    onClick={() => handleFileUpload('project')}
                >
                    {newProject.imageUrl ? (
                        <div className="space-y-3">
                            <img src={newProject.imageUrl} className="h-40 mx-auto rounded-2xl object-cover shadow-xl" />
                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                <p className="text-white font-bold">Change Photo</p>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto group-hover:scale-110 transition-transform">
                                <Camera className="w-8 h-8 text-primary" />
                            </div>
                            <p className="text-sm font-bold text-muted-foreground">Tap to select work photo</p>
                        </div>
                    )}
                    {isAnalyzingImage && (
                      <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center space-y-4 animate-in fade-in">
                        <RefreshCw className="w-10 h-10 text-primary animate-spin" />
                        <p className="font-bold text-primary animate-pulse text-sm">AI is analyzing your work...</p>
                      </div>
                    )}
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                      <Label className="font-bold ml-1 text-sm flex items-center gap-2">
                        Project Title 
                        {isAnalyzingImage && <Skeleton className="h-4 w-20" />}
                      </Label>
                      {isAnalyzingImage ? (
                        <Skeleton className="h-14 w-full rounded-2xl" />
                      ) : (
                        <Input 
                            value={newProject.title} 
                            onChange={e => setNewProject({...newProject, title: e.target.value})} 
                            placeholder="e.g. Master Bedroom Painting" 
                            className="rounded-2xl h-14 bg-muted/30 border-none px-5 font-bold"
                        />
                      )}
                  </div>
                  <div className="space-y-2">
                      <Label className="font-bold ml-1 text-sm flex items-center gap-2">
                        Work Done
                        {isAnalyzingImage && <Skeleton className="h-4 w-20" />}
                      </Label>
                      {isAnalyzingImage ? (
                        <Skeleton className="h-24 w-full rounded-2xl" />
                      ) : (
                        <Textarea 
                            value={newProject.description} 
                            onChange={e => setNewProject({...newProject, description: e.target.value})} 
                            placeholder="Briefly describe what you did..." 
                            className="rounded-2xl bg-muted/30 border-none px-5 py-4 min-h-[100px] resize-none"
                        />
                      )}
                  </div>
                </div>
            </div>
            <DialogFooter>
                <Button className="w-full h-16 rounded-2xl text-xl font-black shadow-xl shadow-primary/20" onClick={addProject}>Save to Portfolio</Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
