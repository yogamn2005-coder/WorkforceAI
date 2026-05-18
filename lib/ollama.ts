export async function chatWithOllama(messages: {role:string, content:string}[]) {
  try {
    const res = await fetch(process.env.NEXT_PUBLIC_OLLAMA_BASE_URL + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'llama3', messages, stream: false }),
      signal: AbortSignal.timeout(10000) // 10s timeout
    });
    
    if (!res.ok) throw new Error("Ollama connection failed");
    
    const data = await res.json();
    return data.message.content as string;
  } catch (err) {
    console.error("Ollama Chat Error:", err);
    // Fallback response for demo purposes
    return "I'm having trouble connecting to my local AI (Ollama). But don't worry! I can still help you. You can set up your profile, manage pricing, and see job requests in your dashboard. मैं अभी कनेक्ट नहीं हो पा रहा हूँ, लेकिन आप अपना प्रोफाइल और जॉब्स देख सकते हैं।";
  }
}

export async function describeImageWithOllama(base64Image: string, prompt: string) {
  try {
    const res = await fetch(process.env.NEXT_PUBLIC_OLLAMA_BASE_URL + '/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'llava', prompt, images: [base64Image], stream: false }),
      signal: AbortSignal.timeout(15000)
    });
    
    if (!res.ok) throw new Error("Llava connection failed");
    
    const data = await res.json();
    return data.response as string;
  } catch (err) {
    console.error("Ollama Image Error:", err);
    return "I'm unable to analyze the image right now because the local AI is offline. Please try again later. अभी इमेज एनालिसिस काम नहीं कर रहा है।";
  }
}

export async function generateWithOllama(prompt: string, model: string = 'llama3', temperature: number = 0.8) {
  try {
    const res = await fetch(process.env.NEXT_PUBLIC_OLLAMA_BASE_URL + '/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        model, 
        prompt, 
        stream: false,
        options: {
          temperature: temperature
        }
      }),
      signal: AbortSignal.timeout(30000) // 30s for generation
    });
    
    if (!res.ok) throw new Error("Ollama generation failed");
    
    const data = await res.json();
    return data.response as string;
  } catch (err) {
    console.error("Ollama Generation Error:", err);
    return "";
  }
}
