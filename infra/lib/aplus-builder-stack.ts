import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as appsync from 'aws-cdk-lib/aws-appsync';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as stepfunctions from 'aws-cdk-lib/aws-stepfunctions';
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as opensearchserverless from 'aws-cdk-lib/aws-opensearchserverless';

export class AplusBuilderStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const key = new kms.Key(this, 'DataKey', {
      enableKeyRotation: true,
      alias: 'alias/aplus-builder-data'
    });

    const userPool = new cognito.UserPool(this, 'UserPool', {
      selfSignUpEnabled: false,
      signInAliases: { email: true },
      standardAttributes: { email: { required: true, mutable: false } }
    });

    const groups = ['sales', 'engineering', 'content_manager', 'admin'];
    groups.forEach((group) => {
      new cognito.CfnUserPoolGroup(this, `${group}Group`, {
        groupName: group,
        userPoolId: userPool.userPoolId
      });
    });

    const userPoolClient = new cognito.UserPoolClient(this, 'UserPoolClient', {
      userPool,
      authFlows: { userSrp: true, userPassword: true },
      preventUserExistenceErrors: true
    });

    const uploadBucket = new s3.Bucket(this, 'UploadsBucket', {
      encryption: s3.BucketEncryption.KMS,
      encryptionKey: key,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      versioned: true
    });

    const exportBucket = new s3.Bucket(this, 'ExportsBucket', {
      encryption: s3.BucketEncryption.KMS,
      encryptionKey: key,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      versioned: true
    });

    const table = new dynamodb.Table(this, 'CoreTable', {
      partitionKey: { name: 'pk', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'sk', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      encryption: dynamodb.TableEncryption.CUSTOMER_MANAGED,
      encryptionKey: key,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true }
    });

    table.addGlobalSecondaryIndex({
      indexName: 'GSI1',
      partitionKey: { name: 'gsi1pk', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'gsi1sk', type: dynamodb.AttributeType.STRING }
    });

    table.addGlobalSecondaryIndex({
      indexName: 'GSI2',
      partitionKey: { name: 'gsi2pk', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'gsi2sk', type: dynamodb.AttributeType.STRING }
    });

    const apiLambda = new lambda.Function(this, 'ApiHandler', {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline(`exports.handler = async (event) => ({ statusCode: 200, body: JSON.stringify(event) });`),
      environment: {
        TABLE_NAME: table.tableName,
        UPLOAD_BUCKET: uploadBucket.bucketName,
        EXPORT_BUCKET: exportBucket.bucketName
      }
    });

    table.grantReadWriteData(apiLambda);
    uploadBucket.grantReadWrite(apiLambda);
    exportBucket.grantReadWrite(apiLambda);
    key.grantEncryptDecrypt(apiLambda);

    apiLambda.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['bedrock:InvokeModel', 'bedrock:InvokeModelWithResponseStream'],
        resources: ['*']
      })
    );

    const graphqlApi = new appsync.GraphqlApi(this, 'GraphqlApi', {
      name: 'aplus-builder-api',
      schema: appsync.SchemaFile.fromAsset('../backend/graphql/schema.graphql'),
      authorizationConfig: {
        defaultAuthorization: {
          authorizationType: appsync.AuthorizationType.USER_POOL,
          userPoolConfig: { userPool }
        }
      },
      xrayEnabled: true
    });

    const ds = graphqlApi.addLambdaDataSource('LambdaDS', apiLambda);
    ['listProducts', 'getProduct', 'createProduct', 'startIngestionJob'].forEach((fieldName) => {
      ds.createResolver(`${fieldName}Resolver`, {
        typeName: fieldName === 'startIngestionJob' || fieldName === 'createProduct' ? 'Mutation' : 'Query',
        fieldName
      });
    });

    const jobLambda = new lambda.Function(this, 'JobStepHandler', {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromInline('exports.handler = async (event) => ({ ...event, ok: true });')
    });

    const definition = new tasks.LambdaInvoke(this, 'TagAssets', {
      lambdaFunction: jobLambda,
      outputPath: '$.Payload'
    })
      .next(new tasks.LambdaInvoke(this, 'NormalizeSpecs', {
        lambdaFunction: jobLambda,
        outputPath: '$.Payload'
      }))
      .next(new tasks.LambdaInvoke(this, 'EmbedRecords', {
        lambdaFunction: jobLambda,
        outputPath: '$.Payload'
      }));

    new stepfunctions.StateMachine(this, 'IngestionStateMachine', {
      definitionBody: stepfunctions.DefinitionBody.fromChainable(definition)
    });

    new opensearchserverless.CfnCollection(this, 'VectorCollection', {
      name: 'aplus-vectors',
      type: 'VECTORSEARCH'
    });

    new cdk.CfnOutput(this, 'GraphqlEndpoint', { value: graphqlApi.graphqlUrl });
    new cdk.CfnOutput(this, 'UserPoolId', { value: userPool.userPoolId });
    new cdk.CfnOutput(this, 'UserPoolClientId', { value: userPoolClient.userPoolClientId });
    new cdk.CfnOutput(this, 'UploadsBucketName', { value: uploadBucket.bucketName });
    new cdk.CfnOutput(this, 'ExportsBucketName', { value: exportBucket.bucketName });
    new cdk.CfnOutput(this, 'TableName', { value: table.tableName });
  }
}
