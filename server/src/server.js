import express from "express";
import { createApiRouter } from "./api.js";

export function createApp({ indexer, indexerManager, webDist }) {
  const app = express();
  app.use(createApiRouter(indexer, indexerManager));
  if (webDist) {
    app.use(express.static(webDist));
    // SPA fallback: send index.html for non-API GETs
    app.get(/^\/(?!api\/|raw\/).*/, (req, res, next) => {
      res.sendFile("index.html", { root: webDist }, (err) => {
        if (err) next();
      });
    });
  }
  return app;
}
