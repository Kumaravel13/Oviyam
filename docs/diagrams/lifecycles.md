# Diagrams · lifecycles

Source of truth: `shared/src/state-machines.ts`. If a diagram and the code disagree,
the code wins and the diagram is a bug.

## Booking

```mermaid
stateDiagram-v2
    [*] --> requested
    requested --> accepted: photographer accepts
    requested --> declined: photographer declines
    requested --> cancelled: customer cancels
    accepted --> scheduled: photographer schedules
    accepted --> cancelled: customer cancels
    scheduled --> shoot_completed: photographer completes
    shoot_completed --> [*]
    declined --> [*]
    cancelled --> [*]
```

## Album · Oviyam-managed

```mermaid
stateDiagram-v2
    [*] --> collecting
    collecting --> design_assigned: admin assigns designer
    design_assigned --> proof_ready: designer submits proof
    proof_ready --> revision: customer requests changes
    revision --> proof_ready: designer resubmits
    proof_ready --> approved: customer approves
    approved --> printing: admin sends to print
    printing --> quality_check: admin passes QC
    quality_check --> shipping: delivery hands over
    shipping --> delivered: delivery marks delivered
    delivered --> receipt_confirmed: customer confirms receipt
    receipt_confirmed --> [*]
```

## Album · studio-made

```mermaid
stateDiagram-v2
    [*] --> requested
    requested --> accepted: studio accepts
    accepted --> designing: studio starts design
    designing --> design_ready: studio sends proof
    design_ready --> revision: customer requests changes
    revision --> design_ready: studio resubmits
    design_ready --> approved_for_printing: customer approves
    approved_for_printing --> printing: studio sends to print
    printing --> print_received: studio receives prints
    print_received --> final_output: studio finishes the album
    final_output --> delivered: studio hands over
    delivered --> receipt_confirmed: customer confirms receipt
    receipt_confirmed --> [*]
```
