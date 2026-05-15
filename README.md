# AI Report Reader

Local web service to list, search, and view AI-generated HTML and markdown reports.

## Usage

```bash
npm install
npm run build
npm start -- --root /path/to/reports
```

Open http://localhost:5174.

## Dev

```bash
npm run dev:server -- --root /path/to/reports   # port 5174
npm run dev:web                                  # vite, port 5173, proxies /api and /raw to 5174
```
