# Data Model (single-table DynamoDB)

- Product: `pk=TENANT#<tenant>#PRODUCT#<id>`, `sk=PRODUCT`
- Asset: `pk=TENANT#<tenant>#PRODUCT#<id>`, `sk=ASSET#<asset_id>`
- Spec: `pk=TENANT#<tenant>#PRODUCT#<id>`, `sk=SPEC#<spec_key>`
- Draft: `pk=TENANT#<tenant>#PRODUCT#<id>`, `sk=DRAFT#<draft_id>#V#<version>`
- Job: `pk=TENANT#<tenant>`, `sk=JOB#<job_id>`

GSI1: Product listing per tenant.  
GSI2: Product-related job listing and latest draft lookup.
