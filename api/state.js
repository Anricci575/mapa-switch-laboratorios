"use strict";

const fs = require("fs");
const path = require("path");

const DEFAULT_REPO = "Anricci575/mapa-switch-laboratorios";
const DEFAULT_BRANCH = "main";
const DEFAULT_FILE_PATH = "js/mapa-visual-switch-laboratorios.json";
const REDIS_STATE_KEY = "switch_rack14_state_v1";

function getRedisConfig() {
  const directPairs = [
    ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
    ["KV_REST_API_URL", "KV_REST_API_TOKEN"]
  ];
  for (const [uKey, tKey] of directPairs) {
    const u = (process.env[uKey] || "").trim().replace(/\/+$/, "");
    const t = (process.env[tKey] || "").trim();
    if (u && t) return { url: u, token: t, source: uKey };
  }
  for (const key of Object.keys(process.env)) {
    const m = key.match(/^(.+?)_(UPSTASH_REDIS_REST|KV_REST_API)_URL$/);
    if (m) {
      const tokenKey = `${m[1]}_${m[2]}_TOKEN`;
      const u = (process.env[key] || "").trim().replace(/\/+$/, "");
      const t = (process.env[tokenKey] || "").trim();
      if (u && t) return { url: u, token: t, source: key };
    }
  }
  return null;
}

function getSafeStorageEnvHint() {
  return Object.keys(process.env).filter(k =>
    /(REDIS|KV_|UPSTASH|BLOB|GITHUB)/i.test(k)
  );
}

function getGithubConfig() {
  return {
    token: (process.env.GITHUB_TOKEN || "").trim(),
    repo: (process.env.GITHUB_REPO || DEFAULT_REPO).trim(),
    branch: (process.env.GITHUB_BRANCH || DEFAULT_BRANCH).trim(),
    filePath: (process.env.GITHUB_FILE_PATH || DEFAULT_FILE_PATH).trim()
  };
}

function readLocalJson() {
  const localPath = path.join(process.cwd(), "js", "mapa-visual-switch-laboratorios.json");
  const raw = fs.readFileSync(localPath, "utf8");
  return JSON.parse(raw);
}

async function readRequestBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body.trim()) return JSON.parse(req.body);
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  return raw ? JSON.parse(raw) : null;
}

async function redisCommand(redis, commandArray) {
  const resp = await fetch(redis.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${redis.token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(commandArray),
    cache: "no-store"
  });
  if (!resp.ok) {
    const txt = await resp.text();
    throw new Error(`Redis (${resp.status}): ${txt.slice(0, 180)}`);
  }
  return resp.json();
}

async function fetchFromGithub(cfg) {
  const url = `https://api.github.com/repos/${cfg.repo}/contents/${cfg.filePath}?ref=${encodeURIComponent(cfg.branch)}&_=${Date.now()}`;
  const resp = await fetch(url, {
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "mapa-switch-laboratorios",
      "Cache-Control": "no-cache"
    },
    cache: "no-store"
  });
  if (!resp.ok) {
    const txt = await resp.text();
    throw new Error(`GitHub GET (${resp.status}): ${txt.slice(0, 180)}`);
  }
  const payload = await resp.json();
  const decoded = Buffer.from(payload.content || "", "base64").toString("utf8");
  return { data: JSON.parse(decoded), sha: payload.sha };
}

async function saveToGithub(cfg, data, shaHint) {
  const url = `https://api.github.com/repos/${cfg.repo}/contents/${cfg.filePath}`;
  const contentBase64 = Buffer.from(JSON.stringify(data, null, 2) + "\n", "utf8").toString("base64");

  const attemptPut = async (sha) => {
    return fetch(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "mapa-switch-laboratorios"
      },
      body: JSON.stringify({
        message: "chore: actualizar mapa-visual-switch-laboratorios.json desde la web",
        content: contentBase64,
        branch: cfg.branch,
        ...(sha ? { sha } : {})
      })
    });
  };

  let currentSha = shaHint;
  if (!currentSha) {
    const current = await fetchFromGithub(cfg);
    currentSha = current.sha;
  }

  let resp = await attemptPut(currentSha);
  if (resp.status === 409 || resp.status === 422) {
    const latest = await fetchFromGithub(cfg);
    resp = await attemptPut(latest.sha);
  }
  if (!resp.ok) {
    const txt = await resp.text();
    throw new Error(`GitHub PUT (${resp.status}): ${txt.slice(0, 180)}`);
  }
  const result = await resp.json();
  return result.content && result.content.sha ? result.content.sha : null;
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, PUT, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  const redis = getRedisConfig();
  const gh = getGithubConfig();

  if (req.method === "GET") {
    if (redis) {
      try {
        const resGet = await redisCommand(redis, ["GET", REDIS_STATE_KEY]);
        if (resGet && typeof resGet.result === "string" && resGet.result.trim()) {
          return res.status(200).json({ ok: true, mode: "live", backend: "redis", sha: null, data: JSON.parse(resGet.result) });
        }
        const seed = readLocalJson();
        await redisCommand(redis, ["SET", REDIS_STATE_KEY, JSON.stringify(seed)]);
        return res.status(200).json({ ok: true, mode: "live", backend: "redis", sha: null, data: seed });
      } catch (err) {
        try {
          const data = readLocalJson();
          return res.status(200).json({ ok: true, mode: "static", sha: null, data, warning: err.message });
        } catch {
          return res.status(500).json({ ok: false, error: err.message });
        }
      }
    }

    if (gh.token) {
      try {
        const { data, sha } = await fetchFromGithub(gh);
        return res.status(200).json({ ok: true, mode: "live", backend: "github", sha, data });
      } catch (err) {
        try {
          const data = readLocalJson();
          return res.status(200).json({ ok: true, mode: "static", sha: null, data, warning: err.message });
        } catch {
          return res.status(500).json({ ok: false, error: err.message });
        }
      }
    }

    try {
      const data = readLocalJson();
      const hints = getSafeStorageEnvHint();
      return res.status(200).json({
        ok: true,
        mode: "static",
        sha: null,
        data,
        warning: hints.length ? `Vars detectadas sin REST URL/TOKEN: ${hints.join(", ")}` : ""
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  }

  if (req.method === "PUT" || req.method === "POST") {
    try {
      const body = await readRequestBody(req);
      const data = body && body.data ? body.data : body;
      const shaHint = body && body.sha ? body.sha : null;

      if (!data || !Array.isArray(data.ports) || data.ports.length !== 52) {
        return res.status(400).json({ ok: false, error: "Formato de estado inválido." });
      }

      if (redis) {
        await redisCommand(redis, ["SET", REDIS_STATE_KEY, JSON.stringify(data)]);
        return res.status(200).json({ ok: true, mode: "live", backend: "redis", sha: null });
      }

      if (gh.token) {
        const newSha = await saveToGithub(gh, data, shaHint);
        return res.status(200).json({ ok: true, mode: "live", backend: "github", sha: newSha });
      }

      return res.status(200).json({
        ok: false,
        mode: "static",
        message: "Conecta Upstash Redis en Vercel → Storage (o agrega GITHUB_TOKEN) para sincronizar en todos los dispositivos."
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  }

  return res.status(405).json({ ok: false, error: "Method Not Allowed" });
};
