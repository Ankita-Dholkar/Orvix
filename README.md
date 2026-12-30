# Orvix

Orvix is an AI assistant and automation platform. Chat with an AI, create custom agents, connect supported services, and approve sensitive actions before they run.

## Features

- Google sign-in with Firebase Authentication
- General AI chat and custom agents with conversation history
- Gmail and Google Calendar integrations
- Instagram image publishing with an approval step (currently through one shared account)
- Image analysis with Gemini
- Credit balances and one-time credit purchases through Razorpay

## Tech stack

| Area | Technologies |
| --- | --- |
| Frontend | React 19, Vite, React Router, Redux Toolkit, Tailwind CSS |
| Backend | Node.js, Express 5, Mongoose, MongoDB |
| AI workflows | LangChain, LangGraph, Groq, MCP |
| Authentication | Firebase Authentication, Firebase Admin |
| Payments | Razorpay |

## Architecture

```text
frontend/  React single-page application (Vite)
backend/   Express API, MongoDB models, LangGraph workflows, MCP server
```

- The frontend calls the API using credentialed HTTP requests.
- Firebase verifies sign-in, and the API issues an HTTP-only JWT session cookie.
- MongoDB stores users, agents, integrations, payments, and LangGraph conversation checkpoints.
- The backend starts an MCP server that exposes the agent integrations.

## Getting started

### Prerequisites

- Node.js 24.12.0 or newer, with npm
- MongoDB
- A Firebase project with Google sign-in enabled
- A Groq API key
- Razorpay test credentials (required for the backend to start)

Optional features need their own credentials. See [Integrations](#integrations).

### 1. Configure the frontend

Copy `frontend/.env.example` to `frontend/.env.local`, then:

- Set the Firebase web API key.
- Make sure the project settings in `frontend/src/firebase.js` belong to the same Firebase project as the API key and the backend service account.
- Add `localhost` to Firebase Authentication's authorized domains.
- Set `VITE_SERVER_URL` to the backend origin, without an `/api` suffix.

> **Warning:** All `VITE_` values are included in browser code. Never put server secrets in the frontend environment.

### 2. Configure the backend

Copy `backend/.env.example` to `backend/.env` and set:

| Variable | Notes |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Long, random value |
| `AUTOMATE_MCP_SECRET` | Long, random value, different from `JWT_SECRET` |
| `GROQ_API_KEY` | Groq API key |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Use test credentials for development |
| `ENCRYPTION_KEY` | 64 hexadecimal characters, used to encrypt provider tokens |
| `PORT` | `8000` matches the frontend default |
| `CLIENT_URL` | Browser origin, typically `http://localhost:5173` |
| `FRONTEND_URL` | Frontend origin, typically `http://localhost:5173` |

Generate an encryption key with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Keep `ENCRYPTION_KEY` stable. Changing it makes stored integration tokens unreadable.

Firebase Admin uses `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` from the backend environment. Set these in `backend/.env` locally and in your hosting provider's environment/secret settings after deployment. Store line breaks in `FIREBASE_PRIVATE_KEY` as escaped `\n` sequences. `FIREBASE_PRIVATE_KEY_ID` is included as key metadata but is not required to initialize Firebase. The backend no longer needs `backend/serviceAccountKey.json`; keep the local file ignored and do not commit it.

The project ID, service-account email, and key ID identify the Firebase service account; the private key is the sensitive signing credential. Never commit or expose the private key.

### 3. Install and run

Open two terminals at the repository root.

```bash
# Terminal 1: backend
cd backend
npm ci
npm run dev
```

```bash
# Terminal 2: frontend
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173` and sign in with Google. The session endpoint is `http://localhost:8000/api/auth/session`.

## Integrations

### Gmail and Google Calendar

1. Enable the Gmail and Google Calendar APIs in Google Cloud.
2. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI`.
3. Register the same redirect URI in Google Cloud. For local development:

```text
http://localhost:8000/api/integrations/google/callback
```

### Image upload and analysis

- Set `VITE_CLOUDINARY_CLOUD_NAME` and `VITE_CLOUDINARY_UPLOAD_PRESET` for browser uploads.
- Set `GOOGLE_API_KEY` on the backend for Gemini image analysis.

The browser uploads images to Cloudinary and sends the public URL to the API.

### Instagram

Configure the Instagram app and redirect URI with the `INSTAGRAM_*` variables in `backend/.env.example`.

> **Warning:** Publishing uses a single configured `INSTAGRAM_ACCOUNT_ID` and `INSTAGRAM_ACCESS_TOKEN`, not each user's own account. This is not per-user OAuth. Use a dedicated test account.

## Credits

New accounts receive 100 credits.

| Action | Cost |
| --- | --- |
| General chat | 5 credits |
| Agent reply or approval draft | 10 credits |
| Rejection | No additional charge |
| Confirmed external action | 5 additional credits, 15 total |

| Plan | Credits added | Price |
| --- | --- | --- |
| Pro | 500 | ₹299 |
| Team | 2,000 | ₹799 |

## Routes

| Path | Purpose |
| --- | --- |
| `/` | Chat with the assistant or a selected agent |
| `/login` | Sign in |
| `/agents` | List and manage agents |
| `/agents/new` | Create an agent |
| `/integrations` | Connect or disconnect integrations |
| `/pricing` | Purchase credits |

API route groups: `/api/auth`, `/api/agents`, `/api/chat`, `/api/agent-chat`, `/api/integrations`, `/api/payment`.

## Scripts

| Directory | Command | Purpose |
| --- | --- | --- |
| `frontend/` | `npm run dev` | Start the Vite development server |
| `frontend/` | `npm run build` | Build into `frontend/dist` |
| `frontend/` | `npm run preview` | Preview the production build |
| `frontend/` | `npm run lint` | Run ESLint |
| `backend/` | `npm run dev` | Start the API with nodemon |
| `backend/` | `npm start` | Start the production API |
| `backend/` | `npm test` | Run tests using a temporary local database and simulated providers |

## Deploying on Render

- The static site uses root `frontend`, build `npm ci && npm run build`, and publish directory `dist`. Set `VITE_SERVER_URL` to the HTTPS API origin and rebuild after any change. The build emits entry pages for direct visits to each React route. For additional routes, update the list in `vite.config.js` or use a [Render SPA rewrite](https://render.com/docs/redirects-rewrites) from `/*` to `/index.html`.
- The web service uses root `backend`, build `npm ci`, start `npm start`, and health check `/health`. Allow Render to set the port. The endpoint reports readiness after MongoDB and the checkpoint indexes initialize.
- Set `CLIENT_URL` and `FRONTEND_URL` to the same frontend origin without a trailing slash. Add the frontend host to Firebase authorized domains. Register the exact backend callback `/api/integrations/google/callback` in Google Cloud and set `GOOGLE_REDIRECT_URI` to its full HTTPS URL.
- Use the same MongoDB URI, token encryption key, and Google credentials across deploys. The API passes required settings to its MCP child. A separate MCP deployment is unnecessary.

## Chat and approval flow

General chat answers questions. For a Gmail demo, connect Google in Integrations and choose **Use agent** on an agent with **Send Emails** enabled. Ask it to send an email to a test address you control. Review the recipient, subject, and body. Reject to test without sending. Approval runs the tool once for the current preview. Check the connected account before repeating an action with an uncertain result.

The History menu reads the signed-in user's conversations from MongoDB. Session storage holds the current thread ID for navigation and refresh. New conversations have separate IDs for display and user-scoped LangGraph execution. Existing checkpoints from before the conversation collection was introduced are not listed automatically.

A conditional balance update reserves credits before each turn. The reservation is settled once or released on failure. A paid draft remains charged if sending fails. A successful send, calendar event or Instagram post requires a provider ID. If a process stops unexpectedly, a periodic cleanup releases unresolved reservations over one hour old without retrying the action.

Run `npm test` from `backend` with `mongod` available on PATH. The tests start an isolated server on loopback with a temporary database, exercise LangGraph and MCP discovery, and simulate Groq, Gmail and Razorpay responses.