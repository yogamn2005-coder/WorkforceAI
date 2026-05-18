import { NextResponse } from "next/server"
import { chatWithOllama } from "@/lib/ollama"

export async function POST(req: Request) {
  try {
    const { message, history } = await req.json()
    
    const messages = [
      { 
        role: "system", 
        content: "You are WorkForce AI assistant for blue-collar workers in India. Help customers find plumbers, electricians, carpenters and other workers. Help workers set up their profiles and understand pricing. Respond in simple Hindi or English depending on the user's message. Be concise and practical." 
      },
      ...history,
      { role: "user", content: message }
    ]

    const response = await chatWithOllama(messages)
    return NextResponse.json({ response })
  } catch (error) {
    console.error("Chat error:", error)
    return NextResponse.json({ error: "Ollama not responding" }, { status: 500 })
  }
}
