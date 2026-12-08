# Stream Shield — deployment and security scope

## Added in this change
- A non-blocking Stream Shield panel starts automatically when the page loads.
- Browser online/offline events and same-origin reachability checks detect when the device reports connectivity but the wallet site cannot be reached.
- Automatic retry uses bounded exponential backoff (up to 30 seconds), with faster checks after reconnect, supported network-type changes, or returning to the page.
- Where supported by the browser, the panel displays the current network type/effective connection (Wi-Fi, cellular, 4G, etc.).
- The warning tells users not to retry pending financial actions until the transaction result is checked.
- HTTPS status is displayed.
- Cloudflare Pages response headers add baseline browser security headers.

## Network handoff limitation
The browser can observe connectivity and retry requests over whichever connection the operating system currently provides. Android/iOS and the device/network settings control Wi-Fi-to-mobile-data handoff. A web page cannot force that switch, keep a carrier signal alive, or guarantee uninterrupted internet access. Browser support for reporting the exact network type varies.

## Important limitations of the current repository
This repository is a static demo page. It contains no authenticated wallet API, payment backend, server-side login telemetry, file upload pipeline, malware scanner, transaction ledger, webhook processor, or security event store. Therefore this front-end cannot truthfully detect:
- attempted account takeovers or credential stuffing;
- customer/owner data exfiltration or database access;
- malicious files or malware;
- DDoS, network intrusion, or attacks against an origin server;
- fraudulent or duplicated financial transactions.

The panel labels these controls as not yet active rather than claiming protection that is not present.

## Required production integrations
1. Configure Cloudflare zone protections for the production hostname(s): managed WAF rules, DDoS protection, rate limiting for authentication and sensitive endpoints, bot controls where available, TLS/Always Use HTTPS, and security event alerts. Verify the actual zone and plan before enabling rules.
2. Add authenticated server-side APIs. Never put API keys, payment secrets, OTP secrets, or privileged credentials in browser JavaScript.
3. Store security events server-side with restricted access and alerting. Monitor repeated failed logins, new-device sessions, password/OTP abuse, privilege changes, unusual withdrawals/top-ups, and administrative actions for both customers and wallet owner.
4. Implement transaction idempotency keys, server-side transaction states, signed provider webhooks, reconciliation, and safe retry rules. A reconnect must never create a second charge.
5. For file uploads, quarantine first and scan server-side with a maintained malware scanner (for example ClamAV in a suitable server/container environment); reject or hold unknown files until scan results are available.
6. Add incident response: revoke sessions, rate-limit or temporarily lock affected accounts, notify the affected user through verified channels, and preserve audit logs.

Do not display these server-side protections as active until each integration is configured and tested. This release does not turn the demo balance or demo service tiles into real financial services.
