# iCloud inbox reconciliation

The IMAP sync now inventories all INBOX UIDs and their Message-ID/FLAGS headers using BODY.PEEK, then repeats the UID search to reject changing or incomplete snapshots. The recent-mail import window is not used as evidence of deletion. Message-ID matches handle UID changes without associating unrelated messages.

Only received, provider-backed messages in this owner's main inbox are reconciled. Missing messages are soft-deleted from the portal inbox, retaining their bodies, attachments and client history. A small `mailboxProviderAbsences` table records the reversible transition. Messages returned to the provider inbox can recover their local presence and UID. Manually deleted portal messages, sent items, custom folders and other accounts are excluded. Provider Seen flags mark matching messages read locally. No provider write commands are issued by reconciliation.

The Graph IMAP compatibility adapter uses a limited date/page search and is explicitly excluded from this complete-inventory algorithm. IMAP snapshots over 10,000 messages, failed commands, missing headers and changing UID sets abort reconciliation without removing messages.

The existing scheduled mailbox sync and manual refresh both run reconciliation. The mailbox refresh removes a selected message that no longer exists in the current folder and opens the next one, without a full page reload.

The existing every-minute cron now runs email synchronization; the previous offset five-minute job no longer runs a second email sync. The mailbox UI refreshes every 60 seconds. Other maintenance schedules retain their existing intervals.
