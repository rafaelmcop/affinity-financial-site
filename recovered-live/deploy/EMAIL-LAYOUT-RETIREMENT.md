# Email reader routing

The main portal owns the current email workspace and its authentication. The obsolete `affinity-agent-email-layout` Worker was still bound to both `/agentes/email*` host routes. Its HTML rewrite hid all new direct-child reader divs with `display:none!important` and removed reader action buttons. The authenticated Safari inspector confirmed this rule as the winning style; standalone asset tests missed the extra routing layer.

After the current commit's security workflow passes, run `node recovered-live/deploy/retire-email-layout.mjs --apply` using the existing Wrangler login. The default is a read-only plan. It checks both authenticated main catch-all routes, refuses unexpected replacement Workers, saves the exact two old routes to a private temporary backup, and removes only those obsolete bindings. The historical Worker version remains available for rollback without serving traffic. No application assets or credentials change.

Verify the authenticated mailbox in a real browser, switching between already-read messages and confirming subject, body and actions. Do not send or delete real messages. Check that unauthenticated visits still reach login, and that neither email host route injects `affinity-email-viewport-fix` or `hideDetailDuplicates`.
