# FlickList

## Description

- A web application of a movie watchlist
- Users can create an account, browse through a list of films, save films and keep ratings/watch status
  
## Languages and Technologies used

- TypeScript
- React
- Node.js
- Express
- MongoDB

## Project requirements

- Node.js and npm
- MongoDB Community Server

## Project folder structure

```text
flicklist-advanced/
├── package.json
├── package-lock.json
├── client/
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── src/
│       ├── App.tsx
│       ├── api.ts
│       ├── main.tsx
│       ├── styles.css
│       └── types.ts
├── server/
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── app.ts
│       ├── catalog.ts
│       ├── index.ts
│       ├── models.ts
│       └── types.ts
└── README.md
```

## Installation & setup guide

1. Open a terminal in this folder
2. Install dependencies:

   ```powershell
   npm install
   ```

3. Start the MongoDB community server

5. Run the web application:

   ```powershell
   npm run dev
   ```

6. Open `http://localhost:5173` in a new browser

## Notes:

- To modify the MongoDB address or server port, copy `server/.env.example` to `server/.env`
