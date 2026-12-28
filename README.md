# LrnNest

A collaborative study app for college students: split the syllabus into topics, study with a group on video, run live quizzes, and see progress and friendly competition in one place.

Built for the BPUT Hackathon.

## What it does

| Section | Screens |
|---|---|
| Study | Courses from a syllabus PDF, ranked study videos, mistake notebook, exam plan, mock papers, focus timer, AI study helper, code practice, assignments |
| Community | Study groups, video rooms with screen share, chat, live quizzes, breakouts, captions and recording; college noticeboard, notes, past papers, mentors |
| Progress | Mastery map, exam readiness, monthly recap, deadlines, portfolio |
| Compete | Beat your own last week, leagues, topic duels, team contests, seasonal sprints, leaderboards |
| Teach | Coverage tracker, class heatmap, nudges, question bank, one-click warm-up quiz, invite links |

Light and dark themes, an 8-bit pixel-art look, menus in English, Hindi and Odia, and a layout that works on phones.

## Stack

- **Web app** (`frontend_desktop/`): React 18, Vite, Tailwind CSS
- **API** (`backend/`): Node.js, Express, MongoDB with Mongoose, Socket.IO, WebRTC signalling
- **AI**: Google Gemini (optional)
- **Mobile** (`frontend_mobile/`): an early Expo prototype with sign-in and dashboard screens only; it does not talk to the API yet

## Run it

You need Node.js 18 or newer and a MongoDB database.

```bash
cd backend
cp .env.example .env    # set MONGODB_URI and JWT_SECRET
npm install
npm start               # API on http://localhost:5000
```

```bash
cd frontend_desktop
cp .env.example .env
npm install
npm run dev             # web app on http://localhost:3000
```

`npm run seed` in `backend/` creates demo accounts (see `scripts/seedUsers.js`). It **deletes all existing users first**, so use it only on an empty database, and never keep those demo passwords on a public server.

Tests: `cd backend && npm test`

## Optional keys

| Variable | Without it |
|---|---|
| `GEMINI_API_KEY` | No AI quizzes, explanations or flashcards |
| `YOUTUBE_API_KEY` | Video search still works, without jumping to the chapter for your topic |
| `GOOGLE_CLIENT_ID` / `SECRET` | No Google sign-in |

## Known limits

- Cameras and microphones need `localhost` or HTTPS. There is no TURN server, so calls can fail on strict networks. Rooms hold 8 people (`ROOM_LIMIT`).
- Captions use the browser's speech service (Chrome and Edge).
- Code practice runs JavaScript only.
- Certificates are self-study records, not official ones.
- The Hindi and Odia translations cover menus, headings and tabs, and have not been reviewed by a native speaker.
