<div align="center">

# SyncSpace

**One shelf for everything your study group shares.**

Links, videos, notes, articles and files in one place, with a live chat on every one of them.

![React](https://img.shields.io/badge/React-19-20232a?logo=react)
![Express](https://img.shields.io/badge/Express-5-20232a?logo=express)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_9-20232a?logo=mongodb)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-20232a?logo=socketdotio)
![Node.js](https://img.shields.io/badge/Node.js-22.12+-20232a?logo=nodedotjs)

[Features](#features) · [Getting started](#getting-started) · [Architecture](#architecture) · [Deployment](#deployment) · [Security](#security)

<a href="docs/syncspace-tour.mp4"><img src="docs/screenshots/video-poster.webp" alt="Watch the SyncSpace tour, a 22-second video with sound" width="100%"></a>

https://github.com/user-attachments/assets/4ac52469-5f5a-45cd-9c1d-6bdf1b024e63

<p align="center"><sub><a href="docs/syncspace-tour.mp4">Watch the 22-second tour</a>, with sound. Music: <a href="https://ende.app/en">Sascha Ende</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), trimmed.</sub></p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/group-dark.webp">
  <img src="docs/screenshots/group-light.webp" alt="A group's shelf in SyncSpace, with an open request, links, notes and an article" width="100%">
</picture>

</div>

## Overview

Study material usually ends up scattered across group chats, drives and browser tabs. SyncSpace gives each group a shared shelf instead. Create a group, send its six-character join code, and everyone can add resources, vote up the useful ones and talk them through right where they are.

## Features

### Revise together

The group owner sets an exam date and picks what to revise. Everyone gets a countdown and a checklist of their own. The group sees how many people have finished each item, never who hasn't.

<img src="docs/screenshots/exams.webp" alt="An exam 12 days away, with a revision checklist and group progress" width="100%">

### Talk about the thing itself

Every resource has its own live chat with typing indicators, so questions stay next to what they are about.

<img src="docs/screenshots/chat.webp" alt="A live chat about a resource" width="100%">

### Keep up without checking

A live bell and unread dots cover replies, new resources, requests and exams.

<img src="docs/screenshots/notifications.webp" alt="The notifications menu open over the dashboard, in the dark theme" width="100%">

### Works on your phone

<p align="center">
  <img src="docs/screenshots/mobile-dashboard.webp" alt="Dashboard on a phone" width="32%">
  <img src="docs/screenshots/mobile-exams.webp" alt="Exam checklist on a phone" width="32%">
  <img src="docs/screenshots/mobile-chat.webp" alt="Resource chat on a phone" width="32%">
</p>

### Everything else

| | |
|---|---|
| **Resources** | Links and videos with automatic previews, notes, articles written in a built-in editor, and files up to 10 MB |
| **Requests** | Ask for something that's missing. It shows as an empty slot on the shelf until someone fills it |
| **Search** | Search every group you belong to from one box (`⌘K`) |
| **Filters and voting** | Filter the shelf by type or category, sort it, and vote resources up or down |
| **Bookmarks** | Saved to your account, so they follow you between devices |
| **Group controls** | Owners can remove members, replace the join code and edit or delete the group |
| **Accounts** | Profiles, avatars, and password reset by email |
| **Themes** | Light and dark, with support for reduced motion |

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7, Vite 8, plain CSS with custom properties |
| Backend | Node.js, Express 5 |
| Real time | Socket.IO 4 |
| Database | MongoDB with Mongoose 9 |
| Authentication | JSON Web Tokens, bcrypt |
| File storage | Amazon S3 with presigned URLs |
| Email | Nodemailer over Gmail |

## Getting started

### Prerequisites

- Node.js 22.12 or newer
- MongoDB, running locally or on [Atlas](https://www.mongodb.com/atlas)
- An S3 bucket, only if you want file uploads

### 1. Install

```bash
git clone https://github.com/FierceAdder/SyncSpace.git
cd SyncSpace
npm install
npm install --prefix client
```

### 2. Configure

Create a `.env` file in the project root:

```env
MONGO_URI=mongodb://localhost:27017/SyncSpace
JWT_SECRET=replace-with-a-long-random-string
```

| Variable | Needed for | Description |
|---|---|---|
| `MONGO_URI` | Always | MongoDB connection string |
| `JWT_SECRET` | Always | Signs login tokens. Use a long random string |
| `PORT` | Optional | API port, `3000` by default |
| `AWS_REGION` | File uploads | Region of the bucket |
| `AWS_ACCESS_KEY_ID` | File uploads | AWS access key |
| `AWS_SECRET_ACCESS_KEY` | File uploads | AWS secret key |
| `AWS_S3_BUCKET` | File uploads | Bucket name |
| `APP_URL` | Password reset | Address of the site, used in reset links |
| `SMTP_USER` | Password reset | Gmail address that sends the emails |
| `SMTP_PASS` | Password reset | Gmail [app password](https://myaccount.google.com/apppasswords), not the account's own. It needs 2-Step Verification |

Email is optional in development. Without it, reset links are printed in the server log.

### 3. Run

Start the API and the client in two terminals:

```bash
node server.js                  # API on http://localhost:3000
```

```bash
npm run dev --prefix client     # App on http://localhost:5173
```

Then open `http://localhost:5173`.

### 4. Test

```bash
npm test
```

The tests need MongoDB running locally. Each file uses its own throwaway database and deletes it afterwards.

## Architecture

```mermaid
flowchart LR
    Client["React client"]
    Server["Express + Socket.IO"]
    DB[("MongoDB")]
    S3[("Amazon S3")]
    Mail["Gmail"]

    Client -- "REST /api" --> Server
    Client <-- "Live chat and notifications" --> Server
    Client -- "Uploads and downloads<br/>with presigned URLs" --> S3
    Server --> DB
    Server -- "Signs URLs" --> S3
    Server -- "Password resets" --> Mail
```

In production, one Node process serves the API, the live connection and the built client.

```
SyncSpace/
├── client/src/
│   ├── api/            One method per API endpoint
│   ├── components/     Shared interface pieces
│   ├── context/        Login, theme, socket, bookmarks, notifications, toasts
│   ├── hooks/          Chat, exit motion, scroll reveal, tilt
│   ├── pages/          One file per screen
│   └── utils/          Dates, sorting, sanitizing
├── middleware/         Login, group membership, rate limits
├── models/             Mongoose schemas
├── routes/             API routes, one file per area
├── utils/              S3, email, notifications, link previews, cleanup
├── test/               Server tests
├── app.js              Express and Socket.IO setup
└── server.js           Connects to MongoDB and starts the app
```

### API

All routes start with `/api` and need an `Authorization: Bearer <token>` header, except sign-up, login, password reset and `/api/stats`.

| Route | Covers |
|---|---|
| `/user` | Sign-up, login, password reset, profile, bookmarks |
| `/groups` | Creating, joining and leaving groups, members, join codes |
| `/resources` | Adding, editing, voting, search, uploads and downloads |
| `/comments` | Messages on a resource |
| `/exams` | Exams and revision checklists |
| `/requests` | Requests for missing resources |
| `/notifications` | The bell and unread state |
| `/feedback` | In-app feedback |
| `/stats` | Public totals for the landing page |

## Deployment

SyncSpace runs as a single web service. On [Render](https://render.com):

1. Create a MongoDB Atlas cluster, allow connections from your host and copy the connection string.
2. Create a **Web Service** from this repository.
3. Set the build command to `npm run build` and the start command to `npm start`.
4. Set `NODE_ENV` to `production`, then add the variables from [Configure](#2-configure). `APP_URL` is the public address, such as `https://your-app.onrender.com`.

For file uploads, the bucket's CORS rules must allow `PUT` requests from that address.

## Security

- Group content and live chat are checked against current membership. Removed members lose access at once.
- Only the group owner can remove members, replace the join code, schedule exams or delete the group.
- Login, sign-up, join codes and password resets are rate limited.
- Passwords are hashed with bcrypt. Reset links work once and expire after 30 minutes.
- Files are never public. Downloads use presigned URLs that expire after an hour.
- Article HTML is sanitized before it is shown.
