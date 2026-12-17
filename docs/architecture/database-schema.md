# klyvora — Database Schema & Entity Relationship Diagram

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    users ||--o{ workspace_members : "belongs to"
    workspaces ||--o{ workspace_members : "has"
    workspaces ||--o{ contacts : "owns"
    workspaces ||--o{ segments : "owns"
    workspaces ||--o{ campaigns : "owns"
    workspaces ||--o{ email_templates : "owns"
    workspaces ||--o{ automation_flows : "owns"
    workspaces ||--o{ ecommerce_stores : "connects"
    workspaces ||--o{ provider_configurations : "configures"
    workspaces ||--o{ sending_domains : "verifies"
    workspaces ||--o{ queued_jobs : "queues"
    workspaces ||--o{ audit_logs : "records"

    contacts ||--o{ contact_tags : "tagged"
    contacts ||--o{ consent_records : "consents"
    contacts ||--o{ customer_events : "triggers"
    contacts ||--o{ ecommerce_orders : "places"
    contacts ||--o{ campaign_recipients : "receives"
    contacts ||--o{ automation_executions : "enters"

    campaigns ||--o{ campaign_recipients : "targets"
    campaigns ||--o{ email_delivery_logs : "logs"
    campaigns ||--o{ attribution_records : "attributes"

    automation_flows ||--o{ automation_nodes : "contains"
    automation_flows ||--o{ automation_executions : "runs"
    automation_executions ||--o{ automation_execution_steps : "tracks"

    ecommerce_stores ||--o{ ecommerce_products : "syncs"
    ecommerce_stores ||--o{ ecommerce_orders : "syncs"
    ecommerce_orders ||--o{ ecommerce_order_items : "contains"
    ecommerce_orders ||--o{ attribution_records : "attributed_to"
```

## 2. Multi-Tenancy & Isolation Rules

- Every tenant-owned table includes `workspaceId` with an index (`@@index([workspaceId])`).
- Uniqueness is tenant-scoped: e.g. `@@unique([workspaceId, emailNormalized])` on `contacts`, `@@unique([workspaceId, name])` on `tags`.
- All queries pass through workspace-scoped helpers that require an authenticated `workspaceId` verified against `workspace_members` or `agency_clients`.

## 3. Core Tables

1. **Identity & Tenancy**: `users`, `sessions`, `workspaces`, `workspace_members`, `agencies`, `agency_clients`, `api_keys`
2. **Audience & Compliance**: `contacts`, `tags`, `contact_tags`, `consent_records`, `suppression_records`, `segments`
3. **Email & Templates**: `email_templates`, `email_assets`, `sending_domains`, `provider_configurations`, `provider_events`
4. **Campaigns & Delivery**: `campaigns`, `campaign_recipients`, `email_delivery_logs`, `queued_jobs`
5. **Automation**: `automation_flows`, `automation_nodes`, `automation_executions`, `automation_execution_steps`
6. **Ecommerce & Analytics**: `ecommerce_stores`, `ecommerce_products`, `ecommerce_orders`, `ecommerce_order_items`, `customer_events`, `attribution_records`
7. **Platform & Governance**: `webhooks`, `audit_logs`, `subscriptions`, `usage_records`
