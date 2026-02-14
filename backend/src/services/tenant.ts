export const getTenantIdFromEvent = (event: any): string => {
  const claims = event?.identity?.claims ?? {};
  return claims['custom:tenant_id'] || claims['tenant_id'] || 'demo-tenant';
};
