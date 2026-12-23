import { NextRequest, NextResponse } from 'next/server';
import { getNeonSqlClient } from '@/lib/db';
import { NO_STORE_HEADERS, sanitizePlainText } from '@/lib/apiSecurity';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Lightweight optional AI fallback for natural-language search queries when the instant client-side
 * deterministic parser matches 0 tokens on a complex sentence.
 * Uses the configured xAI Grok or Groq Cloud API key from Neon DB `system_settings` (`ocr_vision_config`).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const query = sanitizePlainText(body?.query || '', 220).trim();
    const todayIso = sanitizePlainText(body?.todayIso || new Date().toISOString().slice(0, 10), 12);

    if (!query || query.length < 3) {
      return NextResponse.json({ success: false, patch: {} }, { headers: NO_STORE_HEADERS });
    }

    let xaiKey = (process.env.XAI_API_KEY || process.env.GROK_API_KEY || '').trim();
    let groqKey = (process.env.GROQ_API_KEY || '').trim();

    try {
      const sql = getNeonSqlClient();
      const rows = await sql`
        SELECT value FROM system_settings WHERE key = 'ocr_vision_config' LIMIT 1;
      `;
      const cfg = rows[0]?.value;
      if (cfg && typeof cfg === 'object') {
        const rawGroq = String(cfg.groqApiKey || '').trim();
        const rawXai = String(cfg.xaiApiKey || '').trim();
        if (rawXai) xaiKey = rawXai;
        else if (rawGroq.startsWith('xai-')) xaiKey = rawGroq;
        else if (rawGroq) groqKey = rawGroq;
      }
    } catch {}

    const activeKey = xaiKey || groqKey;
    if (!activeKey) {
      return NextResponse.json({ success: false, patch: {} }, { headers: NO_STORE_HEADERS });
    }

    const isXai = Boolean(xaiKey);
    const endpoint = isXai
      ? 'https://api.x.ai/v1/chat/completions'
      : 'https://api.groq.com/openai/v1/chat/completions';
    const model = isXai ? 'grok-2-latest' : 'llama-3.1-8b-instant';

    const prompt = `Today is ${todayIso}. Extract mobility search fields from: "${query}".
Return STRICT JSON ONLY with only the fields mentioned:
{
  "service": "RENT_CAR" | "HIRE_DRIVER" | "CITY_TO_CITY" | "PICK_DROP" | "MOVERS",
  "city": "<Pakistan city name>",
  "fromCity": "<origin city>",
  "toCity": "<destination city>",
  "pickupDate": "YYYY-MM-DD",
  "returnDate": "YYYY-MM-DD",
  "driverMode": "SELF_DRIVE" | "WITH_DRIVER",
  "vehicleCategory": "Sedan" | "SUV" | "Hatchback" | "Luxury" | "Van",
  "keyword": "<car model if mentioned>",
  "seats": <number>,
  "bookingMode": "SEAT" | "FULL_VEHICLE",
  "shuttlePurpose": "SCHOOL" | "OFFICE",
  "pickupArea": "<area>",
  "dropArea": "<area>",
  "truckSize": "Loader" | "Ravi" | "Shehzore" | "Mazda" | "Container",
  "distanceKm": <number>,
  "helpers": <number>
}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${activeKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 180,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    clearTimeout(timer);

    if (!res.ok) {
      return NextResponse.json({ success: false, patch: {} }, { headers: NO_STORE_HEADERS });
    }

    const data = await res.json().catch(() => null);
    const content = String(data?.choices?.[0]?.message?.content || '').trim();
    const match = content.match(/\{[\s\S]*\}/);
    if (!match) {
      return NextResponse.json({ success: false, patch: {} }, { headers: NO_STORE_HEADERS });
    }

    const parsed = JSON.parse(match[0]);
    return NextResponse.json(
      { success: true, patch: parsed && typeof parsed === 'object' ? parsed : {} },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json({ success: false, patch: {} }, { headers: NO_STORE_HEADERS });
  }
}

