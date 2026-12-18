import { NextResponse } from "next/server";
import { getEventFromDynamo, saveEventInDynamo } from "@/lib/dynamodb";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const record = await getEventFromDynamo(id);
    if (!record) {
      return NextResponse.json({ ok: false, message: "Event not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, event: record });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "DynamoDB error";
    return NextResponse.json({ ok: false, message: msg }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      version?: unknown;
      venue?: unknown;
      guests?: unknown;
      rules?: unknown;
      latestPlan?: unknown;
    };

    if (!body || typeof body.version !== "number" || !body.venue) {
      return NextResponse.json(
        { ok: false, message: "Request must include numeric `version` and `venue`." },
        { status: 400 }
      );
    }

    const updated = await saveEventInDynamo({
      eventId: id,
      expectedVersion: body.version,
      venue: body.venue,
      guests: body.guests ?? [],
      rules: body.rules ?? {},
      latestPlan: body.latestPlan ?? null,
    });

    return NextResponse.json({ ok: true, event: updated });
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    if (name === "ConditionalCheckFailedException") {
      return NextResponse.json(
        {
          ok: false,
          message: "Stale write rejected: event was updated elsewhere. Reload first.",
        },
        { status: 409 }
      );
    }
    const msg = err instanceof Error ? err.message : "DynamoDB error";
    return NextResponse.json({ ok: false, message: msg }, { status: 500 });
  }
}
