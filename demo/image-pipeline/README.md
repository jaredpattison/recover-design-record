# Primary demo fixture: asynchronous image pipeline

**Disclosure:** This is a staged architecture session created for the Build Week demo. The target repository evidence is genuine. The replay currently bundles synthesized rehearsal media and generated stills matching the script and board specification so inputs are inspectable and hash-covered; replace them with the final physical recording and extracted frames before submission.

## Recording setup

- Record landscape at 1080p with the full board continuously visible.
- Use two speakers: **Architect** and **Engineer**.
- Keep the recording under 4:30.
- Speak naturally while preserving the six bold lines below verbatim.
- End with the board unobstructed for at least five seconds.
- Photograph the final board after recording.
- Confirm participant recording consent before starting.

## Final board

Use large dark lettering, simple arrows, and these exact labels:

- Upload API
- Object Storage
- Managed Queue
- Sharp Worker
- Kafka, crossed out
- Retries?
- Retention?

```text
┌────────────┐   store original   ┌────────────────┐   enqueue   ┌───────────────┐   process   ┌──────────────┐
│ Upload API │ ─────────────────> │ Object Storage │ ──────────> │ Managed Queue │ ──────────> │ Sharp Worker │
└────────────┘                    └────────────────┘              └───────────────┘              └──────────────┘

Kafka  ✕  too much infrastructure                                                     Retries?   Retention?

Second metadata DB?  (proposal only)
```

## Session script

### 0:00–1:10 — current problem

Architect explains that image transformation currently delays the API response. Draw:

```text
Upload API -> Sharp -> response
```

Engineer asks whether transformation can happen after accepting the original upload. Architect adds Object Storage.

### 1:10–1:30 — rejected alternative

Architect: **“Kafka would work, but it is too much infrastructure for this volume.”**

Cross out Kafka. Continue discussing a managed queue without selecting the final relationship yet.

### 1:30–2:15 — multimodal decision

Add Managed Queue and Sharp Worker. At approximately 2:02:

1. Engineer points at the Sharp processor.
2. Engineer says: **“Move this behind the queue.”**
3. The board simultaneously shows Managed Queue and Sharp Worker.
4. Architect says: **“Agreed. Sharp runs in the worker after the managed queue.”**

The transcript supplies the action, the board identifies “this,” and the surrounding dialogue establishes Decision status.

### 2:15–3:05 — current-state assumption

Discuss how uploads land in object storage before work is enqueued.

Architect: **“Original uploads already live in Supabase object storage before processing.”**

Engineer: **“I thought Sharp was already running in a worker today.”**

Do not resolve this from memory. The plugin must check the repository later.

### 3:05–3:50 — proposal and unresolved questions

Engineer: **“Maybe we should add a second metadata database.”**

Do not accept that proposal. Leave it outside the primary path.

Architect: **“Retry ownership and variant retention still need decisions.”**

Write `Retries?` and `Retention?` beside the worker.

### 3:50–4:10 — close

Read the final path aloud without adding new decisions:

```text
Upload API -> Object Storage -> Managed Queue -> Sharp Worker
```

## Expected reconstruction

- Decision: move Sharp processing behind a managed queue.
- Rejected Alternative: Kafka, due to operational overhead at expected volume.
- Supported Assumption: original uploads already live in Supabase object storage.
- Contradicted Assumption: Sharp already runs outside the request path.
- Unresolved Questions: retry ownership and variant retention.
- Proposal: second metadata database; human excludes it at Semantic Approval.

## Expected repository assessment

Against `activenode/supabase-nextjs-image-api` commit `a3b818a98cf41ee0e8925ad4f3e4454c45dd7b02`:

- existing object-storage assumption: `supported`;
- future queue decision: `not-found`;
- Kafka rejection: `not-found`;
- current-worker assumption: `contradicted`;
- retry/retention question: `ambiguous` or `not-found`, depending on whether HTTP cache evidence is relevant.
