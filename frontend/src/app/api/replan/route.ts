import { NextResponse } from "next/server";
import { InvalidChildSpacingError } from "@/engine/children-spacing";
import { replanSeating } from "@/engine/solver";
import { ReplanInput } from "@/engine/models";

function isValidVenue(venue: unknown): boolean {
  if (!venue || typeof venue !== "object") return false;
  const v = venue as { width?: unknown; depth?: unknown; objects?: unknown };
  return (
    typeof v.width === "number" &&
    v.width > 0 &&
    typeof v.depth === "number" &&
    v.depth > 0 &&
    Array.isArray(v.objects)
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<ReplanInput>;
    if (
      !body ||
      !isValidVenue(body.venue) ||
      !Array.isArray(body.guests) ||
      !body.currentPlan ||
      typeof body.currentPlan.assignments !== "object"
    ) {
      return NextResponse.json(
        {
          ok: false,
          status: "invalid_input",
          message:
            "Request must include valid `venue`, `guests` array, and `currentPlan`.",
        },
        { status: 400 }
      );
    }

    const result = replanSeating({
      venue: body.venue!,
      guests: body.guests,
      currentPlan: body.currentPlan,
      avoidPairs: body.avoidPairs,
      pins: body.pins,
      rulePack: body.rulePack,
      seed: body.seed,
      timeBudgetMs: body.timeBudgetMs ?? 8000,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 422 });
  } catch (error) {
    if (error instanceof InvalidChildSpacingError) {
      return NextResponse.json({ ok: false, status: "invalid_input", message: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { ok: false, status: "invalid_json", message: "Invalid JSON request body." },
      { status: 400 }
    );
  }
}
