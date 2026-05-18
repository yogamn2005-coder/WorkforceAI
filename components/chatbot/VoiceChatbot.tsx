"use client"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Mic, Send, X, Volume2, Bot, User as UserIcon } from "lucide-react"
import { toast } from "sonner"

type Message = {
  role: "user" | "assistant"
  content: string
}

export default function VoiceChatbot() {
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [isRecording, setIsRecording] = useState(false)
  const [loading, setLoading] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, loading])

  const handleSend = async (text: string) => {
    if (!text.trim()) return
    const userMessage: Message = { role: "user", content: text }
    setMessages(prev => [...prev, userMessage])
    setInput("")
    setLoading(true)

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history: messages })
      })
      
      const data = await res.json()
      const aiResponse = data.response || data.error || "Connection lost. Please try again."
      
      setMessages(prev => [...prev, { role: "assistant", content: aiResponse }])
      
      // Text-to-Speech
      const utterance = new SpeechSynthesisUtterance(aiResponse)
      window.speechSynthesis.speak(utterance)
    } catch (err) {
      setMessages(prev => [...prev, { role: "assistant", content: "I'm having trouble responding right now. Please check if your connection is stable." }])
    } finally {
      setLoading(false)
    }
  }

  const startSpeechRecognition = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) {
      toast.error("Browser does not support Speech Recognition")
      return
    }

    const recognition = new SpeechRecognition()
    recognition.lang = "hi-IN"
    recognition.continuous = false
    recognition.interimResults = false

    recognition.onstart = () => setIsRecording(true)
    recognition.onend = () => setIsRecording(false)
    recognition.onerror = () => setIsRecording(false)
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript
      handleSend(transcript)
    }

    recognition.start()
  }

  return (
    <>
      <Button
        className="fixed bottom-6 right-6 rounded-full w-16 h-16 shadow-2xl z-50 bg-primary hover:scale-110 transition-transform duration-300 group"
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? <X className="w-8 h-8" /> : <Volume2 className="w-8 h-8 group-hover:animate-bounce" />}
      </Button>

      {isOpen && (
        <Card className="fixed bottom-24 right-6 w-[90vw] md:w-96 h-[600px] max-h-[70vh] shadow-2xl z-50 flex flex-col border-none ring-1 ring-primary/20 overflow-hidden animate-in slide-in-from-bottom-10 fade-in duration-300">
          <CardHeader className="bg-primary text-primary-foreground p-5 flex flex-row items-center justify-between space-y-0">
            <div className="flex items-center gap-2">
                <Bot className="w-6 h-6" />
                <CardTitle className="text-xl">WorkForce AI Assistant</CardTitle>
            </div>
            <Button variant="ghost" size="icon" className="hover:bg-primary-foreground/10 text-white" onClick={() => setIsOpen(false)}>
                <X className="w-5 h-5" />
            </Button>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden p-0 flex flex-col bg-muted/50">
            <ScrollArea className="flex-1 p-5" viewportRef={scrollRef}>
              <div className="space-y-6">
                <div className="flex gap-2">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <Bot className="w-4 h-4 text-primary" />
                    </div>
                    <div className="bg-white dark:bg-zinc-800 p-4 rounded-2xl rounded-tl-none text-sm shadow-sm border border-primary/10 max-w-[85%] leading-relaxed">
                    Hello! How can I help you find a worker today? नमस्ते! मैं आपकी कैसे मदद कर सकता हूँ?
                    </div>
                </div>
                {messages.map((msg, i) => (
                  <div key={i} className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                    {msg.role === "assistant" && (
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                            <Bot className="w-4 h-4 text-primary" />
                        </div>
                    )}
                    <div className={`p-4 rounded-2xl text-sm shadow-sm max-w-[85%] leading-relaxed ${
                        msg.role === "user" 
                        ? "bg-primary text-primary-foreground rounded-tr-none" 
                        : "bg-white dark:bg-zinc-800 rounded-tl-none border border-primary/10"
                    }`}>
                      {msg.content}
                    </div>
                    {msg.role === "user" && (
                        <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
                            <UserIcon className="w-4 h-4 text-white" />
                        </div>
                    )}
                  </div>
                ))}
                {loading && (
                    <div className="flex gap-2">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                            <Bot className="w-4 h-4 text-primary" />
                        </div>
                        <div className="bg-white dark:bg-zinc-800 p-4 rounded-2xl rounded-tl-none border border-primary/10 flex gap-1 items-center">
                            <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce"></span>
                            <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce [animation-delay:0.2s]"></span>
                            <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce [animation-delay:0.4s]"></span>
                        </div>
                    </div>
                )}
              </div>
            </ScrollArea>
            
            <div className="p-5 border-t flex gap-2 bg-white dark:bg-zinc-900 shadow-[0_-4px_20px_-10px_rgba(0,0,0,0.1)]">
              <Button 
                variant="outline" 
                size="icon" 
                className={`rounded-xl h-12 w-12 transition-all ${isRecording ? "animate-pulse bg-red-100 border-red-500 scale-105" : "hover:bg-primary/5"}`}
                onClick={startSpeechRecognition}
              >
                <Mic className={isRecording ? "text-red-500 w-5 h-5" : "w-5 h-5"} />
              </Button>
              <Input 
                value={input} 
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type your message..."
                className="rounded-xl h-12 bg-muted/50 border-none focus-visible:ring-primary px-4"
                onKeyDown={(e) => e.key === "Enter" && handleSend(input)}
              />
              <Button size="icon" className="rounded-xl h-12 w-12 shadow-md shadow-primary/20" onClick={() => handleSend(input)}>
                <Send className="w-5 h-5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </>
  )
}
