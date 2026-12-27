# Krikbuzz Live
React frontend (root) and Express + MongoDB + Socket.IO backend (`server/`). The match is simulated, with made-up teams.

## 1. Database (choose one)
- Docker: `docker run -d --name krik-mongo -p 27017:27017 -v krikdata:/data/db mongo`
- Local: install MongoDB Community Server and start it.
- Cloud: create a free MongoDB Atlas cluster, allow your IP, and use its connection string as MONGODB_URI.

## 2. Backend
    cd server
    npm install
    cp .env.example .env      # Windows: copy .env.example .env
Edit `.env`: set JWT_SECRET (generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`),
ADMIN_EMAIL, ADMIN_PASSWORD and, for Gemini, GEMINI_API_KEY.

    npm start                 # http://localhost:4000/api/health

## 3. Frontend (second terminal, project root)
    npm install
    cp .env.example .env
    npm run dev               # http://localhost:5173

## Tests
With the server running: `cd server && npm test`. It creates test users and chat messages and resets the match, so use a development database.

## Admin controls
Log in with POST /api/auth/login, then POST /api/matches/demo-1/simulate with header `Authorization: Bearer TOKEN`
and body `{"action":"pause"}` (or `start`, `ball`, `reset`).

## API
GET /api/health, /api/matches, /api/matches/:id/balls?after=N, /api/matches/:id/leaderboard?period=week|all, /api/matches/:id/chat
POST /api/auth/signup, /api/auth/login, /api/matches/:id/{predictions,chat,ask,simulate}
Socket.IO: emit `sync {round,after}` for missed balls; listen for `ball` and `chat`.

## Good to know
- One match (`demo-1`). A new one starts a minute after it ends.
- Predictions: 10 exact, 3 adjacent. Weeks start Monday 00:00 UTC.
- Win chances are a simple formula (required rate and wickets), not a trained model.
- News, team support and discussions are still samples.
- Run a single server instance. Before going public, use HTTPS and set CLIENT_ORIGIN.

## Deploy (Atlas, Render, Vercel)
**Atlas:** create a free cluster and a database user. Network Access: add Render's outbound IP ranges (service page, Connect, Outbound), or 0.0.0.0/0 if you accept access from any IP with a strong password. Copy the driver connection string and add `/krikbuzz` before the `?`.

**Render (Web Service):** Root Directory `server`, Build `npm ci --omit=dev`, Start `npm start`, Health Check Path `/api/health`.
Variables: MONGODB_URI, JWT_SECRET, CLIENT_ORIGIN, GEMINI_API_KEY, GEMINI_MODEL, ADMIN_EMAIL, ADMIN_PASSWORD, TRUST_PROXY.

**Vercel:** Root Directory `./`, preset Vite. Variable VITE_API_URL = the Render URL. Redeploy after changing it.

Then set CLIENT_ORIGIN on Render to the Vercel URL.
