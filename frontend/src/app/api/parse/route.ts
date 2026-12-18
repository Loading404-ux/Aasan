import { NextResponse } from "next/server";
import { parseHinglishWithBedrock } from "@/lib/bedrock";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { text?: unknown };
    if (!body || typeof body.text !== "string" || !body.text.trim()) {
      return NextResponse.json(
        { ok: false, message: "Request must include a non-empty `text` string." },
        { status: 400 }
      );
    }

    // Do not log raw guest text
    const result = await parseHinglishWithBedrock(body.text);
    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Failed to parse guest text." },
      { status: 500 }
    );
  }
}
