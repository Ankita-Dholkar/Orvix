# Orvix frontend

Orvix lets you chat with an AI assistant, create agents with custom instructions, and review proposed actions before an agent sends an email, schedules a calendar event, or publishes an Instagram post.

The frontend uses React 19, Vite, React Router, Redux Toolkit, Tailwind CSS, and Base UI. The [Express backend](../backend/index.js) runs agents with LangGraph, Groq, and MCP tools.

## Run locally

Use **Node.js 24.12.0 or newer** and npm. The locked Firebase Auth package requires this Node version. You also need MongoDB and a Firebase project with Google sign-in enabled.

### 1. Configure the frontend

Create `frontend/.env.local` with the values below. If you already use `frontend/.env`, update it instead. Restart Vite after changing environment variables.

```dotenv
VITE_SERVER_URL=http://localhost:8000
VITE_FIREBASE_API_KEY=your_firebase_web_api_key

# Optional for image uploads
VITE_CLOUDINARY_CLOUD_NAME=your_cloud_name
VITE_CLOUDINARY_UPLOAD_PRESET=your_unsigned_upload_preset
```

Use the API origin without an `/api` suffix. [The Axios client](src/api.js) sends cookies with requests, and each feature supplies its own `/api/...` path.

Check [src/firebase.js](src/firebase.js) against your Firebase web app settings. The API key, auth domain, project ID, app ID, and backend service account must belong to the same project. Add `localhost` to Firebase Authentication's authorized domains for local development.

**Values prefixed with `VITE_` are visible to the browser.** Keep service account keys, OAuth client secrets, payment secrets, and model API keys on the server. Exclude credentials and local environment files from version control.

### 2. Configure the backend

If your API is already running, skip to step 3. Otherwise, configure `backend/.env`. For local development, either keep your Firebase Admin service account JSON at `backend/serviceAccountKey.json` (ignored by Git) or set `FIREBASE_SERVICE_ACCOUNT_JSON` to the complete JSON document. For deployment, add the complete JSON document as the `FIREBASE_SERVICE_ACCOUNT_JSON` secret in your hosting provider; do not commit the key file or secret.

```dotenv
PORT=8000
CLIENT_URL=http://localhost:5173
FRONTEND_URL=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/automate
JWT_SECRET=your_random_session_secret
AUTOMATE_MCP_SECRET=your_separate_random_mcp_secret
GROQ_API_KEY=your_groq_api_key
RAZORPAY_KEY_ID=your_razorpay_test_key_id
RAZORPAY_KEY_SECRET=your_razorpay_test_key_secret
```

`FIREBASE_SERVICE_ACCOUNT_JSON` is optional when using the local `backend/serviceAccountKey.json` file. In deployment, set it as a secret containing the full service-account JSON; individual credential fields are not required.

The backend initializes Razorpay at startup, so it needs both test credentials even if you only want to try chat. Set `PORT` explicitly because Express defaults to 5000 while the frontend defaults to 8000.

### 3. Start both servers

Open two terminals at the project root. Run the backend in the first terminal.

```sh
cd backend
npm ci
npm run dev
```

Run the frontend in the second terminal.

```sh
cd frontend
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173) and select **Continue with Google**. Before signing in, [the session endpoint](http://localhost:8000/api/auth/session) should return `{"success":true,"user":null}`. After signing in, reload the page to confirm the session persists.

## Try an agent

1. Open **Create new agent** at `/agents/new`. Give it a name, instructions, and a model.
2. Open `/integrations` to connect Gmail and Google Calendar. Signing in to Orvix and granting mailbox access are separate steps.
3. Return to `/`, select the agent, and ask it to send a test email. Review the recipient, subject, and body. Select **Reject** to test the approval flow without sending anything.
4. Open `/agents` to view or delete agents. Reloading the chat page clears the visible thread and pending approval, so finish reviewing an action before navigating away.

### Optional integrations

| Feature | Configuration |
| --- | --- |
| Gmail and Calendar | Enable both APIs in Google Cloud. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` in the backend. Register the exact same redirect URI in Google Cloud. For local development, use `http://localhost:8000/api/integrations/google/callback`. |
| Token storage | Set `ENCRYPTION_KEY` to a stable, random 64-character hexadecimal value. Changing it makes existing encrypted tokens unreadable. |
| Image analysis | Configure the two Cloudinary variables above and set `GOOGLE_API_KEY` on the backend for Gemini. The browser uploads the image to Cloudinary and includes its public URL in the message. |
| Instagram | Configure `INSTAGRAM_APP_ID`, `INSTAGRAM_CONFIG_ID`, and `INSTAGRAM_REDIRECT_URI` on the backend. The publisher uses a fixed `INSTAGRAM_ACCOUNT_ID` and `INSTAGRAM_ACCESS_TOKEN`. Use a dedicated test account because every user targets the same account. |

The agent builder saves tool selections, but the graph currently binds tools independently of those selections. Treat the checkboxes as preferences only. Web Search has no registered MCP tool.

## Credits and pricing

New accounts start with 100 credits. A normal chat costs 5 credits. An uninterrupted agent reply costs 10. A completed approval flow costs 15, including a completed rejection.

The [Pricing page](src/pages/Pricing.jsx) offers one-time credit purchases through Razorpay. Pro adds 500 credits for ₹299 and Team adds 2,000 for ₹799. The Starter card always says **Current Plan**. After checkout, reload the app to refresh the balance in the profile menu. If credits appear missing, check the payment status before paying again.

## Frontend commands

Run these commands from `frontend/`.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite with hot reload. |
| `npm run build` | Build the production files in `dist/`. |
| `npm run preview` | Serve the last build locally. Match the backend's `CLIENT_URL` and `FRONTEND_URL` to the preview origin when testing authentication. |
| `npm run lint` | Run ESLint. |

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| `504 Outdated Optimize Dep` | Stop Vite, run `npm run dev -- --force`, then hard-refresh the tab. This project's cache is in `node_modules/.vite-frontend`. |
| `auth/invalid-continue-uri` | Verify the Firebase web configuration, API key, and authorized browser domain. |
| Session disappears after login | Keep the frontend and API on the same hostname. Avoid mixing `localhost` and `127.0.0.1` in browser URLs. Confirm that `CLIENT_URL` matches the actual Vite origin. |
| Google returns `Cannot GET` after consent | Check the callback path and port. If using a tunnel, forward it to the backend and register the full tunnel callback URL in Google Cloud. |
| Tailwind reports a missing `@tailwind base` directive | Keep the local PostCSS override in [vite.config.js](vite.config.js). It prevents a parent project's PostCSS setup from processing these styles a second time. |
