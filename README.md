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

For Firebase Admin credentials, the backend reads `FIREBASE_PRIVATE_KEY_ID` and `FIREBASE_PRIVATE_KEY` from the backend environment. Set them in `backend/.env` locally and in your hosting provider's secret settings after deployment. Store line breaks in `FIREBASE_PRIVATE_KEY` as escaped `\n` sequences.

The remaining service-account metadata (`project_id`, `client_email`, and related fields) can be loaded from `backend/serviceAccountKey.json` locally; that file is ignored by Git. For a hosted environment without a mounted file, set `FIREBASE_SERVICE_ACCOUNT_JSON` to a JSON object containing the metadata but not the private key fields, and set the two private-key variables separately. Never commit the service-account JSON or private key.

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
| Agent reply | 10 credits |
| Completed approval flow | 15 credits |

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