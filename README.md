# HELIOS — Personal Fitness OS

> *Every dawn, Helios drives his chariot across the sky and sees everything beneath him. Nothing eaten, lifted, or stepped goes unnoticed.*
>
> This is that chariot — but for your body.

Helios is a retro-terminal fitness operating system. You write food into a journal the way an ancient scribe might carve an offering into stone: one line, no ceremony, no forms. Helios reads it, names it, weighs it, and records the light it gives you.

---

## THE MYTH, AND THE MACHINE

In the old stories, Helios was not merely the sun. He was the **witness**. He rose each morning, crossed the whole world, and returned knowing exactly what had happened below.

That is the entire design of this app.

| The myth | The machine |
| --- | --- |
| Helios crosses the sky each day | The journal is keyed to a single day; midnight rolls the page forward |
| He sees every offering | Every food line is parsed, recognized, and logged |
| Light becomes warmth and strength | Macros become calories, protein, carbs, and fat |
| The chariot has a course | TDEE is your daily orbit; remaining calories are the road still ahead |
| Nothing is forgotten | Saved foods, saved meals, weight, steps, and workouts persist in MongoDB |
| Oracles speak in riddles | When a food is unknown, Groq and Tavily are consulted, then the answer is cached so the same question is never asked twice |

You are not filling out a form. You are keeping the solar record.

---

## THE RITUAL

### Prerequisites

- Node.js 18+
- MongoDB running locally on port `27017`
- Optional but recommended: free API keys for [Groq](https://console.groq.com) and [Tavily](https://app.tavily.com)

### Install

```bash
cd server && npm install
cd ../client && npm install
```

### Environment

Copy `server/.env.example` to `server/.env` and fill in the blanks:

```env
MONGO_URI=mongodb://127.0.0.1:27017/helios
PORT=5000
JWT_SECRET=change-this-to-a-random-string

# Food recognition oracles
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b
TAVILY_API_KEY=
```

> Never commit your real keys. The oracles are powerful, but secrets should stay in the temple.

### Create your account

With the server running:

```bash
curl -X POST http://localhost:5000/api/auth/create-user \
  -H "Content-Type: application/json" \
  -d '{"username":"your_username","password":"your_password","setupKey":"aengine2024"}'
```

Then open **http://localhost:3000** and log in.

### Run

Terminal 1 — the body:

```bash
cd server
npm run dev
```

Terminal 2 — the eyes:

```bash
cd client
npm start
```

---

## THE FOOD JOURNAL

The journal is the primary interaction. It is a plain-text terminal, not a chat window and not a spreadsheet.

Write food the way you would say it:

```
soy isolate protein powder 24g
milo 24g
brown sugar 10g
pandesal from local bakery 198g
```

One line per food. Blank lines are fine. Paste a whole list at once. Press **Enter** to offer a line to Helios; press **ArrowUp** to recall a previous one. Click any logged line to correct its name, quantity, unit, calories, protein, carbs, or fat.

Helios resolves each line in silence:

1. **Saved foods and your own history** — exact, personal, instant.
2. **FoodCache** — anything the oracles have already answered.
3. **Groq** — a blind but fast estimate, conservative by design.
4. **Tavily + Groq** — a web search, then extraction, used only as a last resort.

Estimates are marked as estimates. Manual corrections are sacred: once you correct an entry, recognition never overwrites it.

Saved foods and saved meals remain available as supporting rituals. Their `INSERT` action drops entries straight into the journal.

---

## THE REST OF THE TEMPLE

- **Daily summary** — intake, burn, net, remaining, protein, carbs, fat, and progress. It lives at the top of the journal, because a god should see the whole sky at once.
- **Weight tracker** — morning and afternoon weigh-ins, weekly averages, trend arrows.
- **Step tracker** — daily and weekly steps against your goal.
- **Workout tracker** — session-based logging with sets, reps, notes, and progressive overload.
- **TDEE calculator** — Mifflin-St Jeor and Katch-McArdle, with activity multipliers.
- **Diet modes** — Cut, Maintenance, and Bulk with levels.
- **Terminal** — a real command interface for `log`, `weight`, `steps`, `burn`, `today`, `date`, and `help`.
- **Themes** — eight phosphor presets plus a custom color picker.
- **PWA** — installable on mobile; static assets work offline.

Fully responsive. The chariot fits in your pocket.

---

## STACK

- **Frontend:** React 18, React Router, Axios, Create React App
- **Backend:** Express, Node.js, JWT + bcryptjs auth
- **Database:** MongoDB with Mongoose
- **Recognition:** local matcher → MongoDB cache → Groq → Tavily
- **Interface:** terminal-inspired CSS with CSS custom properties for theming

---

## API SHAPE

| Route | Purpose |
| --- | --- |
| `POST /api/auth/login` · `/create-user` | Session and account creation |
| `GET/PUT /api/user/*` | Profile, TDEE, diet, goals, theme |
| `POST /api/foodlog/resolve` | Resolve journal lines without writing |
| `POST /api/foodlog/estimate` | Optional LLM estimation fallback |
| `POST /api/foodlog/lookup` | Force a fresh web lookup |
| `GET/POST/PUT/DELETE /api/foodlog` | Daily food entries |
| `GET/POST/PUT/DELETE /api/foods` · `/api/meals` | Saved foods and meals |
| `GET/POST /api/weight` · `/api/steps` · `/api/workouts` | Body metrics and training |
| `POST /api/terminal` | Terminal command processor |

---

*Helios does not count your calories for you. He holds the light so you can see them.*
