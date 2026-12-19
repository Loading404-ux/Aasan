import { NextResponse } from "next/server";
import { InvalidChildSpacingError } from "@/engine/children-spacing";
import { solveSeating } from "@/engine/solver";
import { verifyPlan } from "@/engine/verify";
import { buildHouseholdsFromGuests, SolveInput } from "@/engine/models";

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
    const body = (await request.json()) as Partial<SolveInput>;
    if (!body || !isValidVenue(body.venue) || !Array.isArray(body.guests)) {
      return NextResponse.json(
        {
          ok: false,
          status: "invalid_input",
          message: "Request must include valid `venue` (width, depth, objects) and `guests` array.",
        },
        { status: 400 }
      );
    }

    const result = solveSeating({
      venue: body.venue!,
      guests: body.guests,
      avoidPairs: body.avoidPairs,
      pins: body.pins,
      rulePack: body.rulePack,
      seed: body.seed,
      timeBudgetMs: body.timeBudgetMs ?? 8000,
    });

    if (result.ok && result.plan) {
      const { avoidPairs } = buildHouseholdsFromGuests(
        body.guests,
        body.avoidPairs ?? []
      );
      const verification = verifyPlan({
        venue: body.venue!,
        plan: result.plan,
        avoidPairs,
        pins: body.pins,
        rulePack: body.rulePack,
      });
      return NextResponse.json({ ...result, verification }, { status: 200 });
    }

    return NextResponse.json(result, { status: 422 });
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
