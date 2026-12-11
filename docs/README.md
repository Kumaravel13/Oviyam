# Oviyam · document pack

Ten documents covering the product, the build and the pilot. Each opens with a Tamil
summary (தமிழ்ச் சுருக்கம்) so the same pack works for the team and for studio partners.

| # | Document | Read it when |
| --- | --- | --- |
| 01 | [Product brief](01-product-brief.md) | You need the problem, audience, pilot scope and success signals |
| 02 | [Product requirements](02-prd.md) | You are checking what exists per role, and the acceptance criteria |
| 03 | [Architecture](03-architecture.md) | You are changing infrastructure, auth, media or mail |
| 04 | [Data model](04-data-model.md) | You are touching a schema, an index or a serializer |
| 05 | [API reference](05-api-reference.md) | You are calling or extending the API |
| 06 | [Workflows and rules](06-workflow-rules.md) | You are changing a stage, a transition or a permission |
| 07 | [Design system](07-design-system.md) | You are adding a screen or a component |
| 08 | [Operations runbook](08-operations-runbook.md) | You are setting up, seeding, deploying or debugging |
| 09 | [QA and test plan](09-qa-plan.md) | You are shipping a change |
| 10 | [Pilot rollout and roadmap](10-pilot-roadmap.md) | You are planning the next phase |
| — | [Diagrams](diagrams/lifecycles.md) · [Collection map](diagrams/erd.md) | You want the picture instead of the table |

## The five things worth memorising

1. Nothing is public until an admin verifies it.
2. Printing never starts before the customer approves the proof.
3. "Delivered" and "receipt confirmed" are different facts; only the customer closes the loop.
4. Every consequential action writes an audit entry and a notification.
5. `shared/src/state-machines.ts` is the law; the UI only reflects it.
