
import { FarmerProfile } from "../types";

export class GeminiService {
  async *getDeepAnswerStream(
    query: string, 
    profile: FarmerProfile, 
    imageBase64?: string,
    isVoiceRequest?: boolean
  ) {
    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream'
        },
        body: JSON.stringify({ query, profile, imageBase64, isVoiceRequest, stream: true })
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "AI Proxy failed");
      }

      if (response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunkText = decoder.decode(value, { stream: true });
          if (chunkText) {
            yield { text: chunkText };
          }
        }
      } else {
        const data = await response.json();
        yield { 
          text: data.text,
          candidates: [{ groundingMetadata: { groundingChunks: data.sources } }]
        };
      }
    } catch (error) {
      console.error("Gemini Proxy Error:", error);
      throw error;
    }
  }

  async getDeepAnswer(
    query: string, 
    profile: FarmerProfile, 
    imageBase64?: string,
    isVoiceRequest?: boolean
  ): Promise<{ text: string; sources: any[]; videoUrl?: string }> {
    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, profile, imageBase64, isVoiceRequest })
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "AI Proxy failed");
      }
      const data = await response.json();
      
      let fullText = data.text || "";
      const sources = data.sources || [];
      
      let videoUrl: string | undefined;
      const videoMatch = fullText.match(/\[VIDEO:\s*(https?:\/\/[^\s\]]+)\]/i);
      if (videoMatch) {
        videoUrl = videoMatch[1];
        fullText = fullText.replace(/\[VIDEO:\s*https?:\/\/[^\s\]]+\]/i, '').trim();
      }

      return { text: fullText, sources, videoUrl };
    } catch (error) {
      console.error("Gemini Proxy Error:", error);
      throw error;
    }
  }

  async getDailyBulletin(profile: FarmerProfile, location?: { lat: number; lng: number }): Promise<string> {
    const history = profile.lastSearches?.join(', ') || 'General farming';
    const crops = profile.preferredCrops?.join(', ') || 'Modern modern modern crops';
    
    const prompt = `Act as Krutha AI. Create a COMPREHENSIVE MANDATORY morning bulletin for a farmer.
    Details:
    - User History: ${history}
    - Crops: ${crops}
    - Location: ${location ? `Lat ${location.lat}, Lng ${location.lng}` : 'India'}
    - Language: ${profile.language}

    Structure rules (MUST INCLUDE ALL):
    1. WEATHER (COMPULSORY): Precise forecast for today.
    2. PERSONALIZED CROP ADVICE: Based on user's history (${history}) and preferred crops (${crops}).
    3. APMC/MANDI RATES: Latest rates for ${crops}.
    4. WEEKLY GOVERNMENT SCHEME: One specific new or active scheme.
    5. WEEKLY AGRICULTURAL TIP: One practical and attractive tip for their crops.

    Format: Engaging, wise elder tone, under 250 words. Use emojis. Start with a warm greeting in ${profile.language}.`;

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: prompt, profile })
      });
      if (!response.ok) return "Suprabhat! Stay safe. Rain patterns are changing, keep your crops protected and check local Mandi rates.";
      const data = await response.json();
      return data.text || "Bulletin unavailable.";
    } catch {
      return "Stay updated with your local APMC Mandi and weather station!";
    }
  }

  async speak(text: string): Promise<string | null> {
    try {
      const response = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });
      if (!response.ok) return null;
      const data = await response.json();
      return data.audio;
    } catch (error) {
      console.error("TTS Proxy Error:", error);
      return null;
    }
  }

  async getStructuredAdvisory(location: string, crop: string) {
    try {
      const response = await fetch('/api/ai/structured-advisory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ location, crop })
      });
      if (!response.ok) throw new Error("Structured advisory request failed");
      return await response.json();
    } catch (error) {
      console.error("Structured Advisory Error:", error);
      throw error;
    }
  }
}
