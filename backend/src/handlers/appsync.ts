import { AppSyncResolverEvent } from 'aws-lambda';
import { PutCommand, QueryCommand, GetCommand } from '@aws-sdk/lib-dynamodb';
import { randomUUID } from 'node:crypto';
import { ddb, TABLE_NAME } from '../services/dynamo';
import { getTenantIdFromEvent } from '../services/tenant';

type CreateProductArgs = {
  input: {
    title: string;
    marketplace: string;
    language: string;
  };
};

const now = () => new Date().toISOString();

const productPk = (tenantId: string, productId: string) => `TENANT#${tenantId}#PRODUCT#${productId}`;

async function listProducts(tenantId: string, limit: number) {
  const out = await ddb.send(new QueryCommand({
    TableName: TABLE_NAME,
    IndexName: 'GSI1',
    KeyConditionExpression: 'gsi1pk = :pk',
    ExpressionAttributeValues: {
      ':pk': `TENANT#${tenantId}#PRODUCTS`
    },
    Limit: limit
  }));

  return (out.Items ?? []).map((item) => item.data);
}

async function getProduct(tenantId: string, productId: string) {
  const out = await ddb.send(new GetCommand({
    TableName: TABLE_NAME,
    Key: {
      pk: productPk(tenantId, productId),
      sk: 'PRODUCT'
    }
  }));

  return out.Item?.data ?? null;
}

async function createProduct(tenantId: string, args: CreateProductArgs) {
  const productId = randomUUID();
  const created = now();
  const data = {
    tenant_id: tenantId,
    product_id: productId,
    title: args.input.title,
    marketplace: args.input.marketplace,
    language: args.input.language,
    created_at: created
  };

  await ddb.send(new PutCommand({
    TableName: TABLE_NAME,
    Item: {
      pk: productPk(tenantId, productId),
      sk: 'PRODUCT',
      gsi1pk: `TENANT#${tenantId}#PRODUCTS`,
      gsi1sk: `CREATED#${created}#PRODUCT#${productId}`,
      data
    }
  }));

  return data;
}

async function startIngestionJob(tenantId: string, productId: string) {
  const jobId = randomUUID();
  const created = now();
  const job = {
    tenant_id: tenantId,
    job_id: jobId,
    product_id: productId,
    job_type: 'INGESTION',
    status: 'QUEUED',
    created_at: created
  };

  await ddb.send(new PutCommand({
    TableName: TABLE_NAME,
    Item: {
      pk: `TENANT#${tenantId}`,
      sk: `JOB#${jobId}`,
      gsi2pk: `TENANT#${tenantId}#PRODUCT#${productId}`,
      gsi2sk: `JOB#${created}#${jobId}`,
      data: job
    }
  }));

  return job;
}

export const handler = async (event: AppSyncResolverEvent<any>) => {
  const tenantId = getTenantIdFromEvent(event);

  switch (event.info.fieldName) {
    case 'listProducts':
      return listProducts(tenantId, event.arguments.limit ?? 20);
    case 'getProduct':
      return getProduct(tenantId, event.arguments.productId);
    case 'createProduct':
      return createProduct(tenantId, event.arguments as CreateProductArgs);
    case 'startIngestionJob':
      return startIngestionJob(tenantId, event.arguments.productId);
    default:
      throw new Error(`Unsupported field ${event.info.fieldName}`);
  }
};
