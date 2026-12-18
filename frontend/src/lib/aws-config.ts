export interface AwsConfigStatus {
  ok: boolean;
  region: string | undefined;
  profile: string | undefined;
  bedrockModelId: string | undefined;
  dynamoTable: string;
  missing: string[];
}

let checkedOnce = false;

export function getAwsConfigStatus(): AwsConfigStatus {
  const region = process.env.AWS_REGION?.trim() || undefined;
  const profile = process.env.AWS_PROFILE?.trim() || undefined;
  const bedrockModelId = process.env.BEDROCK_MODEL_ID?.trim() || undefined;
  const dynamoTable = process.env.DYNAMODB_TABLE_NAME?.trim() || "aasan-events";

  const missing: string[] = [];
  if (!region) missing.push("AWS_REGION");
  if (!profile) missing.push("AWS_PROFILE");
  if (!bedrockModelId) missing.push("BEDROCK_MODEL_ID");

  if (!checkedOnce) {
    checkedOnce = true;
    if (missing.length > 0) {
      console.error(
        `[Aasan AWS Config] Missing environment variable(s): ${missing.join(
          ", "
        )}. Set them in .env.local (e.g. AWS_PROFILE=aws, AWS_REGION=ap-south-1, BEDROCK_MODEL_ID=...).`
      );
    }
  }

  return {
    ok: missing.length === 0,
    region,
    profile,
    bedrockModelId,
    dynamoTable,
    missing,
  };
}
