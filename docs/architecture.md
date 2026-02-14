# Architecture

```mermaid
flowchart LR
  user[Sales / Engineering / Content Manager] --> amplify[Amplify Hosting Next.js]
  amplify --> cognito[Cognito User Pool]
  amplify --> appsync[AppSync GraphQL]
  appsync --> lambda[Lambda Resolvers]
  lambda --> ddb[DynamoDB CoreTable]
  lambda --> s3[S3 Uploads/Exports]
  lambda --> bedrock[Amazon Bedrock Claude + Embeddings]
  lambda --> oss[OpenSearch Serverless Vector Collection]
  lambda --> sfn[Step Functions Ingestion]
  sfn --> tagger[Asset Tagger]
  sfn --> normalizer[Spec Normalizer]
  sfn --> embedder[Embedder]
```

AppSync was chosen to support real-time, collaborative editor updates and predictable GraphQL contracts for draft-document versioning.
