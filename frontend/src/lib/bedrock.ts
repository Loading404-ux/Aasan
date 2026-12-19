import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { getAwsConfigStatus, getAwsCredentials } from "@/lib/aws-config";
import { explainPlacementFromTemplate } from "@/lib/explain-templates";

export interface ParsedDraftHousehold {
  householdId: string;
  label: string;
  count: number | null;
  side: "bride" | "groom" | "both";
  relation: "family" | "friend" | "colleague" | "vip";
  hasSenior: boolean;
  hasWheelchair: boolean;
  hasChild: boolean;
  diet: "veg" | "nonveg" | "jain";
  avoidWith?: string;
}

export interface HinglishParseResult {
  households: ParsedDraftHousehold[];
  questions: string[];
  usedLlm: boolean;
  warning?: string;
}

function getBedrockClient(): { client: BedrockRuntimeClient; modelId: string } | null {
  const cfg = getAwsConfigStatus();
  if (!cfg.region || !cfg.bedrockModelId) {
    return null;
  }
  const credentials = getAwsCredentials(cfg);
  const client = new BedrockRuntimeClient({
    region: cfg.region,
    ...(credentials ? { credentials } : {}),
  });
  return { client, modelId: cfg.bedrockModelId };
}

export function validateParsedDraft(raw: unknown): HinglishParseResult | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as { households?: unknown; questions?: unknown };
  if (!Array.isArray(obj.households)) return null;

  const households: ParsedDraftHousehold[] = [];
  const questions: string[] = Array.isArray(obj.questions)
    ? obj.questions.filter((q): q is string => typeof q === "string" && q.trim().length > 0)
    : [];

  for (let i = 0; i < obj.households.length; i++) {
    const h = obj.households[i] as Record<string, unknown>;
    if (!h || typeof h !== "object") return null;
    const label = typeof h.label === "string" ? h.label.trim() : "";
    if (!label) return null;

    const count =
      typeof h.count === "number" && Number.isInteger(h.count) && h.count > 0
        ? h.count
        : null;
    if (count === null) {
      questions.push(`How many guests are in "${label}"?`);
    }

    const side =
      h.side === "bride" || h.side === "groom" || h.side === "both" ? h.side : "bride";
    const relation =
      h.relation === "family" ||
      h.relation === "friend" ||
      h.relation === "colleague" ||
      h.relation === "vip"
        ? h.relation
        : "family";
    const diet =
      h.diet === "veg" || h.diet === "nonveg" || h.diet === "jain" ? h.diet : "veg";

    households.push({
      householdId:
        typeof h.householdId === "string" && h.householdId.trim()
          ? h.householdId.trim()
          : `P${String(i + 1).padStart(3, "0")}`,
      label,
      count,
      side,
      relation,
      hasSenior: Boolean(h.hasSenior),
      hasWheelchair: Boolean(h.hasWheelchair),
      hasChild: Boolean(h.hasChild),
      diet,
      avoidWith: typeof h.avoidWith === "string" ? h.avoidWith.trim() : undefined,
    });
  }

  return { households, questions, usedLlm: true };
}

export async function parseHinglishWithBedrock(text: string): Promise<HinglishParseResult> {
  const bedrock = getBedrockClient();
  if (!bedrock) {
    return {
      households: [],
      questions: [],
      usedLlm: false,
      warning:
        "Bedrock is not configured (check AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION, BEDROCK_MODEL_ID).",
    };
  }

  const systemPrompt = `You extract Indian wedding guest households from Hinglish text into strict JSON.
Return ONLY valid JSON matching:
{
  "households": [
    {
      "householdId": "P001",
      "label": "family or group name",
      "count": number | null,
      "side": "bride" | "groom" | "both",
      "relation": "family" | "friend" | "colleague" | "vip",
      "hasSenior": boolean,
      "hasWheelchair": boolean,
      "hasChild": boolean,
      "diet": "veg" | "nonveg" | "jain",
      "avoidWith": "optional name/id"
    }
  ],
  "questions": ["question if count or detail is missing"]
}
Rules:
- Never guess an unknown family/group size. Set "count": null and add a question in "questions" (e.g. "Chacha aur mama ki banti nahi" has unknown family sizes -> count: null).
- When two specific named individuals are listed (e.g. "nani aur unki behen", "bua ji aur unke pati"), count IS known: 2.
- If two people/families do not get along (e.g. "banti nahi", "alag rakhna", "separate"), set "avoidWith" to the other person/household label.
- Words like "nani", "dada", "dadi", "nana", "grandmother", "grandfather", "buzurg" mean hasSenior: true.
- Words like "wheelchair", "chair pe" mean hasWheelchair: true.
- Words like "bacche", "kids", "child" mean hasChild: true.`;

  const command = new ConverseCommand({
    modelId: bedrock.modelId,
    system: [{ text: systemPrompt }],
    messages: [{ role: "user", content: [{ text }] }],
    inferenceConfig: { maxTokens: 1024, temperature: 0 },
  });

  const response = await bedrock.client.send(command);
  const outputText =
    response.output?.message?.content?.map((c) => c.text ?? "").join("") ?? "";

  const jsonMatch = outputText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return {
      households: [],
      questions: ["Could not parse structured JSON from model response."],
      usedLlm: true,
      warning: "Model did not return valid JSON.",
    };
  }

  const parsed = validateParsedDraft(JSON.parse(jsonMatch[0]));
  if (!parsed) {
    return {
      households: [],
      questions: ["Model output failed schema validation."],
      usedLlm: true,
      warning: "Model output failed schema validation.",
    };
  }
  return parsed;
}

export async function explainWithBedrock(params: {
  householdId: string;
  reasonCodes: string[];
}): Promise<{ explanation: string; usedLlm: boolean }> {
  const fallback = explainPlacementFromTemplate(params.householdId, params.reasonCodes);
  const bedrock = getBedrockClient();
  if (!bedrock) {
    return { explanation: fallback, usedLlm: false };
  }

  try {
    const command = new ConverseCommand({
      modelId: bedrock.modelId,
      system: [
        {
          text: "Write one concise, plain-English sentence explaining why this wedding household was seated at this table using ONLY the provided reason codes. Do not invent any numbers or facts.",
        },
      ],
      messages: [
        {
          role: "user",
          content: [
            {
              text: `Household: ${params.householdId}. Reason codes: ${params.reasonCodes.join(", ")}`,
            },
          ],
        },
      ],
      inferenceConfig: { maxTokens: 100, temperature: 0.2 },
    });

    const response = await bedrock.client.send(command);
    const text =
      response.output?.message?.content?.map((c) => c.text ?? "").join("").trim() ?? "";
    if (!text) return { explanation: fallback, usedLlm: false };
    return { explanation: text, usedLlm: true };
  } catch {
    return { explanation: fallback, usedLlm: false };
  }
}
