#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { AplusBuilderStack } from '../lib/aplus-builder-stack';

const app = new cdk.App();
new AplusBuilderStack(app, 'AplusBuilderStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION ?? 'us-east-1'
  }
});
