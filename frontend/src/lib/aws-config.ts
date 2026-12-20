export interface AwsConfigStatus {
  ok: boolean;
  region: string | undefined;
  accessKeyId: string | undefined;
  secretAccessKey: string | undefined;
  bedrockModelId: string | undefined;
  dynamoTable: string;
  missing: string[];
}

export function getAwsCredentials(
  cfg: AwsConfigStatus
): { accessKeyId: string; secretAccessKey: string } | undefined {
  if (cfg.accessKeyId && cfg.secretAccessKey) {
    return {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    };
  }
  return undefined;
}

let checkedOnce = false;

export function getAwsConfigStatus(): AwsConfigStatus {
  const region = process.env.AWS_REGION?.trim() || undefined;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID?.trim() || undefined;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY?.trim() || undefined;
  const bedrockModelId = process.env.BEDROCK_MODEL_ID?.trim() || undefined;
  const dynamoTable = process.env.DYNAMODB_TABLE_NAME?.trim() || "aasan-events";

  const missing: string[] = [];
  if (!region) missing.push("AWS_REGION");
  if (!accessKeyId) missing.push("AWS_ACCESS_KEY_ID");
  if (!secretAccessKey) missing.push("AWS_SECRET_ACCESS_KEY");
  if (!bedrockModelId) missing.push("BEDROCK_MODEL_ID");

  if (!checkedOnce) {
    checkedOnce = true;
    if (missing.length > 0) {
      console.error(
        `[Samaroh AWS Config] Missing environment variable(s): ${missing.join(
          ", "
        )}. Set them in .env (e.g. AWS_ACCESS_KEY_ID=..., AWS_SECRET_ACCESS_KEY=..., AWS_REGION=ap-south-1, BEDROCK_MODEL_ID=...).`
      );
    }
  }

  return {
    ok: missing.length === 0,
    region,
    accessKeyId,
    secretAccessKey,
    bedrockModelId,
    dynamoTable,
    missing,
  };
}
