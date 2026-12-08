# Communication menu badges

Email badges, pending counts and dashboard totals now use the same owner-scoped professional INBOX definition as the reader: received, unread, not deleted, no custom folder. Client history is not counted as current inbox mail. The menu updates every 15 seconds while visible and receives immediate email read/delete events. Zero or unavailable counters are hidden.

WhatsApp counts are taken only from a ready connection's unread directory fields, excluding archived chats and non-chat identities. Offline retained-message totals are never treated as unread. Portal read markers store only message IDs and timestamps, scoped by owner and chat. When a chat has been opened in the visible portal and scrolled to the latest messages, later counts exclude those IDs; same-second arrivals remain distinguishable. No send or native WhatsApp read-receipt action is required. Separate assistant/team WhatsApp channels retain their existing permission and notification flows.

The explicit tRPC query allowlist includes the new routing settings reads and communication counts. Writes remain POST-only, same-origin JSON, with active-account/feature/owner checks. Verify read endpoints return authentication errors rather than 405 when unauthenticated.
