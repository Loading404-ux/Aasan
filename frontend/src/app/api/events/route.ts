import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { createEventInDynamo } from "@/lib/dynamodb";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      venue?: unknown;
      guests?: unknown;
      rules?: unknown;
      latestPlan?: unknown;
    };

    if (!body || !body.venue) {
      return NextResponse.json(
        { ok: false, message: "Request must include `venue`." },
        { status: 400 }
      );
    }

    const eventId = crypto.randomUUID();
    const record = await createEventInDynamo({
      eventId,
      venue: body.venue,
      guests: body.guests ?? [],
      rules: body.rules ?? {},
      latestPlan: body.latestPlan ?? null,
    });

    return NextResponse.json({ ok: true, event: record }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "DynamoDB error";
    return NextResponse.json({ ok: false, message: msg }, { status: 500 });
  }
}
