"use strict";

const fs = require("fs");
const path = require("path");

const DEFAULT_REPO = "Anricci575/mapa-switch-laboratorios";
const DEFAULT_BRANCH = "main";
const DEFAULT_FILE_PATH = "js/mapa-visual-switch-laboratorios.json";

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
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  const cfg = getGithubConfig();

  if (req.method === "GET") {
    if (cfg.token) {
      try {
        const { data, sha } = await fetchFromGithub(cfg);
        return res.status(200).json({ ok: true, mode: "github", sha, data });
      } catch (err) {
        try {
          const data = readLocalJson();
          return res.status(200).json({ ok: true, mode: "static", sha: null, data, warning: err.message });
        } catch (fallbackErr) {
          return res.status(500).json({ ok: false, error: err.message });
        }
      }
    }
    try {
      const data = readLocalJson();
      return res.status(200).json({ ok: true, mode: "static", sha: null, data });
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

      if (!cfg.token) {
        return res.status(200).json({
          ok: false,
          mode: "static",
          message: "Falta configurar GITHUB_TOKEN en Vercel para guardar en tiempo real."
        });
      }

      const newSha = await saveToGithub(cfg, data, shaHint);
      return res.status(200).json({ ok: true, mode: "github", sha: newSha });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  }

  return res.status(405).json({ ok: false, error: "Method Not Allowed" });
};
