# 💬 ChatApp — WhatsApp jaisi Full-Stack Chat App

**Features**
- Register / Login (JWT)
- 1-to-1 chat aur **Groups** (group banao, baad mein members **add** karo, group chhodo)
- Real-time text messages (Socket.io), typing indicator, online/offline, unread count
- 🎤 **Voice messages** (record karo, bhejo, dusra sunega)
- 📎 Photos aur files bhejna
- 📹 **Group video call** (WebRTC) — mic/camera on-off ke saath

**Stack:** React (Vite) + Tailwind CSS + Node/Express + Socket.io + MongoDB (Mongoose) + WebRTC

## Setup (3 steps)

### 1) MongoDB
Ya to local MongoDB chalao, ya MongoDB Atlas ka link lo.
`server/.env` kholo aur `MONGO_URI` set karo (JWT_SECRET bhi badal do).

### 2) Backend
```
cd server
npm install
npm run dev
```
Server `http://localhost:5000` par chalega.

### 3) Frontend (naye terminal mein)
```
cd client
npm install
npm run dev
```
Browser mein `http://localhost:5173` kholo.

## Test kaise karein
Do alag browsers (ya ek normal + ek incognito window) mein do alag accounts banao.
Ek se dusre ko search kar ke chat shuru karo, group banao, 📹 dabao — dusra account "Join karo" dekhega.

## Zaroori baatein
- Camera/mic sirf `localhost` ya **HTTPS** par chalte hain. Internet par deploy karo to HTTPS lagana hoga.
- Video call "mesh" tareeqe se hai: 4-6 logon tak achhi chalti hai. Is se zyada logon ke liye LiveKit ya mediasoup jaisa server use karo.
- Alag networks par kabhi kabhi call connect nahi hoti. Uske liye TURN server chahiye (`VideoCall.jsx` mein `ICE` mein add karo).
- Uploaded files `server/uploads/` mein save hoti hain. Production mein Cloudinary ya S3 behtar hai.

## Separate frontend/backend deployment

### Frontend on Vercel
- Vercel project ka **Root Directory** `client` set karo.
- Framework preset `Vite`, build command `npm run build`, output directory `dist`.
- Environment variable `VITE_API_URL` ko Railway backend ke public URL par set karo, for example:
  `https://chatting-app-production-864c2407.up.railway.app`
- URL mein `/api` ya trailing slash mat lagao. `client/src/api.js` API prefix khud add karta hai.
- Variable add/change karne ke baad Vercel deployment redeploy karo.

### Backend on Railway
- Railway service ka **Root Directory** `server` set karo.
- Build command `npm ci`; start command `npm start`.
- Variables set karo: `MONGO_URI`, `JWT_SECRET`, aur `CLIENT_URL`.
- `CLIENT_URL` mein comma-separated exact frontend origins do, jaise:
  `https://chatting-app-gwie.vercel.app`
- Railway apna `PORT` provide karta hai; app usi port par listen karta hai.
- Public API health endpoint: `/api/health`.

Uploads filhaal server ke local `uploads/` folder mein hain. Persistent production storage ke liye Railway volume ya object storage (S3/Cloudinary) configure karo.

## Folder structure
```
server/  server.js (Socket.io + signaling), models/, routes/, middleware/
client/  src/components/ (Auth, Sidebar, ChatWindow, VideoCall, GroupModal ...)
```
