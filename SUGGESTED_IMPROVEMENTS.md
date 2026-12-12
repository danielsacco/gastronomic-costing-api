# Suggested Improvements

Use this document to record proposed improvements for the API. Add one entry
per suggestion and update its status as work progresses.

| ID | Area | Suggested improvement | Expected benefit | Priority | Status |
| --- | --- | --- | --- | --- | --- |
| IMP-001 | Ingredient prices / units | Expose the units compatible with an ingredient's original package unit, and reject new price entries with an incompatible unit. | Prevent invalid price history that cannot be converted for recipe costing; keep the API authoritative even for non-UI clients. | High | Proposed |
| IMP-002 | User profile | Provide authenticated endpoints and persistence for user-editable profile data such as a profile photo and phone number. | Let users maintain profile details independently of their identity-provider credentials and make them available to clients. | Medium | Proposed |
| IMP-003 | Business access / authorization | Define and enforce a user-level permission to create/manage businesses, and expose that capability to clients separately from per-business membership roles. | Keep business-creation authorization consistent between the API and clients, and let clients show only permitted actions. | Medium | Proposed |

## Status and priority

- **Status:** Proposed, Planned, In progress, Completed, or Deferred.
- **Priority:** Low, Medium, or High.

## Evaluation notes

- **IMP-001:** The price-entry DTO currently accepts every supported measurement
  unit, while unit conversion rejects mass-to-volume conversions. Use the
  ingredient's initial package unit as the compatibility anchor. A compatible
  units endpoint can let clients filter choices, but the API must also enforce
  compatibility when recording a price.
- **IMP-003:** The current business-creation endpoint is available to any
  authenticated user. Business responses include a membership role but no
  separate user-level business-management capability. Define and enforce that
  policy before clients use it to gate business-creation controls.
