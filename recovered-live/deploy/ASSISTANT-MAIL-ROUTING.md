# Assistant mail routing and WhatsApp attachment drafts

The Assistants section exposes a recipient matrix for returned payments, exams, documents/signatures, underwriting and information requests. The authenticated agent configures only active linked assistants with a ready mailbox. Rules are owner-scoped; assistants cannot modify them. Revoked links and disabled mailboxes stop access and delivery. Payment defaults preserve existing task permissions until an explicit configuration overrides them. Empty selections disable forwarding. Access codes retain their separate permission checks.

Copies are delivered idempotently into the selected assistant's portal mailbox. Existing returned-payment backfill also observes the selected payment recipients. Other categories apply when incoming professional email is imported. Configurations do not expand general client/task access.

WhatsApp now shows filename, size, preparation progress, media preview, readiness and upload/receipt status. Removal cancels preparation and invalidates late callbacks. Upload starts only when the user sends; the indeterminate sending state does not claim a fake percentage. The file remains attached after a failed send. Existing receipt IDs and duplicate-send protection remain in place.

Release the exact GitHub-tested commit to both wrangler-main.jsonc (new public module and routing backend) and wrangler-portal.jsonc (the independently bound WhatsApp renderer). Deploy the main Worker first. Verify unauthenticated routes remain protected; use only synthetic WhatsApp recipients in functional tests.

Email settings separately configure external forwarding recipients by category. External delivery includes original sender context and attachments, rejects self-address loops and previously blocked insurer domains, and uses one delivery claim per source/recipient. Lost receipts require review instead of automatic duplicate sending. Authentication codes are excluded.
