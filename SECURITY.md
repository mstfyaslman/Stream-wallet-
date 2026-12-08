# Security Policy

## Reporting a vulnerability

Please do not publish exploitable details, customer information, credentials, payment data, or personal data in a public issue.

Use GitHub's **Report a vulnerability** / private vulnerability reporting feature for this repository when it is enabled. If that option is unavailable, contact the repository owner privately before sharing technical details.

Include:
- A concise description and affected file or feature.
- Reproduction steps using test accounts and non-production data only.
- The potential impact and any suggested mitigation.

## Safe handling

- Never commit API keys, access tokens, passwords, private keys, payment credentials, or real customer records.
- Revoke and rotate any credential that may have been exposed; deleting it from the latest commit does not remove it from Git history.
- Keep payment-provider secrets on a trusted server-side environment, never in browser JavaScript.
- Do not treat a browser redirect, iframe message, or client-side success flag as proof of a settled payment. Verify payment status server-side with the provider and an authenticated webhook.
- Do not change customer balances based solely on AI output or an unverified event. Use an immutable transaction ledger, idempotency, reconciliation, and human review for exceptional cases.

## Scope and limitations

The CodeQL workflow in this repository is a source-code analysis aid. It is not antivirus software, a runtime intrusion detection system, a payment fraud engine, a penetration test, or a guarantee that the application is secure. Security alerts must be triaged and verified. No regulated wallet or payment service should be represented as operational or approved until the required provider integrations, testing, and regulatory approvals are complete.
