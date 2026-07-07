const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "records.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, "[]\n", "utf-8");
  }
}

function readRecords() {
  ensureDataFile();
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRecords(records) {
  ensureDataFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(records, null, 2) + "\n", "utf-8");
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Request body is too large."));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function validateRecord(input) {
  const name = String(input.name || "").trim();
  const dateOfBirth = String(input.dateOfBirth || "").trim();
  const jobTitle = String(input.jobTitle || "").trim();
  const notes = String(input.notes || "").trim();

  const errors = {};
  if (!name) errors.name = "Name is required.";
  if (!dateOfBirth) {
    errors.dateOfBirth = "Date of Birth is required.";
  } else if (Number.isNaN(Date.parse(dateOfBirth))) {
    errors.dateOfBirth = "Date of Birth must be a valid date.";
  }
  if (!jobTitle) errors.jobTitle = "Job Title is required.";
  if (notes.length > 2000) errors.notes = "Notes must be 2000 characters or fewer.";

  return {
    values: { name, dateOfBirth, jobTitle, notes },
    errors,
  };
}

function serveStatic(req, res) {
  const requestedPath = req.url === "/" ? "/index.html" : req.url;
  const decodedPath = decodeURIComponent(requestedPath.split("?")[0]);
  const safePath = path.normalize(decodedPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(content);
  });
}

async function handleApi(req, res) {
  if (req.method === "GET" && req.url === "/api/records") {
    const records = readRecords().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    sendJson(res, 200, { records });
    return;
  }

  if (req.method === "POST" && req.url === "/api/records") {
    try {
      const raw = await readBody(req);
      const payload = JSON.parse(raw || "{}");
      const { values, errors } = validateRecord(payload);
      if (Object.keys(errors).length) {
        sendJson(res, 400, { errors });
        return;
      }

      const records = readRecords();
      const now = new Date().toISOString();
      const record = {
        id: crypto.randomUUID(),
        ...values,
        createdAt: now,
        updatedAt: now,
      };
      records.push(record);
      writeRecords(records);
      sendJson(res, 201, { record });
    } catch (error) {
      sendJson(res, 400, { error: error.message || "Invalid request." });
    }
    return;
  }

  if (req.method === "DELETE" && req.url.startsWith("/api/records/")) {
    const id = decodeURIComponent(req.url.replace("/api/records/", ""));
    const records = readRecords();
    const nextRecords = records.filter((record) => record.id !== id);
    if (nextRecords.length === records.length) {
      sendJson(res, 404, { error: "Record not found." });
      return;
    }
    writeRecords(nextRecords);
    sendJson(res, 200, { ok: true });
    return;
  }

  sendJson(res, 404, { error: "API route not found." });
}

const server = http.createServer((req, res) => {
  if (req.url.startsWith("/api/")) {
    handleApi(req, res);
    return;
  }
  serveStatic(req, res);
});

ensureDataFile();
server.listen(PORT, () => {
  console.log(`Data entry app running at http://127.0.0.1:${PORT}`);
});
