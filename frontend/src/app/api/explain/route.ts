import { NextResponse } from "next/server";
import { explainWithBedrock } from "@/lib/bedrock";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      householdId?: unknown;
      reasonCodes?: unknown;
    };
    if (
      !body ||
      typeof body.householdId !== "string" ||
      !Array.isArray(body.reasonCodes)
    ) {
      return NextResponse.json(
        { ok: false, message: "Request must include `householdId` and `reasonCodes`." },
        { status: 400 }
      );
    }

    const codes = body.reasonCodes.filter((c): c is string => typeof c === "string");
    const result = await explainWithBedrock({
      householdId: body.householdId,
      reasonCodes: codes,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Failed to generate explanation." },
      { status: 500 }
    );
  }
}
