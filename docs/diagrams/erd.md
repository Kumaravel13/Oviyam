# Diagrams · collections

```mermaid
erDiagram
    USER ||--o| PHOTOGRAPHER : owns
    USER ||--o{ BOOKING : requests
    PHOTOGRAPHER ||--o{ BOOKING : receives
    BOOKING ||--o| ALBUMORDER : opens
    ALBUMORDER ||--o{ MEDIAASSET : proofs
    ALBUMORDER }o--|| USER : designer
    ALBUMORDER }o--|| USER : delivery
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ AUDITLOG : acts
    USER ||--o{ EMAILMESSAGE : receives
    PHOTOGRAPHER ||--o{ PROFILEUPDATEREQUEST : proposes

    USER {
        ObjectId _id
        string name
        string email UK
        string role
        string passwordHash
        boolean isActive
    }
    PHOTOGRAPHER {
        ObjectId _id
        ObjectId userId FK
        string slug UK
        string business
        string city
        array areas
        array categories
        number startingPrice
        object album
        string status
        array portfolio
        array packages
        object rating
    }
    BOOKING {
        ObjectId _id
        string code UK
        ObjectId customerId FK
        ObjectId photographerId FK
        string status
        date shootDate
        number amount
        string albumPreference
        string albumStage
        array timeline
    }
    ALBUMORDER {
        ObjectId _id
        string code UK
        ObjectId bookingId FK
        ObjectId customerId FK
        ObjectId photographerId FK
        ObjectId designerId FK
        ObjectId deliveryId FK
        string provider
        string stage
        array proofs
        array revisionNotes
        array stageHistory
        string trackingCode
        date receiptConfirmedAt
    }
    MEDIAASSET {
        ObjectId _id
        ObjectId ownerId FK
        string kind
        string visibility
        string url
        string publicId
        number size
    }
    PROFILEUPDATEREQUEST {
        ObjectId _id
        ObjectId photographerId FK
        object proposed
        array changedFields
        string status
        string reviewNote
    }
    AUDITLOG {
        ObjectId _id
        ObjectId actorId FK
        string action
        string entityType
        string entityId
        object diff
    }
```
