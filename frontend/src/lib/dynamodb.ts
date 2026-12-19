import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
} from "@aws-sdk/lib-dynamodb";
import { getAwsConfigStatus, getAwsCredentials } from "@/lib/aws-config";

export interface StoredEventRecord {
  eventId: string;
  version: number;
  venue: unknown;
  guests: unknown;
  rules: unknown;
  latestPlan: unknown;
  updatedAt: string;
}

function getDocClient(): { doc: DynamoDBDocumentClient; tableName: string } {
  const cfg = getAwsConfigStatus();
  if (!cfg.region) {
    throw new Error("AWS_REGION is not configured.");
  }
  const credentials = getAwsCredentials(cfg);
  const raw = new DynamoDBClient({
    region: cfg.region,
    ...(credentials ? { credentials } : {}),
  });
  const doc = DynamoDBDocumentClient.from(raw, {
    marshallOptions: { removeUndefinedValues: true },
  });
  return { doc, tableName: cfg.dynamoTable };
}

export async function getEventFromDynamo(
  eventId: string
): Promise<StoredEventRecord | null> {
  const { doc, tableName } = getDocClient();
  const res = await doc.send(
    new GetCommand({
      TableName: tableName,
      Key: { eventId },
    })
  );
  return (res.Item as StoredEventRecord | undefined) ?? null;
}

export async function createEventInDynamo(
  record: Omit<StoredEventRecord, "version" | "updatedAt">
): Promise<StoredEventRecord> {
  const { doc, tableName } = getDocClient();
  const item: StoredEventRecord = {
    ...record,
    version: 1,
    updatedAt: new Date().toISOString(),
  };
  await doc.send(
    new PutCommand({
      TableName: tableName,
      Item: item,
      ConditionExpression: "attribute_not_exists(eventId)",
    })
  );
  return item;
}

export async function saveEventInDynamo(params: {
  eventId: string;
  expectedVersion: number;
  venue: unknown;
  guests: unknown;
  rules: unknown;
  latestPlan: unknown;
}): Promise<StoredEventRecord> {
  const { doc, tableName } = getDocClient();
  const nextItem: StoredEventRecord = {
    eventId: params.eventId,
    version: params.expectedVersion + 1,
    venue: params.venue,
    guests: params.guests,
    rules: params.rules,
    latestPlan: params.latestPlan,
    updatedAt: new Date().toISOString(),
  };

  await doc.send(
    new PutCommand({
      TableName: tableName,
      Item: nextItem,
      ConditionExpression: "version = :expectedVersion",
      ExpressionAttributeValues: {
        ":expectedVersion": params.expectedVersion,
      },
    })
  );

  return nextItem;
}
