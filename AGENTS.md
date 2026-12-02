# Publication workflow

The user requires every production release to be saved to GitHub. Commit the exact release files and confirm a successful push before declaring publication complete. If GitHub is unavailable, report the pending push explicitly. Do not claim local commits are on GitHub.

The live Cloudflare application is in `recovered-live/`; the historical TypeScript build does not reproduce it. Preserve the live assets and worker when editing. Never commit credentials, customer data, `.wrangler` caches or WhatsApp session directories.

The WhatsApp integration in `services/whatsapp` is a test service requiring a persistent server. Its secrets must stay server-side. Do not claim pairing or delivery has been tested without a real user-authorized test number.

# Required release verification

For every created or changed feature, run the relevant functional, permission/isolation and regression checks before pushing. Fix failures rather than suppressing the checks. After pushing, wait for the current commit's complete GitHub security workflow to succeed, then verify the deployed routes and affected service health before declaring the work finished. Do not use real customer messages as tests without explicit authorization. Preserve security alerts and audit logs; distinguish recovered transient service interruptions from persistent incidents.
