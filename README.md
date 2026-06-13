# Application Form

Full-stack website for collecting automation application requests.

## Run Locally

```bash
npm start
```

Then open:

```text
http://127.0.0.1:8787
```

## Features

- Application form with company name, contact, email, industry/sector, and automation requirements
- Server-side validation
- JSON-backed local storage in `data/submissions.json`
- Submissions review page at `/submissions.html`
- Payments page scaffold at `/payments.html`

## Payment Setup Needed

To connect real payments, provide:

- Payment provider
- Currency and pricing
- One-time or subscription model
- Business billing details
- Test API keys
- Success and cancel page requirements
- Webhook/storage requirements
