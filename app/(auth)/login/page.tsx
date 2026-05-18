"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { Eye, EyeOff, Check, X as LucideX } from "lucide-react"

// ─── EMAIL VALIDATION FUNCTION ───
function validateEmail(email: string): string | null {
  if (!email) return 'Email is required';
  if ((email.match(/@/g) || []).length !== 1) return 'Email must contain exactly one @ symbol';
  const [localPart, domain] = email.split('@');
  if (!localPart || localPart.length === 0) return 'Email cannot start with @';
  if (!/^[a-zA-Z0-9._+-]+$/.test(localPart)) return 'Email contains invalid characters before @';
  if (localPart.startsWith('.') || localPart.endsWith('.')) return 'Email cannot start or end with a dot';
  if (localPart.includes('..')) return 'Email cannot have consecutive dots';
  if (!domain || !domain.includes('.')) return 'Email must have a valid domain (e.g. gmail.com)';
  if (domain.startsWith('.') || domain.endsWith('.')) return 'Domain cannot start or end with a dot';
  const parts = domain.split('.');
  const extension = parts[parts.length - 1];
  if (extension.length < 2) return 'Email domain extension too short (e.g. .com, .in)';
  if (email.includes(' ')) return 'Email cannot contain spaces';
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(email)) return 'Please enter a valid email address';
  return null;
}

// ─── PASSWORD STRENGTH CHECKER ───
type PasswordCondition = {
  label: string
  met: boolean
}

type PasswordStrengthResult = {
  conditions: Record<string, PasswordCondition>
  strength: string
  strengthColor: string
  strengthWidth: string
  metCount: number
}

function checkPasswordStrength(password: string): PasswordStrengthResult {
  const conditions = {
    minLength:   { label: 'At least 8 characters',                    met: password.length >= 8 },
    maxLength:   { label: 'No more than 64 characters',               met: password.length <= 64 },
    uppercase:   { label: 'At least one uppercase letter (A-Z)',       met: /[A-Z]/.test(password) },
    lowercase:   { label: 'At least one lowercase letter (a-z)',       met: /[a-z]/.test(password) },
    number:      { label: 'At least one number (0-9)',                 met: /[0-9]/.test(password) },
    special:     { label: 'At least one special character (!@#$%^&*)', met: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password) },
    noSpaces:    { label: 'No spaces allowed',                         met: !/\s/.test(password) && password.length > 0 },
    noRepeating: { label: 'No more than 2 repeating characters',       met: !/(.)\1{2,}/.test(password) },
  };
  const metCount = Object.values(conditions).filter(c => c.met).length;
  let strength = '', strengthColor = '', strengthWidth = '';
  if (password.length === 0) { strength = '';            strengthColor = '#e5e7eb'; strengthWidth = '0%'; }
  else if (metCount <= 2)    { strength = 'Very Weak';   strengthColor = '#EF4444'; strengthWidth = '15%'; }
  else if (metCount <= 4)    { strength = 'Weak';        strengthColor = '#F97316'; strengthWidth = '35%'; }
  else if (metCount <= 6)    { strength = 'Fair';        strengthColor = '#EAB308'; strengthWidth = '60%'; }
  else if (metCount === 7)   { strength = 'Strong';      strengthColor = '#22C55E'; strengthWidth = '85%'; }
  else                       { strength = 'Very Strong'; strengthColor = '#16A34A'; strengthWidth = '100%'; }
  return { conditions, strength, strengthColor, strengthWidth, metCount };
}

function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function maskEmail(email: string) {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  return `${local.slice(0, 2)}***@${domain}`;
}

function formatCountdown(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function LoginPage() {
  const [role, setRole] = useState<"customer" | "worker">("customer")
  const [email, setEmail] = useState("")
  const [emailError, setEmailError] = useState<string | null>(null)
  const [emailTouched, setEmailTouched] = useState(false)

  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [passwordFocused, setPasswordFocused] = useState(false)

  // OTP State
  const [otpVisible, setOtpVisible] = useState(false)
  const [generatedOTP, setGeneratedOTP] = useState("")
  const [otpValues, setOtpValues] = useState<string[]>(['', '', '', '', '', ''])
  const [otpError, setOtpError] = useState('')
  const [otpAttempts, setOtpAttempts] = useState(0)
  const [otpSuccess, setOtpSuccess] = useState(false)
  const [resendCountdown, setResendCountdown] = useState(0)
  const [otpLocked, setOtpLocked] = useState(false)
  const [lockCountdown, setLockCountdown] = useState(0)
  const [otpLoading, setOtpLoading] = useState(false)
  const [verifyLoading, setVerifyLoading] = useState(false)
  const [resendLoading, setResendLoading] = useState(false)
  const [resendSuccess, setResendSuccess] = useState('')

  // Security UX
  const [loginAttempts, setLoginAttempts] = useState(0)
  const [lockoutUntil, setLockoutUntil] = useState<Date | null>(null)
  const [loading, setLoading] = useState(false)

  const router = useRouter()
  const supabase = createClient()
  const otpSectionRef = useRef<HTMLDivElement>(null)

  const otpRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ]

  // Validate email on change
  const handleEmailChange = (val: string) => {
    setEmail(val)
    if (emailTouched) {
      setEmailError(validateEmail(val))
    }
  }

  // Validate on blur
  const handleEmailBlur = () => {
    setEmailTouched(true)
    setEmailError(validateEmail(email))
  }

  // Live password metrics
  const pStrength = checkPasswordStrength(password)
  const isEmailValid = validateEmail(email) === null
  const isPasswordValid = pStrength.metCount === 8
  const isFormValid = isEmailValid && isPasswordValid && !otpVisible

  // Start OTP Resend Countdown
  useEffect(() => {
    if (!otpVisible) return
    setResendCountdown(60)

    const timer = setInterval(() => {
      setResendCountdown(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [otpVisible]);

  // Auto-scroll OTP Section into view
  useEffect(() => {
    if (otpVisible) {
      setTimeout(() => {
        otpSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
        otpRefs[0].current?.focus();
      }, 100);
    }
  }, [otpVisible]);

  // Auto-clear OTP boxes after 2 mins of inactivity
  useEffect(() => {
    if (!otpVisible) return
    const inactivityTimer = setTimeout(() => {
      setOtpValues(['', '', '', '', '', '']);
      toast.info("OTP cleared due to inactivity.");
    }, 120000);

    return () => clearTimeout(inactivityTimer);
  }, [otpVisible, otpValues]);

  // Handle Lockout countdown
  const [lockoutRemaining, setLockoutRemaining] = useState(0)
  useEffect(() => {
    if (!lockoutUntil) return
    const interval = setInterval(() => {
      const remaining = Math.ceil((lockoutUntil.getTime() - Date.now()) / 1000)
      if (remaining <= 0) {
        setLockoutUntil(null)
        setLoginAttempts(0)
        setLockoutRemaining(0)
        clearInterval(interval)
      } else {
        setLockoutRemaining(remaining)
      }
    }, 1000)
    return () => clearInterval(interval)
  }, [lockoutUntil])

  const triggerOTP = async (e: React.FormEvent) => {
    e.preventDefault()

    // 1. Check Rate Limit
    if (lockoutUntil && Date.now() < lockoutUntil.getTime()) {
      const remaining = Math.ceil((lockoutUntil.getTime() - Date.now()) / 1000)
      toast.error(`Too many failed logins. Locked for ${formatCountdown(remaining)}`);
      return;
    }

    setOtpLoading(true)
    setEmailError(null)

    const isPlaceholder = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes("your-project")

    if (!isPlaceholder) {
      // Test credential check with Supabase first (before dispatching OTP)
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) {
        const nextAttempts = loginAttempts + 1
        setLoginAttempts(nextAttempts)
        if (nextAttempts >= 5) {
          const lockedUntil = new Date(Date.now() + 300000) // 5 minutes
          setLockoutUntil(lockedUntil)
          toast.error("Too many failed attempts. Login locked for 5 minutes.");
        } else {
          toast.error(`Incorrect credentials. ${5 - nextAttempts} attempts remaining.`);
        }
        setOtpLoading(false)
        return
      }
    }

    try {
      const response = await fetch('http://localhost:5000/api/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role })
      })

      const data = await response.json()

      if (data.success) {
        setOtpVisible(true)
        setResendCountdown(60)
        setOtpError('')
        toast.success("Security OTP sent to your email!")
      } else {
        setEmailError(data.message)
        toast.error(data.message)
      }
    } catch (err) {
      setEmailError('Server unavailable. Make sure backend is running on port 5000.')
      toast.error('Failed to connect to authentication server.')
    } finally {
      setOtpLoading(false)
    }
  }

  const handleResendOTP = async () => {
    if (resendCountdown > 0 || resendLoading) return
    setResendLoading(true)
    setOtpError('')
    setOtpValues(['', '', '', '', '', ''])

    try {
      const response = await fetch('http://localhost:5000/api/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role })
      })

      const data = await response.json()

      if (data.success) {
        setResendCountdown(60)
        setOtpError('')
        setOtpAttempts(0)
        setResendSuccess('New OTP sent to your email!')
        toast.success("New OTP sent successfully!")
        setTimeout(() => setResendSuccess(''), 3000)
        otpRefs[0].current?.focus()
      } else {
        setOtpError(data.message)
        toast.error(data.message)
      }
    } catch (err) {
      setOtpError('Failed to resend. Check if backend is running.')
      toast.error('Failed to connect to authentication server.')
    } finally {
      setResendLoading(false)
    }
  }

  const handleOTPInput = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return
    const newValues = [...otpValues]
    newValues[index] = value.slice(-1)
    setOtpValues(newValues)
    if (value && index < 5) {
      otpRefs[index + 1].current?.focus()
    }
  }

  const handleOTPKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpValues[index] && index > 0) {
      otpRefs[index - 1].current?.focus()
    }
  };

  const handleOTPPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (pasted.length === 6) {
      setOtpValues(pasted.split(''))
      otpRefs[5].current?.focus()
    }
    e.preventDefault()
  };

  const handleVerifyOTP = async () => {
    const enteredOTP = otpValues.join('')
    if (enteredOTP.length !== 6) return

    setVerifyLoading(true)
    setOtpError('')

    try {
      const response = await fetch('http://localhost:5000/api/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp: enteredOTP })
      })

      const data = await response.json()

      if (data.success) {
        setOtpError('')
        setOtpSuccess(true)
        toast.success("OTP Verified!")

        setTimeout(async () => {
          // Authenticate user
          setLoading(true)
          const isPlaceholder = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes("your-project")

          if (isPlaceholder) {
            // Bypassed in demo mode
            if (role === "worker") {
              router.push("/employee/dashboard")
            } else {
              router.push("/customer/dashboard")
            }
          } else {
            const { data: authData, error } = await supabase.auth.signInWithPassword({
              email,
              password,
            })
            if (error) {
              toast.error(error.message)
              setLoading(false)
              return
            }
            const { data: profile } = await supabase
              .from("profiles")
              .select("role")
              .eq("user_id", authData.user.id)
              .single()

            setLoading(false)
            if (profile) {
              if (profile.role === "worker") {
                router.push("/employee/dashboard")
              } else {
                router.push("/customer/dashboard")
              }
            } else {
              // Default based on tab role selection
              if (role === "worker") {
                router.push("/employee/dashboard")
              } else {
                router.push("/customer/dashboard")
              }
            }
          }
        }, 1000)
      } else {
        const remaining = data.attemptsRemaining ?? (3 - (otpAttempts + 1))
        setOtpAttempts(prev => prev + 1)
        setOtpValues(['', '', '', '', '', ''])
        otpRefs[0].current?.focus()

        // Trigger a simple shake animation
        const container = document.getElementById("otp-boxes-container")
        if (container) {
          container.classList.add("otp-shake")
          setTimeout(() => container.classList.remove("otp-shake"), 400)
        }

        if (remaining <= 0) {
          setOtpLocked(true)
          setLockCountdown(60)
          setOtpError('Too many wrong attempts. Request a new OTP.')
          setPassword('') // Clear password state

          const lockTimer = setInterval(() => {
            setLockCountdown(prev => {
              if (prev <= 1) {
                clearInterval(lockTimer)
                setOtpLocked(false)
                setOtpAttempts(0)
                setOtpError('')
                return 0
              }
              return prev - 1
            });
          }, 1000)
        } else {
          setOtpError(data.message || `❌ Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining`)
        }
      }
    } catch (err) {
      setOtpError('Verification failed. Make sure backend is running on port 5000.')
      toast.error('Failed to connect to authentication server.')
    } finally {
      setVerifyLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      {/* Dynamic Keyframe Injection for Shake Animation */}
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20%       { transform: translateX(-8px); }
          40%       { transform: translateX(8px); }
          60%       { transform: translateX(-6px); }
          80%       { transform: translateX(6px); }
        }
        .otp-shake {
          animation: shake 0.4s ease;
        }
      `}</style>

      <div className="w-full max-w-md space-y-8 rounded-[2rem] border p-8 shadow-xl bg-white transition-all duration-300">
        <div className="text-center">
          <h2 className="text-3xl font-black tracking-tight">Welcome back</h2>
          <p className="text-sm text-muted-foreground mt-2 font-medium">Sign in to your account</p>
        </div>

        {/* Role Toggle Button Panel */}
        <div className="flex w-full rounded-2xl border p-1 bg-muted/20">
          <button
            type="button"
            className={`flex-1 rounded-xl py-2.5 text-sm font-bold transition-all ${
              role === "customer" 
                ? "bg-[#F97316] text-white shadow-md shadow-[#F97316]/20" 
                : "text-muted-foreground hover:bg-muted/50"
            }`}
            onClick={() => {
              if (!otpVisible) setRole("customer")
            }}
            disabled={otpVisible}
          >
            I am a Customer
          </button>
          <button
            type="button"
            className={`flex-1 rounded-xl py-2.5 text-sm font-bold transition-all ${
              role === "worker" 
                ? "bg-[#F97316] text-white shadow-md shadow-[#F97316]/20" 
                : "text-muted-foreground hover:bg-muted/50"
            }`}
            onClick={() => {
              if (!otpVisible) setRole("worker")
            }}
            disabled={otpVisible}
          >
            I am a Worker
          </button>
        </div>

        <form onSubmit={triggerOTP} className="space-y-6">
          {/* Email Input Field */}
          <div className="space-y-2">
            <Label htmlFor="email" className="font-bold text-sm ml-1">Email</Label>
            <div className="relative">
              <Input
                id="email"
                type="text"
                disabled={otpVisible || (lockoutRemaining > 0)}
                value={email}
                onChange={(e) => handleEmailChange(e.target.value)}
                onBlur={handleEmailBlur}
                className={`h-12 rounded-xl transition-all font-medium ${
                  emailTouched
                    ? emailError
                      ? "border-red-500 focus-visible:ring-red-500 focus-visible:border-red-500 bg-red-50/10"
                      : "border-green-500 focus-visible:ring-green-500 focus-visible:border-green-500 bg-green-50/10"
                    : "border-gray-200"
                }`}
                placeholder="name@example.com"
              />
            </div>
            {/* Real Email Validation Indicator */}
            {emailTouched && emailError && (
              <p className="text-red-500 text-xs font-bold flex items-center gap-1 mt-1.5 ml-1 animate-in fade-in slide-in-from-top-1">
                <LucideX className="w-3.5 h-3.5 shrink-0" /> {emailError}
              </p>
            )}
            {emailTouched && !emailError && email.length > 0 && (
              <p className="text-green-500 text-xs font-bold flex items-center gap-1 mt-1.5 ml-1 animate-in fade-in slide-in-from-top-1">
                <Check className="w-3.5 h-3.5 shrink-0" /> Valid email
              </p>
            )}
            {!emailTouched && (
              <p className="text-gray-400 text-[11px] font-medium ml-1">
                Enter a valid email like name@gmail.com
              </p>
            )}
          </div>

          {/* Password Input Field */}
          <div className="space-y-2">
            <Label htmlFor="password" className="font-bold text-sm ml-1">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                disabled={otpVisible || (lockoutRemaining > 0)}
                value={password}
                onFocus={() => setPasswordFocused(true)}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 rounded-xl border-gray-200 pr-12 transition-all font-medium"
              />
              <button
                type="button"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                onClick={() => setShowPassword(!showPassword)}
                disabled={otpVisible}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>

            {/* Password strength checklist display */}
            {password.length > 0 && (
              <div className="space-y-3 pt-1.5 ml-1 animate-in fade-in duration-300">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-muted-foreground">Password Strength:</span>
                  <span style={{ color: pStrength.strengthColor }}>{pStrength.strength}</span>
                </div>
                {/* Thin Strength Color Progress Bar */}
                <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: pStrength.strengthWidth,
                      backgroundColor: pStrength.strengthColor
                    }}
                  />
                </div>

                {/* Password Checklist Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {Object.entries(pStrength.conditions).map(([key, cond]) => (
                    <div key={key} className="flex items-center gap-1.5 text-[11px] font-bold">
                      {cond.met ? (
                        <Check className="w-3.5 h-3.5 text-green-500 shrink-0" />
                      ) : (
                        <LucideX className="w-3.5 h-3.5 text-red-500 shrink-0" />
                      )}
                      <span className={cond.met ? "text-green-600" : "text-red-500"}>
                        {cond.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sign In Trigger Button */}
          {!otpVisible && (
            <Button
              type="submit"
              className={`w-full h-12 rounded-xl font-bold transition-all text-sm ${
                isFormValid && !otpLoading
                  ? "bg-[#F97316] hover:bg-[#F97316]/90 text-white shadow-lg shadow-[#F97316]/20" 
                  : "bg-gray-300 text-gray-500 cursor-not-allowed"
              }`}
              disabled={!isFormValid || otpLoading || (lockoutRemaining > 0)}
            >
              {lockoutRemaining > 0 
                ? `Locked: ${formatCountdown(lockoutRemaining)}`
                : otpLoading 
                  ? "⏳ Sending OTP..." 
                  : "Sign In"}
            </Button>
          )}
        </form>

        {/* ─── OTP SECTION SLIDE-IN ─── */}
        {otpVisible && (
          <div
            ref={otpSectionRef}
            className="pt-6 border-t border-dashed border-gray-200 mt-6 space-y-6 animate-in slide-in-from-bottom-8 duration-500"
          >
            <div className="text-center space-y-1">
              <p className="text-sm font-bold text-gray-800">
                📧 OTP sent to {maskEmail(email)}
              </p>
              <p className="text-xs text-muted-foreground font-medium">
                Enter the 6-digit confirmation code below
              </p>
            </div>

            {/* OTP Digit Inputs */}
            <div
              id="otp-boxes-container"
              className="flex justify-between gap-2 max-w-xs mx-auto"
            >
              {otpValues.map((val, i) => (
                <input
                  key={i}
                  ref={otpRefs[i]}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={1}
                  disabled={otpLocked || otpSuccess}
                  value={val}
                  onChange={(e) => handleOTPInput(i, e.target.value)}
                  onKeyDown={(e) => handleOTPKeyDown(i, e)}
                  onPaste={i === 0 ? handleOTPPaste : undefined}
                  className={`w-12 h-12 text-center text-lg font-bold border-2 rounded-xl focus:outline-none transition-all ${
                    otpSuccess
                      ? "border-green-500 bg-green-50/10 text-green-600"
                      : otpError
                        ? "border-red-500 bg-red-50/10 text-red-600"
                        : val
                          ? "border-gray-700 bg-gray-50"
                          : "border-gray-200 focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/10"
                  }`}
                />
              ))}
            </div>

            {/* OTP Errors & Messages */}
            {otpError && (
              <p className="text-red-500 text-xs font-bold text-center animate-pulse">
                {otpError}
              </p>
            )}

            {otpSuccess && (
              <p className="text-green-500 text-xs font-bold text-center animate-bounce">
                ✅ Verified! Redirecting...
              </p>
            )}

            {/* Resend Actions & Countdown */}
            <div className="flex justify-center items-center gap-2 text-xs">
              <button
                type="button"
                disabled={resendCountdown > 0 || resendLoading || otpLocked || otpSuccess}
                onClick={handleResendOTP}
                className={`font-bold transition-all ${
                  resendCountdown > 0 || resendLoading || otpLocked || otpSuccess
                    ? "text-gray-400 cursor-not-allowed"
                    : "text-[#F97316] hover:underline"
                }`}
              >
                {resendLoading ? 'Sending...' : 'Resend OTP'}
              </button>
              {resendCountdown > 0 && (
                <span className="text-gray-500 font-bold bg-muted/40 px-2 py-0.5 rounded-full">
                  {formatCountdown(resendCountdown)}
                </span>
              )}
            </div>

            {/* OTP Action Button */}
            <Button
              type="button"
              onClick={handleVerifyOTP}
              className={`w-full h-12 rounded-xl font-bold transition-all text-sm ${
                otpValues.every(v => v !== '') && !otpLocked && !otpSuccess && !verifyLoading
                  ? "bg-[#F97316] hover:bg-[#F97316]/90 text-white shadow-lg shadow-[#F97316]/20"
                  : "bg-gray-300 text-gray-500 cursor-not-allowed"
              }`}
              disabled={!otpValues.every(v => v !== '') || verifyLoading || otpLocked || otpSuccess}
            >
              {verifyLoading ? '⏳ Verifying...' : 'Verify & Sign In'}
            </Button>
          </div>
        )}

        <div className="text-center text-sm font-semibold pt-2">
          Don't have an account?{" "}
          <button
            type="button"
            className="font-bold text-[#F97316] hover:underline"
            onClick={() => router.push("/register")}
          >
            Sign up
          </button>
        </div>
      </div>
    </div>
  )
}
